// Generate one fixture with one library in the production build (one Edge instance) and save it.
// Usage: node scripts/one.mjs <pdfmake|jspdf> <fixture>
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [lib, fixture] = process.argv.slice(2);
const server = await preview({ root, preview: { port: 4318, strictPort: true, open: false }, logLevel: 'warn' });
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:4318/');
  const r = await page.evaluate(([l, f]) => window.spike.generate(l, f), [lib, fixture]);
  if (!r.ok) throw new Error(r.error);
  writeFileSync(path.join(root, 'out', `${lib}-${fixture}.pdf`), Buffer.from(r.pdfBase64, 'base64'));
  console.log(lib, fixture, r.pages, 'pages', r.size, 'bytes', Math.round(r.worker.total), 'ms');
} finally {
  if (browser) await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
