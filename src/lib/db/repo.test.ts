// Repository tests on fake-indexeddb with an injected clock and no real timers. Times are local to
// Europe/Berlin (set below through process.env.TZ before any Date is used).
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { manualSpan, toLocalDate } from '../domain/dates';
import { toInvoiceDocument } from '../domain/document';
import { MAX_SEQUENCE } from '../domain/invoice';
import { englishInvoice } from '../domain/labels';
import { closedMs, elapsedMs, timerState } from '../domain/time';
import type { Err, Id, Invoice, Result, TimeEntry } from '../domain/types';
import { MAX_MINOR } from '../domain/money';
import { backupToJson, validateBackupData } from './backup';
import { openRepo, type ChangeEvent, type Repo, type RepoOptions } from './repo';

declare const process: { env: Record<string, string | undefined> };
const originalTZ = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Berlin';
});
afterAll(() => {
  process.env.TZ = originalTZ;
});

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN = 60_000;
const H = 60 * MIN;
const T0 = Date.UTC(2026, 10, 2, 8); // Mon 2 Nov 2026, 09:00 in Berlin
let now = T0 + 40 * 24 * H;
const clock = () => now;

const open: Repo[] = [];
afterEach(() => {
  for (const r of open.splice(0)) r.close();
  now = T0 + 40 * 24 * H;
});

async function connect(name: string, extra: Partial<RepoOptions> = {}): Promise<Repo> {
  const r = await openRepo({ name, clock, channel: null, language: 'en-GB', invoiceLanguage: () => englishInvoice('en-GB'), ...extra });
  open.push(r);
  return r;
}

async function fresh(extra: Partial<RepoOptions> = {}): Promise<{ repo: Repo; name: string }> {
  const name = `repo-${crypto.randomUUID()}`;
  return { repo: await connect(name, extra), name };
}

function val<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`Expected ok, got ${JSON.stringify(r.error)}`);
  return r.value;
}

function err<T>(r: Result<T>): Err {
  if (r.ok) throw new Error(`Expected an error, got ${JSON.stringify(r.value)}`);
  return r.error;
}

/** c1 (rate 50.00) with p1 (no rate) and p2 (80.00); c2 (no rate) with p3; business name set. */
async function seed(repo: Repo) {
  val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 5000, address: 'Acme Road 5' }, null));
  val(await repo.saveClient({ id: 'c2', name: 'Globex' }, null));
  val(await repo.saveProject({ id: 'p1', clientId: 'c1', name: 'Website' }, null));
  val(await repo.saveProject({ id: 'p2', clientId: 'c1', name: 'Backend', rate: 8000 }, null));
  val(await repo.saveProject({ id: 'p3', clientId: 'c2', name: 'Ops' }, null));
  val(await repo.saveSettings({ business: { name: 'Ada Studio', paymentInstructions: 'IBAN X' } }));
}

let seq = 0;
async function manual(
  repo: Repo,
  p: { id?: Id; clientId?: Id; projectId?: Id | null; start?: number; minutes?: number; ms?: number; description?: string; billable?: boolean; rate?: number | null },
): Promise<TimeEntry> {
  const start = p.start ?? T0 + ++seq * H;
  return val(
    await repo.createManualEntry({
      id: p.id ?? `m${seq}-${crypto.randomUUID()}`,
      clientId: p.clientId ?? 'c1',
      projectId: p.projectId === undefined ? 'p1' : p.projectId,
      start,
      end: start + (p.ms ?? (p.minutes ?? 60) * MIN),
      description: p.description ?? 'work',
      ...(p.billable !== undefined ? { billable: p.billable } : {}),
      ...(p.rate !== undefined ? { rate: p.rate } : {}),
    }),
  );
}

function checkSegments(e: TimeEntry) {
  const segs = e.segments;
  expect(segs.length).toBeGreaterThan(0);
  segs.forEach((s, i) => {
    if (s.end !== null) expect(s.end).toBeGreaterThanOrEqual(s.start);
    else expect(i).toBe(segs.length - 1);
    if (i > 0) expect(s.start).toBeGreaterThanOrEqual(segs[i - 1]!.end!);
  });
  expect(e.startedAt).toBe(segs[0]!.start);
  expect('open' in e).toBe(e.stoppedAt === null);
  if (e.stoppedAt !== null) expect(segs[segs.length - 1]!.end).not.toBeNull();
}

// ---------------------------------------------------------------------------

describe('timers', () => {
  class Model {
    state: 'running' | 'paused' | 'stopped' = 'running';
    acc = 0;
    segs = 1;
    lastEnd: number | null = null;
    stoppedAt: number | null = null;
    constructor(public openStart: number) {}
    pause(at: number) {
      if (this.state !== 'running') return;
      const end = Math.max(this.openStart, at);
      this.acc += end - this.openStart;
      this.lastEnd = end;
      this.state = 'paused';
    }
    resume(at: number) {
      if (this.state !== 'paused') return;
      this.openStart = Math.max(at, this.lastEnd!);
      this.segs++;
      this.state = 'running';
    }
    stop(at: number) {
      if (this.state === 'stopped') return;
      if (this.state === 'running') {
        this.pause(at);
        this.stoppedAt = this.lastEnd;
      } else this.stoppedAt = Math.max(at, this.lastEnd!);
      this.state = 'stopped';
    }
  }

  test('prop_timer_sequences: random commands with random and backwards `at`, through the repository', async () => {
    const { repo } = await fresh();
    await seed(repo);
    for (let s = 1; s <= 30; s++) {
      const rnd = mulberry32(s);
      let at = T0;
      const id = `t${s}`;
      let rev = val(await repo.startTimer({ id, clientId: 'c1', projectId: 'p2', at })).rev;
      const model = new Model(at);
      for (let k = 0; k < 25; k++) {
        at += rnd() < 0.25 ? -Math.floor(rnd() * 10 * MIN) : Math.floor(rnd() * 30 * MIN);
        const op = rnd();
        let r: Result<TimeEntry>;
        if (op < 0.4) {
          r = await repo.pauseTimer(id, rev, at);
          model.pause(at);
        } else if (op < 0.85) {
          r = await repo.resumeTimer(id, rev, at);
          if (model.state === 'stopped') {
            expect(err(r).code).toBe('invalid');
            continue;
          }
          model.resume(at);
        } else {
          r = await repo.stopTimer(id, rev, at);
          model.stop(at);
        }
        const e = val(r);
        rev = e.rev;
        checkSegments(e);
        expect(timerState(e)).toBe(model.state);
        expect(e.segments.length).toBe(model.segs);
        expect(closedMs(e.segments)).toBe(model.acc);
        expect(e.stoppedAt).toBe(model.stoppedAt);
        expect(elapsedMs(e.segments, at)).toBeGreaterThanOrEqual(0);
        expect(await repo.getEntry(id)).toEqual(e);
      }
    }
  });

  test('prop_commands_idempotent: a repeat at the new rev is a no-op; a repeat at the old rev is stale', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const cmds = ['pause', 'resume', 'stop'] as const;
    for (let s = 1; s <= 20; s++) {
      const rnd = mulberry32(100 + s);
      const id = `i${s}`;
      let at = T0;
      val(await repo.startTimer({ id, clientId: 'c1', projectId: null, at }));
      for (let k = 0; k < 4; k++) {
        at += Math.floor(rnd() * 20 * MIN);
        const r = (await repo.getEntry(id))!.rev;
        await (rnd() < 0.5 ? repo.pauseTimer(id, r, at) : repo.resumeTimer(id, r, at));
      }
      const cmd = cmds[Math.floor(rnd() * 3)]!;
      at += Math.floor(rnd() * 10 * MIN);
      const run = (rev: number, t: number) =>
        cmd === 'pause' ? repo.pauseTimer(id, rev, t) : cmd === 'resume' ? repo.resumeTimer(id, rev, t) : repo.stopTimer(id, rev, t);
      const r0 = (await repo.getEntry(id))!.rev;
      const once = val(await run(r0, at));
      const before = await repo.backupStatus();
      const twice = val(await run(once.rev, at + MIN));
      expect(twice).toEqual(once);
      expect((await repo.backupStatus()).changeCount).toBe(before.changeCount);
      if (once.rev !== r0) expect(err(await run(r0, at + MIN)).code).toBe('stale');
      expect(await repo.getEntry(id)).toEqual(once);
    }
  });

  test('double_start_same_id_creates_one_entry (two connections)', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    const [x, y] = await Promise.all([
      a.startTimer({ id: 'same', clientId: 'c1', projectId: 'p1', at: T0 }),
      b.startTimer({ id: 'same', clientId: 'c1', projectId: 'p1', at: T0 + 150 }),
    ]);
    expect(val(x)).toEqual(val(y));
    expect(await a.listActive()).toHaveLength(1);
    expect(val(x).startedAt).toBe(T0);
  });

  test('resume_after_backwards_clock_no_overlap', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 }));
    val(await repo.pauseTimer('t', 1, T0 + 60 * MIN));
    const e = val(await repo.resumeTimer('t', 2, T0 + 58 * MIN));
    expect(e.segments).toEqual([
      { start: T0, end: T0 + 60 * MIN },
      { start: T0 + 60 * MIN, end: null },
    ]);
  });

  test('stop_while_paused_adds_zero_and_not_before_last_end', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 }));
    val(await repo.pauseTimer('t', 1, T0 + 30 * MIN));
    const e = val(await repo.stopTimer('t', 2, T0 + 5 * MIN));
    expect(closedMs(e.segments)).toBe(30 * MIN);
    expect(e.stoppedAt).toBe(T0 + 30 * MIN);
    expect('open' in e).toBe(false);
  });

  test('elapsed_survives_8h_no_ticks_and_reload', async () => {
    const { repo, name } = await fresh();
    await seed(repo);
    now = T0;
    val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: 'p1', at: T0 }));
    repo.close();
    open.splice(open.indexOf(repo), 1);
    now = T0 + 8 * H; // nothing ticked; the tab was closed
    const again = await connect(name);
    const [active] = await again.listActive();
    expect(active!.id).toBe('t');
    expect(elapsedMs(active!.segments, now)).toBe(8 * H);
  });

  test('a gesture time after the repository clock is clamped to now', async () => {
    const { repo } = await fresh();
    await seed(repo);
    now = T0;
    const e = val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 + H }));
    expect(e.startedAt).toBe(T0);
    expect(err(await repo.startTimer({ id: 'u', clientId: 'c1', projectId: null, at: Number.NaN })).code).toBe('invalid');
  });

  test('the rate is resolved project → client → none at start and frozen', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const a = val(await repo.startTimer({ id: 'a', clientId: 'c1', projectId: 'p2', at: T0 }));
    const b = val(await repo.startTimer({ id: 'b', clientId: 'c1', projectId: 'p1', at: T0 }));
    const c = val(await repo.startTimer({ id: 'c', clientId: 'c2', projectId: 'p3', at: T0 }));
    expect([a.rate, a.rateSource, b.rate, b.rateSource, c.rate, c.rateSource]).toEqual([8000, 'project', 5000, 'client', null, 'none']);
    const client = (await repo.listClients()).find((x) => x.id === 'c1')!;
    val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 9900 }, client.rev));
    expect((await repo.getEntry('b'))!.rate).toBe(5000); // R7: defaults never rewrite entries
    expect(err(await repo.startTimer({ id: 'd', clientId: 'c2', projectId: 'p1', at: T0 })).code).toBe('invalid');
  });

  test('undo of Stop reopens exactly as it was; a changed rev is refused', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.startTimer({ id: 'r', clientId: 'c1', projectId: null, at: T0 }));
    const stopped = val(await repo.stopTimer('r', 1, T0 + H));
    const reopened = val(await repo.reopenTimer('r', stopped.rev, true));
    // Same elapsed time; the stop instant stays as a floor between two touching spans.
    expect(reopened.segments).toEqual([{ start: T0, end: T0 + H }, { start: T0 + H, end: null }]);
    expect(reopened.open).toBe(1);
    expect('stopUndo' in reopened).toBe(false);
    const paused = val(await repo.pauseTimer('r', reopened.rev, T0 + 2 * H));
    const s2 = val(await repo.stopTimer('r', paused.rev, T0 + 3 * H));
    expect(err(await repo.reopenTimer('r', s2.rev - 1, false)).code).toBe('stale');
    const p = val(await repo.reopenTimer('r', s2.rev, false));
    expect(timerState(p)).toBe('paused');
    expect(p.stoppedAt).toBeNull();
  });

  test('discard deletes only an active, unclaimed entry', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.startTimer({ id: 'x', clientId: 'c1', projectId: null, at: T0 }));
    val(await repo.discardTimer('x', 1));
    expect(await repo.getEntry('x')).toBeUndefined();
    expect(err(await repo.discardTimer('x', 1)).code).toBe('not-found');
    const m = await manual(repo, {});
    expect(err(await repo.discardTimer(m.id, m.rev)).code).toBe('invalid');
  });
});

// ---------------------------------------------------------------------------

describe('entries', () => {
  test('startedAt_and_open_key_track_segments_after_edit', async () => {
    const { repo } = await fresh();
    await seed(repo);
    now = T0 + 10 * H;
    val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 + 2 * H }));
    let e = val(await repo.updateEntry('t', 1, { segments: [{ start: T0 + H, end: null }] })); // started 20 min late
    expect(e.startedAt).toBe(T0 + H);
    expect(e.open).toBe(1);
    e = val(await repo.stopTimer('t', e.rev, T0 + 3 * H));
    expect(await repo.listActive()).toHaveLength(0);
    e = val(
      await repo.updateEntry('t', e.rev, {
        segments: [
          { start: T0 - 24 * H, end: T0 - 23 * H },
          { start: T0 - 22 * H, end: T0 - 21 * H },
        ],
      }),
    );
    expect(e.startedAt).toBe(T0 - 24 * H);
    expect(e.stoppedAt).toBe(T0 - 21 * H);
    expect('open' in e).toBe(false);
    // The index follows: the entry is now on 1 Nov, not 2 Nov.
    expect((await repo.queryEntries({ from: '2026-11-01', to: '2026-11-01' })).map((x) => x.id)).toEqual(['t']);
    expect(await repo.queryEntries({ from: '2026-11-02', to: '2026-11-02' })).toEqual([]);
  });

  test('manual_entry_overnight_and_dst_fold_gap', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const night = manualSpan('2026-11-30', 22 * 60, { time: 60 });
    if (!night.ok) throw new Error(night.issue.code);
    expect(night.nextDay).toBe(true);
    now = Date.UTC(2026, 11, 5);
    const e = val(await repo.createManualEntry({ id: 'n', clientId: 'c1', projectId: 'p1', start: night.start, end: night.end }));
    expect(closedMs(e.segments)).toBe(3 * H);
    expect((await repo.queryEntries({ from: '2026-11-30', to: '2026-11-30' })).map((x) => x.id)).toEqual(['n']);
    expect(await repo.queryEntries({ from: '2026-12-01', to: '2026-12-31' })).toEqual([]);
    // Fold: 01:00 → 04:00 on 25 Oct is four real hours.
    const fold = manualSpan('2026-10-25', 60, { time: 240 });
    if (!fold.ok) throw new Error(fold.issue.code);
    const f = val(await repo.createManualEntry({ id: 'f', clientId: 'c1', projectId: 'p1', start: fold.start, end: fold.end }));
    expect(closedMs(f.segments)).toBe(4 * H);
    // Gap: 02:30 on 29 March does not exist.
    expect(manualSpan('2026-03-29', 150, { time: 240 }).ok).toBe(false);
  });

  test('stale_rev_form_rejected_returns_current', async () => {
    const { repo, name } = await fresh();
    await seed(repo);
    const other = await connect(name);
    const e = await manual(repo, {});
    const saved = val(await other.updateEntry(e.id, e.rev, { description: 'from the other tab' }));
    const r = err(await repo.updateEntry(e.id, e.rev, { description: 'mine' }));
    expect(r.code).toBe('stale');
    expect(r.code === 'stale' && r.current).toEqual(saved);
    expect((await repo.getEntry(e.id))!.description).toBe('from the other tab');
  });

  test('moving an entry re-resolves its rate unless it was set by hand', async () => {
    const { repo } = await fresh();
    await seed(repo);
    let e = await manual(repo, { projectId: 'p1' });
    expect([e.rate, e.rateSource]).toEqual([5000, 'client']);
    e = val(await repo.updateEntry(e.id, e.rev, { projectId: 'p2' }));
    expect([e.rate, e.rateSource]).toEqual([8000, 'project']);
    e = val(await repo.updateEntry(e.id, e.rev, { clientId: 'c2' }));
    expect([e.clientId, e.projectId, e.rate, e.rateSource]).toEqual(['c2', null, null, 'none']);
    e = val(await repo.updateEntry(e.id, e.rev, { rate: 4200 }));
    expect([e.rate, e.rateSource]).toEqual([4200, 'manual']);
    e = val(await repo.updateEntry(e.id, e.rev, { clientId: 'c1', projectId: 'p2' }));
    expect([e.rate, e.rateSource]).toEqual([4200, 'manual']);
    expect(err(await repo.updateEntry(e.id, e.rev, { projectId: 'p3' })).code).toBe('invalid');
  });

  test('segment validation', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, { start: T0 });
    const bad = [
      [{ start: T0, end: T0 + 2 * H }, { start: T0 + H, end: T0 + 3 * H }],
      [{ start: T0, end: now + 1 }],
      [{ start: T0, end: null }],
      [],
    ];
    for (const segments of bad) expect(err(await repo.updateEntry(e.id, e.rev, { segments })).code).toBe('invalid');
    val(await repo.startTimer({ id: 'run', clientId: 'c1', projectId: null, at: T0 }));
    expect(err(await repo.updateEntry('run', 1, { segments: [{ start: T0, end: T0 + H }] })).code).toBe('invalid');
    expect(err(await repo.createManualEntry({ id: 'z', clientId: 'c1', projectId: null, start: T0 + H, end: T0 })).code).toBe('invalid');
  });

  test('the repository never stores an object it was handed', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const segs = [{ start: T0, end: T0 + H, extra: 'x' }];
    const input = new Proxy(
      { id: 'px', clientId: 'c1', projectId: 'p1', start: T0, end: T0 + H, description: 'proxied', sneaky: { a: 1 } },
      {},
    );
    const e = val(await repo.createManualEntry(input));
    input.description = 'mutated afterwards';
    const stored = (await repo.getEntry('px'))!;
    expect(stored.description).toBe('proxied');
    expect('sneaky' in stored).toBe(false);
    const u = val(await repo.updateEntry('px', e.rev, { segments: segs }));
    segs[0]!.end = T0 + 2 * H;
    expect((await repo.getEntry('px'))!.segments).toEqual([{ start: T0, end: T0 + H }]);
    expect(u.segments[0]).not.toHaveProperty('extra');
  });

  test('queryEntries filters by local day, client, project, text, invoiced and billable', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const a = await manual(repo, { start: Date.UTC(2026, 10, 3, 10), description: 'Fix Login bug' });
    const b = await manual(repo, { start: Date.UTC(2026, 10, 4, 10), projectId: 'p2', description: 'deploy' });
    const c = await manual(repo, { start: Date.UTC(2026, 10, 4, 22, 30), clientId: 'c2', projectId: 'p3', billable: false });
    val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [b.id], grouping: 'task' }));
    const ids = async (q: Parameters<Repo['queryEntries']>[0]) => (await repo.queryEntries(q)).map((e) => e.id);
    expect(await ids({})).toEqual([c.id, b.id, a.id]);
    expect(await ids({ from: '2026-11-04', to: '2026-11-04' })).toEqual([c.id, b.id]); // c: 23:30 local on 4 Nov
    expect(await ids({ from: '2026-11-05', to: '2026-11-05' })).toEqual([]);
    expect(await ids({ from: '2026-11-03', to: '2026-11-03', clientId: 'c1' })).toEqual([a.id]);
    expect(await ids({ clientId: 'c1' })).toEqual([b.id, a.id]);
    expect(await ids({ projectId: 'p2' })).toEqual([b.id]);
    expect(await ids({ text: 'login' })).toEqual([a.id]);
    expect(await ids({ invoiced: true })).toEqual([b.id]);
    expect(await ids({ invoiced: false, billable: true })).toEqual([a.id]);
    expect(await ids({ billable: false })).toEqual([c.id]);
  });

  test('recentPairings lists distinct pairs, newest first, without archived ones', async () => {
    const { repo } = await fresh();
    await seed(repo);
    await manual(repo, { start: T0, projectId: 'p1' });
    await manual(repo, { start: T0 + H, projectId: 'p2' });
    await manual(repo, { start: T0 + 2 * H, projectId: 'p1' });
    await manual(repo, { start: T0 + 3 * H, clientId: 'c2', projectId: 'p3' });
    await manual(repo, { start: T0 + 4 * H, projectId: null });
    expect((await repo.recentPairings(10)).map((p) => p.projectId)).toEqual([null, 'p3', 'p1', 'p2']);
    expect((await repo.recentPairings(2)).map((p) => p.projectId)).toEqual([null, 'p3']);
    const p2 = (await repo.listProjects('c1')).find((p) => p.id === 'p2')!;
    val(await repo.setArchived('project', 'p2', p2.rev, true));
    const c2 = (await repo.listClients()).find((c) => c.id === 'c2')!;
    val(await repo.setArchived('client', 'c2', c2.rev, true));
    expect((await repo.recentPairings(10)).map((p) => p.projectId)).toEqual([null, 'p1']);
  });
});

// ---------------------------------------------------------------------------

describe('races between two connections', () => {
  test('race_stop_stop_two_connections: exactly one stoppedAt; the later stop, based on the old rev, is stale', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    for (let i = 0; i < 10; i++) {
      const id = `s${i}`;
      val(await a.startTimer({ id, clientId: 'c1', projectId: null, at: T0 }));
      const first = i % 2 === 0 ? a : b;
      const second = first === a ? b : a;
      const [x, y] = await Promise.all([first.stopTimer(id, 1, T0 + H), second.stopTimer(id, 1, T0 + 2 * H)]);
      expect(val(x).stoppedAt).toBe(T0 + H);
      const e = err(y);
      expect(e.code === 'stale' && e.current).toEqual(val(x));
      expect(await a.getEntry(id)).toEqual(val(x));
    }
  });

  test('race_resume_resume: exactly one new open segment', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    val(await a.startTimer({ id: 'r', clientId: 'c1', projectId: null, at: T0 }));
    const paused = val(await a.pauseTimer('r', 1, T0 + H));
    const [x, y] = await Promise.all([a.resumeTimer('r', paused.rev, T0 + 2 * H), b.resumeTimer('r', paused.rev, T0 + 2 * H + 5)]);
    val(x);
    expect(err(y).code).toBe('stale');
    const e = (await a.getEntry('r'))!;
    expect(e.segments).toEqual([
      { start: T0, end: T0 + H },
      { start: T0 + 2 * H, end: null },
    ]);
  });

  test('race_pause_vs_stop: the first command wins, the other is stale, and nothing reopens', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    for (let i = 0; i < 10; i++) {
      const id = `ps${i}`;
      val(await a.startTimer({ id, clientId: 'c1', projectId: null, at: T0 }));
      const pauseFirst = i % 2 === 0;
      const pause = () => a.pauseTimer(id, 1, T0 + H);
      const stop = () => b.stopTimer(id, 1, T0 + H + 30 * MIN);
      const [r1, r2] = pauseFirst ? await Promise.all([pause(), stop()]) : await Promise.all([stop(), pause()]);
      val(r1);
      expect(err(r2).code).toBe('stale');
      const e = (await a.getEntry(id))!;
      checkSegments(e);
      expect(timerState(e)).toBe(pauseFirst ? 'paused' : 'stopped');
      if (pauseFirst) {
        expect(closedMs(e.segments)).toBe(H);
        expect(e.stoppedAt).toBeNull();
      } else {
        expect(closedMs(e.segments)).toBe(H + 30 * MIN);
        expect(e.stoppedAt).toBe(T0 + H + 30 * MIN);
      }
    }
  });
});

// ---------------------------------------------------------------------------

describe('failures', () => {
  test('abort_after_first_put_leaves_no_partial_state', async () => {
    let armed = false;
    const { repo } = await fresh({
      afterWrite: () => {
        if (armed) throw new DOMException('Simulated quota failure', 'QuotaExceededError');
      },
    });
    await seed(repo);
    const es = [await manual(repo, {}), await manual(repo, {}), await manual(repo, {})];
    const before = await repo.backupStatus();
    armed = true;
    const r = err(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: es.map((e) => e.id), grouping: 'task' }));
    expect(r.code).toBe('storage');
    armed = false;
    for (const e of es) expect(await repo.getEntry(e.id)).toEqual(e);
    expect(await repo.getInvoice('d')).toBeUndefined();
    expect((await repo.backupStatus()).changeCount).toBe(before.changeCount);

    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: es.map((e) => e.id), grouping: 'task' }));
    armed = true;
    expect(err(await repo.issueInvoice('d', d.rev)).code).toBe('storage');
    armed = false;
    expect((await repo.getInvoice('d'))!.status).toBe('draft');
    expect((await repo.getSettings()).nextSequence).toBe(1);
    expect(val(await repo.issueInvoice('d', d.rev)).number).toBe('INV-0001');
  });

  test('defence in depth against a database changed behind the repository', async () => {
    const { repo, name } = await fresh();
    await seed(repo);
    for (const id of ['a', 'b']) {
      const e = await manual(repo, {});
      const d = val(await repo.createDraft({ id, clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
      val(await repo.issueInvoice(id, d.rev));
    }
    const raw = await openDB(name);
    // An older build or a bad import left the counter below a used number: issue still moves forward.
    const settings = await raw.get('meta', 'settings');
    await raw.put('meta', { ...settings, nextSequence: 1 }, 'settings');
    // A claim broken behind the repository's back: issue refuses instead of freezing it.
    const e1 = await manual(repo, {});
    const e2 = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'c', clientId: 'c1', entryIds: [e1.id, e2.id], grouping: 'task' }));
    const stored = await raw.get('entries', e2.id);
    delete stored.invoiceId;
    await raw.put('entries', stored);
    expect(err(await repo.issueInvoice('c', d.rev)).code).toBe('invalid');
    stored.invoiceId = 'c';
    await raw.put('entries', stored);
    raw.close();
    expect(val(await repo.issueInvoice('c', d.rev)).number).toBe('INV-0003');
  });

  test('expected failures resolve with an error code instead of throwing', async () => {
    const { repo } = await fresh();
    expect(err(await repo.pauseTimer('missing', 1, T0)).code).toBe('not-found');
    expect(err(await repo.saveClient({ id: 'x', name: '   ' }, null)).code).toBe('invalid');
    expect(err(await repo.updateEntry('missing', 1, {})).code).toBe('not-found');
  });
});

// ---------------------------------------------------------------------------

describe('invoices', () => {
  test('claimed_entry_immutable_on_every_mutator', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const claimed = (await repo.getEntry(e.id))!;
    expect(claimed.invoiceId).toBe('d');
    const mutators: [string, () => Promise<Result<unknown>>][] = [
      ['pauseTimer', () => repo.pauseTimer(e.id, claimed.rev, now)],
      ['resumeTimer', () => repo.resumeTimer(e.id, claimed.rev, now)],
      ['stopTimer', () => repo.stopTimer(e.id, claimed.rev, now)],
      ['reopenTimer', () => repo.reopenTimer(e.id, claimed.rev, true)],
      ['discardTimer', () => repo.discardTimer(e.id, claimed.rev)],
      ['updateEntry description', () => repo.updateEntry(e.id, claimed.rev, { description: 'x' })],
      ['updateEntry billable', () => repo.updateEntry(e.id, claimed.rev, { billable: false })],
      ['updateEntry rate', () => repo.updateEntry(e.id, claimed.rev, { rate: 1 })],
      ['updateEntry project', () => repo.updateEntry(e.id, claimed.rev, { projectId: 'p2' })],
      ['updateEntry client', () => repo.updateEntry(e.id, claimed.rev, { clientId: 'c2' })],
      ['updateEntry segments', () => repo.updateEntry(e.id, claimed.rev, { segments: [{ start: T0, end: T0 + 1000 }] })],
      ['deleteEntry', () => repo.deleteEntry(e.id, claimed.rev)],
      ['createDraft again', () => repo.createDraft({ id: 'd2', clientId: 'c1', entryIds: [e.id], grouping: 'task' })],
    ];
    for (const [name, run] of mutators) {
      const r = err(await run());
      expect([name, r.code]).toEqual([name, name === 'createDraft again' ? 'ineligible' : 'locked']);
      expect(await repo.getEntry(e.id)).toEqual(claimed);
    }
    // Issued: still locked.
    val(await repo.issueInvoice('d', d.rev));
    expect(err(await repo.deleteEntry(e.id, (await repo.getEntry(e.id))!.rev)).code).toBe('locked');
  });

  test('draft_rejects_paused_running_unbillable_unrated_other_client_claimed', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.startTimer({ id: 'running', clientId: 'c1', projectId: 'p1', at: T0 }));
    val(await repo.startTimer({ id: 'paused', clientId: 'c1', projectId: 'p1', at: T0 }));
    val(await repo.pauseTimer('paused', 1, T0 + H));
    const unbillable = await manual(repo, { billable: false });
    const other = await manual(repo, { clientId: 'c2', projectId: 'p3' });
    const zero = await manual(repo, { minutes: 0 });
    const claimed = await manual(repo, {});
    val(await repo.createDraft({ id: 'first', clientId: 'c1', entryIds: [claimed.id], grouping: 'task' }));
    const good = await manual(repo, {});
    for (const id of ['running', 'paused', unbillable.id, other.id, zero.id, claimed.id, 'nope']) {
      const r = err(await repo.createDraft({ id: `d-${id}`, clientId: 'c1', entryIds: [good.id, id], grouping: 'task' }));
      expect(r.code).toBe('ineligible');
      expect(r.code === 'ineligible' && r.entryIds).toEqual([id]);
      expect((await repo.getEntry(good.id))!.invoiceId).toBeUndefined(); // nothing claimed
      expect(await repo.getInvoice(`d-${id}`)).toBeUndefined();
    }
    // Unrated: c2 has no rate and p3 none → invalid without a fallback.
    const unrated = await manual(repo, { clientId: 'c2', projectId: 'p3' });
    expect(err(await repo.createDraft({ id: 'u', clientId: 'c2', entryIds: [unrated.id], grouping: 'task' })).code).toBe('invalid');
    expect((await repo.getEntry(unrated.id))!.invoiceId).toBeUndefined();
  });

  test('unrated_entry_gets_manual_rate_in_draft_tx', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const a = await manual(repo, { clientId: 'c2', projectId: 'p3' });
    expect([a.rate, a.rateSource]).toEqual([null, 'none']);
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c2', entryIds: [a.id], grouping: 'task', fallbackRate: 7500 }));
    const e = (await repo.getEntry(a.id))!;
    expect([e.rate, e.rateSource, e.invoiceId]).toEqual([7500, 'manual', 'd']);
    expect(d.lines[0]).toMatchObject({ rate: 7500, hundredths: 100, amount: 7500 });
    // With a client default now present, an unrated entry takes it (source 'client'), not the fallback.
    const c2 = (await repo.listClients()).find((c) => c.id === 'c2')!;
    val(await repo.saveClient({ id: 'c2', name: 'Globex', rate: 6000 }, c2.rev));
    const b = await manual(repo, { clientId: 'c2', projectId: 'p3', rate: null });
    val(await repo.createDraft({ id: 'd2', clientId: 'c2', entryIds: [b.id], grouping: 'task', fallbackRate: 1 }));
    expect((await repo.getEntry(b.id))!.rate).toBe(6000);
  });

  test('draft membership, line edits, charges, regrouping and delete', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const a = await manual(repo, { description: 'Design', minutes: 90 });
    const b = await manual(repo, { description: 'design ', minutes: 30 });
    const c = await manual(repo, { description: 'Build', projectId: 'p2', minutes: 60 });
    let d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [a.id, b.id], grouping: 'task' }));
    expect(d.lines).toHaveLength(1);
    expect(d.totals.subtotal).toBe(10000); // 2.00 h × 50.00
    expect(d.periodFrom).toBe(toLocalDate(a.startedAt));
    expect(d.periodTo).toBe(toLocalDate(b.startedAt));
    const key = d.lines[0]!.key;
    d = val(await repo.updateDraft('d', d.rev, { lineEdits: [{ key, hundredths: 150, description: 'Design work' }] }));
    expect(d.lines[0]).toMatchObject({ hundredths: 150, trackedHundredths: 200, amount: 7500, edited: true });
    d = val(await repo.updateDraft('d', d.rev, { charges: [{ description: 'Hosting', amount: 2500 }], discount: { kind: 'fixed', amount: 500 }, tax: { label: 'VAT', bps: 2000 } }));
    expect(d.totals).toEqual({ subtotal: 10000, discount: 500, tax: 1900, total: 11400 });
    // Adding another line's entry keeps the edit on the untouched line.
    d = val(await repo.setDraftEntries('d', d.rev, [c.id], []));
    expect(d.lines.map((l) => l.kind)).toEqual(['time', 'time', 'charge']);
    expect(d.lines[0]).toMatchObject({ hundredths: 150, description: 'Design work' });
    // Removing an entry of the edited line drops the hours edit (the line covers other entries now).
    d = val(await repo.setDraftEntries('d', d.rev, [], [b.id]));
    expect(d.lines[0]).toMatchObject({ hundredths: 150, trackedHundredths: 150, description: 'Design work' });
    expect((await repo.getEntry(b.id))!.invoiceId).toBeUndefined();
    // Regrouping resets edits and keeps charges.
    d = val(await repo.updateDraft('d', d.rev, { grouping: 'project' }));
    expect(d.lines.filter((l) => l.kind === 'time').every((l) => l.kind === 'time' && !l.edited)).toBe(true);
    expect(d.lines.at(-1)).toMatchObject({ kind: 'charge', amount: 2500 });
    expect(err(await repo.updateDraft('d', d.rev, { dueDate: '2000-01-01' })).code).toBe('invalid');
    expect(err(await repo.updateDraft('d', d.rev - 1, { notes: 'x' })).code).toBe('stale');
    expect(err(await repo.setDraftEntries('d', d.rev, [], [b.id])).code).toBe('invalid');
    val(await repo.deleteDraft('d', d.rev));
    expect(await repo.getInvoice('d')).toBeUndefined();
    for (const id of [a.id, c.id]) expect((await repo.getEntry(id))!.invoiceId).toBeUndefined();
  });

  test('eligibleEntries splits by local start day and counts active timers', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const nov = await manual(repo, { start: Date.UTC(2026, 10, 30, 22, 30) }); // 23:30 on 30 Nov in Berlin
    const dec = await manual(repo, { start: Date.UTC(2026, 10, 30, 23, 30) }); // 00:30 on 1 Dec
    const old = await manual(repo, { start: Date.UTC(2026, 9, 1, 9) });
    await manual(repo, { billable: false, start: Date.UTC(2026, 10, 10, 9) });
    val(await repo.startTimer({ id: 'run', clientId: 'c1', projectId: null, at: T0 }));
    const r = await repo.eligibleEntries('c1', { from: '2026-11-01', to: '2026-11-30' });
    expect(r.inRange.map((e) => e.id)).toEqual([nov.id]);
    expect(r.outsideRange.map((e) => e.id)).toEqual([old.id, dec.id]);
    expect(r.activeCount).toBe(1);
  });

  test('issue requires a business name and at least one line', async () => {
    const { repo } = await fresh();
    val(await repo.saveClient({ id: 'c1', name: 'Acme', rate: 5000 }, null));
    const e = await manual(repo, { projectId: null });
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    expect(err(await repo.issueInvoice('d', d.rev)).code).toBe('invalid');
    val(await repo.saveSettings({ business: { name: 'Ada' } }));
    const empty = val(await repo.createDraft({ id: 'empty', clientId: 'c1', entryIds: [], grouping: 'task' }));
    expect(err(await repo.issueInvoice('empty', empty.rev)).code).toBe('invalid');
    const issued = val(await repo.issueInvoice('d', d.rev));
    expect(issued.snapshot?.entryIds).toEqual([e.id]);
    expect(val(await repo.issueInvoice('d', 999))).toEqual(issued); // idempotent on an issued invoice
  });

  test('the number shown before issuing is the number the invoice gets', async () => {
    const { repo } = await fresh();
    await seed(repo);
    expect(await repo.nextInvoiceNumber()).toBe('INV-0001');
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('d', d.rev)).number).toBe('INV-0001');
    expect(await repo.nextInvoiceNumber()).toBe('INV-0002');
    val(await repo.setNextSequence(7));
    const shown = await repo.nextInvoiceNumber();
    expect(shown).toBe('INV-0007');
    const e2 = await manual(repo, {});
    const d2 = val(await repo.createDraft({ id: 'd2', clientId: 'c1', entryIds: [e2.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('d2', d2.rev)).number).toBe(shown);
  });

  test('issue_twice_concurrently_consumes_one_number', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    const e = await manual(a, {});
    const d = val(await a.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const [x, y] = await Promise.all([a.issueInvoice('d', d.rev), b.issueInvoice('d', d.rev)]);
    expect(val(x).number).toBe('INV-0001');
    expect(val(y)).toEqual(val(x));
    expect((await a.getSettings()).nextSequence).toBe(2);
    const e2 = await manual(a, {});
    const d2 = val(await b.createDraft({ id: 'd2', clientId: 'c1', entryIds: [e2.id], grouping: 'task' }));
    expect(val(await a.issueInvoice('d2', d2.rev)).number).toBe('INV-0002');
  });

  test('prop_numbers_unique_monotonic: voids, deletes and setNext lower than used', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const rnd = mulberry32(19);
    const issuedOrder: Invoice[] = [];
    let expectNext: number | null = null;
    let highest = 0;
    for (let step = 0; step < 80; step++) {
      const op = rnd();
      const invoices = await repo.listInvoices();
      const drafts = invoices.filter((i) => i.status === 'draft');
      const issued = invoices.filter((i) => i.status === 'issued');
      if (op < 0.35 || drafts.length === 0) {
        const e = await manual(repo, {});
        val(await repo.createDraft({ id: `d${step}`, clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
      } else if (op < 0.6) {
        const d = drafts[Math.floor(rnd() * drafts.length)]!;
        const inv = val(await repo.issueInvoice(d.id, d.rev));
        if (expectNext !== null) expect(inv.sequence).toBe(expectNext);
        expectNext = null;
        highest = inv.sequence!;
        issuedOrder.push(inv);
      } else if (op < 0.7 && issued.length) {
        const i = issued[Math.floor(rnd() * issued.length)]!;
        val(await repo.voidInvoice(i.id, i.rev, rnd() < 0.5 ? 'release' : 'write-off'));
      } else if (op < 0.8) {
        const d = drafts[Math.floor(rnd() * drafts.length)]!;
        val(await repo.deleteDraft(d.id, d.rev));
      } else {
        const n = 1 + Math.floor(rnd() * (highest + 6));
        const r = await repo.setNextSequence(n);
        if (n <= highest) expect(err(r).code).toBe('invalid');
        else {
          val(r);
          expectNext = n;
        }
      }
    }
    const seqs = issuedOrder.map((i) => i.sequence!);
    expect(issuedOrder.length).toBeGreaterThan(10);
    for (let i = 1; i < seqs.length; i++) expect(seqs[i]!).toBeGreaterThan(seqs[i - 1]!);
    const numbers = (await repo.listInvoices()).flatMap((i) => (i.number ? [i.number] : []));
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers.length).toBe(issuedOrder.length);
  });

  test('void_release_vs_writeoff_vs_replacement', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const make = async (id: string) => {
      const es = [await manual(repo, {}), await manual(repo, {})];
      const d = val(await repo.createDraft({ id, clientId: 'c1', entryIds: es.map((e) => e.id), grouping: 'entry' }));
      return { es, inv: val(await repo.issueInvoice(id, d.rev)) };
    };
    const rel = await make('rel');
    const v1 = val(await repo.voidInvoice('rel', rel.inv.rev, 'release'));
    expect(v1.voided).toMatchObject({ status: 'void', number: 'INV-0001', voidedAt: now });
    expect(v1.voided.snapshot?.entryIds).toEqual(rel.es.map((e) => e.id)); // provenance kept
    for (const e of rel.es) expect(await repo.getEntry(e.id)).toMatchObject({ billable: true, rate: 5000 });
    for (const e of rel.es) expect((await repo.getEntry(e.id))!.invoiceId).toBeUndefined();

    const wo = await make('wo');
    val(await repo.voidInvoice('wo', wo.inv.rev, 'write-off'));
    for (const e of wo.es) {
      const x = (await repo.getEntry(e.id))!;
      expect([x.invoiceId, x.billable]).toEqual([undefined, false]);
    }
    expect((await repo.eligibleEntries('c1')).inRange.map((e) => e.id)).toEqual(rel.es.map((e) => e.id));

    const rep = await make('rep');
    expect(err(await repo.voidInvoice('rep', rep.inv.rev, { replacementDraftId: 'rel' })).code).toBe('invalid');
    const v3 = val(await repo.voidInvoice('rep', rep.inv.rev, { replacementDraftId: 'fix' }));
    expect(v3.voided.replacedBy).toBe('fix');
    expect(v3.draft).toMatchObject({ id: 'fix', status: 'draft', replaces: 'rep', clientId: 'c1' });
    expect(v3.draft!.lines).toEqual(rep.inv.lines);
    for (const e of rep.es) expect((await repo.getEntry(e.id))!.invoiceId).toBe('fix');
    const fixed = val(await repo.issueInvoice('fix', v3.draft!.rev));
    expect(fixed.number).toBe('INV-0004');
    expect(err(await repo.voidInvoice('rel', v1.voided.rev, 'release')).code).toBe('invalid'); // already void
  });

  test('deleting a corrected draft releases its entries and unlinks the voided invoice', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const inv = val(await repo.issueInvoice('d', d.rev));
    const { draft } = val(await repo.voidInvoice('d', inv.rev, { replacementDraftId: 'fix' }));
    val(await repo.deleteDraft('fix', draft!.rev));
    expect((await repo.getInvoice('d'))!.replacedBy).toBeUndefined();
    expect((await repo.getEntry(e.id))!.invoiceId).toBeUndefined();
    const { file } = await repo.exportBackup();
    expect(validateBackupData(file.data).ok).toBe(true);
  });

  test('paid_cannot_void_until_unmarked', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    let inv = val(await repo.issueInvoice('d', d.rev));
    inv = val(await repo.markPaid('d', inv.rev, '2026-12-10'));
    expect(inv).toMatchObject({ status: 'paid', paidOn: '2026-12-10' });
    expect(err(await repo.voidInvoice('d', inv.rev, 'release')).code).toBe('invalid');
    expect((await repo.getEntry(e.id))!.invoiceId).toBe('d');
    inv = val(await repo.unmarkPaid('d', inv.rev));
    expect(inv.status).toBe('issued');
    expect('paidOn' in inv).toBe(false);
    val(await repo.voidInvoice('d', inv.rev, 'release'));
  });

  test('issued_document_unchanged_after_settings_client_locale_edits', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, { ms: 2_052_000 }); // 0.57 h
    val(await repo.updateEntry(e.id, e.rev, { rate: 5050 }));
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const issued = val(await repo.issueInvoice('d', d.rev));
    const live = async () => ({
      settings: await repo.getSettings(),
      client: (await repo.listClients()).find((c) => c.id === 'c1')!,
      language: englishInvoice('en-GB'),
    });
    const before = toInvoiceDocument(issued, await live());
    expect(before.lines[0]).toMatchObject({ hours: '0.57', rate: '£50.50', amount: '£28.79' });
    val(
      await repo.saveSettings({
        locale: 'de-DE',
        paper: 'Letter',
        business: { name: 'Renamed Ltd', address: 'Elsewhere', paymentInstructions: 'new bank' },
        defaultTax: { label: 'MwSt', bps: 1900 },
        invoicePrefix: 'X-',
      }),
    );
    const c1 = (await repo.listClients()).find((c) => c.id === 'c1')!;
    val(await repo.saveClient({ id: 'c1', name: 'Acme Renamed', address: 'New address', rate: 1 }, c1.rev));
    expect(err(await repo.saveSettings({ currency: 'USD' })).code).toBe('invalid');
    const after = toInvoiceDocument((await repo.getInvoice('d'))!, await live());
    expect(after).toEqual(before);
    expect(after.from.name).toBe('Ada Studio');
    expect(after.billTo.name).toBe('Acme');
  });

  test('an_issued_invoice_keeps_the_language_it_was_issued_in', async () => {
    const english = englishInvoice('en-GB');
    let language = { locale: 'de-DE', labels: { ...english.labels, title: 'Rechnung', hours: 'Stunden' }, fallbackDescription: 'Dienstleistungen' };
    const { repo } = await fresh({ invoiceLanguage: () => language });
    await seed(repo);
    const e = await manual(repo, { ms: 2_052_000, projectId: null, description: '' });
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    expect(d.lines[0]!.description).toBe('Dienstleistungen');
    val(await repo.issueInvoice('d', d.rev));
    language = english;
    const doc = toInvoiceDocument((await repo.getInvoice('d'))!);
    expect(doc.labels).toMatchObject({ title: 'Rechnung', hours: 'Stunden' });
    expect(doc.lines[0]).toMatchObject({ hours: '0,57', amount: '28,50\u00A0£' });
  });

  test('prop_single_claim: random interleavings across two connections keep one live claim per entry', async () => {
    for (const s of [1, 2, 3]) {
      const { repo: a, name } = await fresh();
      await seed(a);
      const b = await connect(name);
      const rnd = mulberry32(1500 + s);
      for (let i = 0; i < 10; i++) await manual(a, { projectId: rnd() < 0.5 ? 'p1' : 'p2', description: `t${i % 3}` });
      for (let i = 0; i < 4; i++) await manual(a, { clientId: 'c2', projectId: 'p3', rate: 3000 });
      const done: Record<string, number> = {};
      let n = 0;
      const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
      async function randomOp(repo: Repo): Promise<[string, Result<unknown>] | null> {
        const entries = await repo.queryEntries({});
        const invoices = await repo.listInvoices();
        const drafts = invoices.filter((i) => i.status === 'draft');
        const issued = invoices.filter((i) => i.status === 'issued');
        const paid = invoices.filter((i) => i.status === 'paid');
        const r = rnd();
        if (r < 0.2) {
          const client = rnd() < 0.75 ? 'c1' : 'c2';
          const pool = entries.filter((e) => rnd() < 0.3 && (e.clientId === client || rnd() < 0.1));
          return ['createDraft', await repo.createDraft({ id: `d${s}-${++n}`, clientId: client, entryIds: pool.map((e) => e.id), grouping: pick(['task', 'project', 'entry'] as const)! })];
        }
        if (r < 0.35 && drafts.length) {
          const d = pick(drafts)!;
          const members = entries.filter((e) => e.invoiceId === d.id);
          const add = entries.filter(() => rnd() < 0.15).map((e) => e.id);
          const remove = members.filter(() => rnd() < 0.4).map((e) => e.id);
          return ['setDraftEntries', await repo.setDraftEntries(d.id, d.rev, add, remove)];
        }
        if (r < 0.45 && drafts.length) {
          const d = pick(drafts)!;
          return ['deleteDraft', await repo.deleteDraft(d.id, d.rev)];
        }
        if (r < 0.6 && drafts.length) {
          const d = pick(drafts)!;
          return ['issueInvoice', await repo.issueInvoice(d.id, d.rev)];
        }
        if (r < 0.72 && issued.length) {
          const i = pick(issued)!;
          const mode = pick(['release', 'write-off', { replacementDraftId: `r${s}-${++n}` }] as const)!;
          return ['voidInvoice', await repo.voidInvoice(i.id, i.rev, mode)];
        }
        if (r < 0.78 && issued.length) {
          const i = pick(issued)!;
          return ['markPaid', await repo.markPaid(i.id, i.rev, '2026-12-01')];
        }
        if (r < 0.82 && paid.length) {
          const i = pick(paid)!;
          return ['unmarkPaid', await repo.unmarkPaid(i.id, i.rev)];
        }
        if (r < 0.9 && entries.length) {
          const e = pick(entries)!;
          return ['updateEntry', await repo.updateEntry(e.id, e.rev, rnd() < 0.5 ? { description: `x${n++}` } : { billable: !e.billable })];
        }
        if (r < 0.95 && entries.length) {
          const e = pick(entries)!;
          return ['deleteEntry', await repo.deleteEntry(e.id, e.rev)];
        }
        if (r < 1) return ['createManualEntry', { ok: true, value: await manual(repo, { projectId: 'p1' }) }];
        return null;
      }
      for (let step = 0; step < 60; step++) {
        const results = await Promise.all([randomOp(a), randomOp(b)]);
        for (const r of results) if (r && r[1].ok) done[r[0]] = (done[r[0]] ?? 0) + 1;
        // Invariants, read in one transaction through the backup export.
        const { file } = await a.exportBackup();
        const v = validateBackupData(file.data);
        if (!v.ok) throw new Error(JSON.stringify(v.issues));
        const live = new Map(file.data.invoices.filter((i) => i.status !== 'void').map((i) => [i.id, i]));
        const listedBy = new Map<string, string>();
        for (const inv of live.values())
          for (const l of inv.lines)
            if (l.kind === 'time')
              for (const id of l.entryIds) {
                expect(listedBy.has(id)).toBe(false); // never live on two invoices
                listedBy.set(id, inv.id);
              }
        for (const e of file.data.entries) expect(e.invoiceId).toBe(listedBy.get(e.id));
      }
      // The run exercised the interesting paths.
      for (const k of ['createDraft', 'issueInvoice', 'voidInvoice', 'setDraftEntries']) expect(done[k] ?? 0).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------

describe('clients, projects and settings', () => {
  test('currency change rescales rates before the first invoice and is blocked after it', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, { projectId: 'p2' }); // 80.00 GBP
    let s = val(await repo.saveSettings({ currency: 'JPY' }));
    expect(s.currency).toBe('JPY');
    expect((await repo.getEntry(e.id))!.rate).toBe(80);
    expect((await repo.listProjects('c1')).find((p) => p.id === 'p2')!.rate).toBe(80);
    s = val(await repo.saveSettings({ currency: 'EUR' }));
    expect((await repo.getEntry(e.id))!.rate).toBe(8000);
    val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [], grouping: 'task' }));
    const r = err(await repo.saveSettings({ currency: 'USD' }));
    expect(r.code === 'invalid' && r.issues).toEqual([{ code: 'currencyLocked' }]);
    expect((await repo.getSettings()).currency).toBe('EUR');
    expect(err(await repo.saveSettings({ currency: 'XYZ1' })).code).toBe('invalid');
  });

  test('deleting a client or project is refused once anything refers to it', async () => {
    const { repo } = await fresh();
    await seed(repo);
    await manual(repo, { projectId: 'p1' });
    const c1 = (await repo.listClients()).find((c) => c.id === 'c1')!;
    expect(err(await repo.deleteClient('c1', c1.rev)).code).toBe('invalid');
    const [p1, p2] = await repo.listProjects('c1').then((ps) => [ps.find((p) => p.id === 'p1')!, ps.find((p) => p.id === 'p2')!]);
    expect(err(await repo.deleteProject('p1', p1!.rev)).code).toBe('invalid');
    val(await repo.deleteProject('p2', p2!.rev));
    const c2 = (await repo.listClients()).find((c) => c.id === 'c2')!;
    val(await repo.deleteClient('c2', c2.rev));
    expect((await repo.listProjects()).map((p) => p.id)).toEqual(['p1']); // p3 went with its client
  });

  test('client saves check rev, trim names, and creates are idempotent', async () => {
    const { repo } = await fresh();
    const c = val(await repo.saveClient({ id: 'c', name: '  Acme  ' }, null));
    expect(c.name).toBe('Acme');
    expect(val(await repo.saveClient({ id: 'c', name: 'Other' }, null))).toEqual(c);
    const c2 = val(await repo.saveClient({ id: 'c', name: 'Acme Ltd', email: 'a@b.c' }, c.rev));
    expect(c2).toMatchObject({ rev: 2, name: 'Acme Ltd', email: 'a@b.c' });
    expect(err(await repo.saveClient({ id: 'c', name: 'Stale' }, c.rev)).code).toBe('stale');
    val(await repo.saveProject({ id: 'p', clientId: 'c', name: 'Web' }, null));
    val(await repo.saveClient({ id: 'z', name: 'Z' }, null));
    expect(err(await repo.saveProject({ id: 'p', clientId: 'z', name: 'Web' }, 1)).code).toBe('invalid');
  });

  test('setNextSequence rejects numbers at or below the highest used', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.setNextSequence(41));
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('d', d.rev)).number).toBe('INV-0041');
    expect(err(await repo.setNextSequence(41)).code).toBe('invalid');
    expect(err(await repo.setNextSequence(3)).code).toBe('invalid');
    val(await repo.setNextSequence(42));
  });
});

// ---------------------------------------------------------------------------

describe('notifications and bookkeeping', () => {
  test('onChange fires after local commits; another tab hears it over the channel', async () => {
    const name = `repo-${crypto.randomUUID()}`;
    const chA = new BroadcastChannel(`t:${name}`);
    const chB = new BroadcastChannel(`t:${name}`);
    const a = await connect(name, { channel: chA as never });
    const b = await connect(name, { channel: chB as never });
    const local: ChangeEvent[] = [];
    const remote = new Promise<ChangeEvent>((resolve) => b.onChange(resolve));
    const off = a.onChange((ev) => local.push(ev));
    val(await a.saveClient({ id: 'c', name: 'Acme' }, null));
    expect(local).toEqual([{ stores: ['clients', 'meta'], origin: 'local', restored: false }]);
    expect(await remote).toEqual({ stores: ['clients', 'meta'], origin: 'remote', restored: false });
    off();
    val(await a.saveClient({ id: 'd', name: 'Other' }, null));
    expect(local).toHaveLength(1);
    // A failed write announces nothing.
    await a.saveClient({ id: 'e', name: '' }, null);
    chA.close();
    chB.close();
  });

  test('backupStatus counts committed changes only', async () => {
    const { repo } = await fresh();
    expect(await repo.backupStatus()).toEqual({ lastBackupAt: null, changeCount: 0, changesSince: 0, persisted: null });
    val(await repo.saveClient({ id: 'c', name: 'A' }, null));
    await repo.saveClient({ id: 'x', name: '' }, null); // rejected: not counted
    val(await repo.saveClient({ id: 'c', name: 'A' }, null)); // idempotent: nothing written, not counted
    const { changeCount, generation } = await repo.exportBackup();
    expect(changeCount).toBe(1);
    val(await repo.saveClient({ id: 'd', name: 'B' }, null));
    const st = val(await repo.markBackedUp(changeCount, generation, T0));
    expect(st).toMatchObject({ lastBackupAt: T0, changeCount: 2, changesSince: 1 });
    val(await repo.setPersisted(true));
    expect(await repo.backupStatus()).toEqual({ lastBackupAt: T0, changeCount: 2, changesSince: 1, persisted: true });
  });
});

// ---------------------------------------------------------------------------
// Findings of the adversarial review in docs/reviews/data-layer-gpt.md, each first written to fail.

describe('review fixes', () => {
  async function previewOf(repo: Repo, json: string) {
    const p = await repo.previewRestore(json);
    if (!p.ok) throw new Error(JSON.stringify(p.issues));
    return p;
  }

  test('restore_refused_when_data_changed_since_preview', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const e = await manual(a, {});
    const d = val(await a.createDraft({ id: 'D', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const b = await connect(name);
    const json = backupToJson((await b.exportBackup()).file);
    const p = await previewOf(b, json);
    val(await a.issueInvoice('D', d.rev)); // another tab issues and sends D after the preview
    const r = err(await b.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    expect(r.code).toBe('stale');
    expect((await b.getInvoice('D'))!.status).toBe('issued');
    const again = await previewOf(b, json);
    expect(again.preview.laterInvoices.map((i) => i.number)).toEqual(['INV-0001']);
    val(await b.restoreBackup(again.data, again.exportedAt, again.preview.generation, again.preview.changeCount));
    const D = (await b.getInvoice('D'))!;
    expect(val(await b.issueInvoice('D', D.rev)).number).toBe('INV-0002');
  });

  test('queued_write_behind_restore_is_refused', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const p = await previewOf(repo, backupToJson((await repo.exportBackup()).file));
    const restoring = repo.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount);
    const queued = repo.deleteEntry(e.id, e.rev); // submitted before the restore committed
    val(await restoring);
    expect(err(await queued).code).toBe('generation');
    expect(await repo.getEntry(e.id)).toEqual(e);
    val(await repo.updateEntry(e.id, e.rev, { description: 'after the restore' })); // new commands work
  });

  test('stale_timer_commands_are_refused', async () => {
    const { repo: a, name } = await fresh();
    await seed(a);
    const b = await connect(name);
    val(await a.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 })); // tab A sees rev 1
    val(await b.pauseTimer('t', 1, T0 + H));
    const resumed = val(await b.resumeTimer('t', 2, T0 + 2 * H));
    expect(err(await a.discardTimer('t', 1)).code).toBe('stale');
    expect(err(await a.stopTimer('t', 1, T0 + 90 * MIN)).code).toBe('stale');
    expect(err(await a.pauseTimer('t', 1, T0 + 90 * MIN)).code).toBe('stale');
    expect(err(await a.resumeTimer('t', 1, T0 + 90 * MIN)).code).toBe('stale');
    expect(await a.getEntry('t')).toEqual(resumed);
    const paused = val(await a.pauseTimer('t', resumed.rev, T0 + 3 * H));
    expect(val(await a.pauseTimer('t', paused.rev, T0 + 4 * H))).toEqual(paused); // exact repeat: no-op
    expect(err(await a.pauseTimer('t', resumed.rev, T0 + 4 * H)).code).toBe('stale');
  });

  test('reopen_is_only_a_recent_undo_of_stop', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const m = await manual(repo, {});
    expect(err(await repo.reopenTimer(m.id, m.rev, true)).code).toBe('invalid');
    expect(err(await repo.reopenTimer(m.id, m.rev, false)).code).toBe('invalid');
    expect((await repo.getEntry(m.id))!.stoppedAt).not.toBeNull();

    val(await repo.startTimer({ id: 'late', clientId: 'c1', projectId: null, at: T0 }));
    const s1 = val(await repo.stopTimer('late', 1, T0 + H));
    now += 2 * MIN + 1;
    expect(err(await repo.reopenTimer('late', s1.rev, true)).code).toBe('invalid');

    val(await repo.startTimer({ id: 'edited', clientId: 'c1', projectId: null, at: T0 }));
    const s2 = val(await repo.stopTimer('edited', 1, T0 + H));
    const ed = val(await repo.updateEntry('edited', s2.rev, { description: 'renamed' }));
    expect(err(await repo.reopenTimer('edited', s2.rev, true)).code).toBe('stale');
    expect(err(await repo.reopenTimer('edited', ed.rev, true)).code).toBe('invalid');

    val(await repo.startTimer({ id: 'w', clientId: 'c1', projectId: null, at: T0 }));
    const s3 = val(await repo.stopTimer('w', 1, T0 + H));
    expect(err(await repo.reopenTimer('w', s3.rev, false)).code).toBe('invalid'); // it was running
    val(await repo.reopenTimer('w', s3.rev, true));
  });

  test('undo_after_clock_rollback_keeps_stopped_time', async () => {
    const { repo } = await fresh();
    await seed(repo);
    now = T0 + H;
    val(await repo.startTimer({ id: 't', clientId: 'c1', projectId: null, at: T0 }));
    const s = val(await repo.stopTimer('t', 1, T0 + H));
    const r = val(await repo.reopenTimer('t', s.rev, true));
    now = T0 + 10 * MIN; // the clock steps back 50 minutes
    const s2 = val(await repo.stopTimer('t', r.rev, now));
    expect(closedMs(s2.segments)).toBe(H);
  });

  test('issued_numbers_stay_reserved_across_restore', async () => {
    const { repo } = await fresh();
    await seed(repo);
    val(await repo.saveSettings({ invoicePrefix: 'INV-1', invoicePadding: 0 }));
    const e = await manual(repo, {});
    const old = backupToJson((await repo.exportBackup()).file); // before anything was issued
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('d', d.rev)).number).toBe('INV-11');
    // The file's own registry counts too (it can hold numbers its invoices no longer show).
    const oldFile = JSON.parse(old) as { data: { issuedNumbers: string[] } };
    oldFile.data.issuedNumbers = ['X-7'];
    const p = await previewOf(repo, JSON.stringify(oldFile));
    val(await repo.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    expect((await repo.exportBackup()).file.data.issuedNumbers!.sort()).toEqual(['INV-11', 'X-7']);
    val(await repo.saveSettings({ invoicePrefix: 'INV-' }));
    val(await repo.setNextSequence(11));
    const d2 = val(await repo.createDraft({ id: 'd2', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const r = err(await repo.issueInvoice('d2', d2.rev));
    expect(r.code === 'invalid' && r.issues).toEqual([{ code: 'numberTaken', vars: { number: 'INV-11' } }]);
    expect((await repo.getInvoice('d2'))!.status).toBe('draft');
  });

  test('issued_numbers_registry_is_seeded_on_open', async () => {
    const { repo, name } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    val(await repo.issueInvoice('d', d.rev));
    repo.close();
    open.splice(open.indexOf(repo), 1);
    const raw = await openDB(name);
    await raw.delete('meta', 'issuedNumbers'); // a database from before the registry existed
    raw.close();
    const again = await connect(name);
    expect((await again.exportBackup()).file.data.issuedNumbers).toEqual(['INV-0001']);
  });

  test('money_overflow_refused_before_write', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, {});
    const d = val(await repo.createDraft({ id: 'd', clientId: 'c1', entryIds: [e.id], grouping: 'task' }));
    const big = err(await repo.updateDraft('d', d.rev, { charges: [{ description: 'x', amount: Number.MAX_SAFE_INTEGER }] }));
    expect(big.code).toBe('invalid');
    const atCap = err(
      await repo.updateDraft('d', d.rev, { charges: [{ description: 'x', amount: MAX_MINOR }], tax: { label: 'VAT', bps: 2000 } }),
    );
    expect(atCap.code).toBe('invalid'); // the line fits, the total with tax does not
    const key = d.lines[0]!.key;
    expect(err(await repo.updateDraft('d', d.rev, { lineEdits: [{ key, hundredths: 100_000_000_000 }] })).code).toBe('invalid');
    expect(await repo.getInvoice('d')).toEqual(d);
  });

  test('currency_rescale_past_cap_refused_naming_record', async () => {
    const { repo } = await fresh();
    val(await repo.saveClient({ id: 'c', name: 'Acme', rate: MAX_MINOR }, null));
    val(await repo.saveProject({ id: 'p', clientId: 'c', name: 'Web', rate: MAX_MINOR }, null));
    const r = err(await repo.saveSettings({ currency: 'KWD' }));
    expect(r.code === 'invalid' && r.issues).toEqual([
      { code: 'clientRateTooLarge', vars: { currency: 'KWD', name: 'Acme' } },
      { code: 'projectRateTooLarge', vars: { currency: 'KWD', name: 'Web' } },
    ]);
    expect((await repo.getSettings()).currency).toBe('GBP');
    expect((await repo.listClients())[0]!.rate).toBe(MAX_MINOR);
  });

  test('sequence_cap_refuses_numbers_past_999999999', async () => {
    const { repo } = await fresh();
    await seed(repo);
    expect(err(await repo.setNextSequence(MAX_SEQUENCE + 1)).code).toBe('invalid');
    val(await repo.setNextSequence(MAX_SEQUENCE));
    const e1 = await manual(repo, {});
    const d1 = val(await repo.createDraft({ id: 'd1', clientId: 'c1', entryIds: [e1.id], grouping: 'task' }));
    expect(val(await repo.issueInvoice('d1', d1.rev)).number).toBe('INV-999999999');
    const e2 = await manual(repo, {});
    const d2 = val(await repo.createDraft({ id: 'd2', clientId: 'c1', entryIds: [e2.id], grouping: 'task' }));
    expect(err(await repo.issueInvoice('d2', d2.rev)).code).toBe('invalid');
    const json = backupToJson((await repo.exportBackup()).file);
    expect((await repo.previewRestore(json)).ok).toBe(true); // the exhausted counter still restores
  });

  test('sparse_segments_rejected', async () => {
    const { repo } = await fresh();
    await seed(repo);
    const e = await manual(repo, { start: T0 });
    const holey = [{ start: T0, end: T0 + MIN }];
    holey[2] = { start: T0 + 2 * MIN, end: T0 + 3 * MIN };
    expect(err(await repo.updateEntry(e.id, e.rev, { segments: holey })).code).toBe('invalid');
    expect(await repo.getEntry(e.id)).toEqual(e);
  });

  test('markBackedUp_only_moves_forward_within_its_generation', async () => {
    const { repo } = await fresh();
    val(await repo.saveClient({ id: 'c', name: 'A' }, null));
    const first = await repo.exportBackup();
    val(await repo.saveClient({ id: 'd', name: 'B' }, null));
    const second = await repo.exportBackup();
    now += MIN;
    val(await repo.markBackedUp(second.changeCount, second.generation));
    const after = await repo.backupStatus();
    expect(after.changesSince).toBe(0);
    val(await repo.markBackedUp(first.changeCount, first.generation, now + H)); // a late acknowledgement
    expect(await repo.backupStatus()).toEqual(after);
    const p = await previewOf(repo, backupToJson(first.file));
    val(await repo.restoreBackup(p.data, p.exportedAt, p.preview.generation, p.preview.changeCount));
    const restored = await repo.backupStatus();
    expect(err(await repo.markBackedUp(second.changeCount + 5, second.generation)).code).toBe('invalid');
    expect(err(await repo.markBackedUp(restored.changeCount, 'another-generation')).code).toBe('invalid');
    expect(await repo.backupStatus()).toEqual(restored);
  });
});
