# Brainstorm: the application shell, navigation and use of screen space

Lens: the shell only. What is always on screen, how History, Invoices, Clients and Settings are reached and
dismissed, and what the window does with its pixels. Settings content, de-forming individual screens and the overall
critique belong to other notes.
Author: product design brainstorm (Claude Fable 5.2), 2026-12-14. Nothing in the app was changed for this note.

Read for it: `PRODUCT.md`, `DESIGN.md`, `docs/design/design-decisions.md`, `docs/decisions.md` (D12–D14, D18, D19),
the three critiques in `docs/design/critique/` where they discuss the dock, `src/components/Shell.svelte`,
`src/App.svelte`, `src/components/TimerBoard.svelte`, `TimerRow.svelte`, `StartField.svelte`, `Dialog.svelte`,
`src/routes/*.svelte`, `src/components/invoice/InvoiceBuilder.svelte`, `src/styles/*.css`, `src/lib/ui/router.svelte.ts`,
`vite.config.ts`, `index.html`, `tests/helpers.ts`, and the captures in `docs/design/final/shots/`.

Reconciled with `docs/research/app-feel-klocked-pomofocus.md`, `docs/research/app-feel-survey.md` and
`docs/design/app-feel/brainstorm-settings.md`. Section 3.7 lists where this note agrees with them and where it does
not. I also fetched klocked.app and pomofocus.io once each; the fetch returned only their marketing markup, so
everything said here about those two products comes from the research note, not from my own observation.

Pixel figures marked *measured* were read off the 1440 × 900 and 390 × 844 captures. Figures for the proposals are
arithmetic from the token values, not measurements of a build.

---

## The short version

- The shell reads as a website for six concrete reasons: a full-width sticky header with a wordmark link and
  underlined text links; a document that scrolls as a whole; a 760 px article column centred in 1440 px; a page title
  under every nav item; banners that push the page down; and timers that leave the screen when you look at anything
  else.
- **Recommendation: "Board and desk".** The timer board becomes a permanent, narrow object (22.5–32rem) that never
  unloads. History, Invoices and Clients are layers. Where the window is 960 px or wider the layer sits beside the
  board. Where it is narrower the layer covers the board and one tap returns. Settings is a sheet from the gear, as
  the Settings note proposes.
- One 44 px strip is the only chrome: the wordmark slot, three area buttons and the gear. It is the same strip at
  every width. Labels shrink to icons under about 350 px. Nothing turns into a hamburger or a different phone layout.
- "Today" and Pause all / Resume N move to a pinned foot on the board, so they are in the same place with 1 timer
  or 12.
- The wordmark stops being a link. Its slot shows the name while the board is on screen and becomes "‹ Timers 4" when
  it is not.
- This reverses D12 ("No sidebar, dock or second window") and DESIGN.md's "Don't add a second column". Section 3.2
  answers the dock objections one by one.

---

## 1. Diagnosis: what makes the current shell read as "website"

### 1.1 The header is a website header

*Measured on `timers-4-dark.png` (1440 × 900):*

- The bar is 56 px tall plus a 1 px rule, full width, `position: sticky` (`Shell.svelte` `.bar`).
- Wordmark at x = 24–106. Text links at x = 130–415. Gear at x = 1397–1415. **982 px of the bar is empty.**
- The current link is marked with a 2 px underline (`.top a[aria-current='page'] { box-shadow: inset 0 -2px 0 }`).
  An underlined text link in a top bar is the web's navigation idiom. Applications mark the current view with a
  filled or sunk segment.
- The wordmark is an `<a href="#/">` with `aria-label="Tocktivity, go to Timers"`. "Logo links home" is a website
  convention. The owner noticed it without being asked.
- The bar aligns to the window (24 px inset). The content aligns to a centred column (340 px inset). Two alignment
  systems on one screen is how a site header over an article looks.

### 1.2 The page is a document

- `body { min-height: 100dvh }` and `main { min-height: calc(100dvh - var(--bar)) }`: the document scrolls and the
  bar sticks. The scrollbar runs the full window height, beside the header.
- `.page` has `padding-block: var(--s6) var(--s8)` (32 px above, 64 px below). `.board` adds `padding-top: var(--s7)`
  (48 px). Generous top and bottom padding is article spacing.
- Nothing is height-aware. With 12 timers (`timers-12.png`) the last lane ends at y ≈ 876 and the "Today · Pause all"
  line is below the fold. The one bulk control is off screen exactly when there are the most timers to pause.

### 1.3 A 760 px column in a 1440 px window

- `.page { width: min(100% - 2rem, 47.5rem); margin-inline: auto }`. *Measured:* content runs x = 340–1100.
  **680 of 1440 px (47%) is empty ground.** At 1920 it is 1160 px (60%).
- Vertically, the first duration sits at y ≈ 279. Above it: bar 56, padding 48, start field 52, gap 16, chips 32,
  gap 34. **238 px (26% of 900) is spent before the first timer.** Below four timers, 220 px is empty again.
- The backup banner is a third width: `.notice { width: min(100% - 2rem, 66rem) }`, x = 192–1248 on `timers-12.png`,
  wider than the column under it.

### 1.4 Every screen repeats its nav item as a title

*Measured on `history-dark.png`:* "History" in the bar at y = 27, then `<h1>History</h1>` at y = 105, 78 px lower.
The same on Invoices, Clients and Settings.

- First History entry row: y = 359. The 300 px above it holds bar, title row, a labelled filter row, a summary
  sentence and a segmented control.
- On the phone (`settings-phone.png`) the 48 px header holds only the wordmark and a gear, then "Settings" appears
  again 45 px lower. The header carries brand and one button and costs 5.7% of an 844 px screen.

### 1.5 Navigation replaces the whole page

- `App.svelte` renders `{#if section === 'timers'}<Timers />{:else}{#await lazy[section]()…}`. Leaving Timers
  destroys the board. A half-typed start field is lost, and the N shortcut dies because its handler lives in
  `Timers.svelte`.
- The product's main object is replaced by a badge ("Timers 4"). PRODUCT.md says people "glance at it far more often
  than they operate it"; on four of five screens there is nothing to glance at.
- `{#await}` has no pending branch, so a first visit to an area paints an empty `main` until the chunk arrives. That
  blank frame is a page load.
- Each route's filters live in component `$state` (`History.svelte`: `preset`, `clientId`, `billing`, `text`). They
  reset on every visit. Websites forget; applications remember.

### 1.6 Notices are page content

- The backup reminder is an in-flow box. *Measured:* 62 px plus 64 px of margins on desktop (`timers-12.png`); 112 px
  plus margins on the phone (`timers-8-phone.png`), where the first lane starts at y = 330 of 844 and only 7.5 lanes
  fit.
- "Update ready" and "This tab is out of date" use the same in-flow box, each pushing the board down.

### 1.7 Smaller tells

- Phone chrome is 48 px header + 56 px tab bar = 104 px (12.3% of 844), and the header does almost nothing.
- `index.html` sets the dark `theme-color` to `#0f1720`; DESIGN.md computes dark `--bg` as ≈ `#0a141b`. An installed
  window shows a seam between title bar and app. The meta is keyed on `prefers-color-scheme`, so pinning Dark in
  Settings on a light system leaves a light title bar over a dark app. The manifest's `theme_color` and
  `background_color` are both the light `#f8fafb`, so a dark-mode user gets a white flash on launch.
- All chrome text is selectable, every nav control shows the hand cursor, and "Back up in Settings" is an anchor
  styled as a button that navigates away to do something that could happen in place.

---

## 2. Three shells

All three keep the hash routes, the lazy route chunks, the count-based lane density and the tokens. All three remove
page titles and take notices out of the flow (section 4). They differ in what stays on screen and how areas open.

Chrome cost today, for comparison: desktop 57 px on top; phone 104 px; plus a title row of about 70 px on every area;
plus the in-flow "Today" line (52 px).

### A. Rail

A 48 px icon rail on the left. One stage beside it. Each area brings a 44 px fixed toolbar that replaces its title.
This is the survey's "pattern 2, adaptive rail", which it recommends as the first step (with 56 px and small labels
under the icons).

**Wide (1440)**

```
┌────┬─────────────────────────────────────────────────────────────────────────────────────┐
│ T  │ ▶ Start a timer: client or project                 [Start]     Today 6:20   ⏸ all │ 44
├────┼─────────────────────────────────────────────────────────────────────────────────────┤
│ ⏱  │ ● Brightwater Clinic · Booking app                        0:23:07   [⏸ Pause]  ■  │
│ ▤  │ ● Halden & Co · Website redesign   Homepage copy pass     1:42:07   [⏸ Pause]  ■  │
│ ▯  │ ● Otter Labs · API maintenance     Rate-limit bug         0:36:12   [▶ Resume] ■  │
│ ☺  │ ● Fennel Press · Catalogue layout  Spring catalogue…      2:49:07   [⏸ Pause]  ■  │
│    │                                                                                     │
│    │                     (lanes capped at 60rem, anchored left)                          │
│ ⚙  │                                                                                     │
└────┴─────────────────────────────────────────────────────────────────────────────────────┘
 48
```

**Narrow window (400 × 560)** and **phone**: a rail would take 48 of 400 px (12%), so it becomes a bottom bar.

```
┌──────────────────────────────────┐        ┌──────────────────────────────────┐
│ ▶ Start a timer…         [Start] │ 48     │ ▶ Start a timer…         [Start] │
├──────────────────────────────────┤        ├──────────────────────────────────┤
│ ● Brightwater Clinic  0:23  ⏸ ■ │        │ ● Brightwater Clinic  0:23  ⏸ ■ │
│ ● Halden & Co         1:42  ⏸ ■ │        │ ● Halden & Co         1:42  ⏸ ■ │
│ ● Otter Labs          0:36  ▶ ■ │        │ …                                │
│ ● Fennel Press        2:49  ⏸ ■ │        │ Today 6:20              ⏸ all   │
│ Today 6:20              ⏸ all   │        ├──────────────────────────────────┤
├──────────────────────────────────┤        │   ⏱       ▤       ▯      ☺     │ 56 + safe area
│  ⏱     ▤     ▯     ☺     ⚙     │ 44     │ Timers History Invoices Clients  │ (gear in the
└──────────────────────────────────┘        └──────────────────────────────────┘  toolbar)
        narrow window                                   phone
```

- **Reaching areas:** one click on a rail icon; the stage swaps. Dismissed by clicking another icon.
- **Chrome:** wide 48 px horizontal (3.3% of 1440) and 44 px vertical. Narrow 44 + 48 start row. Phone 56, no header.
- **Brand:** a monogram at the top of the rail. The full name survives only in the window title and Settings.
- **Keyboard and links:** unchanged from today. Rail links are ordinary anchors, `aria-current="page"`.
- **Implementation:** small. `Shell.svelte` only, plus turning each `.page-head` into a toolbar. About a day. The
  end-to-end helpers keep working.
- **Risks:**
  - It does not solve the two things the owner raised. Timers still leave the screen, and the stage is still one
    column in a wide window. Filling the stage would need multi-column lanes, which breaks the One Edge Rule.
  - Icon-only navigation is a guess for a first-time user. Labels in tooltips do not exist on touch.
  - The name is demoted to a letter, against "we still should brand it".
  - A rail with a gear at the bottom is the standard SaaS admin frame. PRODUCT.md rules that look out.
  - Two navigation presentations remain (rail and bottom bar), as today.

### B. Board and desk (recommended)

The board is a permanent pane. The other areas open on a "desk" beside it when there is room, and over it when there
is not. One strip across the top.

**Wide (1440 × 900)**

```
┌──────────────────────────────┬──────────────────────────────────────────────────────────┐
│ Tocktivity                   │ [History]  Invoices  Clients                 Update   ⚙ │ 44 strip
├──────────────────────────────┼──────────────────────────────────────────────────────────┤
│ ▶ Start a timer…     [Start] │ This month ▾   ⌕ Search         Day Week Month   + Add  │ 44 the area's
│ ● Fennel · Author  ● Bright→ │──────────────────────────────────────────────────────────│    own tool row
│──────────────────────────────│ Today, Dec 13                                    6:20:33 │
│ ● Brightwater Clinic 0:23:07 │ 6:53 – 7:43    ● Fennel Press · Author site      0:50:00 │
│   Booking app          ⏸  ■ │ Friday, Dec 11                                   6:04:44 │
│ ● Halden & Co        1:42:07 │ 4:44 – 5:19    ● Otter Labs · API maintenance    0:34:42 │
│   Homepage copy pass   ⏸  ■ │ 1:22 – 3:49    ● Brightwater Clinic · Newsletter 2:27:27 │
│ ● Otter Labs         0:36:12 │ …                                                        │
│   Paused               ▶  ■ │                                                          │
│ ● Fennel Press       2:49:07 │                                                          │
│   Spring catalogue…    ⏸  ■ │                                                          │
│──────────────────────────────│                                                          │
│ Today 6:20            ⏸ all │                                                          │ 36 foot
└──────────────────────────────┴──────────────────────────────────────────────────────────┘
 board: clamp(22.5rem, 30vw, 32rem)    desk: the rest; content capped at 60rem, anchored left
 = 384 px at 1280, 432 at 1440, 512 at 1920
```

**Narrow window (380 × 560)**, home and inside an area:

```
┌────────────────────────────────────────┐    ┌────────────────────────────────────────┐
│ Tocktivity  History Invoices Clients ⚙ │ 44 │ ‹ Timers 4 [History] Invoices Clients ⚙│ 44
├────────────────────────────────────────┤    ├────────────────────────────────────────┤
│ ▶ Start a timer…               [Start] │ 48 │ This month ▾   ⌕             + Add   ⋯ │ 44
│────────────────────────────────────────│    │────────────────────────────────────────│
│ ● Brightwater Clinic    0:23:07  ⏸  ■ │    │ Today, Dec 13                  6:20:33 │
│ ● Halden & Co           1:42:07  ⏸  ■ │    │ ● Fennel Press · Author site   0:50:00 │
│ ● Otter Labs            0:36:12  ▶  ■ │    │   6:53 – 7:43 AM                       │
│ ● Fennel Press          2:49:07  ⏸  ■ │    │ Friday, Dec 11                 6:04:44 │
│                                        │    │ ● Otter Labs · API maintenance 0:34:42 │
│────────────────────────────────────────│    │ …                                      │
│ Today 6:20            ▶ Resume 1  ⏸ 3 │ 36 │                                        │
└────────────────────────────────────────┘    └────────────────────────────────────────┘
```

**Phone (390 × 844)**: the same strip and foot with 44 px targets. Under about 350 px the three labels become icons.

```
┌────────────────────────────────────────┐    ┌──────────────────────────────┐
│ Tocktivity  History Invoices Clients ⚙ │ 44 │ Tocktivity     ▤   ▯   ☺   ⚙ │  320 px wide:
├────────────────────────────────────────┤    ├──────────────────────────────┤  labels shrink
│ ▶ Start a timer…               [Start] │ 52 │ ▶ Start a timer…     [Start] │  to icons, the
│ ● Client 05 · Project 5.2  ● Client… → │    │ …                            │  layout does not
│────────────────────────────────────────│    └──────────────────────────────┘  change shape
│ ● Client 01             0:01:01  ⏸  ■ │
│   Project 1.1                          │
│ …                                      │
│────────────────────────────────────────│
│ Today 6:20                      ⏸ all │ 44 + safe area
└────────────────────────────────────────┘
```

- **Reaching areas:** History, Invoices and Clients are always in the strip, one click, with text labels wherever
  they fit. On wide the desk swaps and the board does not move. On narrow the area covers the board.
- **Dismissing:** on narrow, the wordmark slot reads "‹ Timers 4" and returns to the board; Back does the same. On
  wide there is nothing to dismiss: the desk always holds an area, and at `#/` it rests on History.
- **Settings:** the gear is the last item in the strip at every width, so it is always in the window's top-right
  corner. It opens the Settings sheet from the right edge, as `brainstorm-settings.md` proposes.
- **Invoice builder and invoice view** need a form beside a page (27rem + preview). Under 80rem (1280 px) they take
  the full window like a narrow-mode layer, and the slot shows "‹ Timers 4". At 80rem and wider they fit on the desk.
- **Chrome:** wide 44 px across the top, 36 px foot on the board only, 0 px horizontal (a 1 px divider). Narrow
  44 + 36 = 80 px. Phone 44 + 44 = 88 px. That compares with 104 px plus the 52 px in-flow "Today" line today.
- **Capacity:** at 1440 × 900 the lane area is about 700 px tall. At the one-line density (about 48 px a row with
  36 px controls) that is 14 timers with no scrolling and Pause all still visible. Today 12 timers push it off
  screen.
- **Risks:**
  - It reverses a recorded decision and a DESIGN.md rule. Both documents need a superseding entry.
  - Layout must follow the pane, not the window. The 13 `@media (max-width: …)` blocks across 10 files become
    container queries. That is mechanical but it touches every screen.
  - Inner scrollers: scroll position must be saved and restored per area by hand; on a phone browser the address bar
    no longer collapses; pinned bars eat the screen at 400% zoom. Section 3.6 gives the mitigations.
  - On wide, the board always uses the compact lane layout (two-line lanes, icon controls). The roomy desktop lane
    from `timers-4-dark.png`, with 44 px digits and labelled Pause and Stop, survives only between 640 and 959 px.
    I consider that a gain in the "small" direction, but it is a visible change to the signature screen.
  - History beside the board repeats the running timers as its first rows ("11:30 AM – now … Running"). That is a
    small mirror. See 3.3.
  - Two live things share the window: a ticking board beside a table you are reading. The survey raises this
    against the docked board. What limits it: only the quiet seconds move, the board never reorders or resizes, and
    the "seconds on running timers" preference already exists for anyone it bothers.
  - On wide the first paint needs the History chunk as well. It loads after the board paints, but it should be
    measured against the D18 budget.
  - Phone: navigation at the top is further from the thumb than today's bottom bar, and the survey and platform
    guidance favour a bottom bar for compact windows. See 3.7 for the fallback.
  - Tests: `tests/helpers.ts` `goTo(page, 'Timers')` has no link to click at the default Playwright width, and
    `historyRow` uses `getByRole('main').getByRole('listitem')`, which would also match the lanes once both panes
    are inside `main`.
- **Implementation:** medium. Three to five days including the query migration and test updates. Details in 3.4.

### C. One surface, everything else a sheet

The Pomofocus model taken whole, and the direction the research note's principles 1 and 2 point to. The board is the
application: one centred column about 35rem wide at every window size. Areas are modal sheets over it.

**Wide (1440)**, at rest and with History open:

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ Tocktivity     ▶ Start a timer: client or project  [Start]    History Invoices Clients ⚙ │ 48
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                         ● Brightwater Clinic · Booking app     0:23:07  ⏸  ■            │
│                         ● Halden & Co · Website redesign       1:42:07  ⏸  ■            │
│                         ● Otter Labs · API maintenance         0:36:12  ▶  ■            │
│                         ● Fennel Press · Catalogue layout      2:49:07  ⏸  ■            │
│                         Today 6:20                                 ⏸ all                │
│                                  (one 35rem column, centred)                             │
└──────────────────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────┬──────────────────────────────────────────────────────────┐
│ ░ board, dimmed and inert ░░░ │ History                                    + Add time  ✕ │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │ This month ▾   ⌕ Search                  Day Week Month  │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │ Today, Dec 13                                    6:20:33 │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │ …                                                        │
└───────────────────────────────┴──────────────────────────────────────────────────────────┘
```

**Narrow window** and **phone**: the strip keeps the wordmark and the start field moves to its own row; sheets are
full-height.

```
┌────────────────────────────────────────┐    ┌────────────────────────────────────────┐
│ Tocktivity  History Invoices Clients ⚙ │ 44 │ History                    + Add    ✕ │ 44
│ ▶ Start a timer…               [Start] │ 48 │ This month ▾   ⌕                    ⋯ │
│ ● Brightwater Clinic    0:23:07  ⏸  ■ │    │ Today, Dec 13                  6:20:33 │
│ ● Halden & Co           1:42:07  ⏸  ■ │    │ …                                      │
│ Today 6:20                      ⏸ all │    │          (modal sheet over the board)  │
└────────────────────────────────────────┘    └────────────────────────────────────────┘
```

- **Reaching areas:** strip buttons open a sheet. Escape, ✕, the backdrop or Back close it. Each sheet keeps a hash
  so links and Back still work.
- **Chrome:** the least of the three. Wide 48 px including the start field. Narrow and phone 44 + 48.
- **Brand:** wordmark in the strip, always visible because the surface never changes.
- **Risks:**
  - On wide it is emptier than today: a 560 px column in 1440 px leaves 61% blank at rest. The research note argues
    that empty space around a small object reads as "a window". That holds when the window is small. In a maximised
    browser it is the same centred column the owner called website layout.
  - A sheet is modal, so the board behind it is visible but inert. "Timers visible but not controllable" is the first
    objection the reviewers made to the rejected dock.
  - Modals stack. History sheet, then the entry panel, then a confirm is three layers. The research note says so
    itself: a History sheet works only if editing inside it never opens a second modal. That forces inline editing
    everywhere before the shell can ship.
  - The invoice builder needs 66rem. A sheet that wide is a page with a close button.
  - Long working sessions (reviewing a month, building an invoice) happen inside a dialog, with a focus trap and a
    dialog role around a large table. That is a poorer screen-reader experience than a region of the page.
  - Router and `<dialog>` must stay in step in both directions: Escape has to go back in history, and Back has to
    close the dialog.
- **Implementation:** medium, and front-loaded with the inline-editing work. Three days for the shell alone.

### Side by side

| | A · Rail | B · Board and desk | C · One surface |
|---|---|---|---|
| Timers on screen while in History, wide | No | **Yes, operable** | Visible, inert |
| Timers on screen while in History, narrow | No | No (one tap back) | No (one Escape back) |
| Blank ground at rest, 1440 / 1920 | about 30% / 48% | **about 3% / 23%** | about 61% / 71% |
| Vertical chrome, wide / narrow / phone | 44 / 44 / 56 | 44 (+36 foot) / 80 / 88 | 48 / 44 / 44 |
| Navigation presentations | 2 (rail, bottom bar) | **1 (the strip)** | 1 (the strip) |
| Name visible | Monogram | Whenever the board is | Always |
| Modal depth for editing an entry in History | 1 | 1 | 2–3 |
| Reverses a recorded decision | No | Yes (D12) | No |
| Cost in this codebase | Low | Medium (container queries) | Medium (inline editing first) |

---

## 3. Recommendation: B, "Board and desk"

### 3.1 Why

1. **It is the only shell that keeps the product on screen.** The positioning line in PRODUCT.md is "every running
   timer is visible together on one screen". B makes that true on every screen of a wide window, with controls. A
   and C do not.
2. **It turns the wasted half of the window into the second half of the product.** The 680 px that is blank today
   holds the record the timers are building. Stop a timer on the left and it arrives on the right.
3. **It is small where the window is small.** At 380 px wide the app is a strip, a start field, lanes and a foot:
   the Klocked object (title bar, rows, total). The owner's "simple and small" is delivered by the narrow layout, and
   wide is that same object with a desk beside it, not a different design.
4. **One navigation at every width.** The research note's observation "shrink labels, don't reflow" applies
   directly: the strip never becomes a bottom bar or a menu. Today's shell has two navigations and two `nav`
   elements.
5. **Layers do not stack.** The desk is part of the page, not a dialog. The entry, client and project panels stay
   single-level modals. Nothing has to be rebuilt as inline editing before the shell can ship.

Where this agrees with the research note: its principle 2 (the surface is the app, everything else is a layer, keep
a hash per layer) is adopted whole. Where it departs: principle 1 (one narrow column at every width). I apply it to
the board, which is a fixed narrow object everywhere, but not to the window. Tocktivity is also the history and the
billing system, as the note's own section 5 says, and those are working tables.

### 3.2 Answering the dock objections

The earlier dock (concept C) was rejected for five reasons. Each one, against this proposal:

| Objection to the dock | Board and desk |
|---|---|
| "Lists the four timers without any controls." | The pane is the board: the same `TimerBoard`, one instance, start field and all controls. |
| "Three presentations of a timer", each with its own QA and semantics. | One presentation. There is no Timers page any more for the pane to duplicate. |
| "292 px of permanent chrome that only mirrors status." | Nothing is mirrored. On wide the pixels came from blank ground, not from History. |
| On phones it became a sideways-scrolling strip that hid timers. | On narrow windows and phones there is no pane. The board is home and an area covers it. |
| KPI tiles ("Awaiting payment", "Ready to invoice"). | None. The foot is one line: today's total and the bulk controls. |

The scale reviewer's remaining argument was that a count and the tab title give the same reassurance for 2% of the
pixels. That stays true where pixels are scarce, and narrow mode does exactly that ("‹ Timers 4", live tab title).
On a wide window the pixels were not scarce; they were unused.

### 3.3 Decisions inside the recommendation

- **The rule for the wordmark slot.** The first cell of the strip shows the name while the board is on screen. When
  the board is covered it shows "‹ Timers" with the active count and links to `#/`. With exactly one timer running it
  shows that timer's elapsed time in place of the count ("‹ Timers 1:42"), as the survey suggests. The Timers
  destination exists exactly when the timers are not visible.
- **What the desk shows at `#/` on wide.** History. The hash stays `#/`; nothing redirects, so the same link opens
  the board alone on a phone. The History button carries `aria-current`.
  This is the decision most worth an hour of the owner's time. The alternative is a desk that can be closed, leaving
  the board alone and centred. I reject it because opening an area would then move the board, and a timing board
  that is glanced at should never move.
- **History beside the board.** Its first rows today are the running timers. Beside the board that is a mirror.
  Proposal for the History screen's owner: while the board is on screen, fold active entries into one quiet line
  under the day heading ("4 timers still going, 5:30 so far") so the day total still equals what is listed.
- **"Today" and the bulk controls** move from the scrolling `.foot` to a pinned foot on the board. "Today 6:20"
  remains the door to History. This also gives the research note's principle 12 (a one-line summary) its place.
- **Notices leave the flow.**
  - Out of date, or a failed write: a single-line alarm bar above the strip, full width, `role="alert"`. It pushes
    everything down on purpose.
  - Update ready: a quiet "Update" button in the strip beside the gear, announced once through a polite live region.
    0 px.
  - Backup due: one 32 px line above the board's foot ("Not backed up yet · Download backup · Later") and a dot on
    the gear. The button downloads the file there, as the Settings note proposes. Cost: 32 px of one pane instead of
    78–130 px of every screen.
  - Toasts anchor to the bottom of the board pane on wide, because they come from Stop and Undo.

### 3.4 What changes in the repository

**`src/components/Shell.svelte`**: rewritten as the frame. One grid, one `nav`, one `main`.

```
<div class="app" data-layer="none | side | full">
  <a class="skip">Skip to content</a>
  <div class="alerts">…alarm bar only…</div>
  <header class="strip">
    <span class="mark">Tocktivity</span>            <!-- or <a class="home" href="#/">‹ Timers 4</a> -->
    <nav aria-label="Main">History · Invoices · Clients</nav>
    <button class="update">Update</button>          <!-- only when pwa.updateReady -->
    <a class="gear" aria-label="Settings">⚙</a>
  </header>
  <main id="main" tabindex="-1">
    <section class="pane board" aria-label="Timers">{@render board()}</section>
    <section class="pane desk" aria-label={areaName}>{@render area()}</section>
  </main>
</div>
```

- `data-layer` is derived from the route and one `matchMedia('(min-width: 60rem)')` value: `none` at `#/` on narrow,
  `side` when both panes show, `full` when an area covers the board.
- The covered pane gets `hidden`, so it leaves the tab order and the accessibility tree but stays mounted.
- `.strip` is `grid-template-columns: var(--board) 1fr auto auto` on wide, so the wordmark cell lines up with the
  board and the area buttons start at the divider. On narrow the first column is `auto`.
- The current area button is a sunk segment (`--sunk` ground, `--ink`, weight 600). The underline goes.

**`src/App.svelte`**

- Always mount `<Timers />` in the board snippet. Mount the lazy area in the desk snippet.
- At `#/` on wide, the desk area is `history`. Request that chunk after `boot()` resolves, on idle.
- Keep the last resolved area on screen until the next chunk resolves (hold the component in `$state.raw`), so there
  is never a blank desk. Preload a chunk on `pointerenter` or `focus` of its strip button.
- Move the three banners as in 3.3. Drop `.notice`.
- Add a single `<meta name="theme-color">` updated in the existing theme effect from the computed `--bg`.

**`src/routes/Timers.svelte` and `src/components/TimerBoard.svelte`**

- `TimerBoard` loses the `.page` wrapper and `padding-top: var(--s7)`. It becomes three parts: a fixed start block
  (field and chips), a scrolling `.lanes` region, a pinned `.foot`.
- The N handler moves to the shell so it works from every area. On narrow it goes to `#/` first, then focuses.
- `src/dev/Gallery.svelte` wraps `TimerBoard` in `Shell` and must follow the new snippet props.

**Styles**

- `tokens.css`: `--strip: 2.75rem` replaces `--bar: 3.5rem`. Add `--board: clamp(22.5rem, 30vw, 32rem)` and
  `--measure: 60rem`. `--column: 47.5rem` goes.
- `base.css`: `html, body { height: 100% }`, `body { overflow: hidden }`; `user-select: none` on `.strip`, `.foot`
  and controls.
- `ui.css`: `.page` becomes pane padding (`var(--s4) var(--s5) var(--s6)`), `max-width: var(--measure)`, no
  `margin-inline: auto`. `.page-head` is replaced by a `.toolrow` (44 px, `position: sticky; top: 0`) that each area
  fills; the `h1` stays in the markup, visually hidden where the strip already names the area. `.toasts` anchors to
  the board on wide. The `dialog` rules stay on viewport queries.
- `lanes.css`: both `@media (max-width: 39.99rem)` blocks become `@container board (max-width: 39.99rem)`. In the
  pane, lane controls use `--hit` (36 px with a mouse, 44 px with touch) in place of the fixed 2.75rem.
- Each route and `StartField.svelte`: `@media (max-width: 39.99rem)` becomes `@container (max-width: 39.99rem)`
  against its pane. `InvoiceBuilder` and `InvoiceView`: the 59.99rem stack rule becomes a container rule;
  `top: calc(var(--bar) + var(--s5))` on the sticky preview becomes `top: var(--s4)`; `.commit`'s phone offset
  (`bottom: calc(var(--bar) + …)`) becomes `bottom: 0`.

**Breakpoints**

| Query | Effect |
|---|---|
| viewport ≥ 60rem (960) | Two panes. A half-screen snap of a 1920 display lands here: 360 board + 600 desk. |
| viewport < 60rem | One pane. An area covers the board. |
| viewport < 80rem (1280), invoice builder or view | That route takes the full window. |
| strip narrower than about 22rem (352) | Area labels become icons with `aria-label` and `title`. The three labels, the wordmark and the gear need about 330 px plus padding; tune the figure in the build. |
| `@container board (max-width: 39.99rem)` | Compact lanes. Always true in two-pane mode. |
| `@container desk (max-width: 39.99rem)` | Compact ledger rows in History, Invoices and Clients. |
| viewport height < 26rem | The chip row hides (recents are in the start list anyway). |
| viewport height < 22rem | Strip, tool row and foot stop being pinned (see 3.6). |
| `pointer: coarse` | `--hit` 44 px, as today. |

**Outside `src`**

- `vite.config.ts` manifest: dark `theme_color` and `background_color`; `shortcuts` (History, New invoice);
  `launch_handler: { client_mode: 'navigate-existing' }` so a second launch focuses the open window; later,
  `display_override: ['window-controls-overlay']`.
- `tests/helpers.ts`: `goTo('Timers')` becomes a no-op when the board is visible; `historyRow` scopes to the History
  region; `openApp` keeps working because one `navigation` remains.
- `docs/decisions.md`: a new entry superseding the navigation part of D12–D14. `DESIGN.md`: Layout, Navigation and
  the "Don't add a second column" line.

**Order of work**

1. Strip, pinned foot, tool rows in place of titles, notices out of the flow, pane-contained scrolling. Single pane
   at every width. This alone removes most of what section 1 lists and can ship by itself.
2. Container queries, then the second pane at 60rem, the `#/` resting state and the full-window rule for invoices.
3. Remembered state per area, the cross-fade, toast anchoring, shortcuts.
4. Installed-window details: theme colour, badge, manifest entries, window controls overlay.

### 3.5 The wordmark

- Keep the name. Drop the link, the `aria-label` and the hand cursor. It is 15 px, weight 700, `--ink`, not
  selectable, in the first cell of the strip.
- It titles the one permanent object. On wide it sits directly above the board, so "Tocktivity" reads as the name of
  the timing board, the way a window title names a window.
- When the board is covered, the same cell holds "‹ Timers 4". The behaviour the owner liked (click there, get the
  timers) survives exactly where it is useful, and the brand never has to act as navigation.
- The name is therefore absent only inside an area on a narrow window. The window title, the installed app's title
  bar and the one-line footer in Settings carry it there.

### 3.6 Keyboard, focus, links and the honest caveats

- **Order:** skip link, alarm bar, strip (slot, History, Invoices, Clients, Update, gear), board (start field,
  chips, lanes, foot), desk (tool row, content). The wordmark is no longer a stop, so there are four stops before the
  start field (five while an update is waiting); today there are six.
- **Shortcuts**, all under the existing "N" preference, which must keep governing every single-key shortcut (WCAG
  2.1.4): N start field; H, I, C areas; comma Settings; 1–9 pause or resume the nth timer; ? a shortcut sheet. Each
  is named in its control's `title` and `aria-keyshortcuts`. I would not bind F6 for pane cycling, because browsers
  use it for the address bar.
- **Focus:** on wide, activating an area button leaves focus on the button and restores the desk's scroll position.
  On narrow, opening an area moves focus to its visually hidden `h1`; returning restores focus to the button that
  opened it. A polite live region announces the area name.
- **Links and Back:** every hash route is unchanged. Each area visit is a history entry, as today. "‹ Timers" is a
  real link to `#/`, not `history.back()`.
- **Lazy loading:** unchanged in mechanism; the chunks and the service worker's precache stay as they are.
- **Scroll restoration:** with inner scrollers the browser no longer restores positions. Save `scrollTop` per route
  on leave and restore on return.
- **Phone browsers:** an inner scroller stops the address bar collapsing. Under 40rem in a browser tab
  (`display-mode: browser`), keep document scrolling with a sticky strip and a sticky foot, which is how the phone
  layout works today. Use contained panes at 40rem and wider and in an installed window.
- **Reflow at high zoom:** at 400% on a 1280 × 1024 display the viewport is 320 × 256 CSS px, and 80 px of pinned
  bars is a third of it. Under 22rem of height everything scrolls together.
- **Thumb reach:** the strip is at the top on phones. The daily actions (start, pause, stop) are in the lanes and
  the areas are weekly, so I accept it for the first build. If testing disagrees, the fallback is specified in 3.7.

### 3.7 Where this differs from the two research notes

| Topic | Research says | This note | Why |
|---|---|---|---|
| Which shell | Survey: adaptive rail first, dock the board later at about 1200 px. Klocked/Pomofocus note: one narrow column, areas as sheets. | Board and desk now, from 960 px. | The rail fixes neither complaint (timers leave; the window stays empty). Sheets stack modals over working tables. Step 1 of the order of work is as cheap as a rail and none of it is thrown away later. |
| Wordmark | Survey: app-like products keep no wordmark in the working chrome. | Keep the name, as plain text. | The owner said "we still should brand it". It costs no extra bar because it shares the strip. |
| Compact navigation | Survey, Material and Apple guidance: one bottom bar for a compact window. Klocked/Pomofocus note: shrink labels, never switch to a different mobile pattern. | Top strip at every width in the first build. | It keeps one navigation and one layout. The two sources disagree, so this is the item to settle with a phone in hand. |
| Fallback if the top strip fails on phones | — | Under `(pointer: coarse) and (max-width: 39.99rem)`: the area buttons move to a bottom bar with "Timers" as a fourth, always-present item; the top line keeps the name, today's total and the bulk control. | That is today's phone layout with the brand-only header put to work. It costs about 100 px, the same as today, but removes the 52 px in-flow "Today" line. |
| Bulk control | Survey: in the board's header row beside the total. | In the board's pinned foot beside the total. | Same idea, other edge. The foot keeps the strip free for navigation and puts Pause all near the thumb. |
| Invoice beside the board | Survey: under about 1200 px collapse the board to a slim strip. | Under 1280 px the invoice takes the whole window; no slim strip. | A slim strip is a second presentation of the timers, which is what the dock was rejected for. |
| Start field as command menu | Survey: let it also match areas and actions. | Not as part of the shell. | With three labelled buttons always visible it adds little, and plain text must always mean "start a timer". If it is adopted later, gate commands behind a prefix such as `>`. |
| Agreed without change | Fixed window with scrolling panes; no titles that repeat navigation; container queries on the lane; Settings as a sheet from the gear; the breakpoint held as one piece of state; a hash for every layer; a live title; single-key shortcuts named on their controls. | | |

---

## 4. Ten "application, not website" details that apply whichever shell is chosen

1. **No title that repeats the navigation.** The current strip button names the area. Each area starts with a 44 px
   tool row holding its filters and its one main action. Keep the `h1` for assistive technology, visually hidden.
2. **Bars are fixed and panes scroll.** `overscroll-behavior: contain`, `scrollbar-gutter: stable`, a thin
   scrollbar inside the pane. The window itself never scrolls or rubber-bands on a desktop.
3. **Content is anchored, not centred.** A pane's content starts at its left padding and is capped at 60rem. No
   `margin-inline: auto` inside a pane, and no 32–64 px block padding; 12–16 px is enough.
4. **Notices are status, not content.** An update is a button in the strip, a backup reminder is one line and a dot
   on the gear, and only a stop-the-line error gets a bar. Nothing pushes the lanes down.
5. **The app remembers.** Each area keeps its filters, its scroll position and any half-typed text when you leave and
   come back. The start field's draft survives a visit to History.
6. **No blank frame between areas.** Keep the previous area on screen until the next one is ready, preload on hover
   and focus, and cross-fade in 120 ms with the View Transitions API where it exists. Off under reduced motion.
7. **Chrome behaves like chrome.** Strip, tool rows, buttons and labels are not selectable and use the default
   cursor. Data (notes, durations, invoice numbers, amounts) stays selectable. Underlines appear only on links
   inside sentences.
8. **Single-key shortcuts taught on the control,** with one sheet that lists them all, and the existing preference to
   turn them off.
9. **The window is part of the interface.** Live time in the title (already built). Title-bar colour that follows
   the app's own theme, not the system's. A badge on the installed icon with the number of running timers
   (`navigator.setAppBadge`). Manifest shortcuts for History and New invoice. One window on relaunch.
10. **Things stay where they are.** Today's total and the bulk controls sit in a pinned foot, the gear is always the
    top-right corner, and the board never changes position or width when you navigate. Lists are dense enough
    (one-line rows of 40–48 px with a mouse) that a normal day fits one window without scrolling.

---

## 5. What I would not do

- **A labelled sidebar** (200–240 px with icon and text rows). It is the SaaS admin frame PRODUCT.md rules out, and
  three destinations do not need a column.
- **A hamburger or "More" menu on any width.** Three labels fit at about 350 px, and three icons fit at 320. Hiding
  Invoices hides half the product.
- **A mirror of the timers anywhere**: no mini list, floating widget, dock or strip of clocks on other screens. The
  board itself is on screen, or a count is.
- **A desk that opens and closes on wide,** or a draggable divider, or user-arranged panes. The board's position and
  width are fixed by the window, and nothing animates them.
- **Several columns of lanes** to fill a wide window. It breaks the single right-hand edge of durations.
- **Tiles, charts or totals in the freed space.** The desk holds a working area or nothing new.
- **Areas as modal sheets** (proposal C's mechanism) for History, Invoices or Clients. Settings as a sheet is fine
  because it is short and saves as you go.
- **Navigation through the start field** (typing "history") as part of the shell. The field starts timers and
  creates clients; a client called "History" must stay unambiguous. The survey proposes it; see 3.7.
- **A separate phone navigation pattern** in the first build. No rail on tablets, and a bottom bar only as the tested
  fallback in 3.7. One strip.
- **A monogram in place of the name,** or the wordmark as a hidden menu. The name is text and does nothing.
- **A fake title bar, window buttons or custom scrollbars.** The installed window's own chrome, coloured to match,
  is the title bar.
- **A pop-out "small window" or Picture-in-Picture in this pass.** The narrow layout is designed to be that window.
  Once it exists, opening it in a popup is a small follow-up, and D12's deferral can be revisited then.
- **Hiding the board on a wide window** for anything except the invoice document under 1280 px.
