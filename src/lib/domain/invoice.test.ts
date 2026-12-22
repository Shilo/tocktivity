import { describe, expect, test } from 'vitest';
import {
  applyLineEdits,
  buildChargeLines,
  buildSnapshot,
  buildTimeLines,
  carryEdits,
  displayStatus,
  formatInvoiceNumber,
  ineligibleReason,
  invoicePeriod,
  invoiceTotals,
  nextInvoiceSequence,
  normalizeDescription,
  overlapSeconds,
} from './invoice';
import { toInvoiceDocument } from './document';
import { englishInvoice } from './labels';
import type { Grouping, Invoice, Settings, TimeEntry, TimeLine } from './types';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const T0 = Date.UTC(2026, 10, 2, 9);
let n = 0;
function entry(p: Partial<TimeEntry> & { ms?: number }): TimeEntry {
  const start = p.startedAt ?? T0 + n * 3_600_000;
  const segments = p.segments ?? [{ start, end: start + (p.ms ?? 3_600_000) }];
  const last = segments[segments.length - 1]!;
  return {
    id: p.id ?? `e${++n}`,
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    clientId: p.clientId ?? 'c1',
    projectId: p.projectId === undefined ? 'p1' : p.projectId,
    description: p.description ?? '',
    segments,
    startedAt: segments[0]!.start,
    stoppedAt: p.stoppedAt === undefined ? last.end : p.stoppedAt,
    billable: p.billable ?? true,
    rate: p.rate === undefined ? 5000 : p.rate,
    rateSource: 'client',
    ...(p.invoiceId ? { invoiceId: p.invoiceId } : {}),
  };
}

const FALLBACK = 'Professional services';
const names = (id: string) => ({ p1: 'Website', p2: 'Backend' })[id];

describe('eligibility', () => {
  test.each([
    ['ok', {}, null],
    ['other client', { clientId: 'c2' }, 'otherClient'],
    ['claimed', { invoiceId: 'i1' }, 'invoiced'],
    ['running', { segments: [{ start: T0, end: null }], stoppedAt: null }, 'active'],
    ['paused', { segments: [{ start: T0, end: T0 + 5000 }], stoppedAt: null }, 'active'],
    ['unbillable', { billable: false }, 'notBillable'],
    ['under a second', { ms: 999 }, 'noTime'],
  ] as const)('%s', (_n, p, reason) => {
    expect(ineligibleReason(entry(p as Partial<TimeEntry>), 'c1')).toBe(reason);
  });
});

describe('grouping', () => {
  test('task lines merge descriptions after trimming and case-folding, and show the first spelling', () => {
    const es = [
      entry({ description: 'Fix  login bug ' }),
      entry({ description: 'fix login bug' }),
      entry({ description: 'Deploy' }),
      entry({ description: 'fix login bug', rate: 6000 }), // another rate never shares a line
      entry({ description: 'fix login bug', projectId: 'p2' }),
    ];
    const lines = buildTimeLines(es, 'task', names, FALLBACK);
    expect(lines.map((l) => [l.description, l.entryIds.length, l.rate])).toEqual([
      ['Website — Fix login bug', 2, 5000],
      ['Website — Deploy', 1, 5000],
      ['Website — fix login bug', 1, 6000],
      ['Backend — fix login bug', 1, 5000],
    ]);
    expect(normalizeDescription(' A\tB  c ')).toBe('a b c');
  });

  test('project and entry grouping', () => {
    const es = [entry({ description: 'a' }), entry({ description: 'b' }), entry({ projectId: null, description: '' })];
    expect(buildTimeLines(es, 'project', names, FALLBACK).map((l) => [l.description, l.entryIds.length])).toEqual([
      ['Website', 2],
      ['Professional services', 1],
    ]);
    expect(buildTimeLines(es, 'entry', names, FALLBACK)).toHaveLength(3);
  });

  test('a line sums seconds before rounding: 17 + 18 + 19 s', () => {
    const es = [17, 18, 19].map((s) => entry({ ms: s * 1000, description: 'x' }));
    const [line] = buildTimeLines(es, 'task', names, FALLBACK);
    expect(line!.trackedHundredths).toBe(2);
    expect(buildTimeLines(es, 'entry', names, FALLBACK).map((l) => l.trackedHundredths)).toEqual([0, 1, 1]);
  });

  test('0.57 h at 50.50 bills 28.79', () => {
    const [line] = buildTimeLines([entry({ ms: 2052_000, rate: 5050 })], 'task', names, FALLBACK);
    expect(line).toMatchObject({ trackedHundredths: 57, hundredths: 57, amount: 2879 });
  });
});

describe('prop_line_arithmetic_integer', () => {
  test('lines and totals equal a BigInt reference for random entries and groupings', () => {
    const groupings: Grouping[] = ['task', 'project', 'entry'];
    for (let seed = 1; seed <= 400; seed++) {
      const rnd = mulberry32(seed);
      const count = 1 + Math.floor(rnd() * 12);
      const es: TimeEntry[] = [];
      for (let i = 0; i < count; i++) {
        let t = T0 + Math.floor(rnd() * 1e9);
        const segs = [];
        for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
          const len = rnd() < 0.3 ? Math.floor(rnd() * 40_000) : Math.floor(rnd() * 3e7);
          segs.push({ start: t, end: t + len });
          t += len + Math.floor(rnd() * 1e6);
        }
        es.push(
          entry({
            id: `s${seed}-${i}`,
            segments: segs,
            description: ['a', 'A ', 'b'][Math.floor(rnd() * 3)]!,
            projectId: rnd() < 0.5 ? 'p1' : 'p2',
            rate: [5050, 9999, 0, 123457][Math.floor(rnd() * 4)]!,
          }),
        );
      }
      const g = groupings[Math.floor(rnd() * 3)]!;
      const lines = buildTimeLines(es, g, names, FALLBACK);
      expect(lines.flatMap((l) => l.entryIds).sort()).toEqual(es.map((e) => e.id).sort());
      let sub = 0n;
      for (const l of lines) {
        let secs = 0n;
        for (const id of l.entryIds) {
          const e = es.find((x) => x.id === id)!;
          expect(e.rate).toBe(l.rate);
          const ms = e.segments.reduce((a, s) => a + BigInt(s.end! - s.start), 0n);
          secs += ms / 1000n;
        }
        const h = (secs * 100n + 1800n) / 3600n;
        expect(BigInt(l.trackedHundredths)).toBe(h);
        const amt = (h * BigInt(l.rate) + 50n) / 100n;
        expect(BigInt(l.amount)).toBe(amt);
        sub += amt;
      }
      const bps = Math.floor(rnd() * 3000);
      const totals = invoiceTotals({ lines, discount: { kind: 'percent', bps: 1000 }, tax: { label: 'VAT', bps } });
      const disc = (sub * 1000n + 5000n) / 10000n;
      const tax = ((sub - disc) * BigInt(bps) + 5000n) / 10000n;
      expect(BigInt(totals.total)).toBe(sub - disc + tax);
    }
  });
});

describe('line edits', () => {
  const es = [entry({ description: 'a' }), entry({ description: 'b' })];
  const lines = buildTimeLines(es, 'task', names, FALLBACK);
  const generated = new Map(lines.map((l) => [l.key, l.description]));

  test('editing hours recomputes the amount and marks the line', () => {
    const r = applyLineEdits(lines, [{ key: lines[0]!.key, hundredths: 50, description: 'Design work' }], generated);
    expect(r.issues).toEqual([]);
    expect(r.lines[0]).toMatchObject({ hundredths: 50, trackedHundredths: 100, amount: 2500, edited: true, description: 'Design work' });
    const reset = applyLineEdits(r.lines, [{ key: lines[0]!.key, reset: true }], generated);
    expect(reset.lines[0]).toEqual(lines[0]);
  });

  test('rejects bad edits', () => {
    expect(applyLineEdits(lines, [{ key: 'nope', hundredths: 1 }], generated).issues.length).toBe(1);
    expect(applyLineEdits(lines, [{ key: lines[0]!.key, hundredths: -1 }], generated).issues.length).toBe(1);
    expect(applyLineEdits(lines, [{ key: lines[0]!.key, description: '  ' }], generated).issues.length).toBe(1);
  });

  test('carryEdits keeps hours only when the line still covers the same entries', () => {
    const edited = applyLineEdits(lines, [{ key: lines[0]!.key, hundredths: 50, description: 'Design' }], generated).lines;
    const same = carryEdits(buildTimeLines(es, 'task', names, FALLBACK), edited);
    expect(same[0]).toMatchObject({ hundredths: 50, description: 'Design', edited: true });
    const more = [...es, entry({ description: 'a' })];
    const grown = carryEdits(buildTimeLines(more, 'task', names, FALLBACK), edited);
    expect(grown[0]).toMatchObject({ hundredths: 200, trackedHundredths: 200, description: 'Design', edited: true });
  });

  test('charge lines must be non-negative', () => {
    let k = 0;
    const mk = () => String(++k);
    expect(buildChargeLines([{ description: 'Hosting', amount: 1200 }], mk).lines).toEqual([
      { kind: 'charge', key: 'charge:1', description: 'Hosting', amount: 1200 },
    ]);
    expect(buildChargeLines([{ description: 'Refund', amount: -5 }], mk).issues.length).toBe(1);
  });
});

describe('overlapSeconds (D16): time covered by more than one entry, counted once per extra layer', () => {
  const span = (id: string, s: number, e: number | null) => ({ id, segments: [{ start: s * 1000, end: e === null ? null : e * 1000 }] });
  test('examples', () => {
    expect(overlapSeconds([span('a', 0, 600), span('b', 300, 900)])).toBe(300);
    expect(overlapSeconds([span('a', 0, 600), span('b', 0, 600), span('c', 0, 600)])).toBe(1200);
    expect(overlapSeconds([span('a', 0, 600), span('b', 600, 900)])).toBe(0); // touching
    expect(overlapSeconds([span('a', 0, 600), span('a', 0, 600)])).toBe(0); // same entry twice
    expect(overlapSeconds([span('a', 0, 600), span('b', 100, null)])).toBe(0);
    expect(overlapSeconds([span('a', 0, 600), span('b', 100, null)], 400_000)).toBe(300);
  });
  test('matches a per-second brute force', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rnd = mulberry32(seed);
      const es = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => {
        const segs = [];
        let t = Math.floor(rnd() * 50);
        for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
          const len = Math.floor(rnd() * 40);
          segs.push({ start: t * 1000, end: (t + len) * 1000 });
          t += len + Math.floor(rnd() * 20);
        }
        return { id: `e${i}`, segments: segs };
      });
      const depth = new Map<number, number>();
      for (const e of es) for (const s of e.segments) for (let x = s.start / 1000; x < s.end! / 1000; x++) depth.set(x, (depth.get(x) ?? 0) + 1);
      let want = 0;
      for (const d of depth.values()) if (d > 1) want += d - 1;
      expect(overlapSeconds(es)).toBe(want);
    }
  });
});

describe('numbers, period and status', () => {
  test('formatInvoiceNumber and nextInvoiceSequence', () => {
    expect(formatInvoiceNumber('INV-', 7, 4)).toBe('INV-0007');
    expect(formatInvoiceNumber('', 12345, 4)).toBe('12345');
    expect(nextInvoiceSequence(1, 41)).toBe(42);
    expect(nextInvoiceSequence(50, 41)).toBe(50);
  });
  test('period uses start days', () => {
    expect(invoicePeriod([])).toEqual({ periodFrom: null, periodTo: null });
  });
  test('overdue is derived', () => {
    expect(displayStatus({ status: 'issued', dueDate: '2026-12-01' }, '2026-12-02')).toBe('overdue');
    expect(displayStatus({ status: 'issued', dueDate: '2026-12-02' }, '2026-12-02')).toBe('issued');
    expect(displayStatus({ status: 'paid', dueDate: '2026-12-01' }, '2026-12-31')).toBe('paid');
  });
});

describe('toInvoiceDocument', () => {
  const settings: Settings = {
    business: {
      name: 'Ada Studio',
      contactName: 'Ada',
      email: 'ada@example.com',
      address: '1 Main St\nSpringfield',
      paymentInstructions: 'IBAN DE00 0000\nRef: invoice number',
      taxId: 'DE123',
    },
    currency: 'EUR',
    locale: 'en-GB',
    paper: 'A4',
    invoicePrefix: 'INV-',
    invoicePadding: 4,
    nextSequence: 1,
    dueDays: 14,
    defaultTax: null,
    defaultNotes: '',
    weekStart: 1,
    theme: 'system',
    showSeconds: true,
    shortcuts: true,
  };
  const client = { name: 'Acme', contactName: 'Bob', email: 'bob@acme.test', address: 'Acme Road 5' };
  const lines: (TimeLine | { kind: 'charge'; key: string; description: string; amount: number })[] = [
    { ...buildTimeLines([entry({ ms: 2052_000, rate: 5050, description: 'Fix' })], 'task', names, FALLBACK)[0]! },
    { kind: 'charge', key: 'charge:1', description: 'Hosting', amount: 1000 },
  ];
  const draft: Invoice = {
    id: 'i1',
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    clientId: 'c1',
    status: 'draft',
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    periodFrom: '2026-11-02',
    periodTo: '2026-11-30',
    grouping: 'task',
    lines,
    discount: { kind: 'percent', bps: 1000 },
    tax: { label: 'VAT', bps: 2000 },
    notes: 'Thanks!',
    totals: { subtotal: 0, discount: 0, tax: 0, total: 0 },
  };
  draft.totals = invoiceTotals(draft);

  test('a draft needs the live context', () => {
    expect(() => toInvoiceDocument(draft)).toThrow();
  });

  test('prints formatted strings with Hours / Hourly Rate / Amount labels', () => {
    const doc = toInvoiceDocument(draft, { settings, client, language: englishInvoice(settings.locale) });
    expect(doc.labels).toMatchObject({ hours: 'Hours', rate: 'Hourly Rate', amount: 'Amount' });
    expect(JSON.stringify(doc)).not.toMatch(/Quantity|Unit Price/i);
    expect(doc.isDraft).toBe(true);
    expect(doc.number).toBeNull();
    expect(doc.lines).toEqual([
      { kind: 'time', description: 'Website — Fix', hours: '0.57', rate: '€50.50', amount: '€28.79', trackedHours: null },
      { kind: 'charge', description: 'Hosting', hours: '—', rate: '—', amount: '€10.00', trackedHours: null },
    ]);
    // subtotal 38.79, discount 10% = 3.88 (3.879), tax 20% of 34.91 = 6.98 (6.982), total 41.89
    expect(doc.subtotal).toBe('€38.79');
    expect(doc.discount).toEqual({ label: 'Discount (10%)', amount: '-€3.88' });
    expect(doc.tax).toEqual({ label: 'VAT (20%)', amount: '€6.98' });
    expect(doc.total).toBe('€41.89');
    expect(doc.issueDate).toBe('1 Dec 2026');
    expect(doc.period).toBe('2 Nov 2026 – 30 Nov 2026');
    expect(doc.from.addressLines).toEqual(['1 Main St', 'Springfield']);
    expect(doc.paymentInstructions).toEqual(['IBAN DE00 0000', 'Ref: invoice number']);
    expect(doc.billTo.name).toBe('Acme');
  });

  test('an issued invoice reads only its snapshot', () => {
    const issued: Invoice = {
      ...draft,
      status: 'issued',
      number: 'INV-0001',
      sequence: 1,
      snapshot: buildSnapshot(settings, client, ['e1'], englishInvoice(settings.locale)),
    };
    const a = toInvoiceDocument(issued);
    const b = toInvoiceDocument(issued, {
      settings: { ...settings, locale: 'de-DE', currency: 'USD', paper: 'Letter', business: { ...settings.business, name: 'Other' } },
      client: { ...client, name: 'Renamed' },
      language: { ...englishInvoice('de-DE'), labels: { ...englishInvoice('de-DE').labels, title: 'Rechnung' } },
    });
    expect(b).toEqual(a);
    expect(a.number).toBe('INV-0001');
    expect(a.from.name).toBe('Ada Studio');
  });

  test('an invoice issued before its labels were kept prints them in English', () => {
    const snapshot = buildSnapshot(settings, client, ['e1'], englishInvoice(settings.locale));
    delete snapshot.labels;
    const doc = toInvoiceDocument({ ...draft, status: 'issued', number: 'INV-0001', sequence: 1, snapshot });
    expect(doc.labels).toEqual(englishInvoice(settings.locale).labels);
  });

  test('edited hours show the tracked figure on drafts only', () => {
    const l = lines[0] as TimeLine;
    const edited: Invoice = { ...draft, lines: [{ ...l, hundredths: 50, amount: 2525, edited: true }] };
    edited.totals = invoiceTotals(edited);
    expect(toInvoiceDocument(edited, { settings, client, language: englishInvoice(settings.locale) }).lines[0]!.trackedHours).toBe('0.57');
  });
});
