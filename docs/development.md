# Develop Tocktivity

For what the app does, see the [README](../README.md) and the [user guide](user-guide.md). For how it is put
together, see [architecture as built](architecture/overview.md). Rules for coding agents are in
[AGENTS.md](../AGENTS.md).

## Run locally

Use **Node.js 22.12 or newer** (built and tested on Node 25). Dependency versions are pinned by the lockfile.

```sh
npm ci
npm run dev        # http://localhost:5173
```

The app opens on an empty timer list. That address holds real data in this browser; nothing there is ever seeded.

**Demonstration data.** On the dev server, a `db` name in the address opens a separate database:

| Address | What you get |
|---|---|
| `http://localhost:5173/?db=demo#/` | Four fictional clients, five weeks of entries, four timers going, invoices in every status. Any name starting with `demo` is seeded the same way, so `?db=demo-2` is a second, untouched copy. |
| `http://localhost:5173/?db=perf-10000-50#/` | A large data set: 10,000 entries and 50 running timers. The two numbers can be changed. |

Seeding exists only on the dev server and in a build made with `--mode demo`. The ordinary build contains none of
it (`src/dev/` is not imported).

**Claude desktop app.** `.claude/launch.json` defines `tocktivity-dev`, the same dev server on port 5183.
`scripts/a11y.mjs` expects that port by default.

## Build

```sh
npm run build      # static files in dist/
npm run preview    # serve dist/ at http://localhost:4173
```

`dist/` is a plain static site with a service worker. See [Deploy](#deploy).

## Check and test

```sh
npm run check      # svelte-check and TypeScript, strict, then check:locales
npm run check:locales   # every language has every text, up to date, and every text is used
npm test           # unit tests: Vitest with fake-indexeddb, in Node
npm run test:e2e   # builds, then runs every end-to-end test
```

Run one unit test file or one test by name:

```sh
npm test -- src/lib/ui/fit.test.ts
npm test -- -t "stacked"
```

**End-to-end tests** (`tests/*.spec.ts`) use Playwright against the production build, served by `vite preview` on
port 5190, which Playwright starts itself. They run in the Microsoft Edge that ships with Windows
(`channel: 'msedge'` in `playwright.config.ts`), so no browser is downloaded. On another system, change `channel`
or run `npx playwright install chromium` and remove it. Each test opens its own database, so tests share nothing
and run four at a time.

To run some specs without the full suite, build first, because the tests read `dist/`:

```sh
npm run build
npx playwright test tests/frame.spec.ts --workers=4
```

| Spec | Covers |
|---|---|
| `timers.spec.ts` | The first timer, several side by side, time across sleep and reloads, a second tab, Stop with Undo, Pause all and Resume all. |
| `frame.spec.ts` | The app opening on the timers alone, opening and closing areas, the divider, the narrow layout. |
| `clients.spec.ts` | A rate changed in the list with Undo, and a project added under its client. |
| `invoices.spec.ts` | Time becoming an issued invoice and a PDF; no entry billed twice; editing a draft; paid, unpaid and void. |
| `data.spec.ts` | History totals, filters and CSV; correcting and adding entries; backup and restore; Settings saving itself. |
| `language.spec.ts` | Choosing a language: words and figures change, the choice is remembered, issued invoices stay as they were. |
| `offline.spec.ts` | After one visit, loading, tracking time and making a PDF with no network. |

Unit tests sit beside the code as `*.test.ts`.

## Languages

The words of the interface are JSON files read through [whisper-i18n](https://github.com/Shilo/whisper-i18n). Each
language is two files, so that the timers never wait for words they do not show:

| File | Holds | Loaded |
|---|---|---|
| `src/locales/<id>.json` | The timers, the frame and the start field. | Before the first paint, for the language shown only. |
| `src/locales/areas/<id>.json` | Every other screen, the reasons a change was refused, and the words printed on an invoice. | With the first area opened. |

English (`en.json` in both folders) is the source. To add or change a text:

1. Edit the English file and use the key with `t('…')`. Keys are typed, so a wrong one fails `npm run check`.
2. Run `npx whisper-i18n todo` to list what each language now lacks. [TRANSLATING.md](../src/locales/TRANSLATING.md)
   holds the tone, the fixed terms and notes on single keys.
3. Put the translations in a file outside the locale folders, `{ "de": { "nav.timers": "…" }, "fr": { … } }`, and run
   `npx whisper-i18n apply <file.json>`. It checks placeholders and plural forms, and records which English text each
   translation belongs to in `whisper-i18n.lock`. A translation changed by hand is reported as outdated.
4. Run `npm run check:locales`.

To add a language, apply a complete translation under its language tag. The file it creates in each folder is all that
is needed: the language then appears in Settings. A script other than Latin, Greek, Cyrillic, Japanese, Simplified
Chinese or Korean also needs a PDF font in `src/lib/pdf/`.

## Scripts

The browser checks use the installed Edge. Each file's header repeats its usage.

| Script | What it does | Needs |
|---|---|---|
| `node scripts/a11y.mjs [baseUrl]` | Sweeps nine screens at three widths in both themes for page overflow, unnamed controls, unlabelled fields, small targets, low contrast and keyboard focus. Writes `docs/test-results/accessibility.json`; exits 1 on any finding. | The dev server on port 5183. |
| `node scripts/perf.mjs` | Measures the budgets in [decision D18](decisions.md): first-load size, 50 running timers, History with 10,000 entries, a 100-line PDF. Writes `docs/test-results/performance.json`. | `npm run build`, then `npx vite build --mode demo --outDir dist-demo`, then `npx vite preview --outDir dist-demo --port 5191 --strictPort` left running. |
| `node scripts/shots.mjs <outDir> <name=url[@WxH][!dark][!full][^^selector...]> ...` | Takes screenshots. `!dark` uses the dark theme, `!full` the whole page, and each `^^selector` is clicked in turn to reach a state with no address of its own. | A server for the address given. |
| `node scripts/icons.mjs` | Rebuilds the logo variants and public and desktop icons. | ImageMagick 7 with librsvg. |
| `node scripts/social-preview.mjs` | Builds `public/og.png` from the inline logo and original share artwork. | ImageMagick 7 with librsvg. |

Example, the home screen in the dark theme at a phone size:

```sh
node scripts/shots.mjs docs/media "timers-phone-dark=http://localhost:5183/?db=demo-shots#/@390x844!dark"
```

Results of the last full run are in [test-results.md](test-results.md).

## Repo layout

| Path | What |
|---|---|
| `src/lib/domain/` | Pure rules with no browser APIs: time from segments, calendar rules, integer money, rates, invoice building. |
| `src/lib/db/` | The only code that touches IndexedDB: schema, the repository (every change is one transaction), backup and restore, CSV. |
| `src/lib/state/` | The store the screens read, the backup reminder, and the one-second clock that only repaints. |
| `src/lib/pdf/` | Invoice PDF: a pure layout builder and a lazily loaded Web Worker running pdfmake. |
| `src/lib/ui/` | The hash router, formatting, the rule that sizes the timers (`fit.ts`), the divider and rail state (`split.svelte.ts`), toasts, downloads, service-worker registration. |
| `src/components/` | The frame (`Shell.svelte`), the timer board and rows, the start field, panels, dialogs, the invoice paper. |
| `src/routes/` | The five screens: Timers, History, Invoices, Clients, Settings. |
| `src/styles/` | The design system in plain CSS: tokens, base, shared controls, the timer rows. |
| `src/dev/` | Fictional demonstration and performance data. Never in the real build. |
| `tests/` | End-to-end tests and their helpers. |
| `scripts/` | The four scripts above. |
| `public/` | The favicon, install icons and downloadable [brand assets](brand.md). |
| `spikes/` | The measured PDF experiment that chose pdfmake. Not part of the app. |
| `docs/` | Research, decisions, architecture, design, reviews, results. Start at the [docs index](README.md). `docs/media/` holds the README images. |
| `PRODUCT.md`, `DESIGN.md`, `.impeccable/` | Who the product is for, and the interface as built, in the form the Impeccable design skill reads. |

Dependencies point one way: `routes` and `components`, then `state`, then `db`, then `domain`.

## Deploy

There is no server, no environment variable and nothing to configure. Copy `dist/` to any static host.

- Serve it over **HTTPS** (or localhost). A service worker, and so offline use and installing, needs it.
- A shared origin such as `shilo.github.io/tocktivity/` works. Storage is per origin, not per path, but the database
  (`tocktivity`) and the `tocktivity:` keys don't collide with other apps there. Two limits: pages on that origin can read the
  data, so host only trusted apps beside it, and clearing the site's data in the browser clears every app on it.
- The router uses `#/` hashes, so no rewrite rules are needed.
- A new version is downloaded in the background and waits; the app shows an update mark on the rail and reloads
  only when the person agrees.

[The Pages workflow](../.github/workflows/pages.yml) runs the type check, unit tests and build on every push and pull
request to `main`. A push to `main` that passes is then published at <https://shilo.github.io/tocktivity/>. Run the
end-to-end tests by hand before pushing, because they need Microsoft Edge.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/). [git-history.md](git-history.md)
  lists them with what each added.
- A material product or engineering choice is recorded in [decisions.md](decisions.md) with what was rejected.
- When behaviour changes, [features.md](features.md), [limitations.md](limitations.md) and, for the interface,
  [`DESIGN.md`](../DESIGN.md) change in the same commit.
- A new dependency is added only when clearly needed, after checking its licence. When bundled packages or fonts
  change, update `public/THIRD-PARTY-NOTICES.txt`, including the packages inside pdfmake's prebuilt file.
