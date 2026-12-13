# Tocktivity

A calm time tracker for freelancers. Run several timers at once, keep a dependable record of the work, and turn that
record into invoices and PDFs. It is a web app that stores everything in your browser: no account, no server.

- **Several timers at once.** Starting a timer never stops another. Each has its own pause, resume and stop.
- **Time that survives.** Elapsed time is worked out from saved timestamps, so reloads, sleep, a closed tab or a
  restarted computer do not lose or distort it.
- **Invoices from tracked time.** Choose a client, tick the entries, check the page, issue it, download the PDF.
  An entry can only ever be on one invoice.
- **Works offline and can be installed** like an app.

## Run it

Requires Node.js 22.12 or newer (built and tested on Node 25).

```sh
npm install
npm run dev        # development server at http://localhost:5173
```

Open `http://localhost:5173/?db=demo#/` in development to get a separate database filled with fictional
demonstration data (four clients, five weeks of entries, invoices in every status). Any `?db=demo…` name is seeded;
your real data at the plain address is never touched.

## Build it

```sh
npm run build      # static files in dist/
npm run preview    # serve the build at http://localhost:4173
```

`dist/` is a plain static site. Host it on any static file server over HTTPS (a service worker needs HTTPS or
localhost). There is nothing to configure and no backend.

## Check it

```sh
npm run check      # svelte-check and TypeScript, strict
npm test           # unit tests (Vitest, fake-indexeddb)
npm run test:e2e   # builds, then runs the end-to-end tests in the installed Microsoft Edge
```

Two more checks need a server running first; each file's header says how: `node scripts/a11y.mjs` sweeps every
screen for overflow, unnamed controls, small targets, low contrast and keyboard focus, and `node scripts/perf.mjs`
measures the performance budgets. Results are in `docs/test-results.md`.

The end-to-end tests use the Edge that ships with Windows (`channel: 'msedge'`), so no browser download is needed.
On another system, change `channel` in `playwright.config.ts` or run `npx playwright install chromium` and remove it.

## Where things are

| Path | What |
|---|---|
| `src/lib/domain/` | Pure logic: time from segments, calendar rules, integer money arithmetic, rates, invoice building. |
| `src/lib/db/` | IndexedDB schema and the repository (every change is one transaction), backup and restore, CSV. |
| `src/lib/pdf/` | Invoice PDF: a lazily loaded Web Worker running pdfmake. |
| `src/lib/state/` | The app store and the one-second clock that only redraws. |
| `src/components/`, `src/routes/` | Svelte 5 components and the five screens. |
| `src/styles/` | The design system: tokens, base, shared controls, the timer list. |
| `tests/` | End-to-end tests. Unit tests sit beside the code as `*.test.ts`. |
| `docs/` | Research, decisions, architecture, design concepts and screenshots, reviews, test results. |

Start with `docs/README.md` for a guide to the documents.

## Your data

Everything lives in this browser's storage on this device. Clearing the browser's site data, or losing the device,
loses the data unless you have a backup file. **Settings → Download backup** saves one JSON file with everything;
**Restore from a backup** replaces the current data with a file, after saving a safety copy first. The app reminds you
when a week has passed with changes and no backup. See `docs/limitations.md`.

## Licences

Application code: see `LICENSE` if present; otherwise all rights reserved by the repository owner. Fonts: Red Hat
Text, Archivo and Noto Sans are under the SIL Open Font License 1.1 (licence files beside the fonts). Libraries:
`idb` (ISC), `pdfmake` (MIT).
