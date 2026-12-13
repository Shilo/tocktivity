import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  buildEntryRecord,
  closedMs,
  elapsedMs,
  entrySeconds,
  formatDuration,
  liveSeconds,
  pauseShape,
  periodTotals,
  reopenShape,
  resumeShape,
  stopShape,
  timerState,
  validateSegments,
  type TimerShape,
  type Transition,
} from './time';

declare const process: { env: Record<string, string | undefined> };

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
const T0 = Date.UTC(2026, 11, 1, 9, 0);

function apply(s: TimerShape, t: Transition): TimerShape {
  return t.kind === 'next' ? t.value : s;
}

/** An independent model of the D1 rules: accumulated time, open start, last end, segment count. */
class Model {
  state: 'running' | 'paused' | 'stopped' = 'running';
  acc = 0;
  openStart: number;
  lastEnd: number | null = null;
  segs = 1;
  stoppedAt: number | null = null;
  constructor(at: number) {
    this.openStart = at;
  }
  pause(at: number) {
    if (this.state !== 'running') return;
    const end = Math.max(this.openStart, at);
    this.acc += end - this.openStart;
    this.lastEnd = end;
    this.state = 'paused';
  }
  resume(at: number): boolean {
    if (this.state === 'stopped') return false;
    if (this.state === 'running') return true;
    this.openStart = Math.max(at, this.lastEnd ?? at);
    this.segs++;
    this.state = 'running';
    return true;
  }
  stop(at: number) {
    if (this.state === 'stopped') return;
    if (this.state === 'running') {
      this.pause(at);
      this.stoppedAt = this.lastEnd;
    } else this.stoppedAt = Math.max(at, this.lastEnd ?? at);
    this.state = 'stopped';
  }
  elapsed(now: number) {
    return this.acc + (this.state === 'running' ? Math.max(0, now - this.openStart) : 0);
  }
}

function checkInvariants(s: TimerShape): void {
  const segs = s.segments;
  expect(segs.length).toBeGreaterThan(0);
  segs.forEach((seg, i) => {
    if (seg.end !== null) expect(seg.end).toBeGreaterThanOrEqual(seg.start);
    else expect(i).toBe(segs.length - 1);
    if (i > 0) expect(seg.start).toBeGreaterThanOrEqual(segs[i - 1]!.end!);
  });
  if (s.stoppedAt !== null) {
    expect(segs[segs.length - 1]!.end).not.toBeNull();
    expect(s.stoppedAt).toBeGreaterThanOrEqual(segs[segs.length - 1]!.end!);
  }
}

describe('prop_timer_sequences (pure)', () => {
  test('random commands with random and backwards `at` keep segments valid and match the model', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const rnd = mulberry32(seed);
      let at = T0;
      let shape: TimerShape = { segments: [{ start: at, end: null }], stoppedAt: null };
      const model = new Model(at);
      for (let step = 0; step < 40; step++) {
        // Mostly forward, sometimes a backwards clock step of up to 10 minutes.
        at += rnd() < 0.2 ? -Math.floor(rnd() * 10 * MIN) : Math.floor(rnd() * 30 * MIN);
        const op = Math.floor(rnd() * 3);
        if (op === 0) {
          shape = apply(shape, pauseShape(shape, at));
          model.pause(at);
        } else if (op === 1) {
          const t = resumeShape(shape, at);
          const okModel = model.resume(at);
          expect(t.kind === 'invalid').toBe(!okModel);
          shape = apply(shape, t);
        } else if (rnd() < 0.3) {
          shape = apply(shape, stopShape(shape, at));
          model.stop(at);
        }
        checkInvariants(shape);
        expect(timerState(shape)).toBe(model.state);
        expect(shape.segments.length).toBe(model.segs);
        expect(closedMs(shape.segments)).toBe(model.acc);
        expect(shape.stoppedAt).toBe(model.stoppedAt);
        const now = at + Math.floor(rnd() * 2 * 60 * MIN) - 30 * MIN;
        const el = elapsedMs(shape.segments, now);
        expect(el).toBe(model.elapsed(now));
        expect(el).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('prop_commands_idempotent (pure)', () => {
  test('any command applied twice equals applying it once', () => {
    const cmds = [pauseShape, resumeShape, stopShape];
    for (let seed = 1; seed <= 300; seed++) {
      const rnd = mulberry32(seed * 7);
      let at = T0;
      let shape: TimerShape = { segments: [{ start: at, end: null }], stoppedAt: null };
      for (let i = 0; i < 10; i++) {
        at += Math.floor(rnd() * 20 * MIN) - 3 * MIN;
        shape = apply(shape, cmds[Math.floor(rnd() * 2)]!(shape, at));
      }
      for (const cmd of cmds) {
        const at2 = at + Math.floor(rnd() * 10 * MIN) - 5 * MIN;
        const once = apply(shape, cmd(shape, at2));
        const twice = cmd(once, at2 + Math.floor(rnd() * MIN));
        expect(twice.kind === 'same' || twice.kind === 'invalid').toBe(true);
        expect(apply(once, twice)).toEqual(once);
      }
    }
  });
});

describe('clock steps backwards', () => {
  test('resume_after_backwards_clock_no_overlap', () => {
    let s: TimerShape = { segments: [{ start: T0, end: null }], stoppedAt: null };
    s = apply(s, pauseShape(s, T0 + 60 * MIN)); // paused at 10:00
    s = apply(s, resumeShape(s, T0 + 58 * MIN)); // clock stepped back: "09:58"
    expect(s.segments).toEqual([
      { start: T0, end: T0 + 60 * MIN },
      { start: T0 + 60 * MIN, end: null },
    ]);
    checkInvariants(s);
  });

  test('stop_while_paused_adds_zero_and_not_before_last_end', () => {
    let s: TimerShape = { segments: [{ start: T0, end: null }], stoppedAt: null };
    s = apply(s, pauseShape(s, T0 + 30 * MIN));
    const before = closedMs(s.segments);
    const stoppedEarly = apply(s, stopShape(s, T0 + 10 * MIN)); // clock behind the pause
    expect(closedMs(stoppedEarly.segments)).toBe(before);
    expect(stoppedEarly.stoppedAt).toBe(T0 + 30 * MIN);
    const stoppedLate = apply(s, stopShape(s, T0 + 90 * MIN));
    expect(closedMs(stoppedLate.segments)).toBe(before);
    expect(stoppedLate.stoppedAt).toBe(T0 + 90 * MIN);
  });

  test('pause and stop never end a segment before its start', () => {
    const s: TimerShape = { segments: [{ start: T0, end: null }], stoppedAt: null };
    expect(apply(s, pauseShape(s, T0 - MIN)).segments[0]).toEqual({ start: T0, end: T0 });
    expect(apply(s, stopShape(s, T0 - MIN))).toEqual({ segments: [{ start: T0, end: T0 }], stoppedAt: T0 });
  });

  test('a running timer with its start in the future shows 0, never negative', () => {
    expect(elapsedMs([{ start: T0, end: null }], T0 - 5 * MIN)).toBe(0);
  });
});

describe('transitions', () => {
  test('resume on a stopped entry is invalid', () => {
    expect(resumeShape({ segments: [{ start: T0, end: T0 + MIN }], stoppedAt: T0 + MIN }, T0 + 2 * MIN).kind).toBe('invalid');
  });
  test('reopen restores running or paused', () => {
    const stopped: TimerShape = { segments: [{ start: T0, end: T0 + MIN }], stoppedAt: T0 + MIN };
    // The stop instant stays as a floor: a later stop at a rolled-back clock cannot cut the stopped span.
    expect(apply(stopped, reopenShape(stopped, true))).toEqual({
      segments: [{ start: T0, end: T0 + MIN }, { start: T0 + MIN, end: null }],
      stoppedAt: null,
    });
    const again = apply(stopped, reopenShape(stopped, true));
    expect(closedMs(apply(again, stopShape(again, T0 - 10 * MIN)).segments)).toBe(MIN);
    expect(apply(stopped, reopenShape(stopped, false))).toEqual({ segments: [{ start: T0, end: T0 + MIN }], stoppedAt: null });
    expect(reopenShape({ segments: [{ start: T0, end: null }], stoppedAt: null }, true).kind).toBe('invalid');
  });
});

describe('seconds', () => {
  test('entrySeconds floors the sum of closed milliseconds', () => {
    expect(entrySeconds({ segments: [{ start: 0, end: 999 }, { start: 1000, end: 2001 }] })).toBe(2); // 2000 ms
    expect(entrySeconds({ segments: [{ start: 0, end: 999 }] })).toBe(0);
  });
  test('liveSeconds counts an open segment up to now', () => {
    expect(liveSeconds({ segments: [{ start: 0, end: 1000 }, { start: 2000, end: null }] }, 10_500)).toBe(9);
  });
});

describe('validateSegments', () => {
  const now = T0 + 600 * MIN;
  test('accepts ordered, touching spans', () => {
    expect(validateSegments([{ start: T0, end: T0 + MIN }, { start: T0 + MIN, end: T0 + 2 * MIN }], { active: false, now })).toEqual([]);
  });
  test.each([
    ['empty', [], false],
    ['end before start', [{ start: T0, end: T0 - 1 }], false],
    ['overlap', [{ start: T0, end: T0 + 2 * MIN }, { start: T0 + MIN, end: T0 + 3 * MIN }], false],
    ['open not last', [{ start: T0, end: null }, { start: T0 + MIN, end: T0 + 2 * MIN }], true],
    ['open on stopped', [{ start: T0, end: null }], false],
    ['future end', [{ start: T0, end: now + 1 }], false],
    ['non-integer', [{ start: T0 + 0.5, end: T0 + MIN }], false],
    // eslint-disable-next-line no-sparse-arrays
    ['a hole', [{ start: T0, end: T0 + MIN }, , { start: T0 + 2 * MIN, end: T0 + 3 * MIN }], false],
  ] as const)('rejects %s', (_name, segs, active) => {
    expect(validateSegments(segs as never, { active, now }).length).toBeGreaterThan(0);
  });
});

test('formatDuration', () => {
  expect(formatDuration(0)).toBe('0:00');
  expect(formatDuration(59)).toBe('0:00');
  expect(formatDuration(65)).toBe('0:01');
  expect(formatDuration(3600 * 26 + 40 * 60 + 9, true)).toBe('26:40:09');
  expect(formatDuration(-5)).toBe('0:00');
});

test('buildEntryRecord derives startedAt and the sparse keys', () => {
  const base = {
    id: 'e',
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    clientId: 'c',
    projectId: null,
    description: '',
    billable: true,
    rate: null,
    rateSource: 'none' as const,
  };
  const active = buildEntryRecord({ ...base, segments: [{ start: 5, end: null }], stoppedAt: null });
  expect(active.startedAt).toBe(5);
  expect(active.open).toBe(1);
  expect('invoiceId' in active).toBe(false);
  const stopped = buildEntryRecord({ ...base, segments: [{ start: 7, end: 9 }], stoppedAt: 9, invoiceId: 'i' });
  expect('open' in stopped).toBe(false);
  expect(stopped.invoiceId).toBe('i');
  expect(() => buildEntryRecord({ ...base, segments: [], stoppedAt: 1 })).toThrow();
});

describe('periodTotals (Europe/Berlin)', () => {
  const tz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'Europe/Berlin';
  });
  afterAll(() => {
    process.env.TZ = tz;
  });

  test('groups by local start day, a night entry stays on its start day, running entries count live', () => {
    const e = (start: number, end: number | null) => ({ startedAt: start, segments: [{ start, end }] });
    const H = 60 * MIN;
    const entries = [
      e(Date.UTC(2026, 10, 30, 21), Date.UTC(2026, 11, 1, 0)), // 22:00-01:00 local, 30 Nov
      e(Date.UTC(2026, 10, 30, 8), Date.UTC(2026, 10, 30, 9)), // 30 Nov, 1 h
      e(Date.UTC(2026, 10, 30, 23, 30), null), // 00:30 local on 1 Dec, running
    ];
    const now = Date.UTC(2026, 11, 1, 1, 0); // 02:00 local
    const days = periodTotals(entries, now, 'day', 1);
    expect(days).toEqual([
      { key: '2026-12-01', seconds: (1.5 * H) / 1000, count: 1 },
      { key: '2026-11-30', seconds: (4 * H) / 1000, count: 2 },
    ]);
    const months = periodTotals(entries, now, 'month', 1);
    expect(months.map((m) => m.key)).toEqual(['2026-12-01', '2026-11-01']);
    const weeks = periodTotals(entries, now, 'week', 1);
    expect(weeks).toEqual([{ key: '2026-11-30', seconds: (5.5 * H) / 1000, count: 3 }]);
  });
});
