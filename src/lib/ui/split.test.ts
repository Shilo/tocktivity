import { describe, expect, it } from 'vitest';
import { clampSplit, SPLIT_MIN_REM, SPLIT_REST_REM } from './split.svelte';

describe('the divider between the timers and an area', () => {
  const rem = 16;

  it('keeps a width that fits', () => {
    expect(clampSplit(500, 1400, rem)).toBe(500);
  });

  it('never makes the timers narrower than their minimum', () => {
    expect(clampSplit(10, 1400, rem)).toBe(SPLIT_MIN_REM * rem);
    expect(clampSplit(-200, 1400, rem)).toBe(SPLIT_MIN_REM * rem);
  });

  it('always leaves the area its minimum', () => {
    expect(clampSplit(5000, 1400, rem)).toBe(1400 - SPLIT_REST_REM * rem);
  });

  it('gives the timers their minimum when the row cannot hold both', () => {
    expect(clampSplit(600, 500, rem)).toBe(SPLIT_MIN_REM * rem);
  });

  it('returns whole pixels', () => {
    expect(clampSplit(400.6, 1400, rem)).toBe(401);
  });
});
