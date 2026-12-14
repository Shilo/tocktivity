/** Short confirmations with an optional action (Undo). One polite live region announces them. */
export interface Toast {
  id: number;
  text: string;
  actionLabel?: string;
  action?: () => void;
}

export const toasts = $state<{ list: Toast[] }>({ list: [] });
let seq = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export function toast(text: string, opts: { actionLabel?: string; action?: () => void; ms?: number } = {}): number {
  const id = ++seq;
  toasts.list = [...toasts.list.slice(-2), { id, text, actionLabel: opts.actionLabel, action: opts.action }];
  timers.set(
    id,
    setTimeout(() => dismiss(id), opts.ms ?? (opts.action ? 8000 : 4000)),
  );
  return id;
}

/** Said to a screen reader only: for changes a sighted person can already see on the screen. */
export const spoken = $state<{ text: string }>({ text: '' });
let spokenTimer: ReturnType<typeof setTimeout> | undefined;
export function announce(text: string): void {
  spoken.text = text;
  clearTimeout(spokenTimer);
  spokenTimer = setTimeout(() => (spoken.text = ''), 4000);
}

export function dismiss(id: number): void {
  clearTimeout(timers.get(id));
  timers.delete(id);
  toasts.list = toasts.list.filter((t) => t.id !== id);
}
