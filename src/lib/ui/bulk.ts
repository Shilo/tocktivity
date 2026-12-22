/**
 * Labels for the two controls that act on several timers at once.
 * A control appears only when it would act on two or more timers; it says "all" when that is every timer
 * on the board and a count otherwise, so the label always states exactly what the press will do.
 */
import { t } from 'whisper-i18n/svelte';

export interface BulkLabels {
  pause: string | null;
  resume: string | null;
}

export function bulkLabels(total: number, running: number): BulkLabels {
  const paused = total - running;
  return {
    pause: running < 2 ? null : running === total ? t('timer.pauseAll') : t('timer.pauseSome', { count: running }),
    resume: paused < 2 ? null : paused === total ? t('timer.resumeAll') : t('timer.resumeSome', { count: paused }),
  };
}
