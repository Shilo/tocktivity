Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), acting as Research and UX Agent and independent design critic, 13 December 2026.

# Critique: clarity, hierarchy and craft in concepts A (Lanes), B (Quiet) and C (Dock)

**Sources.** I read `docs/requirements.md`, `docs/research/03-ux-and-invoice-design.md` (`01-market-landscape.md` does not exist yet), the three HTML files, and all 16 screenshots in `docs/design/concepts/shots/`. Pixel positions come from the 1440 px screenshots. CSS references are to the concept files.

**Disclosure.** I also wrote research doc 03. I have tried not to grade the concepts against my own recommendations. Where I now disagree with doc 03, I say so in section 5.

**Summary.** B is the closest to the product, A has the best parts, and C is a SaaS admin template. **Build a hybrid:** B's shell and tone, A's row anatomy, recents chips and invoice builder, and nothing from C except one idea. None of the three is ready to build. All three show exactly four timers. None shows 0, 1, 8 or 15 timers, the first-run state, or a working phone layout for B. These states are where the decision actually lies.

---

## 0. Defects shared by all three

These are not matters of taste. Fix them in any direction.

1. **The active-nav state is wrong on every secondary screen.** "Timers" stays highlighted on History and Invoices in all three concepts: `class="on"` is hard-coded on the Timers link (`a-history.png`, `a-invoice.png`, `b-history.png`, `b-invoice.png`, `c-history.png`, `c-invoices.png`). In a review that is about orientation, this is the first thing a user would trip on.
2. **The synthetic data contradicts itself, which is bad for a product whose promise is "dependable records".**
   - The Timers screen says *Today 3:30:02*, but History's *Today* group lists one 0:50 entry next to a 3:30 total.
   - The header date is *Thursday 12 November*, but the invoice is dated 30 Nov.
   - In A, the Backend API group row says 9.25 h / $1,017.50 while the preview says 7.75 h / $852.50. The group subtotal includes the unchecked "Spike" entry.
   - Reviewers will judge the history design by whether the numbers add up. Make them add up.
3. **Only the 4-timer state was designed.** R1 says "never assume one card is enough". Principle 2 in doc 03 sets a testable limit: 8 timers visible at 1280×800. No concept shows 1 timer, 8 timers or 15 timers, the empty first-run screen, a long client name, or a description that wraps. Required before build: mocks for **0, 1, 2, 8 and 15 timers**, at 1280×800 and 360 px, in light and dark.
4. **Durations use two formats with no rule.** History uses `3:31` and the invoice uses `3.52 h` for the same entry. That is defensible (h:mm for time, decimal for billing), but it has to be a stated rule shown on the invoice screen ("3:31 → 3.52 h"). Otherwise it looks like an error.

---

## 1. Concept-by-concept review

### A — Lanes (Archivo, dark teal rail, full-width rows)

**Clarity.** This is the most legible timer list of the three. Each row reads left to right: who, what, (strip), how long, act. The digits share one right-aligned column (x≈1278 in `a-timers.png`) because `.lane` uses a single fixed grid. A is the only concept where that holds.

**Simplicity.** It is undone by everything around the list:
- a 208 px dark sidebar;
- a "Running now / 3 timers" widget in that sidebar;
- a footer that repeats the count ("3 running · 1 paused") and adds "Tracked today 3:30:02";
- the date in the page header;
- the word "Running" under every running clock;
- the run/pause strip on every row.

Count the visible items on the Timers screen and roughly a third of them are about the timers rather than the timers themselves.

**Visual hierarchy.**
- **The loudest object on the screen is the paused timer's filled Resume button** (`.lane.paused .ib.go`, dark teal disc). The eye goes to the one timer that is *not* working. A call to resume is reasonable, but it should not outrank three running clocks.
- **The 2 px ink rule above the list** (`.lanes{border-top:2px solid var(--ink)}`) is the heaviest line in the layout. It is a table convention applied to something that is not a table.
- **The 12×38 px colour pill** (`.float`) is chunky. It reads as a status lozenge rather than an identity mark.

**Starting a timer.**
- **Two controls do one job.** The search-styled field and the dark "Start timer" button both open the same popover.
- **The magnifier icon says "search", not "start".**
- **"Start again" chips are the best one-click restart of the three.**
- **The popover's create row is a hint, not an action.** *"Type a new name to add a project or client"* leaves open what typing "Brand refresh" will do. Will it create a client called "Brand refresh", or ask which client?

**Navigation.** The sidebar is the SaaS shell that doc 03 and R9 warn against. On phone it becomes a dark bottom bar (`a-timers-phone.png`), which is fine. The "Clients" link points to `#timers`, a dead link.

**Cognitive complexity.** The strip is a chart: a common unlabelled axis from about 9:00 to "now", with segment labels "9:12", "10:48", "paused 10:38". The user has to work out that the rows share an axis. It also raises questions the main screen should not raise:
- What happens to a timer started yesterday?
- What happens after 30 pause segments?

**Consistency.** Three button shapes sit on one screen: a square primary, round icon buttons, and pill chips. The chips use a yellow dot (`--c-yellow` L 0.80) on `--tile-2`, which falls well under 3:1, so the Fennel Press identity effectively vanishes. **Red is used as a client colour (Halden & Co)**, which collides with the overdue alarm that colour is reserved for.

**Craft.**
- The Archivo condensed digits (`font-stretch:86%`, 40 px) are handsome.
- The type scale is disciplined: 22 / 15 / 13.5 / 12.5 / 11.5.
- The invoice builder (`a-invoice.png`) has the right *structure*: selection on the left and a live paper preview on the right. Its execution has problems:
  - the number INV-0042 is assigned at draft;
  - the button "Issue and download PDF" fuses an irreversible action with a download;
  - the freelancer's business name is demoted to grey sub-text under "Invoice";
  - the paper has no payment details or address block;
  - the total rule is broken into two segments by the grid gap (`.tot .g` border on two separate cells, visible at y≈484).

**Phone.** This is the best phone layout of the three. Four timers nearly fit. However, the wrapped "Start again" chips take three lines, about 20% of the viewport, and the date in the header wastes the top line.

### B — Quiet (Geist, slim top bar, hero plus rows, light and dark)

**Clarity.** This is the calmest screen of the three by a wide margin (`b-timers.png`). It uses:
- one column of 660 px;
- near-monochrome;
- one accent;
- no borders except hairline row dividers;
- no badges.

History (`b-history.png`) is the best timesheet of the three. A time range sits in a muted left column, then the description, then *Client · Project* under it, with the duration right-aligned and day totals on the day rule. That is a real day sheet, not a data table.

**Simplicity.** The shell is right: tabs for the three daily destinations, and Clients and Settings demoted to plain links on the right. The hero is the problem (next point).

**Visual hierarchy.** The hero gives one of four equal timers a 104 px number and the others 30 px. R1 says the timers are independent; the screen says one matters 3.5× more. The mock never says which timer becomes the hero:
- the most recent one?
- the longest-running one?
- the last one touched?

Whatever the rule, stopping the hero promotes another timer, and the whole layout jumps. The hero also pushes the 8-timer case below the fold. At 1280×800 only about 4 rows fit under it, which fails principle 2 in doc 03.

**Starting a timer.**
- **The placeholder sets up the wrong expectation.** *"What are you working on?"* invites a description ("Fixing login bug"). The field actually matches clients and projects (`b-start.png`, "hal end" → Halden & Co · Backend API).
- **The create option builds a project name from the search query.** *New project "hal end" for…* means a fuzzy query becomes a project name.
- **There are no recents chips at all**, so the fastest repeat start needs about 7 keystrokes or 2 clicks. It fails R4 ("shortcuts for recently used pairs") and principle 3 (one click).

**Visibility of simultaneous timers.**
- **Rows are independent grids.** Each `.t` row has `grid-template-columns:1fr auto auto`, so the digits column moves with the width of the button labels. In `b-timers.png`, 0:58:20 sits about 12 px left of 0:36:51 and 0:12:44 because "Resume" is wider than "Pause". **Pausing a timer shifts its digits.** That breaks principle 8 in doc 03 and makes the column hard to scan.
- **The invoice picker has the same bug** (`.pick`): "10.73 h" does not align with "3.52 h".

**Navigation.** The segmented-control tabs look like a view toggle (List / Board) rather than site navigation, but this is minor. **On phone, Clients and Settings disappear entirely** (`.more{display:none}`), with no replacement.

**Phone** (`b-timers-phone.png`). The layout is broken:
- The row grid never reflows, so "Otter Labs · / API / maintenance / Deploy pipeline / fix" wraps one word per line.
- The digits are squeezed into the middle of the row.
- The footer is cut off.
- The hero takes about 45% of the viewport.

**Controls.**
- **The hero's filled black button is Stop**, which ends the entry. Pause is the outlined secondary.
- **Row controls are bare 14 px ink-2 text** ("Pause", "Stop") about 32 px tall. That is below the 40 px row-toggle minimum in doc 03, and the two words sit 24 px apart, a likely mis-tap.

**Colour.**
- **Green is the only hue, and it means "running"**, which reads as an online-presence light.
- **There is no client identity at all**, so the two Halden & Co timers can only be told apart by reading.
- Dark mode (`b-timers-dark.png`) is genuinely designed: warm near-black, a lifted input, Stop inverted to light. It is the only dark mode on offer and it is good.

**Invoice** (`b-invoice.png).
- **The checked boxes have no tick.** They are filled black rounded squares (`.box.on`) and read as bullets, not checkboxes.
- **The black summary slab** ("5 entries · 26.25 h · **$2,610.00**", *Review invoice*) is the heaviest object in the app. It is a shopping-cart checkout bar, the "product-sales feel" R8 forbids.
- **The four-step wizard label** (Client and period / Choose work / Review / Download) adds ceremony to what doc 03 recommends as one sheet.

**Font.** Geist is on the lead's banned list. The concept has to be re-set regardless.

### C — Dock (Hanken Grotesk, navy bar, card grid, side dock)

**Clarity.** Each card on its own is clear: client, project, note, 52 px digits, a state badge and two buttons. The screen as a whole is not:
- The page headline is a metric: **"3 running, 1 paused"**.
- Every card shouts **"Running" in a canary badge**.
- The same canary is used for the primary "+ New timer" button and later for the "Sent" invoice status. **Yellow means three unrelated things.**

**Simplicity.** The screen repeats itself:
- There are two "New timer" entries: a yellow button in the bar and a dashed ghost card. The ghost card also occupies a whole 290×228 grid cell, so an empty slot is the second-largest object on the screen.
- Each card carries two full-width outlined buttons. With 8 timers that is 16 equal-weight buttons on screen.

**Visual hierarchy.** Because cards, borders, shadows, badges and buttons all have similar weight, the digits are not dominant even at 52 px.

**Visibility of simultaneous timers.**
- In a grid, reading order is Z-shaped and the digits do not share a column.
- Inserting a timer reflows every card after it.
- On phone each card is about 250 CSS px tall, so only about 2.5 timers are visible per screen (`c-timers-phone.png`).

**Starting a timer** (`c-start.png`).
- **The sheet is a full directory of every client and project**, with no recents. It works with 7 projects and becomes a scrolling list with 40.
- **The sheet has no scrim and simply covers the fourth card.**
- **▶ next to a project that is "running" is ambiguous.** It could start a duplicate or jump to the existing timer.
- **Creating anything is a separate, undesigned step**: "+ New client or project".

**Navigation.**
- The navy top bar with five peer links (including Settings) is the generic SaaS header.
- **The dock in History and Invoices** (`c-history.png`) lists the four timers *without any controls*, so you cannot pause from it. It is 292 px of permanent chrome that only mirrors status. A count in the bar and the tab title would carry the same information.

**Dashboard creep.** The Invoices screen (`c-invoices.png`) opens with **three KPI tiles**: Ready to invoice / Awaiting payment / Overdue. Below them, statuses are **coloured pill badges**: grey Draft, yellow Sent, green Paid, red Overdue. This is the screen R9 describes, word for word.

**Craft.**
- Hanken Grotesk at 52 px with -0.035em tracking crowds the colons ("1:42:07" reads as one blob).
- The blue-tinted grey desk under white cards is the default Tailwind-template look.
- History drops the *Tue 10 Nov* group that A and B show, so the data is inconsistent.
- The INV tag sits in a column with no header.

### Start-flow cost comparison

Counts are for the flows as mocked. Where a flow is not designed, the entry says so, and I counted the minimum it implies.

| Scenario | A Lanes | B Quiet | C Dock |
|---|---|---|---|
| **Repeat pairing (recent)** | **1 click** (chip) | 2 clicks (field, suggestion) if recents show on focus (not mocked); `N` + ~5 letters + Enter ≈ **7 keys** | 2 clicks (New timer, ▶), plus scrolling as the directory grows; keyboard path not shown |
| **New project, existing client** | Click field, type name, then an **undesigned** "which client?" step: ≥3 clicks + typing | `N`, type, pick *New project "…" for…*, pick client: ≈3 actions + typing, and the query text becomes the name | New timer → "+ New client or project" → **undesigned form** → back to the sheet → ▶: ≥4 clicks + a form |
| **First-ever use** | Not designed. An empty popover with one hint line | Not designed. The hero area would be empty | Not designed. Dashed card → empty sheet → create client → create project → ▶: ≈5+ clicks across two forms |
| **Timers visible, 1280×800** | ~8 rows | ~4 rows under the hero | 8 in two card rows on wide screens, but they don't scan |
| **Timers visible, phone** | ~3.5 | ~2.5 below a half-screen hero (and broken) | ~2.5 |

Only A meets the one-click rule today, and none of the three has designed first use. Doc 03's flow (section D) should be mocked as specified: the field is the empty state, "Who is this for?" → Enter → "Project" → Enter. Then it should be counted again.

---

## 1b. Ranking and what to build

1. **B, Quiet: the direction.** Its tone, shell, history page and dark mode are the product. Its timer list, start flow, phone layout and invoice screen are not.
2. **A, Lanes: the parts bin.** Take the row grid, the recents chips and the invoice builder layout. Leave behind the sidebar, the strip and the status furniture.
3. **C, Dock: reject.** Cards, badges, a canary CTA, KPI tiles and a status-mirror dock make it a SaaS template with timers in it. One idea survives: *timers should be reachable from every page*. But use a top-bar indicator, not a dock (see below).

### The hybrid, precisely

| Element | Take from | Changes required |
|---|---|---|
| App shell: slim top bar, wordmark left, **Timers · History · Invoices** as plain text links (not a segmented control), **Clients · Settings** demoted on the right | B | Fix the active state. On phone, use a bottom bar with Timers / History / Invoices / **More** (More = Clients, Settings, Backup). Never hide destinations. |
| Single centred column, max 720 px; History and Invoices may widen to 960 px | B | — |
| **Timer row anatomy**: one shared grid for the whole list (client dot · *Client · Project* over the description · digits · toggle · overflow) so the digits form one column | A's grid, B's restraint | Use CSS `subgrid` or fixed column widths. **Controls are fixed-width 40 px icon buttons** (pause/resume glyph), with Stop as a second icon. More (edit, discard, start another) goes behind `⋯`. No "Running" word; only "Paused" appears, in secondary text. No strip. |
| **Adaptive density** | doc 03, replacing B's permanent hero | A **hero only when exactly one timer exists**. With two or more, all rows are equal: about 72 px rows with 32 px digits for 2–6 timers, and 56 px rows with 24 px digits for 7 or more. The transition from 1 to 2 is a one-time, calm re-layout, not a "promotion" rule. |
| Start field above the list | B's command field | Placeholder **"Start a timer: client or project"**, not "What are you working on?". On focus with an empty query it shows recents, then all clients grouped (C's directory, as the browse state of the combobox). Create parses `Client / Project`. The description goes on the running row afterwards. |
| **Recents chips** under the field, up to 5 | A | No "Start again" label. Use plain text chips with a client dot, ink-2 text on a transparent background, and an underline on hover rather than filled pills. A chip whose pairing is paused **resumes** it. On phone, show one row with horizontal scroll, never wrapped. |
| History | B | Add the quiet invoice-status glyph column from doc 03 (○ uninvoiced / ● invoiced) instead of the inline "Invoiced INV-0041" text. Separate "Add time" from the filters as a text-button on the heading line. Add a project filter. |
| Invoice builder | A's two-pane layout (selection left, live paper right) | Restyle it in B's tone. Group rows show **selected** subtotals. Remove B's checkout slab. Use real checkboxes with a tick. Assign the number at **Issue**. Make "Issue invoice" (with a confirmation) and "Download PDF" separate buttons. The paper shows the business name prominently, plus addresses and payment details under the total (doc 03 G). |
| Invoices list | neither C nor A | A plain table with status as **text**. Only "Overdue · 9 days" is coloured. No tiles. |
| Timers visible elsewhere | the intent behind C's dock | A small **"● 3"** in the top bar on History and Invoices opens a popover with the compact rows and their toggles. Add a tab title like `● 3 running · Tocktivity`. No permanent dock. |
| Dark mode | B | Keep the approach; retune it to the palette below. |

**Must change before build:**
- mock the 0 / 1 / 2 / 8 / 15 states and first run;
- fix the phone row layout;
- re-set the type;
- make the synthetic data coherent;
- re-count the start flow on the hybrid.

---

## 2. The five most serious problems in B, the concept I rank first

1. **A permanent hero for one of N equal timers.** It creates a false hierarchy (R1), an undefined promotion rule, a layout jump whenever the hero stops, and fails the 8-timers-at-1280×800 rule. **Fix:** a hero only at N = 1, and equal rows otherwise.
2. **The start flow has no one-click restart, and the field asks the wrong question.** There are no recents. "What are you working on?" invites descriptions into a client/project matcher, and *New project "hal end"* turns search text into a project name. **Fix:** recents chips; the placeholder "Start a timer: client or project"; a `Client / Project` create parser; the description goes on the running row.
3. **The digit column is not a column.** Per-row `auto` grids make the digits drift with button-label width, so pausing shifts a timer about 12 px. The invoice picker has the same fault. **Fix:** one shared grid (subgrid or fixed tracks), icon toggles of fixed width, and tabular digits in a fixed-width box.
4. **The phone layout is broken and loses navigation.**
   - Rows do not reflow: one word per line, digits mid-row.
   - The hero takes half the screen.
   - Clients and Settings vanish.

   **Fix:** a two-line row on phone (identity line; digits and toggle line), a bottom bar with "More", and a 56–64 px hero digit only at N = 1.
5. **The control hierarchy is inverted.**
   - The single filled button is **Stop**.
   - Row actions are 14 px grey words in about 32 px targets, 24 px apart.
   - Running is shown by a green dot alone. There are no client dots, so two Halden & Co timers are distinguishable only by reading.

   **Fix:** use the toggle (pause/resume) as the primary 40 px icon button, put Stop beside it as an outlined icon, and other actions under `⋯`. Give each row a client dot. Show running by full-ink digits and paused by muted digits plus the word "Paused". Green is no longer a state colour.

Close behind: the Geist font (banned), the checkout-bar invoice and tickless checkboxes, the 4-step wizard labels, the stuck "Timers" nav state, and the footer metrics (next section).

---

## 3. Everything that reads as dashboard, metric, chrome or template, and should go

**A, Lanes**
- The 208 px dark-teal sidebar and its "Running now / 3 timers" widget.
- The footer "3 running · 1 paused" and "Tracked today 3:30:02".
- The header date "Thursday 12 November" and the H1 "Timers" on the home screen (the nav already says where you are).
- **The run/pause segment strip with its time labels**: a chart on the main screen. If wanted at all, it belongs in the entry-detail panel in History.
- The word "Running" under every running clock.
- The duplicate "Start timer" button next to the start field.
- The magnifier icon in the start field.
- The "Start again" label.
- The 2 px black rule above the list, and the tinted day and group rows in tables.
- The box-shadowed "paper" card.
- Red as a client colour.

**B, Quiet**
- The footer "3 running · 1 paused / Today 3:30:02". The count belongs in the tab title and today's total in History's *Today* header. A second ticking number on the timer screen is noise.
- The segmented-control pill around the nav.
- The black checkout slab and the "Client and period / Choose work / Review / Download" step strip.
- The filled filter pills, with "Add time" styled exactly like a filter.
- The permanent hero.
- Green as a status colour.
- The `N` keycap inside the field is borderline. Keep it only while the field is empty and the user has never used the shortcut; hide it after first use.

**C, Dock**
- The navy top bar and the canary "+ New timer" button.
- The metric headline "3 running, 1 paused" and "Today 3:30:02".
- The "Running" and "Paused" badges.
- Card borders and shadows, and the blue-grey desk behind white cards.
- The dashed "New timer / or press N" ghost card.
- Full-width paired buttons on every card.
- The permanent dock with its "Timers" label.
- **The KPI tiles "Ready to invoice / Awaiting payment / Overdue"**.
- Coloured status pills (Draft/Sent/Paid/Overdue) and the grey "INV-0041" tag pill.
- Settings as a top-level peer of Timers.

---

## 4. Typography, colour and the signature detail

### Type: a two-voice superfamily

- **Text face: Atkinson Hyperlegible Next.** This is the Braille Institute's 2025 variable family, open-licensed (OFL).
  - Its letterforms are deliberately unambiguous: I/l/1, O/0 and rn/m. That suits a product whose promise is that records are *dependable*.
  - It is warm and slightly humanist without being quirky, and it is rarely seen in SaaS, so it does not read as a template.
  - Weights: 400 for text and 600 for names and headings. Nothing else.
- **Digit face: Atkinson Hyperlegible Mono**, used for **every duration and time of day** in the app: timer digits, History durations and ranges, and day totals.
  - Durations are then a different *voice* from the words, which is the Klocked principle doc 03 identified.
  - Monospace digits cannot shift width when a timer pauses or a 1 becomes an 8.
- **Money** (rates and amounts in the app and on the PDF) stays in the text face with `tnum` and lining figures, right-aligned.
- **Before committing, verify** that the self-hosted Next files carry `tnum`/`lnum`, and that the Mono's zero is distinct at 24 px. If Next lacks `tnum`, set the money columns in the Mono at 0.92 em. (I have not checked the feature tables in this pass.)
- **Fallback pairing** if Atkinson tests poorly at large digit sizes: *Red Hat Text* + *Red Hat Mono*, the same principle in a more neutral voice.

**Scale.** Use 4 text sizes plus the digit sizes:
- text: 13 / 15 / 17 / 22;
- digits: 24 / 32 / 72 (the 72 is the single-timer hero, 56 on phone);
- line-height 1.45 for text and 1.0 for digits;
- tracking 0 on the mono (no negative tracking: B and C crush the colons doing that).

### Digit treatment

- Show hours:minutes at full size. **Seconds are 55% of the size, set on the same baseline, in ink-2** (for example **1:42**`07`).
- With "Show seconds" off, the seconds element disappears and nothing else moves.
- Running digits are in full ink. Paused digits are in ink-3 (≥ 4.5:1), with the word "Paused" beside the toggle.
- No weight change, no animation and no colour on digits.

### Palette roles (OKLCH, tuned and tested before build)

| Role | Light | Dark | Use |
|---|---|---|---|
| `bg` | 0.985 0.004 85 (warm paper) | 0.185 0.006 75 (warm charcoal, not black) | page |
| `surface` | 1.0 0 0 | 0.215 0.006 75 | the start field, popovers, the invoice paper (always light) |
| `line` | 0.90 0.006 85 | 0.30 0.006 75 | row hairlines only |
| `ink` | 0.22 0.012 70 | 0.93 0.006 85 (not pure white: avoids halation on large digits) | text, running digits, the primary button fill |
| `ink-2` | 0.44 0.01 70 | 0.74 0.008 80 | secondary text, seconds |
| `ink-3` | 0.52 0.01 70 (check ≥ 4.5:1) | 0.64 0.008 80 | paused digits, placeholders |
| `focus` | one ink-blue, 0.50 0.12 250 | 0.74 0.10 250 | focus ring and text selection only |
| `alarm` | 0.53 0.17 32 | 0.72 0.14 32 | "Overdue", destructive confirmations, errors: text only |
| `client-1…8` | L 0.62, C 0.11, eight hues spaced around the wheel **excluding 15–45°** (reserved for alarm) | L 0.72, C 0.09, same hues | 8 px dot only: timer rows, chips, History, client lists |

Rules:
- **The UI is neutral.** Hue is either client identity or alarm, never decoration and never state.
- The primary button is ink on paper, so there is no brand-colour CTA.
- Dark mode lifts surfaces by about +0.03 L instead of using shadows.
- The system preference is followed, with a System / Light / Dark override.
- The PDF and the invoice preview are always light.

### Signature detail: the quiet seconds

The one memorable detail is the **small, muted seconds beside full-size hours:minutes**. It does three things:
- It looks like the sub-seconds dial on a watch, which makes it ownable.
- It makes the app calmer with many timers, because the only thing that moves every second is also the quietest thing on screen.
- It costs no extra element: it is a typographic decision, not decoration.

Echo it in exactly one other place, the tab title: `1:42 · Halden & Co`, or `● 3 running`. Nothing else is needed: no breathing dots, no illustrations, no themes.

---

## 5. Where I expect disagreement, and why I hold my position

- **"A's run/pause strip is the signature: keep it."** It is attractive, and I expect a reviewer to defend it as the thing that makes A feel unlike Toggl. I hold that it is a timeline chart on the main screen, which R9 and principle 1 prohibit. Its axis is unlabelled and its scale is undefined across midnight or 20 pause segments. It also answers a history question in the place where the user is timing. It can live in the entry detail.
- **"C's dock keeps timers visible everywhere, which R1 wants."** R1 asks for visibility on the *main screen* and accuracy across navigation, not a permanent panel. A dock without controls is chrome. A top-bar count with a control popover, plus the tab title, delivers the reassurance at about 2% of the pixels.
- **"Cards scan better and give more room per timer."** Card grids misalign digits, reflow on insert and multiply borders and buttons. The only real multi-running-timer precedents (Klocked, iOS Clock) use rows. I hold rows.
- **"B's hero is the Pomofocus feel the owner asked for; keep it at any N."** The Pomofocus feel comes from one number on a quiet field. It works when there is one number. With four, the hero becomes an arbitrary ranking. Keeping the hero for N = 1 preserves the feel exactly when it is true.
- **"A daily total on the Timers screen is just a duration, so principle 1 allows it."** Doc 03 (my own doc) permits it. I now disagree with that letter of principle 1. It is a second ticking number, it mixes finished and running work, and it starts the slide toward a stats strip. Move it to History.
- **"Clients should be a peer tab"** (doc 03 recommended four peers and a 4-item phone bar). I now side with B. Clients is a setup destination visited weekly, not daily. Three peers plus "More" keeps the bar about the daily loop.
- **"Mono digits look technical; use a proportional sans with `tnum`."** Doc 03 allowed either. I choose the mono, *from the same superfamily as the text*, so it reads as one voice with two registers rather than a code editor. It also removes the width-shift risk entirely.
- **"Atkinson is an accessibility font and looks plain."** Plain is the brief: calm, professional, needing almost no learning. Its distinct letterforms are a quiet differentiator against the grotesques every competitor uses. If the digit test at 72 px disappoints, the Red Hat pairing is the fallback, not a return to the banned list.
