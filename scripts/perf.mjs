// Measures the performance budgets in docs/decisions.md (D18) against real builds, in the installed Edge.
//
//   npx vite build                                  (the real build: bundle sizes)
//   npx vite build --mode demo --outDir dist-demo   (same code plus the fictional large data set)
//   npx vite preview --outDir dist-demo --port 5191 --strictPort   (leave running)
//   node scripts/perf.mjs
//
// Prints a JSON report and writes it to docs/test-results/performance.json.
import { chromium } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const base = process.env.PERF_URL ?? 'http://localhost:5191';
const report = { measuredAt: new Date().toISOString(), browser: 'Microsoft Edge (Chromium), headless', budgets: {} };

// 1. First-load bytes: what index.html itself pulls in (entry script and stylesheet) and the words of the timers in
//    the language that needs most, gzip level 9.
{
  const html = await readFile('dist/index.html', 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  const sizes = {};
  for (const ref of refs) sizes[ref] = gzipSync(await readFile(join('dist', ref)), { level: 9 }).length;
  const js = Object.entries(sizes).filter(([k]) => k.endsWith('.js')).reduce((n, [, v]) => n + v, 0);
  const css = Object.entries(sizes).filter(([k]) => k.endsWith('.css')).reduce((n, [, v]) => n + v, 0);
  const all = await readdir('dist/assets');
  const worker = all.find((f) => f.startsWith('worker-'));
  const words = {};
  for (const file of (await readdir('src/locales')).filter((f) => f.endsWith('.json'))) {
    const id = file.slice(0, -'.json'.length);
    // Two chunks carry a language's name: the words of the timers, read before the first paint, and of the other areas.
    const { nav } = JSON.parse(await readFile(join('src/locales', file), 'utf8'));
    for (const chunk of all.filter((f) => f.startsWith(`${id}-`) && f.endsWith('.js'))) {
      const code = await readFile(join('dist/assets', chunk));
      if (code.includes(nav.dividerDrag)) words[id] = gzipSync(code, { level: 9 }).length;
    }
    if (!words[id]) throw new Error(`The build has no words of the timers for ${id}`);
  }
  const total = js + Math.max(...Object.values(words));
  report.budgets.firstLoadJs = { budgetBytesGzip: 60_000, measuredBytesGzip: total, pass: total <= 60_000, files: sizes, wordsBytesGzip: words, cssBytesGzip: css };
  if (worker) report.pdfWorkerBytesGzip = gzipSync(await readFile(join('dist/assets', worker)), { level: 9 }).length;
}

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  // Outside the test runner Playwright waits for ever by default; a missing element must fail instead.
  context.setDefaultTimeout(60_000);
  const page = await context.newPage();
  const stage = (name) => console.error(`[perf] ${name}`);

  // 2. Fifty running timers: no long task (over 50 ms) while they tick.
  {
    stage('50 timers');
    await page.goto(`${base}/?db=perf-0-50#/`, { waitUntil: 'networkidle' });
    await page.getByRole('list', { name: 'Active timers' }).getByRole('listitem').nth(49).waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1500); // let the first paint and font loading settle
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const tasks = [];
          const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries().map((e) => Math.round(e.duration))));
          observer.observe({ type: 'longtask' });
          let frames = 0;
          let worst = 0;
          let last = performance.now();
          const step = (t) => {
            frames++;
            worst = Math.max(worst, t - last);
            last = t;
            if (performance.now() - start < 10_000) requestAnimationFrame(step);
            else {
              observer.disconnect();
              resolve({ seconds: 10, timers: document.querySelectorAll('[aria-label="Active timers"] > li').length, longTasks: tasks, frames, worstFrameMs: Math.round(worst) });
            }
          };
          const start = performance.now();
          requestAnimationFrame(step);
        }),
    );
    report.budgets.fiftyTimers = { budget: 'no task over 50 ms in 10 s of ticking', ...result, pass: result.longTasks.length === 0 };
  }

  // 3. History with 10,000 entries: time from choosing "All time" to the list being drawn.
  {
    stage('history 10k');
    await page.goto(`${base}/?db=perf-10000-0#/history`, { waitUntil: 'networkidle' });
    await page.getByLabel('Period').waitFor({ timeout: 180_000 });
    await page.waitForTimeout(1000);
    // Opening History: the default view is this month, read through the date index.
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Clients' }).click();
    await page.getByRole('region', { name: 'Clients', exact: true }).waitFor();
    const open = await page.evaluate(async () => {
      const t0 = performance.now();
      document.querySelector('nav a[href$="#/history"]').click();
      while (!/\d\s+entr/.test(document.querySelector('.sum')?.textContent ?? '')) {
        if (performance.now() - t0 > 20_000) return -1;
        await new Promise((r) => requestAnimationFrame(r));
      }
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      return Math.round(performance.now() - t0);
    });
    const time = async (act, done) =>
      page.evaluate(
        async ([actSource, doneSource]) => {
          const actFn = new Function(`return (${actSource})`)();
          const doneFn = new Function(`return (${doneSource})`)();
          const t0 = performance.now();
          actFn();
          while (!doneFn()) {
            if (performance.now() - t0 > 20_000) return -1; // never reached: reported as a failure
            await new Promise((r) => requestAnimationFrame(r));
          }
          await new Promise((r) => requestAnimationFrame(() => r(null))); // the frame that painted it
          return Math.round(performance.now() - t0);
        },
        [act.toString(), done.toString()],
      );
    const allTime = await time(
      () => {
        const s = document.querySelector('select[aria-label="Period"]');
        s.value = 'all';
        s.dispatchEvent(new Event('change', { bubbles: true }));
      },
      () => /10,?000\s+entries/.test(document.querySelector('.sum')?.textContent ?? ''),
    );
    const search = await time(
      () => {
        const i = document.querySelector('input[aria-label="Search notes"]');
        i.value = 'item 7';
        i.dispatchEvent(new Event('input', { bubbles: true }));
      },
      () => /(?:^|[^\d,])(?!10,?000\b)[\d,]+\s+entr/.test(document.querySelector('.sum')?.textContent ?? ''),
    );
    // "Total by" lives in the More menu: open it first, so only the regrouping is timed.
    await page.getByRole('region', { name: 'History', exact: true }).getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Month' }).waitFor();
    const byWeek = await time(
      () => [...document.querySelectorAll('[role="menuitemradio"]')].find((b) => b.textContent.trim() === 'Month').click(),
      () => /^[A-Z][a-z]+ \d{4}$/.test(document.querySelector('.group h2')?.textContent.trim() ?? ''),
    );
    report.budgets.history10k = {
      budgetMs: 200,
      openThisMonthMs: open,
      searchAllTimeMs: search,
      regroupMs: byWeek,
      readAllTimeMs: allTime,
      pass: [open, search, byWeek].every((n) => n >= 0 && n < 200),
      note: 'readAllTimeMs is the one read of all 10,000 entries from IndexedDB; it runs off the main thread and is outside the budget (see docs/test-results.md).',
    };
  }

  // 4. A PDF of about 100 lines: from pressing the button to the file arriving.
  {
    stage('pdf');
    await page.goto(`${base}/?db=perf-10000-0#/invoices/new`, { waitUntil: 'networkidle' });
    await page.getByLabel('Time from').selectOption('custom');
    const day = (offset) => new Date(Date.now() - offset * 86_400_000).toLocaleDateString('en-CA');
    await page.getByLabel('From', { exact: true }).fill(day(152));
    await page.getByLabel('To', { exact: true }).fill(day(1));
    await page.getByLabel('Lines on the invoice').selectOption('entry');
    await page.getByRole('button', { name: 'Create draft' }).click();
    await page.getByRole('button', { name: 'Download draft PDF' }).waitFor();
    const lines = await page.locator('article table tbody tr').count();
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const download = page.waitForEvent('download');
      const t0 = Date.now();
      await page.getByRole('button', { name: 'Download draft PDF' }).click();
      const file = await download;
      runs.push(Date.now() - t0);
      if (i === 0) {
        await mkdir('docs/test-results', { recursive: true });
        await file.saveAs('docs/test-results/sample-invoice-100-lines.pdf');
      }
      await page.waitForTimeout(300);
    }
    report.budgets.pdf100Lines = { budgetMs: 2000, lines, firstMs: runs[0], laterMs: runs.slice(1), pass: runs[0] < 2000 };
  }
} finally {
  await browser.close();
}

await mkdir('docs/test-results', { recursive: true });
await writeFile('docs/test-results/performance.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
