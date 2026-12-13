# Git history

The repository was created for this project; every commit is on `main` and uses Conventional Commits. Run
`git log --stat` for the detail. The last commit, which completes this table, is not listed in it.

| Commit | Message | What it added |
|---|---|---|
| `7c1348c` | docs: add product requirements contract | The brief restated as numbered, checkable requirements. |
| `71a18bf` | docs: add product brief and three interface concept mockups | `PRODUCT.md` and three working HTML concepts (Lanes, Quiet, Dock). |
| `15bcf3c` | chore: normalise line endings | `.gitattributes`. |
| `c90ac7f` | fix: correct heading levels in concept mockups | An accessibility fix found while capturing the concepts. |
| `8ea03ef` | docs: add UX and open-source research, first design critiques and type specimen | Two research reports, two critiques, the type comparison. |
| `173ec78` | docs: add architecture proposals, draft decision log and reviews | Two independent architecture proposals and two cross-reviews. |
| `f47bb23` | docs: finalise decision log after cross-review, add data-layer spec and market research | Decisions D1–D18, the data-layer specification, the market survey, the third critique. |
| `85ab1db` | feat: add design system, app shell and timer board components | Tokens, base styles, shared controls, the shell, the timer board and start field. |
| `b1ce779` | feat: add domain logic and IndexedDB repository with tests | Time, money, rates, dates and invoice rules; the repository; backup; CSV; 200+ unit tests. |
| `6091993` | fix: harden the data layer after an independent review | Twelve defects found by a second model, each fixed with a failing-first test. |
| `19a37c8` | feat: generate invoice PDFs in a worker with pdfmake | The PDF generator, its fonts, and the measured comparison that chose pdfmake over jsPDF. |
| `3587e2c` | feat: add offline support and install manifest | Service worker, manifest, icons. |
| `8af11c3` | feat: wire all five screens to the data layer | Timers, History, Invoices, Clients, Settings on real data; fixes from the interface code review. |
| `220f60f` | test: add end-to-end tests and a performance measurement script | Playwright tests against the production build. |
| `891e036` | docs: add README, feature list, limitations, reviews and decision updates | Run instructions and the first set of deliverable documents. |
| `821cdd5` | perf: keep History search in memory and measure the budgets | A fault found by measuring; the offline test; measured results. |
| `2097412` | fix: address the independent design review | Eight findings from the finish review, including a business detail that never printed. |
| `48ff85d` | docs: add architecture overview, finish review record and final screenshots | The as-built overview and 36 screenshots of the finished app. |
| `a779ede` | docs: record test results, measured budgets and the offline decision | `test-results.md`, D18 as measured, D19. |
| `415637e` | docs: add git history summary and list what was not tested | This file; the untested items in `limitations.md`. |
| `556fe8f` | fix: print the business line once and make the invoice page match the PDF | Fixes from the final code review; `DESIGN.md`; the test runs as they happened. |

## How the history could have been better

The middle of the build is coarser than it should be. The five screens were built in parallel with the data layer
and the PDF port, and the lead held them uncommitted until the data layer's review fixes had landed and the whole
type-checked together, so `8af11c3` is one large commit where five (one per screen) would read better.

The four commits from `6091993` to `8af11c3` were then cut by area out of that one working tree. The tree as a whole
was checked (types, unit tests) before they were made, but **those four were not checked one by one**, so an
intermediate commit may not build on its own. `220f60f` contains the offline test before the change that makes it
pass (`821cdd5`). From `821cdd5` onward each commit was checked as committed, and the final commit passes every
check in `test-results.md`.
