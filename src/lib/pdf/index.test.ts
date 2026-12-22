import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceDocument } from '$lib/domain/types';
import type { PdfRequest, PdfResponse } from './protocol';

// A stand-in for the module worker: records instances and lets each test decide how it answers.
class FakeWorker {
  static instances: FakeWorker[] = [];
  static answer: (w: FakeWorker, req: PdfRequest) => void = () => {};
  onmessage: ((e: MessageEvent<PdfResponse>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.instances.push(this);
  }
  postMessage(req: PdfRequest) {
    FakeWorker.answer(this, req);
  }
  reply(msg: PdfResponse) {
    this.onmessage?.({ data: msg } as MessageEvent<PdfResponse>);
  }
  crash() {
    this.onerror?.({ preventDefault() {} } as ErrorEvent);
  }
  terminate() {
    this.terminated = true;
  }
}

const doc = { number: 'INV-1', isDraft: false, billTo: { name: 'Halden & Co' } } as InvoiceDocument;

async function load() {
  vi.resetModules();
  // The fresh modules speak through a fresh whisper-i18n: give it the words again.
  await import('../../test/setup');
  return import('./index');
}

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('makeInvoicePdf', () => {
  it('returns a PDF blob and reuses one worker for later exports', async () => {
    FakeWorker.answer = (w, req) => queueMicrotask(() => w.reply({ id: req.id, ok: true, bytes: new Uint8Array([37, 80, 68, 70]) }));
    const { makeInvoicePdf } = await load();
    const a = await makeInvoicePdf(doc);
    const b = await makeInvoicePdf(doc);
    expect(a.type).toBe('application/pdf');
    expect(a.size).toBe(4);
    expect(b.size).toBe(4);
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it('rejects in plain language when the worker reports a failure, and keeps the healthy worker', async () => {
    FakeWorker.answer = (w, req) => queueMicrotask(() => w.reply({ id: req.id, ok: false, error: 'font missing', font: false }));
    const { makeInvoicePdf } = await load();
    await expect(makeInvoicePdf(doc)).rejects.toThrow('The PDF could not be created: font missing');
    expect(FakeWorker.instances[0]!.terminated).toBe(false);
    FakeWorker.answer = (w, req) => queueMicrotask(() => w.reply({ id: req.id, ok: false, error: 'HTTP 503', font: true }));
    await expect(makeInvoicePdf(doc)).rejects.toThrow(/Check the connection and try again/);
  });

  it('discards a crashed worker and starts a fresh one next time', async () => {
    FakeWorker.answer = (w) => queueMicrotask(() => w.crash());
    const { makeInvoicePdf } = await load();
    await expect(makeInvoicePdf(doc)).rejects.toThrow(/stopped unexpectedly/);
    expect(FakeWorker.instances[0]!.terminated).toBe(true);
    FakeWorker.answer = (w, req) => queueMicrotask(() => w.reply({ id: req.id, ok: true, bytes: new Uint8Array([1]) }));
    await expect(makeInvoicePdf(doc)).resolves.toBeInstanceOf(Blob);
    expect(FakeWorker.instances).toHaveLength(2);
  });

  it('gives up after 30 seconds and terminates the stuck worker', async () => {
    vi.useFakeTimers();
    FakeWorker.answer = () => {}; // never answers
    const { makeInvoicePdf } = await load();
    const p = makeInvoicePdf(doc);
    const assertion = expect(p).rejects.toThrow(/longer than 30 seconds/);
    await vi.advanceTimersByTimeAsync(30_000);
    await assertion;
    expect(FakeWorker.instances[0]!.terminated).toBe(true);
  });
});

describe('invoicePdfFileName', () => {
  it('uses the invoice number, or draft-invoice-<client-slug> for a draft', async () => {
    const { invoicePdfFileName } = await load();
    expect(invoicePdfFileName(doc)).toBe('INV-1.pdf');
    expect(invoicePdfFileName({ ...doc, isDraft: true, number: null, billTo: { name: 'Halden & Co · Bérénice' } } as InvoiceDocument)).toBe(
      'draft-invoice-halden-co-berenice.pdf',
    );
    expect(invoicePdfFileName({ ...doc, number: 'INV/2026:7' } as InvoiceDocument)).toBe('INV-2026-7.pdf');
  });
});
