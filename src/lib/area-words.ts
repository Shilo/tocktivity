/*
  The words of every screen but the timers, and what is said with them. This file and one dictionary per language
  arrive together with the first of those screens (`loadAreaWords` in `i18n.ts`), so the timers never wait for them.
*/
import { addDictionary, detectLocale, resetLocale, setLocale, t } from 'whisper-i18n/svelte';
import { ENGLISH_LABELS } from '$lib/domain/labels';
import type { InvoiceLabels, InvoiceLanguage } from '$lib/domain/types';
import { SOURCE_LANGUAGE } from '$lib/i18n';

export { ineligibleText, issuesText } from '$lib/ui/issues';

const files = import.meta.glob<Record<string, unknown>>('../locales/areas/*.json', { import: 'default' });
const have = new Set<string>();

export async function addAreaWords(id: string): Promise<void> {
  if (have.has(id)) return;
  const file = files[`../locales/areas/${id}.json`];
  if (!file) throw new Error(`There is no src/locales/areas/${id}.json`);
  addDictionary(id, await file());
  have.add(id);
}

export function hasAreaWords(id: string): boolean {
  return have.has(id);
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

/** The words an invoice written now is printed with. */
export function invoiceWords(): Omit<InvoiceLanguage, 'locale'> {
  return {
    // `page` keeps its places: the page numbers go in when the PDF is laid out.
    labels: Object.fromEntries((Object.keys(ENGLISH_LABELS) as (keyof InvoiceLabels)[]).map((k) => [k, t(`paper.${k}`)])) as Record<keyof InvoiceLabels, string>,
    fallbackDescription: t('paper.service'),
  };
}
