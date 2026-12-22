import { describe, expect, test } from 'vitest';
import { amountFor, computeTotals, currencyDigits, discountAmount, hundredthsFromSeconds, mulDivHalfUp, rescaleMinor, taxAmount } from './money';
import { decimalString, formatHours, formatMoney, formatPercent, parseMoneyInput } from './money-text';
import type { Discount, Tax } from './types';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// BigInt reference of the spec's Arithmetic section.
const B = BigInt;
const refHundredths = (s: bigint) => (s * 100n + 1800n) / 3600n;
const refAmount = (h: bigint, r: bigint) => (h * r + 50n) / 100n;
function refTotals(amounts: bigint[], d: Discount | null, t: Tax | null) {
  const subtotal = amounts.reduce((a, b) => a + b, 0n);
  let disc = 0n;
  if (d?.kind === 'percent') disc = (subtotal * B(d.bps) + 5000n) / 10000n;
  if (d?.kind === 'fixed') disc = B(d.amount);
  if (disc > subtotal) disc = subtotal;
  const tax = t ? ((subtotal - disc) * B(t.bps) + 5000n) / 10000n : 0n;
  return { subtotal, discount: disc, tax, total: subtotal - disc + tax };
}

describe('arithmetic regressions', () => {
  test('0.57 h × 50.50 = 28.79, not the float 28.78', () => {
    expect(2878.4999999999995).toBe(0.57 * 5050); // what the float version computes
    expect(amountFor(57, 5050)).toBe(2879);
  });

  test('17, 18 and 19 seconds', () => {
    expect(hundredthsFromSeconds(17)).toBe(0); // 0.00472 h
    expect(hundredthsFromSeconds(18)).toBe(1); // exactly 0.005 h rounds half-up
    expect(hundredthsFromSeconds(19)).toBe(1);
    // A line sums seconds first: 17 + 18 + 19 = 54 s = 0.015 h → 0.02
    expect(hundredthsFromSeconds(17 + 18 + 19)).toBe(2);
  });

  test('2052 seconds is 0.57 h', () => {
    expect(hundredthsFromSeconds(2052)).toBe(57);
  });

  test('half-up boundaries', () => {
    expect(amountFor(1, 50)).toBe(1); // 0.5 → 1
    expect(amountFor(1, 49)).toBe(0);
    expect(mulDivHalfUp(5000, 1, 10000)).toBe(1);
    expect(mulDivHalfUp(4999, 1, 10000)).toBe(0);
  });

  test('rejects negatives and fractions', () => {
    expect(() => amountFor(-1, 100)).toThrow(RangeError);
    expect(() => amountFor(1.5, 100)).toThrow(RangeError);
  });
});

describe('prop_line_arithmetic_integer (money part): BigInt reference', () => {
  test('hundredths and amounts over 20,000 random cases, including values beyond 2^53 products', () => {
    const rnd = mulberry32(24);
    for (let i = 0; i < 20000; i++) {
      const big = rnd() < 0.1;
      // big: products up to ~3e17, past 2^53, so the BigInt path runs; results stay safe integers
      const seconds = Math.floor(rnd() * (big ? 1e10 : 400000));
      const rate = Math.floor(rnd() * (big ? 1e9 : 50000));
      const h = hundredthsFromSeconds(seconds);
      expect(B(h)).toBe(refHundredths(B(seconds)));
      expect(B(amountFor(h, rate))).toBe(refAmount(B(h), B(rate)));
    }
  });

  test('totals with random discounts and taxes', () => {
    const rnd = mulberry32(2424);
    for (let i = 0; i < 5000; i++) {
      const n = 1 + Math.floor(rnd() * 8);
      const amounts = Array.from({ length: n }, () => Math.floor(rnd() * (rnd() < 0.1 ? 1e13 : 1e6)));
      const r = rnd();
      const d: Discount | null =
        r < 0.33 ? null : r < 0.66 ? { kind: 'percent', bps: Math.floor(rnd() * 10001) } : { kind: 'fixed', amount: Math.floor(rnd() * 2e6) };
      const t: Tax | null = rnd() < 0.3 ? null : { label: 'VAT', bps: Math.floor(rnd() * 30000) };
      const got = computeTotals(
        amounts.map((amount) => ({ amount })),
        d,
        t,
      );
      const ref = refTotals(amounts.map(B), d, t);
      expect([B(got.subtotal), B(got.discount), B(got.tax), B(got.total)]).toEqual([
        ref.subtotal,
        ref.discount,
        ref.tax,
        ref.total,
      ]);
    }
  });
});

describe('discount and tax', () => {
  test('percent discount rounds once and is capped', () => {
    expect(discountAmount(1005, { kind: 'percent', bps: 1000 })).toBe(101); // 100.5 → 101
    expect(discountAmount(1000, { kind: 'percent', bps: 10000 })).toBe(1000);
  });
  test('fixed discount never exceeds the subtotal', () => {
    expect(discountAmount(500, { kind: 'fixed', amount: 800 })).toBe(500);
  });
  test('tax applies to the discounted subtotal', () => {
    const t = computeTotals([{ amount: 10000 }], { kind: 'fixed', amount: 1000 }, { label: 'VAT', bps: 2000 });
    expect(t).toEqual({ subtotal: 10000, discount: 1000, tax: 1800, total: 10800 });
    expect(taxAmount(333, { label: 'x', bps: 1500 })).toBe(50); // 49.95 → 50
  });
});

describe('formatting', () => {
  test('decimal strings', () => {
    expect(decimalString(2879, 2)).toBe('28.79');
    expect(decimalString(5, 2)).toBe('0.05');
    expect(decimalString(-5, 2)).toBe('-0.05');
    expect(decimalString(1234, 0)).toBe('1234');
    expect(decimalString(1, 3)).toBe('0.001');
  });
  test('money uses the currency digits without float rounding', () => {
    expect(formatMoney(2879, 'EUR', 2, 'en-US')).toBe('€28.79');
    expect(formatMoney(123456789012345, 'USD', 2, 'en-US')).toBe('$1,234,567,890,123.45');
    expect(formatMoney(1500, 'JPY', 0, 'en-US')).toBe('¥1,500');
    expect(formatMoney(-500, 'USD', 2, 'en-US')).toBe('-$5.00');
    expect(formatMoney(2879, 'EUR', 2, 'de-DE')).toBe('28,79 €');
  });
  test('hours print with exactly two decimals', () => {
    expect(formatHours(57, 'en-US')).toBe('0.57');
    expect(formatHours(100, 'en-US')).toBe('1.00');
    expect(formatHours(123456, 'en-US')).toBe('1,234.56');
    expect(formatHours(5, 'de-DE')).toBe('0,05');
  });
  test('percent', () => {
    expect(formatPercent(2000, 'en-US')).toBe('20%');
    expect(formatPercent(825, 'en-US')).toBe('8.25%');
  });
  test('currency digits', () => {
    expect(currencyDigits('USD')).toBe(2);
    expect(currencyDigits('JPY')).toBe(0);
    expect(currencyDigits('KWD')).toBe(3);
  });
});

describe('parseMoneyInput', () => {
  test.each([
    ['50', 2, 5000],
    ['50.5', 2, 5050],
    ['50,50', 2, 5050],
    ['1,234.56', 2, 123456],
    ['1.234,56', 2, 123456],
    ['1 234,56', 2, 123456],
    ['1,234,567', 2, 123456700],
    ['.5', 2, 50],
    ['1500', 0, 1500],
    ['0', 2, 0],
  ] as const)('%s with %d digits → %d', (text, digits, want) => {
    expect(parseMoneyInput(text, digits)).toBe(want);
  });
  test.each([['50.505'], ['1,500'], ['-5'], ['abc'], [''], ['1.2.3,4.5']])('%s is refused', (text) => {
    expect(parseMoneyInput(text, 2)).toBeNull();
  });
});

describe('rescaleMinor', () => {
  test('more digits multiplies, fewer rounds half-up', () => {
    expect(rescaleMinor(1500, 0, 2)).toBe(150000);
    expect(rescaleMinor(5050, 2, 0)).toBe(51);
    expect(rescaleMinor(5049, 2, 0)).toBe(50);
    expect(rescaleMinor(5050, 2, 3)).toBe(50500);
    expect(rescaleMinor(77, 2, 2)).toBe(77);
  });
});
