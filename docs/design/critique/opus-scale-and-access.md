Reviewer: Claude Opus 5.5 (`claude-opus-5-5`), as an independent critic with an implementer's eye. Focus: scale, responsiveness, accessibility, real-day use.

# Concepts A, B and C under real use

## How I tested

I didn't judge these concepts from the three-or-four-timer screenshots alone. I copied the three mockups to a scratch folder, which has since been deleted. Then I injected 0, 1, 3, 6 and 12 timers into each one and rendered them in headless Chromium at 390×844, 768×1024, 1280×800 and 1920×1080. The test data used real-world names, such as *Northumbria Regional Heritage Lighthouse Trust / Accessibility audit and remediation of the members portal*, *Kowalczyk-Abernathy Architects Partnership LLP* and *Grünewald Söhne GmbH & Co. KG*. It also included a long note, a mix of paused and running timers, and durations of `0:00:04`, `9:59:59`, `23:15:40`, `101:00:00` and `112:47:09`. For each render I recorded how many timers fit fully above the fold, the row heights, any horizontal scrolling, and whether the clock spilled out of its box. I also converted every relevant `oklch()` value to sRGB and calculated its WCAG contrast ratio.

### How many timers fit fully above the fold (out of 12)

| Viewport | A Lanes | B Quiet | C Dock |
|---|---|---|---|
| Phone 390×844 | 4 (rows 127 px; first row starts at y=272) | **1** (hero 256 px; one long-named row is 492 px; **horizontal scroll**) | 2 (cards 258–304 px; page is 3,558 px tall) |
| Tablet 768×1024 | 6 (phone layout, 127 px rows) | 6 | **3** (single column below 820 px; 258 px cards) |
| Laptop 1280×800 | 6 (86 px rows) | **4** (hero 324 px) | 8 (4 columns × 2 rows; long names stretch a row to 370 px) |
| Wide 1920×1080 | 10 | 7 | 8 (`max-width:1280px` keeps it at 4 columns, so about 640 px goes unused) |

### What breaks with real data

- **A, phone:** the clock column is `auto` and the client name is `nowrap`, so *Northumbria Regional Heritage Lighthouse Trust* is drawn **underneath** `112:47:09`. Both texts overlap and neither can be read.
- **A, 1280 and 1920:** the clock column is a fixed `150px`, and `112:47:09` and `101:00:00` overflow it. At 1920 the `who` column is `minmax(170px,1.1fr)`, and its nowrap text sets the column's minimum width. The column grows to fit the full client name and the note column starts right where the name ends, with no gap. The note is the only text that gets truncated, although it's the text the user typed.
- **B, phone:** the compact row's `grid-template-columns:1fr auto auto` gives the name column whatever width is left, which is about 100 px. Even the mock's own data wraps one word per line ("Halden & / Co · Backend / API"). With long names, one row is 492 px tall and the page **scrolls horizontally at 390 px**, which fails the WCAG 1.4.10 Reflow criterion.
- **B, everywhere:** the digits in the rows don't line up. They sit to the left of the "Pause" or "Resume" text buttons, which have different widths, so a paused timer's digits shift about 12 px. The hero also breaks the column of digits completely.
- **C, tablet:** below 820 px, C uses the phone layout. On a 768 px tablet each card is 744 px wide with about 500 px of empty space, and only 3 timers are visible.
- **C, history dock with 12 timers:** the dock scrolls on its own. 8 of 12 timers are visible, and long names wrap to 3–4 lines, so the minis vary in height from 64 to 145 px.
- **Navigation, all three:** each concept hides part of the navigation on small screens. **B shows neither Clients nor Settings below 560 px.** A hides Settings below 860 px, and C hides both Clients and Settings below 820 px, which includes a 768 px tablet. Backup and restore will live in Settings, so the data-loss safeguard can't be reached on a phone. That is a blocking defect in all three.

### Empty states

None of the three designs an empty state. With zero timers:
- A shows a thick rule with nothing under it.
- B shows an input above blank space.
- C shows a single dashed "New timer" tile.

None of them designs **first run with no clients at all**, which is when a new user decides whether the app is "effortless" (see the specification below).

## Contrast, measured

Text contrast is fine across all three. The muted `ink-3` text, used for paused digits, "Add a note" and placeholders, measures between 4.64 and 5.46:1 in every concept, including B's dark theme (5.25:1). The problems are in non-text contrast and focus:

| Item | Ratio | Verdict |
|---|---|---|
| A day strip: paused segment (opacity .45) against its groove | **1.48:1** | Fails 1.4.11, so the paused state can't be seen in the strip |
| A day strip: yellow client segment against its groove | **1.54:1** | Fails 1.4.11 |
| A yellow client dot or rail against the background | 1.80:1 | The name is always shown next to it, so it's acceptable, but the colour adds almost nothing |
| A, B, C input and button borders (`--line` or `--rule` on the surface) | 1.30–1.47:1 | Weak control boundaries. This matters most for A's icon-only round buttons and C's outlined buttons |
| **C focus ring (`--ink`) on the `--ink` top bar** | **1.00:1** | **Focus is invisible on the main navigation and the New timer button.** Fails 2.4.7 |
| A focus ring (`--water`) on the background | 4.24:1 | Passes |
| B green "running" dot against the background (light / dark) | 4.93:1 / 10.2:1 | Passes |
| C "Running" badge (canary-ink on canary) | 9.76:1 | Passes |

## Walking through one freelancer's day

I counted each click, keypress-and-commit or tap as one interaction. "Undesigned" means the mockup doesn't show the step, so the user would have to guess.

| Step | A Lanes | B Quiet | C Dock |
|---|---|---|---|
| 09:00 Start Halden / Website (a recent pair) | **1** ("Start again" chip). *Hesitation:* does "Start again" continue yesterday's entry or start a new one? | 3 (N, type "hal web", Enter). The mock doesn't show whether recents appear when the field is empty, so the user has to remember names. | 2 (New timer, ▶). It's unclear whether the sheet closes afterwards; if not, add 1. |
| 09:40 Start Otter Labs while the first keeps running | 1 (chip) or 3 (field, type, Enter) | 3. *Hesitation:* does the new timer take over the hero? If it does, the 09:00 timer moves to a small row under the user's eyes. | 2–3, plus scrolling once a client has many projects. *Hesitation:* the sheet covers the 4th card (`c-start.png`). |
| 12:30 Pause the first timer for lunch | 1 | 1, after finding whether it's in the hero or a row | 1 |
| 13:15 Resume | 1. The filled Resume button is a clear affordance. | 1. "Resume" is the same weight of text button as everything else. | 1 |
| 15:00 A call for a third, non-recent client, with a note | ≈5 (field, type, Enter, click the note, type + Enter). The note is a `div` in the mock, so it isn't focusable. | ≈3–5. *Hesitation:* can the note be typed in the command, as in "hal web call about pricing"? Parsing that is ambiguous. | ≈6 (New timer, find, ▶, close the sheet, "Add a note", type) |
| 18:00 Stop everything (3 timers) | 3 | 3 | 3 |
| Morning after: fix yesterday's entry that ran overnight | **Undesigned in all three.** History, find yesterday, open the entry (no row looks clickable), edit the end, save: ≥5, plus the user has to notice the problem in the first place. | same | same |
| Add a note afterwards | 1–2 on a running lane; undesigned in History | Undesigned. "Add a note" is the same colour as a real note (`ink-2`), so it reads as a note called "Add a note". | 1–2 on the card; undesigned in History |
| On the 30th, invoice one client for the month | ≈5 (Invoices opens straight into the builder: client, period, review, "Issue and download PDF"). The live preview beside the list is the best of the three. | ≈6–7 (a 4-step wizard) | Undesigned beyond the list ("New invoice" goes nowhere) |

What this shows:

1. **None of the concepts handles stopping, which is the riskiest action of the day.** None gives feedback when a timer stops ("Saved to History · Undo"). In A, Pause and Stop are 40 px circles only 6 px apart, so a mis-tap ends an entry with no undo.
2. **None handles the forgotten timer**, which is the most common real-world data-quality problem in any time tracker. A timer that ran overnight shows `23:15:40` in every concept with no warning. Every concept also counts it into "Today".
3. **"Today 3:30:02" is wrong in all three, by their own data.** It is just the sum of the four live timers. It leaves out the 0:50 entry already finished at 08:05–08:55, which History lists under Today, so the true figure is 4:20:02. History's "Today 3:30" contradicts its own single 0:50 row. A timer that started yesterday would also be counted in full into today.
4. **None offers "stop all" or "pause all".** I don't think they need to be primary buttons. They should be available, though, as quiet actions on the summary line, with undo. With 12 timers, the end of the day takes 12 precise clicks.

## Are timers visible on History and Invoices, and does it matter?

- **A:** the rail shows "Running now: 3 timers", which is a count only, with no controls. It's hidden on phones.
- **B:** nothing.
- **C:** a 292 px dock showing times **without controls**, so the timers are visible but not controllable. On phones it becomes a horizontally scrolling strip of 190 px minis, which also pushes History down.

It matters in two specific cases. Otherwise it's reassurance:

- **Invoicing a client while one of their timers is still running.** That time silently misses the invoice. The fix is a sentence in the invoice builder ("1 timer for Halden & Co is still running — Stop it to include 1:42"), not a dock.
- **Reassurance that tracking is still running** while the user edits history. A small, persistent indicator does that better than a dock.

My position: put a **"● 3 running" indicator in the navigation** (the rail or top bar on desktop, a badge on the Timers tab on phones). Activating it opens a popover with the same compact timer rows, including Pause, Resume and Stop. That is one more variant of a component we already build, not a second layout. Also show the running count in `document.title` and set the PWA app badge (`navigator.setAppBadge`). C's dock costs 292 px on every secondary screen and is a third timer presentation to maintain. It still can't pause anything.

## Implementation and maintenance cost (Svelte 5, plain CSS)

One rule applies to all three. A single shared `now` value (a `$state` updated once per second, aligned to the second boundary, paused while hidden and re-read on `visibilitychange`) is *not* the "global ticking counter" that R1 forbids. Each timer's elapsed time is `$derived` from its persisted segments and `now`. R1 forbids using the interval as the *source of truth*, not using it to drive the display. Twelve timers at 1 Hz cost nothing in performance; the cost is in layout and semantics.

| Element | Cost | Notes |
|---|---|---|
| A lane row (grid) | Low | One component and one responsive change. The `minmax(0,…)` bugs above take minutes to fix. |
| **A day strip** | **High for its value** | It needs a scale decision. Per-timer scales make a 12-minute timer look as full as a 9-hour one; a shared day axis turns short timers into slivers. It also has to handle midnight crossings, labels that collide ("11:12" and "now" already touch in `a-timers.png`), live growth, a text alternative, forced-colours mode, and the contrast failures above. It's hidden on phones anyway. The mock itself is inconsistent: from each strip's labels and durations, the implied axis is about 97 minutes for Otter Labs and Brightwater but about 132 minutes for Halden / Backend. |
| **B hero selection** | **Medium–high, and the design question is unsolved** | What decides the hero: the most recent, the longest, a pinned timer, or the first running one? What happens when the hero is paused, or when another timer is started? Each answer needs a swap animation (FLIP) to avoid a confusing jump, a reduced-motion fallback, focus management when the focused element moves between two components, and two visual variants with every state. |
| B command parser | Medium | Fuzzy matching across client + project is needed by any start field, A's included. Creating a project from free text ("New project 'hal end' for…") adds a second step to pick a client, which complicates the flow. |
| C card grid + dock + phone strip + sheet | Medium–high | It has **three** presentations of a timer, each needing visual QA, its own accessibility semantics and its own overflow rules. The sheet needs a focus trap, Escape handling and return focus, plus the overlap problem. |

## Honesty

- **B ranks timers that R1 says are equal.** One timer gets 104 px digits and the others 30 px, and no rule explains why. That reads as "this is the important one". With several clients, the hero quietly favours one of them.
- **A's strip suggests a shared time axis it doesn't actually have** (see above), and a paused segment at 1.48:1 against its groove effectively looks the same as having no segment at all.
- **C's "Awaiting payment $3,132.00" is the *Draft* invoice.** The only Sent invoice is $1,480.00. "Ready to invoice $4,120.00" doesn't say which rates, clients or period it covers. These are business-metric tiles, which R9 tells us to avoid. The one on Invoices is wrong as well.
- **A's invoice group header for Backend API shows 9.25 h / $1,017.50, including the unticked 1.50 h**, while the preview shows 7.75 h. Group totals have to follow the selection.
- **Rounding is applied silently.** 3:31 is shown as 3.52 h × $95 = $334.40; the exact figure is $334.08. Rounding hours to two decimals before multiplying is a valid policy, but it has to be a *stated* one (in Settings and in the invoice footer), applied the same way in the list, the preview and the PDF.
- **C's sheet** puts "running" or "paused" next to a ▶ button. It's unclear whether ▶ starts a *second* concurrent timer on the same project (R1 allows that) or jumps to or resumes the existing one. The control has to say which.

---

## 1. Ranking and what to build

1. **A Lanes, used as the skeleton.** It's the only layout where many timers read as **one column of aligned digits**, and its rows are already the right shape for density. Its start field plus recent pairs is the fastest real-day start (1 click for a recent pair). Its invoice builder with a live preview is the best invoicing screen of the three.
2. **B Quiet, for its tone, not its structure.** Its compact rows are essentially A's lanes without the strip, and its restraint and light/dark themes are right for "calm". The hero is a ranking of equal timers and doesn't work on phones.
3. **C Dock.** Cards cost 258–370 px per timer, which is the worst result against R1's "layout scales gracefully". On top of that come three timer presentations, a dock with no controls, a 768 px tablet showing 3 timers, an invisible focus ring in the top bar, and a wrong metric.

**Build a hybrid, precisely specified:**

- **From A:** the single-column list of equal rows. Each row has the client/project block, the note, a digits column of fixed width, and Pause/Resume plus Stop. Also from A: the persistent start field with recents, and the invoice builder with its side-by-side live preview, plus an invoice list in front of it (A has none).
- **Removed from A:** the day strip. Segment detail moves to the entry details in History as a text list ("09:12–10:05, 10:13–11:24"). Also replace the 12×38 px coloured "float" bar with a small client marker; the colour is secondary information, and the yellow fails contrast anyway.
- **From B:** the near-monochrome palette with one accent, light and dark themes, and the keyboard-first start: typing "hal web" then Enter starts the timer. This is implemented *inside A's field* as one ARIA combobox that lists recents when the field is empty, so on phones A's chip row folds into it. Also from B: the single delight of a very large display, **only when exactly one timer exists**.
- **From C:** the *idea* that timers stay reachable elsewhere, implemented as the nav indicator and popover described above, not a dock. Also C's explicit text state labels ("Running" / "Paused").
- **New, required before building:** count-based sizing (below), stop with undo, the forgotten-timer prompt, a correct "Today" definition, empty and first-run states, all navigation reachable at every width, and a stable timer order.

## 2. The five most serious problems in A

1. **The day strip has to go.** It suggests a time axis it doesn't have (implied axes vary from about 97 to 132 minutes within one screen). Paused and yellow segments fail non-text contrast (1.48:1 and 1.54:1). It's hidden on phones, takes about 550 px of every row at 1920, breaks at midnight, and is the most expensive element in the concept.
2. **The row grid breaks with real data.** The fixed 150 px clock column overflows at 100 h or more (measured at 1280 and 1920). On phones, long client names are drawn under the digits. At wide widths the name column grows to the full name and pushes the note column against it. The fix: `minmax(0,…)` on the text tracks, two-line clamps with the full text in the details or a tooltip, digits with `min-width: 9ch` and `white-space: nowrap`, and a defined format for 100 h and more.
3. **The layout's density doesn't respond to the number of timers.** Rows are a fixed 86 px (127 px on phones) whether there is 1 timer or 12. With 12 timers a 1280×800 laptop shows 6 and a phone shows 4. On phones the start field plus three wrapping chips take 270 px before the first timer appears.
4. **Accessibility semantics are incomplete.** Twelve buttons share the accessible names "Pause" and "Stop". The start popover is `role="listbox"` but contains headings and a note, which isn't a valid listbox. The note is a `div` that can't be focused. The round buttons are 40 px with a 6 px gap between Pause and Stop. Stop has no undo, so one mis-tap ends an entry.
5. **The real-day flows are missing.** There's no empty or first-run state, no confirmation or undo when stopping, and no handling of overnight or forgotten timers. "Tracked today" leaves out finished entries. Settings, and with it backup, can't be reached on phones. Running timers are invisible on History and Invoices on phones. Invoices opens straight into a draft and has no invoice list (R8 requires invoice history).

## 3. Specification: presenting 1, 3, 6 and 12 timers

**General rules for every width:**

- **The timer order stays fixed.** Timers appear in the order they were started, with the newest at the top, next to the start field so the user sees the result. Pausing, resuming or changing a timer **never re-orders anything**, so a control never moves under the pointer or finger. A stopped row collapses in place and leaves an "Undo" toast for 8 seconds.
- **Size depends on the number of timers, not on which timer it is.** Every timer is always the same size, so no timer is ranked above another. The size steps down as more timers are added. The change happens only when the user adds or removes a timer, and it is animated only when `prefers-reduced-motion: no-preference`.
- **Digits:** tabular figures in a fixed-width right-hand column, `min-width: 9ch`. Durations of 100 h or more display as `112:47:09` in the same column. Every row is checked to fit `999:59:59`.
- **Seconds:** shown on running timers. In compact density they're drawn in the `ink-2` colour at 75% size, so twelve ticking timers don't overwhelm the screen. A Settings option, "Show seconds", defaults to on.
- **Summary line under the list:** "3 running · 1 paused · Today 4:20:02", with quiet text actions "Pause all" and "Stop all…", the latter confirmed with undo. "Today" means the sum, over finished and running entries, of the time that falls within today's local calendar date.
- **Forgotten-timer prompt:** a timer that crosses 03:00 local time, or runs longer than 10 hours (configurable), shows an inline line instead of its note: "Running since yesterday 17:52 — [Stop at a time…] [Keep running]". It never stops anything automatically.

| Count | Phone 390 (also a narrow installed PWA window) | Laptop 1280 | Wide 1920 |
|---|---|---|---|
| **0, with clients** | Start field focused-looking, "Nothing running" in muted text, and below it up to 5 recent pairs as full-width 48 px "▶ Client · Project" rows | Same, with the content capped at 960 px wide | Same, capped |
| **0, first run (no clients)** | One sentence plus two fields, "Client" and "Project (optional)", and a **Start** button. Both are created inline. No rate is asked for (R7: rates come up only at invoicing or in Clients). | Same | Same |
| **1** | Large display: client · project (17 px, 2 lines max), **digits 64 px**, note, and 48 px "Pause" and "Stop" buttons with labels. About 300 px tall. | Large display: **digits 96 px**, centred in a column 640 px wide (this is B's delight, made honest because there is nothing to rank) | Same as laptop |
| **3** | Rows about 104 px: line 1 has the client · project (ellipsis, 2 lines max) and the **digits at 36 px**, right-aligned. Line 2 has the note (1 line) and **44 px** Pause/Resume and Stop buttons, with 12 px between them. All 3 fit above the fold. | Rows 96 px. Columns: name block `minmax(0,2fr)`, note `minmax(0,3fr)`, digits `9ch` at **48 px**, controls 2×44 px with a 12 px gap. Content capped at 1040 px. | Same, capped at 1200 px and centred |
| **6** | Same row pattern with **digits at 32 px** and rows about 96 px; 6 fit if the start field is compact and sticky | Rows 80 px, **digits 40 px**; all 6 fit | Same, all fit |
| **12** | **Compact rows, 64 px:** a state glyph (filled ● or hollow ○, plus the word "Paused" when paused), client · project on 1 line with ellipsis, **digits at 28 px**, and one 44 px Pause/Resume toggle. Tapping the row expands it in place to show the note, Stop, and "Edit start time". The start field stays sticky at the top. About 8 rows fit; the rest scroll and the summary line stays fixed above the tab bar. | Compact rows, 64 px, **digits 32 px**. Stop stays visible because a mouse doesn't need the row to expand. The start field moves into the header line, which gets 10 of 12 rows above the fold, and the summary line stays fixed. | Rows 64 px, capped at 1200 px; all 12 fit in 1080 px with no scrolling. **No second column:** one vertical line of digits is what makes the list readable at a glance. |

Navigation:
- **Phone:** a bottom bar with Timers (with a running-count badge), History, Invoices and More (Clients, Settings, Backup).
- **Desktop:** a top bar, as in B, which gives the full width to the rows and works in a narrow installed window.
- Every destination is reachable at every width.

## 4. Accessibility checklist the final design must meet

**Structure and semantics**
- [ ] Active timers are a `<ul aria-label="Active timers">`. Each `<li>` has a heading (`h3`) of "Client · Project" so screen-reader users can jump between timers by heading.
- [ ] A skip link "Skip to timers". Landmarks: `nav`, `main`, and the start form as `role="search"` or a labelled form.
- [ ] Ticking digits use `role="timer"` (implicitly `aria-live="off"`) and are **never** announced every second. Each row also has visually hidden text such as "running, 1 hour 42 minutes", updated at most once a minute.
- [ ] One polite live region announces state changes: "Otter Labs · API maintenance paused at 36 minutes", "…stopped and saved, Undo available".
- [ ] Every control's accessible name includes its timer: "Pause Halden & Co, Website redesign". The visible label "Pause" is the *start* of that name, which satisfies WCAG 2.5.3 Label in Name, so voice-control commands work.
- [ ] Notes are real `<button>`s that open an inline `<input>`. "Add a note" uses a different style from an existing note.

**Keyboard**
- [ ] The start field is a correct **ARIA combobox**: `aria-expanded`, `aria-controls`, `aria-activedescendant`, and a listbox containing only options, with group labels done through `role="group"` and `aria-label`. Arrow keys move, Enter starts, Escape closes and returns focus, and Tab doesn't get trapped.
- [ ] The whole day can be done with the keyboard alone: start, pause, resume, stop, undo, edit the note, edit the start time, the forgotten-timer prompt, the invoice flow and the PDF export.
- [ ] **The single-key shortcut "N" (as proposed in B and C)** works only when focus isn't in a text field, and Settings has an option to turn it off or change it (WCAG 2.1.4 Character Key Shortcuts).
- [ ] After a Stop, focus moves to the same control in the next row, or to the start field if no timers are left. It never falls to `<body>`. Expanding or collapsing a row keeps focus on the row's toggle.
- [ ] Focus order inside each row: note, Pause/Resume, Stop. That's at most 3 stops per timer, and 1 per compact row on touch.
- [ ] Popovers (the running indicator) and sheets trap focus only while modal, close on Escape and return focus to the opener.

**Visual**
- [ ] Text contrast is ≥ 4.5:1, or ≥ 3:1 for digits of 24 px and above, in **both** themes. The current `ink-3` values pass; they must not get any lighter.
- [ ] Non-text contrast is ≥ 3:1 for control boundaries, state glyphs, focus indicators and any time segment shown anywhere (WCAG 1.4.11). Raise the `--line`/`--rule` colours for interactive borders, which currently measure 1.30–1.47:1.
- [ ] The focus ring is ≥ 3:1 against **every** surface it can appear on. Use a two-tone ring (a light inner ring and a dark outer ring) to fix C's 1.00:1 case on dark bars.
- [ ] **State is never shown by colour alone.** "Running" or "Paused" appears as a word or an unambiguous shape (filled ● versus hollow ○) on every timer, including any large single-timer display and the nav popover, *in addition to* greyed digits.
- [ ] Client colour is decorative only and never the only way to tell clients apart.
- [ ] Windows High Contrast (`forced-colors: active`): state glyphs, button borders and the selected tab stay visible. Test it; don't rely on `background` to carry meaning.
- [ ] Reflow: no horizontal scrolling at 320 CSS px with the longest names (B currently fails at 390). Text spacing overrides (WCAG 1.4.12) don't clip names or digits. Digit sizes use `clamp()` with `rem` so 200% text zoom works without overflow.

**Pointer and motion**
- [ ] Touch targets are ≥ 44×44 px on `pointer: coarse`, and never below 24×24 px with spacing on fine pointers (WCAG 2.5.8). Pause and Stop are separated by ≥ 12 px and look different (an outlined button versus a filled one with a label), not two identical circles.
- [ ] Stop and delete are undoable (an 8 s toast). Issuing an invoice, which locks its entries, needs one confirmation that names the client, the period and the total.
- [ ] `prefers-reduced-motion: reduce`: no row resizing animation, no sheet or popover slide, no animated reflow when the number of timers changes. Digits still update, and the colon never blinks.
- [ ] A "Show seconds" setting, for users who find continuous ticking distracting.

## 5. Where I expect disagreement, and why I hold my position

- **"B is the calmest and most beautiful, so build B."** I agree with B's *look* and adopt it. B's *structure* fails the brief, though. It ranks timers R1 says are equal, it shows 1 timer above the fold on a phone and 4 on a laptop with 12 timers, it scrolls sideways at 390 px, and it has no route to Settings on phones. Calm built on a hero falls apart the moment the freelancer has a busy day. Count-based sizing keeps B's one-timer moment without the ranking.
- **"C's dock is the only concept that keeps timers visible everywhere, and R1 cares about that."** R1 says timers are *unaffected* by navigation; that's about accuracy, not about showing them on every screen. The dock has no controls, costs 292 px on every secondary screen, scrolls at 12 timers, and is a third presentation to maintain. A nav indicator plus a popover gives the same reassurance *and* control at a fraction of the cost, and the invoice builder's running-timer warning covers the one case where it really matters.
- **"A's day strip is its signature; removing it makes A generic."** A signature that misstates time, can't be seen in the paused state, disappears on phones and is the most expensive part to build doesn't pay for itself. The tool's distinction should be the reliability of its numbers. The segment data stays, as text in the entry details, where it can be checked.
- **"Cards are what R9 means by 'timer cards'."** The design system needs a *timer component*. A row is a card with its borders removed. Cards cost 258–370 px each and turn the screen into a two-dimensional grid of digits, which is harder to scan than one column.
- **"Seconds are noise; show minutes only."** I keep seconds on by default because a ticking second is the only reassurance a count-up timer can give that it's actually running, which matters for a trust-critical tool. I reduce their weight at high density and offer the setting.
- **"Pause all / Stop all go against independent timers."** They're quiet, optional and undoable, and they don't couple the timers: each timer still has its own segments. Without them, a 12-timer day ends with 12 precise clicks, which isn't effortless.
- **Ranking B above C:** some will put C second because it looks more "app-like". I put B second because its rows can be reused directly in the hybrid, while C's cards and dock can't.
