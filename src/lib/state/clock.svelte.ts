/*
  One shared "now" for the whole interface. It only repaints: elapsed time is always computed from the
  stored segments, so a sleeping tab, a throttled timer or a reload cannot lose or invent time.
*/
export const clock = $state({ now: Date.now() });

let timer: ReturnType<typeof setTimeout> | undefined;
let wanted = false;

function sample(): void {
  clock.now = Date.now();
}

function schedule(): void {
  clearTimeout(timer);
  if (!wanted || (typeof document !== 'undefined' && document.hidden)) return;
  // Wake just after the next whole second so every timer flips together.
  const wait = 1000 - (Date.now() % 1000) + 5;
  timer = setTimeout(() => {
    sample();
    schedule();
  }, wait);
}

/** Tick once a second while something is running; stop when nothing is. */
export function setTicking(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  sample();
  schedule();
}

if (typeof window !== 'undefined') {
  const resync = (): void => {
    sample();
    schedule();
  };
  document.addEventListener('visibilitychange', resync);
  window.addEventListener('focus', resync);
  window.addEventListener('pageshow', resync);
}
