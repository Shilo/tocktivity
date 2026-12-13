// The only module the UI imports, lazily: `const { downloadInvoicePdf } = await import('$lib/pdf')`.
// It holds no PDF code; pdfmake and the fonts load inside the module worker on first use.
import type { InvoiceDocument } from '$lib/domain/types';
import { download } from '$lib/ui/download';
import type { PdfRequest, PdfResponse } from './protocol';

const TIMEOUT_MS = 30_000;

interface Pending {
  resolve: (bytes: Uint8Array) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

let worker: Worker | null = null;
const pending = new Map<number, Pending>();
let seq = 0;

/** Ends the worker and fails every request still waiting on it, so no dead worker is ever reused. */
function discardWorker(message: string): void {
  worker?.terminate();
  worker = null;
  const waiting = [...pending.values()];
  pending.clear();
  for (const p of waiting) {
    clearTimeout(p.timer);
    p.reject(new Error(message));
  }
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'invoice-pdf' });
  w.onmessage = (e: MessageEvent<PdfResponse>) => {
    const msg = e.data;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    clearTimeout(p.timer);
    if (msg.ok) p.resolve(msg.bytes);
    else p.reject(new Error(`The PDF could not be created: ${msg.error}`));
  };
  w.onerror = (e) => {
    e.preventDefault();
    discardWorker('The PDF generator stopped unexpectedly. Please try again.');
  };
  w.onmessageerror = () => discardWorker('The PDF generator sent back an unreadable result. Please try again.');
  worker = w;
  return w;
}

/** Renders the invoice to a PDF Blob in the worker. Rejects with a plain-language Error. */
export function makeInvoicePdf(doc: InvoiceDocument): Promise<Blob> {
  return new Promise<Uint8Array>((resolve, reject) => {
    let w: Worker;
    try {
      w = getWorker();
    } catch {
      reject(new Error('The PDF generator could not be started in this browser.'));
      return;
    }
    const id = ++seq;
    const timer = setTimeout(
      () => discardWorker('Creating the PDF took longer than 30 seconds and was stopped. Please try again.'),
      TIMEOUT_MS,
    );
    pending.set(id, { resolve, reject, timer });
    try {
      // $state proxies cannot be cloned; a JSON round trip gives the worker a plain copy.
      const plain = JSON.parse(JSON.stringify(doc)) as InvoiceDocument;
      w.postMessage({ id, doc: plain } satisfies PdfRequest);
    } catch {
      pending.delete(id);
      clearTimeout(timer);
      reject(new Error('The invoice could not be handed to the PDF generator.'));
    }
  }).then((bytes) => new Blob([bytes as BlobPart], { type: 'application/pdf' }));
}

function slug(text: string): string {
  const s = text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return s || 'client';
}

/** `<number>.pdf`, or `draft-invoice-<client-slug>.pdf` for a draft. */
export function invoicePdfFileName(doc: InvoiceDocument): string {
  if (doc.isDraft || !doc.number) return `draft-invoice-${slug(doc.billTo.name)}.pdf`;
  const safe = doc.number.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim();
  return `${safe || 'invoice'}.pdf`;
}

export async function downloadInvoicePdf(doc: InvoiceDocument): Promise<void> {
  const blob = await makeInvoicePdf(doc);
  download(invoicePdfFileName(doc), blob, 'application/pdf');
}
