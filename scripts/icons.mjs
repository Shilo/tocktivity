// Rebuild the checked-in branding exports. Requires ImageMagick 7 with librsvg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const ink = '#091c45';
const paper = '#fdf6ed';

function artwork(doc, path) {
  const content = doc.match(/<\/title>\s*([\s\S]*?)\s*<\/svg>/)?.[1];
  if (!content) throw new Error(`Missing artwork in ${path}`);
  return content;
}

const iconPath = 'public/brand/icon.svg';
const wordmarkPath = 'docs/design/branding/wordmark.svg';
const icon = readFileSync(fromRoot(iconPath), 'utf8');
const mark = artwork(icon, iconPath);
const wordmark = artwork(readFileSync(fromRoot(wordmarkPath), 'utf8'), wordmarkPath);

function svg(title, artwork, width = 256, height = width) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="title">
  <title id="title">Tocktivity ${title}</title>
  ${artwork}
</svg>\n`;
}

function place(artwork, x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${artwork}</g>`;
}

function fullBleed(artwork) {
  return `<rect width="256" height="256" fill="${paper}"/>\n  ${artwork}`;
}

function write(path, data) {
  const target = fromRoot(path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
}

function raster(document, width, height = width, format = 'PNG32') {
  const sized = document.replace(/(<svg\b[^>]*? )width="\d+" height="\d+"/, `$1width="${width}" height="${height}"`);
  return execFileSync('magick', ['-background', 'none', 'RSVG:-', '-strip', `${format}:-`], {
    input: sized,
    maxBuffer: 8 * 1024 * 1024,
  });
}

// The case stays inside the central 40%-radius circle after this centred transform.
const maskable = svg('maskable app icon', fullBleed(place(mark, 38.4, 38.4, 0.7)));
const appleTouch = svg('Apple touch icon', fullBleed(place(mark, 23.04, 23.04, 0.82)));

write('public/brand/icon.png', raster(icon, 1024));
write('public/favicon.svg', icon);
// The name aligns with the visually weighted centre of the case. Only the lettering adapts.
const inline = svg('inline logo', `<style>
    @media (prefers-color-scheme: dark) {
      .wordmark { fill: ${paper}; }
    }
  </style>
  ${place(mark, 0, 1, 0.87)}
  <g class="wordmark" fill="${ink}">${place(wordmark, 247, 56, 1)}</g>`, 954, 224);
write('public/brand/inline.svg', inline);

const web = 'public/icons';
for (const size of [192, 512]) {
  write(`${web}/icon-${size}.png`, raster(icon, size));
  write(`${web}/icon-maskable-${size}.png`, raster(maskable, size, size, 'PNG24'));
}
write(`${web}/apple-touch-icon.png`, raster(appleTouch, 180, 180, 'PNG24'));
for (const size of [16, 32, 48]) write(`${web}/favicon-${size}.png`, raster(icon, size));

// ICO supports PNG-compressed frames. Keep 32 px first for the Windows development icon.
function ico(sizes) {
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  const frames = [];
  let offset = header.length;
  for (const [index, size] of sizes.entries()) {
    const png = raster(icon, size);
    const entry = 6 + index * 16;
    header[entry] = header[entry + 1] = size % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    frames.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, ...frames]);
}

function icns() {
  const frames = [];
  for (const [type, size] of [
    ['icp4', 16], ['icp5', 32], ['icp6', 64], ['ic07', 128], ['ic08', 256], ['ic09', 512],
    ['ic10', 1024], ['ic11', 32], ['ic12', 64], ['ic13', 256], ['ic14', 512],
  ]) {
    const png = raster(icon, size);
    const entry = Buffer.alloc(8);
    entry.write(type);
    entry.writeUInt32BE(entry.length + png.length, 4);
    frames.push(entry, png);
  }
  const header = Buffer.alloc(8);
  header.write('icns');
  header.writeUInt32BE(header.length + frames.reduce((size, frame) => size + frame.length, 0), 4);
  return Buffer.concat([header, ...frames]);
}

write(`${web}/favicon.ico`, ico([32, 16, 48]));
const desktop = 'desktop/src-tauri/icons';
for (const [name, size] of [['32x32', 32], ['128x128', 128], ['128x128@2x', 256], ['icon', 512]]) {
  write(`${desktop}/${name}.png`, raster(icon, size));
}
write(`${desktop}/icon.ico`, ico([32, 16, 20, 24, 40, 48, 64, 96, 128, 256]));
write(`${desktop}/icon.icns`, icns());
console.log('Wrote the logo variants and web and desktop icons.');
