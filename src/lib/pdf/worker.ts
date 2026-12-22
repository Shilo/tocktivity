/// <reference lib="webworker" />
// The PDF module worker. pdfmake and the fonts are imported only here, so neither the app entry nor the
// lazily loaded `$lib/pdf` chunk carries PDF code. Fonts are local assets (no network beyond this origin).
import pdfMake from 'pdfmake/build/pdfmake';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import type { PdfRequest, PdfResponse } from './protocol';
import { BASE_FONT, fallbackFonts, renderInvoice, type FallbackFont } from './definition';

type Family = typeof BASE_FONT | FallbackFont;
/** Each family's regular and semi-bold file. The three East Asian ones are large: vite.config.ts keeps them out of the precache. */
const FILES: Record<Family, [regular: string, semibold: string]> = {
  RedHatText: [new URL('../../assets/fonts/pdf/RedHatText-Regular.ttf', import.meta.url).href, new URL('../../assets/fonts/pdf/RedHatText-SemiBold.ttf', import.meta.url).href],
  NotoSansGrkCyr: [new URL('../../assets/fonts/pdf/NotoSans-GrkCyr-Regular.ttf', import.meta.url).href, new URL('../../assets/fonts/pdf/NotoSans-GrkCyr-SemiBold.ttf', import.meta.url).href],
  NotoSansSigns: [new URL('../../assets/fonts/pdf/NotoSans-LatinExt-Regular.woff', import.meta.url).href, new URL('../../assets/fonts/pdf/NotoSans-LatinExt-SemiBold.woff', import.meta.url).href],
  NotoSansJP: [new URL('../../assets/fonts/pdf/NotoSansJP-Regular.woff', import.meta.url).href, new URL('../../assets/fonts/pdf/NotoSansJP-SemiBold.woff', import.meta.url).href],
  NotoSansSC: [new URL('../../assets/fonts/pdf/NotoSansSC-Regular.woff', import.meta.url).href, new URL('../../assets/fonts/pdf/NotoSansSC-SemiBold.woff', import.meta.url).href],
  NotoSansKR: [new URL('../../assets/fonts/pdf/NotoSansKR-Regular.woff', import.meta.url).href, new URL('../../assets/fonts/pdf/NotoSansKR-SemiBold.woff', import.meta.url).href],
};

// pdfmake must never fetch anything itself.
pdfMake.setUrlAccessPolicy(() => false);

const loading = new Map<Family, Promise<void>>();
const ready: Record<string, { normal: string; bold: string; italics: string; bolditalics: string }> = {};
/** A font did not arrive: the one failure that a connection cures. */
class FontError extends Error {}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function addFile(name: string, url: string): Promise<void> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  pdfMake.addVirtualFileSystem({ [name]: toBase64(await r.arrayBuffer()) });
}

function loadFamily(family: Family): Promise<void> {
  let p = loading.get(family);
  if (!p) {
    const [normal, bold] = [`${family}-regular`, `${family}-semibold`];
    p = Promise.all([addFile(normal, FILES[family][0]), addFile(bold, FILES[family][1])]).then(
      () => {
        ready[family] = { normal, bold, italics: normal, bolditalics: bold };
      },
      (e: unknown) => {
        loading.delete(family); // allow a retry on the next export
        throw new FontError(`The invoice font ${family} could not be loaded (${e instanceof Error ? e.message : String(e)}).`);
      },
    );
    loading.set(family, p);
  }
  return p;
}

async function ensureFonts(fallback: Iterable<FallbackFont>): Promise<void> {
  await Promise.all([BASE_FONT, ...fallback].map((family) => loadFamily(family)));
  pdfMake.setFonts(ready);
}

async function render(dd: TDocumentDefinitions): Promise<Uint8Array> {
  const buf = await pdfMake.createPdf(dd).getBuffer();
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

self.onmessage = async (e: MessageEvent<PdfRequest>) => {
  const { id, doc } = e.data;
  const post = (msg: PdfResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);
  try {
    await ensureFonts(fallbackFonts(doc));
    const bytes = await renderInvoice(doc, render);
    // Copy into a standalone buffer so it can be transferred without detaching pdfmake's pool.
    const out = bytes.slice();
    post({ id, ok: true, bytes: out }, [out.buffer]);
  } catch (err) {
    post({ id, ok: false, error: err instanceof Error ? err.message : String(err), font: err instanceof FontError });
  }
};
