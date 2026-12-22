/** Presentation-only formatting. Arithmetic lives in `$lib/domain`. */
import { t } from 'whisper-i18n/svelte';

/** Splits a duration for the timer display: hours and minutes loud, seconds quiet. */
export function clockParts(ms: number): { hm: string; ss: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return { hm: `${h}:${String(m).padStart(2, '0')}`, ss: String(s).padStart(2, '0') };
}

/** `1:42` — the app's duration format for finished time. */
export function hm(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(totalMin / 60)}:${String(totalMin % 60).padStart(2, '0')}`;
}

/** `1 hour 42 minutes 5 seconds`: a finished duration in full, for screen readers. */
export function spokenExact(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (h) parts.push(t('duration.hours', { count: h }));
  if (m) parts.push(t('duration.minutes', { count: m }));
  if (s || parts.length === 0) parts.push(t('duration.seconds', { count: s }));
  return parts.join(' ');
}

/** `1 hour 42 minutes`, for screen readers. */
export function spoken(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const parts: string[] = [];
  if (h) parts.push(t('duration.hours', { count: h }));
  if (m || !h) parts.push(t('duration.minutes', { count: m }));
  return parts.join(' ');
}

const timeFmt = new Map<string, Intl.DateTimeFormat>();
/** Wall-clock time of day in the device zone, e.g. `09:12`. */
export function timeOfDay(ms: number, locale?: string): string {
  const key = locale ?? '';
  let f = timeFmt.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    timeFmt.set(key, f);
  }
  return f.format(ms);
}
