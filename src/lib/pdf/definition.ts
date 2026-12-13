// InvoiceDocument → pdfmake document definition. Pure: no pdfmake import, no I/O, no arithmetic on money.
// Every printed label and number comes from the InvoiceDocument (D8/D15); this file only lays it out.
// Layout reference: docs/architecture/spike-pdf.md (spikes/pdf/out/pdfmake-short-p1.png).
import type {
  Content,
  ContentTable,
  CustomTableLayout,
  Node,
  NodeQueries,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import type { DocLine, InvoiceDocument } from '$lib/domain/types';

export const BASE_FONT = 'RedHatText';
export const FALLBACK_FONT = 'NotoSansFallback';

// Points. Tokens shared with the spike so the look matches what the lead approved.
const T = {
  margin: { side: 48, top: 46, bottom: 66, contTop: 74 },
  color: { ink: '#0e1f29', muted: '#4a5d66', rule: '#b9c6cb', accent: '#013441' },
  size: { business: 14, title: 26, small: 8.5, body: 10, detail: 8.75, clientName: 11, amountDue: 17, total: 14, notes: 9.25, footer: 8 },
  table: { hours: 56, rate: 90, amount: 90, padY: 7, gap: 14 },
  totalsWidth: 236,
} as const;
const C = T.color;
const S = T.size;
/** Tabular lining figures for every numeric column. */
const NUM: ('tnum' | 'lnum')[] = ['tnum', 'lnum'];
/** Rows that must share the totals' page (research 03 §G). */
export const KEEP_ROWS = 2;
export const TOTALS_ID = 'totals';
export const rowId = (i: number) => `row-${i}`;

// ---------------------------------------------------------------------------------------------
// Text runs

// Red Hat Text has no Greek or Cyrillic; neither does pdfmake fall back per glyph.
const FALLBACK_CHAR = /[Ͱ-Ͽἀ-῿Ѐ-ԯ]/u;
const FALLBACK_RUN = /([Ͱ-Ͽἀ-῿Ѐ-ԯ]+(?:[ ’'-][Ͱ-Ͽἀ-῿Ѐ-ԯ]+)*)/u;
// A token this long with no break opportunity (a bank reference, a hash) would set the minimum width of
// the '*' Description column and push the figures off the page, so it may break anywhere.
const LONG_TOKEN = /(\S{28,})/u;

function collectStrings(value: unknown, out: string[]): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectStrings(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectStrings(v, out);
  return out;
}

/** True when any printed string needs the Greek/Cyrillic fallback face (the worker then fetches it). */
export function needsFallbackFont(doc: InvoiceDocument): boolean {
  return collectStrings(doc, []).some((s) => FALLBACK_CHAR.test(s));
}

/** A text value with fallback-script runs and over-long tokens marked up. */
export function runs(text: string): string | Content[] {
  const parts: (string | Content)[] = [];
  for (const piece of text.split(LONG_TOKEN)) {
    if (!piece) continue;
    const long = LONG_TOKEN.test(piece);
    for (const r of piece.split(FALLBACK_RUN)) {
      if (!r) continue;
      const fallback = FALLBACK_CHAR.test(r);
      if (!fallback && !long) parts.push(r);
      else parts.push({ text: r, ...(fallback && { font: FALLBACK_FONT }), ...(long && { wordBreak: 'break-all' as const }) });
    }
  }
  if (parts.length === 0) return '';
  if (parts.length === 1 && typeof parts[0] === 'string') return parts[0];
  return parts as Content[];
}

const joined = (lines: string[]) => runs(lines.join('\n'));

/**
 * Characters Intl emits that Red Hat Text lacks, mapped to an equivalent it has: fr-FR and others group
 * thousands with U+202F NARROW NO-BREAK SPACE, which would print as a missing glyph.
 */
const SUBSTITUTE: [RegExp, string][] = [[/\u202F/g, '\u00A0']];
function printable<T>(value: T): T {
  if (typeof value === 'string') return SUBSTITUTE.reduce((s, [re, to]) => s.replace(re, to), value as string) as T;
  if (Array.isArray(value)) return value.map(printable) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, printable(v)])) as T;
  }
  return value;
}

// ---------------------------------------------------------------------------------------------
// Blocks

const noRules: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

function statusMark(doc: InvoiceDocument): string | null {
  if (doc.isDraft) return doc.labels.draft;
  if (doc.status === 'void') return doc.labels.void;
  return null;
}

function metaRows(doc: InvoiceDocument): [string, string][] {
  const rows: [string, string][] = [];
  if (!doc.isDraft && doc.number) rows.push([doc.labels.number, doc.number]);
  rows.push([doc.labels.issueDate, doc.issueDate], [doc.labels.dueDate, doc.dueDate]);
  if (doc.status === 'paid' && doc.paidOn) rows.push([doc.labels.paidOn, doc.paidOn]);
  return rows;
}

function header(doc: InvoiceDocument): Content {
  const f = doc.from;
  const second = f.contactName && f.contactName !== f.name ? f.contactName : '';
  const contact = [f.contactName && f.contactName !== f.name ? f.contactName : '', f.email].filter(Boolean);
  const mark = statusMark(doc);
  const meta: ContentTable = {
    table: {
      widths: ['auto', 'auto'],
      body: metaRows(doc).map(([label, value]) => [
        { text: label, fontSize: S.small, color: C.muted, margin: [0, 1.4, 0, 0] },
        { text: runs(value), fontSize: S.body, alignment: 'right', fontFeatures: NUM },
      ]),
    },
    layout: { ...noRules, paddingLeft: (i) => (i === 0 ? 0 : 18), paddingBottom: () => 3.5 },
  };
  return {
    // Page 1 has no continuation header, so it reclaims that space.
    margin: [0, T.margin.top - T.margin.contTop, 0, 0],
    columns: [
      {
        width: '*',
        stack: [
          // Baseline-aligned with the 26 pt title.
          { text: runs(f.name), fontSize: S.business, bold: true, color: C.accent, margin: [0, 6.2, 0, second ? 1.5 : 8] },
          // The line under the business name: a person's name or what the business does.
          ...(second ? [{ text: runs(second), fontSize: S.body, color: C.ink, margin: [0, 0, 0, 7] as [number, number, number, number] }] : []),
          ...(f.addressLines.length
            ? [{ text: joined(f.addressLines), fontSize: S.small + 0.5, color: C.muted, lineHeight: 1.12 }]
            : []),
          ...(contact.length
            ? [{ text: joined(contact), fontSize: S.small + 0.5, color: C.muted, lineHeight: 1.12, margin: [0, 5, 0, 0] }]
            : []),
        ] as Content[],
      },
      {
        width: 'auto',
        stack: [
          { text: doc.labels.title, fontSize: S.title, bold: true, alignment: 'right', characterSpacing: -0.3, margin: [0, -6, 0, mark ? 0 : 12] },
          ...(mark
            ? [{ text: mark, fontSize: 12, bold: true, color: C.muted, alignment: 'right', characterSpacing: 0.4, margin: [0, 0, 0, 10] }]
            : []),
          { columns: [{ width: '*', text: '' }, { width: 'auto', ...meta }] },
        ] as Content[],
      },
    ],
  };
}

function parties(doc: InvoiceDocument): Content {
  const c = doc.billTo;
  const paid = doc.status === 'paid';
  const summary: Content[] =
    doc.status === 'void'
      ? [
          { text: doc.labels.total, fontSize: S.small, bold: true, color: C.muted, margin: [0, 0, 0, 2] },
          { text: doc.total, fontSize: S.amountDue, bold: true, fontFeatures: NUM, color: C.muted },
        ]
      : [
          { text: paid ? doc.labels.total : 'Amount due', fontSize: S.small, bold: true, color: C.muted, margin: [0, 0, 0, 2] },
          { text: doc.total, fontSize: S.amountDue, bold: true, fontFeatures: NUM },
          {
            text: paid && doc.paidOn ? `${doc.labels.paidOn} ${doc.paidOn}` : `${doc.labels.dueDate} ${doc.dueDate}`,
            fontSize: S.small + 0.5,
            color: C.muted,
            margin: [0, 2, 0, 0],
          },
        ];
  return {
    margin: [0, 34, 0, 0],
    columnGap: 24,
    columns: [
      {
        width: '*',
        stack: [
          { text: doc.labels.billTo, fontSize: S.small, bold: true, color: C.muted, margin: [0, 0, 0, 4] },
          { text: runs(c.name), fontSize: S.clientName, bold: true, margin: [0, 0, 0, 3] },
          ...(c.contactName && c.contactName !== c.name ? [{ text: runs(c.contactName), fontSize: S.body, margin: [0, 0, 0, 2] }] : []),
          ...(c.addressLines.length ? [{ text: joined(c.addressLines), fontSize: S.body, lineHeight: 1.12 }] : []),
          ...(c.email ? [{ text: runs(c.email), fontSize: S.small + 0.5, color: C.muted, margin: [0, 4, 0, 0] }] : []),
          ...(doc.period
            ? [{ text: runs(`${doc.labels.period} ${doc.period}`), fontSize: S.small + 0.5, color: C.muted, margin: [0, 10, 0, 0] }]
            : []),
        ] as Content[],
      },
      { width: 'auto', alignment: 'right', stack: summary },
    ],
  };
}

/** What a line prints in each column. A charge line never shows hours or a rate. */
export function lineCells(line: DocLine): { description: string; hours: string; rate: string; amount: string } {
  const charge = line.kind === 'charge';
  return { description: line.description, hours: charge ? '—' : line.hours, rate: charge ? '—' : line.rate, amount: line.amount };
}

export function headerLabels(doc: InvoiceDocument): [string, string, string, string] {
  return [doc.labels.description, doc.labels.hours, doc.labels.rate, doc.labels.amount];
}

/** The line table, or rows [from, to) of it. Every part repeats the header row on each page. */
function lineTable(doc: InvoiceDocument, from: number, to: number, opts: { marginTop?: number; pageBreak?: boolean } = {}): ContentTable {
  const [hDesc, hHours, hRate, hAmount] = headerLabels(doc);
  const th = (text: string, right = false): Content => ({
    text,
    fontSize: S.small,
    bold: true,
    color: C.muted,
    alignment: right ? 'right' : 'left',
  });
  const num = (text: string): Content => ({ text, fontSize: S.body, alignment: 'right', fontFeatures: NUM, noWrap: true });
  const body: Content[][] = [
    [th(hDesc), th(hHours, true), th(hRate, true), th(hAmount, true)],
    ...doc.lines.slice(from, to).map((l, k) => {
      const cells = lineCells(l);
      return [
        { id: rowId(from + k), stack: [{ text: runs(cells.description), fontSize: S.body, lineHeight: 1.1 }] },
        num(cells.hours),
        num(cells.rate),
        num(cells.amount),
      ];
    }),
  ];
  const closingRule = to === doc.lines.length ? body.length : -1;
  return {
    margin: [0, opts.marginTop ?? 30, 0, 0],
    ...(opts.pageBreak && { pageBreak: 'before' as const }),
    table: { headerRows: 1, dontBreakRows: true, widths: ['*', T.table.hours, T.table.rate, T.table.amount], body },
    layout: {
      hLineWidth: (i) => (i === 0 ? 0 : i === 1 || i === closingRule ? 0.75 : 0.4),
      hLineColor: (i) => (i === 1 || i === closingRule ? C.ink : C.rule),
      vLineWidth: () => 0,
      paddingLeft: (i) => (i === 0 ? 0 : T.table.gap),
      paddingRight: () => 0,
      paddingTop: (i) => (i === 0 ? 0 : T.table.padY),
      paddingBottom: (i) => (i === 0 ? 5 : T.table.padY),
    },
  };
}

/** Totals rows in print order. Subtotal is shown only when something modifies it. */
export function totalRows(doc: InvoiceDocument): { label: string; value: string; total?: true }[] {
  const rows: { label: string; value: string; total?: true }[] = [];
  if (doc.discount || doc.tax) rows.push({ label: doc.labels.subtotal, value: doc.subtotal });
  if (doc.discount) rows.push({ label: doc.discount.label, value: doc.discount.amount });
  if (doc.tax) rows.push({ label: doc.tax.label, value: doc.tax.amount });
  rows.push({ label: `${doc.labels.total} (${doc.currency})`, value: doc.total, total: true });
  return rows;
}

function totals(doc: InvoiceDocument): Content {
  const rows = totalRows(doc);
  const totalIdx = rows.length - 1;
  const body: Content[][] = rows.map((r) =>
    r.total
      ? [
          { text: r.label, fontSize: S.body + 0.5, bold: true, margin: [0, 3.6, 0, 0] },
          { text: r.value, fontSize: S.total, bold: true, alignment: 'right', fontFeatures: NUM, noWrap: true },
        ]
      : [
          { text: runs(r.label), fontSize: S.body, color: C.muted },
          { text: r.value, fontSize: S.body, alignment: 'right', fontFeatures: NUM, noWrap: true },
        ],
  );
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
          hLineWidth: (i) => (i === totalIdx && i > 0 ? 0.75 : 0),
          hLineColor: () => C.ink,
          paddingTop: (i) => (i === totalIdx && i > 0 ? 7 : 3),
          paddingBottom: (i) => (i === totalIdx ? 0 : 3),
          paddingLeft: (i) => (i === 0 ? 0 : 12),
        },
      },
    ],
  };
}

/** Totals + payment instructions travel as one block; notes may flow on. */
function closing(doc: InvoiceDocument): Content[] {
  const block: Content[] = [totals(doc)];
  if (doc.paymentInstructions.length) {
    block.push({
      margin: [0, 28, 0, 0],
      stack: [
        { text: doc.labels.paymentInstructions, fontSize: S.small + 0.5, bold: true, margin: [0, 0, 0, 4] },
        { text: joined(doc.paymentInstructions), fontSize: S.body - 0.5, lineHeight: 1.18 },
      ],
    });
  }
  // `id` is honoured by pdfmake on any node (it reaches pageBreakBefore); the typings omit it on stacks.
  const out: Content[] = [{ id: TOTALS_ID, unbreakable: true, stack: block } as Content];
  if (doc.notes.length) out.push({ text: joined(doc.notes), fontSize: S.notes, color: C.muted, margin: [0, 18, 0, 0] });
  return out;
}

function docRef(doc: InvoiceDocument): string {
  const mark = statusMark(doc);
  if (!doc.number) return mark ?? doc.labels.title;
  return mark ? `${doc.number} · ${mark}` : doc.number;
}

// ---------------------------------------------------------------------------------------------
// Definition and the two-pass layout

export interface LayoutOptions {
  /** Start a new page (with the header) at this line index, so those rows travel with the totals. */
  splitAt?: number | null;
  /** Sees every laid-out node; used by pass 1 to learn where rows and totals landed. */
  observe?: (node: Node) => void;
}

export function invoiceDefinition(source: InvoiceDocument, opts: LayoutOptions = {}): TDocumentDefinitions {
  const doc = printable(source);
  const n = doc.lines.length;
  const split = opts.splitAt != null && opts.splitAt > 0 && opts.splitAt < n ? opts.splitAt : null;
  const tables =
    split === null
      ? [lineTable(doc, 0, n)]
      : [lineTable(doc, 0, split), lineTable(doc, split, n, { marginTop: 0, pageBreak: true })];
  const ref = docRef(doc);
  const footerLeft = doc.from.taxId ? `${doc.from.name} · ${doc.labels.taxId} ${doc.from.taxId}` : doc.from.name;

  return {
    pageSize: doc.paper === 'Letter' ? 'LETTER' : 'A4',
    pageMargins: [T.margin.side, T.margin.contTop, T.margin.side, T.margin.bottom],
    language: doc.locale,
    info: {
      title: doc.number ? `${doc.labels.title} ${doc.number}` : `${doc.labels.title} (${ref})`,
      author: doc.from.name,
      creator: 'Tocktivity',
    },
    defaultStyle: { font: BASE_FONT, fontSize: S.body, color: C.ink, lineHeight: 1 },
    header: (page) =>
      page === 1
        ? null
        : {
            margin: [T.margin.side, 38, T.margin.side, 0],
            table: { widths: ['*'], body: [[{ text: runs(`${ref} · ${doc.billTo.name}`), fontSize: S.small, color: C.muted }]] },
            layout: { ...noRules, hLineWidth: (i) => (i === 1 ? 0.4 : 0), hLineColor: () => C.rule, paddingBottom: () => 6 },
          },
    footer: (page, count) => ({
      margin: [T.margin.side, 30, T.margin.side, 0],
      columns: [
        { text: runs(footerLeft), fontSize: S.footer, color: C.muted },
        { width: 'auto', text: `${ref}  ·  Page ${page} of ${count}`, fontSize: S.footer, color: C.muted, alignment: 'right' },
      ],
    }),
    pageBreakBefore: (node: Node, _q: NodeQueries) => {
      opts.observe?.(node);
      return false;
    },
    content: [header(doc), parties(doc), ...tables, ...closing(doc)],
  };
}

/**
 * Lays the document out once and, only if the totals landed on a page without the last two lines,
 * again with the table split so those lines start a page (with the header) and travel with the totals.
 * pdfmake cannot express "keep with previous rows": breaking before a node inside a cell splits the row.
 */
export async function renderInvoice(
  doc: InvoiceDocument,
  render: (dd: TDocumentDefinitions) => Promise<Uint8Array>,
): Promise<Uint8Array> {
  const n = doc.lines.length;
  let keepRowPage = 0;
  let totalsPage = 0;
  const observe = (node: Node) => {
    if (node.id === rowId(n - KEEP_ROWS)) keepRowPage = node.pageNumbers.at(-1) ?? 0;
    if (node.id === TOTALS_ID) totalsPage = node.pageNumbers[0] ?? 0;
  };
  const first = await render(invoiceDefinition(doc, { observe }));
  if (n > KEEP_ROWS && totalsPage > keepRowPage && keepRowPage > 0) {
    return render(invoiceDefinition(doc, { splitAt: n - KEEP_ROWS }));
  }
  return first;
}
