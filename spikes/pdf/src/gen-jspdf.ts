// jsPDF + jspdf-autotable renderer. Runs inside a module Web Worker (worker-jspdf.ts).
import { jsPDF } from 'jspdf';
import { autoTable, type CellHookData } from 'jspdf-autotable';
import type { InvoiceDocument } from './invoice-document';
import { theme as T, pageDims } from './theme';
import { documentNeedsFallback, splitRuns } from './text-runs';
import { loadFont, toBase64, type FontKey } from './fonts';

const C = T.color;
const S = T.size;
// Red Hat Text vertical metrics (units per em 1000): ascent 1018, descent -305.
const ASC = 1.018;
const BOX = 1.323;

type Family = 'RedHat' | 'RedHatTnum' | 'Fallback';
type Weight = 'normal' | 'bold';

const files: Record<string, { key: FontKey; family: Family; weight: Weight }> = {
  'RHT-Regular.ttf': { key: 'regular', family: 'RedHat', weight: 'normal' },
  'RHT-SemiBold.ttf': { key: 'semibold', family: 'RedHat', weight: 'bold' },
  'RHT-Tnum-Regular.ttf': { key: 'regularTnum', family: 'RedHatTnum', weight: 'normal' },
  'RHT-Tnum-SemiBold.ttf': { key: 'semiboldTnum', family: 'RedHatTnum', weight: 'bold' },
  'Fallback-Regular.ttf': { key: 'fallbackRegular', family: 'Fallback', weight: 'normal' },
  'Fallback-SemiBold.ttf': { key: 'fallbackSemibold', family: 'Fallback', weight: 'bold' },
};
const base64 = new Map<string, string>();

async function ensureFonts(fallback: boolean): Promise<string[]> {
  const wanted = Object.keys(files).filter((f) => fallback || !f.startsWith('Fallback'));
  await Promise.all(
    wanted.filter((f) => !base64.has(f)).map(async (f) => base64.set(f, toBase64(await loadFont(files[f].key)))),
  );
  return wanted;
}

// ---------------------------------------------------------------------------------------------
// A tiny run-aware text engine: jsPDF draws one font per call and cannot fall back per glyph.

interface Run { text: string; family: Family }
interface Line { runs: Run[]; width: number }
interface Style { size: number; weight?: Weight; color?: string; family?: Family; lh?: number; charSpace?: number }

function setStyle(pdf: jsPDF, family: Family, st: Style) {
  pdf.setFont(family, st.weight ?? 'normal');
  pdf.setFontSize(st.size);
}

function measure(pdf: jsPDF, run: Run, st: Style): number {
  setStyle(pdf, run.family, st);
  return pdf.getTextWidth(run.text) + (st.charSpace ?? 0) * run.text.length;
}

function runsOf(text: string, st: Style): Run[] {
  return splitRuns(text).map((r) => ({ text: r.text, family: r.fallback ? 'Fallback' : (st.family ?? 'RedHat') }));
}

/** Greedy word wrap across font runs; words wider than the line break by character. */
function wrap(pdf: jsPDF, text: string, st: Style, maxWidth: number): Line[] {
  const out: Line[] = [];
  for (const para of text.split('\n')) {
    let line: Run[] = [];
    let width = 0;
    const push = () => {
      // trim trailing space
      const last = line[line.length - 1];
      if (last && last.text.endsWith(' ')) {
        const trimmed = { ...last, text: last.text.replace(/ +$/, '') };
        width -= measure(pdf, last, st) - measure(pdf, trimmed, st);
        line[line.length - 1] = trimmed;
      }
      out.push({ runs: line, width });
      line = [];
      width = 0;
    };
    const tokens = para.match(/\S+\s*|\s+/g) ?? [''];
    for (const tok of tokens) {
      const runs = runsOf(tok, st);
      const w = runs.reduce((a, r) => a + measure(pdf, r, st), 0);
      const wNoSpace = w - (tok.endsWith(' ') ? measure(pdf, { text: ' ', family: runs[runs.length - 1].family }, st) : 0);
      if (width + wNoSpace <= maxWidth || line.length === 0 && wNoSpace <= maxWidth) {
        line.push(...runs);
        width += w;
        continue;
      }
      if (line.length) push();
      if (wNoSpace <= maxWidth) {
        line.push(...runs);
        width += w;
        continue;
      }
      // Long unbroken token: break by character.
      for (const r of runs) {
        for (const ch of Array.from(r.text)) {
          const cw = measure(pdf, { text: ch, family: r.family }, st);
          if (width + cw > maxWidth && line.length) push();
          const prev = line[line.length - 1];
          if (prev && prev.family === r.family) prev.text += ch;
          else line.push({ text: ch, family: r.family });
          width += cw;
        }
      }
    }
    if (line.length || out.length === 0) push();
  }
  return out;
}

const lineAdvance = (st: Style) => st.size * BOX * (st.lh ?? 1);

/** Draws lines with their top at y; returns the y below the block. */
function drawLines(pdf: jsPDF, lines: Line[], x: number, y: number, st: Style, align: 'left' | 'right' = 'left'): number {
  pdf.setTextColor(st.color ?? C.ink);
  pdf.setCharSpace(st.charSpace ?? 0);
  const adv = lineAdvance(st);
  for (const line of lines) {
    let cx = align === 'right' ? x - line.width : x;
    const baseline = y + st.size * ASC + (adv - st.size * BOX) / 2;
    for (const r of line.runs) {
      setStyle(pdf, r.family, st);
      pdf.text(r.text, cx, baseline);
      cx += measure(pdf, r, st);
    }
    y += adv;
  }
  pdf.setCharSpace(0);
  return y;
}

function text(pdf: jsPDF, s: string, x: number, y: number, st: Style, maxWidth = 1e6, align: 'left' | 'right' = 'left') {
  return drawLines(pdf, wrap(pdf, s, st, maxWidth), x, y, st, align);
}
function widthOf(pdf: jsPDF, s: string, st: Style) {
  return runsOf(s, st).reduce((a, r) => a + measure(pdf, r, st), 0);
}

function hline(pdf: jsPDF, x1: number, x2: number, y: number, w: number, color: string) {
  pdf.setDrawColor(color);
  pdf.setLineWidth(w);
  pdf.line(x1, y, x2, y);
}

// ---------------------------------------------------------------------------------------------

interface Built { pdf: jsPDF; tableRowPages: number[]; keepViolated: boolean }

function build(doc: InvoiceDocument, fonts: string[], breakBeforeRow: number | null): Built {
  const pdf = new jsPDF({ unit: 'pt', format: doc.pageSize === 'A4' ? 'a4' : 'letter', compress: true, putOnlyUsedFonts: true });
  for (const f of fonts) {
    pdf.addFileToVFS(f, base64.get(f)!);
    pdf.addFont(f, files[f].family, files[f].weight, undefined, 'Identity-H');
  }
  pdf.setProperties({ title: `${doc.title} ${doc.number}`, author: doc.seller.name, creator: 'Tocktivity' });

  const [W, H] = pageDims[doc.pageSize];
  const L = T.margin.side;
  const R = W - T.margin.side;
  const bottom = H - T.margin.bottom;
  let y: number = T.margin.top;

  // --- Top band -------------------------------------------------------------------------------
  const nameSt: Style = { size: S.business, weight: 'bold', color: C.accent };
  const titleSt: Style = { size: S.title, weight: 'bold', charSpace: -0.3 };
  const meta = { label: { size: S.small, color: C.muted } as Style, value: { size: S.body, family: 'RedHatTnum' } as Style };
  const metaValueW = Math.max(...doc.meta.map((m) => widthOf(pdf, m.value, meta.value)));
  const metaLabelW = Math.max(...doc.meta.map((m) => widthOf(pdf, m.label, meta.label)));
  const metaX = R - metaValueW - 18 - metaLabelW;

  let ry = text(pdf, doc.title, R, y - 6, titleSt, 1e6, 'right') + 12;
  for (const m of doc.meta) {
    text(pdf, m.label, metaX, ry + 1.4, meta.label);
    ry = text(pdf, m.value, R, ry, meta.value, 1e6, 'right') + 3.5;
  }
  const leftW = metaX - L - 24;
  let ly = text(pdf, doc.seller.name, L, y + 6.2, nameSt, leftW) + 8; // baseline-aligned with the title
  const addrSt: Style = { size: S.small + 0.5, color: C.muted, lh: 1.12 };
  ly = text(pdf, doc.seller.addressLines.join('\n'), L, ly, addrSt, leftW) + 5;
  ly = text(pdf, doc.seller.contactLines.join('\n'), L, ly, addrSt, leftW);
  y = Math.max(ly, ry) + 34;

  // --- Parties --------------------------------------------------------------------------------
  const dueValueSt: Style = { size: S.amountDue, weight: 'bold', family: 'RedHatTnum' };
  const dueW = Math.max(widthOf(pdf, doc.amountDue.value, dueValueSt), widthOf(pdf, doc.amountDue.note, addrSt));
  const clientW = R - dueW - 24 - L;
  let cy = text(pdf, doc.billToLabel, L, y, { size: S.small, weight: 'bold', color: C.muted }) + 4;
  cy = text(pdf, doc.client.name, L, cy, { size: S.clientName, weight: 'bold' }, clientW) + 3;
  cy = text(pdf, doc.client.addressLines.join('\n'), L, cy, { size: S.body, lh: 1.12 }, clientW);
  if (doc.client.taxId) cy = text(pdf, doc.client.taxId, L, cy + 4, addrSt, clientW);
  if (doc.servicePeriod) cy = text(pdf, doc.servicePeriod, L, cy + 10, addrSt, clientW);
  let dy = text(pdf, doc.amountDue.label, R, y, { size: S.small, weight: 'bold', color: C.muted }, 1e6, 'right') + 2;
  dy = text(pdf, doc.amountDue.value, R, dy, dueValueSt, 1e6, 'right') + 2;
  dy = text(pdf, doc.amountDue.note, R, dy, addrSt, 1e6, 'right');
  y = Math.max(cy, dy) + 30;

  // --- Line table -----------------------------------------------------------------------------
  const descSt: Style = { size: S.body, lh: 1.1 };
  const detailSt: Style = { size: S.detail, color: C.muted };
  const descWidth = R - L - (T.table.hours + T.table.rate + T.table.amount + 3 * T.table.gap);
  const pad = T.table.padY;
  const contTop = T.margin.contTop + 6;
  // A visual row is one table row, or one page-sized slice of a line whose description is taller
  // than a page (autoTable would split such a row, but it cannot split our custom-drawn cell).
  type VRow = { line: number; desc: Line[]; detail: Line[]; height: number; first: boolean; last: boolean };
  const maxDescH = H - contTop - T.margin.bottom - 24 - 2 * pad - 4;
  const vrows: VRow[] = [];
  doc.lines.forEach((l, line) => {
    const desc = wrap(pdf, l.description, descSt, descWidth);
    const detail = l.detail ? wrap(pdf, l.detail, detailSt, descWidth) : [];
    const detailH = detail.length ? 2 + detail.length * lineAdvance(detailSt) : 0;
    const perPage = Math.max(1, Math.floor(maxDescH / lineAdvance(descSt)));
    for (let k = 0; k === 0 || k < desc.length; k += perPage) {
      const part = desc.slice(k, k + perPage);
      const last = k + perPage >= desc.length;
      const extra = last && desc.length > perPage && part.length * lineAdvance(descSt) + detailH > maxDescH;
      vrows.push({ line, desc: part, detail: last && !extra ? detail : [], height: part.length * lineAdvance(descSt) + (last && !extra ? detailH : 0), first: k === 0, last: last && !extra });
      if (extra) vrows.push({ line, desc: [], detail, height: detailH, first: false, last: true });
    }
  });
  const rowPage: number[] = [];
  const head = [[doc.columns.description, doc.columns.hours, doc.columns.rate, doc.columns.amount]];
  const body = vrows.map(() => ['', '', '', '']);

  const contDrawn = new Set<number>();
  const drawContinuation = () => {
    const p = pdf.getCurrentPageInfo().pageNumber;
    if (p === 1 || contDrawn.has(p)) return;
    contDrawn.add(p);
    const yy = text(pdf, doc.labels.continuation, L, 38, { size: S.small, color: C.muted });
    hline(pdf, L, R, yy + 6, 0.4, C.rule);
  };

  const tableOpts = (rows: string[][], startY: number, rowOffset: number) => ({
    startY,
    head,
    body: rows,
    theme: 'plain' as const,
    showHead: 'everyPage' as const,
    rowPageBreak: 'avoid' as const,
    margin: { left: L, right: W - R, top: contTop, bottom: T.margin.bottom },
    styles: {
      font: 'RedHatTnum',
      fontSize: S.body,
      textColor: C.ink,
      cellPadding: { top: pad, bottom: pad, left: T.table.gap, right: 0 },
      lineWidth: 0,
      overflow: 'linebreak' as const,
      minCellHeight: 0,
    },
    headStyles: {
      font: 'RedHat',
      fontStyle: 'bold' as const,
      fontSize: S.tableHead,
      textColor: C.muted,
      cellPadding: { top: 0, bottom: 5, left: T.table.gap, right: 0 },
    },
    columnStyles: {
      0: { cellWidth: 'auto' as const, cellPadding: { top: pad, bottom: pad, left: 0, right: 0 } },
      1: { cellWidth: T.table.hours + T.table.gap, halign: 'right' as const },
      2: { cellWidth: T.table.rate + T.table.gap, halign: 'right' as const },
      3: { cellWidth: T.table.amount + T.table.gap, halign: 'right' as const },
    },
    didParseCell: (d: CellHookData) => {
      if (d.section === 'head') {
        if (d.column.index === 0) d.cell.styles.cellPadding = { top: 0, bottom: 5, left: 0, right: 0 };
        else d.cell.styles.halign = 'right';
      }
      if (d.section === 'body') {
        // autoTable only paginates and sizes rows; every body cell is drawn by didDrawCell so
        // description and figures share one baseline.
        if (d.column.index === 0) d.cell.styles.minCellHeight = vrows[rowOffset + d.row.index].height + 2 * pad;
        else d.cell.text = [];
      }
    },
    willDrawPage: () => drawContinuation(),
    didDrawCell: (d: CellHookData) => {
      const c = d.cell;
      if (d.section === 'head' && d.column.index === 0) hline(pdf, L, R, c.y + c.height, 0.75, C.ink);
      if (d.section !== 'body' || d.column.index !== 0) return;
      const v = vrows[rowOffset + d.row.index];
      rowPage[v.line] = pdf.getCurrentPageInfo().pageNumber;
      const yy = drawLines(pdf, v.desc, c.x, c.y + pad, descSt);
      if (v.detail.length) drawLines(pdf, v.detail, c.x, yy + (v.desc.length ? 2 : 0), detailSt);
      if (v.first) {
        // Figures appear once, on the first slice of a line.
        const l = doc.lines[v.line];
        const numSt: Style = { ...descSt, family: 'RedHatTnum' };
        const rateRight = R - T.table.amount - T.table.gap;
        text(pdf, l.amount, R, c.y + pad, numSt, 1e6, 'right');
        text(pdf, l.rate, rateRight, c.y + pad, numSt, 1e6, 'right');
        text(pdf, l.hours, rateRight - T.table.rate - T.table.gap, c.y + pad, numSt, 1e6, 'right');
      }
      const lastLine = v.line === doc.lines.length - 1 && v.last;
      if (v.last) hline(pdf, L, R, c.y + c.height, lastLine ? 0.75 : 0.4, lastLine ? C.ink : C.rule);
    },
  });

  if (breakBeforeRow === null) {
    autoTable(pdf, tableOpts(body, y, 0));
  } else {
    const at = vrows.findIndex((v) => v.line === breakBeforeRow);
    autoTable(pdf, tableOpts(body.slice(0, at), y, 0));
    pdf.addPage();
    drawContinuation();
    autoTable(pdf, tableOpts(body.slice(at), contTop, at));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (pdf as any).lastAutoTable.finalY + 8;

  // --- Closing block: totals + payment instructions, kept together ---------------------------------
  const totW = T.totalsWidth;
  const rowSt: Style = { size: S.body };
  const totalIdx = doc.totals.findIndex((r) => r.emphasis === 'total');
  const labelSt: Style = { size: S.small + 0.5, weight: 'bold' };
  const paySt: Style = { size: S.body - 0.5, lh: 1.18 };
  const payLines = doc.payment ? wrap(pdf, doc.payment.lines.join('\n'), paySt, R - L) : [];
  const ruleAbove = (i: number) => i === totalIdx && i > 0;
  const totalsHeight = doc.totals.reduce(
    (a, r, i) => a + (r.emphasis === 'total' ? (ruleAbove(i) ? 7 : 3) + lineAdvance({ size: S.total }) : 6 + lineAdvance(rowSt)),
    0,
  );
  const payHeight = doc.payment ? 28 + lineAdvance(labelSt) + 4 + payLines.length * lineAdvance(paySt) : 0;
  if (y + totalsHeight + payHeight > bottom) {
    pdf.addPage();
    drawContinuation();
    y = contTop as number;
  }
  const closingPage = pdf.getCurrentPageInfo().pageNumber;
  for (const [i, r] of doc.totals.entries()) {
    if (i === totalIdx) {
      if (ruleAbove(i)) hline(pdf, R - totW, R, y, 0.75, C.ink);
      y += ruleAbove(i) ? 7 : 3;
      text(pdf, r.label, R - totW, y + 3.6, { size: S.body + 0.5, weight: 'bold' });
      y = text(pdf, r.value, R, y, { size: S.total, weight: 'bold', family: 'RedHatTnum' }, 1e6, 'right');
    } else {
      text(pdf, r.label, R - totW, y + 3, { ...rowSt, color: C.muted });
      y = text(pdf, r.value, R, y + 3, { ...rowSt, family: 'RedHatTnum' }, 1e6, 'right') + 3;
    }
  }
  if (doc.payment) {
    y += 28;
    y = text(pdf, doc.payment.label, L, y, labelSt) + 4;
    y = drawLines(pdf, payLines, L, y, paySt);
  }
  if (doc.notes) {
    const notesSt: Style = { size: S.notes, color: C.muted };
    const nl = wrap(pdf, doc.notes, notesSt, R - L);
    y += 18;
    if (y + nl.length * lineAdvance(notesSt) > bottom) {
      pdf.addPage();
      drawContinuation();
      y = contTop as number;
    }
    drawLines(pdf, nl, L, y, notesSt);
  }

  // --- Footers: Page N of M once the page count is known -------------------------------------------
  const n = pdf.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    pdf.setPage(p);
    const fy = H - T.margin.bottom + 30;
    const fs: Style = { size: S.footer, color: C.muted };
    text(pdf, doc.footerText, L, fy, fs, R - L - 120);
    text(pdf, doc.labels.pageOf.replace('{n}', String(p)).replace('{m}', String(n)), R, fy, fs, 1e6, 'right');
  }
  // The totals must share their page with at least the last two lines.
  const keepViolated = doc.lines.length >= 3 && closingPage > rowPage[doc.lines.length - 2];
  return { pdf, tableRowPages: rowPage, keepViolated };
}

export async function generateJspdf(doc: InvoiceDocument): Promise<{ bytes: Uint8Array; fontsMs: number; pages: number }> {
  const t0 = performance.now();
  const fonts = await ensureFonts(documentNeedsFallback(doc));
  const fontsMs = performance.now() - t0;

  let built = build(doc, fonts, null);
  // Keep the totals with at least the last two rows: if they landed on a page without them,
  // lay out again with a page break before the second-to-last row (a measure-then-render pass).
  if (built.keepViolated) {
    built = build(doc, fonts, doc.lines.length - 2);
  }
  const buf = built.pdf.output('arraybuffer');
  return { bytes: new Uint8Array(buf), fontsMs, pages: built.pdf.getNumberOfPages() };
}
