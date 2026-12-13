// Gzip (level 9) and brotli (q11) sizes of every built asset, grouped by what loads it, plus a
// scan of the main entry chunk for anything PDF-related.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'dist', 'assets');
const rows = readdirSync(assets).map((f) => {
  const buf = readFileSync(path.join(assets, f));
  return {
    file: f,
    raw: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
});
const main = rows.find((r) => /^index-.*\.js$/.test(r.file));
const mainSrc = readFileSync(path.join(assets, main.file), 'utf8');
const needles = ['pdfmake', 'jsPDF', 'jspdf', 'autoTable', 'pdfkit', 'fontkit', '%PDF', 'FontFile2', 'RedHatText'];
const mainScan = Object.fromEntries(needles.map((n) => [n, mainSrc.includes(n)]));
// What the main chunk references: only the two worker URLs should appear.
const mainRefs = [...mainSrc.matchAll(/assets\/[\w.-]+|"\.\/[\w.-]+\.(?:js|ttf)"|[\w-]+\.(?:js|ttf)/g)].map((m) => m[0]);

writeFileSync(path.join(root, 'out', 'sizes.json'), JSON.stringify({ rows, mainScan, mainRefs: [...new Set(mainRefs)] }, null, 2));
const kb = (n) => (n / 1024).toFixed(1).padStart(7);
console.log('file'.padEnd(46), '    raw KiB', '   gzip KiB', ' brotli KiB');
for (const r of rows.sort((a, b) => a.file.localeCompare(b.file))) console.log(r.file.padEnd(46), kb(r.raw), '   ', kb(r.gzip), '   ', kb(r.brotli));
console.log('main entry scan (true = string present):', mainScan);
console.log('main entry asset refs:', [...new Set(mainRefs)]);
