/**
 * The window's shape, held as one piece of state so every part of the app agrees on it.
 *
 *  - wide:  room for two panes (the timers and one other area beside them).
 *  - boardVisible: whether the timers are on screen right now (areas use it to avoid repeating them).
 *  - beside: an area is open beside the timers, so they are drawn as a compact list.
 */
export const layout = $state({ wide: false, boardVisible: true, beside: false });

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const wide = window.matchMedia('(min-width: 60rem)');
  const read = (): void => {
    layout.wide = wide.matches;
  };
  wide.addEventListener('change', read);
  read();
}
