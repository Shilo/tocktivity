// Main entry: must not import any PDF code. Workers are created on first request only.
import type { GenerateResponse, InvoiceDocument } from './invoice-document';
import { fixtures, type FixtureName } from './fixtures';

type Lib = 'pdfmake' | 'jspdf';
const workers = new Map<Lib, Worker>();
function getWorker(lib: Lib): Worker {
  let w = workers.get(lib);
  if (!w) {
    w =
      lib === 'pdfmake'
        ? new Worker(new URL('./worker-pdfmake.ts', import.meta.url), { type: 'module', name: 'pdfmake' })
        : new Worker(new URL('./worker-jspdf.ts', import.meta.url), { type: 'module', name: 'jspdf' });
    workers.set(lib, w);
  }
  return w;
}

// Main-thread responsiveness probes.
const longTasks: { start: number; duration: number }[] = [];
try {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) longTasks.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: 'longtask', buffered: true });
} catch {
  /* longtask unsupported */
}
const frames: number[] = [];
const tick = document.getElementById('tick')!;
let n = 0;
function loop(ts: number) {
  frames.push(ts);
  if (frames.length > 5000) frames.splice(0, 2500);
  tick.textContent = String(++n);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

let seq = 0;
async function generate(lib: Lib, fixture: FixtureName) {
  const doc: InvoiceDocument = fixtures[fixture];
  const worker = getWorker(lib);
  const id = ++seq;
  const start = performance.now();
  const res = await new Promise<GenerateResponse>((resolve) => {
    const onMsg = (e: MessageEvent<GenerateResponse>) => {
      if (e.data.id !== id) return;
      worker.removeEventListener('message', onMsg);
      resolve(e.data);
    };
    worker.addEventListener('message', onMsg);
    worker.addEventListener('error', (e) => resolve({ id, ok: false, error: 'worker error: ' + e.message }), { once: true });
    worker.postMessage({ id, doc });
  });
  const end = performance.now();
  // Let two more frames land so the frame-gap probe sees the end of the window.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const inWin = frames.filter((t) => t >= start - 50 && t <= end + 50);
  let maxGap = 0;
  for (let i = 1; i < inWin.length; i++) maxGap = Math.max(maxGap, inWin[i] - inWin[i - 1]);
  const lt = longTasks.filter((t) => t.start + t.duration >= start && t.start <= end);
  if (!res.ok) return { ok: false as const, error: res.error };
  const blob = new Blob([res.bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const log = document.getElementById('log')!;
  log.textContent += `${lib} ${fixture}: ${(end - start).toFixed(0)} ms round trip, worker ${res.ms.total.toFixed(0)} ms, ${res.bytes.byteLength} B, ${res.pages} pages\n`;
  let b64 = '';
  const bytes = res.bytes;
  for (let i = 0; i < bytes.length; i += 0x8000) b64 += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return {
    ok: true as const,
    roundTripMs: end - start,
    worker: res.ms,
    pages: res.pages,
    size: bytes.byteLength,
    url,
    framesInWindow: inWin.length,
    maxFrameGapMs: maxGap,
    longTasks: lt.map((t) => Math.round(t.duration)),
    pdfBase64: btoa(b64),
  };
}

(window as unknown as { spike: unknown }).spike = { generate };

const buttons = document.getElementById('buttons')!;
for (const lib of ['pdfmake', 'jspdf'] as Lib[]) {
  for (const f of Object.keys(fixtures) as FixtureName[]) {
    const b = document.createElement('button');
    b.textContent = `${lib} · ${f}`;
    b.onclick = async () => {
      const r = await generate(lib, f);
      if (r.ok) window.open(r.url, '_blank');
      else document.getElementById('log')!.textContent += r.error + '\n';
    };
    buttons.append(b);
  }
}
