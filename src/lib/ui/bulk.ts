/**
 * Labels for the two controls that act on several timers at once.
 * A control appears only when it would act on two or more timers; it says "all" when that is every timer
 * on the board and a count otherwise, so the label always states exactly what the press will do.
 */
export interface BulkLabels {
  pause: string | null;
  resume: string | null;
}

export function bulkLabels(total: number, running: number): BulkLabels {
  const paused = total - running;
  const label = (verb: string, n: number): string | null => (n < 2 ? null : n === total ? `${verb} all` : `${verb} ${n}`);
  return { pause: label('Pause', running), resume: label('Resume', paused) };
}
