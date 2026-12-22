import { describe, expect, it } from 'vitest';
import type { Content, Node, TDocumentDefinitions } from 'pdfmake/interfaces';
import { englishInvoice } from '$lib/domain/labels';
import type { InvoiceDocument } from '$lib/domain/types';
import {
  fallbackFonts,
  headerLabels,
  invoiceDefinition,
  lineCells,
  renderInvoice,
  rowId,
  TOTALS_ID,
  totalRows,
} from './definition';

function makeDoc(over: Partial<InvoiceDocument> = {}): InvoiceDocument {
  return {
    template: 1,
    paper: 'A4',
    locale: 'en-IE',
    currency: 'EUR',
    status: 'issued',
    isDraft: false,
    number: 'INV-2026-014',
    labels: englishInvoice('en-IE').labels,
    issueDate: '13 Dec 2026',
    dueDate: '12 Jan 2027',
    period: '1 Nov 2026 – 30 Nov 2026',
    paidOn: null,
    from: { name: 'Mara Lindqvist', contactName: '', email: 'mara@example.com', addressLines: ['Södra Förstadsgatan 41', '211 43 Malmö'], taxId: 'SE556677889901' },
    billTo: { name: 'Halden & Co', contactName: 'Accounts Payable', email: '', addressLines: ['Storgata 18', '0184 Oslo'] },
    lines: [
      { kind: 'time', description: 'Website redesign', hours: '14.50', rate: '€95.00', amount: '€1,377.50', trackedHours: null },
      { kind: 'time', description: 'Front-end build', hours: '18.25', rate: '€110.00', amount: '€2,007.50', trackedHours: null },
      { kind: 'charge', description: 'Hosting (annual)', hours: '—', rate: '—', amount: '€240.00', trackedHours: null },
    ],
    subtotal: '€3,625.00',
    discount: null,
    tax: null,
    total: '€3,625.00',
    paymentInstructions: ['IBAN SE45 5000 0000 0583 9825 7466'],
    notes: [],
    ...over,
  };
}

/** Every string pdfmake would print, including the header/footer callbacks for pages 1–2 of 2. */
function printed(dd: TDocumentDefinitions): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      for (const k of ['text', 'stack', 'columns', 'table', 'body']) if (k in o) walk(o[k]);
    }
  };
  walk(dd.content);
  const call = (f: unknown, ...args: unknown[]) => (typeof f === 'function' ? walk(f(...args)) : walk(f));
  call(dd.header, 1, 2, {});
  call(dd.header, 2, 2, {});
  call(dd.footer, 1, 2, {});
  return out;
}
const joinedText = (dd: TDocumentDefinitions) => printed(dd).join('\n');

/** The line table nodes in content order. */
function tables(dd: TDocumentDefinitions): { table: { headerRows?: number; body: Content[][] }; pageBreak?: string }[] {
  return (dd.content as Content[]).filter((c) => typeof c === 'object' && c !== null && 'table' in c && (c as { table: { headerRows?: number } }).table.headerRows === 1) as never;
}

function fontsUsed(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => fontsUsed(x, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.font === 'string') out.add(o.font);
    Object.values(o).forEach((x) => fontsUsed(x, out));
  }
  return out;
}

describe('invoiceDefinition', () => {
  it('uses exactly Description / Hours / Hourly Rate / Amount as column headers, never Quantity or Unit Price', () => {
    const doc = makeDoc();
    const dd = invoiceDefinition(doc);
    expect(headerLabels(doc)).toEqual(['Description', 'Hours', 'Hourly Rate', 'Amount']);
    const head = tables(dd)[0]!.table.body[0]!.map((c) => (c as { text: string }).text);
    expect(head).toEqual(['Description', 'Hours', 'Hourly Rate', 'Amount']);
    const text = joinedText(dd);
    expect(text).not.toMatch(/quantity|qty|unit price/i);
  });

  it('prints the line under the business name, unless it only repeats the name', () => {
    const base = makeDoc();
    const withLine = printed(invoiceDefinition({ ...base, from: { ...base.from, name: 'Mara Lindqvist', contactName: 'Design & Development' } }));
    expect(withLine.filter((t) => t.includes('Design & Development'))).toHaveLength(1); // once, not also in the contact block
    const repeated = joinedText(invoiceDefinition({ ...base, from: { ...base.from, name: 'Mara Lindqvist', contactName: 'Mara Lindqvist' } }));
    expect(repeated.split('Mara Lindqvist').length - 1).toBe(joinedText(invoiceDefinition({ ...base, from: { ...base.from, name: 'Mara Lindqvist', contactName: '' } })).split('Mara Lindqvist').length - 1);
  });

  it('shows the invoice number for an issued invoice', () => {
    const text = joinedText(invoiceDefinition(makeDoc()));
    expect(text).toContain('Invoice number');
    expect(text).toContain('INV-2026-014');
    expect(text).not.toContain('Draft');
  });

  it('shows no invoice number on a draft and marks it Draft', () => {
    const dd = invoiceDefinition(makeDoc({ status: 'draft', isDraft: true, number: null }));
    const text = printed(dd);
    expect(text.join('\n')).not.toContain('Invoice number');
    expect(text.join('\n')).not.toMatch(/INV-/);
    expect(text).toContain('Draft'); // the mark near the title
    expect(text.some((s) => s.startsWith('Draft') && s.includes('Page 1 of 2'))).toBe(true); // footer
    expect(dd.info?.title).toBe('Invoice (Draft)');
  });

  it('marks a void invoice Void near the title', () => {
    const text = printed(invoiceDefinition(makeDoc({ status: 'void' })));
    expect(text).toContain('Void');
    expect(text).toContain('INV-2026-014');
  });

  it('prints no hours or rate on a charge line', () => {
    const doc = makeDoc();
    const charge = { ...doc.lines[2]!, hours: '3.00', rate: '€10.00' }; // even if a value slipped in
    expect(lineCells(charge)).toEqual({ description: 'Hosting (annual)', hours: '—', rate: '—', amount: '€240.00' });
    const row = tables(invoiceDefinition(makeDoc({ lines: [charge] })))[0]!.table.body[1]!;
    const cells = row.slice(1).map((c) => (c as { text: string }).text);
    expect(cells).toEqual(['—', '—', '€240.00']);
  });

  it('shows discount and tax rows only when present', () => {
    const plain = totalRows(makeDoc());
    expect(plain.map((r) => r.label)).toEqual(['Total (EUR)']);
    expect(joinedText(invoiceDefinition(makeDoc()))).not.toMatch(/Subtotal|Discount|VAT/);

    const withTax = totalRows(makeDoc({ tax: { label: 'VAT (20%)', amount: '€725.00' }, total: '€4,350.00' }));
    expect(withTax.map((r) => r.label)).toEqual(['Subtotal', 'VAT (20%)', 'Total (EUR)']);

    const both = makeDoc({
      discount: { label: 'Discount (10%)', amount: '−€362.50' },
      tax: { label: 'VAT (20%)', amount: '€652.50' },
      total: '€3,915.00',
    });
    expect(totalRows(both)).toEqual([
      { label: 'Subtotal', value: '€3,625.00' },
      { label: 'Discount (10%)', value: '−€362.50' },
      { label: 'VAT (20%)', value: '€652.50' },
      { label: 'Total (EUR)', value: '€3,915.00', total: true },
    ]);
    const text = joinedText(invoiceDefinition(both));
    for (const s of ['Discount (10%)', '−€362.50', 'VAT (20%)', '€652.50']) expect(text).toContain(s);
  });

  it('prints the totals exactly as the document gives them, without recomputing', () => {
    // Deliberately inconsistent with the lines: the renderer must not notice or "fix" it.
    const doc = makeDoc({ subtotal: '€1.11', tax: { label: 'VAT (20%)', amount: '€2.22' }, total: '€9,999.99' });
    const text = printed(invoiceDefinition(doc));
    expect(text).toContain('€1.11');
    expect(text).toContain('€2.22');
    expect(text.filter((s) => s === '€9,999.99').length).toBe(2); // amount-due summary and Total row
    expect(text.join('\n')).not.toContain('€3,625.00');
  });

  it('picks the Greek/Cyrillic fallback font only when the document needs it', () => {
    const latin = makeDoc({ billTo: { ...makeDoc().billTo, name: 'Halden & Co · Bérénice Weiß (Wrocław)' } });
    expect(fallbackFonts(latin).size).toBe(0);
    expect(fontsUsed(invoiceDefinition(latin).content).size).toBe(0);

    const greek = makeDoc({ billTo: { ...makeDoc().billTo, name: 'Halden & Co · Ελένη' } });
    expect([...fallbackFonts(greek)]).toEqual(['NotoSansGrkCyr']);
    expect([...fontsUsed(invoiceDefinition(greek).content)]).toEqual(['NotoSansGrkCyr']);

    const cyrillic = makeDoc({ notes: ['Спасибо'] });
    expect([...fallbackFonts(cyrillic)]).toEqual(['NotoSansGrkCyr']);
  });

  it.each([
    ['Japanese by its kana', { notes: ['お支払いありがとうございます'] }, ['NotoSansJP']],
    ['Japanese by the language of the invoice', { locale: 'ja', notes: ['東京都'] }, ['NotoSansJP']],
    ['Chinese', { locale: 'zh-Hans', notes: ['感谢您的付款。'] }, ['NotoSansSC']],
    ['Korean', { notes: ['감사합니다'] }, ['NotoSansKR']],
    ['currency signs the base font lacks', { total: '₩1,200', subtotal: '₺10' }, ['NotoSansSigns']],
    ['the full-width yen sign', { locale: 'ja', total: '￥1,200' }, ['NotoSansJP']],
  ] as [string, Partial<InvoiceDocument>, string[]][])('gives %s a face that has the letters, and asks for no other', (_name, over, faces) => {
    const doc = makeDoc(over);
    expect([...fallbackFonts(doc)]).toEqual(faces);
    expect([...fontsUsed(invoiceDefinition(doc).content)]).toEqual(faces);
  });

  it('prints every label the document carries, in its language', () => {
    const labels = Object.fromEntries(Object.entries(makeDoc().labels).map(([k]) => [k, k === 'page' ? 'Seite {page} von {count}' : `<${k}>`])) as unknown as InvoiceDocument['labels'];
    const text = joinedText(invoiceDefinition(makeDoc({ labels, tax: { label: 'MwSt', amount: '€1.00' } })));
    for (const k of ['title', 'number', 'issueDate', 'dueDate', 'period', 'billTo', 'description', 'hours', 'rate', 'amount', 'subtotal', 'total', 'amountDue', 'paymentInstructions', 'taxId']) {
      expect(text).toContain(`<${k}>`);
    }
    expect(text).toContain('Seite 1 von 2');
  });

  it('lets very long unbroken tokens break anywhere so they cannot widen the table', () => {
    const ref = 'HALDENCO7F3A9C2B1D4E5F60718293A4B5C6D7E8F9012345';
    const dd = invoiceDefinition(makeDoc({ lines: [{ ...makeDoc().lines[0]!, description: `Ref ${ref}` }] }));
    expect(JSON.stringify(dd.content)).toContain(`{"text":"${ref}","wordBreak":"break-all"}`);
  });

  it('prints locale group separators with glyphs the font has', () => {
    const fr = makeDoc({ locale: 'fr-FR', total: '9\u202F375,00\u00A0€' });
    const text = joinedText(invoiceDefinition(fr));
    expect(text).toContain('9\u00A0375,00\u00A0€');
    expect(text).not.toContain('\u202F');
  });

  it('keeps a long date on one line, and an East Asian label level with it', () => {
    const doc = makeDoc({ locale: 'ja', issueDate: '22 de dez. de 2026', labels: { ...makeDoc().labels, issueDate: '請求日' } });
    const json = JSON.stringify(invoiceDefinition(doc).content);
    expect(json).toMatch(/"text":"22 de dez\. de 2026",[^}]*"noWrap":true/);
    expect(json).toMatch(/"text":"請求日","font":"NotoSansJP"\}\],"fontSize":8\.5,"color":"[^"]+","margin":\[0,0\.19/);
  });

  it('honours the paper size and language', () => {
    expect(invoiceDefinition(makeDoc({ paper: 'Letter', locale: 'en-US' }))).toMatchObject({ pageSize: 'LETTER', language: 'en-US' });
    expect(invoiceDefinition(makeDoc()).pageSize).toBe('A4');
  });
});

describe('renderInvoice (keep totals with the last two lines)', () => {
  const doc = makeDoc({ lines: Array.from({ length: 6 }, (_, i) => ({ ...makeDoc().lines[0]!, description: `Task ${i}` })) });
  const node = (id: string, pages: number[]) => ({ id, pageNumbers: pages }) as unknown as Node;

  it('lays out once when the totals share a page with the last two lines', async () => {
    const calls: TDocumentDefinitions[] = [];
    await renderInvoice(doc, async (dd) => {
      calls.push(dd);
      dd.pageBreakBefore?.(node(rowId(4), [2]), {} as never);
      dd.pageBreakBefore?.(node(TOTALS_ID, [2]), {} as never);
      return new Uint8Array([1]);
    });
    expect(calls).toHaveLength(1);
  });

  it('splits the table before the second-to-last line when the totals would be orphaned', async () => {
    const calls: TDocumentDefinitions[] = [];
    const out = await renderInvoice(doc, async (dd) => {
      calls.push(dd);
      dd.pageBreakBefore?.(node(rowId(4), [1]), {} as never);
      dd.pageBreakBefore?.(node(TOTALS_ID, [2]), {} as never);
      return new Uint8Array([calls.length]);
    });
    expect(calls).toHaveLength(2);
    expect(out).toEqual(new Uint8Array([2]));
    const parts = tables(calls[1]!);
    expect(parts).toHaveLength(2);
    expect(parts[0]!.table.body).toHaveLength(1 + 4); // header + lines 0–3
    expect(parts[1]!.table.body).toHaveLength(1 + 2); // header + last two lines
    expect(parts[1]!.pageBreak).toBe('before');
  });
});
