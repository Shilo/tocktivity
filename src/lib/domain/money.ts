// Integer money and hours arithmetic (D9, D10) and number formatting. Pure.
//
//   entrySeconds   = floor(Σ (end − start) / 1000)
//   hundredths     = floor((Σ entrySeconds × 100 + 1800) / 3600)     hours × 100, half-up
//   amount         = floor((hundredths × rate + 50) / 100)          minor units, half-up
//   discountAmount = percent: floor((subtotal × bps + 5000) / 10000), capped at subtotal; fixed: min(amount, subtotal)
//   taxAmount      = floor(((subtotal − discountAmount) × bps + 5000) / 10000)
//   total          = subtotal − discountAmount + taxAmount

import type { Discount, Issue, Line, Minor, Tax, Totals } from './types';

/**
 * The largest amount or rate stored anywhere, in minor units (10,000,000,000.00 in a two-digit
 * currency). Every figure written is checked against it, so totals stay far inside the safe range.
 */
export const MAX_MINOR = 1_000_000_000_000;

export function isMoney(v: unknown): v is Minor {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_MINOR;
}

function assertNonNegInt(n: number, what: string): void {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`${what} must be a non-negative safe integer, got ${n}`);
}

/**
 * floor((a × b + d/2) / d) for non-negative integers, exact. Uses Number arithmetic while every
 * intermediate is a safe integer and BigInt otherwise. `d` must be a positive even integer.
 */
export function mulDivHalfUp(a: number, b: number, d: number): number {
  assertNonNegInt(a, 'a');
  assertNonNegInt(b, 'b');
  const half = d / 2;
  const p = a * b;
  if (Number.isSafeInteger(p) && Number.isSafeInteger(p + half)) {
    const n = p + half;
    return (n - (n % d)) / d; // exact: n − n % d is a multiple of d
  }
  const r = (BigInt(a) * BigInt(b) + BigInt(half)) / BigInt(d);
  const out = Number(r);
  if (!Number.isSafeInteger(out)) throw new RangeError('Result exceeds the safe integer range');
  return out;
}

/** Hours × 100, half-up, from whole seconds. */
export function hundredthsFromSeconds(seconds: number): number {
  return mulDivHalfUp(seconds, 100, 3600);
}

/** Line amount in minor units: hundredths × rate / 100, half-up. */
export function amountFor(hundredths: number, rate: Minor): Minor {
  return mulDivHalfUp(hundredths, rate, 100);
}

export function discountAmount(subtotal: Minor, discount: Discount | null): Minor {
  if (!discount) return 0;
  if (discount.kind === 'percent') return Math.min(subtotal, mulDivHalfUp(subtotal, discount.bps, 10000));
  return Math.min(discount.amount, subtotal);
}

export function taxAmount(base: Minor, tax: Tax | null): Minor {
  if (!tax) return 0;
  return mulDivHalfUp(base, tax.bps, 10000);
}

export function computeTotals(lines: readonly Pick<Line, 'amount'>[], discount: Discount | null, tax: Tax | null): Totals {
  let subtotal = 0;
  for (const l of lines) {
    assertNonNegInt(l.amount, 'line amount');
    subtotal += l.amount;
  }
  if (!Number.isSafeInteger(subtotal)) throw new RangeError('Subtotal exceeds the safe integer range');
  const d = discountAmount(subtotal, discount);
  const t = taxAmount(subtotal - d, tax);
  return { subtotal, discount: d, tax: t, total: subtotal - d + t };
}

/**
 * Totals for storage: computes them and checks every line amount and every total against MAX_MINOR.
 * Arithmetic that leaves the safe range is reported, never thrown.
 */
export function checkedTotals(
  lines: readonly Pick<Line, 'amount'>[],
  discount: Discount | null,
  tax: Tax | null,
): { ok: true; totals: Totals } | { ok: false; issue: Issue } {
  const tooLarge = { ok: false as const, issue: { code: 'invoiceTooLarge' as const } };
  if (!lines.every((l) => isMoney(l.amount))) return tooLarge;
  let totals: Totals;
  try {
    totals = computeTotals(lines, discount, tax);
  } catch (e) {
    if (e instanceof RangeError) return tooLarge;
    throw e;
  }
  if (!isMoney(totals.subtotal) || !isMoney(totals.discount) || !isMoney(totals.tax) || !isMoney(totals.total))
    return tooLarge;
  return { ok: true, totals };
}

// ---------------------------------------------------------------------------
// Currency

/** Minor-unit digits of an ISO 4217 code (USD 2, JPY 0, KWD 3). */
export function currencyDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

export function isCurrencyCode(code: unknown): code is string {
  if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: code });
    return true;
  } catch {
    return false;
  }
}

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

/** Re-expresses an amount when the currency's decimal places change, half-up when digits are lost. */
export function rescaleMinor(value: Minor, fromDigits: number, toDigits: number): Minor {
  if (fromDigits === toDigits) return value;
  if (toDigits > fromDigits) {
    const v = value * 10 ** (toDigits - fromDigits);
    if (!Number.isSafeInteger(v)) throw new RangeError('Rescaled value exceeds the safe integer range');
    return v;
  }
  return mulDivHalfUp(value, 1, 10 ** (fromDigits - toDigits));
}
