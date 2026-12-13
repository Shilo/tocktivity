// Local-day and DST rules (D11). The time zone is set per block through process.env.TZ, which Node applies
// at runtime (tzset), before any Date is used in that block. Run as usual: `npx vitest run src/lib`.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  addDays,
  addMonths,
  dayOfWeek,
  daysBetween,
  isoWithOffset,
  localDayStart,
  localRangeBounds,
  manualSpan,
  parseLocalDate,
  parseTimeOfDay,
  periodRange,
  toLocalDate,
  wallClockToMs,
  weekStartOf,
} from './dates';

declare const process: { env: Record<string, string | undefined> };

const H = 3_600_000;
const hm = (h: number, m = 0) => h * 60 + m;
const originalTZ = process.env.TZ;
afterAll(() => {
  process.env.TZ = originalTZ;
});

function inZone(tz: string, body: () => void) {
  describe(tz, () => {
    beforeAll(() => {
      process.env.TZ = tz;
    });
    body();
  });
}

describe('zone-free calendar arithmetic', () => {
  test('parseLocalDate rejects impossible and malformed dates', () => {
    expect(parseLocalDate('2026-02-28')).toEqual({ y: 2026, m: 2, d: 28 });
    expect(parseLocalDate('2028-02-29')).not.toBeNull();
    expect(parseLocalDate('2026-02-29')).toBeNull();
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate('2026-1-01')).toBeNull();
    expect(parseLocalDate('2026-13-01')).toBeNull();
    expect(parseLocalDate(20260101)).toBeNull();
  });
  test('addDays, addMonths, daysBetween', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 2)).toBe('2027-02-15');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });
  test('weeks start on Sunday, Monday or Saturday', () => {
    expect(dayOfWeek('2026-12-13')).toBe(0); // a Sunday
    expect(weekStartOf('2026-12-13', 1)).toBe('2026-12-07');
    expect(weekStartOf('2026-12-13', 0)).toBe('2026-12-13');
    expect(weekStartOf('2026-12-13', 6)).toBe('2026-12-12');
    expect(periodRange('2028-02-10', 'month', 1)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(periodRange('2026-12-13', 'week', 1)).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });
  test('parseTimeOfDay', () => {
    expect(parseTimeOfDay('9:05')).toBe(545);
    expect(parseTimeOfDay('23:59')).toBe(1439);
    expect(parseTimeOfDay('24:00')).toBeNull();
    expect(parseTimeOfDay('7')).toBeNull();
  });
});

inZone('Europe/Berlin', () => {
  test('a clock-change day in spring has 23 hours, in autumn 25', () => {
    expect(localDayStart('2026-03-30') - localDayStart('2026-03-29')).toBe(23 * H);
    expect(localDayStart('2026-10-26') - localDayStart('2026-10-25')).toBe(25 * H);
    const b = localRangeBounds('2026-10-25', '2026-10-25');
    expect(b.end - b.start).toBe(25 * H);
  });

  test('gap: 02:30 on 29 March does not exist and is rejected', () => {
    expect(wallClockToMs('2026-03-29', hm(2, 30))).toEqual({ ok: false, reason: 'nonexistent' });
    expect(wallClockToMs('2026-03-29', hm(2, 0))).toEqual({ ok: false, reason: 'nonexistent' });
    expect(wallClockToMs('2026-03-29', hm(3, 0))).toEqual({ ok: true, ms: Date.UTC(2026, 2, 29, 1, 0) });
    expect(wallClockToMs('2026-03-29', hm(1, 59))).toEqual({ ok: true, ms: Date.UTC(2026, 2, 29, 0, 59) });
    const r = manualSpan('2026-03-29', hm(2, 30), { time: hm(4, 0) });
    expect(r.ok).toBe(false);
    const e = manualSpan('2026-03-29', hm(1, 0), { time: hm(2, 15) });
    expect(e.ok).toBe(false);
  });

  test('fold: 02:30 on 25 October occurs twice and the first occurrence is taken', () => {
    expect(wallClockToMs('2026-10-25', hm(2, 30))).toEqual({ ok: true, ms: Date.UTC(2026, 9, 25, 0, 30) }); // CEST
    expect(wallClockToMs('2026-10-25', hm(2, 0))).toEqual({ ok: true, ms: Date.UTC(2026, 9, 25, 0, 0) });
    expect(wallClockToMs('2026-10-25', hm(3, 0))).toEqual({ ok: true, ms: Date.UTC(2026, 9, 25, 2, 0) }); // CET
  });

  test('manual spans across the clock change measure real time', () => {
    const autumn = manualSpan('2026-10-25', hm(1, 0), { time: hm(4, 0) });
    expect(autumn.ok && autumn.end - autumn.start).toBe(4 * H);
    const spring = manualSpan('2026-03-29', hm(1, 0), { time: hm(4, 0) });
    expect(spring.ok && spring.end - spring.start).toBe(2 * H);
  });

  test('22:00 → 01:00 is next-day night work of three hours, on the start day', () => {
    const r = manualSpan('2026-11-30', hm(22), { time: hm(1) });
    expect(r).toEqual({ ok: true, start: Date.UTC(2026, 10, 30, 21), end: Date.UTC(2026, 11, 1, 0), nextDay: true });
    if (!r.ok) throw new Error();
    expect(toLocalDate(r.start)).toBe('2026-11-30');
    expect(toLocalDate(r.end)).toBe('2026-12-01');
  });

  test('an end equal to the start is the next day (24 h)', () => {
    const r = manualSpan('2026-11-30', hm(9), { time: hm(9) });
    expect(r.ok && r.end - r.start).toBe(24 * H);
  });

  test('duration input', () => {
    const r = manualSpan('2026-11-30', hm(23, 30), { minutes: 90 });
    expect(r).toEqual({ ok: true, start: Date.UTC(2026, 10, 30, 22, 30), end: Date.UTC(2026, 11, 1, 0, 0), nextDay: true });
    expect(manualSpan('2026-11-30', hm(9), { minutes: 0 }).ok).toBe(false);
  });

  test('local day of an instant and ISO with offset', () => {
    expect(toLocalDate(Date.UTC(2026, 10, 30, 23, 30))).toBe('2026-12-01');
    expect(isoWithOffset(Date.UTC(2026, 6, 1, 10, 0, 5, 999))).toBe('2026-07-01T12:00:05+02:00');
    expect(isoWithOffset(Date.UTC(2026, 0, 1, 10, 0))).toBe('2026-01-01T11:00:00+01:00');
  });
});

inZone('America/New_York', () => {
  test('gap: 02:30 on 8 March does not exist', () => {
    expect(wallClockToMs('2026-03-08', hm(2, 30))).toEqual({ ok: false, reason: 'nonexistent' });
    expect(wallClockToMs('2026-03-08', hm(3, 0))).toEqual({ ok: true, ms: Date.UTC(2026, 2, 8, 7, 0) });
    expect(localDayStart('2026-03-09') - localDayStart('2026-03-08')).toBe(23 * H);
  });

  test('fold: 01:30 on 1 November takes the first (EDT) occurrence', () => {
    expect(wallClockToMs('2026-11-01', hm(1, 30))).toEqual({ ok: true, ms: Date.UTC(2026, 10, 1, 5, 30) });
    expect(localDayStart('2026-11-02') - localDayStart('2026-11-01')).toBe(25 * H);
  });

  test('a span over the fold counts the repeated hour', () => {
    const r = manualSpan('2026-11-01', hm(0, 30), { time: hm(2, 30) });
    expect(r.ok && r.end - r.start).toBe(3 * H);
    const d = manualSpan('2026-11-01', hm(1, 30), { minutes: 60 });
    expect(d).toEqual({ ok: true, start: Date.UTC(2026, 10, 1, 5, 30), end: Date.UTC(2026, 10, 1, 6, 30), nextDay: false });
  });

  test('ISO offsets', () => {
    expect(isoWithOffset(Date.UTC(2026, 0, 15, 17, 0))).toBe('2026-01-15T12:00:00-05:00');
    expect(isoWithOffset(Date.UTC(2026, 6, 15, 16, 0))).toBe('2026-07-15T12:00:00-04:00');
  });
});

inZone('Asia/Kolkata', () => {
  test('half-hour offsets', () => {
    expect(wallClockToMs('2026-06-01', hm(9))).toEqual({ ok: true, ms: Date.UTC(2026, 5, 1, 3, 30) });
    expect(isoWithOffset(Date.UTC(2026, 5, 1, 3, 30))).toBe('2026-06-01T09:00:00+05:30');
  });
});
