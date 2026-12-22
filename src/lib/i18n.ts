/*
  The words of the interface. Every text comes from `src/locales` through `t` (whisper-i18n). A language is
  two files: the one beside this list holds what the timers need and loads before the first paint; the one in
  `locales/areas` holds every other screen and the reasons a change was refused, and arrives with the first of them.
*/
import { addDictionary, detectLocale, getLocale, resetLocale, setLocale, t } from 'whisper-i18n/svelte';
import { intl, type WhisperKey, type WhisperVars } from 'whisper-i18n';

export const SOURCE_LANGUAGE = 'en';
export const LANGUAGE_KEY = 'tocktivity:language';

const areaWords = import.meta.glob<Record<string, unknown>>('../locales/areas/*.json', { import: 'default' });
const have = new Set<string>();

async function addAreaWords(id: string): Promise<void> {
  if (have.has(id)) return;
  const file = areaWords[`../locales/areas/${id}.json`];
  if (!file) throw new Error(`There is no src/locales/areas/${id}.json`);
  addDictionary(id, await file());
  have.add(id);
}

/** The words of every screen but the timers, in the language shown. Rejects when the file cannot be fetched. */
export function loadAreaWords(): Promise<void> {
  return addAreaWords(getLocale());
}

/** Whether `loadAreaWords` has done its work for the language shown. */
export function areaWordsReady(): boolean {
  return have.has(getLocale());
}

/**
 * Shows the app in a language, or in the browser's own when `id` is null. Everything the language needs is
 * fetched first, so a screen never shows half of it. False when it could not be fetched: nothing changes then.
 */
export async function chooseLanguage(id: string | null): Promise<boolean> {
  try {
    await addAreaWords(id ?? (detectLocale() || SOURCE_LANGUAGE));
  } catch (e) {
    console.error(e);
    return false;
  }
  if (id === null) await resetLocale();
  else return (await setLocale(id)) !== false;
  return true;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** A message with markup of its own, for `{@html}`. What the person typed goes in as text, never as markup. */
export function rich(key: WhisperKey, vars: Record<string, string>): string {
  const safe = Object.entries(vars).map(([k, v]) => [k, v.replace(/[&<>"']/g, (c) => ESCAPES[c]!)]);
  return t(key, Object.fromEntries(safe) as WhisperVars);
}

/** Orders names the way the language shown does. */
export function compareNames(a: string, b: string): number {
  return intl('Collator', undefined, getLocale()).compare(a, b);
}
