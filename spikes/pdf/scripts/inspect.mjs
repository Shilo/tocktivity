// Renders every out/*.pdf page to PNG (pdfjs-dist + @napi-rs/canvas, in Node), extracts text with
// pdftotext (xpdf 4.06) and pdfjs, checks required strings, and lists embedded fonts.
// Usage: node scripts/inspect.mjs [scale=2]
import { readFileSync, readdirSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'out');
const scale = Number(process.argv[2] ?? 2);
const require = createRequire(import.meta.url);
const pdfjsDir = path.dirname(require.resolve('pdfjs-dist/package.json'));

const { fixtures } = await import(pathToFileURL(path.join(root, 'src', 'fixtures.ts')).href);

const report = {};
for (const file of readdirSync(out).filter((f) => f.endsWith('.pdf')).sort()) {
  const name = file.replace(/\.pdf$/, '');
  const [lib, fixture] = name.split('-');
  const bytes = readFileSync(path.join(out, file));
  for (const f of readdirSync(out)) if (f.startsWith(name + '-p') && f.endsWith('.png')) unlinkSync(path.join(out, f));

  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    standardFontDataUrl: pathToFileURL(path.join(pdfjsDir, 'standard_fonts')).href + '/',
    cMapUrl: pathToFileURL(path.join(pdfjsDir, 'cmaps')).href + '/',
    disableFontFace: true,
    useSystemFonts: false,
  }).promise;
  const pngs = [];
  let pdfjsText = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale });
    const cf = doc.canvasFactory;
    const { canvas, context } = cf.create(Math.ceil(vp.width), Math.ceil(vp.height));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport: vp, canvas }).promise;
    const png = path.join(out, `${name}-p${p}.png`);
    writeFileSync(png, canvas.toBuffer('image/png'));
    pngs.push(path.basename(png));
    const tc = await page.getTextContent();
    pdfjsText += tc.items.map((i) => i.str + (i.hasEOL ? '\n' : ' ')).join('') + '\n';
  }

  // xpdf pdftotext extraction (layout mode keeps rows readable)
  let xpdfText = '';
  try {
    xpdfText = execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', path.join(out, file), '-'], { encoding: 'utf8' });
    writeFileSync(path.join(out, `${name}.txt`), xpdfText);
  } catch (e) {
    xpdfText = 'pdftotext failed: ' + e.message;
  }

  // Required strings: every amount, the totals, names, the payment reference (joined, since a
  // wrapped reference legitimately breaks across lines).
  const fx = fixtures[fixture];
  const flat = (s) => s.replace(/\s+/g, '');
  const pText = flat(xpdfText);
  const jText = flat(pdfjsText);
  const required = [
    fx.client.name,
    fx.seller.name,
    ...fx.lines.map((l) => l.amount),
    ...fx.totals.map((t) => t.value),
    ...(fx.payment?.lines ?? []),
    fx.columns.rate,
  ];
  const missingXpdf = required.filter((s) => !pText.includes(flat(s)));
  const missingPdfjs = required.filter((s) => !jText.includes(flat(s)));

  // Fonts: object dictionaries are uncompressed in both libraries' output.
  const raw = bytes.toString('latin1');
  const baseFonts = [...new Set([...raw.matchAll(/\/BaseFont\s*\/([^\s/<>\]]+)/g)].map((m) => m[1]))];
  const fontFiles = [...raw.matchAll(/\/FontFile2\s+(\d+)\s+0\s+R/g)].length;
  report[name] = {
    lib,
    fixture,
    bytes: bytes.length,
    pages: doc.numPages,
    pngs,
    baseFonts,
    fontFile2Count: fontFiles,
    subsetted: baseFonts.length > 0 && baseFonts.every((b) => /^[A-Z]{6}\+/.test(b)),
    textExtracted: { xpdfChars: xpdfText.length, pdfjsChars: pdfjsText.length },
    missingRequiredXpdf: missingXpdf,
    missingRequiredPdfjs: missingPdfjs,
    lineCountCheck: fx.lines.every((l) => xpdfText.split(l.amount).length - 1 >= 1),
  };
  await (doc.destroy?.() ?? doc.cleanup?.());
}
writeFileSync(path.join(out, 'inspect.json'), JSON.stringify(report, null, 2));
for (const [k, v] of Object.entries(report)) {
  console.log(
    `${k.padEnd(16)} ${String(v.bytes).padStart(7)} B  ${v.pages}p  fonts=${v.baseFonts.join(',')} subset=${v.subsetted}  ` +
      `missing(xpdf)=${JSON.stringify(v.missingRequiredXpdf)} missing(pdfjs)=${JSON.stringify(v.missingRequiredPdfjs)}`,
  );
}
