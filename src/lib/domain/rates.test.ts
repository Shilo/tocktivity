import { describe, expect, test } from 'vitest';
import { isValidRate, rateForDraft, reresolveRate, resolveRate } from './rates';

describe('resolveRate: project → client → none', () => {
  test('project wins', () => {
    expect(resolveRate({ rate: 9000 }, { rate: 5000 })).toEqual({ rate: 9000, rateSource: 'project' });
  });
  test('client when the project has none', () => {
    expect(resolveRate({ rate: null }, { rate: 5000 })).toEqual({ rate: 5000, rateSource: 'client' });
    expect(resolveRate(null, { rate: 5000 })).toEqual({ rate: 5000, rateSource: 'client' });
  });
  test('none', () => {
    expect(resolveRate(null, { rate: null })).toEqual({ rate: null, rateSource: 'none' });
  });
  test('a zero rate is a rate', () => {
    expect(resolveRate({ rate: 0 }, { rate: 5000 })).toEqual({ rate: 0, rateSource: 'project' });
  });
});

describe('reresolveRate', () => {
  test('manual rates stay', () => {
    expect(reresolveRate({ rate: 1234, rateSource: 'manual' }, { rate: 1 }, { rate: 2 })).toEqual({
      rate: 1234,
      rateSource: 'manual',
    });
  });
  test('inherited rates follow the new defaults', () => {
    expect(reresolveRate({ rate: 1234, rateSource: 'client' }, null, { rate: 2 })).toEqual({ rate: 2, rateSource: 'client' });
  });
});

describe('rateForDraft', () => {
  test('keeps an existing rate and its source', () => {
    expect(rateForDraft({ rate: 10, rateSource: 'project' }, { rate: 99 }, null, 5)).toEqual({ rate: 10, rateSource: 'project' });
  });
  test('unrated takes the current default', () => {
    expect(rateForDraft({ rate: null, rateSource: 'none' }, null, { rate: 70 }, 5)).toEqual({ rate: 70, rateSource: 'client' });
  });
  test('then the fallback as manual', () => {
    expect(rateForDraft({ rate: null, rateSource: 'none' }, null, { rate: null }, 5)).toEqual({ rate: 5, rateSource: 'manual' });
  });
  test('else null', () => {
    expect(rateForDraft({ rate: null, rateSource: 'none' }, null, null, undefined)).toBeNull();
  });
});

test('isValidRate', () => {
  expect(isValidRate(0)).toBe(true);
  expect(isValidRate(5050)).toBe(true);
  expect(isValidRate(-1)).toBe(false);
  expect(isValidRate(1.5)).toBe(false);
  expect(isValidRate(null)).toBe(false);
});
