/**
 * The render-ready projection of an invoice (decisions D8/D15). Every label, number, date and
 * row order is already decided here; renderers only lay it out. Structured-cloneable.
 */
export type PageSize = 'A4' | 'LETTER';

export interface InvoiceParty {
  /** Business or client name, e.g. "Mara Lindqvist · Design & Development". */
  name: string;
  /** Postal lines in order, already split. */
  addressLines: string[];
  /** Contact lines (email, phone, website), already formatted. */
  contactLines: string[];
  /** Optional registration / tax id line, e.g. "VAT SE556677889901". */
  taxId?: string;
}

export interface InvoiceMetaRow {
  label: string; // "Invoice no."
  value: string; // "INV-2026-014"
}

export interface InvoiceLine {
  description: string;
  /** Optional muted second line: period or detail ("1–30 Nov · 14 entries"). */
  detail?: string;
  /** Formatted hours ("12.50"), or "—" for a flat fee / expense line. */
  hours: string;
  /** Formatted hourly rate ("€85.00"), or "—". */
  rate: string;
  /** Formatted amount ("€1,062.50"). */
  amount: string;
}

export interface InvoiceTotalRow {
  label: string; // "Subtotal", "Discount 10%", "VAT 20%", "Total (EUR)"
  value: string;
  /** Exactly one row is the grand total. */
  emphasis?: 'total';
}

export interface InvoiceDocument {
  templateVersion: 1;
  pageSize: PageSize;
  /** Document title, "Invoice". */
  title: string;
  /** Used in footers and the continuation header. */
  number: string;
  seller: InvoiceParty;
  /** Heading above the client block, "Bill to". */
  billToLabel: string;
  client: InvoiceParty;
  /** Right-aligned meta block: number, issue date, due date (and anything else, in order). */
  meta: InvoiceMetaRow[];
  /** Optional line under the client block, e.g. "Service period 1–30 Nov 2026". */
  servicePeriod?: string;
  /** The amount-due summary in the second band ("€4,250.00", "Due 12 Jan 2027"). */
  amountDue: { label: string; value: string; note: string };
  columns: { description: string; hours: string; rate: string; amount: string };
  lines: InvoiceLine[];
  /** Ordered; absent rows (no discount, zero tax) are simply not in the array. */
  totals: InvoiceTotalRow[];
  payment?: { label: string; lines: string[] };
  notes?: string;
  /** Quiet footer text on the left of every page (registration, tax id). */
  footerText: string;
  /** Label templates so renderers never compose user-facing text themselves. */
  labels: {
    /** "Page {n} of {m}" */
    pageOf: string;
    /** Continuation header, e.g. "INV-2026-014 · Halden & Co" */
    continuation: string;
  };
}

export type GenerateRequest = { id: number; doc: InvoiceDocument };
export type GenerateResponse =
  | { id: number; ok: true; bytes: Uint8Array; ms: { total: number; fonts: number; layout: number }; pages?: number }
  | { id: number; ok: false; error: string };
