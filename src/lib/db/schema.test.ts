import 'fake-indexeddb/auto';
import { describe, expect, test } from 'vitest';
import { defaultSettings, guessCurrency, guessWeekStart, openDatabase } from './schema';

describe('openDatabase', () => {
  test('creates the five stores, the indexes and the meta records', async () => {
    const db = await openDatabase({ name: `schema-${crypto.randomUUID()}`, language: 'en-GB' });
    expect([...db.objectStoreNames].sort()).toEqual(['clients', 'entries', 'invoices', 'meta', 'projects']);
    const tx = db.transaction(['entries', 'invoices', 'projects', 'meta']);
    expect([...tx.objectStore('entries').indexNames].sort()).toEqual(['clientId_startedAt', 'invoiceId', 'open', 'startedAt']);
    expect([...tx.objectStore('invoices').indexNames].sort()).toEqual(['clientId', 'number']);
    expect(tx.objectStore('invoices').index('number').unique).toBe(true);
    expect([...tx.objectStore('projects').indexNames]).toEqual(['clientId']);
    const meta = tx.objectStore('meta');
    expect(typeof (await meta.get('generation'))).toBe('string');
    expect(await meta.get('highestSequence')).toBe(0);
    expect(await meta.get('changeCount')).toBe(0);
    expect(await meta.get('lastBackupAt')).toBeNull();
    expect(await meta.get('persisted')).toBeNull();
    expect(await meta.get('settings')).toMatchObject({ currency: 'GBP', paper: 'A4', invoicePrefix: 'INV-' });
    db.close();
  });

  test('sparse indexes skip rows without the property, and drafts without a number never collide', async () => {
    const db = await openDatabase({ name: `schema-${crypto.randomUUID()}` });
    await db.put('invoices', { id: 'a', clientId: 'c' } as never);
    await db.put('invoices', { id: 'b', clientId: 'c' } as never);
    await db.put('invoices', { id: 'c', clientId: 'c', number: 'INV-0001' } as never);
    await expect(db.put('invoices', { id: 'd', clientId: 'c', number: 'INV-0001' } as never)).rejects.toThrow();
    expect(await db.countFromIndex('invoices', 'number')).toBe(1);
    db.close();
  });
});

describe('default settings', () => {
  test.each([
    ['en-US', 'USD', 'Letter', 0],
    ['en-GB', 'GBP', 'A4', 1],
    ['en-CA', 'CAD', 'Letter', 0],
    ['en-AU', 'AUD', 'A4', 1],
    ['de-DE', 'EUR', 'A4', 1],
    ['fr', 'EUR', 'A4', 1],
    ['ja-JP', 'USD', 'A4', 0],
    ['nonsense-!!', 'USD', 'A4', 1],
  ] as const)('%s → %s, %s, week starts %d', (lang, currency, paper, week) => {
    const s = defaultSettings(lang);
    expect(s.currency).toBe(currency);
    expect(s.paper).toBe(paper);
    expect(s.weekStart).toBe(week);
    expect(s).toMatchObject({ invoicePrefix: 'INV-', invoicePadding: 4, nextSequence: 1, dueDays: 14, defaultTax: null });
  });
  test('helpers', () => {
    expect(guessCurrency('es-ES')).toBe('EUR');
    expect(guessWeekStart('ar-EG')).toBe(6);
  });
});
