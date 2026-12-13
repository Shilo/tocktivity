// Renders the install icons from public/favicon.svg with the installed Edge, so the PNGs are always
// derived from the one vector source. Run: node scripts/icons.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const svg = await readFile('public/favicon.svg', 'utf8');
// A maskable icon is cropped to a circle or squircle by the platform: full-bleed ground, mark at 62%.
const inner = svg.slice(svg.indexOf('<g '), svg.lastIndexOf('</svg>'));
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#16263a"/><g transform="translate(12.16 12.16) scale(0.62)">${inner}</g></svg>`;

const targets = [
  { name: 'icon-192.png', size: 192, source: svg },
  { name: 'icon-512.png', size: 512, source: svg },
  { name: 'icon-maskable-512.png', size: 512, source: maskable },
  { name: 'apple-touch-icon.png', size: 180, source: maskable },
];

await mkdir('public/icons', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const t of targets) {
    const page = await browser.newPage({ viewport: { width: t.size, height: t.size } });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${t.size}px;height:${t.size}px}</style>${t.source}`);
    await page.screenshot({ path: `public/icons/${t.name}`, omitBackground: true });
    await page.close();
    console.log(`wrote public/icons/${t.name}`);
  }
} finally {
  await browser.close();
}
