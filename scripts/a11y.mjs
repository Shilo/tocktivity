// A mechanical accessibility sweep of every screen, in the installed Edge. It does not replace a person with a
// screen reader; it catches what a machine can: page overflow, unnamed controls, unlabelled fields, small
// targets, low text contrast, and whether keyboard focus is visible and reaches everything.
//
//   npm run dev -- --port 5183        (leave running; the demo data needs a dev or demo build)
//   node scripts/a11y.mjs [baseUrl]
//
// Prints a JSON report and writes it to docs/test-results/accessibility.json. Exits 1 if anything is found.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2] ?? 'http://localhost:5183';
const screens = [
  ['timers', '#/', []],
  ['timers-empty', '#/', [], 'a11y-empty'],
  ['history', '#/history', []],
  ['invoices', '#/invoices', []],
  ['invoice-builder', '#/invoices', ['a.rowlink.ready']],
  ['invoice-draft', '#/invoices', ['a.rowlink.inv']],
  ['invoice-issued', '#/invoices', ["a.rowlink.inv:has-text('INV-0003')"]],
  ['clients', '#/clients', []],
  ['settings', '#/settings', []],
];
const sizes = [
  [1440, 900],
  [390, 844],
  [320, 640],
];

/** Runs in the page. */
function sweep() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[inert], [hidden], .vh');
  };
  const describe = (el) => {
    const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${text}"`;
  };
  const out = { overflow: null, unnamed: [], unlabelled: [], small: [], contrast: [] };

  if (document.documentElement.scrollWidth > innerWidth + 1) out.overflow = `${document.documentElement.scrollWidth} > ${innerWidth}`;

  for (const el of document.querySelectorAll('a[href], button, [role="button"], input, select, textarea, [tabindex]')) {
    if (!visible(el) || el.tabIndex < 0) continue;
    const named =
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby').split(' ')[0])) ||
      (el.labels && el.labels.length) ||
      el.textContent.trim();
    if (!named) (el.matches('input, select, textarea') ? out.unlabelled : out.unnamed).push(describe(el));
    // WCAG 2.2 AA (2.5.8): 24 by 24 CSS pixels, unless the target is inline in a sentence.
    const r = el.getBoundingClientRect();
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    const hidden = el.matches('input[type="checkbox"], input[type="radio"], input[type="file"]');
    if (!inline && !hidden && (r.width < 23.5 || r.height < 23.5)) // half a pixel of slack for font rounding
      out.small.push(`${describe(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }

  // Text contrast against the nearest opaque background.
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (css) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = '#000';
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const backgroundOf = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a === 1) break;
    }
    let bg = rgb(getComputedStyle(document.documentElement).backgroundColor);
    if (bg.a === 0) bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const c of layers.reverse()) bg = over(c, bg);
    return bg;
  };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue;
    const el = node.parentElement;
    if (!el || !visible(el) || el.closest('[aria-hidden="true"], [disabled], [aria-disabled="true"]')) continue;
    const style = getComputedStyle(el);
    if (Number(style.opacity) < 1) continue;
    const bg = backgroundOf(el);
    const fg = over(rgb(style.color), bg);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const px = parseFloat(style.fontSize);
    const large = px >= 24 || (px >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) {
      const key = `${style.color}|${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.contrast.push(`${ratio.toFixed(2)}:1 ${describe(el)} ${style.color} on rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`);
    }
  }
  return out;
}

const report = { checkedAt: new Date().toISOString(), base, findings: [], keyboard: {} };
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const scheme of ['light', 'dark']) {
    for (const [width, height] of sizes) {
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce' });
      context.setDefaultTimeout(30_000);
      const page = await context.newPage();
      for (const [name, hash, clicks, db] of screens) {
        await page.goto(`${base}/?db=${db ?? 'demo-a11y'}${hash}`, { waitUntil: 'networkidle' });
        await page.reload({ waitUntil: 'networkidle' }); // the hash alone does not reload the page
        await page.evaluate(() => document.fonts.ready);
        for (const selector of clicks) {
          await page.locator(selector).first().click();
          await page.waitForTimeout(500);
        }
        const found = await page.evaluate(sweep);
        for (const [kind, value] of Object.entries(found)) {
          const items = Array.isArray(value) ? value : value ? [value] : [];
          for (const item of items) report.findings.push({ screen: name, scheme, width, kind, item });
        }
      }
      await context.close();
    }
  }

  // Keyboard: Tab through the Timers screen. Every stop must show a focus ring, and the walk must reach the last timer.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${base}/?db=demo-a11y#/`, { waitUntil: 'networkidle' });
  const stops = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      // A field may draw its ring on the box that wraps it (:focus-within).
      const ring = [el, el.parentElement, el.parentElement?.parentElement].some((n) => {
        if (!n) return false;
        const s = getComputedStyle(n);
        return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
      });
      return { name: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 50) || el.tagName, ring };
    });
    if (!stop) break;
    if (stops.length && stop.name === stops[0].name) break; // wrapped round
    stops.push(stop);
  }
  report.keyboard = {
    screen: 'timers',
    stops: stops.length,
    first: stops.slice(0, 4).map((s) => s.name),
    withoutFocusRing: stops.filter((s) => !s.ring).map((s) => s.name),
    reachesPauseAll: stops.some((s) => /^(Pause|Resume) (all|\d+)$/.test(s.name)),
  };
  await context.close();
} finally {
  await browser.close();
}

await mkdir('docs/test-results', { recursive: true });
await writeFile('docs/test-results/accessibility.json', JSON.stringify(report, null, 2) + '\n');
const bad = report.findings.length + report.keyboard.withoutFocusRing.length + (report.keyboard.reachesPauseAll ? 0 : 1);
console.log(JSON.stringify({ findings: report.findings.length, keyboard: report.keyboard }, null, 2));
const byKind = {};
for (const f of report.findings) (byKind[`${f.kind}: ${f.item}`] ??= []).push(`${f.screen}@${f.width}/${f.scheme}`);
for (const [k, where] of Object.entries(byKind)) console.log(`- ${k}\n    ${[...new Set(where)].slice(0, 8).join(', ')}`);
process.exit(bad ? 1 : 0);
