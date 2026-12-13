// Segments, elapsed time, timer command transitions and duration formatting (D1). Pure.

import { periodStart, toLocalDate, type Period } from './dates';
import type { LocalDate, Ms, Segment, TimeEntry, WeekStart } from './types';

export type TimerState = 'running' | 'paused' | 'stopped';

export interface TimerShape {
  segments: Segment[];
  stoppedAt: Ms | null;
}

export function timerState(e: TimerShape): TimerState {
  if (e.stoppedAt !== null) return 'stopped';
  const last = e.segments[e.segments.length - 1];
  return last && last.end === null ? 'running' : 'paused';
}

/** Σ (end − start) over closed segments, in ms. */
export function closedMs(segments: readonly Segment[]): number {
  let total = 0;
  for (const s of segments) if (s.end !== null) total += s.end - s.start;
  return total;
}

/** Closed segments plus max(0, now − openStart) for an open one. */
export function elapsedMs(segments: readonly Segment[], now: Ms): number {
  let total = 0;
  for (const s of segments) total += s.end === null ? Math.max(0, now - s.start) : s.end - s.start;
  return total;
}

/** Billable seconds of a stopped entry: floor(Σ closed ms / 1000) — the figure History shows. */
export function entrySeconds(e: { segments: readonly Segment[] }): number {
  return Math.floor(closedMs(e.segments) / 1000);
}

/** Seconds as shown live: running entries count their elapsed time up to `now`, never 0. */
export function liveSeconds(e: { segments: readonly Segment[] }, now: Ms): number {
  return Math.floor(elapsedMs(e.segments, now) / 1000);
}

/** Last closed end, or null when there is none. */
export function lastEnd(segments: readonly Segment[]): Ms | null {
  for (let i = segments.length - 1; i >= 0; i--) {
    const s = segments[i]!;
    if (s.end !== null) return s.end;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Command transitions. Each returns the next shape, "same" (idempotent no-op) or "invalid".

export type Transition = { kind: 'same' } | { kind: 'next'; value: TimerShape } | { kind: 'invalid'; issue: string };

const same: Transition = { kind: 'same' };

function copySegments(segments: readonly Segment[]): Segment[] {
  return segments.map((s) => ({ start: s.start, end: s.end }));
}

/** Close the open segment at max(start, at). Paused or stopped: no change. */
export function pauseShape(e: TimerShape, at: Ms): Transition {
  if (timerState(e) !== 'running') return same;
  const segs = copySegments(e.segments);
  const last = segs[segs.length - 1]!;
  last.end = Math.max(last.start, at);
  return { kind: 'next', value: { segments: segs, stoppedAt: null } };
}

/** Append {start: max(at, lastEnd), end: null}. Running: no change; stopped: invalid. */
export function resumeShape(e: TimerShape, at: Ms): Transition {
  const st = timerState(e);
  if (st === 'stopped') return { kind: 'invalid', issue: 'A stopped entry cannot be resumed.' };
  if (st === 'running') return same;
  const segs = copySegments(e.segments);
  const le = lastEnd(segs);
  segs.push({ start: le === null ? at : Math.max(at, le), end: null });
  return { kind: 'next', value: { segments: segs, stoppedAt: null } };
}

/** Running: close at max(start, at), stoppedAt = that end. Paused: stoppedAt = max(at, lastEnd). Stopped: no change. */
export function stopShape(e: TimerShape, at: Ms): Transition {
  const st = timerState(e);
  if (st === 'stopped') return same;
  const segs = copySegments(e.segments);
  if (st === 'running') {
    const last = segs[segs.length - 1]!;
    last.end = Math.max(last.start, at);
    return { kind: 'next', value: { segments: segs, stoppedAt: last.end } };
  }
  const le = lastEnd(segs);
  return { kind: 'next', value: { segments: segs, stoppedAt: le === null ? at : Math.max(at, le) } };
}

/**
 * Undo of Stop: clear stoppedAt; when it was running, continue from the stop instant with a new open
 * segment. The elapsed time is the same as before the stop, and the stopped span keeps its end as a
 * floor, so a later stop at a rolled-back clock cannot shorten it.
 */
export function reopenShape(e: TimerShape, wasRunning: boolean): Transition {
  if (e.stoppedAt === null) return { kind: 'invalid', issue: 'The entry is not stopped.' };
  const segs = copySegments(e.segments);
  if (wasRunning) {
    const last = segs[segs.length - 1];
    if (!last || last.end === null) return { kind: 'invalid', issue: 'The entry has no closed span.' };
    segs.push({ start: last.end, end: null });
  }
  return { kind: 'next', value: { segments: segs, stoppedAt: null } };
}

/**
 * A fresh entry record with exactly the schema's properties, copied segments and the derived index
 * keys: startedAt = segments[0].start, open = 1 only while stoppedAt is null, invoiceId only when set.
 */
export function buildEntryRecord(e: Omit<TimeEntry, 'startedAt' | 'open'>): TimeEntry {
  const segments = e.segments.map((s) => ({ start: Number(s.start), end: s.end === null ? null : Number(s.end) }));
  const first = segments[0];
  if (!first) throw new Error('An entry needs at least one segment');
  const rec: TimeEntry = {
    id: e.id,
    rev: e.rev,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    clientId: e.clientId,
    projectId: e.projectId,
    description: e.description,
    segments,
    startedAt: first.start,
    stoppedAt: e.stoppedAt,
    billable: e.billable,
    rate: e.rate,
    rateSource: e.rateSource,
  };
  if (e.stoppedAt === null) rec.open = 1;
  if (e.invoiceId !== undefined) rec.invoiceId = e.invoiceId;
  // The undo marker belongs to one rev: any later write (which bumps rev) drops it.
  const u = e.stopUndo;
  if (u && u.rev === e.rev && e.stoppedAt !== null) rec.stopUndo = { rev: u.rev, at: u.at, wasRunning: u.wasRunning };
  return rec;
}

// ---------------------------------------------------------------------------
// Validation

/**
 * Issues with a segment list: at least one segment, integer instants, end >= start, ordered and
 * non-overlapping (touching is fine), only the last may be open and only on an active entry,
 * and nothing after `now`.
 */
export function validateSegments(segments: readonly Segment[], opts: { active: boolean; now: Ms }): string[] {
  const issues: string[] = [];
  if (!Array.isArray(segments) || segments.length === 0) return ['An entry needs at least one time span.'];
  let prevEnd: number | null = null;
  // An index loop, not forEach: a sparse array's holes must be reported, not skipped.
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const n = i + 1;
    if (!s || typeof s !== 'object' || !Number.isSafeInteger(s.start) || (s.end !== null && !Number.isSafeInteger(s.end))) {
      issues.push(`Span ${n} has an invalid time.`);
      prevEnd = null; // already invalid; do not compare the next span against it
      continue;
    }
    if (s.end === null) {
      if (i !== segments.length - 1) issues.push(`Only the last span may be open (span ${n}).`);
      if (!opts.active) issues.push('A stopped entry cannot have an open span.');
    } else {
      if (s.end < s.start) issues.push(`Span ${n} ends before it starts.`);
      if (s.end > opts.now) issues.push(`Span ${n} ends in the future.`);
    }
    if (s.start > opts.now) issues.push(`Span ${n} starts in the future.`);
    if (prevEnd !== null && s.start < prevEnd) issues.push(`Span ${n} overlaps the span before it.`);
    prevEnd = s.end ?? Number.POSITIVE_INFINITY;
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Formatting

/** h:mm (or h:mm:ss), floored, hours unbounded: 0:00, 1:05, 26:40:09. */
export function formatDuration(seconds: number, withSeconds = false): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  return withSeconds ? `${h}:${mm}:${String(sec).padStart(2, '0')}` : `${h}:${mm}`;
}

// ---------------------------------------------------------------------------
// History totals

export interface PeriodTotal {
  /** First local date of the period (the day itself, the week start, or the 1st of the month). */
  key: LocalDate;
  seconds: number;
  count: number;
}

/**
 * Totals grouped by the local day, week or month in which each entry started (D11). A period's total
 * is the sum of its rows' seconds, so the sheet adds up. Running entries count their live elapsed
 * time at the sampled `now`. Newest period first.
 */
export function periodTotals(
  entries: readonly Pick<TimeEntry, 'segments' | 'startedAt'>[],
  now: Ms,
  period: Period,
  weekStart: WeekStart,
): PeriodTotal[] {
  const map = new Map<LocalDate, PeriodTotal>();
  for (const e of entries) {
    const key = periodStart(toLocalDate(e.startedAt), period, weekStart);
    let t = map.get(key);
    if (!t) {
      t = { key, seconds: 0, count: 0 };
      map.set(key, t);
    }
    t.seconds += liveSeconds(e, now);
    t.count += 1;
  }
  return [...map.values()].sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
}
