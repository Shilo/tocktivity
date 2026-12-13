/// <reference lib="webworker" />
// The PDF module worker. pdfmake and the fonts are imported only here, so neither the app entry nor the
// lazily loaded `$lib/pdf` chunk carries PDF code. Fonts are local assets (no network beyond this origin).
import pdfMake from 'pdfmake/build/pdfmake';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import type { PdfRequest, PdfResponse } from './protocol';
import { BASE_FONT, FALLBACK_FONT, needsFallbackFont, renderInvoice } from './definition';

const fontFiles = {
  'RedHatText-Regular.ttf': new URL('../../assets/fonts/pdf/RedHatText-Regular.ttf', import.meta.url).href,
  'RedHatText-SemiBold.ttf': new URL('../../assets/fonts/pdf/RedHatText-SemiBold.ttf', import.meta.url).href,
  'NotoSans-GrkCyr-Regular.ttf': new URL('../../assets/fonts/pdf/NotoSans-GrkCyr-Regular.ttf', import.meta.url).href,
  'NotoSans-GrkCyr-SemiBold.ttf': new URL('../../assets/fonts/pdf/NotoSans-GrkCyr-SemiBold.ttf', import.meta.url).href,
} as const;
type FontFile = keyof typeof fontFiles;
const BASE: FontFile[] = ['RedHatText-Regular.ttf', 'RedHatText-SemiBold.ttf'];
const FALLBACK: FontFile[] = ['NotoSans-GrkCyr-Regular.ttf', 'NotoSans-GrkCyr-SemiBold.ttf'];

// pdfmake must never fetch anything itself.
pdfMake.setUrlAccessPolicy(() => false);

const loaded = new Set<FontFile>();
const loading = new Map<FontFile, Promise<void>>();

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function loadFont(file: FontFile): Promise<void> {
  let p = loading.get(file);
  if (!p) {
    p = fetch(fontFiles[file])
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((buf) => {
        pdfMake.addVirtualFileSystem({ [file]: toBase64(buf) });
        loaded.add(file);
      })
      .catch((e: unknown) => {
        loading.delete(file); // allow a retry on the next export
        throw new Error(`The invoice font ${file} could not be loaded (${e instanceof Error ? e.message : String(e)}).`);
      });
    loading.set(file, p);
  }
  return p;
}

async function ensureFonts(fallback: boolean): Promise<void> {
  await Promise.all([...BASE, ...(fallback ? FALLBACK : [])].map(loadFont));
  const regular = 'RedHatText-Regular.ttf';
  const semibold = 'RedHatText-SemiBold.ttf';
  pdfMake.setFonts({
    [BASE_FONT]: { normal: regular, bold: semibold, italics: regular, bolditalics: semibold },
    ...(loaded.has('NotoSans-GrkCyr-Regular.ttf') && {
      [FALLBACK_FONT]: {
        normal: 'NotoSans-GrkCyr-Regular.ttf',
        bold: 'NotoSans-GrkCyr-SemiBold.ttf',
        italics: 'NotoSans-GrkCyr-Regular.ttf',
        bolditalics: 'NotoSans-GrkCyr-SemiBold.ttf',
      },
    }),
  });
}

async function render(dd: TDocumentDefinitions): Promise<Uint8Array> {
  const buf = await pdfMake.createPdf(dd).getBuffer();
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

self.onmessage = async (e: MessageEvent<PdfRequest>) => {
  const { id, doc } = e.data;
  const post = (msg: PdfResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);
  try {
    await ensureFonts(needsFallbackFont(doc));
    const bytes = await renderInvoice(doc, render);
    // Copy into a standalone buffer so it can be transferred without detaching pdfmake's pool.
    const out = bytes.slice();
    post({ id, ok: true, bytes: out }, [out.buffer]);
  } catch (err) {
    post({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
