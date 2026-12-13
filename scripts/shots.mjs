// Capture screenshots of pages for visual review.
// Usage: node scripts/shots.mjs <outDir> <name=url[@WxH][!dark][!full][^^selector...]> [...]
//   Each ^^selector is clicked in turn after the page loads (to reach a state that has no URL of its own).
//   e.g. node scripts/shots.mjs docs/design/shots a-timers=file:///.../a-lanes.html@1440x900
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const [outDir, ...targets] = process.argv.slice(2);
if (!outDir || targets.length === 0) {
  console.error('usage: node scripts/shots.mjs <outDir> <name=url[@WxH][!dark][!full]> ...');
  process.exit(1);
}
await mkdir(outDir, { recursive: true });

// Uses the installed Edge so no separate browser download is needed.
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const target of targets) {
    const eq = target.indexOf('=');
    const name = target.slice(0, eq);
    const [first, ...clicks] = target.slice(eq + 1).split('^^');
    let rest = first;
    const flags = new Set();
    for (const flag of ['!dark', '!full']) {
      if (rest.includes(flag)) {
        flags.add(flag);
        rest = rest.replace(flag, '');
      }
    }
    const at = rest.lastIndexOf('@');
    const url = at > 0 ? rest.slice(0, at) : rest;
    const [width, height] = (at > 0 ? rest.slice(at + 1) : '1440x900').split('x').map(Number);
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: width < 600 ? 2 : 1,
      colorScheme: flags.has('!dark') ? 'dark' : 'light',
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    for (const selector of clicks) {
      await page.locator(selector).first().click();
      await page.waitForTimeout(700);
    }
    await page.screenshot({ path: join(outDir, `${name}.png`), fullPage: flags.has('!full') });
    await context.close();
    console.log(`saved ${name}.png`);
  }
} finally {
  await browser.close();
}
