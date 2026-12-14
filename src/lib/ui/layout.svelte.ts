/**
 * The window's shape, held as one piece of state so every part of the app agrees on it.
 *
 *  - wide:  room for two panes (the timer board and one other area beside it).
 *  - roomy: room for an invoice and its page preview beside the board as well.
 *  - boardVisible: whether the timer board is on screen right now (areas use it to avoid repeating the timers).
 */
export const layout = $state({ wide: false, roomy: false, boardVisible: true });

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const wide = window.matchMedia('(min-width: 60rem)');
  const roomy = window.matchMedia('(min-width: 80rem)');
  const read = (): void => {
    layout.wide = wide.matches;
    layout.roomy = roomy.matches;
  };
  wide.addEventListener('change', read);
  roomy.addEventListener('change', read);
  read();
}
