// Font asset URLs. `new URL(..., import.meta.url)` makes Vite emit hashed assets that are fetched
// only by the worker that needs them (never by the main entry).
export const fontUrls = {
  regular: new URL('./fonts/RedHatText-Regular.ttf', import.meta.url).href,
  semibold: new URL('./fonts/RedHatText-SemiBold.ttf', import.meta.url).href,
  regularTnum: new URL('./fonts/RedHatText-Regular-tnum.ttf', import.meta.url).href,
  semiboldTnum: new URL('./fonts/RedHatText-SemiBold-tnum.ttf', import.meta.url).href,
  fallbackRegular: new URL('./fonts/NotoSans-GrkCyr-Regular.ttf', import.meta.url).href,
  fallbackSemibold: new URL('./fonts/NotoSans-GrkCyr-SemiBold.ttf', import.meta.url).href,
};

export type FontKey = keyof typeof fontUrls;

const cache = new Map<FontKey, Promise<ArrayBuffer>>();
export function loadFont(key: FontKey): Promise<ArrayBuffer> {
  let p = cache.get(key);
  if (!p) {
    p = fetch(fontUrls[key]).then((r) => {
      if (!r.ok) throw new Error(`font ${key}: HTTP ${r.status}`);
      return r.arrayBuffer();
    });
    cache.set(key, p);
  }
  return p;
}

export function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
