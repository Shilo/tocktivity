// The words printed on an invoice (D26). They stand apart from `invoice.ts` because the timers never need them (D18).

import type { InvoiceLabels, InvoiceLanguage } from './types';

/**
 * The words of an invoice that carries none of its own: every invoice issued before the app had languages.
 * They are part of those documents, so they never change, whatever the interface says today.
 */
export const ENGLISH_LABELS: InvoiceLabels = {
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
  discount: 'Discount',
  tax: 'Tax',
  total: 'Total',
  amountDue: 'Amount due',
  paymentInstructions: 'Payment instructions',
  notes: 'Notes',
  taxId: 'Tax ID',
  paidOn: 'Paid on',
  void: 'Void',
  draft: 'Draft',
  page: 'Page {page} of {count}',
};

/** English, with the numbers and dates of `locale`. */
export function englishInvoice(locale: string): InvoiceLanguage {
  return { locale, labels: ENGLISH_LABELS, fallbackDescription: 'Professional services' };
}

/** A copy of exactly the known labels, or null when one is missing or not text. */
export function copyLabels(o: Readonly<Record<string, unknown>>): InvoiceLabels | null {
  const out = {} as InvoiceLabels;
  for (const k of Object.keys(ENGLISH_LABELS) as (keyof InvoiceLabels)[]) {
    const v = o[k];
    if (typeof v !== 'string') return null;
    out[k] = v;
  }
  return out;
}
