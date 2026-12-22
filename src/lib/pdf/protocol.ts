// Messages between index.ts (UI thread) and worker.ts. Types only: importing this adds no code.
import type { InvoiceDocument } from '$lib/domain/types';

export interface PdfRequest {
  id: number;
  doc: InvoiceDocument;
}

export type PdfResponse = { id: number; ok: true; bytes: Uint8Array } | { id: number; ok: false; error: string; font: boolean };
