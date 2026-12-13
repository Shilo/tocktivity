/** Conversions for <input type="datetime-local">, in the device's time zone, to the minute. */

const pad = (n: number): string => String(n).padStart(2, '0');

export function toLocalInput(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * The instant for a typed local date and time, or null if the text is not a time that exists
 * (for example inside the hour skipped when clocks go forward).
 */
export function fromLocalInput(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const date = new Date(y, mo - 1, d, h, mi, 0, 0);
  const ms = date.getTime();
  return toLocalInput(ms) === value.slice(0, 16) ? ms : null;
}
