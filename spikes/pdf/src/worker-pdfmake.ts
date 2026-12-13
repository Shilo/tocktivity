/// <reference lib="webworker" />
import type { GenerateRequest, GenerateResponse } from './invoice-document';
import { generatePdfmake } from './gen-pdfmake';

self.onmessage = async (e: MessageEvent<GenerateRequest>) => {
  const { id, doc } = e.data;
  const t0 = performance.now();
  try {
    const r = await generatePdfmake(doc);
    const total = performance.now() - t0;
    const msg: GenerateResponse = { id, ok: true, bytes: r.bytes, ms: { total, fonts: r.fontsMs, layout: total - r.fontsMs }, pages: r.pages };
    (self as unknown as Worker).postMessage(msg, [r.bytes.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String((err as Error)?.stack ?? err) } satisfies GenerateResponse);
  }
};
