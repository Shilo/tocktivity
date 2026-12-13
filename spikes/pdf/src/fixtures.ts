import type { InvoiceDocument, InvoiceLine, InvoiceTotalRow, PageSize } from './invoice-document';

// Synthetic fixtures. In the app this is `toInvoiceDocument(invoice)`; here the arithmetic is done
// once, in integer cents, and only formatted strings reach the renderers.

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const hoursFmt = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents: number) => (cents < 0 ? '−' + eur.format(-cents / 100) : eur.format(cents / 100));

interface RawLine { description: string; detail?: string; hundredthsOfHour: number; rateCents: number }

function buildLines(raw: RawLine[]): { lines: InvoiceLine[]; subtotal: number } {
  let subtotal = 0;
  const lines = raw.map((r) => {
    const amount = Math.round((r.hundredthsOfHour * r.rateCents) / 100); // printed hours × printed rate
    subtotal += amount;
    return {
      description: r.description,
      detail: r.detail,
      hours: hoursFmt.format(r.hundredthsOfHour / 100),
      rate: money(r.rateCents),
      amount: money(amount),
    };
  });
  return { lines, subtotal };
}

function buildTotals(subtotal: number, discountPct: number, taxPct: number, taxLabel: string) {
  const rows: InvoiceTotalRow[] = [];
  // A subtotal that equals the total is noise: only show it when something modifies it.
  if (discountPct > 0 || taxPct > 0) rows.push({ label: 'Subtotal', value: money(subtotal) });
  let taxable = subtotal;
  if (discountPct > 0) {
    const d = Math.round((subtotal * discountPct) / 100);
    taxable = subtotal - d;
    rows.push({ label: `Discount ${discountPct}%`, value: money(-d) });
    if (taxPct > 0) rows.push({ label: 'Subtotal after discount', value: money(taxable) });
  }
  let tax = 0;
  if (taxPct > 0) {
    tax = Math.round((taxable * taxPct) / 100);
    rows.push({ label: `${taxLabel} ${taxPct}%`, value: money(tax) });
  }
  const total = taxable + tax;
  rows.push({ label: 'Total (EUR)', value: money(total), emphasis: 'total' });
  return { rows, total };
}

const seller = {
  name: 'Mara Lindqvist · Design & Development',
  addressLines: ['Södra Förstadsgatan 41', '211 43 Malmö', 'Sweden'],
  contactLines: ['mara@lindqvist.studio', '+46 70 123 45 67'],
  taxId: 'VAT SE556677889901',
};

const haldenClient = {
  name: 'Halden & Co',
  addressLines: ['Attn: Accounts Payable', 'Storgata 18', '0184 Oslo', 'Norway'],
  contactLines: [],
};

function base(
  pageSize: PageSize,
  number: string,
  client: InvoiceDocument['client'],
  raw: RawLine[],
  discountPct: number,
  taxPct: number,
  paymentLines: string[],
  opts: { servicePeriod?: string; notes?: string } = {},
): InvoiceDocument {
  const { lines, subtotal } = buildLines(raw);
  const { rows, total } = buildTotals(subtotal, discountPct, taxPct, 'VAT');
  const due = '12 Jan 2027';
  return {
    templateVersion: 1,
    pageSize,
    title: 'Invoice',
    number,
    seller,
    billToLabel: 'Bill to',
    client,
    meta: [
      { label: 'Invoice no.', value: number },
      { label: 'Issue date', value: '13 Dec 2026' },
      { label: 'Due date', value: due },
    ],
    servicePeriod: opts.servicePeriod,
    amountDue: { label: 'Amount due', value: money(total), note: `Due ${due}` },
    columns: { description: 'Description', hours: 'Hours', rate: 'Hourly Rate', amount: 'Amount' },
    lines,
    totals: rows,
    payment: { label: 'Payment instructions', lines: paymentLines },
    notes: opts.notes,
    footerText: `Mara Lindqvist · Org. no. 900101-1234 · ${seller.taxId}`,
    labels: { pageOf: `${number}  ·  Page {n} of {m}`, continuation: `${number} · ${client.name}` },
  };
}

const standardPayment = (ref: string) => [
  'Bank transfer to Mara Lindqvist, Nordea Bank Abp',
  'IBAN SE45 5000 0000 0583 9825 7466 · BIC NDEASESS',
  `Please quote ${ref} as the payment reference.`,
  'Payment terms: 30 days net.',
];

export const short: InvoiceDocument = base(
  'A4',
  'INV-2026-014',
  haldenClient,
  [
    { description: 'Website redesign — discovery and information architecture', detail: '2–13 Nov · 9 entries', hundredthsOfHour: 1450, rateCents: 9500 },
    { description: 'Visual design: homepage and article templates', detail: '16–27 Nov · 14 entries', hundredthsOfHour: 2275, rateCents: 9500 },
    { description: 'Front-end build and CMS integration', detail: '16–30 Nov · 11 entries', hundredthsOfHour: 1825, rateCents: 11000 },
    { description: 'Project management and client calls', detail: 'November · 6 entries', hundredthsOfHour: 425, rateCents: 8500 },
  ],
  0,
  20,
  standardPayment('INV-2026-014'),
  { servicePeriod: 'Service period 1–30 Nov 2026', notes: 'Thank you — it was a pleasure working with the Halden team this month.' },
);

const tasks = [
  'Navigation and footer',
  'Article template: typography pass',
  'Image pipeline and responsive art direction for the editorial pages, including the new hero crops',
  'Client call',
  'Accessibility review of form components and focus states',
  'Search results page',
  'Bug fixes from staging review',
  'Content model changes for case studies, plus migration of the 2024–2026 archive into the new structure',
  'Design QA',
  'Newsletter sign-up flow',
  'Performance budget and image compression',
  'Copy edits',
];
const longRaw: RawLine[] = Array.from({ length: 60 }, (_, i) => {
  const day = 1 + (i % 28);
  const desc = tasks[(i * 7) % tasks.length];
  return {
    description: desc,
    detail: i % 3 === 0 ? `${day} Oct–${day} Nov · ${1 + (i % 5)} ${i % 5 ? 'entries' : 'entry'}` : undefined,
    hundredthsOfHour: 25 + ((i * 137) % 775),
    rateCents: [9500, 11000, 8500][i % 3],
  };
});

export const long: InvoiceDocument = base(
  'A4',
  'INV-2026-015',
  haldenClient,
  longRaw,
  10,
  20,
  standardPayment('INV-2026-015'),
  { servicePeriod: 'Service period 1 Oct – 30 Nov 2026' },
);

const edgeClient = {
  name: 'Halden & Co · Bérénice Weiß (Wrocław) · Ελένη · Ирина',
  addressLines: ['Rue de l’Évêché 7, Bâtiment C', 'ul. Świętokrzyska 30/63, 00-116 Warszawa', 'Ελλάδα / Россия / Polska'],
  contactLines: [],
  taxId: 'VAT PL5250001009',
};
const longDesc =
  'Platform migration and long-term retainer: audit of the legacy publishing stack, data model redesign, editorial workflow interviews with twelve stakeholders across three offices, migration scripts for 48,000 articles, redirects, QA, launch support and handover documentation for the in-house team';
export const edge: InvoiceDocument = base(
  'LETTER',
  'INV-2026-016',
  edgeClient,
  [
    { description: longDesc.slice(0, 300), detail: 'Jan–Nov 2026 · 412 entries', hundredthsOfHour: 1250000, rateCents: 9500 },
    { description: 'Localisation review — Ελληνικά and Русский strings, Łódź office signage', hundredthsOfHour: 1250, rateCents: 11000 },
    { description: 'Supercalifragilisticexpialidociouscomponentlibraryrefactorwithoutanyspacesorhyphensatall', hundredthsOfHour: 75, rateCents: 9500 },
    { description: 'Fixed fee: annual hosting and support', hundredthsOfHour: 0, rateCents: 0 },
  ],
  0,
  0,
  [
    'International transfer (SWIFT) to Mara Lindqvist, Nordea Bank Abp, Malmö',
    'IBAN SE45 5000 0000 0583 9825 7466 · BIC NDEASESS',
    'Reference: HALDENCO-WROCLAW-INV2026016-7F3A9C2B1D4E5F60718293A4B5C6D7E8F9012345ABCDEF0011223344',
    'Remittance token: 0x9f8e7d6c5b4a39281706f5e4d3c2b1a0ffeeddccbbaa998877665544332211000f1e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccdd',
  ],
  { servicePeriod: 'Service period 1 Jan – 30 Nov 2026', notes: 'Zero-rated: reverse charge, Article 196 Council Directive 2006/112/EC.' },
);
// A flat fee line shows a dash in Hours and Hourly Rate (proposal B, section G).
{
  const flatCents = 1850000;
  const l = edge.lines[3];
  l.hours = '—';
  l.rate = '—';
  l.amount = money(flatCents);
  // Recompute totals for the edge fixture including the flat fee.
  const sub = 1250000 * 9500 / 100 + Math.round(1250 * 11000 / 100) + Math.round(75 * 9500 / 100) + flatCents;
  const { rows, total } = buildTotals(sub, 0, 0, 'VAT');
  edge.totals = rows;
  edge.amountDue.value = money(total);
}

// Release check from proposal B: a single row taller than a page.
const tallText = Array.from({ length: 34 }, (_, i) =>
  `Week ${i + 1}: design reviews, implementation of the agreed changes, accessibility checks and stakeholder updates.`,
).join(' ');
export const tall: InvoiceDocument = {
  ...short,
  number: 'INV-2026-017',
  meta: [{ label: 'Invoice no.', value: 'INV-2026-017' }, ...short.meta.slice(1)],
  lines: [short.lines[0], { ...short.lines[1], description: tallText }, ...short.lines.slice(2)],
  labels: { pageOf: 'INV-2026-017  ·  Page {n} of {m}', continuation: 'INV-2026-017 · Halden & Co' },
};

export const fixtures = { short, long, edge, tall } as const;
export type FixtureName = keyof typeof fixtures;
