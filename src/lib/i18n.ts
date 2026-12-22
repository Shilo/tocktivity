/*
  The words of the interface. Every text comes from `src/locales` through `t` (whisper-i18n). A language is
  two files: the one in `locales` holds what the timers need and loads before the first paint; the one in
  `locales/areas` holds every other screen and the reasons a change was refused, and arrives with the first of them
  (`area-words.ts`).
*/
import { getLocale, t } from 'whisper-i18n/svelte';
import { intl, type WhisperKey, type WhisperVars } from 'whisper-i18n';

export const SOURCE_LANGUAGE = 'en';
export const LANGUAGE_KEY = 'tocktivity:language';

type AreaWords = typeof import('./area-words');
let areas: AreaWords | undefined;

/** Fetches the words of every screen but the timers, in the language shown. Rejects when they cannot be fetched. */
export async function loadAreaWords(): Promise<void> {
  areas = await import('./area-words');
  await areas.addAreaWords(getLocale());
}

/** What is said with those words, or undefined while they are missing for the language shown. */
export function areaWords(): AreaWords | undefined {
  return areas?.hasAreaWords(getLocale()) ? areas : undefined;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** A message with markup of its own, for `{@html}`. What the person typed goes in as text, never as markup. */
export function rich(key: WhisperKey, vars: Record<string, string>): string {
  const safe = Object.entries(vars).map(([k, v]) => [k, v.replace(/[&<>"']/g, (c) => ESCAPES[c]!)]);
  return t(key, Object.fromEntries(safe) as WhisperVars);
}

/** Sentences one after another. Chinese and Japanese put no space between them. */
export function sentences(...texts: string[]): string {
  return texts.filter(Boolean).join(/^(ja|zh)/.test(getLocale()) ? '' : ' ');
}

/** Orders names the way the language shown does. */
export function compareNames(a: string, b: string): number {
  return intl('Collator', undefined, getLocale()).compare(a, b);
}
