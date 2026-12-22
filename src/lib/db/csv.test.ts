import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { englishInvoice } from '../domain/labels';
import type { Client, Invoice, Project, Result, TimeEntry } from '../domain/types';
import { csvCell, entriesToCsv, exportCsv } from './csv';
import { openRepo } from './repo';

declare const process: { env: Record<string, string | undefined> };
const originalTZ = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Berlin';
});
afterAll(() => {
  process.env.TZ = originalTZ;
});

describe('csvCell neutralises spreadsheet formulas', () => {
  test.each([
    ['=SUM(A1:A9)', "'=SUM(A1:A9)"],
    ['+1+2', "'+1+2"],
    ['-2+3', "'-2+3"],
    ['@cmd', "'@cmd"],
    ['\t=1', "'\t=1"],
    ['plain', 'plain'],
    ['a,b', '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ['two\nlines', '"two\nlines"'],
    ['=HYPERLINK("http://x","y")', `"'=HYPERLINK(""http://x"",""y"")"`],
  ])('%j → %j', (input, want) => {
    expect(csvCell(input)).toBe(want);
  });
});

const H = 3_600_000;
const clients: Client[] = [
  { id: 'c1', rev: 1, createdAt: 0, updatedAt: 0, name: 'Acme, Inc.', contactName: '', email: '', address: '', notes: '', rate: 5000, color: 0, archived: false },
];
const projects: Project[] = [{ id: 'p1', rev: 1, createdAt: 0, updatedAt: 0, clientId: 'c1', name: 'Web', rate: null, archived: false }];

function e(p: Partial<TimeEntry>): TimeEntry {
  return {
    id: 'x',
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    clientId: 'c1',
    projectId: 'p1',
    description: '',
    segments: [],
    startedAt: 0,
    stoppedAt: null,
    billable: true,
    rate: 5050,
    rateSource: 'client',
    ...p,
  };
}

test('rows carry ISO 8601 times with offset, live durations and invoice numbers', () => {
  const start = Date.UTC(2026, 10, 30, 21); // 22:00 local
  const stopped = e({ id: 'a', segments: [{ start, end: start + 3 * H + 2052_000 }], startedAt: start, stoppedAt: start + 3 * H + 2052_000, description: '-rm -rf', invoiceId: 'i1' });
  const run = e({ id: 'b', segments: [{ start: Date.UTC(2026, 6, 1, 8), end: null }], startedAt: Date.UTC(2026, 6, 1, 8), open: 1, rate: null });
  const invoices = [{ id: 'i1', number: 'INV-0007', status: 'issued' } as Invoice];
  const csv = entriesToCsv([stopped, run], { clients, projects, invoices, currency: 'EUR', now: Date.UTC(2026, 6, 1, 9, 30, 15) });
  expect(csv.startsWith('﻿')).toBe(true);
  const rows = csv.slice(1).split('\r\n');
  expect(rows[0]).toBe('Date,Start,End,Duration,Hours,Client,Project,Description,Billable,Hourly Rate,Currency,Status,Invoice');
  expect(rows[1]).toBe(
    `2026-11-30,2026-11-30T22:00:00+01:00,2026-12-01T01:34:12+01:00,3:34:12,3.57,"Acme, Inc.",Web,'-rm -rf,yes,50.50,EUR,invoiced,INV-0007`,
  );
  expect(rows[2]).toBe('2026-07-01,2026-07-01T10:00:00+02:00,,1:30:15,1.50,"Acme, Inc.",Web,,yes,,EUR,running,');
  expect(rows[3]).toBe('');
});

test('exportCsv exports the filtered history oldest first, neutralising descriptions', async () => {
  let now = Date.UTC(2026, 11, 10);
  const repo = await openRepo({ name: `csv-${crypto.randomUUID()}`, clock: () => now, channel: null, language: 'en-US', invoiceLanguage: () => englishInvoice('en-US') });
  const val = <T>(r: Result<T>) => {
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    return r.value;
  };
  val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 10000 }, null));
  const base = Date.UTC(2026, 11, 1, 9);
  val(await repo.createManualEntry({ id: 'a', clientId: 'c1', projectId: null, start: base, end: base + H, description: '=cmd|"/c calc"!A1' }));
  val(await repo.createManualEntry({ id: 'b', clientId: 'c1', projectId: null, start: base + 2 * H, end: base + 3 * H, description: '@SUM' }));
  val(await repo.createManualEntry({ id: 'c', clientId: 'c1', projectId: null, start: base - 5 * 24 * H, end: base - 5 * 24 * H + H }));
  const csv = await exportCsv(repo, { from: '2026-12-01', to: '2026-12-01' }, now);
  const rows = csv.slice(1).trim().split('\r\n');
  expect(rows).toHaveLength(3);
  expect(rows[1]).toContain(`"'=cmd|""/c calc""!A1"`);
  expect(rows[2]).toContain(`'@SUM`);
  expect(rows[1]).toContain(',100.00,USD,uninvoiced,');
  now += 1;
  repo.close();
});
