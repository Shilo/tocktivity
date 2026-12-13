// pdfmake 0.3 renderer. Runs inside a module Web Worker (worker-pdfmake.ts).
import pdfMake from 'pdfmake/build/pdfmake';
import type { InvoiceDocument } from './invoice-document';
import { theme as T } from './theme';
import { documentNeedsFallback, splitRuns } from './text-runs';
import { loadFont, toBase64, type FontKey } from './fonts';

type Node = Record<string, unknown> | string | Node[];
const C = T.color;
const S = T.size;
const NUM = ['tnum', 'lnum'];

const vfsFiles: Record<string, FontKey> = {
  'RHT-Regular.ttf': 'regular',
  'RHT-SemiBold.ttf': 'semibold',
  'Fallback-Regular.ttf': 'fallbackRegular',
  'Fallback-SemiBold.ttf': 'fallbackSemibold',
};
const loaded = new Set<string>();

async function ensureFonts(fallback: boolean): Promise<void> {
  const wanted = Object.keys(vfsFiles).filter((f) => fallback || !f.startsWith('Fallback'));
  const missing = wanted.filter((f) => !loaded.has(f));
  if (missing.length === 0) return;
  const datas = await Promise.all(missing.map((f) => loadFont(vfsFiles[f])));
  const vfs: Record<string, string> = {};
  missing.forEach((f, i) => {
    vfs[f] = toBase64(datas[i]);
    loaded.add(f);
  });
  pdfMake.addVirtualFileSystem(vfs);
  pdfMake.fonts = {
    RedHat: { normal: 'RHT-Regular.ttf', bold: 'RHT-SemiBold.ttf', italics: 'RHT-Regular.ttf', bolditalics: 'RHT-SemiBold.ttf' },
    ...(loaded.has('Fallback-Regular.ttf') && {
      Fallback: {
        normal: 'Fallback-Regular.ttf',
        bold: 'Fallback-SemiBold.ttf',
        italics: 'Fallback-Regular.ttf',
        bolditalics: 'Fallback-SemiBold.ttf',
      },
    }),
  };
}

/**
 * Text with Greek/Cyrillic runs routed to the fallback face, and very long unbroken tokens
 * (references, hashes) given `wordBreak: 'break-all'` on their own. Without that, pdfmake sizes a
 * '*' table column to the longest unbreakable word and pushes the numeric columns off the page.
 */
const LONG_TOKEN = /(\S{28,})/u;
function t(text: string): Node {
  const parts: Node[] = [];
  for (const piece of text.split(LONG_TOKEN)) {
    if (!piece) continue;
    const long = LONG_TOKEN.test(piece);
    for (const r of splitRuns(piece)) {
      const node: Record<string, unknown> = { text: r.text };
      if (r.fallback) node.font = 'Fallback';
      if (long) node.wordBreak = 'break-all';
      parts.push(Object.keys(node).length === 1 ? r.text : node);
    }
  }
  return parts.length === 1 ? parts[0] : parts;
}
const lines = (arr: string[]): Node => t(arr.join('\n'));

const noRules = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

function header(doc: InvoiceDocument): Node {
  const metaTable = {
    table: {
      widths: ['auto', 'auto'],
      body: doc.meta.map((m) => [
        { text: m.label, fontSize: S.small, color: C.muted, margin: [0, 1.4, 0, 0] },
        { text: t(m.value), fontSize: S.body, alignment: 'right', fontFeatures: NUM },
      ]),
    },
    layout: { ...noRules, paddingLeft: (i: number) => (i === 0 ? 0 : 18), paddingBottom: () => 3.5 },
  };
  return {
    margin: [0, T.margin.top - T.margin.contTop, 0, 0],
    columns: [
      {
        width: '*',
        stack: [
          // Baseline-aligned with the 26 pt title: (26 − 14) × ascent(1.018) − 6 ≈ 6.2 pt.
          { text: t(doc.seller.name), fontSize: S.business, bold: true, color: C.accent, margin: [0, 6.2, 0, 8] },
          { text: lines(doc.seller.addressLines), fontSize: S.small + 0.5, color: C.muted, lineHeight: 1.12 },
          { text: lines(doc.seller.contactLines), fontSize: S.small + 0.5, color: C.muted, lineHeight: 1.12, margin: [0, 5, 0, 0] },
        ],
      },
      {
        width: 'auto',
        stack: [
          { text: doc.title, fontSize: S.title, bold: true, alignment: 'right', characterSpacing: -0.3, margin: [0, -6, 0, 12] },
          { columns: [{ width: '*', text: '' }, { width: 'auto', ...metaTable }] },
        ],
      },
    ],
  };
}

function parties(doc: InvoiceDocument): Node {
  const c = doc.client;
  return {
    margin: [0, 34, 0, 0],
    columnGap: 24,
    columns: [
      {
        width: '*',
        stack: [
          { text: doc.billToLabel, fontSize: S.small, bold: true, color: C.muted, margin: [0, 0, 0, 4] },
          { text: t(c.name), fontSize: S.clientName, bold: true, margin: [0, 0, 0, 3] },
          { text: lines(c.addressLines), fontSize: S.body, lineHeight: 1.12 },
          ...(c.taxId ? [{ text: c.taxId, fontSize: S.small + 0.5, color: C.muted, margin: [0, 4, 0, 0] }] : []),
          ...(doc.servicePeriod
            ? [{ text: t(doc.servicePeriod), fontSize: S.small + 0.5, color: C.muted, margin: [0, 10, 0, 0] }]
            : []),
        ],
      },
      {
        width: 'auto',
        alignment: 'right',
        stack: [
          { text: doc.amountDue.label, fontSize: S.small, bold: true, color: C.muted, margin: [0, 0, 0, 2] },
          { text: doc.amountDue.value, fontSize: S.amountDue, bold: true, fontFeatures: NUM },
          { text: doc.amountDue.note, fontSize: S.small + 0.5, color: C.muted, margin: [0, 2, 0, 0] },
        ],
      },
    ],
  };
}

/** The line table, optionally as rows [from, to) only; `isLastPart` draws the closing rule. */
function lineTable(doc: InvoiceDocument, from = 0, to = doc.lines.length, opts: { marginTop?: number; pageBreak?: boolean } = {}): Node {
  const th = (text: string, right = false) => ({
    text,
    fontSize: S.tableHead,
    bold: true,
    color: C.muted,
    alignment: right ? 'right' : 'left',
  });
  const num = (text: string) => ({ text, fontSize: S.body, alignment: 'right', fontFeatures: NUM, noWrap: true });
  const body: Node[] = [
    [th(doc.columns.description), th(doc.columns.hours, true), th(doc.columns.rate, true), th(doc.columns.amount, true)],
    ...doc.lines.slice(from, to).map((l, k) => [
      {
        id: `row-${from + k}`,
        stack: [
          { text: t(l.description), fontSize: S.body, lineHeight: 1.1 },
          ...(l.detail ? [{ text: t(l.detail), fontSize: S.detail, color: C.muted, margin: [0, 2, 0, 0] }] : []),
        ],
      },
      num(l.hours),
      num(l.rate),
      num(l.amount),
    ]),
  ];
  const last = to === doc.lines.length ? body.length : -1;
  return {
    margin: [0, opts.marginTop ?? 30, 0, 0],
    ...(opts.pageBreak && { pageBreak: 'before' }),
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: ['*', T.table.hours, T.table.rate, T.table.amount],
      body,
    },
    layout: {
      hLineWidth: (i: number) => (i === 0 ? 0 : i === 1 ? 0.75 : i === last ? 0.75 : 0.4),
      hLineColor: (i: number) => (i === 1 || i === last ? C.ink : C.rule),
      vLineWidth: () => 0,
      paddingLeft: (i: number) => (i === 0 ? 0 : T.table.gap),
      paddingRight: () => 0,
      paddingTop: (i: number) => (i === 0 ? 0 : T.table.padY),
      paddingBottom: (i: number) => (i === 0 ? 5 : T.table.padY),
    },
  };
}

function totals(doc: InvoiceDocument): Node {
  const body = doc.totals.map((r) =>
    r.emphasis === 'total'
      ? [
          { text: r.label, fontSize: S.body + 0.5, bold: true, margin: [0, 3.6, 0, 0] },
          { text: r.value, fontSize: S.total, bold: true, alignment: 'right', fontFeatures: NUM, noWrap: true },
        ]
      : [
          { text: r.label, fontSize: S.body, color: C.muted },
          { text: r.value, fontSize: S.body, alignment: 'right', fontFeatures: NUM, noWrap: true },
        ],
  );
  const totalIdx = doc.totals.findIndex((r) => r.emphasis === 'total');
  return {
    margin: [0, 8, 0, 0],
    columns: [
      { width: '*', text: '' },
      {
        width: T.totalsWidth,
        table: { widths: ['*', 'auto'], body },
        layout: {
          ...noRules,
          // No rule when Total is the only row: the table's closing rule is right above it.
          hLineWidth: (i: number) => (i === totalIdx && i > 0 ? 0.75 : 0),
          hLineColor: () => C.ink,
          paddingTop: (i: number) => (i === totalIdx && i > 0 ? 7 : 3),
          paddingBottom: (i: number) => (i === totalIdx ? 0 : 3),
          paddingLeft: (i: number) => (i === 0 ? 0 : 12),
        },
      },
    ],
  };
}

/** Totals + payment instructions: one unbreakable block (payment details sit directly under the total). */
function closing(doc: InvoiceDocument): Node[] {
  const block: Node[] = [totals(doc)];
  if (doc.payment) {
    block.push({
      margin: [0, 28, 0, 0],
      stack: [
        { text: doc.payment.label, fontSize: S.small + 0.5, bold: true, margin: [0, 0, 0, 4] },
        { text: lines(doc.payment.lines), fontSize: S.body - 0.5, lineHeight: 1.18 },
      ],
    });
  }
  const out: Node[] = [{ id: 'totals', unbreakable: true, stack: block }];
  if (doc.notes) out.push({ text: t(doc.notes), fontSize: S.notes, color: C.muted, margin: [0, 18, 0, 0] });
  return out;
}

export async function generatePdfmake(doc: InvoiceDocument): Promise<{ bytes: Uint8Array; fontsMs: number; pages: number }> {
  const t0 = performance.now();
  await ensureFonts(documentNeedsFallback(doc));
  const fontsMs = performance.now() - t0;
  const n = doc.lines.length;

  // Pass 1: normal layout; pageBreakBefore is only used to observe where the last row and the
  // closing block landed. (Returning true for a node *inside* a table cell moves just that cell
  // and splits the row, so pdfmake cannot express "keep with previous rows" directly.)
  let secondLastRowPage = 0;
  let closingPage = 0;
  const observe = (node: { id?: string; pageNumbers?: number[] }) => {
    if (node.id === `row-${n - 2}`) secondLastRowPage = node.pageNumbers?.at(-1) ?? 0;
    if (node.id === 'totals') closingPage = node.pageNumbers?.[0] ?? 0;
    return false;
  };
  let pages = 0;
  let bytes = await render(doc, [lineTable(doc)], observe, (c) => (pages = c));

  // Pass 2, only when the totals block landed on a page without the last two rows: split the
  // table so those rows start a new page (with the repeated header) and travel with the totals.
  if (n >= 3 && closingPage > secondLastRowPage) {
    bytes = await render(
      doc,
      [lineTable(doc, 0, n - 2), lineTable(doc, n - 2, n, { marginTop: 0, pageBreak: true })],
      () => false,
      (c) => (pages = c),
    );
  }
  return { bytes, fontsMs, pages };
}

async function render(
  doc: InvoiceDocument,
  tables: Node[],
  pageBreakBefore: (node: { id?: string; pageNumbers?: number[] }) => boolean,
  onPageCount: (n: number) => void,
): Promise<Uint8Array> {
  const dd = {
    pageSize: doc.pageSize,
    pageMargins: [T.margin.side, T.margin.contTop, T.margin.side, T.margin.bottom],
    info: { title: `${doc.title} ${doc.number}`, author: doc.seller.name, creator: 'Tocktivity' },
    defaultStyle: { font: 'RedHat', fontSize: S.body, color: C.ink, lineHeight: 1.0 },
    header: (page: number) =>
      page === 1
        ? null
        : {
            margin: [T.margin.side, 38, T.margin.side, 0],
            table: {
              widths: ['*'],
              body: [[{ text: t(doc.labels.continuation), fontSize: S.small, color: C.muted }]],
            },
            layout: { ...noRules, hLineWidth: (i: number) => (i === 1 ? 0.4 : 0), hLineColor: () => C.rule, paddingBottom: () => 6 },
          },
    footer: (page: number, count: number) => {
      onPageCount(count);
      return {
        margin: [T.margin.side, 30, T.margin.side, 0],
        columns: [
          { text: t(doc.footerText), fontSize: S.footer, color: C.muted },
          {
            width: 'auto',
            text: doc.labels.pageOf.replace('{n}', String(page)).replace('{m}', String(count)),
            fontSize: S.footer,
            color: C.muted,
            alignment: 'right',
          },
        ],
      };
    },
    pageBreakBefore,
    content: [header(doc), parties(doc), ...tables, ...closing(doc)],
  };
  const buf: Uint8Array = await pdfMake.createPdf(dd as never).getBuffer();
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}
