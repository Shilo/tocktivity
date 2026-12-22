// Money, hours and percentages as text: shown, typed into a field, and read back. Pure, and never through floating
// point. It stands apart from `money.ts` because the timers never need it (D18).

import type { Minor } from './types';

/** Exact decimal string of an integer scaled by 10^digits: (-2878, 2) → "-28.78". */
export function decimalString(value: number, digits: number): string {
  if (!Number.isSafeInteger(value)) throw new RangeError(`Not a safe integer: ${value}`);
  const neg = value < 0;
  const abs = String(Math.abs(value));
  if (digits === 0) return (neg ? '-' : '') + abs;
  const padded = abs.padStart(digits + 1, '0');
  return `${neg ? '-' : ''}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

type DecimalString = `${number}`;

const nfCache = new Map<string, Intl.NumberFormat>();
function nf(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(opts)}`;
  let f = nfCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, opts);
    } catch {
      f = new Intl.NumberFormat('en-US', opts);
    }
    nfCache.set(key, f);
  }
  return f;
}

/** Formats minor units as currency without going through floating point (Intl accepts decimal strings). */
export function formatMoney(minor: Minor, currency: string, digits: number, locale: string): string {
  return nf(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(decimalString(minor, digits) as DecimalString);
}

/** Hours × 100 as a decimal with exactly two places: 57 → "0.57", 123456 → "1,234.56". */
export function formatHours(hundredths: number, locale: string): string {
  return nf(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    decimalString(hundredths, 2) as DecimalString,
  );
}

/** Basis points as a percentage: 2000 → "20%", 825 → "8.25%". */
export function formatPercent(bps: number, locale: string): string {
  return nf(locale, { style: 'percent', maximumFractionDigits: 2 }).format(decimalString(bps, 4) as DecimalString);
}

/**
 * Parses user input such as "50", "50.5", "50,50", "1,234.56" or "1 234,56" into minor units.
 * With both '.' and ',' present the last one is the decimal separator and the other groups thousands;
 * a separator that appears more than once groups thousands; a single separator is decimal. Returns null
 * when the text is not a non-negative amount or has more decimals than the currency allows (so an
 * ambiguous "1,500" for USD is refused rather than guessed).
 */
export function parseMoneyInput(text: string, digits: number): Minor | null {
  const s = text.replace(/[\s  ']/g, '');
  if (!/^(\d[\d.,]*|[.,]\d+)$/.test(s)) return null;
  const dots = s.split('.').length - 1;
  const commas = s.split(',').length - 1;
  let decimalSep: '.' | ',' | null = null;
  if (dots > 0 && commas > 0) decimalSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
  else if (dots === 1) decimalSep = '.';
  else if (commas === 1) decimalSep = ',';
  let intPart = s;
  let frac = '';
  if (decimalSep) {
    const at = s.lastIndexOf(decimalSep);
    intPart = s.slice(0, at);
    frac = s.slice(at + 1);
    if (/[.,]/.test(frac) || intPart.includes(decimalSep)) return null;
  }
  intPart = intPart.replace(/[.,]/g, '');
  if (frac.length > digits) return null;
  const whole = intPart === '' ? 0 : Number(intPart);
  const fracN = frac === '' ? 0 : Number(frac.padEnd(digits, '0'));
  const v = whole * 10 ** digits + fracN;
  return Number.isSafeInteger(v) ? v : null;
}

/** An amount as someone types it into a field, with no grouping: `95.50`, `95,50` in German, `9550` in yen. */
export function amountText(minor: Minor, digits: number, locale: string): string {
  return nf(locale, { useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    decimalString(minor, digits) as DecimalString,
  );
}

/** Basis points as they are typed into a field: 2000 → "20", 825 → "8.25", "8,25" in German. */
export function percentText(bps: number, locale: string): string {
  return nf(locale, { useGrouping: false, maximumFractionDigits: 2 }).format(decimalString(bps, 2) as DecimalString);
}
