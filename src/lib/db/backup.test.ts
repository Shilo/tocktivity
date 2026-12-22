import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { englishInvoice } from '../domain/labels';
import type { BackupFile, Result } from '../domain/types';
import { backupToJson, parseBackup, validateBackupData } from './backup';
import { openRepo, type ChangeEvent, type Repo, type RepoOptions } from './repo';

declare const process: { env: Record<string, string | undefined> };
const originalTZ = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Berlin';
});
afterAll(() => {
  process.env.TZ = originalTZ;
});

const MIN = 60_000;
const H = 60 * MIN;
const T0 = Date.UTC(2026, 10, 2, 8);
let now = T0 + 40 * 24 * H;
const clock = () => now;
const open: Repo[] = [];
afterEach(() => {
  for (const r of open.splice(0)) r.close();
  now = T0 + 40 * 24 * H;
});

async function connect(name: string, extra: Partial<RepoOptions> = {}) {
  const r = await openRepo({ name, clock, channel: null, language: 'en-GB', invoiceLanguage: () => englishInvoice('en-GB'), appVersion: '0.1.0', ...extra });
  open.push(r);
  return r;
}
function val<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value;
}

let k = 0;
async function entry(repo: Repo, clientId = 'c1', projectId: string | null = 'p1') {
  const start = T0 + ++k * H;
  return val(await repo.createManualEntry({ id: `e${k}`, clientId, projectId, start, end: start + H, description: `work ${k}` }));
}

async function issue(repo: Repo, id: string) {
  const e = await entry(repo);
  const d = val(await repo.createDraft({ id, clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
  return val(await repo.issueInvoice(id, d.rev));
}

/** A database with every kind of record: running timer, draft, issued, paid, void with replacement. */
async function populated(name = `backup-${crypto.randomUUID()}`) {
  const repo = await connect(name);
  val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 5000, address: 'Road 1\nTown' }, null));
  val(await repo.saveClient({ id: 'c2', name: 'Globex' }, null));
  val(await repo.saveProject({ id: 'p1', clientId: 'c1', name: 'Web' }, null));
  val(await repo.saveSettings({ business: { name: 'Ada Studio' }, defaultTax: { label: 'VAT', bps: 2000 } }));
  val(await repo.startTimer({ id: 'run', clientId: 'c1', projectId: 'p1', at: T0 }));
  await entry(repo, 'c2', null);
  const e1 = await entry(repo);
  val(await repo.createDraft({ id: 'draft', clientId: 'c1', entryIds: [e1.id], grouping: 'task' }));
  await issue(repo, 'inv1');
  const paid = await issue(repo, 'inv2');
  val(await repo.markPaid('inv2', paid.rev, '2026-12-05'));
  const v = await issue(repo, 'inv3');
  val(await repo.voidInvoice('inv3', v.rev, { replacementDraftId: 'fix' }));
  return { repo, name };
}

describe('export and parse', () => {
  test('a round trip keeps every record exactly', async () => {
    const { repo } = await populated();
    const { file } = await repo.exportBackup();
    expect(file).toMatchObject({ format: 'tocktivity-backup', version: 1, app: '0.1.0', exportedAt: now });
    const parsed = parseBackup(backupToJson(file));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
    expect(parsed.file).toEqual(JSON.parse(backupToJson(file)));
    expect(parsed.file.data.entries).toHaveLength(6);
    expect(parsed.file.data.highestSequence).toBe(3);
  });

  test('rejects files that are not backups or of another version', () => {
    expect(parseBackup('not json')).toMatchObject({ ok: false });
    expect(parseBackup('{"format":"other"}')).toMatchObject({ ok: false });
    expect(parseBackup('{"format":"tocktivity-backup","version":2,"exportedAt":1,"data":{}}')).toMatchObject({ ok: false });
  });

  describe('rejects broken data', () => {
    let base: BackupFile;
    beforeAll(async () => {
      const { repo } = await populated();
      base = (await repo.exportBackup()).file;
    });
    const broken: [string, (d: BackupFile['data']) => void][] = [
      ['entry with a missing client', (d) => void (d.entries[0]!.clientId = 'gone')],
      ['entry with another client’s project', (d) => {
        const e = d.entries.find((x) => x.clientId === 'c2')!;
        e.projectId = 'p1';
      }],
      ['overlapping segments', (d) => {
        const e = d.entries.find((x) => x.stoppedAt !== null)!;
        e.segments = [{ start: 0, end: 10 }, { start: 5, end: 20 }];
        e.stoppedAt = 20;
      }],
      ['stopped before its last span ends', (d) => {
        const e = d.entries.find((x) => x.stoppedAt !== null)!;
        e.stoppedAt = e.segments[0]!.start;
      }],
      ['entry claimed by a void invoice', (d) => {
        const e = d.entries.find((x) => x.invoiceId === undefined && x.stoppedAt !== null)!;
        e.invoiceId = 'inv3';
      }],
      ['invoice lists an entry that does not point back', (d) => {
        const e = d.entries.find((x) => x.invoiceId === 'inv1')!;
        delete e.invoiceId;
      }],
      ['duplicate invoice numbers', (d) => void (d.invoices.find((i) => i.id === 'inv2')!.number = 'INV-0001')],
      ['totals that do not add up', (d) => void (d.invoices.find((i) => i.id === 'inv1')!.totals.total += 1)],
      ['a line amount that is not hours × rate', (d) => {
        const l = d.invoices.find((i) => i.id === 'inv1')!.lines[0]!;
        l.amount += 1;
      }],
      ['a draft with a number', (d) => void (d.invoices.find((i) => i.id === 'draft')!.number = 'INV-0099')],
      ['an active timer on an invoice', (d) => void (d.entries.find((e) => e.id === 'run')!.invoiceId = 'draft')],
      ['bad settings', (d) => void ((d.settings as unknown as Record<string, unknown>).currency = 'nope')],
      // Review fixes (docs/reviews/data-layer-gpt.md)
      ['a null row', (d) => void d.entries.push(null as never)],
      ['a time line with no entries', (d) => {
        const inv = d.invoices.find((i) => i.id === 'draft')!;
        const l = inv.lines[0]!;
        if (l.kind === 'time') l.entryIds = [];
        for (const e of d.entries) if (e.invoiceId === 'draft') delete e.invoiceId; // only the empty line is wrong
      }],
      ['a snapshot whose entries differ from its lines', (d) => void d.invoices.find((i) => i.id === 'inv1')!.snapshot!.entryIds.push('e999')],
      ['currency digits that do not match the currency', (d) => void (d.invoices.find((i) => i.id === 'inv1')!.snapshot!.currencyDigits = 0)],
      ['a charge past the money cap', (d) => {
        const inv = d.invoices.find((i) => i.id === 'fix')!;
        inv.lines.push({ kind: 'charge', key: 'charge:x', description: 'x', amount: Number.MAX_SAFE_INTEGER });
        inv.totals = { subtotal: Number.MAX_SAFE_INTEGER, discount: 0, tax: 0, total: Number.MAX_SAFE_INTEGER };
      }],
      ['an invoice whose labels are not all there', (d) => void delete (d.invoices.find((i) => i.id === 'inv1')!.snapshot!.labels as { total?: string }).total],
      ['a sequence past 999,999,999', (d) => void (d.invoices.find((i) => i.id === 'inv1')!.sequence = 1_000_000_000)],
      ['a client rate past the cap', (d) => void (d.clients[0]!.rate = 1e13)],
      ['an issued-number registry that is not a list of strings', (d) => void (d.issuedNumbers = [1 as never])],
      ['an issued number missing from the registry', (d) => void (d.issuedNumbers = [])],
    ];
    test.each(broken)('%s', (_name, mutate) => {
      const copy = JSON.parse(JSON.stringify(base)) as BackupFile;
      mutate(copy.data);
      const r = parseBackup(JSON.stringify(copy));
      expect(r.ok).toBe(false);
      expect(validateBackupData(copy.data).ok).toBe(false);
    });
  });

  test('every rejected row is an indexed issue, holes included, and nothing is dropped', async () => {
    const { repo } = await populated();
    const { file } = await repo.exportBackup();
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    copy.data.entries.push(null as never);
    const r = validateBackupData(copy.data);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.issues).toContainEqual({ code: 'fileRow', at: { kind: 'entry', id: 7 } });
    const holes = JSON.parse(JSON.stringify(file)) as BackupFile;
    holes.data.clients = [holes.data.clients[0]!, , holes.data.clients[1]!] as never; // eslint-disable-line no-sparse-arrays
    const h = validateBackupData(holes.data);
    expect(!h.ok && h.issues).toContainEqual({ code: 'fileRow', at: { kind: 'client', id: 2 } });
    const seg = JSON.parse(JSON.stringify(file)) as BackupFile;
    const e = seg.data.entries.find((x) => x.stoppedAt !== null)!;
    const s0 = e.segments[0]!;
    e.segments = [];
    e.segments[1] = s0;
    expect(validateBackupData(seg.data).ok).toBe(false);
  });

  test('a file from before the issued-number registry still loads', async () => {
    const { repo } = await populated();
    const { file } = await repo.exportBackup();
    expect(file.data.issuedNumbers).toEqual(['INV-0001', 'INV-0002', 'INV-0003']);
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    delete copy.data.issuedNumbers;
    const r = parseBackup(JSON.stringify(copy));
    expect(r.ok).toBe(true);
  });

  test('a file from before invoices kept their labels still loads, and gains none', async () => {
    const { repo } = await populated();
    const { file } = await repo.exportBackup();
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    for (const i of copy.data.invoices) delete i.snapshot?.labels;
    const r = parseBackup(JSON.stringify(copy));
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    expect(r.file.data.invoices).toEqual(copy.data.invoices);
  });

  test('startedAt and open are recomputed rather than trusted', async () => {
    const { repo } = await populated();
    const { file } = await repo.exportBackup();
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    const e = copy.data.entries.find((x) => x.stoppedAt !== null)!;
    e.startedAt = 1;
    (e as { open?: 1 }).open = 1;
    (e as unknown as Record<string, unknown>).junk = 'x';
    const r = parseBackup(JSON.stringify(copy));
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    const out = r.file.data.entries.find((x) => x.id === e.id)!;
    expect(out.startedAt).toBe(e.segments[0]!.start);
    expect('open' in out).toBe(false);
    expect('junk' in out).toBe(false);
  });
});

describe('restore', () => {
  test('stale_generation_write_rejected_after_restore', async () => {
    const { repo: a, name } = await populated();
    const b = await connect(name);
    const json = backupToJson((await b.exportBackup()).file);
    const p = await b.previewRestore(json);
    if (!p.ok) throw new Error(JSON.stringify(p.issues));
    expect(err(await b.restoreBackup(p.data, p.exportedAt, 'not-the-generation', p.preview.changeCount))).toBe('generation');
    const before = a.generation;
    val(await b.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    expect(b.generation).not.toBe(before);
    // Tab A booted with the old generation: every write is refused, and it can tell it must reload.
    expect(err(await a.startTimer({ id: 'late', clientId: 'c1', projectId: null, at: now }))).toBe('generation');
    expect(err(await a.saveClient({ id: 'c1', name: 'Overwrite' }, 1))).toBe('generation');
    expect(await a.isStale()).toBe(true);
    expect(await b.isStale()).toBe(false);
    // The restoring tab and a freshly opened one keep working.
    val(await b.saveClient({ id: 'c3', name: 'New' }, null));
    const c = await connect(name);
    val(await c.saveClient({ id: 'c4', name: 'Newer' }, null));
  });

  test('restore_old_backup_keeps_counter_high_water, and the preview lists later invoices', async () => {
    const name = `backup-${crypto.randomUUID()}`;
    const repo = await connect(name);
    val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 5000 }, null));
    val(await repo.saveProject({ id: 'p1', clientId: 'c1', name: 'Web' }, null));
    val(await repo.saveSettings({ business: { name: 'Ada' } }));
    await issue(repo, 'a');
    const pending = await entry(repo); // uninvoiced at backup time
    const old = backupToJson((await repo.exportBackup()).file);
    const d = val(await repo.createDraft({ id: 'b', clientId: 'c1', entryIds: [pending.id], grouping: 'task' }));
    val(await repo.issueInvoice('b', d.rev));
    await issue(repo, 'c');

    const p = await repo.previewRestore(old);
    if (!p.ok) throw new Error(JSON.stringify(p.issues));
    expect(p.preview.lastInvoiceNumber).toBe('INV-0001');
    expect(p.preview.laterInvoices.map((i) => [i.number, i.clientName])).toEqual([
      ['INV-0002', 'Acme'],
      ['INV-0003', 'Acme'],
    ]);
    expect(p.preview.nextSequenceAfterRestore).toBe(4);
    expect(p.preview.counts).toMatchObject({ clients: 1, invoices: 1, entries: 2, activeTimers: 0 });

    val(await repo.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    expect((await repo.getEntry(pending.id))!.invoiceId).toBeUndefined(); // its work looks uninvoiced again
    expect((await repo.getSettings()).nextSequence).toBe(4);
    const again = val(await repo.createDraft({ id: 'b2', clientId: 'c1', entryIds: [pending.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('b2', again.rev)).number).toBe('INV-0004'); // never INV-0002 again
  });

  test('restore replaces every store, resets bookkeeping and tells other tabs', async () => {
    const name = `backup-${crypto.randomUUID()}`;
    const chA = new BroadcastChannel(`t:${name}`);
    const chB = new BroadcastChannel(`t:${name}`);
    const { repo: a } = await populated(name);
    const b = await connect(name, { channel: chB as never });
    const restoring = await connect(name, { channel: chA as never });
    const { file } = await a.exportBackup();
    val(await a.saveClient({ id: 'after', name: 'Created after the backup' }, null));
    await entry(a);
    const heard = new Promise<ChangeEvent>((resolve) => b.onChange(resolve));
    const p = await restoring.previewRestore(backupToJson(file));
    if (!p.ok) throw new Error(JSON.stringify(p.issues));
    val(await restoring.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    expect((await heard).restored).toBe(true);
    expect((await restoring.listClients()).map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(await restoring.queryEntries({})).toHaveLength(file.data.entries.length);
    const { file: now2 } = await restoring.exportBackup();
    expect(now2.data.entries).toEqual(file.data.entries);
    expect(now2.data.invoices).toEqual(file.data.invoices);
    expect(await restoring.backupStatus()).toMatchObject({ lastBackupAt: file.exportedAt, changesSince: 0 });
    chA.close();
    chB.close();
  });
});

function err<T>(r: Result<T>): string {
  if (r.ok) throw new Error('expected an error');
  return r.error.code;
}
