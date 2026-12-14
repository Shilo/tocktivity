Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), acting as principal designer and sceptical integrator, 14 December 2026.

# Integrator: walking Tocktivity as the owner, and what to change first

**Lens.** The other briefs each go deep on one thing. This one walks the product as the owner: a freelancer with no
company who tests in dark mode and wants the app to feel small. It then ranks changes across the whole product and
argues with the easy answers, including the team's.

**Read for it.** `PRODUCT.md`, `DESIGN.md`, `docs/design/design-decisions.md`, `docs/decisions.md` (D1–D19),
`docs/limitations.md`, `src/App.svelte`, every file in `src/components/` and `src/routes/`, all of `src/styles/`,
`index.html` and `vite.config.ts` (manifest). I viewed these screenshots: `timers-4-dark`, `history-dark`,
`invoices-dark`, `invoice-draft-dark`, `settings-dark`, `timers-4-phone`, `timers-320`, `timers-first`, `timers-8`,
`history-phone`, `settings-phone`, `clients-phone`, `invoice-draft-phone`, `invoice-builder` and `invoice-issued`.

**Teammates' work.** `docs/research/app-feel-klocked-pomofocus.md` and `docs/design/app-feel/brainstorm-settings.md`
are answered in §5.3 and §5.4. `docs/research/app-feel-survey.md` and `docs/design/app-feel/brainstorm-shell.md`
arrived while I was finishing. They are answered in §5.7, and the ranking in §4 was adjusted to them.
`brainstorm-deform.md` did not exist when I finished.

**Contrast numbers.** I computed every ratio myself: OKLCH → OKLab → linear sRGB (clipped) → WCAG 2 relative
luminance. None were measured in a browser. No web research was needed beyond the research report. The
Document Picture-in-Picture support claim in §4 is from my own knowledge and needs checking before anyone builds on it.

---

## 0. The verdict in one paragraph

The owner is right, and the cause is narrower than "everything". **The Timers screen is already close to an app.**
In a working day it costs one click per action and asks you to read no sentences. The website feel comes from four
things around it:

1. **A site header with page titles.** A full-width bar has the wordmark at x≈24 px and the gear at x≈1405 px
   (`timers-4-dark.png`). Under it sits a centred 760 px column, and each screen repeats its navigation label as a
   visible H1.
2. **Forms that are always open.** Settings shows 17 inputs and 2 Save buttons. A draft invoice shows 17 inputs for
   four lines.
3. **Explanatory prose.** About 15 sentences in Settings and about 12 in the invoice flow.
4. **Timers vanish when you leave them.** On any other screen the only trace is a badge.

Dark mode adds a fifth: surfaces with no elevation, and two glaring white objects (the primary button and the
invoice paper).

Fix those five and keep the engine. The structural answer in §5.5 is **separate views kept, layers over the
timers rejected, and a board pane beside the content on wide screens, built right after the first six changes.**

---

## 1. Five walkthroughs as the owner

The setting: dark mode, solo freelancer, wants it small. A "website moment" is one where the app makes me read,
fill in or navigate the way a website does, rather than act on an object.

### 1.1 First launch

| # | Moment | Evidence |
|---|---|---|
| 1 | A full-width site header with four destinations, three of which are empty. Each empty page has an H1, an H2 and 1–3 sentences: History 1, Invoices 2, Clients 3 | `Shell.svelte:14-19,34-46`; `History.svelte:322-324`; `Invoices.svelte:157-164`; `Clients.svelte:55-61` |
| 2 | The empty state explains, in three sentences, the field directly above it, whose placeholder already says "Type a client's name to start a timer" | `TimerBoard.svelte:130-135`; `timers-first.png` |
| 3 | The first toast on a first visit is about the service worker: "Tocktivity now works without a connection." Website plumbing, not my work | `App.svelte:38` |
| 4 | If the OS is in light mode, the theme is the third Settings section, below 11 business and invoice fields and two Save buttons. It is not visible at 1440×900 (`settings-dark.png` ends at "Next number") | `Settings.svelte:480-491` |
| 5 | *(Unverified: Firefox was never tested.)* Firefox shows a permission prompt for `navigator.storage.persist()` on the first Start. That is a browser dialog at my first action | D3; `limitations.md` "What has not been tried" |
| 6 | **App-like and good:** type a name and press Enter. The client is created, the timer starts, and the note field opens for typing | `StartField.svelte:58-62`; `TimerRow.svelte:72-74` |

**Count.** To a running timer: 1 click, typing and 1 Enter. Sentences read on the way: 5 (the placeholder, the
heading and 3 of prose). To switch to dark when the OS is light: 2 clicks and a scroll past 11 fields, reading about
6 sentences on the way.

### 1.2 A working day with 3–5 timers, in a narrow window beside the editor

I assume a desktop browser window about 560 × 860 CSS px with a mouse. Below 640 px the app switches to its phone
layout.

| # | Moment | Evidence |
|---|---|---|
| 1 | **A phone tab bar appears on a desktop window.** The breakpoint is `max-width: 39.99rem` with no pointer test, so a mouse user gets a 56 px fixed bottom bar and loses the top navigation | `Shell.svelte:143-165` |
| 2 | The History tab icon is three horizontal lines (`M4 5.5h12 M4 10h12 M4 14.5h8`). It reads as a hamburger menu | `Icon.svelte:15`; `history-phone.png` |
| 3 | At 2–4 timers each lane becomes two rows, about 130 CSS px tall. Four timers, the field and the chips fill the window. At 320×640, the 4th timer, Today and Pause all are below the fold | `lanes.css:275-358`; `timers-320.png` |
| 4 | **Pause all / Resume all (the owner's own request) sit in a footer that scrolls away** once there are enough timers to need it | `TimerBoard.svelte:116-128` (`.foot` is not sticky) |
| 5 | Opening History *replaces* the board. All that is left is a "4" badge. To pause a timer from History: Timers tab, then Pause (2 clicks), and History loses its scroll position | `Shell.svelte:39,57`; `App.svelte:159-172` |
| 6 | The only keyboard shortcut is N. Beside an editor, toggling timer 2 still needs the mouse | `Timers.svelte:44-54` |
| 7 | With more than one timer running, the tab title says "3 running — Tocktivity" with no time. That is the weakest signal in exactly the case where the window is narrow or hidden | `App.svelte:84-85` |
| 8 | **App-like and good:** chips restart a recent job in one click, every action is one click, Stop has an 8 s Undo, there is no Stop all, and the digits share one edge | `TimerBoard.svelte:81-97`; D1 |

**Count for a day.** About 3 starts, 10 pause/resume toggles, 3 notes and 3 stops: roughly 20 clicks. No fields
apart from the notes, and **0 sentences** in steady state. This is the screen to protect.

### 1.3 Fixing yesterday's entry (it ended an hour too late)

Route: History (1 click). Scroll past today's group, because the period is "This month". Click the row (1). The
"Edit time" panel opens. Edit the hour of the End `datetime-local` (1 click and 2 keys). Save (1). **That is 4 clicks
plus a scroll, 7 controls shown for a 1-field fix, about 2 sentences and 4 field labels.**

| # | Moment | Evidence |
|---|---|---|
| 1 | A visible H1 "History" repeats the active tab, next to two page-level buttons | `History.svelte:198-204`; `history-dark.png` y≈105 |
| 2 | Four labelled filters (Period, Client, Invoicing, Search notes) stand above the data as a form | `History.svelte:206-264` |
| 3 | A prose summary: "47:54 tracked in 34 entries, 47:54 not yet invoiced." | `History.svelte:269-273` |
| 4 | The row opens a labelled form panel: Client, Project, Note, Start, End, Hourly rate (plus a sentence about where the rate came from), Billable, Delete/Cancel/Save | `EntryPanel.svelte:284-371,363-368` |
| 5 | `datetime-local` makes me look past the date I am not changing. Each stretch repeats it | `EntryPanel.svelte:330-345` |
| 6 | No Undo after Save. Only Stop, archive and delete are undoable | `EntryPanel.svelte:181-203` |
| 7 | **Good:** an invoiced entry is read-only and links to its invoice. A timer left running overnight says "Still working?" and has "Stop at a time" | `EntryPanel.svelte:268-282,373-381`; `TimerRow.svelte:88-92` |

### 1.4 End-of-month invoice for one client (dark)

Route: Invoices (1). "Ready to invoice" row (1). The builder has client, period and grouping already chosen, and all
entries ticked. Create draft (1). The draft page. Issue invoice… (1). Confirm (1). Download PDF (1). **6 clicks,
which is good.** But there are **2 screens with 2 H1s**, **17 inputs on the draft** for 4 lines, and **about 12
sentences**.

| # | Moment | Evidence |
|---|---|---|
| 1 | Two pages for one object: "New invoice" (builder), then "Draft invoice for …". Each has a page head and a back/cancel link on top of the global nav | `InvoiceBuilder.svelte:262-266`; `InvoiceView.svelte:260-271` |
| 2 | The builder leads with three labelled selects before the entries | `InvoiceBuilder.svelte:285-332`; `invoice-builder.png` |
| 3 | The draft's side column is an always-open form: 2 dates, 2 inputs per line (8), a charge form (2 plus Add), Discount (2), Tax (2) and Notes. **Tax fields are shown to someone who does not charge tax** | `InvoiceView.svelte:287-437` |
| 4 | Sentences: "A draft reserves this time…" (2), "Not issued yet, so it has no number…", "A fixed fee or an expense. It has no hours." (2), "Tax is worked out on the amount after any discount.", "Your business details … come from Settings; the client's address from Clients.", plus the Issue dialog (3) | `InvoiceBuilder.svelte:435`; `InvoiceView.svelte:265,346,431,439,499-508` |
| 5 | **The dead end.** With no business name, the Issue dialog says "Add your business name first" and offers only "Open Settings". The moment is lost: about 7 extra clicks, then find the draft again | `InvoiceView.svelte:492-497` |
| 6 | **Phone:** the paper, the object being made, comes *last*, after Delete draft | `invoice-draft-phone.png` |
| 7 | **Dark:** a white page of about 608×800 px (about 38% of the viewport) next to a near-white "Issue invoice…" slab | `invoice-draft-dark.png` |
| 8 | **Good:** "Ready to invoice" is the right entry point. Never-bill-twice is enforced in one transaction (D10). The paper is the same projection as the PDF (D8). The issue confirmation names the total | D8, D10 |

### 1.5 First visit to Settings

Route: gear (1). **17 inputs, 4 buttons (2 Save, Download backup, Restore), and about 15 sentences across 5
sections. Three different save behaviours**, and the page explains this in prose ("These save as soon as you change
them").

| # | Moment | Evidence |
|---|---|---|
| 1 | A visible H1 "Settings", on a page rather than a layer | `Settings.svelte:290-292` |
| 2 | "Business name", "Line under your name", "Tax ID" and "Payment instructions" are the four labels the owner objected to, laid out in two columns like a CRM form | `Settings.svelte:308-338`; `settings-dark.png` |
| 3 | Five lede or hint sentences in the first two sections | `Settings.svelte:299,336,351,367/371,419,460,467` |
| 4 | Two Save buttons, each with Discard, while preferences save instantly | `Settings.svelte:340-345,471-476,482` |
| 5 | **Backup, the safety net of a local-only app, is the 4th section**, below about 2.5 screens on a phone | `Settings.svelte:517-547`; `settings-phone.png` |
| 6 | An "About" section for a single version number | `Settings.svelte:563-566` |
| 7 | The backup reminder banner's button navigates to Settings instead of backing up | `App.svelte:153` |

---

## 2. Target feel, and the rules a screenshot review can pass or fail

**Target feel.** Tocktivity should feel like a small instrument that sits beside your work, not a site you visit.
- There is one frame. The navigation, the current view and its few actions live inside it, and the timers you have
  running are always within one click wherever you are.
- Every screen leads with its object: lanes, entries, the invoice page, clients. You change things by touching the
  object, and only rare options unfold.
- Words are labels, not instructions. Nothing asks you to save something that has not been decided yet. The
  irreversible acts (issue, void, restore, delete) are the only ones that stop to ask.
- In the dark it is calm: dim surfaces you can still tell apart, one bright thing at a time.

**Rules.** Each is checked on the standard shots: 1440×900 dark, 390×844, and 320×640.

1. **No visible page heading repeats a navigation label.** "History", "Invoices", "Clients" and "Settings" never
   appear as a visible H1. A visually hidden H1 is kept for screen readers, as Timers already does
   (`TimerBoard.svelte:77`).
2. **No more than one sentence of explanatory prose is visible on any screen in its normal state.** Empty states are
   one line and one action. Error and warning banners are exempt.
3. **Persistent chrome sits inside the frame.** At 1440 px, no wordmark, nav or gear lies outside the horizontal
   bounds of the content frame.
4. **The object comes first.** At every size the primary object starts above the fold, and no labelled form field
   comes before it. (`invoice-draft-phone.png` fails today.)
5. **Live timers are always reachable.** On every screen, the number of running and paused timers is visible and
   Pause all / Resume all is one click away without scrolling, at any timer count. (Fails today: `timers-320.png`,
   `timers-8.png`, and every non-Timers screen.)
6. **At most one filled (primary) button is visible per screen.** (Settings has three today.)
7. **No Save button for anything that is not a multi-field commitment.** Settings, preferences and draft fields save
   when they change. Only entry time edits, issue, void, restore and delete have an explicit commit.
8. **In the dark theme, elevation and brightness are legible.**
   - Floating layers (sheets, dialogs, popovers) are distinguishable from the ground by tone *and* a border.
   - The only near-white areas are the invoice paper and the toast; the primary fill is not near-white.
   - Every text pair is at least 4.5:1.

---

## 3. Dark-mode audit

These are computed from `tokens.css`. The hex values are sRGB conversions.

| Pair (dark) | Ratio | Verdict |
|---|---|---|
| `--ink` #e9f0f2 on `--bg` #0a141b / `--surface` #121d25 | **16.1 / 14.8** | Passes, but glaring: the 760 px column is almost all ink-on-black text |
| `--ink-2` #b4c0c5 on bg / surface / sunk | 10.0 / 9.2 / 8.3 | Passes. It sits close to ink (1.6×), so secondary text does not step back and the screen reads as dense |
| `--ink-3` #909ea4 on bg / surface / sunk | 6.7 / 6.2 / 5.6 | Passes |
| `--ink-3` on `--accent-soft` #19394f | **4.40, fails** | Already handled: the highlighted start option switches its tag to ink-2 (`StartField.svelte:255-257`). Keep that rule |
| `--rule` #233037 on bg / surface | **1.37 / 1.26** | Ledgers and lanes are built from these hairlines. On a dim matte panel they vanish |
| `--edge` #667781 on bg / surface | 4.0 / 3.7 | Passes 1.4.11 (3:1) |
| **`--surface` vs `--bg`** | **1.09** | **No elevation.** Sheets, dialogs, the start box and popovers sit on the same plane as the page |
| `--sunk` vs bg / surface | 1.21 / 1.11 | Hover on rows inside a panel is practically invisible |
| `--shadow-pop` / `--shadow-paper` | n/a | They are `oklch(0.2 …)` shadows on an L 0.185 ground, so they cannot be seen |
| Dialog backdrop `oklch(0.2 0.03 238 / 0.32)` | n/a | Over an L 0.185 page it does not dim at all, and it slightly lightens (`ui.css:358-360`) |
| Focus ring `--accent` #74c2ee on bg / surface | 9.5 / 8.7 | Good. The ring is only 1.7:1 against the near-white primary fill, but the 2 px offset puts bg between them, so it is acceptable |
| Primary fill (`--ink`) with `--on-ink` text | 16.1 | It is the brightest object on every dark screen: Start, New invoice, Issue invoice…, the selected segment, the count badge. On Timers it outshouts the digits (`timers-4-dark.png`) |
| Invoice paper #fff on bg | **18.6** | The largest bright area (`invoice-draft-dark.png`) |
| `--alarm` on bg / alarm-soft | 8.2 / 6.2 | Good |
| Floats on bg | 7.5–9.8 | Good |
| `<meta theme-color>` dark `#0f1720` vs `--bg` `#0a141b`; manifest `theme_color` / `background_color` light only | n/a | An installed window gets a mismatched title bar, and a light splash flash in dark mode (`index.html:8`, `vite.config.ts:23-24`) |

### Token-level fixes

All in `tokens.css`, dark side of `light-dark()` only. Light values are unchanged.

| Token | Now | Proposed | Result |
|---|---|---|---|
| `--ink` | `oklch(0.95 0.008 215)` | `oklch(0.92 0.008 215)` #dfe6e8 | 14.7:1 on bg, 13.8 on the new surface. Less glare, still AAA |
| `--ink-2` | `oklch(0.80 0.015 222)` | `oklch(0.76 0.015 222)` #a7b3b8 | 8.7 on bg, 7.5 on new surface, 6.6 on new sunk. Secondary text steps back |
| `--ink-3` | `oklch(0.69 …)` | keep | 5.8 on new surface, **5.1 on new sunk** (the floor) |
| `--surface` | `oklch(0.225 0.022 238)` | `oklch(0.25 0.024 238)` #17232c | 1.17 vs bg (was 1.09) |
| `--sunk` | `oklch(0.262 0.025 238)` | `oklch(0.29 0.026 238)` #1f2d37 | 1.32 vs bg, 1.13 vs new surface. Hover becomes visible |
| `--rule` | `oklch(0.30 0.022 236)` | `oklch(0.34 0.022 236)` #2d3a42 | 1.59 vs bg, 1.36 vs surface. Still decorative only |
| `--edge` | `oklch(0.56 …)` | `oklch(0.60 0.025 232)` #72838d | 4.75 on bg, 4.07 on new surface. Keeps field borders above 3:1 after the surface lifts (with 0.56 it would drop to 3.45) |
| **new** `--fill` (primary, selected segment, count badge) | uses `--ink` | `light-dark(var(--ink), oklch(0.84 0.012 220))` #c2ccd0 | Text in `--bg` is 11.4:1. The primary is still the strongest control but no longer a white slab. Apply it in `ui.css:32-39,206-210`, `Shell.svelte:114-126` and `StartField` |
| `--shadow-pop` (dark) | navy at 8% / 24% | `0 0 0 1px var(--rule), 0 12px 32px -8px oklch(0 0 0 / 0.6)` | Elevation comes from the border plus a real shadow |
| backdrop (dark) | `oklch(0.2 0.03 238 / 0.32)` | `oklch(0.08 0.02 238 / 0.6)` | The page actually dims behind a sheet |
| `theme-color` | `#0f1720` | `#0a141b`, and set it from `App.svelte:40-50` when the theme is pinned. Give the manifest the dark value too or drop it | No title-bar seam |

**The invoice paper.** Keep the White Page Rule in substance: the paper must show what the PDF prints. Do not
re-colour it. Reduce its *area* and its *step* instead:
- In dark, set the preview on a `--sunk` tray with padding, so the jump in brightness is not from the page ground.
- Fit the sheet to the pane height rather than the pane width.
- Apply `filter: brightness(0.9)` to the preview only, under `:root[data-theme='dark']` and the system-dark media
  query. Every colour on the paper scales together:
  - paper ink stays 15.6:1 and the muted colour 6.7:1;
  - the white drops from 18.6 to about 16.8 against bg.

  The filter is the weakest of the three levers. The tray and the size do most of the work.

**Screenshot gap.** No dark phone, dark 320, dark panel, dark dialog or dark start-list shots exist, although dark
is the owner's test mode. Add them to `scripts/shots.mjs` before the next review.

---

## 4. The 15 highest-impact changes, ranked

**★ = the six to ship first.**

| # | What | Why (owner's words) | Size | Risk |
|---|---|---|---|---|
| **1 ★** | **App frame instead of a site header.** This is `brainstorm-shell.md` §3.4 step 1, which I endorse with one amendment. One 44 px strip; the current area is a sunk segment rather than an underline; the wordmark is plain text, not a link. Each area has a 44 px tool row instead of a page-head row and a visible H1 (rules 1 and 3). Notices leave the page flow. Panes scroll; the window does not. **Amendment:** below 40 rem, keep the top strip with a *fine* pointer, but use a bottom bar for `pointer: coarse`. Replace the hamburger-like History icon | "not heavily website layout", "I don't know the best approach about the current tab system on the top", "optimize screen space" (the page head costs about 70 px per screen) | M (`Shell.svelte`, `App.svelte` notices, `ui.css` `.page`/`.page-head`, 5 view heads, `tests/helpers.ts`) | Low to medium. Keep `nav` labelled "Main", `aria-current`, hidden H1s, and document scrolling on phone browser tabs (shell §3.6) |
| **2 ★** | **Text-density pass.** Cut every lede and hint that explains an obvious control (list in §1). Empty states become one line and one action. Drop the first-visit "works without a connection" toast and the About section. History's summary sentence becomes figures | "removing any text density", "simplicity first" | S | Low. Keep warnings that protect data or money (overlap, active timer, void consequences) |
| **3 ★** | **Settings becomes a short sheet**, per `brainstorm-settings.md`, with the amendments in §5.4. Name plus "Under your name". Backup first and never disclosed. Theme visible. Tax, payment and invoice defaults behind labelled disclosures. Everything saves on change or blur. The backup banner's button downloads in place | "settings are over-engineered", "my own name is what I use", "tax ID I don't use", "anything not basic behind progressive discovery" | M | Medium: the data-safety items in §5.1 must hold |
| **4 ★** | **Invoice de-form.** "Ready to invoice" creates the draft in one click (all uninvoiced time, default grouping). If any time lacks a rate, it falls back to today's builder, and a toast offers "Draft created · Undo" (`deleteDraft` releases the entries). The draft view becomes paper-first. Dates collapse to one line ("Dated Dec 13 · due in 14 days, change"). Lines are text with click-to-edit. "+ Charge", "+ Discount", "+ Tax" and "+ Note" are closed adders. Delete draft moves to an overflow menu. On phones the paper comes first and Issue is in a sticky foot. The Issue dialog asks for the name inline and shows the number the invoice will get | "not heavily form-based", "object-focused", "Payment instructions are nice but I'm not sure how I want the invoice to look" (shape it by looking at the paper) | M–L (`InvoiceView.svelte`, `Invoices.svelte`, a small repo call sequence) | Medium. All uninvoiced time can include early-month work (see §5.2). The service period on the paper and "Change which time is included" stay one click away |
| **5 ★** | **Timers always reachable.** (a) The board's Today / Pause all / Resume N line becomes a pinned foot, in the same place at 1 timer or 12 (shell §3.3 agrees). (b) While an area covers the board, the strip's first cell reads "‹ Timers 4" (or "‹ Timers 1:42" with one timer running), as the shell proposes. **My addition:** a Pause all / Resume all icon button beside that cell, using the same `bulkLabels` logic. It shows no clocks, so it is not the mirror the shell note rules out. (c) The N handler moves from `Timers.svelte` to the shell, so N works from every area | Feedback #1 (Resume all), "web app-based", "intuitive" | M | Low. Bulk control only, so it is not the rejected dock ("times it cannot control", D12) |
| **6 ★** | **Dark token pass** (§3): `--fill`, surfaces, rule, edge, dark shadow and backdrop, the paper tray, `theme-color`. Add dark phone and panel shots | "They test in DARK mode" | S | Low. Light values are unchanged |
| 7 | **Board and desk on wide windows** (`brainstorm-shell.md` option B, its step 2). From 60 rem: a permanent, non-modal board pane (`clamp(22.5rem, 30vw, 32rem)`) beside the current area. Below 80 rem the invoice builder and view take the full window. Layout follows the pane through container queries | "optimize screen space" (today 47% of 1440 px is empty margin), "everything to feel more application based" | L (13 media blocks in 10 files become container queries; tests) | Medium. It reverses D12's "no sidebar" and needs a superseding entry in `decisions.md` (§5.5) |
| 8 | **History as a toolbar, not a form.** One tool row: a period menu ("This month ▾"), a search field, and "Filter", which adds Client and Invoicing as removable chips. Export CSV moves to an overflow menu. The totals become one figure line with Day/Week/Month | "less like forms", "optimize screen space" (the filters cost about 110 px) | M | Low. A filter that is narrowing the list stays visible as a chip, as today (`History.svelte:62-63`) |
| 9 | **Inline quick edit in History.** Clicking the time range or the note of a row edits that piece in place: time-only inputs for a same-day entry, Enter commits, Esc cancels, Undo toast. "More…" opens today's panel for client, project, rate, billable and stretches | "object-focused", "intuitive" | M | Medium. It must send `rev` and show stale conflicts (D2). Claimed entries stay read-only (D10) |
| 10 | **Entry panel progressive disclosure.** For a single-stretch, same-day entry: Date plus Start–End time-only fields. Rate, billable and "add a stretch" go behind "More". The rate-source sentence appears only when the rate was set by hand | "anything not basic behind progressive discovery" | M | Low. Multi-day and multi-stretch entries keep the full editor automatically |
| 11 | **The app remembers** (shell §1.5, §4.5–4.6). Filters, scroll position and a half-typed start field survive a visit to another area. No blank frame between areas: keep the previous area until the next chunk resolves, and preload on hover or focus | "intuitive", "application based" | S–M | Low |
| 12 | **Keyboard layer.** 1–9 toggle timer *n*, N starts a new one, H/I/C open areas, Esc closes the top layer, ? opens a shortcuts sheet. Each shortcut is named in its control's tooltip and `aria-keyshortcuts` | Klocked's 1–9; a narrow window beside the editor | S | Low. The existing off-switch must cover every single-key shortcut (WCAG 2.1.4). Never bind bare Space |
| 13 | **Client panel de-form.** Name, colour and rate visible. "Bill to" (contact and address) and Notes behind disclosures. **Keep the client's email as its own field** (§5.4) | "less like forms" | S–M | Low |
| 14 | **Undo instead of two-step confirms** for entry delete, draft delete and line edits, with an 8 s toast as Stop already has. Keep explicit confirms for Issue, Void and Restore | "intuitive", fewer modal moments | M | Medium. Undoing a delete must re-create the entry with its original id and segments in one transaction |
| 15 | **Installed window and pop-out.** Dark manifest colours. `theme-color` follows the pinned theme. `launch_handler` focuses an open window. An app badge shows running timers. An "Install as an app" row appears in Settings when `beforeinstallprompt` fires (no install affordance exists today). Later, "Pop out" opens the narrow board in Document Picture-in-Picture (to my knowledge Chromium-only; *verify*), falling back to `window.open` | Klocked's "small", "application based" | M | Medium. Two windows on the same data already stay in step through D2's broadcast and re-read |

**Why these six first.** Together they change the shell (1), the words (2), the two most form-like screens (3 and 4),
the owner's own Pause/Resume request (5) and their test mode (6). Only two of them touch the data layer, and both
lightly:
- the Settings fold, one transaction with no schema change;
- the one-click draft, which is an existing repo call.

#7 is the biggest single "app" move, but it is L and reverses a logged decision. The shell brainstorm wants it built
straight after its step 1, and I agree it should come next, not "later". I keep it out of the first six only because
#1 and #5 turn it into a layout change rather than a new model, so nothing in the six is thrown away.

---

## 5. Challenges

### 5.1 Where "simplify" will hurt

- **Data safety in a local-only app.**
  - The backup row and Restore must stay on the first screen of Settings. They must never sit behind a disclosure,
    an overflow menu or a "progressive" fold.
  - The reminder must stay a banner with a working button, never an auto-dismissing toast.
  - Restore keeps its preview and its automatic safety copy (D4).
  - **New catch:** every committed write bumps `meta.changeCount` (`repo.ts:345-346`). The Settings brainstorm's
    "600 ms debounce while typing" would turn one typed address into dozens of "changes since your last backup". It
    could also trip the first-backup reminder, which fires at ≥ 25 changes (`App.svelte:65`). **Save on
    change/blur, not on a typing debounce.** It is still instant from the user's point of view.
- **Never bill twice.**
  - The one-click draft (#4) is safe only because reservation is one transaction (D10) and deleting a draft releases
    its entries. Never create drafts implicitly, for example on opening a view.
  - Keep the "older uninvoiced work outside this period" notice and the active-timer warning in the builder.
  - Inline History edits (#9) must keep the repository's claimed-entry refusal and the stale-`rev` path. An inline
    editor that silently retries on a newer revision would be a regression.
- **Accessibility.** "Small and quiet" is not a licence to drop to `--ink-3` on tinted grounds, to hide labels from
  screen readers, or to remove the shortcut off-switch (WCAG 2.1.4). Disclosures should be native
  `<details>`/`<summary>`, with no headings inside `<summary>`.
- **Discoverability of invoicing.** Invoices must stay a primary, labelled destination. "Ready to invoice" is the
  product's second half. If it becomes a layer, an icon or an overflow item, a freelancer who has tracked for a month
  never meets it. Do not put invoice metrics on Timers to compensate; DESIGN's no-metrics rule is right.
- **Issued invoices.** Issue, Void and Mark paid stay visible on the invoice. The research's trap 5 is right: rare
  is not the same as critical.

### 5.2 What should NOT change

- The data layer and its decisions D1–D11:
  - timestamps, not counters;
  - one transaction per mutation;
  - the restore generation fence;
  - snapshots;
  - integer money.
- The lane anatomy: equal rows, size by count, one right-hand edge of durations, quiet seconds, Pause and Resume at
  the same width, no Stop all, Undo after Stop.
- The start combobox that creates clients and projects inline, and the chips.
- Commit-gated UI (D3): no optimistic state.
- The paper and the PDF are one projection (D8), and issued invoices render only from their snapshot. Any renderer
  change to the sender block must branch on `snapshot.template`.
- Hash routes. Back must keep working and links to an invoice must keep resolving.
- Sentence-case verbs that name their object, and `aria-label`s like "Pause Halden & Co, Website redesign".

### 5.3 Positions on the research report

| Principle | Position |
|---|---|
| P1 "560–640 px column at every width" | **Reject as stated.** Klocked is a 560 px *window*. A 560 px column centred in a 1440 px tab under a full-width header is the website layout, only narrower. The fix is to put the chrome *inside* the frame (#1), and on wide screens to use the width (#7) |
| P2 "everything else is a layer over the timers" | **Reject** (§5.5). `showModal()` makes everything behind the sheet inert. You would *see* your timers but not be able to pause them, so the main benefit is illusory |
| P3 "one control per object" | **Partly.** Keep the single Pause/Resume toggle in a fixed position. **Do not hide Stop in an overflow.** In our model Stop is what makes time invoiceable (D10: only stopped entries are eligible). Klocked has no Stop because its timers are permanent slots |
| P4 "tint the running row" | Only with a neutral tint. A hue tint breaks the float-only hue rule and fails "not colour alone" unless the word stays |
| P5 "no page headers, explain with ⓘ" | Yes to no headers. **No to ⓘ tooltips as the home for explanations**: they are hover-first, awkward on touch, and they hide text instead of removing it. Delete the sentence; if it is truly needed, it is a hint shown in context |
| P6 create and edit in place | Yes for the common edits (#9). Keep the panel for structural edits |
| P7 one overflow per zone | Yes for Export CSV, show archived and Delete draft. No for Pause all / Resume all, Issue, Void, Backup |
| P9 small window / PiP | Yes, as part of #15, a bonus and not the main path |
| P10 shortcuts | Yes, as #12: 1–9 and ?. No bare Space |
| P12 "share bar" footer | **Reject the share bar.** It is a chart and it ranks clients. The one-line Today total is enough |
| "Shrink labels, don't reflow" | **Strongly agree.** It is the reason for #1's fine-pointer rule |

### 5.4 Positions on the Settings brainstorm

I agree with about 85% of it: Name plus a free block stored in existing fields, backup first, ask at the moment it
matters, the currency confirm, the inline name in the Issue dialog. Five amendments:

1. **A right-hand sheet covers the paper it claims to update.** On the draft view the paper is the right-hand column
   (`InvoiceView.svelte:569-585`), exactly where a 30 rem right sheet opens. So the "watch the From block change
   behind it" argument fails on desktop.
   - From a draft, clicking the From block should open a popover anchored to the block, or the sheet should open on
     the **left**.
   - Opened from the gear, a right sheet is fine.
2. **No typing debounce.** Save on change or blur, because of `changeCount` (§5.1).
3. **Do not fold the client's email into "Bill to".** The sender's email is only printed. The client's email is the
   one structured fact that a later "Email invoice" (a `mailto:` with the PDF named) would need. The owner sends
   invoices "by ordinary email" (PRODUCT.md). Fold contact and address; keep email as its own field.
4. **Their mock uses uppercase group labels** ("ON YOUR INVOICES", "LOOK"). DESIGN forbids uppercase and
   letter-spacing. Use sentence-case H2s. Also, "Look" is vague: call it "Appearance" or just show the Theme row.
5. **Moving defaults onto the draft must not re-grow the form there.** Every adder starts closed, and a draft with no
   tax shows no tax controls at all. This joins up with #4.

### 5.5 The structural question: separate views, layers, or beside?

**Position: keep History, Invoices and Clients as separate, routed full views. Do not make them layers over a
permanent timer surface. On wide screens, put a non-modal board pane beside them (#7). This is the shell
brainstorm's option B, which I reached independently. Ship its step 1 together with #5 first.**

Why not layers:
1. **A modal layer makes the timers inert.** Native `showModal()` (used by `Dialog.svelte:17`) blocks interaction
   behind it. Most of the value of keeping timers "underneath" is control, and you would lose it. A non-modal layer
   gives up the focus trapping and Escape handling the app relies on.
2. **Stacking.** History as a sheet, then the entry editor, then the delete confirm is three layers. Invoices as a
   sheet, then the issue dialog, then Settings (for the name) is also three. Pomofocus avoids stacking only because
   it has no deep editing (the research report says so in §5).
3. **Size.** The invoice is a document at the paper's aspect ratio, with a side column. In a sheet it is either
   cramped or a full-screen "sheet", which is a page with extra steps. On phones every sheet is already 92 dvh,
   so a layer and a page are the same thing there.
4. **Back and deep links.** Hash routes for layers are possible, but they would rebuild routing to get what the
   current routes already give.

Why beside, on wide screens:
- It answers "optimize screen space" and "the tab system on the top" at once.
- Timers stop being a tab and become the frame's constant.
- D12 rejected a "persistent dock" because it "shows times it cannot control". A pane with real controls does not
  have that flaw.
- D12's "no sidebar" was written for a one-column world on a 760 px design. It should be revisited, explicitly, in
  `decisions.md` when #7 is taken up.

Why step 1 and #5 first:
- They give most of "my timers are still here" for an M-sized change: the pinned foot, the "‹ Timers 4" cell, and
  the bulk button beside it.
- They work at every width.
- They make the L-sized pane a layout change rather than a new model.

### 5.6 App-like ideas that are actually worse here

- **Hover-only row actions** (edit and stop appearing on hover). Touch and keyboard users never find them, and the
  owner asked for "intuitive". Visible-but-quiet beats hidden.
- **Icon-only navigation without labels.** Today's History glyph already reads as a hamburger. Pomofocus shrinks
  labels and keeps them until 300 px, and so should we.
- **Hidden bulk actions.** Pause all / Resume all in an overflow menu would undo the owner's first request.
- **Modal stacking**, as above.
- **History or Invoices as modals over Timers**, as above.
- **Swipe-to-stop or swipe-to-delete on lanes.** It is invisible, easy to trigger by accident, and Stop ends a record.
- **Autosave on the entry editor's time fields.** A half-typed `datetime-local` would commit intermediate times,
  and the row would jump between day groups while you type. Keep an explicit commit for time edits (inline: Enter;
  panel: Save).
- **A command palette as the main navigation.** It is a power feature that adds a hidden layer. Shortcuts plus
  visible nav are simpler.

### 5.7 Positions on the shell brainstorm and the survey (they arrived late)

| Proposal | Source | Position |
|---|---|---|
| Option B, "Board and desk" | Shell | **Adopt.** It is §5.5 reached independently. Its diagnosis adds things I missed: leaving Timers destroys a half-typed start field and the N handler; filters reset on every visit; the `{#await}` has no pending branch, so a blank frame shows between areas. Those are now #11 and #5(c) |
| "No mirror of the timers anywhere" | Shell §5 | **Agree for clocks, disagree for the bulk control.** On narrow windows, "‹ Timers 4" plus one Pause all / Resume all button is reassurance with control, not a mirror. The owner's first request was about bulk resume. |
| Top strip at every width, phones included, with a bottom-bar fallback | Shell §3.7 | **Split by pointer, not by width.** Fine pointer: top strip at any width. Coarse pointer under 40 rem: a bottom bar. The survey and platform guidance favour the bottom bar for thumbs; the research note's "shrink labels, don't reflow" is about the same device getting narrower. A real phone should decide it |
| Adaptive rail now, dock the board later | Survey §8.1 | **Reject the rail.** It keeps the timers off screen and leaves a wide window empty. Icons-plus-gear-at-the-foot is the SaaS admin frame PRODUCT.md rules out. The shell note's comparison table settles it |
| A long-press or secondary click on the Timers item offers "Pause all" | Survey §8.1 | **Reject.** It is a hidden bulk action (§5.6) |
| Remove identity fields from Settings entirely, editing them only on the paper | Survey §8.2 | **Reject the "entirely".** Two homes is right: on the paper in context, and findable in Settings. "Where do I change my address?" must have an answer that does not need a draft |
| One From block whose first line is the name | Survey §8.3 | **Prefer the Settings note's (b)**: a Name field plus a free block, styled to look like one block. Being required to issue must be visible as a field, not as "the first line must not be blank" |
| Copy tax, due terms and note from the client's last invoice | Survey §8.3.3 | **Adopt, carefully.** It is better than global defaults for a freelancer with one VAT client, and it needs no schema change. Use the client's last *issued, non-void* invoice. Fall back to the global default. Show the copied terms on the paper so they are visibly removable |
| The paper as the editor for everything that prints | Survey §8.4.1 | **As an entry point, not as `contenteditable`.** On a draft, From, the totals area and notes are buttons on the paper that open an anchored popover or the side field. The paper's text scales down to 7 px, and focus UI on it would make the preview differ from the PDF (D8). This agrees with the Settings note's option (d) |
| The start field as a command menu ("History", "Pause all") | Survey §8.4.5 | **Reject, with the shell note.** Plain text in that field must always mean "start a timer". A client named "History" must not be ambiguous |
| Clients as a list you act on, rate edited in the row | Survey §8.4.4 | **Agree.** It complements #13 |

---

## 6. Decisions

### Truly the owner's (three; ask them with something to react to, not in the abstract)

1. **Where do you run it?** A browser tab, an installed window, a narrow window beside the editor, or a phone. This
   orders #7 (board and desk), #15 (installed window and pop-out) and how much the narrow layout matters. The team should not guess the
   owner's working posture.
2. **The top of your invoice.** Show them a real draft with the "Name / Under your name" block filled three ways:
   - name only;
   - name plus what you do;
   - name plus address and email.

   Let them pick by looking at it. Their clients read this page, and they said they are unsure, so it is theirs
   to settle, but with examples, not a form.
3. **One-click drafts from "Ready to invoice."** Would they rather always pick the period first (for example "last
   month only")? This is a workflow preference with a billing consequence, so confirm it once.

### The team should just decide

- The shell and frame (#1).
- The text cuts (#2).
- The Settings structure and save model (#3).
- The draft layout (#4).
- Timers always reachable (#5).
- The dark tokens (#6).
- The History toolbar and inline edit (#8, #9).
- The shortcut set (#12).
- The paper tray and brightness.
- Undo versus confirm (#14).
- Whether to revisit D12 (with a logged entry).
- What the desk shows at `#/` on a wide window. The shell note would spend an hour of the owner's time on this; I
  would not. Rest it on History, since that is what Stop feeds.
- Top strip or bottom bar on phones. Settle it by testing on a real phone (§5.7).

These are ordinary product decisions, and PRODUCT.md records that the owner delegated those and asked not to be
consulted on them.
