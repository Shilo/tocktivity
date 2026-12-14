import { describe, expect, it } from 'vitest';
import { fitTimers } from './fit';

const rem = 16;
/** The height a full row takes at a given digit size in a wide pane (see lanes.css). */
function rowHeight(digits: number): number {
  const name = Math.min(28, Math.max(16, digits * 0.36)) * 1.3;
  const pad = Math.min(32, Math.max(8, digits * 0.28));
  return Math.max(digits, name + 28) + 2 * pad + 1;
}

describe('sizing the timers to the window', () => {
  it('draws one timer very large', () => {
    expect(fitTimers(1, 1390, 750, rem)).toEqual({ digits: 128, density: 'full', stacked: false });
  });

  it('caps several timers lower than one', () => {
    expect(fitTimers(2, 1390, 750, rem).digits).toBe(96);
  });

  it('gets smaller as timers are added, never larger', () => {
    let last = Infinity;
    for (let n = 1; n <= 30; n++) {
      const { digits } = fitTimers(n, 1390, 750, rem);
      expect(digits).toBeLessThanOrEqual(last);
      last = digits;
    }
  });

  it('keeps every timer on screen without scrolling up to twelve in a laptop window', () => {
    for (let n = 1; n <= 13; n++) {
      const fit = fitTimers(n, 1390, 750, rem);
      const row = fit.density === 'line' ? 57 : rowHeight(fit.digits);
      expect(row * n, `${n} timers`).toBeLessThanOrEqual(750);
    }
  });

  it('gives each timer one line when there is no room for a note under the name', () => {
    expect(fitTimers(12, 1390, 750, rem).density).toBe('line');
    expect(fitTimers(11, 1390, 750, rem).density).toBe('full');
    expect(fitTimers(8, 1390, 750, rem).density).toBe('full');
  });

  it('never draws digits too small to read', () => {
    expect(fitTimers(60, 1390, 750, rem).digits).toBe(26);
    expect(fitTimers(8, 1390, 750, rem).digits).toBeGreaterThanOrEqual(28);
  });

  it('holds the time to a share of a narrow pane so the name keeps its room', () => {
    expect(fitTimers(1, 600, 680, rem).digits).toBe(128);
    expect(fitTimers(1, 500, 680, rem).digits).toBe(110);
    expect(fitTimers(3, 500, 680, rem).digits).toBe(60);
  });

  it('lets the time take more of a stacked row, where the name has a line of its own', () => {
    expect(fitTimers(1, 366, 680, rem).digits).toBe(88);
    expect(fitTimers(3, 366, 680, rem).digits).toBe(59);
  });

  it('stacks a row in a narrow pane, and never when each timer has one line', () => {
    expect(fitTimers(3, 366, 680, rem).stacked).toBe(true);
    expect(fitTimers(9, 366, 680, rem).stacked).toBe(false);
    expect(fitTimers(3, 600, 680, rem).stacked).toBe(false);
  });

  it('keeps the timers compact beside an open area, however few there are', () => {
    expect(fitTimers(1, 448, 800, rem, true)).toEqual({ digits: 32, density: 'full', stacked: false });
    expect(fitTimers(4, 448, 800, rem, true).digits).toBe(32);
    expect(fitTimers(2, 700, 800, rem, true).digits).toBe(56);
    expect(fitTimers(2, 320, 800, rem, true).stacked).toBe(true);
  });

  it('goes to one line sooner in a narrow pane, where a full row is two lines', () => {
    expect(fitTimers(5, 366, 680, rem).density).toBe('full');
    expect(fitTimers(6, 366, 680, rem).density).toBe('line');
    // Timers without notes are shorter, so more of them keep their full rows.
    expect(fitTimers(6, 366, 680, rem, false, 0).density).toBe('full');
  });

  it('shrinks the digits before it gives up the note line', () => {
    // A small phone with four timers: there is room for names in full if the digits give a little.
    const fit = fitTimers(4, 320, 452, rem, false, 3);
    expect(fit).toMatchObject({ density: 'full', stacked: true });
    expect(fit.digits).toBeGreaterThanOrEqual(28);
    expect(fit.digits).toBeLessThan(45);
  });

  it('copes with no timers and with a pane that has not been measured', () => {
    expect(fitTimers(0, 0, 0, rem)).toEqual({ digits: 128, density: 'full', stacked: false });
    expect(fitTimers(4, 0, 0, rem)).toEqual({ digits: 96, density: 'full', stacked: false });
  });
});
