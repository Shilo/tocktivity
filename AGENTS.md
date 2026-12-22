# Tocktivity

Make every tick and tock count. A time tracker for freelancers: run several timers at once, track hours by client and project, and turn them into PDF invoices, all in your browser with no account.

Tech stack: Node.js 22.12 or newer; strict TypeScript 6; Svelte 5 with Runes (not SvelteKit); Vite 8; plain CSS with custom properties (no UI kit, no CSS framework); IndexedDB through idb; pdfmake in a Web Worker; vite-plugin-pwa; Vitest with fake-indexeddb; Playwright Test in the installed Microsoft Edge. Exact versions are in package.json and the lockfile.

Tocktivity is a fully client-side, local-first web app: no account, no server, no sync. The browser holds the program (cached by a service worker, installable, usable offline) and the data (IndexedDB). The build is a folder of static files.
A timer is data, not a running process: an entry stores segments of start and end timestamps, and elapsed time is always computed from them, so a reload, sleep or restart cannot lose or distort time. Any number of timers run side by side; starting one never stops another.
Every write goes through one repository in one transaction and names the revision it saw; a stale write is refused and the screen re-reads. An entry can be on at most one invoice. An issued invoice is a frozen snapshot that the screen and the PDF both draw from. Money is whole minor units and time is whole seconds, with integer arithmetic throughout.
The app opens on the timers alone. History, Invoices, Clients and Settings open on request from a rail of icons: beside the timers with a draggable divider in a wide window, over them in a narrow one. The timers are sized to the window.
Quality bar: data loss is unacceptable; amounts on an invoice are exact to the cent; a change is shown as done only after it is saved. Design: simplicity first, the timers are the main thing on screen, low text and element density, dark and light themes, every screen size from 320px.

## Docs

- Index: docs/README.md
- Decisions and their reasons: docs/decisions.md (the frame is D24; budgets are D18)
- Accepted limits: docs/limitations.md
- Setup, commands and scripts in full: docs/development.md
- Before editing this file: docs/agent-instructions.md

## Code

- Dependencies point one way: routes and components, then lib/state, then lib/db, then lib/domain. lib/domain imports nothing and uses no browser APIs.
- Only lib/db touches IndexedDB, and screens change data only through the repository (lib/db/repo.ts). Data-layer rules: docs/architecture/data-layer-spec.md; read it before changing the schema, the repository, backup or restore.
- Never keep elapsed time in a counter. The one-second clock (lib/state/clock.svelte.ts) only repaints; durations come from lib/domain/time.ts.
- No floating-point arithmetic on money or invoice hours: use lib/domain/money.ts and lib/domain/invoice.ts. Amounts are written and read as text in lib/domain/money-text.ts.
- The invoice says Hours, Hourly Rate and Amount. Quantity and unit price are internal names only; nothing should read like an inventory or sales app, in any language.
- An issued invoice is drawn from its snapshot and is never recomputed.
- Timer sizing: lib/ui/fit.ts mirrors the row sizes in src/styles/lanes.css. Change them together and update fit.test.ts.
- First load stays at or under 60 kB of gzipped JavaScript (D18). Keep pdfmake, the editors and anything not needed for the timers behind a dynamic import.
- src/dev/ is fictional demonstration and performance data; it must never be imported by the real build.

## Localization

- Every text a person can see or hear is a key read with t from whisper-i18n: src/locales/en.json for the timers and the frame, src/locales/areas/en.json for everything else. No text in components, the store or the data layer.
- A new or changed English text needs its translations in the same change. Read src/locales/TRANSLATING.md, then write them with npx whisper-i18n apply <file.json>, never by hand; npm run check:locales must report nothing missing, outdated or unused.
- The words of the timers count toward the first load (D18). A text no timer shows belongs in src/locales/areas.
- Format numbers, money and dates with formatLocale() (lib/state/app.svelte.ts). The words of an issued invoice come from its snapshot, not from t.
- Check a new control in German and Japanese at 320 pixels: the first is long, the second has no spaces.

## Design

- Use the Impeccable design skill for UI design, polish and review, including delegated work, with PRODUCT.md and DESIGN.md as context.
- DESIGN.md and .impeccable/design.json record the interface as built. Update both in the change that alters the frame, a component or a token.
- Style with the tokens in src/styles/tokens.css and the shared controls in src/styles/ui.css; add no UI kit or CSS framework.
- Home is the timers and nothing else (D24). Do not add panels, summaries or notices to it; a notice is a mark on an existing control.
- Check visual changes in the running app in dark mode first, then light, at 1440, 390 and 320 pixels wide.
- Screens edit things in place and save on leaving a field; no Save buttons and no form pages (D23).

## Commands

- npm run dev serves on port 5173; the saved launch config tocktivity-dev uses 5183, which scripts/a11y.mjs expects.
- Demo data: add ?db=demo-<anything> before the hash on the dev server for a separate seeded database; ?db=perf-<entries>-<timers> makes a large one. The plain address is the real data and is never seeded.
- Types and locale files: npm run check
- Unit tests: npm test [-- <file filter>] [-t "<name>"]
- End-to-end tests run against the production build in dist/: npm run test:e2e builds and runs the whole suite. For some specs, npm run build, then npx playwright test tests/<name>.spec.ts --workers=4. A stale dist/ tests old code.
- Accessibility sweep: node scripts/a11y.mjs with the dev server on 5183. Performance budgets: node scripts/perf.mjs (its header lists the two builds and the preview it needs).
- Screenshots: node scripts/shots.mjs <outDir> <name=url[@WxH][!dark][!full][^^selector...]>
- Add a dependency only when it is clearly needed, check its licence, and commit the lockfile.

## Testing

- Run the full set once, when the change is complete: npm run check, npm test, npm run build, and the end-to-end specs that cover what you changed (the whole suite for the frame, the store, the repository or shared components). Skip them for docs-only changes.
- Before that, run only the test that reproduces the bug or covers the code you are changing.
- Test at the cheapest level that proves it: unit tests beside the code (*.test.ts) for logic, end-to-end only for wiring and user flows. A bug fix gets one regression test.
- End-to-end tests use the installed Edge (channel msedge); never download a browser. Each test opens its own database (helpers in tests/helpers.ts), so tests do not share state.
- Spec names in tests/ match their areas; frame.spec.ts covers the rail, opening and closing areas and the divider; data.spec.ts covers History, Settings, backup and restore; language.spec.ts covers choosing a language. The other specs read the English interface.
- After interface changes, run node scripts/a11y.mjs; it must report 0 findings.
- Not covered by any automated run: Firefox, Safari, a real phone, a screen reader. Say so when it matters.

## Rules

- Think before coding: state non-obvious assumptions. If a request is ambiguous, contradicts the code or docs, or has a clearly simpler alternative, say so; ask only when a wrong guess is costly to undo. Push back with evidence.
- KISS and YAGNI: no feature, setting, dependency or abstraction without a real need. Simplicity first applies to the product and to the code.
- Keep the app client-side: add no server, account, sync, analytics or network call.
- Never risk saved data. A schema change needs an upgrade step in lib/db/schema.ts with a test in schema.test.ts, and a change to the backup format must still read files of the version before it.
- Goal-driven: before changing behavior, decide how you will prove it works, then iterate until that check passes.
- Fix the root cause in the code all callers share, not only where the symptom shows.
- Stay in scope: change only what the task needs; no unrequested refactors, renames or restyling. Mention what you noticed instead.
- Never revert, stash, reformat or commit changes you did not make.
- Surface errors: no empty catch, placeholder value or silent fallback that hides a failure.
- Never weaken, skip or delete a test or assertion just to make it pass; if the test is wrong, fix it and say why.
- Delete code your change makes dead; no commented-out code. Comments explain why.
- Report what you verified, what failed and what you skipped; never claim a check you did not run.
- Record a material product or engineering decision in docs/decisions.md, and update docs/features.md and docs/limitations.md when behavior changes.
- Follow the Git Conventional Commits standard for every commit. Commit only working code; do not push or merge unless asked.
- Match the spelling already used in the file you edit.
- Do not use em dashes in text.
