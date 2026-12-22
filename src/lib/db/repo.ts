// The repository: every mutation and query, and the only writer (D1–D4, D9–D11, D17).
//
// Every mutation is one readwrite transaction with durability 'strict' whose scope includes `meta`. It
// checks the connection's boot generation, re-reads what it changes, checks the intent (rev or state),
// writes fresh records (never an object it was handed), bumps rev/updatedAt and meta.changeCount, and
// resolves only after the commit; then it notifies local subscribers and other tabs.

import type { IDBPTransaction } from 'idb';
import { addDays, isLocalDate, localDayStart, toLocalDate } from '../domain/dates';
import {
  buildChargeLines,
  buildInvoiceRecord as invoiceRecord,
  buildSnapshot,
  buildTimeLines,
  applyLineEdits,
  carryEdits,
  clientParty,
  copyDiscount,
  copyLine,
  copyTax,
  englishInvoice,
  formatInvoiceNumber,
  MAX_SEQUENCE,
  sameIdSet,
  ineligibleReason,
  invoicePeriod,
  nextInvoiceSequence,
  timeLineEntryIds,
} from '../domain/invoice';
import { amountFor, checkedTotals, currencyDigits, isCurrencyCode, rescaleMinor } from '../domain/money';
import { isValidRate, rateForDraft, reresolveRate, resolveRate } from '../domain/rates';
import {
  buildEntryRecord as entryRecord,
  lastEnd,
  pauseShape,
  reopenShape,
  resumeShape,
  stopShape,
  timerState,
  validateSegments,
  type Transition,
} from '../domain/time';
import type {
  BackupData,
  BackupExport,
  BackupPreview,
  BackupStatus,
  ChargeLine,
  Client,
  ClientInput,
  CreateDraftInput,
  Discount,
  DraftPatch,
  EntryPatch,
  EntryQuery,
  Err,
  Grouping,
  Id,
  IneligibleReason,
  Invoice,
  InvoiceLanguage,
  Issue,
  Line,
  ManualEntryInput,
  Minor,
  Ms,
  Pairing,
  Project,
  ProjectInput,
  R,
  Result,
  Rev,
  Segment,
  Settings,
  SettingsPatch,
  StartTimerInput,
  Tax,
  TimeEntry,
  VoidMode,
  DateRange,
} from '../domain/types';
import { ALL_STORES, newGeneration, openDatabase, type DB, type MetaKey, type StoreName, type TocktivityDB } from './schema';

// ---------------------------------------------------------------------------
// Options and events

export interface ChannelLike {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (ev: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (ev: MessageEvent) => void): void;
  close?(): void;
}

export interface RepoOptions {
  /** Database name (tests use a fresh one each). Default 'tocktivity'. */
  name?: string;
  /** Source of "now". Default Date.now. */
  clock?: () => Ms;
  /** Cross-tab channel. Default a BroadcastChannel named after the database; null for none. */
  channel?: ChannelLike | null;
  /** For default settings on first open. Default navigator.language. */
  language?: string;
  /**
   * The language new invoice lines and issued invoices are written in, asked for at each write. It may throw when
   * its words are not there: the write then fails and nothing is stored. Default English, in the settings' locale.
   */
  invoiceLanguage?: () => InvoiceLanguage;
  /** Written into backups. */
  appVersion?: string;
  /** Another tab opened a newer schema: this connection is closed; reload the page. */
  onVersionChange?: () => void;
  /** Ids for charge lines. Default crypto.randomUUID. */
  newId?: () => string;
  /** Test hook: runs after every put/delete inside a transaction; throwing aborts the transaction. */
  afterWrite?: (store: StoreName, key: string) => void;
}

export interface ChangeEvent {
  stores: StoreName[];
  origin: 'local' | 'remote';
  /** A restore replaced every store; tabs other than the restoring one must reload. */
  restored: boolean;
}

interface ChannelMessage {
  type: 'changed';
  stores: StoreName[];
  restored: boolean;
}

// ---------------------------------------------------------------------------
// Small helpers

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: Err): { ok: false; error: Err } => ({ ok: false, error });
const invalid = (...issues: Issue[]) => fail({ code: 'invalid', issues });
/** A request no screen makes: only a fault in the app leads here. The detail is for whoever reads the report. */
const faulty = (detail: string): Issue => ({ code: 'internal', vars: { detail } });
const fault = (detail: string) => invalid(faulty(detail));
const notFound = () => fail({ code: 'not-found' });
const stale = (current: unknown) => fail({ code: 'stale', current });
const locked = (invoiceId: Id) => fail({ code: 'locked', invoiceId });

const STORAGE_ERROR_NAMES = new Set([
  'AbortError',
  'QuotaExceededError',
  'ConstraintError',
  'TransactionInactiveError',
  'InvalidStateError',
  'UnknownError',
  'DataError',
  'DataCloneError',
  'ReadOnlyError',
  'VersionError',
  'NotFoundError',
]);

function isStorageError(e: unknown): boolean {
  if (typeof DOMException !== 'undefined' && e instanceof DOMException) return true;
  return e instanceof Error && STORAGE_ERROR_NAMES.has(e.name);
}

const isId = (v: unknown): v is Id => typeof v === 'string' && v.length > 0 && v.length <= 200;
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const GROUPINGS: readonly Grouping[] = ['task', 'project', 'entry'];

function text(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function copySegments(segs: readonly Segment[]): Segment[] {
  return segs.map((s) => ({ start: Number(s.start), end: s.end === null ? null : Number(s.end) }));
}

function withoutClaim(e: TimeEntry): Omit<TimeEntry, 'startedAt' | 'open'> {
  const { invoiceId: _drop, ...rest } = e;
  return rest;
}

function validDiscount(d: unknown): d is Discount {
  if (!d || typeof d !== 'object') return false;
  const x = d as Record<string, unknown>;
  if (x.kind === 'percent') return isInt(x.bps) && x.bps >= 0 && x.bps <= 10000;
  if (x.kind === 'fixed') return isInt(x.amount) && x.amount >= 0;
  return false;
}

function validTax(t: unknown): t is Tax {
  if (!t || typeof t !== 'object') return false;
  const x = t as Record<string, unknown>;
  return typeof x.label === 'string' && isInt(x.bps) && x.bps >= 0 && x.bps <= 100000;
}

function byStartDesc(a: TimeEntry, b: TimeEntry): number {
  return b.startedAt - a.startedAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
}

function byName<T extends { name: string; id: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// ---------------------------------------------------------------------------
// The repository

type WTx = IDBPTransaction<TocktivityDB, StoreName[], 'readwrite'>;

interface W {
  tx: WTx;
  now: Ms;
  changed: Set<StoreName>;
  put<S extends Exclude<StoreName, 'meta'>>(store: S, value: TocktivityDB[S]['value']): Promise<void>;
  del(store: Exclude<StoreName, 'meta'>, key: string): Promise<void>;
  meta<T>(key: MetaKey): Promise<T>;
  setMeta(key: MetaKey, value: unknown): Promise<void>;
  settings(): Promise<Settings>;
  afterCommit(fn: () => void): void;
  /** meta.changeCount as read at the start of this transaction. */
  changeCount: number;
  /** Set by restore: every store was replaced. */
  restored: boolean;
}

export type Repo = Awaited<ReturnType<typeof openRepo>>;

/** How long after a Stop the repository still accepts its undo (the UI offers it for far less). */
export const UNDO_WINDOW_MS = 2 * 60_000;

export async function openRepo(opts: RepoOptions = {}) {
  const name = opts.name ?? 'tocktivity';
  const clock = opts.clock ?? Date.now;
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const appVersion = opts.appVersion ?? '0.0.0';
  const db: DB = await openDatabase({ name, language: opts.language, onVersionChange: opts.onVersionChange });

  // Databases from before the issued-number registry get one seeded from their invoices.
  {
    const tx = db.transaction(['invoices', 'meta'], 'readwrite');
    tx.done.catch(() => {});
    if (!Array.isArray(await tx.objectStore('meta').get('issuedNumbers'))) {
      const numbers = (await tx.objectStore('invoices').getAll()).flatMap((i) => (i.number !== undefined ? [i.number] : []));
      await tx.objectStore('meta').put(numbers, 'issuedNumbers');
    }
    await tx.done;
  }
  let generation = (await db.get('meta', 'generation')) as string;
  const listeners = new Set<(ev: ChangeEvent) => void>();

  const channel: ChannelLike | null =
    opts.channel !== undefined
      ? opts.channel
      : typeof BroadcastChannel !== 'undefined'
        ? (new BroadcastChannel(`tocktivity:${name}`) as unknown as ChannelLike)
        : null;

  function emit(ev: ChangeEvent): void {
    for (const l of [...listeners]) {
      try {
        l(ev);
      } catch (e) {
        console.error(e);
      }
    }
  }

  const onMessage = (ev: MessageEvent) => {
    const m = ev.data as Partial<ChannelMessage> | null;
    if (!m || m.type !== 'changed' || !Array.isArray(m.stores)) return;
    emit({ stores: m.stores.filter((s): s is StoreName => ALL_STORES.includes(s)), origin: 'remote', restored: !!m.restored });
  };
  channel?.addEventListener('message', onMessage);

  function announce(stores: StoreName[], restored = false): void {
    emit({ stores, origin: 'local', restored });
    try {
      channel?.postMessage({ type: 'changed', stores, restored } satisfies ChannelMessage);
    } catch (e) {
      console.error(e);
    }
  }

  function abort(tx: { abort(): void }): void {
    try {
      tx.abort();
    } catch {
      /* already finished */
    }
  }

  /**
   * Runs one mutation. `count: false` is for bookkeeping writes (backup marks, persistence state) that
   * must not count as data changes.
   */
  async function write<T>(
    stores: readonly StoreName[],
    body: (w: W) => Promise<Result<T>>,
    options: { count?: boolean } = {},
  ): R<T> {
    // The generation this command was based on is the one current when it was submitted, not when its
    // transaction starts: a command queued behind a restore on this same connection must not pass.
    const expectedGeneration = generation;
    let tx: WTx;
    try {
      const scope = [...new Set<StoreName>([...stores, 'meta'])];
      tx = db.transaction(scope, 'readwrite', { durability: 'strict' });
    } catch (e) {
      if (isStorageError(e)) return fail({ code: 'storage', cause: e });
      throw e;
    }
    tx.done.catch(() => {});
    const commitHooks: (() => void)[] = [];
    const w: W = {
      tx,
      now: clock(),
      changed: new Set(),
      async put(store, value) {
        await tx.objectStore(store).put(value as never);
        w.changed.add(store);
        opts.afterWrite?.(store, (value as { id: string }).id);
      },
      async del(store, key) {
        await tx.objectStore(store).delete(key);
        w.changed.add(store);
        opts.afterWrite?.(store, key);
      },
      async meta<T>(key: MetaKey) {
        return (await tx.objectStore('meta').get(key)) as T;
      },
      async setMeta(key, value) {
        await tx.objectStore('meta').put(value, key);
        w.changed.add('meta');
        opts.afterWrite?.('meta', key);
      },
      async settings() {
        return (await tx.objectStore('meta').get('settings')) as Settings;
      },
      afterCommit(fn) {
        commitHooks.push(fn);
      },
      changeCount: 0,
      restored: false,
    };
    let result: Result<T>;
    try {
      const meta = tx.objectStore('meta');
      const [gen, changeCount] = await Promise.all([meta.get('generation'), meta.get('changeCount')]);
      if (gen !== expectedGeneration || generation !== expectedGeneration) {
        abort(tx);
        return fail({ code: 'generation' });
      }
      w.changeCount = (changeCount as number | undefined) ?? 0;
      result = await body(w);
      if (!result.ok) {
        abort(tx);
        return result;
      }
      if (w.changed.size > 0 && options.count !== false) {
        await meta.put(w.changeCount + 1, 'changeCount');
        w.changed.add('meta');
      }
      await tx.done;
    } catch (e) {
      abort(tx);
      if (isStorageError(e)) return fail({ code: 'storage', cause: e });
      // Integer arithmetic that would leave the safe range is an input problem, never a thrown error.
      if (e instanceof RangeError) return invalid({ code: 'tooLarge' });
      throw e;
    }
    for (const fn of commitHooks) fn();
    if (w.changed.size > 0) announce([...w.changed], w.restored);
    return result;
  }

  // Shared reads inside a write ----------------------------------------------------------------

  async function getClientProject(w: W, clientId: Id, projectId: Id | null): Promise<Result<{ client: Client; project: Project | null }>> {
    const client = isId(clientId) ? await w.tx.objectStore('clients').get(clientId) : undefined;
    if (!client) return invalid({ code: 'clientGone' });
    if (projectId === null) return ok({ client, project: null });
    const project = isId(projectId) ? await w.tx.objectStore('projects').get(projectId) : undefined;
    if (!project) return invalid({ code: 'projectGone' });
    if (project.clientId !== client.id) return invalid({ code: 'projectElsewhere' });
    return ok({ client, project });
  }

  function normalizeAt(at: unknown, now: Ms): number | null {
    return isInt(at) ? Math.min(at, now) : null;
  }

  // Timer commands ----------------------------------------------------------------------------

  function startTimer(input: StartTimerInput): R<TimeEntry> {
    return write(['entries', 'clients', 'projects'], async (w) => {
      if (!isId(input?.id)) return fault('an entry needs an id');
      const existing = await w.tx.objectStore('entries').get(input.id);
      if (existing) return ok(existing);
      const at = normalizeAt(input.at, w.now);
      if (at === null) return fault('invalid start time');
      const cp = await getClientProject(w, input.clientId, input.projectId ?? null);
      if (!cp.ok) return cp;
      const { rate, rateSource } = resolveRate(cp.value.project, cp.value.client);
      const rec = entryRecord({
        id: input.id,
        rev: 1,
        createdAt: w.now,
        updatedAt: w.now,
        clientId: cp.value.client.id,
        projectId: cp.value.project?.id ?? null,
        description: text(input.description).trim(),
        segments: [{ start: at, end: null }],
        stoppedAt: null,
        billable: true,
        rate,
        rateSource,
      });
      await w.put('entries', rec);
      return ok(rec);
    });
  }

  /**
   * A timer command against the rev the caller saw. A different rev is `stale` (another tab or an
   * earlier command changed the entry); at the same rev, a command whose target state is already
   * reached is a no-op success.
   */
  function timerCommand(
    id: Id,
    rev: Rev,
    transition: (e: TimeEntry, now: Ms) => Transition | Result<never>,
    markStop = false,
  ): R<TimeEntry> {
    return write(['entries'], async (w) => {
      const e = isId(id) ? await w.tx.objectStore('entries').get(id) : undefined;
      if (!e) return notFound();
      if (e.invoiceId !== undefined) return locked(e.invoiceId);
      if (!isInt(rev)) return fault('a timer command needs the revision it was based on');
      if (e.rev !== rev) return stale(e);
      const t = transition(e, w.now);
      if ('ok' in t) return t;
      if (t.kind === 'same') return ok(e);
      if (t.kind === 'invalid') return invalid(t.issue);
      const nextRev = e.rev + 1;
      const rec = entryRecord({
        ...e,
        ...t.value,
        rev: nextRev,
        updatedAt: w.now,
        stopUndo: markStop ? { rev: nextRev, at: w.now, wasRunning: timerState(e) === 'running' } : undefined,
      });
      await w.put('entries', rec);
      return ok(rec);
    });
  }

  function atOrInvalid(at: unknown, now: Ms, fn: (at: number) => Transition): Transition | Result<never> {
    const a = normalizeAt(at, now);
    return a === null ? fault('invalid time') : fn(a);
  }

  const pauseTimer = (id: Id, rev: Rev, at: Ms) =>
    timerCommand(id, rev, (e, now) => atOrInvalid(at, now, (a) => pauseShape(e, a)));
  const resumeTimer = (id: Id, rev: Rev, at: Ms) =>
    timerCommand(id, rev, (e, now) => atOrInvalid(at, now, (a) => resumeShape(e, a)));
  const stopTimer = (id: Id, rev: Rev, at: Ms) =>
    timerCommand(id, rev, (e, now) => atOrInvalid(at, now, (a) => stopShape(e, a)), true);

  /**
   * Undo of a Stop, and nothing else: the entry must have been stopped by stopTimer, the stop must be its
   * latest change (`rev` is the rev the stop produced) and at most UNDO_WINDOW_MS old by the repository
   * clock. `wasRunning` must agree with what the stop recorded. Manual entries never qualify.
   */
  function reopenTimer(id: Id, rev: Rev, wasRunning: boolean): R<TimeEntry> {
    return timerCommand(id, rev, (e, now) => {
      const u = e.stopUndo;
      if (e.stoppedAt === null || !u || u.rev !== e.rev) return invalid({ code: 'undoOnlyStop' });
      if (now - u.at > UNDO_WINDOW_MS) return invalid({ code: 'undoTooOld' });
      if (wasRunning !== u.wasRunning) return fault('the stop being undone does not match this timer');
      return reopenShape(e, u.wasRunning);
    });
  }

  function discardTimer(id: Id, rev: Rev): R<void> {
    return write(['entries'], async (w) => {
      const e = isId(id) ? await w.tx.objectStore('entries').get(id) : undefined;
      if (!e) return notFound();
      if (e.invoiceId !== undefined) return locked(e.invoiceId);
      if (e.rev !== rev) return stale(e);
      if (e.stoppedAt !== null) return invalid({ code: 'discardStopped' });
      await w.del('entries', id);
      return ok(undefined);
    });
  }

  // Entries -----------------------------------------------------------------------------------

  function createManualEntry(input: ManualEntryInput): R<TimeEntry> {
    return write(['entries', 'clients', 'projects'], async (w) => {
      if (!isId(input?.id)) return fault('an entry needs an id');
      const existing = await w.tx.objectStore('entries').get(input.id);
      if (existing) return ok(existing);
      const cp = await getClientProject(w, input.clientId, input.projectId ?? null);
      if (!cp.ok) return cp;
      const segments: Segment[] = [{ start: input.start, end: input.end }];
      const issues = validateSegments(segments, { active: false, now: w.now });
      if (issues.length) return invalid(...issues);
      let rate: Minor | null;
      let rateSource: TimeEntry['rateSource'];
      if (input.rate === undefined) ({ rate, rateSource } = resolveRate(cp.value.project, cp.value.client));
      else if (input.rate === null || isValidRate(input.rate)) {
        rate = input.rate;
        rateSource = 'manual';
      } else return invalid({ code: 'rate' });
      if (input.billable !== undefined && typeof input.billable !== 'boolean') return fault('invalid billable flag');
      const rec = entryRecord({
        id: input.id,
        rev: 1,
        createdAt: w.now,
        updatedAt: w.now,
        clientId: cp.value.client.id,
        projectId: cp.value.project?.id ?? null,
        description: text(input.description).trim(),
        segments,
        stoppedAt: input.end,
        billable: input.billable ?? true,
        rate,
        rateSource,
      });
      await w.put('entries', rec);
      return ok(rec);
    });
  }

  function updateEntry(id: Id, rev: Rev, patch: EntryPatch): R<TimeEntry> {
    return write(['entries', 'clients', 'projects'], async (w) => {
      const e = isId(id) ? await w.tx.objectStore('entries').get(id) : undefined;
      if (!e) return notFound();
      if (e.invoiceId !== undefined) return locked(e.invoiceId);
      if (e.rev !== rev) return stale(e);
      const p = patch ?? {};
      const issues: Issue[] = [];
      let description = e.description;
      if (p.description !== undefined) {
        if (typeof p.description !== 'string') issues.push(faulty('invalid description'));
        else description = p.description.trim();
      }
      let billable = e.billable;
      if (p.billable !== undefined) {
        if (typeof p.billable !== 'boolean') issues.push(faulty('invalid billable flag'));
        else billable = p.billable;
      }
      // Client and project
      const clientId = p.clientId !== undefined ? p.clientId : e.clientId;
      const projectId =
        p.projectId !== undefined ? p.projectId : clientId !== e.clientId ? null : e.projectId;
      let rate = e.rate;
      let rateSource = e.rateSource;
      if (clientId !== e.clientId || projectId !== e.projectId) {
        const cp = await getClientProject(w, clientId, projectId);
        if (!cp.ok) return cp;
        ({ rate, rateSource } = reresolveRate({ rate, rateSource }, cp.value.project, cp.value.client));
      }
      if (p.rate !== undefined) {
        if (p.rate !== null && !isValidRate(p.rate)) issues.push({ code: 'rate' });
        else {
          rate = p.rate;
          rateSource = 'manual';
        }
      }
      // Segments
      let segments = e.segments;
      let stoppedAt = e.stoppedAt;
      if (p.segments !== undefined) {
        if (!Array.isArray(p.segments)) issues.push(faulty('invalid time spans'));
        else {
          // Array.from turns holes into undefined, which validation then reports.
          const segs = Array.from(p.segments, (s) => (s && typeof s === 'object' ? ({ start: s.start, end: s.end ?? null } as Segment) : (s as unknown as Segment)));
          const active = e.stoppedAt === null;
          const segIssues = validateSegments(segs, { active, now: w.now });
          issues.push(...segIssues);
          if (!segIssues.length) {
            if (active) {
              const wasRunning = timerState(e) === 'running';
              const isRunning = segs[segs.length - 1]!.end === null;
              if (wasRunning !== isRunning)
                issues.push({ code: wasRunning ? 'spanKeepOpen' : 'spanNoOpen' });
            } else {
              stoppedAt = lastEnd(segs);
            }
            segments = copySegments(segs);
          }
        }
      }
      if (issues.length) return invalid(...issues);
      const rec = entryRecord({
        ...e,
        rev: e.rev + 1,
        updatedAt: w.now,
        clientId,
        projectId,
        description,
        billable,
        rate,
        rateSource,
        segments,
        stoppedAt,
      });
      await w.put('entries', rec);
      return ok(rec);
    });
  }

  function deleteEntry(id: Id, rev: Rev): R<void> {
    return write(['entries'], async (w) => {
      const e = isId(id) ? await w.tx.objectStore('entries').get(id) : undefined;
      if (!e) return notFound();
      if (e.invoiceId !== undefined) return locked(e.invoiceId);
      if (e.rev !== rev) return stale(e);
      await w.del('entries', id);
      return ok(undefined);
    });
  }

  // Clients and projects ---------------------------------------------------------------------

  function saveClient(input: ClientInput, rev: Rev | null): R<Client> {
    return write(['clients'], async (w) => {
      if (!isId(input?.id)) return fault('a client needs an id');
      const existing = await w.tx.objectStore('clients').get(input.id);
      const issues: Issue[] = [];
      const name = text(input.name).trim();
      if (!name) issues.push({ code: 'clientName' });
      if (input.rate !== undefined && input.rate !== null && !isValidRate(input.rate))
        issues.push({ code: 'rate' });
      if (input.color !== undefined && !(isInt(input.color) && input.color >= 0)) issues.push(faulty('invalid colour'));
      if (issues.length) return invalid(...issues);
      if (rev === null) {
        if (existing) return ok(existing); // repeated create
        const rec: Client = {
          id: input.id,
          rev: 1,
          createdAt: w.now,
          updatedAt: w.now,
          name,
          contactName: text(input.contactName).trim(),
          email: text(input.email).trim(),
          address: text(input.address).trim(),
          notes: text(input.notes).trim(),
          rate: input.rate ?? null,
          color: input.color ?? 0,
          archived: false,
        };
        await w.put('clients', rec);
        return ok(rec);
      }
      if (!existing) return notFound();
      if (existing.rev !== rev) return stale(existing);
      const rec: Client = {
        id: existing.id,
        rev: existing.rev + 1,
        createdAt: existing.createdAt,
        updatedAt: w.now,
        name,
        contactName: input.contactName !== undefined ? text(input.contactName).trim() : existing.contactName,
        email: input.email !== undefined ? text(input.email).trim() : existing.email,
        address: input.address !== undefined ? text(input.address).trim() : existing.address,
        notes: input.notes !== undefined ? text(input.notes).trim() : existing.notes,
        rate: input.rate !== undefined ? input.rate : existing.rate,
        color: input.color ?? existing.color,
        archived: existing.archived,
      };
      await w.put('clients', rec);
      return ok(rec);
    });
  }

  function saveProject(input: ProjectInput, rev: Rev | null): R<Project> {
    return write(['projects', 'clients'], async (w) => {
      if (!isId(input?.id)) return fault('a project needs an id');
      const existing = await w.tx.objectStore('projects').get(input.id);
      const issues: Issue[] = [];
      const name = text(input.name).trim();
      if (!name) issues.push({ code: 'projectName' });
      if (input.rate !== undefined && input.rate !== null && !isValidRate(input.rate))
        issues.push({ code: 'rate' });
      if (issues.length) return invalid(...issues);
      if (rev === null) {
        if (existing) return ok(existing);
        const client = isId(input.clientId) ? await w.tx.objectStore('clients').get(input.clientId) : undefined;
        if (!client) return invalid({ code: 'clientGone' });
        const rec: Project = {
          id: input.id,
          rev: 1,
          createdAt: w.now,
          updatedAt: w.now,
          clientId: client.id,
          name,
          rate: input.rate ?? null,
          archived: false,
        };
        await w.put('projects', rec);
        return ok(rec);
      }
      if (!existing) return notFound();
      if (existing.rev !== rev) return stale(existing);
      if (input.clientId !== undefined && input.clientId !== existing.clientId)
        return fault('a project stays with its client');
      const rec: Project = {
        id: existing.id,
        rev: existing.rev + 1,
        createdAt: existing.createdAt,
        updatedAt: w.now,
        clientId: existing.clientId,
        name,
        rate: input.rate !== undefined ? input.rate : existing.rate,
        archived: existing.archived,
      };
      await w.put('projects', rec);
      return ok(rec);
    });
  }

  function setArchived(kind: 'client', id: Id, rev: Rev, archived: boolean): R<Client>;
  function setArchived(kind: 'project', id: Id, rev: Rev, archived: boolean): R<Project>;
  function setArchived(kind: 'client' | 'project', id: Id, rev: Rev, archived: boolean): R<Client | Project> {
    const store = kind === 'client' ? 'clients' : 'projects';
    return write([store], async (w) => {
      const rec = isId(id) ? await w.tx.objectStore(store).get(id) : undefined;
      if (!rec) return notFound();
      if (rec.rev !== rev) return stale(rec);
      if (typeof archived !== 'boolean') return fault('invalid archived flag');
      const next = { ...rec, archived, rev: rec.rev + 1, updatedAt: w.now };
      await w.put(store, next as never);
      return ok(next);
    });
  }

  function deleteClient(id: Id, rev: Rev): R<void> {
    return write(['clients', 'projects', 'entries', 'invoices'], async (w) => {
      const c = isId(id) ? await w.tx.objectStore('clients').get(id) : undefined;
      if (!c) return notFound();
      if (c.rev !== rev) return stale(c);
      const entryCount = await w.tx
        .objectStore('entries')
        .index('clientId_startedAt')
        .count(IDBKeyRange.bound([id, -Infinity], [id, Infinity]));
      const invoiceCount = await w.tx.objectStore('invoices').index('clientId').count(id);
      if (entryCount > 0 || invoiceCount > 0)
        return invalid({ code: 'clientInUse' });
      const projectIds = await w.tx.objectStore('projects').index('clientId').getAllKeys(id);
      for (const pid of projectIds) await w.del('projects', pid);
      await w.del('clients', id);
      return ok(undefined);
    });
  }

  function deleteProject(id: Id, rev: Rev): R<void> {
    return write(['projects', 'entries'], async (w) => {
      const p = isId(id) ? await w.tx.objectStore('projects').get(id) : undefined;
      if (!p) return notFound();
      if (p.rev !== rev) return stale(p);
      const entries = await w.tx
        .objectStore('entries')
        .index('clientId_startedAt')
        .getAll(IDBKeyRange.bound([p.clientId, -Infinity], [p.clientId, Infinity]));
      if (entries.some((e) => e.projectId === id)) return invalid({ code: 'projectInUse' });
      await w.del('projects', id);
      return ok(undefined);
    });
  }

  // Settings ---------------------------------------------------------------------------------

  function saveSettings(patch: SettingsPatch): R<Settings> {
    return write(['clients', 'projects', 'entries', 'invoices'], async (w) => {
      const cur = await w.settings();
      const p = (patch ?? {}) as SettingsPatch & Record<string, unknown>;
      const issues: Issue[] = [];
      const next: Settings = {
        ...cur,
        business: { ...cur.business },
        defaultTax: copyTax(cur.defaultTax),
      };
      if (p.business !== undefined) {
        if (!p.business || typeof p.business !== 'object') issues.push(faulty('invalid business details'));
        else
          for (const k of ['name', 'contactName', 'email', 'address', 'paymentInstructions', 'taxId'] as const) {
            const v = p.business[k];
            if (v === undefined) continue;
            if (typeof v !== 'string') issues.push(faulty(`invalid business ${k}`));
            else next.business[k] = v.trim();
          }
      }
      if (p.locale !== undefined) {
        try {
          const canon = typeof p.locale === 'string' ? Intl.getCanonicalLocales(p.locale)[0] : undefined;
          if (!canon) throw new Error();
          next.locale = canon;
        } catch {
          issues.push(faulty('unknown locale'));
        }
      }
      if (p.paper !== undefined) {
        if (p.paper !== 'A4' && p.paper !== 'Letter') issues.push(faulty('paper must be A4 or Letter'));
        else next.paper = p.paper;
      }
      if (p.invoicePrefix !== undefined) {
        if (typeof p.invoicePrefix !== 'string' || p.invoicePrefix.length > 20) issues.push({ code: 'prefix' });
        else next.invoicePrefix = p.invoicePrefix.trim();
      }
      if (p.invoicePadding !== undefined) {
        if (!isInt(p.invoicePadding) || p.invoicePadding < 0 || p.invoicePadding > 12) issues.push(faulty('invalid number padding'));
        else next.invoicePadding = p.invoicePadding;
      }
      if (p.dueDays !== undefined) {
        if (!isInt(p.dueDays) || p.dueDays < 0 || p.dueDays > 3650) issues.push({ code: 'terms' });
        else next.dueDays = p.dueDays;
      }
      if (p.defaultTax !== undefined) {
        if (p.defaultTax !== null && !validTax(p.defaultTax)) issues.push({ code: 'tax' });
        else next.defaultTax = copyTax(p.defaultTax);
      }
      if (p.defaultNotes !== undefined) {
        if (typeof p.defaultNotes !== 'string') issues.push(faulty('invalid default notes'));
        else next.defaultNotes = p.defaultNotes.trim();
      }
      if (p.weekStart !== undefined) {
        if (p.weekStart !== 0 && p.weekStart !== 1 && p.weekStart !== 6) issues.push(faulty('invalid week start'));
        else next.weekStart = p.weekStart;
      }
      if (p.theme !== undefined) {
        if (p.theme !== 'system' && p.theme !== 'light' && p.theme !== 'dark') issues.push(faulty('invalid theme'));
        else next.theme = p.theme;
      }
      if (p.showSeconds !== undefined) {
        if (typeof p.showSeconds !== 'boolean') issues.push(faulty('invalid seconds setting'));
        else next.showSeconds = p.showSeconds;
      }
      if (p.shortcuts !== undefined) {
        if (typeof p.shortcuts !== 'boolean') issues.push(faulty('invalid shortcuts setting'));
        else next.shortcuts = p.shortcuts;
      }
      let rescale: { from: number; to: number } | null = null;
      if (p.currency !== undefined && p.currency !== cur.currency) {
        if (!isCurrencyCode(p.currency)) issues.push({ code: 'currency' });
        else {
          const invoices = await w.tx.objectStore('invoices').count();
          if (invoices > 0) issues.push({ code: 'currencyLocked' });
          else {
            next.currency = p.currency;
            const from = currencyDigits(cur.currency);
            const to = currencyDigits(p.currency);
            if (from !== to) rescale = { from, to };
          }
        }
      }
      if (issues.length) return invalid(...issues);
      if (rescale) {
        const { from, to } = rescale;
        // Every rescaled rate must still be a valid stored rate; check all of them before writing any.
        const rs = (v: Minor): Minor | null => {
          try {
            const r = rescaleMinor(v, from, to);
            return isValidRate(r) ? r : null;
          } catch {
            return null;
          }
        };
        const clients = (await w.tx.objectStore('clients').getAll()).filter((c) => c.rate !== null);
        const projects = (await w.tx.objectStore('projects').getAll()).filter((p) => p.rate !== null);
        const entries = (await w.tx.objectStore('entries').getAll()).filter((e) => e.rate !== null);
        const currency = next.currency;
        const tooLarge: Issue[] = [
          ...clients.filter((c) => rs(c.rate!) === null).map((c): Issue => ({ code: 'clientRateTooLarge', vars: { currency, name: c.name } })),
          ...projects.filter((p) => rs(p.rate!) === null).map((p): Issue => ({ code: 'projectRateTooLarge', vars: { currency, name: p.name } })),
          ...entries
            .filter((e) => rs(e.rate!) === null)
            .map((e): Issue => ({ code: 'entryRateTooLarge', vars: { currency, date: toLocalDate(e.startedAt) } })),
        ];
        if (tooLarge.length) return invalid(...tooLarge);
        for (const c of clients) await w.put('clients', { ...c, rate: rs(c.rate!), rev: c.rev + 1, updatedAt: w.now });
        for (const pr of projects) await w.put('projects', { ...pr, rate: rs(pr.rate!), rev: pr.rev + 1, updatedAt: w.now });
        for (const e of entries) await w.put('entries', entryRecord({ ...e, rate: rs(e.rate!), rev: e.rev + 1, updatedAt: w.now }));
      }
      await w.setMeta('settings', next);
      return ok(next);
    });
  }

  function setNextSequence(n: number): R<Settings> {
    return write([], async (w) => {
      if (!isInt(n) || n < 1) return invalid({ code: 'nextNumberWhole' });
      if (n > MAX_SEQUENCE) return invalid({ code: 'nextNumberMax', vars: { max: MAX_SEQUENCE } });
      const highest = (await w.meta<number>('highestSequence')) ?? 0;
      if (n <= highest) return invalid({ code: 'nextNumberUsed', vars: { highest } });
      const s = await w.settings();
      const next = { ...s, nextSequence: n };
      await w.setMeta('settings', next);
      return ok(next);
    });
  }

  // Invoices ---------------------------------------------------------------------------------

  function writtenIn(settings: Settings): InvoiceLanguage {
    return opts.invoiceLanguage?.() ?? englishInvoice(settings.locale);
  }

  async function projectNames(w: W, clientId: Id): Promise<(id: Id) => string | undefined> {
    const projects = await w.tx.objectStore('projects').index('clientId').getAll(clientId);
    const map = new Map(projects.map((p) => [p.id, p.name]));
    return (id) => map.get(id);
  }

  async function claimedBy(w: W, invoiceId: Id): Promise<TimeEntry[]> {
    return w.tx.objectStore('entries').index('invoiceId').getAll(invoiceId);
  }

  /**
   * Checks every entry and claims them all for `invoiceId`, or claims none. Entries without a rate take
   * the current project → client default, else the fallback (as 'manual'), else the draft is invalid.
   */
  async function claim(
    w: W,
    invoiceId: Id,
    client: Client,
    ids: readonly Id[],
    fallbackRate: Minor | undefined,
  ): Promise<Result<TimeEntry[]>> {
    if (fallbackRate !== undefined && !isValidRate(fallbackRate)) return fault('the fallback rate must be zero or more');
    const unique = [...new Set(ids)];
    const store = w.tx.objectStore('entries');
    const found: TimeEntry[] = [];
    const offenders: Id[] = [];
    const reasons: Partial<Record<IneligibleReason, number>> = {};
    for (const id of unique) {
      const e = isId(id) ? await store.get(id) : undefined;
      const reason = e ? ineligibleReason(e, client.id) : 'gone';
      if (reason || !e) {
        offenders.push(String(id));
        const why = reason ?? 'gone';
        reasons[why] = (reasons[why] ?? 0) + 1;
      } else found.push(e);
    }
    if (offenders.length) return fail({ code: 'ineligible', entryIds: offenders, reasons });
    const projects = new Map<Id, Project | undefined>();
    const out: TimeEntry[] = [];
    const unrated: Id[] = [];
    for (const e of found) {
      let project: Project | undefined;
      if (e.projectId) {
        if (!projects.has(e.projectId)) projects.set(e.projectId, await w.tx.objectStore('projects').get(e.projectId));
        project = projects.get(e.projectId);
      }
      const r = rateForDraft(e, project, client, fallbackRate);
      if (!r) {
        unrated.push(e.id);
        continue;
      }
      out.push(entryRecord({ ...e, rate: r.rate, rateSource: r.rateSource, invoiceId, rev: e.rev + 1, updatedAt: w.now }));
    }
    if (unrated.length) return invalid({ code: 'unrated', vars: { count: unrated.length } });
    for (const e of out) await w.put('entries', e);
    return ok(out);
  }

  async function release(w: W, entries: readonly TimeEntry[], writeOff = false): Promise<void> {
    for (const e of entries) {
      await w.put(
        'entries',
        entryRecord({ ...withoutClaim(e), billable: writeOff ? false : e.billable, rev: e.rev + 1, updatedAt: w.now }),
      );
    }
  }

  async function loadForEdit(w: W, id: Id, rev: Rev): Promise<Result<Invoice>> {
    const inv = isId(id) ? await w.tx.objectStore('invoices').get(id) : undefined;
    if (!inv) return notFound();
    if (inv.rev !== rev) return stale(inv);
    return ok(inv);
  }

  async function loadDraft(w: W, id: Id, rev: Rev): Promise<Result<Invoice>> {
    const r = await loadForEdit(w, id, rev);
    if (!r.ok) return r;
    if (r.value.status !== 'draft') return invalid({ code: 'draftOnly' });
    return r;
  }

  /** The record to write: period from the entries, totals checked against MAX_MINOR, rev bumped. */
  function finishInvoice(inv: Invoice, w: W, claimed: readonly TimeEntry[]): Result<Invoice> {
    const t = checkedTotals(inv.lines, inv.discount, inv.tax);
    if (!t.ok) return invalid(t.issue);
    return ok(
      invoiceRecord({
        ...inv,
        ...invoicePeriod(claimed),
        totals: t.totals,
        rev: inv.rev + 1,
        updatedAt: w.now,
      }),
    );
  }

  async function issuedNumbers(w: W): Promise<string[]> {
    const v = await w.meta<string[] | undefined>('issuedNumbers');
    return Array.isArray(v) ? v : [];
  }

  /**
   * Eligible entries of a client inside the local-day range (D11), the eligible ones outside it (the
   * builder offers them), and how many of the client's timers are still active (the builder warns).
   */
  async function eligibleEntries(
    clientId: Id,
    range?: DateRange,
  ): Promise<{ inRange: TimeEntry[]; outsideRange: TimeEntry[]; activeCount: number }> {
    const all = await db.getAllFromIndex(
      'entries',
      'clientId_startedAt',
      IDBKeyRange.bound([clientId, -Infinity], [clientId, Infinity]),
    );
    const lo = range ? localDayStart(range.from) : -Infinity;
    const hi = range ? localDayStart(addDays(range.to, 1)) : Infinity;
    const inRange: TimeEntry[] = [];
    const outsideRange: TimeEntry[] = [];
    let activeCount = 0;
    for (const e of all) {
      if (e.stoppedAt === null) activeCount++;
      if (ineligibleReason(e, clientId) !== null) continue;
      (e.startedAt >= lo && e.startedAt < hi ? inRange : outsideRange).push(e);
    }
    inRange.sort((a, b) => a.startedAt - b.startedAt);
    outsideRange.sort((a, b) => a.startedAt - b.startedAt);
    return { inRange, outsideRange, activeCount };
  }

  function createDraft(input: CreateDraftInput): R<Invoice> {
    return write(['invoices', 'entries', 'clients', 'projects'], async (w) => {
      if (!isId(input?.id)) return fault('an invoice needs an id');
      const existing = await w.tx.objectStore('invoices').get(input.id);
      if (existing) return existing.clientId === input.clientId ? ok(existing) : fault('that invoice id is in use');
      if (!GROUPINGS.includes(input.grouping)) return fault('unknown grouping');
      if (!Array.isArray(input.entryIds)) return fault('invalid entry list');
      const client = isId(input.clientId) ? await w.tx.objectStore('clients').get(input.clientId) : undefined;
      if (!client) return invalid({ code: 'clientGone' });
      const claimed = await claim(w, input.id, client, input.entryIds, input.fallbackRate);
      if (!claimed.ok) return claimed;
      const settings = await w.settings();
      const lines = buildTimeLines(claimed.value, input.grouping, await projectNames(w, client.id), writtenIn(settings).fallbackDescription);
      const issueDate = toLocalDate(w.now);
      const draft: Invoice = {
        id: input.id,
        rev: 0,
        createdAt: w.now,
        updatedAt: w.now,
        clientId: client.id,
        status: 'draft',
        issueDate,
        dueDate: addDays(issueDate, settings.dueDays),
        periodFrom: null,
        periodTo: null,
        grouping: input.grouping,
        lines,
        discount: null,
        tax: copyTax(settings.defaultTax),
        notes: settings.defaultNotes,
        totals: { subtotal: 0, discount: 0, tax: 0, total: 0 },
      };
      const rec = finishInvoice(draft, w, claimed.value);
      if (!rec.ok) return rec;
      await w.put('invoices', rec.value);
      return rec;
    });
  }

  function setDraftEntries(id: Id, rev: Rev, add: Id[], remove: Id[], fallbackRate?: Minor): R<Invoice> {
    return write(['invoices', 'entries', 'clients', 'projects'], async (w) => {
      const r = await loadDraft(w, id, rev);
      if (!r.ok) return r;
      const inv = r.value;
      if (!Array.isArray(add) || !Array.isArray(remove)) return fault('invalid entry lists');
      const current = await claimedBy(w, id);
      const currentIds = new Set(current.map((e) => e.id));
      const removeSet = new Set(remove);
      const notOnDraft = [...removeSet].filter((x) => !currentIds.has(x));
      if (notOnDraft.length) return invalid({ code: 'notOnDraft', vars: { count: notOnDraft.length } });
      const toAdd = [...new Set(add)].filter((x) => !currentIds.has(x) && !removeSet.has(x));
      const client = await w.tx.objectStore('clients').get(inv.clientId);
      if (!client) return invalid({ code: 'clientGone' });
      const claimed = await claim(w, id, client, toAdd, fallbackRate);
      if (!claimed.ok) return claimed;
      const released = current.filter((e) => removeSet.has(e.id));
      await release(w, released);
      const members = [...current.filter((e) => !removeSet.has(e.id)), ...claimed.value];
      const fresh = buildTimeLines(members, inv.grouping, await projectNames(w, inv.clientId), writtenIn(await w.settings()).fallbackDescription);
      const lines: Line[] = [...carryEdits(fresh, inv.lines), ...inv.lines.filter((l) => l.kind === 'charge')];
      const rec = finishInvoice({ ...inv, lines }, w, members);
      if (!rec.ok) return rec;
      await w.put('invoices', rec.value);
      return rec;
    });
  }

  function updateDraft(id: Id, rev: Rev, patch: DraftPatch): R<Invoice> {
    return write(['invoices', 'entries', 'projects'], async (w) => {
      const r = await loadDraft(w, id, rev);
      if (!r.ok) return r;
      const inv = r.value;
      const p = patch ?? {};
      const issues: Issue[] = [];
      const next: Invoice = { ...inv };
      if (p.issueDate !== undefined) {
        if (!isLocalDate(p.issueDate)) issues.push({ code: 'invoiceDate' });
        else next.issueDate = p.issueDate;
      }
      if (p.dueDate !== undefined) {
        if (!isLocalDate(p.dueDate)) issues.push({ code: 'dueDate' });
        else next.dueDate = p.dueDate;
      }
      if (next.dueDate < next.issueDate) issues.push({ code: 'dueBeforeIssue' });
      if (p.tax !== undefined) {
        if (p.tax !== null && !validTax(p.tax)) issues.push({ code: 'tax' });
        else next.tax = p.tax === null ? null : { label: p.tax.label.trim(), bps: p.tax.bps };
      }
      if (p.discount !== undefined) {
        if (p.discount !== null && !validDiscount(p.discount)) issues.push({ code: 'discount' });
        else next.discount = copyDiscount(p.discount);
      }
      if (p.notes !== undefined) {
        if (typeof p.notes !== 'string') issues.push(faulty('invalid notes'));
        else next.notes = p.notes.trim();
      }
      if (p.grouping !== undefined && !GROUPINGS.includes(p.grouping)) issues.push(faulty('unknown grouping'));
      if (issues.length) return invalid(...issues);

      let timeLines: Line[] = inv.lines.filter((l) => l.kind === 'time');
      let charges: Line[] = inv.lines.filter((l) => l.kind === 'charge');
      const regroup = p.grouping !== undefined && p.grouping !== inv.grouping;
      if (regroup || p.lineEdits !== undefined) {
        const members = await claimedBy(w, id);
        const grouping = p.grouping ?? inv.grouping;
        const fresh = buildTimeLines(members, grouping, await projectNames(w, inv.clientId), writtenIn(await w.settings()).fallbackDescription);
        next.grouping = grouping;
        if (regroup) timeLines = fresh; // regrouping drops every edit (the UI warns first)
        if (p.lineEdits !== undefined) {
          if (!Array.isArray(p.lineEdits)) return fault('invalid line edits');
          const generated = new Map(fresh.map((l) => [l.key, l.description]));
          const applied = applyLineEdits(timeLines, p.lineEdits, generated);
          if (applied.issues.length) return invalid(...applied.issues);
          timeLines = applied.lines;
        }
      }
      if (p.charges !== undefined) {
        if (!Array.isArray(p.charges)) return fault('invalid charges');
        const built = buildChargeLines(p.charges, newId);
        if (built.issues.length) return invalid(...built.issues);
        charges = built.lines satisfies ChargeLine[];
      }
      next.lines = [...timeLines, ...charges];
      const members = await claimedBy(w, id);
      const rec = finishInvoice(next, w, members);
      if (!rec.ok) return rec;
      await w.put('invoices', rec.value);
      return rec;
    });
  }

  function deleteDraft(id: Id, rev: Rev): R<void> {
    return write(['invoices', 'entries'], async (w) => {
      const r = await loadDraft(w, id, rev);
      if (!r.ok) return r;
      await release(w, await claimedBy(w, id));
      // A corrected draft that is thrown away no longer replaces the voided invoice.
      if (r.value.replaces !== undefined) {
        const voided = await w.tx.objectStore('invoices').get(r.value.replaces);
        if (voided && voided.replacedBy === id) {
          const { replacedBy: _gone, ...rest } = voided;
          await w.put('invoices', invoiceRecord({ ...rest, rev: voided.rev + 1, updatedAt: w.now }));
        }
      }
      await w.del('invoices', id);
      return ok(undefined);
    });
  }

  function issueInvoice(id: Id, rev: Rev): R<Invoice> {
    return write(['invoices', 'entries', 'clients', 'projects'], async (w) => {
      const inv = isId(id) ? await w.tx.objectStore('invoices').get(id) : undefined;
      if (!inv) return notFound();
      if (inv.status !== 'draft') return ok(inv); // idempotent
      if (inv.rev !== rev) return stale(inv);
      const settings = await w.settings();
      const issues: Issue[] = [];
      if (!settings.business.name.trim()) issues.push({ code: 'businessName' });
      if (inv.lines.length === 0) issues.push({ code: 'noLines' });
      if (!isLocalDate(inv.issueDate) || !isLocalDate(inv.dueDate)) issues.push({ code: 'invoiceDate' });
      const client = await w.tx.objectStore('clients').get(inv.clientId);
      if (!client) issues.push({ code: 'clientGone' });
      if (issues.length || !client) return invalid(...issues);
      // Re-check the claims: the entries the lines list are exactly the ones claimed by this draft.
      const members = await claimedBy(w, id);
      const lineIds = timeLineEntryIds(inv.lines);
      if (!sameIdSet(lineIds, members.map((e) => e.id)))
        return invalid({ code: 'draftMismatch' });
      for (const e of members)
        if (e.clientId !== inv.clientId || e.stoppedAt === null || !e.billable || e.rate === null)
          return invalid({ code: 'draftNotBillable' });
      // Recompute every amount from the integers on the lines.
      const lines = inv.lines.map((l) => (l.kind === 'time' ? { ...l, amount: amountFor(l.hundredths, l.rate) } : l));
      const highest = (await w.meta<number>('highestSequence')) ?? 0;
      const sequence = nextInvoiceSequence(settings.nextSequence, highest);
      if (sequence > MAX_SEQUENCE)
        return invalid({ code: 'numbersUsedUp', vars: { max: MAX_SEQUENCE } });
      const number = formatInvoiceNumber(settings.invoicePrefix, sequence, settings.invoicePadding);
      // Both the live index and the registry, which keeps numbers issued before a restore.
      const registry = await issuedNumbers(w);
      const clash = await w.tx.objectStore('invoices').index('number').getKey(number);
      if (clash !== undefined || registry.includes(number))
        return invalid({ code: 'numberTaken', vars: { number } });
      const issued = finishInvoice(
        {
          ...inv,
          lines,
          status: 'issued',
          number,
          sequence,
          snapshot: buildSnapshot(settings, clientParty(client), lineIds, writtenIn(settings)),
        },
        w,
        members,
      );
      if (!issued.ok) return issued;
      await w.put('invoices', issued.value);
      await w.setMeta('highestSequence', sequence);
      await w.setMeta('issuedNumbers', [...registry, number]);
      await w.setMeta('settings', { ...settings, nextSequence: sequence + 1 });
      return issued;
    });
  }

  function markPaid(id: Id, rev: Rev, on: string): R<Invoice> {
    return write(['invoices'], async (w) => {
      const r = await loadForEdit(w, id, rev);
      if (!r.ok) return r;
      if (r.value.status !== 'issued') return invalid({ code: 'payIssuedOnly' });
      if (!isLocalDate(on)) return invalid({ code: 'payDate' });
      const rec = invoiceRecord({ ...r.value, status: 'paid', paidOn: on, rev: r.value.rev + 1, updatedAt: w.now });
      await w.put('invoices', rec);
      return ok(rec);
    });
  }

  function unmarkPaid(id: Id, rev: Rev): R<Invoice> {
    return write(['invoices'], async (w) => {
      const r = await loadForEdit(w, id, rev);
      if (!r.ok) return r;
      if (r.value.status !== 'paid') return invalid({ code: 'notPaid' });
      const { paidOn: _p, ...rest } = r.value;
      const rec = invoiceRecord({ ...rest, status: 'issued', rev: r.value.rev + 1, updatedAt: w.now });
      await w.put('invoices', rec);
      return ok(rec);
    });
  }

  function voidInvoice(id: Id, rev: Rev, mode: VoidMode): R<{ voided: Invoice; draft?: Invoice }> {
    return write(['invoices', 'entries'], async (w) => {
      const r = await loadForEdit(w, id, rev);
      if (!r.ok) return r;
      const inv = r.value;
      if (inv.status === 'paid') return invalid({ code: 'voidPaid' });
      if (inv.status !== 'issued') return invalid({ code: 'voidIssuedOnly' });
      const members = await claimedBy(w, id);
      let draft: Invoice | undefined;
      if (mode === 'release' || mode === 'write-off') {
        await release(w, members, mode === 'write-off');
      } else if (mode && typeof mode === 'object' && isId(mode.replacementDraftId)) {
        const draftId = mode.replacementDraftId;
        if (draftId === id || (await w.tx.objectStore('invoices').get(draftId)))
          return fault('that draft id is in use');
        for (const e of members)
          await w.put('entries', entryRecord({ ...e, invoiceId: draftId, rev: e.rev + 1, updatedAt: w.now }));
        const settings = await w.settings();
        const issueDate = toLocalDate(w.now);
        const built = finishInvoice(
          {
            id: draftId,
            rev: 0,
            createdAt: w.now,
            updatedAt: w.now,
            clientId: inv.clientId,
            status: 'draft',
            issueDate,
            dueDate: addDays(issueDate, settings.dueDays),
            periodFrom: null,
            periodTo: null,
            grouping: inv.grouping,
            lines: inv.lines.map(copyLine),
            discount: copyDiscount(inv.discount),
            tax: copyTax(inv.tax),
            notes: inv.notes,
            totals: inv.totals,
            replaces: id,
          },
          w,
          members,
        );
        if (!built.ok) return built;
        draft = built.value;
        await w.put('invoices', draft);
      } else return fault('choose what happens to the entries');
      const voided = invoiceRecord({
        ...inv,
        status: 'void',
        voidedAt: w.now,
        ...(draft ? { replacedBy: draft.id } : {}),
        rev: inv.rev + 1,
        updatedAt: w.now,
      });
      await w.put('invoices', voided);
      return ok(draft ? { voided, draft } : { voided });
    });
  }

  // Queries ----------------------------------------------------------------------------------

  async function getEntry(id: Id): Promise<TimeEntry | undefined> {
    return db.get('entries', id);
  }

  async function listActive(): Promise<TimeEntry[]> {
    const rows = await db.getAllFromIndex('entries', 'open', 1);
    return rows.sort(byStartDesc);
  }

  /** Entries newest first. Ranges are by local start day (D11), both ends inclusive. */
  async function queryEntries(q: EntryQuery = {}): Promise<TimeEntry[]> {
    const lo = q.from ? localDayStart(q.from) : -Infinity;
    const hi = q.to ? localDayStart(addDays(q.to, 1)) : Infinity;
    const tx = db.transaction(['entries', 'projects'], 'readonly');
    let clientId = q.clientId;
    if (!clientId && q.projectId) clientId = (await tx.objectStore('projects').get(q.projectId))?.clientId;
    let rows: TimeEntry[];
    if (clientId) {
      rows = await tx
        .objectStore('entries')
        .index('clientId_startedAt')
        .getAll(IDBKeyRange.bound([clientId, lo], [clientId, hi], false, true));
    } else if (q.projectId) {
      rows = []; // the project does not exist
    } else if (q.from || q.to) {
      rows = await tx.objectStore('entries').index('startedAt').getAll(IDBKeyRange.bound(lo, hi, false, true));
    } else {
      rows = await tx.objectStore('entries').getAll();
    }
    const needle = q.text ? q.text.trim().toLowerCase() : '';
    rows = rows.filter(
      (e) =>
        (!q.projectId || e.projectId === q.projectId) &&
        (q.invoiced === undefined || (e.invoiceId !== undefined) === q.invoiced) &&
        (q.billable === undefined || e.billable === q.billable) &&
        (!needle || e.description.toLowerCase().includes(needle)),
    );
    return rows.sort(byStartDesc);
  }

  async function listClients(): Promise<Client[]> {
    return (await db.getAll('clients')).sort(byName);
  }

  async function listProjects(clientId?: Id): Promise<Project[]> {
    const rows = clientId ? await db.getAllFromIndex('projects', 'clientId', clientId) : await db.getAll('projects');
    return rows.sort(byName);
  }

  async function listInvoices(clientId?: Id): Promise<Invoice[]> {
    const rows = clientId ? await db.getAllFromIndex('invoices', 'clientId', clientId) : await db.getAll('invoices');
    return rows.sort(
      (a, b) =>
        (a.issueDate < b.issueDate ? 1 : a.issueDate > b.issueDate ? -1 : 0) ||
        (b.sequence ?? Infinity) - (a.sequence ?? Infinity) ||
        b.createdAt - a.createdAt,
    );
  }

  async function getInvoice(id: Id): Promise<Invoice | undefined> {
    return db.get('invoices', id);
  }

  async function getSettings(): Promise<Settings> {
    return (await db.get('meta', 'settings')) as Settings;
  }

  /**
   * The number the next issued invoice will get, by the rule issueInvoice applies: the higher of the
   * chosen next number and one past the highest ever issued, which a restore never lowers.
   */
  async function nextInvoiceNumber(): Promise<string> {
    const tx = db.transaction('meta', 'readonly');
    const [settings, highest] = await Promise.all([tx.store.get('settings'), tx.store.get('highestSequence')]);
    const s = settings as Settings;
    return formatInvoiceNumber(s.invoicePrefix, nextInvoiceSequence(s.nextSequence, (highest as number) ?? 0), s.invoicePadding);
  }

  /** Most recently started distinct client + project pairs, skipping archived clients and projects. */
  async function recentPairings(limit: number): Promise<Pairing[]> {
    const tx = db.transaction(['entries', 'clients', 'projects'], 'readonly');
    const clients = new Map((await tx.objectStore('clients').getAll()).map((c) => [c.id, c]));
    const projects = new Map((await tx.objectStore('projects').getAll()).map((p) => [p.id, p]));
    const out: Pairing[] = [];
    const seen = new Set<string>();
    let cursor = await tx.objectStore('entries').index('startedAt').openCursor(null, 'prev');
    while (cursor && out.length < limit) {
      const e = cursor.value;
      const key = `${e.clientId}\u0000${e.projectId ?? ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        const c = clients.get(e.clientId);
        const p = e.projectId ? projects.get(e.projectId) : null;
        if (c && !c.archived && p !== undefined && !(p && p.archived))
          out.push({ clientId: e.clientId, projectId: e.projectId, lastStartedAt: e.startedAt });
      }
      cursor = await cursor.continue();
    }
    return out;
  }

  async function backupStatus(): Promise<BackupStatus> {
    const tx = db.transaction('meta', 'readonly');
    const m = tx.objectStore('meta');
    const [lastBackupAt, changeCount, changesAtBackup, persisted] = await Promise.all([
      m.get('lastBackupAt'),
      m.get('changeCount'),
      m.get('changesAtBackup'),
      m.get('persisted'),
    ]);
    const cc = (changeCount as number) ?? 0;
    return {
      lastBackupAt: (lastBackupAt as Ms | null) ?? null,
      changeCount: cc,
      changesSince: cc - ((changesAtBackup as number) ?? 0),
      persisted: (persisted as boolean | null) ?? null,
    };
  }

  // Backup ------------------------------------------------------------------------------------

  /** One read transaction over every store. Mark it with markBackedUp after the file is saved. */
  async function exportBackup(): Promise<BackupExport> {
    const tx = db.transaction(ALL_STORES, 'readonly');
    const [clients, projects, entries, invoices, settings, highestSequence, changeCount, gen, registry] = await Promise.all([
      tx.objectStore('clients').getAll(),
      tx.objectStore('projects').getAll(),
      tx.objectStore('entries').getAll(),
      tx.objectStore('invoices').getAll(),
      tx.objectStore('meta').get('settings'),
      tx.objectStore('meta').get('highestSequence'),
      tx.objectStore('meta').get('changeCount'),
      tx.objectStore('meta').get('generation'),
      tx.objectStore('meta').get('issuedNumbers'),
    ]);
    return {
      file: {
        format: 'tocktivity-backup',
        version: 1,
        exportedAt: clock(),
        app: appVersion,
        data: {
          clients,
          projects,
          entries,
          invoices,
          settings: settings as Settings,
          highestSequence: (highestSequence as number) ?? 0,
          issuedNumbers: Array.isArray(registry) ? (registry as string[]) : [],
        },
      },
      changeCount: (changeCount as number) ?? 0,
      generation: gen as string,
    };
  }

  /**
   * Records that the export described by (changeCount, generation) was saved. The marker only moves
   * forward, and only within the generation the export was taken in: a late acknowledgement of an older
   * export changes nothing, and one from before a restore is refused.
   */
  function markBackedUp(changeCountAtExport: number, exportGeneration: string, at?: Ms): R<BackupStatus> {
    return write(
      [],
      async (w) => {
        if (!isInt(changeCountAtExport) || changeCountAtExport < 0) return fault('invalid change count');
        if (exportGeneration !== (await w.meta<string>('generation')))
          return invalid({ code: 'backupOutdated' });
        if (changeCountAtExport > w.changeCount) return fault('invalid change count');
        const prevCount = (await w.meta<number>('changesAtBackup')) ?? 0;
        const prevAt = await w.meta<Ms | null>('lastBackupAt');
        if (changeCountAtExport >= prevCount) {
          const when = Math.max(prevAt ?? Number.NEGATIVE_INFINITY, at ?? w.now);
          await w.setMeta('lastBackupAt', when);
          await w.setMeta('changesAtBackup', changeCountAtExport);
        }
        return ok({
          lastBackupAt: (await w.meta<Ms | null>('lastBackupAt')) ?? null,
          changeCount: w.changeCount,
          changesSince: w.changeCount - ((await w.meta<number>('changesAtBackup')) ?? 0),
          persisted: (await w.meta<boolean | null>('persisted')) ?? null,
        });
      },
      { count: false },
    );
  }

  function setPersisted(value: boolean | null): R<void> {
    return write(
      [],
      async (w) => {
        await w.setMeta('persisted', value === null ? null : !!value);
        return ok(undefined);
      },
      { count: false },
    );
  }

  /** Reading a backup is code that only a restore needs, so it stays out of the first load. */
  let reader: typeof import('./backup') | undefined;

  /** Validates a backup file's text without writing, and describes what a restore would do. */
  async function previewRestore(
    json: string,
  ): Promise<{ ok: true; preview: BackupPreview; data: BackupData; exportedAt: Ms } | { ok: false; issues: Issue[] }> {
    reader ??= await import('./backup');
    const { buildPreview, parseBackup } = reader;
    const parsed = parseBackup(json);
    if (!parsed.ok) return parsed;
    const tx = db.transaction(['invoices', 'clients', 'meta'], 'readonly');
    const [invoices, clients, highest, changeCount, gen] = await Promise.all([
      tx.objectStore('invoices').getAll(),
      tx.objectStore('clients').getAll(),
      tx.objectStore('meta').get('highestSequence'),
      tx.objectStore('meta').get('changeCount'),
      tx.objectStore('meta').get('generation'),
    ]);
    const preview = buildPreview(parsed.file, {
      invoices,
      clients,
      highestSequence: (highest as number) ?? 0,
      changeCount: (changeCount as number) ?? 0,
      generation: gen as string,
    });
    return { ok: true, preview, data: parsed.file.data, exportedAt: parsed.file.exportedAt };
  }

  /**
   * Replaces all five stores in one transaction, after validating again. Refused unless the data is
   * still exactly what the preview was taken against (same generation and change count: otherwise
   `stale`, and the preview must be taken again). Keeps the invoice counter at max(file, highest ever
   * issued here + 1) and every invoice number ever issued reserved, rotates the generation and resets
   * the backup bookkeeping.
   */
  async function restoreBackup(
    data: BackupData,
    exportedAt: Ms,
    expectGeneration: string,
    expectChangeCount: number,
  ): R<{ generation: string }> {
    // The preview has loaded it, so nothing is waited for here and the restore keeps its place in the queue.
    reader ??= await import('./backup');
    const { validateBackupData } = reader;
    return write(ALL_STORES, async (w) => {
      if (expectGeneration !== generation) return fail({ code: 'generation' });
      if (w.changeCount !== expectChangeCount)
        return stale({ changeCount: w.changeCount });
      const v = validateBackupData(data);
      if (!v.ok) return invalid(...v.issues);
      const fresh = v.data;
      const currentHighest = (await w.meta<number>('highestSequence')) ?? 0;
      const highest = Math.max(currentHighest, fresh.highestSequence);
      const settings: Settings = {
        ...fresh.settings,
        nextSequence: nextInvoiceSequence(fresh.settings.nextSequence, highest),
      };
      for (const s of ['clients', 'projects', 'entries', 'invoices'] as const) {
        await w.tx.objectStore(s).clear();
        w.changed.add(s);
      }
      for (const c of fresh.clients) await w.put('clients', c);
      for (const p of fresh.projects) await w.put('projects', p);
      for (const e of fresh.entries) await w.put('entries', e);
      for (const i of fresh.invoices) await w.put('invoices', i);
      const registry = new Set(await issuedNumbers(w));
      for (const n of fresh.issuedNumbers ?? []) registry.add(n);
      for (const i of fresh.invoices) if (i.number !== undefined) registry.add(i.number);
      const nextGen = newGeneration();
      const cc = w.changeCount + 1;
      await w.setMeta('issuedNumbers', [...registry]);
      await w.setMeta('settings', settings);
      await w.setMeta('highestSequence', highest);
      await w.setMeta('generation', nextGen);
      // The data now equals the file: count it as backed up when the file was made.
      await w.setMeta('lastBackupAt', isInt(exportedAt) ? exportedAt : null);
      await w.setMeta('changesAtBackup', cc);
      w.restored = true;
      w.afterCommit(() => {
        generation = nextGen;
      });
      return ok({ generation: nextGen });
    });
  }

  // Subscriptions and lifecycle ------------------------------------------------------------------

  function onChange(cb: (ev: ChangeEvent) => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  /** True when a restore elsewhere replaced the data this tab booted with (it must reload). */
  async function isStale(): Promise<boolean> {
    return (await db.get('meta', 'generation')) !== generation;
  }

  function close(): void {
    channel?.removeEventListener('message', onMessage);
    if (opts.channel === undefined) channel?.close?.();
    listeners.clear();
    db.close();
  }

  return {
    get generation() {
      return generation;
    },
    // timers
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    reopenTimer,
    discardTimer,
    // entries
    createManualEntry,
    updateEntry,
    deleteEntry,
    // clients and projects
    saveClient,
    saveProject,
    setArchived,
    deleteClient,
    deleteProject,
    // settings
    saveSettings,
    setNextSequence,
    // invoices
    eligibleEntries,
    createDraft,
    setDraftEntries,
    updateDraft,
    deleteDraft,
    issueInvoice,
    markPaid,
    unmarkPaid,
    voidInvoice,
    // queries
    getEntry,
    listActive,
    queryEntries,
    listClients,
    listProjects,
    listInvoices,
    getInvoice,
    getSettings,
    nextInvoiceNumber,
    recentPairings,
    backupStatus,
    // backup
    exportBackup,
    markBackedUp,
    setPersisted,
    previewRestore,
    restoreBackup,
    // lifecycle
    onChange,
    isStale,
    close,
  };
}
