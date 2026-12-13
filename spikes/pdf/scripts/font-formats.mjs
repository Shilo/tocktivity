// Which font formats does each library accept? (Node, same library code as in the worker.)
// Usage: node scripts/font-formats.mjs <dir with RHT-Regular.woff/.woff2>
// (made from src/fonts/RedHatText-Regular.ttf with fontTools: TTFont(src); f.flavor = "woff"/"woff2"; f.save(...))
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import pdfmake from 'pdfmake';
import { jsPDF } from 'jspdf';

const dir = process.argv[2];
const files = {
  ttf: path.resolve('src/fonts/RedHatText-Regular.ttf'),
  woff: path.join(dir, 'RHT-Regular.woff'),
  woff2: path.join(dir, 'RHT-Regular.woff2'),
};
const sample = 'Hours 12.50 · €1,187,500.00 · Weiß Wrocław';
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy(() => true);
for (const [fmt, file] of Object.entries(files)) {
  // pdfmake
  try {
    pdfmake.fonts = { F: { normal: file, bold: file, italics: file, bolditalics: file } };
    const buf = await pdfmake.createPdf({ content: [{ text: sample, font: 'F', fontFeatures: ['tnum'] }], defaultStyle: { font: 'F' } }).getBuffer();
    const tmp = path.join(os.tmpdir(), `ff-pdfmake-${fmt}.pdf`);
    writeFileSync(tmp, buf);
    const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', tmp, '-'], { encoding: 'utf8' }).trim();
    console.log(`pdfmake ${fmt}: OK ${buf.length} B, text ok=${txt === sample}`);
  } catch (e) {
    console.log(`pdfmake ${fmt}: FAIL ${String(e.message).split('\n')[0]}`);
  }
  // jsPDF
  try {
    const doc = new jsPDF({ unit: 'pt' });
    doc.addFileToVFS('f', readFileSync(file).toString('base64'));
    doc.addFont('f', 'F', 'normal', undefined, 'Identity-H');
    doc.setFont('F', 'normal');
    doc.text(sample, 40, 40);
    const out = Buffer.from(doc.output('arraybuffer'));
    const tmp = path.join(os.tmpdir(), `ff-jspdf-${fmt}.pdf`);
    writeFileSync(tmp, out);
    const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', tmp, '-'], { encoding: 'utf8' }).trim();
    console.log(`jsPDF   ${fmt}: OK ${out.length} B, text ok=${txt === sample} (${JSON.stringify(txt.slice(0, 40))})`);
  } catch (e) {
    console.log(`jsPDF   ${fmt}: FAIL ${String(e.message).split('\n')[0]}`);
  }
}
