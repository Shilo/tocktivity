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

## Second round: branch `feat/app-feel`

Made on a branch, as the owner asked, and not merged. Oldest first.

| Commit | Message | What it added |
|---|---|---|
| `b36e2f8` | feat: add Resume all beside Pause all, with counts when only some timers match | The Resume all rule, its unit tests and an end-to-end test. |
| `efa040b` | docs: add app-feel research and the team's four brainstorm reports | Two research notes and four brainstorms. |
| `91f1f08` | feat: rebuild the shell as a timer board with a desk beside it, and Settings as a short sheet | The new frame, container queries, Settings rewritten, tests' helpers. |
| `c150e48` | feat: step the dark theme apart, make timers compact rows, and trim the board's words | Dark tokens, compact lanes, the shared menu and edit-in-place parts. |
| `973d6c7` | fix: Settings writes only fields that were typed in, and saves them when the sheet or tab closes | Fixes from the first independent review, including one data-loss bug. |
| `8aeae7f` | feat: History as a tool row and a list, and an entry editor that shows three things first | History and the entry editor. |
| `5b97b95` | feat: edit clients, rates and projects in the list itself | Clients and its two panels. |
| `786355f` | feat: paper-first invoices, with options added on the draft and your name asked when issuing | The invoice list, builder and view. |
| `0dfcd90` | test: follow the new shell, Settings sheet and in-place editing; docs: record the second-round decisions | Updated end-to-end tests; decisions D20–D22. |
| `3b2c587` | fix: close the autosave gaps a second review found, and load the timer editor after first paint | Fixes from the second review; a Clients test; smaller first load. |
| `9cdcbb5` | docs: record the de-forming decision, update features and the document guide | Decision D23, features, the guide. |
| `5257624` | docs: update the design record, test results and screenshots for the second round | `DESIGN.md`, `test-results.md`, screenshots, this section. |
| `a4bd8b6` | feat: timers alone, with an icon rail, areas on request beside a draggable divider, and Settings as a page | The frame the owner asked for after rejecting D20: decision D24, the proposal and the challenge, the rule that sizes the timers, three new end-to-end tests, the fixes from a third independent review, new screenshots and results. One commit, because the frame, the rows and the tests that follow them do not work apart. |
| `1e4440a` | docs: record the timers-alone commit in the history | The hash of the commit above. |
| (this one) | docs: add AGENTS.md and CLAUDE.md, a user guide and a development guide, and rework the README | Agent rules in one file with `CLAUDE.md` pointing to it, how to edit them, the two guides, README images in `docs/media/`, the frame in the architecture page, and a docs index that puts the working documents first. |

**Not checked one by one.** The three screen commits (`8aeae7f`, `5b97b95`, `786355f`) and the test commit after them
were cut out of one working tree in which three people had worked at once. The tree as a whole passed the type
check, the unit tests and the end-to-end tests before they were made, but the tests that match each screen arrive
in `0dfcd90`, so the end-to-end suite fails on the three commits before it. From `0dfcd90` onward every commit
passes everything.
