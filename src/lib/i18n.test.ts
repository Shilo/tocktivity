import { describe, expect, test } from 'vitest';
import { compareNames, rich } from './i18n';

describe('rich', () => {
  test('keeps the markup of the message and shows what was typed as text', () => {
    expect(rich('start.newClient', { name: `<img src=x onerror="a">&'` })).toBe('New client <b>&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;</b>');
  });
});

describe('compareNames', () => {
  test('orders names as a reader would, not by code point', () => {
    expect(['zeta', 'Émile', 'acme', 'Zed', 'Eve'].sort(compareNames)).toEqual(['acme', 'Émile', 'Eve', 'Zed', 'zeta']);
  });
});
