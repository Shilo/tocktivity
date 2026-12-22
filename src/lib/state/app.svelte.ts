/*
  The one place the interface talks to the repository. It holds only what every screen needs
  (clients, projects, settings, active timers); History and Invoices query on demand and re-run
  when `app.version` changes.
*/
import { getLocale, t } from 'whisper-i18n/svelte';
import { openRepo, type Repo } from '$lib/db/repo';
import { entrySeconds, liveSeconds, timerState } from '$lib/domain/time';
import { toLocalDate } from '$lib/domain/dates';
import { ENGLISH_LABELS } from '$lib/domain/invoice';
import type { BackupStatus, Client, Err, Id, InvoiceLabels, InvoiceLanguage, Pairing, Project, Result, Settings, TimeEntry } from '$lib/domain/types';
import { clock, setTicking } from './clock.svelte';
import { APP_VERSION } from '$lib/version';
import { announce, toast } from '$lib/ui/toasts.svelte';
import { hm } from '$lib/ui/format';
import { ineligibleText, issuesText } from '$lib/ui/issues';
import { areaWordsReady } from '$lib/i18n';
import type { Suggestion } from '$lib/ui/suggest';

export const PALETTE_SIZE = 8;
const LONG_RUN_MS = 10 * 60 * 60 * 1000;

interface Failure {
  text: string;
  retry?: () => void;
}

export const app = $state({
  status: 'loading' as 'loading' | 'ready' | 'failed',
  failure: '',
  clients: [] as Client[],
  projects: [] as Project[],
  active: [] as TimeEntry[],
  recents: [] as Pairing[],
  /** Seconds in entries that started today and are already stopped. */
  todayStopped: 0,
  settings: null as Settings | null,
  backup: null as BackupStatus | null,
  /** Bumped after every committed change, local or from another tab. Screens that query re-run on it. */
  version: 0,
  /** A write that did not save. Stays until dismissed or retried. */
  error: null as Failure | null,
  /** Another tab restored a backup or upgraded the app: this tab must reload before writing. */
  mustReload: false,
  starting: false,
  busy: {} as Record<Id, boolean>,
  /** The timer whose note should open for typing. */
  noteFor: null as Id | null,
});

let repoRef: Repo | null = null;

/** The repository. Only valid once `app.status === 'ready'`. */
export function repo(): Repo {
  if (!repoRef) throw new Error('The database is not open yet');
  return repoRef;
}

export function newId(): Id {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------- language

/** The language and script of a locale, without its region: 'en-GB' and 'en' are one, 'zh-TW' and 'zh-Hans' are not. */
function written(locale: string): string {
  const l = new Intl.Locale(locale).maximize();
  return `${l.language}-${l.script}`;
}

/**
 * The locale for numbers, dates and times. The language shown decides; the locale the data was set up with adds
 * its region (an en-GB date, a de-CH amount) while it is that same language.
 */
export function formatLocale(): string {
  const shown = getLocale();
  const own = app.settings?.locale;
  return own && written(own) === written(shown) ? own : shown;
}

/** The language an invoice written now is in. Throws while its words are missing, so none is stored without them. */
export function invoiceLanguage(): InvoiceLanguage {
  if (!areaWordsReady()) throw new Error('The words of the invoice are not loaded');
  return {
    locale: formatLocale(),
    // `page` keeps its places: the page numbers go in when the PDF is laid out.
    labels: Object.fromEntries((Object.keys(ENGLISH_LABELS) as (keyof InvoiceLabels)[]).map((k) => [k, t(`paper.${k}`)])) as Record<keyof InvoiceLabels, string>,
    fallbackDescription: t('paper.service'),
  };
}

// ---------------------------------------------------------------- loading

async function loadShared(): Promise<void> {
  const r = repo();
  const today = toLocalDate(Date.now());
  const [clients, projects, active, settings, recents, backup, todays] = await Promise.all([
    r.listClients(),
    r.listProjects(),
    r.listActive(),
    r.getSettings(),
    r.recentPairings(12),
    r.backupStatus(),
    r.queryEntries({ from: today, to: today }),
  ]);
  app.clients = clients;
  app.projects = projects;
  app.active = active.sort((a, b) => b.startedAt - a.startedAt || (a.id < b.id ? -1 : 1));
  app.settings = settings;
  app.recents = recents;
  app.backup = backup;
  app.todayStopped = todays.filter((e) => e.stoppedAt !== null).reduce((sum, e) => sum + entrySeconds(e), 0);
  clock.now = Date.now();
  setTicking(app.active.some((e) => timerState(e) === 'running'));
}

let loading: Promise<void> | null = null;
let again = false;
/** Re-read shared state; calls made while one is in flight collapse into a single follow-up. */
export function refresh(): Promise<void> {
  if (loading) {
    again = true;
    return loading;
  }
  loading = (async () => {
    try {
      do {
        again = false;
        await loadShared();
        app.version++;
      } while (again);
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export async function boot(dbName?: string): Promise<void> {
  try {
    repoRef = await openRepo({
      name: dbName,
      appVersion: APP_VERSION,
      invoiceLanguage,
      onVersionChange: () => {
        app.mustReload = true;
      },
    });
    repoRef.onChange((ev) => {
      if (ev.restored && ev.origin === 'remote') app.mustReload = true;
      void refresh();
    });
    await loadShared();
    app.status = 'ready';

    const recheck = (): void => {
      if (document.hidden || !repoRef) return;
      void repoRef.isStale().then((stale) => {
        if (stale) app.mustReload = true;
        else void refresh();
      });
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    window.addEventListener('pageshow', recheck);
  } catch (e) {
    app.status = 'failed';
    app.failure = e instanceof Error ? e.message : String(e);
  }
}

// ---------------------------------------------------------------- errors

export function describe(error: Err): string {
  switch (error.code) {
    case 'stale':
      return t('error.stale');
    case 'locked':
      return t('error.locked');
    case 'ineligible':
      return ineligibleText(error.reasons);
    case 'invalid':
      return issuesText(error.issues);
    case 'not-found':
      return t('error.gone');
    case 'generation':
      return t('error.restored');
    case 'storage':
      return t('error.storage');
  }
}

/** Report a failed write in the persistent banner; `what` is the sentence that says what did not save. Returns true if the result was a failure. */
export function failed<T>(res: Result<T>, what: string, retry?: () => void): res is { ok: false; error: Err } {
  if (res.ok) return false;
  if (res.error.code === 'generation') app.mustReload = true;
  app.error = { text: `${what} ${describe(res.error)}`, retry };
  return true;
}

/** A read that rejects means the browser could not open or read its storage; say so and offer a reload. */
export function readFailed(): void {
  app.error = {
    text: t('error.unreadable'),
    retry: () => location.reload(),
  };
}

// ---------------------------------------------------------------- lookups

export function clientOf(id: Id): Client | undefined {
  return app.clients.find((c) => c.id === id);
}
export function projectOf(id: Id | null): Project | undefined {
  return id ? app.projects.find((p) => p.id === id) : undefined;
}
export function nameOf(e: { clientId: Id; projectId: Id | null }): string {
  const c = clientOf(e.clientId)?.name ?? t('timer.unknownClient');
  const p = projectOf(e.projectId)?.name;
  return p ? `${c}, ${p}` : c;
}
export function isRunning(e: TimeEntry): boolean {
  return timerState(e) === 'running';
}
export function isLongRun(e: TimeEntry, now: number): boolean {
  const last = e.segments[e.segments.length - 1];
  return !!last && last.end === null && now - last.start > LONG_RUN_MS;
}
/** Seconds tracked in entries that started today, including what is live. */
export function todaySeconds(now: number): number {
  const today = toLocalDate(now);
  let s = app.todayStopped;
  for (const e of app.active) if (toLocalDate(e.startedAt) === today) s += liveSeconds(e, now);
  return s;
}

// ---------------------------------------------------------------- timer commands

async function askToPersist(): Promise<void> {
  // Ask the browser not to evict our data. Asked on a user gesture; the answer is shown in Settings.
  if (app.backup?.persisted || !navigator.storage?.persist) return;
  try {
    const granted = await navigator.storage.persist();
    await repo().setPersisted(granted);
  } catch {
    /* The request is best-effort. */
  }
}

export function nextColor(): number {
  const used = app.clients.map((c) => c.color);
  for (let i = 0; i < PALETTE_SIZE; i++) if (!used.includes(i)) return i;
  return app.clients.length % PALETTE_SIZE;
}

/** Start a timer from a choice in the start field, creating the client or project first if it is new. */
export async function startFrom(choice: Suggestion): Promise<void> {
  if (app.starting || app.mustReload) return;
  const at = Date.now();
  app.starting = true;
  try {
    const r = repo();
    let clientId: Id;
    let projectId: Id | null = null;
    if (choice.kind === 'new-client') {
      const res = await r.saveClient({ id: newId(), name: choice.name, color: nextColor() }, null);
      if (failed(res, t('unsaved.client', { name: choice.name }))) return;
      clientId = res.value.id;
    } else if (choice.kind === 'new-project') {
      const res = await r.saveProject({ id: newId(), clientId: choice.clientId, name: choice.name }, null);
      if (failed(res, t('unsaved.project', { name: choice.name }))) return;
      clientId = choice.clientId;
      projectId = res.value.id;
    } else {
      clientId = choice.clientId;
      projectId = choice.projectId;
    }
    const id = newId();
    const res = await r.startTimer({ id, clientId, projectId, at });
    if (failed(res, t('unsaved.timer'), () => void startFrom(choice))) return;
    app.noteFor = id;
    await refresh();
    void askToPersist();
  } finally {
    app.starting = false;
  }
}

async function command(id: Id, what: string, run: (r: Repo, at: number) => Promise<Result<TimeEntry>>): Promise<TimeEntry | null> {
  if (app.busy[id] || app.mustReload) return null;
  const at = Date.now();
  app.busy[id] = true;
  try {
    const res = await run(repo(), at);
    if (failed(res, what, () => void command(id, what, (r) => run(r, at)))) return null;
    await refresh();
    return res.value;
  } finally {
    delete app.busy[id];
  }
}

/** The rev this tab last saw for an active timer: commands are refused as stale if it has moved on. */
function seenRev(id: Id): number | undefined {
  return app.active.find((e) => e.id === id)?.rev;
}

export async function pause(id: Id): Promise<TimeEntry | null> {
  const rev = seenRev(id);
  if (rev === undefined) return null;
  return command(id, t('unsaved.pause'), (r, at) => r.pauseTimer(id, rev, at));
}
export async function resume(id: Id): Promise<TimeEntry | null> {
  const rev = seenRev(id);
  if (rev === undefined) return null;
  return command(id, t('unsaved.resume'), (r, at) => r.resumeTimer(id, rev, at));
}

export async function stop(id: Id): Promise<void> {
  const before = app.active.find((e) => e.id === id);
  if (!before) return;
  const wasRunning = isRunning(before);
  const label = nameOf(before);
  const stopped = await command(id, t('unsaved.stop'), (r, at) => r.stopTimer(id, before.rev, at));
  if (!stopped) return;
  toast(t('timer.stopped', { name: label, time: hm(entrySeconds(stopped) * 1000) }), {
    actionLabel: t('app.undo'),
    action: () => {
      void (async () => {
        const res = await repo().reopenTimer(id, stopped.rev, wasRunning);
        if (!failed(res, t('unsaved.undoStop'))) await refresh();
      })();
    },
  });
}

export async function pauseAll(): Promise<void> {
  const at = Date.now();
  const running = app.active.filter(isRunning);
  for (const e of running) {
    const res = await repo().pauseTimer(e.id, e.rev, at);
    if (failed(res, t('unsaved.pauseNamed', { name: nameOf(e) }))) break;
  }
  await refresh();
  // The rows show it; only a screen reader needs telling.
  if (running.length) announce(t('timer.pausedMany', { count: running.length }));
}

export async function resumeAll(): Promise<void> {
  const at = Date.now();
  const paused = app.active.filter((e) => !isRunning(e));
  for (const e of paused) {
    const res = await repo().resumeTimer(e.id, e.rev, at);
    if (failed(res, t('unsaved.resumeNamed', { name: nameOf(e) }))) break;
  }
  await refresh();
  if (paused.length) announce(t('timer.resumedMany', { count: paused.length }));
}

export async function setNote(id: Id, text: string): Promise<void> {
  const e = app.active.find((x) => x.id === id);
  if (!e) return;
  const res = await repo().updateEntry(id, e.rev, { description: text });
  if (!failed(res, t('unsaved.note'), () => void setNote(id, text))) await refresh();
}

/** Run a write, report a failure in the banner, refresh shared state on success. */
export async function run<T>(what: string, op: (r: Repo) => Promise<Result<T>>): Promise<T | null> {
  if (app.mustReload) return null;
  const res = await op(repo());
  if (failed(res, what)) return null;
  await refresh();
  return res.value;
}
