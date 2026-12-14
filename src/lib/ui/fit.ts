/**
 * How large the timers are drawn.
 *
 * The timers have the window to themselves, so they are sized to it: one timer is large, a dozen are small,
 * and for as long as possible all of them are on screen without scrolling. Everything in a row (the name,
 * the padding, the controls) is drawn in proportion to the digits, so one number sets the whole list.
 *
 * Beside an open area the timers are a compact list: the area has the attention, and the names need the room.
 *
 * All sizes are in CSS pixels; `rem` is the root font size.
 */
export interface Fit {
  /** The height of the digits. */
  digits: number;
  /** full: a name with its note under it. line: one line per timer, for when there are many. */
  density: 'full' | 'line';
  /** The pane is too narrow for one row: the name has a line to itself, with the time and controls under it. */
  stacked: boolean;
}

/** The digits of a one-line row. Its height is fixed (see lanes.css), so the size is too. */
const LINE_DIGITS_REM = 1.625;

const clamp = (min: number, v: number, max: number): number => Math.min(max, Math.max(min, v));

/**
 * @param notes How many of the timers have a line under their name (a note, or a warning). Defaults to all.
 * @param beside An area is open beside the timers.
 */
export function fitTimers(count: number, width: number, height: number, rem: number, beside = false, notes = count): Fit {
  const n = Math.max(1, count);
  const noted = clamp(0, notes, n);
  const per = height > 0 ? height / n : Infinity;
  const stacked = width > 0 && width < (beside ? 23 : 26) * rem;

  // The height of the list at a given digit size. These mirror lanes.css: change them together.
  const name = (d: number): number => clamp(rem, d * 0.36, 1.75 * rem) * 1.3;
  const pad = (d: number): number => clamp(0.5 * rem, d * 0.28, 2 * rem);
  const sub = 1.75 * rem;
  const row = (d: number, note: boolean): number =>
    (stacked ? name(d) + (note ? sub : 0) + Math.max(d, 2.75 * rem) + 0.25 * rem : Math.max(d, name(d) + (note ? sub : 0))) + 2 * pad(d) + 1;
  const list = (d: number): number => noted * row(d, true) + (n - noted) * row(d, false);

  // One timer may be very large; several are capped lower so two do not shout.
  const most = beside ? (width < 36 * rem ? 2 : 3.5) * rem : (n === 1 ? 8 : 6) * rem;
  // The time must leave the name its room: it takes at most a share of the row's width. Stacked, the name
  // has its own line, so the time can take more.
  const share = stacked ? (n === 1 ? 0.24 : 0.16) : n === 1 && !beside ? 0.22 : 0.12;
  const room = width > 0 ? Math.min(width, 52 * rem) * share : most;
  const least = Math.min(1.75 * rem, Math.max(1.5 * rem, room));
  let digits = Math.round(Math.min(clamp(1.75 * rem, per * 0.4, most), Math.max(1.5 * rem, room)));
  // Smaller, a pixel at a time, until every timer is on screen with its note under its name.
  while (height > 0 && digits > least && list(digits) > height) digits--;
  if (height > 0 && list(digits) > height) {
    // Even the smallest full rows would scroll: one line each.
    return { digits: Math.round(LINE_DIGITS_REM * rem), density: 'line', stacked: false };
  }
  return { digits, density: 'full', stacked };
}
