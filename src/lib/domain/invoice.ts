// Invoice rules (D8, D10, D16): eligibility, grouping, lines, totals, overlap, snapshot and the
// document projection. Pure.

import { parseLocalDate, toLocalDate } from './dates';
import {
  amountFor,
  computeTotals,
  currencyDigits,
  formatHours,
  formatMoney,
  formatPercent,
  hundredthsFromSeconds,
  isMoney,
} from './money';
import { entrySeconds } from './time';
import type {
  ChargeLine,
  Client,
  Discount,
  DocLine,
  DocParty,
  Grouping,
  Id,
  Invoice,
  InvoiceDocument,
  InvoiceSnapshot,
  InvoiceStatus,
  Line,
  LineEdit,
  LiveInvoiceContext,
  LocalDate,
  Ms,
  Party,
  Settings,
  Tax,
  TimeEntry,
  TimeLine,
  Totals,
} from './types';

export const TEMPLATE_VERSION = 1;

/** True when both lists hold the same ids, each once. */
export function sameIdSet(a: readonly Id[], b: readonly Id[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  if (s.size !== a.length) return false;
  return b.every((x) => s.has(x));
}

/** The highest invoice sequence the app will issue. */
export const MAX_SEQUENCE = 999_999_999;

// ---------------------------------------------------------------------------
// Eligibility

/**
 * Why an entry cannot go on a draft for `clientId`, or null when it can: it must be stopped, billable,
 * have at least one whole second, belong to the client and be unclaimed.
 */
export function ineligibleReason(entry: TimeEntry, clientId: Id): string | null {
  if (entry.clientId !== clientId) return 'belongs to another client';
  if (entry.invoiceId !== undefined) return 'is already on an invoice';
  if (entry.stoppedAt === null) return 'is still running or paused';
  if (!entry.billable) return 'is not billable';
  if (entrySeconds(entry) <= 0) return 'has no recorded time';
  return null;
}

export function isEligible(entry: TimeEntry, clientId: Id): boolean {
  return ineligibleReason(entry, clientId) === null;
}

// ---------------------------------------------------------------------------
// Lines

/** Trim, collapse whitespace, case-fold: "Fix  bug " and "fix bug" share a line. */
export function normalizeDescription(s: string): string {
  return s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function tidy(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

const FALLBACK_DESCRIPTION = 'Professional services';

export function lineKey(grouping: Grouping, entry: Pick<TimeEntry, 'id' | 'projectId' | 'description' | 'rate'>): string {
  const p = entry.projectId ?? '-';
  if (grouping === 'entry') return `entry:${entry.id}`;
  if (grouping === 'project') return `project:${p}:${entry.rate}`;
  return `task:${p}:${entry.rate}:${normalizeDescription(entry.description)}`;
}

export function lineDescription(grouping: Grouping, description: string, projectName: string | undefined): string {
  const pn = projectName ? tidy(projectName) : '';
  if (grouping === 'project') return pn || FALLBACK_DESCRIPTION;
  const d = tidy(description);
  if (pn && d) return `${pn} — ${d}`;
  return d || pn || FALLBACK_DESCRIPTION;
}

/**
 * Time lines from claimed entries, in order of each line's first entry start. Every entry must carry a
 * rate by now (the repository writes one when the draft claims it). Different rates never share a line.
 */
export function buildTimeLines(
  entries: readonly TimeEntry[],
  grouping: Grouping,
  projectName: (projectId: Id) => string | undefined,
): TimeLine[] {
  const sorted = [...entries].sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const groups = new Map<string, { entries: TimeEntry[]; seconds: number }>();
  for (const e of sorted) {
    if (e.rate === null) throw new Error(`Entry ${e.id} has no rate`);
    const key = lineKey(grouping, e);
    let g = groups.get(key);
    if (!g) {
      g = { entries: [], seconds: 0 };
      groups.set(key, g);
    }
    g.entries.push(e);
    g.seconds += entrySeconds(e);
  }
  const lines: TimeLine[] = [];
  for (const [key, g] of groups) {
    const first = g.entries[0]!;
    const tracked = hundredthsFromSeconds(g.seconds);
    const rate = first.rate!;
    lines.push({
      kind: 'time',
      key,
      description: lineDescription(grouping, first.description, first.projectId ? projectName(first.projectId) : undefined),
      entryIds: g.entries.map((e) => e.id),
      trackedHundredths: tracked,
      hundredths: tracked,
      rate,
      amount: amountFor(tracked, rate),
      edited: false,
    });
  }
  return lines;
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((x) => s.has(x));
}

/**
 * Keeps hand edits when a draft's membership changes but its grouping does not: an edited description
 * stays on the line with the same key; edited hours stay only when the line still covers exactly the
 * same entries (otherwise the billed figure would no longer relate to the tracked one).
 */
export function carryEdits(fresh: readonly TimeLine[], previous: readonly Line[]): TimeLine[] {
  const prev = new Map<string, TimeLine>();
  for (const l of previous) if (l.kind === 'time' && l.edited) prev.set(l.key, l);
  return fresh.map((f) => {
    const p = prev.get(f.key);
    if (!p) return f;
    const description = p.description !== '' ? p.description : f.description;
    const hoursEdited = p.hundredths !== p.trackedHundredths && sameSet(p.entryIds, f.entryIds);
    const hundredths = hoursEdited ? p.hundredths : f.trackedHundredths;
    return {
      ...f,
      description,
      hundredths,
      amount: amountFor(hundredths, f.rate),
      edited: description !== f.description || hundredths !== f.trackedHundredths,
    };
  });
}

/**
 * Applies line edits to time lines. `generated` gives each line's description as built from the entries,
 * so that `edited` can be recomputed and `reset` can restore it.
 */
export function applyLineEdits(
  lines: readonly Line[],
  edits: readonly LineEdit[],
  generated: ReadonlyMap<string, string>,
): { lines: Line[]; issues: string[] } {
  const issues: string[] = [];
  const byKey = new Map<string, LineEdit>();
  for (const e of edits) {
    if (!e || typeof e.key !== 'string') {
      issues.push('A line edit has no key.');
      continue;
    }
    byKey.set(e.key, e);
  }
  const keys = new Set(lines.map((l) => l.key));
  for (const k of byKey.keys()) if (!keys.has(k)) issues.push(`No line with key ${k}.`);
  const out = lines.map((l): Line => {
    const e = byKey.get(l.key);
    if (!e) return l;
    if (l.kind !== 'time') {
      issues.push(`Line ${l.key} is a charge; edit charges with "charges".`);
      return l;
    }
    const gen = generated.get(l.key) ?? l.description;
    let description = l.description;
    let hundredths = l.hundredths;
    if (e.reset) {
      description = gen;
      hundredths = l.trackedHundredths;
    } else {
      if (e.description !== undefined) {
        if (typeof e.description !== 'string' || tidy(e.description) === '') issues.push('A line needs a description.');
        else description = e.description.trim();
      }
      if (e.hundredths === null) hundredths = l.trackedHundredths;
      else if (e.hundredths !== undefined) {
        if (!Number.isSafeInteger(e.hundredths) || e.hundredths < 0 || e.hundredths > 100_000_000)
          issues.push('Hours must be zero or more, to two decimals.');
        else hundredths = e.hundredths;
      }
    }
    return {
      ...l,
      entryIds: [...l.entryIds],
      description,
      hundredths,
      amount: amountFor(hundredths, l.rate),
      edited: description !== gen || hundredths !== l.trackedHundredths,
    };
  });
  return { lines: out, issues };
}

/** Builds charge lines from input, checking descriptions and non-negative integer amounts. */
export function buildChargeLines(
  input: readonly { key?: string; description: string; amount: number }[],
  makeKey: () => string,
): { lines: ChargeLine[]; issues: string[] } {
  const issues: string[] = [];
  const lines: ChargeLine[] = [];
  const seen = new Set<string>();
  for (const c of input) {
    if (!c || typeof c.description !== 'string' || tidy(c.description) === '') {
      issues.push('A charge needs a description.');
      continue;
    }
    if (typeof c.amount !== 'number' || !Number.isSafeInteger(c.amount) || c.amount < 0) {
      issues.push('A charge amount must be zero or more.');
      continue;
    }
    if (!isMoney(c.amount)) {
      issues.push('A charge amount is too large.');
      continue;
    }
    let key = typeof c.key === 'string' && c.key.startsWith('charge:') ? c.key : `charge:${makeKey()}`;
    if (seen.has(key)) key = `charge:${makeKey()}`;
    seen.add(key);
    lines.push({ kind: 'charge', key, description: c.description.trim(), amount: c.amount });
  }
  return { lines, issues };
}

export function timeLineEntryIds(lines: readonly Line[]): Id[] {
  const ids: Id[] = [];
  for (const l of lines) if (l.kind === 'time') ids.push(...l.entryIds);
  return ids;
}

export function invoiceTotals(inv: Pick<Invoice, 'lines' | 'discount' | 'tax'>): Totals {
  return computeTotals(inv.lines, inv.discount, inv.tax);
}

/** First and last local start day of the entries (D11), or nulls when there are none. */
export function invoicePeriod(entries: readonly Pick<TimeEntry, 'startedAt'>[]): {
  periodFrom: LocalDate | null;
  periodTo: LocalDate | null;
} {
  let min = Infinity;
  let max = -Infinity;
  for (const e of entries) {
    min = Math.min(min, e.startedAt);
    max = Math.max(max, e.startedAt);
  }
  if (min === Infinity) return { periodFrom: null, periodTo: null };
  return { periodFrom: toLocalDate(min), periodTo: toLocalDate(max) };
}

// ---------------------------------------------------------------------------
// Overlap (D16)

/**
 * Seconds billed more than once among the given entries: the integral over time of (layers − 1)
 * wherever two or more entries cover the same instant. Two entries overlapping for 10 minutes give
 * 600; three entries over the same 10 minutes give 1200 (the extra layers). Touching spans do not
 * overlap. Open segments count up to `now` when it is given and are ignored otherwise.
 */
export function overlapSeconds(entries: readonly Pick<TimeEntry, 'id' | 'segments'>[], now?: Ms): number {
  const events: [Ms, number][] = [];
  const seen = new Set<Id>();
  for (const e of entries) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    for (const s of e.segments) {
      const end = s.end ?? now;
      if (end === undefined || end <= s.start) continue;
      events.push([s.start, 1], [end, -1]);
    }
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // ends before starts at the same instant
  let depth = 0;
  let prev = 0;
  let ms = 0;
  for (const [t, d] of events) {
    if (depth >= 2) ms += (t - prev) * (depth - 1);
    depth += d;
    prev = t;
  }
  return Math.floor(ms / 1000);
}

// ---------------------------------------------------------------------------
// Numbers, status, snapshot

export function formatInvoiceNumber(prefix: string, sequence: number, padding: number): string {
  return `${prefix}${String(sequence).padStart(padding, '0')}`;
}

/** The sequence the next issue takes: the counter never goes below a number already used. */
export function nextInvoiceSequence(nextSequence: number, highestSequence: number): number {
  return Math.max(nextSequence, highestSequence + 1);
}

/** Overdue is derived, never stored. */
export function displayStatus(inv: Pick<Invoice, 'status' | 'dueDate'>, today: LocalDate): InvoiceStatus | 'overdue' {
  if (inv.status === 'issued' && inv.dueDate < today) return 'overdue';
  return inv.status;
}

function copyParty(p: Party): Party {
  return { name: p.name, contactName: p.contactName, email: p.email, address: p.address };
}

export function buildSnapshot(settings: Settings, client: Party, entryIds: readonly Id[]): InvoiceSnapshot {
  return {
    business: {
      ...copyParty(settings.business),
      paymentInstructions: settings.business.paymentInstructions,
      taxId: settings.business.taxId,
    },
    client: copyParty(client),
    currency: settings.currency,
    currencyDigits: currencyDigits(settings.currency),
    locale: settings.locale,
    paper: settings.paper,
    template: TEMPLATE_VERSION,
    entryIds: [...entryIds],
  };
}

export function clientParty(c: Client): Party {
  return { name: c.name, contactName: c.contactName, email: c.email, address: c.address };
}

// ---------------------------------------------------------------------------
// Fresh records (the repository never stores an object it was handed)

export function copyLine(l: Line): Line {
  return l.kind === 'time'
    ? {
        kind: 'time',
        key: l.key,
        description: l.description,
        entryIds: [...l.entryIds],
        trackedHundredths: l.trackedHundredths,
        hundredths: l.hundredths,
        rate: l.rate,
        amount: l.amount,
        edited: l.edited,
      }
    : { kind: 'charge', key: l.key, description: l.description, amount: l.amount };
}

export function copyDiscount(d: Discount | null): Discount | null {
  if (!d) return null;
  return d.kind === 'percent' ? { kind: 'percent', bps: d.bps } : { kind: 'fixed', amount: d.amount };
}

export function copyTax(t: Tax | null): Tax | null {
  return t ? { label: t.label, bps: t.bps } : null;
}

/** A fresh invoice record, leaving out optional properties that are undefined. */
export function buildInvoiceRecord(i: Invoice): Invoice {
  const rec: Invoice = {
    id: i.id,
    rev: i.rev,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
    clientId: i.clientId,
    status: i.status,
    issueDate: i.issueDate,
    dueDate: i.dueDate,
    periodFrom: i.periodFrom,
    periodTo: i.periodTo,
    grouping: i.grouping,
    lines: i.lines.map(copyLine),
    discount: copyDiscount(i.discount),
    tax: copyTax(i.tax),
    notes: i.notes,
    totals: { subtotal: i.totals.subtotal, discount: i.totals.discount, tax: i.totals.tax, total: i.totals.total },
  };
  if (i.number !== undefined) rec.number = i.number;
  if (i.sequence !== undefined) rec.sequence = i.sequence;
  if (i.paidOn !== undefined) rec.paidOn = i.paidOn;
  if (i.voidedAt !== undefined) rec.voidedAt = i.voidedAt;
  if (i.snapshot !== undefined) {
    const s = i.snapshot;
    rec.snapshot = {
      business: {
        name: s.business.name,
        contactName: s.business.contactName,
        email: s.business.email,
        address: s.business.address,
        paymentInstructions: s.business.paymentInstructions,
        taxId: s.business.taxId,
      },
      client: copyParty(s.client),
      currency: s.currency,
      currencyDigits: s.currencyDigits,
      locale: s.locale,
      paper: s.paper,
      template: s.template,
      entryIds: [...s.entryIds],
    };
  }
  if (i.replacedBy !== undefined) rec.replacedBy = i.replacedBy;
  if (i.replaces !== undefined) rec.replaces = i.replaces;
  return rec;
}

// ---------------------------------------------------------------------------
// Document projection (D8)

const dfCache = new Map<string, Intl.DateTimeFormat>();
function formatLocalDateFor(date: LocalDate, locale: string): string {
  const p = parseLocalDate(date);
  if (!p) return date;
  let f = dfCache.get(locale);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
    }
    dfCache.set(locale, f);
  }
  // A calendar date is formatted in UTC so the device's zone cannot move it.
  return f.format(new Date(Date.UTC(p.y, p.m - 1, p.d, 12)));
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '');
}

function docParty(p: Party): DocParty {
  return { name: p.name.trim(), contactName: p.contactName.trim(), email: p.email.trim(), addressLines: lines(p.address) };
}

/**
 * Everything a renderer prints, already formatted. Issued, paid and void invoices read only their
 * frozen snapshot (any live context is ignored); a draft needs the live settings and client.
 */
export function toInvoiceDocument(invoice: Invoice, live?: LiveInvoiceContext): InvoiceDocument {
  const isDraft = invoice.status === 'draft';
  let snap: Omit<InvoiceSnapshot, 'entryIds'>;
  if (isDraft) {
    if (!live) throw new Error('A draft invoice needs the live settings and client to be rendered');
    snap = buildSnapshot(live.settings, live.client, []);
  } else {
    if (!invoice.snapshot) throw new Error(`Invoice ${invoice.id} has no snapshot`);
    snap = invoice.snapshot;
  }
  const { currency, currencyDigits: digits, locale } = snap;
  const money = (m: number) => formatMoney(m, currency, digits, locale);

  const docLines: DocLine[] = invoice.lines.map((l) =>
    l.kind === 'time'
      ? {
          kind: 'time',
          description: l.description,
          hours: formatHours(l.hundredths, locale),
          rate: money(l.rate),
          amount: money(l.amount),
          trackedHours: isDraft && l.hundredths !== l.trackedHundredths ? formatHours(l.trackedHundredths, locale) : null,
        }
      : { kind: 'charge', description: l.description, hours: '—', rate: '—', amount: money(l.amount), trackedHours: null },
  );

  const t = invoice.totals;
  let discount: InvoiceDocument['discount'] = null;
  if (invoice.discount && t.discount > 0) {
    discount = {
      label: invoice.discount.kind === 'percent' ? `Discount (${formatPercent(invoice.discount.bps, locale)})` : 'Discount',
      amount: money(-t.discount),
    };
  }
  let tax: InvoiceDocument['tax'] = null;
  if (invoice.tax) {
    const label = invoice.tax.label.trim() || 'Tax';
    tax = { label: `${label} (${formatPercent(invoice.tax.bps, locale)})`, amount: money(t.tax) };
  }

  let period: string | null = null;
  if (invoice.periodFrom && invoice.periodTo) {
    const a = formatLocalDateFor(invoice.periodFrom, locale);
    const b = formatLocalDateFor(invoice.periodTo, locale);
    period = a === b ? a : `${a} – ${b}`;
  }

  return {
    template: snap.template,
    paper: snap.paper,
    locale,
    currency,
    status: invoice.status,
    isDraft,
    number: isDraft ? null : (invoice.number ?? null),
    labels: {
      title: 'Invoice',
      number: 'Invoice number',
      issueDate: 'Invoice date',
      dueDate: 'Due date',
      period: 'Service period',
      from: 'From',
      billTo: 'Bill to',
      description: 'Description',
      hours: 'Hours',
      rate: 'Hourly Rate',
      amount: 'Amount',
      subtotal: 'Subtotal',
      total: 'Total',
      paymentInstructions: 'Payment instructions',
      notes: 'Notes',
      taxId: 'Tax ID',
      paidOn: 'Paid on',
      void: 'Void',
      draft: 'Draft',
    },
    issueDate: formatLocalDateFor(invoice.issueDate, locale),
    dueDate: formatLocalDateFor(invoice.dueDate, locale),
    period,
    paidOn: invoice.paidOn ? formatLocalDateFor(invoice.paidOn, locale) : null,
    from: { ...docParty(snap.business), taxId: snap.business.taxId.trim() },
    billTo: docParty(snap.client),
    lines: docLines,
    subtotal: money(t.subtotal),
    discount,
    tax,
    total: money(t.total),
    paymentInstructions: lines(snap.business.paymentInstructions),
    notes: lines(invoice.notes),
  };
}
