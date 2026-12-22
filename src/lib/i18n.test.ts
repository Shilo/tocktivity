import { describe, expect, test } from 'vitest';
import { addDictionary, setLocale } from 'whisper-i18n/svelte';
import { areaWords, compareNames, loadAreaWords, rich, sentences } from './i18n';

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

describe('sentences', () => {
  test('leaves out what is empty, and puts no space between Japanese or Chinese ones', async () => {
    expect(sentences('Not saved.', '', 'Try again.')).toBe('Not saved. Try again.');
    addDictionary('ja', {});
    await setLocale('ja');
    expect(sentences('保存できませんでした。', '再試行してください。')).toBe('保存できませんでした。再試行してください。');
    await setLocale('en');
  });
});

describe('areaWords', () => {
  test('is there only once the words of the language shown have loaded', async () => {
    expect(areaWords()).toBeUndefined();
    await loadAreaWords();
    expect(areaWords()?.issuesText([{ code: 'clientName' }])).toBe('A client needs a name.');
    await setLocale('ja');
    expect(areaWords()).toBeUndefined();
    await setLocale('en');
  });
});
