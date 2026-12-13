// Production-build benchmark: serves dist/ with `vite preview`, drives ONE Edge instance via
// playwright-core (channel msedge, no downloaded browsers), records network, timings and
// main-thread probes, and saves the PDFs to out/.
// Usage: node scripts/bench.mjs [warmRuns=5] [cpuThrottle=1]
// With cpuThrottle > 1, CDP Emulation.setCPUThrottlingRate is applied to the page (results go to
// out/bench-cpu<N>x.json and PDFs are not rewritten).
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'out');
mkdirSync(out, { recursive: true });
const WARM = Number(process.argv[2] ?? 5);
const CPU = Number(process.argv[3] ?? 1);
const savePdf = (name, b64) => { if (CPU === 1) writeFileSync(path.join(out, name), Buffer.from(b64, 'base64')); };
const libs = ['pdfmake', 'jspdf'];
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const server = await preview({ root, preview: { port: 4317, strictPort: true, open: false }, logLevel: 'warn' });
const base = 'http://localhost:4317/';
let browser;
const results = {};
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const lib of libs) {
    results[lib] = { runs: {} };
    for (const coldFixture of ['short', 'long']) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      if (CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU });
      const reqs = [];
      page.on('request', (r) => reqs.push({ url: r.url().replace(base, ''), t: Date.now(), phase: 'x' }));
      const consoleErrors = [];
      page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
      page.on('pageerror', (e) => consoleErrors.push(String(e)));
      await page.goto(base, { waitUntil: 'networkidle' });
      const onLoad = reqs.map((r) => r.url);
      // Idle a moment so any eager fetch would show up.
      await page.waitForTimeout(500);
      const beforeClick = reqs.map((r) => r.url);
      const run = (fixture) => page.evaluate(([l, f]) => window.spike.generate(l, f), [lib, fixture]);

      const cold = await run(coldFixture);
      if (!cold.ok) throw new Error(`${lib} ${coldFixture}: ${cold.error}`);
      const afterCold = reqs.map((r) => r.url).filter((u) => !beforeClick.includes(u));
      const entry = { cold: pick(cold), warm: [] };
      for (let i = 0; i < WARM; i++) {
        const r = await run(coldFixture);
        if (!r.ok) throw new Error(r.error);
        entry.warm.push(pick(r));
        if (i === WARM - 1) savePdf(`${lib}-${coldFixture}.pdf`, r.pdfBase64);
      }
      results[lib].runs[coldFixture] = summarise(entry);
      if (coldFixture === 'short') {
        results[lib].network = { onLoad, beforeClick, fetchedOnFirstGenerate: afterCold, consoleErrors };
        const e = await run('edge');
        if (!e.ok) throw new Error(`${lib} edge: ${e.error}`);
        savePdf(`${lib}-edge.pdf`, e.pdfBase64);
        results[lib].runs.edgeFirst = pick(e);
      } else {
        results[lib].network.coldLongFetched = afterCold;
        results[lib].consoleErrors = consoleErrors;
      }
      await ctx.close();
    }
  }
} finally {
  if (browser) await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
writeFileSync(path.join(out, CPU === 1 ? 'bench.json' : `bench-cpu${CPU}x.json`), JSON.stringify({ cpuThrottle: CPU, warmRuns: WARM, results }, null, 2));
console.log(JSON.stringify(results, null, 2));

function pick(r) {
  return {
    roundTripMs: Math.round(r.roundTripMs),
    workerTotalMs: Math.round(r.worker.total),
    workerFontsMs: Math.round(r.worker.fonts),
    workerLayoutMs: Math.round(r.worker.layout),
    pages: r.pages,
    size: r.size,
    maxFrameGapMs: Math.round(r.maxFrameGapMs),
    longTasks: r.longTasks,
  };
}
function summarise(e) {
  return {
    cold: e.cold,
    warmMedian: {
      roundTripMs: median(e.warm.map((w) => w.roundTripMs)),
      workerTotalMs: median(e.warm.map((w) => w.workerTotalMs)),
    },
    warmAll: e.warm.map((w) => w.roundTripMs),
    maxFrameGapMsAll: Math.max(e.cold.maxFrameGapMs, ...e.warm.map((w) => w.maxFrameGapMs)),
    longTasksAll: [...e.cold.longTasks, ...e.warm.flatMap((w) => w.longTasks)],
    pages: e.cold.pages,
    size: e.cold.size,
  };
}
