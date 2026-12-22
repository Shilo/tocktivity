/**
 * The document projection (D8): one invoice as everything a renderer prints, already formatted. The screen and
 * the PDF both draw it. It stands apart from `invoice.ts` because the timers never need it (D18).
 */
import { parseLocalDate } from './dates';
import { buildSnapshot } from './invoice';
import { ENGLISH_LABELS } from './labels';
import { formatHours, formatMoney, formatPercent } from './money-text';
import type { DocLine, DocParty, Invoice, InvoiceDocument, InvoiceSnapshot, LiveInvoiceContext, LocalDate, Party } from './types';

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
    snap = buildSnapshot(live.settings, live.client, [], live.language);
  } else {
    if (!invoice.snapshot) throw new Error(`Invoice ${invoice.id} has no snapshot`);
    snap = invoice.snapshot;
  }
  const { currency, currencyDigits: digits, locale } = snap;
  const labels = snap.labels ?? ENGLISH_LABELS;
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
      label: invoice.discount.kind === 'percent' ? `${labels.discount} (${formatPercent(invoice.discount.bps, locale)})` : labels.discount,
      amount: money(-t.discount),
    };
  }
  let tax: InvoiceDocument['tax'] = null;
  if (invoice.tax) {
    const label = invoice.tax.label.trim() || labels.tax;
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
    labels,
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
