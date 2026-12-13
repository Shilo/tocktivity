Written by Claude Opus 5.5 (`claude-opus-5-5`), Implementation Agent, 13 Dec 2026.

# Spike: PDF invoice generator — pdfmake 0.3 vs jsPDF + AutoTable

Decision input for D8/D15. Both candidates are fully built against the same `InvoiceDocument` and the same fixtures. Both run in a **module Web Worker**, load only when generation is requested, and use local Red Hat Text fonts. They produce nearly identical pages, so the choice comes down to cost, risk and how much typesetting code we would own. Code lives in `spikes/pdf/`. PDFs and PNGs are in `spikes/pdf/out/`.

## Recommendation

**pdfmake 0.3.16.** The page looks the same with either library, but pdfmake gives us the hard parts as features:

- real OpenType tabular figures (`fontFeatures: ['tnum','lnum']`);
- kerning;
- per-run font switching for the Greek/Cyrillic fallback;
- Unicode line breaking;
- rows taller than a page;
- Page N of M;
- continuation headers.

With jsPDF I had to write and now own a small text engine: run-aware wrapping, character breaking and per-run font switching. I also had to custom-draw every body cell, slice tall rows by hand and build tabular-figure font files at build time. jsPDF also accepts only TTF, and with WOFF or WOFF2 it fails **silently**: it falls back to Helvetica and outputs garbled text.

The price of pdfmake is **+131 KiB gzip of lazily loaded worker code** (393 vs 263 KiB gzip on first export, fonts included) and about **2.5–3× longer generation**. That time is spent entirely in the worker: no main-thread long task was observed for either library. If the lead weights first-export bytes above owned code, jsPDF is a viable fallback. Its implementation here is complete and handles every fixture.

## Exact versions

| Package | Version | Role |
|---|---|---|
| pdfmake | 0.3.16 (bundles pdfkit 0.21.0, fontkit 3.0.0, linebreak 2.2.0) | candidate A, imported as `pdfmake/build/pdfmake` |
| jspdf | 4.2.1 | candidate B |
| jspdf-autotable | 5.0.9 | candidate B, `import { autoTable }` |
| vite | 8.4.2 (`worker.format: 'es'`) | spike page and production build |
| typescript | 6.0.3 | |
| playwright-core | 1.66.0, `chromium.launch({ channel: 'msedge' })` | one headless Edge at a time, closed in `finally` |
| pdfjs-dist + @napi-rs/canvas | 6.5.438 + 1.2.1 | PNG rendering and text extraction in Node |
| pdftotext | xpdf 4.06 (in `/ucrt64/bin`) | second text extractor |
| Red Hat Text | v1.030 static TTF, Regular + SemiBold, `RedHatOfficial/RedHatFont@master fonts/Proportional/RedHatText/ttf`, OFL-1.1 | the app face |
| Noto Sans | v2.015 unhinted TTF (notofonts.github.io), subset to Greek + Cyrillic, OFL-1.1 | fallback face |

## Measurements

Environment: Vite **production build** served by `vite preview` on localhost and headless Edge. Each cold run uses a fresh browser context with an empty cache. "Round trip" runs from the main-thread request to receiving the bytes. Cold includes worker creation, chunk fetch, parse and evaluation, font fetch and generation. Warm is the median of five runs on the same worker. The `long` fixture triggers the keep-together rule in both libraries, so its times include **two layout passes**. Raw data is in `out/bench.json`, `out/bench-cpu4x.json`, `out/sizes.txt` and `out/inspect.json`.

| | pdfmake 0.3.16 | jsPDF 4.2.1 + AutoTable 5.0.9 |
|---|---|---|
| **Worker chunk**, gzip / brotli | **308.3 / 260.7 KiB** (839.5 KiB raw) | **142.6 / 119.0 KiB** (440.3 KiB raw) |
| Fonts always fetched, gzip / brotli | 85.1 / 69.9 KiB (RHT Regular + SemiBold TTF) | 120.3 / 99.0 KiB (the same, plus two tnum-frozen numeric subsets) |
| **First export total**, gzip / brotli | **393.4 / 330.6 KiB** | **262.9 / 218.0 KiB** |
| Fallback fonts, only when Greek/Cyrillic is present | +82.1 KiB gzip (Noto Grk/Cyr Regular + SemiBold) | +82.1 KiB gzip (same) |
| Emitted but never fetched | — | html2canvas 45.5, canvg 47.9, dompurify 12.0 KiB gzip (lazy optional chunks of jsPDF) |
| **Main entry chunk** | 4.1 KiB gzip, shared by both. It contains no PDF code and references only the two worker URLs (`out/sizes.txt` scan). Network on page load: the document and `index-*.js` only. The worker chunk and fonts are first fetched on the first **Generate**. | same |
| `short` cold round trip (worker part) | 223 ms (102 ms; fonts 19) | 92 ms (56 ms; fonts 16) |
| `short` warm median | 36 ms | 14 ms |
| `long` (60 lines, 5 pages) cold | 360 ms (241 ms) | 149 ms (111 ms) |
| `long` warm median | 132 ms | 46 ms |
| `edge` first run (adds fallback fonts) | 125 ms | 37 ms |
| Longest main-thread task during generation | **none ≥ 50 ms** (PerformanceObserver `longtask`, every run) | **none ≥ 50 ms** |
| Largest rAF frame gap during generation | 17 ms, no dropped frame. With the main thread throttled 4× (CDP): 33 ms, one frame. | 17 ms; 34 ms at 4× |
| PDF size short / long / edge / tall | **22.9 / 37.9 / 35.1 / 31.2 KB** | 33.6 / 47.4 / 50.3 / 40.9 KB |
| Text extractable | Yes. Every amount, total, both party names (é ß ł Greek Cyrillic) and every payment line was found by both pdftotext and pdf.js in all 4 PDFs. | Yes, same check, all 4 PDFs |
| Fonts embedded / subsetted | Yes / yes. TrueType Type0 + ToUnicode with proper subset tags (`CZZZZZ+RedHatText-Regular`). | Yes / yes. The font program is 18 KB instead of 89 KB, but there is **no subset tag**, and the BaseFont is the jsPDF alias (`/RedHat`), the same name for both weights. This is cosmetic, but a PDF/A validator would flag it. |
| Kerning | Yes (fontkit shaping) | **No.** Widths match unkerned advances exactly; lines are 0.1–0.6% wider. |
| Tabular figures | Native: `fontFeatures: ['tnum','lnum']`. Verified: `1111.11` measures 38.5 pt with tnum and 20.5 pt without. | jsPDF cannot apply OpenType features. Workaround: `scripts/build_fonts.py` freezes `zero.tf…nine.tf` into the cmap of a 31 KB numeric subset used for figure cells. |
| Font formats accepted | **TTF, WOFF and WOFF2 all work** (Node test, `scripts/font-formats.mjs`). | **TTF only.** WOFF/WOFF2 logs `No unicode cmap for font`, does not throw, and silently renders Helvetica with corrupted text. |
| Layout code (non-blank, non-comment) | **285 lines**, `src/gen-pdfmake.ts` | **330 lines**, `src/gen-jspdf.ts`, of which 88 are a run-aware text engine |

Timings are from one desktop machine. CDP CPU throttling slows only the page's main thread, not the worker; worker times were unchanged at 4×. Treat absolute numbers as relative only. Localhost transfer excludes real network time. Use the gzip and brotli sizes for that.

## How painful was each requirement

| Requirement | pdfmake | jsPDF + AutoTable |
|---|---|---|
| Repeated table header | `headerRows: 1`. Trivial. | `showHead: 'everyPage'`. Trivial. |
| Rows never split | `dontBreakRows: true` | `rowPageBreak: 'avoid'`, but see "tall rows" |
| Row taller than a page (proposal B release check) | Works natively: moves to a fresh page, continues, figures printed once (`out/pdfmake-tall-p2.png`). | Initially **crashed**: `TypeError: Cannot read properties of undefined (reading 'desc')` in `didDrawCell`, because AutoTable splits the row but cannot split a custom-drawn cell. Fixed by pre-slicing tall rows into page-sized visual rows. |
| Totals kept together **with the last two rows** | `unbreakable: true` keeps the block together. Keeping it with the rows needed a **two-pass** layout: pass 1 observes pages through `pageBreakBefore`, and pass 2 splits the table so the last two rows start a page with the header. Returning `true` from `pageBreakBefore` for a node inside a cell **splits the row**: the description moved and the figures stayed (seen and fixed). | Same two-pass idea: render, check `closingPage > rowPage[n-2]`, re-render with the table split. Similar effort. |
| Page N of M | `footer(page, count)`. Trivial. | Loop over `setPage(p)` after layout. Easy. |
| Slim continuation header | `header(page)`, with the top margin sized for it. Page 1 pulls its content up with a negative margin. Easy. | `willDrawPage` hook, with a guard against drawing it twice when a table restarts. Easy. |
| Tabular figures | One property | Build-time font surgery plus a second font family (above) |
| Long words / references wrapping | Default Unicode breaking is good. But an unbroken token of 28+ characters **silently widened the `*` column and pushed Hours, Hourly Rate and Amount off the page** (no error). Fixed by giving long tokens their own inline with `wordBreak: 'break-all'`. | `splitTextToSize` is single-font only. Our own `wrap()` does greedy word wrap with character fallback. It works and is ours to maintain. |
| Mixed fonts in one line (Greek/Cyrillic fallback) | Inline arrays `[{text, font:'Fallback'}]`: native. | One font per `text()` call and one style per AutoTable cell. Needed our run engine and custom drawing of every body cell, so AutoTable only paginates and sizes rows. |
| Baseline alignment, description vs figures | Automatic | AutoTable's own text sat about 2 pt above our description baseline. Fixed by drawing the figures ourselves. |

## Problems hit (both candidates)

1. **Red Hat Text has no Greek or Cyrillic glyphs** (fontkit check of v1.030; the 5.0.0 notes add none). The edge fixture would print .notdef boxes in both libraries. Fix: a Noto Sans Greek+Cyrillic subset (`NotoSans-GrkCyr-*.ttf`, 87 KB each). `src/text-runs.ts` splits text into runs. The fallback is fetched **only when the document needs it**, which doubles as the preflight that proposal B asks for. Neither library falls back per glyph by itself.
2. **`@fontsource/red-hat-text` is unsuitable for PDF.** It ships WOFF/WOFF2 split into `latin` and `latin-ext` files, so no single file covers a whole name. I used the official TTFs.
3. **Red Hat Text SemiBold v1.030 has a tabular-figure bug:** `nine.tf` advances 637 units instead of 600. Bold figures containing a 9 shift by about 0.5 pt at 14 pt. Report this upstream or patch it at build time.
4. Vite emits jsPDF's optional `html2canvas`, `canvg` and `dompurify` as lazy chunks, which are never fetched. Aliasing them to empty modules would tidy the build. `core-js` comes in through jsPDF (postinstall warning).
5. pdf.js in Node renders boxes unless `disableFontFace: true` is set (fixed in `scripts/inspect.mjs`).
6. pdfmake draws table rules per cell. At 2× in pdf.js there are faint anti-aliasing seams where columns meet. They are not visible at 1×. I did not check Acrobat or PDFium.

## Layout decisions taken beyond the spec (for the lead to accept or reject)

- Structure follows research 03 §G: the name in the accent colour (`--deep #013441`, its only use) with the address below, and "Invoice" (26 pt semibold) with the meta block on the right, baselines aligned. The second band has "Bill to" on the left and an **Amount due** summary on the right. Proposal B §G puts the parties left and right instead. I followed research 03 because it is more specific.
- Payment instructions are **kept together with the totals** ("directly under the total"). On `long` and `edge` this moves the last two rows, the totals and the payment block to a new page, which leaves white space on the previous page.
- When there is no discount and no tax, the **Subtotal row is omitted** as well as the Discount and Tax rows (it would repeat the Total). This is decided in the projection, not the renderer.
- Footer: registration and tax ID on the left, `INV-… · Page N of M` on the right. Continuation header: `INV-… · client` above a hairline.
- Margins 48 pt at the sides, 46 pt at the top of page 1, 74 pt on continuation pages and 66 pt at the bottom. Numeric columns are 56/90/90 pt, rows have 7 pt padding and there is a 0.4 pt hairline between rows. The header rule and the closing rule are 0.75 pt ink, and the totals block is 236 pt wide.

## Maintenance facts (verified 13 Dec 2026)

| | pdfmake | jsPDF | jspdf-autotable |
|---|---|---|---|
| Latest release | 0.3.16, 2026-12-04 (npm). Seven releases from 0.3.10 to 0.3.16 between Jun and Dec 2026. | 4.2.1, 2026-03-17. No release in about 9 months; repo pushed 2026-12-11. | 5.0.9, 2026-10-15 |
| Licence file | MIT, "Copyright (c) 2014-2015 bpampuch, 2016-2026 liborm85". The GitHub API reports `NOASSERTION`, but the file is the standard MIT text. Default Roboto VFS not used. | MIT, "(c) 2010-2025 James Hall … (c) 2015-2025 yWorks GmbH" | MIT, "(c) 2014 Simon Bengtsson" |
| Stars / open issues | 12.4k / 188 | 31.3k / 125 | 2.5k / 26 |
| Relevant open issues | #38 "Web Worker Compatibility" (old, still open; 0.3.16 works in a module worker, shown here). #2472 code splitting. #2971 `*` widths cropping the right border (related to our long-token problem). #2981 `require(esm)` (Node only, fontkit 3). #2742 variable fonts. | #3242 no contextual alternates or ligatures (no OpenType features). #2276 no OTF. #3964 canvg@4 for ESM. #3867 Arabic shaping. | #1017 "blocks the UI with large amount of data" (moot inside a worker) |

Both libraries ran in a Vite **module** worker unchanged. Neither bundle contains `eval` or `new Function`, so both are compatible with a strict CSP.

## Not measured or not working

- **Real network transfer** and mobile engines (Safari, Firefox, Android). Only headless Edge (Chromium) on one desktop was used.
- **Viewer coverage:** pages were rendered with pdf.js only. Acrobat and PDFium were not checked, and PDF/A conformance was not checked.
- **RTL and CJK** are untested. Neither library does bidirectional layout. The fallback approach would extend to them with more fonts.
- pdfmake with **WOFF2 fonts in the worker** was not wired; it was proven only in Node. WOFF2 would save about 10 KiB per face over brotli-served TTF.
- A pdfmake **ESM source build** (possibly smaller than the prebuilt UMD with core-js) was not tried.
- Main-thread probes ran while the page was otherwise idle. Generation during active timer interaction was not exercised.

## PNG files to look at first

1. `spikes/pdf/out/pdfmake-short-p1.png`: the one-page invoice, the typical case.
2. `spikes/pdf/out/pdfmake-long-p5.png`: last page; the two last rows, the totals and the payment block kept together under a repeated header and continuation header.
3. `spikes/pdf/out/pdfmake-edge-p1.png`: US Letter; mixed Latin, Greek and Cyrillic in the name and address; €1.2 M amounts; a 300-character description; total-only totals.
4. `spikes/pdf/out/compare-short-p1.png`, `compare-long-p2.png`, `compare-long-p5.png` and `compare-edge.png`: pdfmake (left) and jsPDF (right) side by side.
5. `spikes/pdf/out/pdfmake-tall-p2.png` and `jspdf-tall-p2.png`: a row taller than a page.
6. All pages: `spikes/pdf/out/{pdfmake,jspdf}-{short,long,edge,tall}-p<N>.png`, next to the PDFs and the extracted `.txt` files.

## Reproduce

```sh
cd spikes/pdf
npm install
npx vite build
node scripts/bench.mjs 5        # timings, network, main-thread probes; writes out/*.pdf + bench.json (one Edge)
node scripts/bench.mjs 5 4      # same with 4x main-thread CPU throttle -> bench-cpu4x.json
node scripts/one.mjs pdfmake tall && node scripts/one.mjs jspdf tall
node scripts/inspect.mjs        # PNGs, text extraction checks, font report -> inspect.json
node scripts/sizes.mjs          # gzip/brotli per asset + main-entry scan -> sizes.json
py scripts/build_fonts.py <dir with NotoSans-{Regular,SemiBold}.ttf>   # derived fonts (already in src/fonts)
```

`spikes/pdf/node_modules` is about 222 MB (the canvas binary, pdf.js and Vite). It can be deleted once the decision is made, and `npm install` restores it.
