// Calendar dates and local-day rules (D11). Pure: every instant is a parameter.
// Local-day functions use the device's time zone through Date's local getters, which is the
// rule the app uses everywhere ("an entry belongs to the local day on which it started").
// LocalDate arithmetic itself is zone-free (done on UTC fields).

import type { LocalDate, Ms, WeekStart } from './types';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MINUTE = 60_000;
const DAY = 86_400_000;

export interface YMD {
  y: number;
  m: number; // 1-12
  d: number;
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

export function formatYMD(y: number, m: number, d: number): LocalDate {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** Parses 'YYYY-MM-DD' and rejects impossible dates such as 2026-02-30. */
export function parseLocalDate(s: unknown): YMD | null {
  if (typeof s !== 'string') return null;
  const m = DATE_RE.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return null;
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return { y, m: mo, d };
}

export function isLocalDate(s: unknown): s is LocalDate {
  return parseLocalDate(s) !== null;
}

function mustParse(date: LocalDate): YMD {
  const p = parseLocalDate(date);
  if (!p) throw new RangeError(`Not a LocalDate: ${String(date)}`);
  return p;
}

/** The local calendar day (device zone) that contains the instant. */
export function toLocalDate(ms: Ms): LocalDate {
  const d = new Date(ms);
  return formatYMD(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** First instant of the local day. If midnight does not exist (DST gap at 00:00) it is the first instant that does. */
export function localDayStart(date: LocalDate): Ms {
  const { y, m, d } = mustParse(date);
  const t = new Date(y, m - 1, d, 0, 0, 0, 0);
  // Years 0-99 are mapped to 1900+ by the Date constructor.
  if (y < 100) t.setFullYear(y);
  return t.getTime();
}

export function addDays(date: LocalDate, n: number): LocalDate {
  const { y, m, d } = mustParse(date);
  const t = new Date(Date.UTC(y, m - 1, d) + n * DAY);
  return formatYMD(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function addMonths(date: LocalDate, n: number): LocalDate {
  const { y, m, d } = mustParse(date);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12 + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return formatYMD(ny, nm, Math.min(d, last));
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  const pa = mustParse(a);
  const pb = mustParse(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / DAY);
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(date: LocalDate): number {
  const { y, m, d } = mustParse(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function weekStartOf(date: LocalDate, weekStart: WeekStart): LocalDate {
  const back = (dayOfWeek(date) - weekStart + 7) % 7;
  return addDays(date, -back);
}

export function monthStartOf(date: LocalDate): LocalDate {
  const { y, m } = mustParse(date);
  return formatYMD(y, m, 1);
}

export type Period = 'day' | 'week' | 'month';

export function periodStart(date: LocalDate, period: Period, weekStart: WeekStart): LocalDate {
  if (period === 'day') return date;
  if (period === 'week') return weekStartOf(date, weekStart);
  return monthStartOf(date);
}

/** The inclusive local-date range of the period containing `date`. */
export function periodRange(date: LocalDate, period: Period, weekStart: WeekStart): { from: LocalDate; to: LocalDate } {
  const from = periodStart(date, period, weekStart);
  if (period === 'day') return { from, to: from };
  if (period === 'week') return { from, to: addDays(from, 6) };
  return { from, to: addDays(addMonths(from, 1), -1) };
}

/** Instants [start, end) covering local days from..to inclusive. */
export function localRangeBounds(from: LocalDate, to: LocalDate): { start: Ms; end: Ms } {
  return { start: localDayStart(from), end: localDayStart(addDays(to, 1)) };
}

/** Parses 'H:MM' or 'HH:MM' (24-hour) to minutes after midnight. */
export function parseTimeOfDay(s: string): number | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function wallMatches(t: number, y: number, m: number, d: number, h: number, mi: number): boolean {
  const x = new Date(t);
  return (
    x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d && x.getHours() === h && x.getMinutes() === mi
  );
}

export type WallClockResult = { ok: true; ms: Ms } | { ok: false; reason: 'nonexistent' | 'invalid' };

/**
 * The instant at which the local wall clock reads `minutes` after midnight on `date` (device zone).
 * A time that occurs twice (DST fold) gives the first occurrence; a time that does not exist (DST gap)
 * is rejected (D11).
 */
export function wallClockToMs(date: LocalDate, minutes: number): WallClockResult {
  const p = parseLocalDate(date);
  if (!p || !Number.isInteger(minutes) || minutes < 0 || minutes >= 1440) return { ok: false, reason: 'invalid' };
  const h = Math.floor(minutes / 60);
  const mi = minutes % 60;
  const base = new Date(p.y, p.m - 1, p.d, h, mi, 0, 0);
  if (p.y < 100) base.setFullYear(p.y);
  let t = base.getTime();
  if (!wallMatches(t, p.y, p.m, p.d, h, mi)) return { ok: false, reason: 'nonexistent' };
  // Every real UTC offset change is a multiple of 15 minutes and at most 3 hours: look back for an earlier
  // instant with the same wall-clock reading and keep the earliest.
  for (let back = 15; back <= 180; back += 15) {
    const c = base.getTime() - back * MINUTE;
    if (wallMatches(c, p.y, p.m, p.d, h, mi)) t = c;
  }
  return { ok: true, ms: t };
}

export type ManualSpanResult =
  | { ok: true; start: Ms; end: Ms; nextDay: boolean }
  | { ok: false; issue: string };

/**
 * A manual entry from a date, a start time and either an end time or a duration in minutes.
 * An end at or before the start means the next day ("01:00 (+1 day)").
 */
export function manualSpan(
  date: LocalDate,
  startMinutes: number,
  end: { time: number } | { minutes: number },
): ManualSpanResult {
  const s = wallClockToMs(date, startMinutes);
  if (!s.ok) {
    return {
      ok: false,
      issue: s.reason === 'nonexistent' ? 'The start time does not exist on that day (clock change).' : 'Invalid start.',
    };
  }
  if ('minutes' in end) {
    if (!Number.isInteger(end.minutes) || end.minutes <= 0) return { ok: false, issue: 'Duration must be positive.' };
    const e = s.ms + end.minutes * MINUTE;
    return { ok: true, start: s.ms, end: e, nextDay: toLocalDate(e) !== date };
  }
  const nextDay = end.time <= startMinutes;
  const endDate = nextDay ? addDays(date, 1) : date;
  const e = wallClockToMs(endDate, end.time);
  if (!e.ok) {
    return {
      ok: false,
      issue: e.reason === 'nonexistent' ? 'The end time does not exist on that day (clock change).' : 'Invalid end.',
    };
  }
  if (e.ms < s.ms) return { ok: false, issue: 'The end is before the start.' };
  return { ok: true, start: s.ms, end: e.ms, nextDay };
}

/** ISO 8601 with the device's offset, to the second: 2026-12-13T10:42:05+01:00. */
export function isoWithOffset(ms: Ms): string {
  const d = new Date(ms);
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return (
    `${formatYMD(d.getFullYear(), d.getMonth() + 1, d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:` +
    `${pad(d.getSeconds())}${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`
  );
}

/** Minutes after local midnight of the instant's own local day. */
export function minutesOfDay(ms: Ms): number {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}
