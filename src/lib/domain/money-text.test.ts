import { expect, test } from 'vitest';
import { amountText, parseMoneyInput, percentText } from './money-text';

test('an amount has the decimals of the currency and the decimal mark of the language', () => {
  expect(amountText(123_450, 2, 'en-US')).toBe('1234.50');
  expect(amountText(123_450, 2, 'de')).toBe('1234,50');
  expect(amountText(9550, 0, 'ja')).toBe('9550');
  expect(amountText(1_000_000_000_001, 2, 'fr')).toBe('10000000000,01');
});

test('a percentage has no needless zeros', () => {
  expect(percentText(2000, 'en-US')).toBe('20');
  expect(percentText(825, 'en-US')).toBe('8.25');
  expect(percentText(850, 'tr')).toBe('8,5');
});

test('what a field shows is read back as the same amount in every language', () => {
  for (const locale of ['en-US', 'es', 'zh-Hans', 'pt-BR', 'ja', 'de', 'de-CH', 'fr', 'ko', 'tr', 'id'])
    for (const digits of [0, 2, 3]) for (const minor of [0, 5, 1_234_567]) expect(parseMoneyInput(amountText(minor, digits, locale), digits)).toBe(minor);
});
