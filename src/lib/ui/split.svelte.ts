/**
 * The divider between the timers and an area open beside them.
 *
 * Only the width the person chose is stored (in pixels, on this device). What is drawn is that width held
 * inside limits by CSS, so shrinking the window never leaves a pane too thin to use and never needs a script.
 */
const KEY = 'tocktivity:split';

/** The narrowest each side may be, in rem. The timers need room for a name, a time and two controls. */
export const SPLIT_MIN_REM = 20;
export const SPLIT_REST_REM = 26;

function read(): number | null {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export const split = $state<{ width: number | null }>({ width: typeof localStorage === 'undefined' ? null : read() });

/** Whether the rail of icons is opened out to show their names. Remembered on this device. */
const RAIL = 'tocktivity:rail';
function readRail(): boolean {
  // Touch has no hover to show a name, so there the rail starts opened out.
  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
  try {
    const kept = localStorage.getItem(RAIL);
    return kept ? kept === 'open' : touch;
  } catch {
    return touch;
  }
}
export const rail = $state({ open: typeof localStorage === 'undefined' ? false : readRail() });
export function setRail(open: boolean): void {
  rail.open = open;
  try {
    localStorage.setItem(RAIL, open ? 'open' : 'closed');
  } catch {
    /* Private mode: it still opens, it is just not remembered. */
  }
}

/** Holds a wanted width inside what the row can give. `total` is the row's width; all values in pixels. */
export function clampSplit(want: number, total: number, rem: number): number {
  const min = SPLIT_MIN_REM * rem;
  const max = Math.max(min, total - SPLIT_REST_REM * rem);
  return Math.round(Math.min(max, Math.max(min, want)));
}

/** The width the timers take when nobody has moved the divider. Matches `--board` in tokens.css. */
export function restSplit(viewport: number, rem: number): number {
  return Math.round(Math.min(31 * rem, Math.max(22.5 * rem, viewport * 0.32)));
}

/** Moves the divider. `keep` writes the width down; while dragging it is only shown. */
export function setSplit(width: number | null, keep = true): void {
  split.width = width;
  if (!keep) return;
  try {
    if (width === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(width));
  } catch {
    /* Private mode: the divider still moves, it is just not remembered. */
  }
}
