// Red Hat Text has no Greek or Cyrillic glyphs (checked with fontkit, v1.030). Neither pdfmake nor
// jsPDF falls back per glyph, so text is split into runs and the fallback face is named explicitly.

const FALLBACK = /[Ͱ-Ͽἀ-῿Ѐ-ԯ]/u;
const FALLBACK_RUN = /([Ͱ-Ͽἀ-῿Ѐ-ԯ]+(?:[ ’'\-][Ͱ-Ͽἀ-῿Ѐ-ԯ]+)*)/u;

export interface TextRun { text: string; fallback: boolean }

export function needsFallback(text: string): boolean {
  return FALLBACK.test(text);
}

export function splitRuns(text: string): TextRun[] {
  if (!needsFallback(text)) return [{ text, fallback: false }];
  return text
    .split(FALLBACK_RUN)
    .filter((s) => s.length > 0)
    .map((s) => ({ text: s, fallback: FALLBACK.test(s) }));
}

/** True when any string reachable in the document needs the fallback face (load it lazily). */
export function documentNeedsFallback(value: unknown): boolean {
  if (typeof value === 'string') return needsFallback(value);
  if (Array.isArray(value)) return value.some(documentNeedsFallback);
  if (value && typeof value === 'object') return Object.values(value).some(documentNeedsFallback);
  return false;
}
