Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), acting as Research and UX Agent, 13 December 2026.

# 03 — Interface, interaction and invoice design research

**How much to trust each claim.** **Observed** means I inspected the live page in a browser on 13 Dec 2026, including computed CSS. **Read** means I took it from the vendor's docs or listing, with the URL given. **Inferred** means it is my reasoning. **Not verified** means I could not confirm it. I did not install any desktop apps. Klocked ships only as an unsigned Windows installer, so I studied the HTML mock of its window on its landing page and did not run the app.

---

## A. The stated inspirations

### Pomofocus (observed at https://pomofocus.io)

- **Layout.** One centred column about 490 px wide sits on a full-bleed coloured field. The header has the "Pomofocus" wordmark on the left and four translucent pills on the right: **Report**, **Setting**, **Sign In** and a kebab menu (13 px text, white at 20% opacity). Below that is a slightly lighter rounded card containing:
  - a segmented control with **Pomodoro / Short Break / Long Break** (16 px);
  - the digits **25:00**;
  - one white **START** button (22 px, red text, with a raised "key" lip under it).
- **Under the card.** A small counter (`#1`) and a line of status text ("Time to focus!"). Then a **Tasks** heading with a kebab menu, and a dashed-outline **Add Task** button. Everything below the fold is a long SEO article.
- **Digits.** 120 px, weight 700, ArialRounded with system fallbacks. `font-variant-numeric` is `normal`, so the site relies on the font's default figures and does not set `tabular-nums`. At 375 px width the digits shrink to 100 px and nothing else restructures; the header pills stay.
- **Colour.** The whole background changes with the mode: rgb(175,73,73) red for Pomodoro, rgb(41,116,121) teal for Short Break, rgb(47,106,149) blue for Long Break. All text and controls are white or white at reduced opacity. The page uses exactly one hue at a time.
- **Visible controls.** Ten on the first screen.
- **Attaching a task.** "Add Task" expands inline into a white card. It holds a large placeholder input, *"What are you working on?"*, an "Est Pomodoros" stepper, the links "+ Add Note" and "+ Add Project" (Project is locked behind premium), and Cancel / Save. To attach a task, you pick it in the list below the timer. There is no picker dialog.
- **Settings and Report.** Both open as modals. The page never navigates away.
- **Tab title.** The document title carries the timer, e.g. *"25:00 - Time to focus!"*.

**Why it feels simple.** It shows one number, one primary button, one colour, and one column. Everything else is a low-contrast pill. Secondary actions are modals, so the timer never leaves the screen. Task entry is inline and optional.

**What does not transfer to Tocktivity.**
- The background colour encodes the state of *the* timer. With N timers there is no single state to paint the world with.
- 120 px digits only work for one number.
- Countdowns and pomodoro estimates are explicit non-goals.
- The mode tabs assume a single timer.

**What does transfer.**
- Keep exactly one primary action per screen.
- Use inline expansion instead of dialogs.
- Put the running time in the tab title.
- Push secondary destinations into a quiet corner.

### Klocked (observed at https://klocked.app)

- **What it is.** "Parallel stopwatches for consultants who bill by the hour." It is a **Windows desktop app** (v1.0.0, macOS "coming soon", MIT licensed). Free covers up to 3 timers; Pro is a one-time $12 for unlimited timers, 10 themes, an end-of-day "registration" view and keyboard shortcuts. It is fully offline with no account.
- **Where it is not.** klocked.com is a parked domain for sale. I found no Chrome Web Store or Product Hunt listing, and web search returns nothing for the name, so it is very new or very small.
- **Window.** The mock is a single dark window titled *"Klocked — Task Timer"*: 12 px DM Mono at 22% white, on a #0A0A0D page.
- **How it shows multiple timers.** **A vertical list of rows, not cards.** Each row has:
  - a colour dot (#8866ff for the running timer);
  - the name "Acme Corp — Design" (13 px DM Sans, 92% white);
  - a status word under the name, `running` / `paused` / `idle`, set in uppercase 10 px with 0.5 px tracking at 22% white. The running row's word has a small dot animated with a CSS animation named `breathe`;
  - the elapsed time right-aligned: **20 px DM Mono, weight 300, `tabular-nums`**;
  - a pause/play icon button and a faint × for delete.

  Rows have an 11 px radius, 12×14 px padding, a 1 px border of white at 7% and a white-at-3% fill.
- **Running vs paused.** The running row alone gets an accent tint: fill rgba(136,102,255,.08) and border rgba(…,.25). **Running digits are 100% white; paused and idle digits are 45% white.** A footer reads *"TOTAL TRACKED 2:11:38"*.
- **Keyboard.** "Hit 1–9 to toggle timers. Space to pause all."
- **End of day.** The registration view lists each client with *decimal* hours ("Acme Corp 1.41 h") and a **Copy entry** button.

**Why it feels simple.**
- It is one small window with one row per timer and one number per row.
- State is shown by **opacity, not badges**.
- There is no navigation at all.
- Typography is two families: a mono for numbers and a sans for names.

**What does not transfer, or is a trap.**
- Klocked's timers are long-lived *slots*, including "idle" rows sitting at 0:00:00. Tocktivity's timers are *entries in progress* that end up in history, so idle rows would be clutter.
- "Space pauses all" is a footgun in a web page, where Space activates the focused button.
- Its contrast is decorative. Measured from the computed colours, the 22% labels are about **1.9:1** and the 45% paused digits about **4.1:1** on #0A0A0D. Both fail WCAG AA for text of that size.
- Ten themes are a distraction from shipping.

The row anatomy itself (dot · name · state word · right-aligned tabular digits · one toggle) is the best multi-timer pattern I found.

---

## B. Transferable patterns from admired tools

| Product | Pattern | Source |
|---|---|---|
| Toggl Track | A single description bar; `@` or `+` opens the project picker; `S` start/stop; `C` continues the last entry; `M` switches to manual "Log time"; `?` lists shortcuts; single-key shortcuts can be disabled and never fire inside fields | Read: https://docs.toggl.com/toggl-2-0-shortcuts |
| Toggl Favorites | Saved entries in a side bar; one click on Play starts one; **press the number** next to a favourite to start it; about 10 maximum | Read: https://support.toggl.com/favorites |
| Harvest | Day view: one list per day, start a timer or add past time; `N` starts tracking; no new entries on invoiced days | Read via search summary of https://support.getharvest.com/hc/en-us/articles/360048181892 (direct fetch was blocked, 403) |
| Timery | "Save your most-used timers and start them with one tap"; up to 30 keyboard shortcuts for saved timers; the running entry is mirrored to the menu bar, Lock Screen and Dynamic Island | Read: https://timeryapp.com |
| Tyme (Mac) | Lists "Multiple parallel timers"; running timers "always visible". How they are drawn is **not verified** | Read: https://www.tyme-app.com/en/ |
| Linear (2026 refresh) | Chrome recedes so content leads: "Don't compete for attention you haven't earned"; "Structure should be felt not seen"; dimmed sidebar, fewer and softer separators, fewer and smaller icons, a warmer and less saturated grey | Read: https://linear.app/now/behind-the-latest-design-refresh, https://linear.app/changelog/2026-03-12-ui-refresh |
| Things, Raycast, Notion Calendar | A global quick-entry box or command palette, with Enter to commit. This is general knowledge, **not re-verified** in this pass | — |
| Session | Asks for an intention before focus and a reflection after; one timer, no clutter | Read: https://www.stayinsession.com |

**Patterns worth copying**

1. **Density.** Rows of about 56–72 px with generous outer margins, not cards with internal padding. Linear stays information-dense by removing borders, not by adding space.
2. **Type.** Two sizes do most of the work. In Klocked, everything is 13 px except the digits. Make numbers a different *face* or *feature* (mono or tabular), not just a bigger size.
3. **Colour restraint.**
   - Pomofocus uses one hue at a time.
   - Linear uses neutral grey and puts colour only on status.
   - Klocked tints only the running row.
   - Tocktivity's rule: **neutral UI; colour is data (the client) or alarm (overdue), never decoration.**
4. **Keyboard.** One key to start (`S` or `N`), one to continue the last entry (`C`), numbers for favourites, `?` for help. All shortcuts can be switched off and are inert inside inputs. Toggl does this; it is also the WCAG 2.1.4 requirement.
5. **Empty states.**
   - Pomofocus's empty task list is a single dashed "Add Task" target.
   - iOS Clock shows its Recents *under* the running timers, so the empty state is "your recents".
   - Tocktivity's first-run empty state should be the start field with a one-line prompt, not an illustration.
6. **Motion.** Klocked's only animation is a slow "breathe" on the running dot. Treat that as the ceiling. Use no transition on digits and no count-up roll.

---

## C. Multiple running timers on one screen

**Real examples found**

- **Klocked.** A list of rows. The running row is tinted and paused digits sit at 45% opacity. Number keys toggle timers. (Observed, above.)
- **iOS 17 Clock, Timers tab.** A list of rows ordered **soonest-to-finish first**. Each row shows the time, its label beneath, and a pause/play button. Tapping a row opens a detail screen with a large ring and the end time. **Recents** sit below the running timers, and tapping one starts a new timer. The Lock Screen *stacks* multiple timers and you expand the stack to act on them. (Read: https://macmost.com/using-timers-on-your-iphone-with-ios-17.html. Lock Screen behaviour per https://www.macrumors.com/how-to/use-label-multiple-timers-ios/ via a search summary.)
- **MultiTimer (iOS).** "One visual board": an adaptive **grid of tiles**, which Pro users can resize so important timers are larger. Each tile has a name, colour and icon so you can "find the right one at a glance". Up to 12 tools on the free board, and boards per routine. (Read: https://apps.apple.com/app/id973421278.) How running vs paused looks is **not verified**.
- **Teamwork.com.** Timers dock in the header with a count. Clicking opens a Timers panel with the running timer first and the others below, and you can **undock** it into a floating panel. However, **only one timer runs at a time**; resuming one pauses the other. (Read: https://support.teamwork.com/projects/time/multiple-timers.)
- **Kimai.**
  - An "active records" dropdown in the toolbar is the place to stop running records.
  - The big Play button appears only when nothing is running.
  - Recent activities can be restarted from a modal.
  - Concurrency is an admin setting (`active_entries` soft and hard limits).
  - A Raycast extension lists parallel Kimai timers in the menu bar.

  (Read: https://www.kimai.org/documentation/timesheet.html, https://www.kimai.org/documentation/1.14/timesheet.html, https://www.raycast.com/Mateusz/kimai-parallel-timers.)
- **Single-timer products.** Plutio has a setting for parallel timers. MyHours, TMetric and Teamwork allow one running timer (Read: search summaries of https://help.plutio.com/help/starting-and-stopping-timers and https://tmetric.com/help/time-tracking/time-tracking-faq/can-i-have-two-active-timers-at-the-same-time). Toggl, Harvest and Clockify are commonly reported as single-running-timer products; **not verified** against current docs in this pass.
- **Not verified.** Traggo (tag-based; its site does not say whether timers can run in parallel) and Timerow/Tracklio (they *claim* parallel timers; the UI is not verified).

**Key finding: almost no mainstream freelancer tracker shows several running timers at once.** The ones that do are small, list-based tools (Klocked, iOS Clock, Kimai's dropdown) or kitchen and lab grids (MultiTimer). Tocktivity's core requirement has no strong mainstream precedent, which is an opportunity but leaves us without a proven pattern to borrow.

**Grid vs list vs hero-plus-others** (inferred analysis)

| Timers | Grid of cards | Rows in a list | Hero plus compact others |
|---|---|---|---|
| 1 | Lonely card; must be stretched to look intentional | Fine if the single row is promoted to "hero" size | Best |
| 3 | OK | Best: digits form one aligned column | Good, but why is one bigger? |
| 6 | Reading order becomes Z-shaped and digits misalign between columns | Good: scan one column | The hero choice feels arbitrary |
| 12 | Unscannable; each insertion reflows positions | Good at about 56 px per row, ~700 px tall | Others list dominates; the hero is noise |
| Phone (360–430 px) | Collapses to one column anyway | Native | Hero eats half the screen |

**Recommendation.** A **single-column list of timer rows** with right-aligned tabular digits, plus *adaptive density*:
- **1 timer.** The row renders in hero size: digits around 64–80 px, centred, Pomofocus-like.
- **2–4 timers.** Large rows with 32–40 px digits.
- **5 or more.** Compact rows with 24–28 px digits.
- **Wide screens (1200 px and up).** Optionally two columns *of rows*, never a masonry grid.

**Avoiding "which one am I looking at?"**
1. **Stable order.** Sort by start time and never re-sort while running. The iOS soonest-first ordering is right for countdowns and wrong for count-up timers.
2. **Text identity on every row.** "Client · Project" always shown; the description is secondary.
3. **One client dot per row.**
4. **A new timer appears in place** with a one-time 600 ms background fade (none under reduced motion).
5. **Show the focused row's outline only for keyboard focus.**

**Running vs paused without shouting.** Klocked already proves the approach:
- Running digits use full-ink text colour. Paused digits use a muted ink that still passes 4.5:1.
- Add the word *Paused* in small secondary text (not a pill badge), for colour-blind and screen-reader users (WCAG 1.4.1).
- The toggle glyph itself (pause ⇄ play) is the third cue.
- Do **not** change digit weight. Weights differ in width even with tabular figures, so pausing would shift the layout.

**Per-client colour.**
- A curated set of about 8 hues, each tuned for light and dark.
- Shown as an 8 px dot or a 3 px leading rule, and in the History and Invoices lists.
- Never on digits, backgrounds or buttons.
- Auto-assigned at client creation, and changeable.

---

## D. Starting a timer fast

**Patterns compared**

- **Inline "What are you working on?" bar (Toggl, Clockify).** Fast for typists, but it puts the description first and the project second (`@`). Freelancers bill by *client/project*, so this is the wrong order for us. Clockify cannot attach a client directly: "clients are used as a grouping mechanism for projects", and projects can be created inline from the picker (Read: https://clockify.me/help/projects/creating-projects, via search summary). That supports H9's "client implied by grouping".
- **Per-project start buttons in a list (Harvest, Tyme).** One click, but it needs a project list on the home screen, which is dashboard creep.
- **Recent-item chips (Toggl favourites, Timery saved timers, iOS Recents, Kimai recent activities).** One click. This is the dominant pattern across every product with a "fast restart".
- **Command palette / shortcut.** Fastest for experts, invisible to novices.
- **One combobox searching "Client / Project" with inline create.** One control for every case.

**Recommended flow.** One element at the top of the timer list. Row 1 is a combobox with the placeholder *"Start a timer — client or project…"*. Row 2 holds up to 5 **recent-pair chips** ("Acme · Website"). `S` or `/` focuses the field from anywhere on the Timers screen.

- **Matching.** Typing matches client *or* project names, fuzzy. Results are grouped under client headings.
- **Creating.** The last option is always *Create "…"*. Typing `Acme / Brand` offers *New project "Brand" for Acme*.
- **Starting.** Enter starts the timer. The rate is inherited and **never asked** (R7). The description is optional and typed into the running row afterwards; focus lands there automatically with a "What are you doing? (optional)" placeholder, and Esc leaves it empty.

**Costs per scenario**

| Scenario | Mouse | Keyboard |
|---|---|---|
| 1. Repeat pairing (in recents) | **1 click** on the chip | `S`, 2–3 letters, Enter = **about 5 keystrokes** (or `Alt+1…5` for chip *n* = **2 keystrokes**) |
| 1b. Repeat pairing not in recents | Click field, click option = **2 clicks** (plus optional scroll) | `S`, about 4 letters, Enter ≈ **6 keystrokes** |
| 2. New project, existing client | Click field, type "Acme / Brand refresh", click *Create* = **2 clicks + about 20 characters** | `S`, about 20 characters, Enter ≈ **22 keystrokes**, no dialog |
| 3. First-ever use, no clients | The empty state *is* the field, already focused, with the prompt *"Who is this for?"*. Type "Acme", Enter; the field becomes `Acme / ▌` with the prompt "Project"; type "Website", Enter → running = **0 clicks, 2 Enters + about 11 characters** | Same |

**Decision to flag (inferred).** What should happen when a chip names a pairing that already has a *paused* timer? I recommend the chip **resumes** the paused one and offers "Start another" in its menu. Otherwise users accumulate duplicate paused rows. R1 still allows duplicates; the default just protects against accidental ones.

**Rejected alternative.** "Start now, assign later" (start an untitled timer). It is the fastest possible start, but it creates entries without a client, which complicates invoicing and the integrity of history. Inferred risk: orphan entries.

---

## E. Navigation and window model

| Model | For | Against |
|---|---|---|
| 1. Compact timer window, expandable | Closest to Klocked and Pomofocus; tiny | A web page cannot be a small always-on-top window on its own; History and Invoices need room |
| 2. Full app shell with pages | Familiar; easy routing and lazy loading | The SaaS-shell temptation (sidebar, headers, avatars) |
| 3. Floating timer panel + workspace | Timers always visible (Teamwork's undockable panel) | Two surfaces to design; panels overlap content on phones |
| 4. Responsive layout that restructures | Good on every width | Risk of different mental models per breakpoint |

**Document Picture-in-Picture** (always-on-top mini window built from page DOM). As of Dec 2026, caniuse lists:
- **supported** in Chrome and Edge from 116 and Opera from 102;
- **supported in Firefox desktop from 151** ("Firefox 151 introduces support for the Document Picture-in-Picture API on desktop platforms", https://web.dev/blog/web-platform-05-2026);
- **not supported** in Safari (macOS or iOS), Chrome Android or Samsung Internet.

Sources: https://caniuse.com/mdn-api_documentpictureinpicture, https://developer.chrome.com/docs/web-platform/document-picture-in-picture. So it covers most desktop users, Mac Safari excepted, and no phones. That makes it a clean **progressive enhancement**: a *Pop out* button shown only when `'documentPictureInPicture' in window`, rendering the same timer-list component into the PiP window. Because both windows are one page, they share state with no cross-tab sync problem. *(Inferred from the API design: the PiP window is opened from, and lives with, its opener.)*

**Recommendation: model 2 implemented as model 4, with model 1's spirit.**
- **Desktop.** The Timers screen is a single centred column (max about 720 px) with a slim top bar.
- **Phone.** The same column, with navigation in a bottom bar.
- **No sidebar.** It is the first thing that turns a timer into a dashboard; per Linear, chrome must recede.
- **Pop out.** Build the timer list to be renderable at 320 px wide from day one so *Pop out* can ship in release 1.1 at low cost.
- **Tab title.** Put the running state in it, as Pomofocus does: *"● 3 running — Tocktivity"*. With one timer, use *"1:24:07 · Acme"*.

---

## F. History / timesheet

The cleanest models are Harvest's **day view** and Toggl's **list view**: entries grouped under day headings, with totals as plain text.

**Proposed anatomy** (inferred, based on those)
- **Day header.** "Thu 10 Dec" on the left, "6:45" on the right, in the same tabular column as the entry durations. Week dividers carry "Week 50 · 31:20". The month total appears only in the filter summary line.
- **Entry row** (one line at desktop, two on phone): client dot · **Client · Project** · description (muted, truncated) · `09:12–11:40` (muted) · **duration** right-aligned.
- **Invoice status.** A fixed-width trailing marker: a hollow ○ for uninvoiced billable, a filled ● for invoiced (tooltip and accessible name *"Invoiced on INV-2026-014"*), and nothing for non-billable. This is the "quiet indicator": a glyph column, not a badge.
- **Filter bar.** One row: search field · Client · Project · Date range (presets: This week, Last week, This month, Last month, Custom) · Billable / Uninvoiced toggle. Under it, a single summary sentence: *"32 entries · 41:20 · 12:30 uninvoiced"*. **That sentence is the entire "analytics".**
- **Editing.**
  - Inline: click the duration or description to edit in place.
  - Everything else (start/end, pause segments, rate, billable) is in a **side panel** on desktop or a **bottom sheet** on phone.
  - **Add entry** opens the same panel pre-filled with today and the last-used pairing.
- **Invoiced entries are read-only.** The panel explains *"Part of INV-2026-014 (issued). Void or edit that invoice to change this entry."* This mirrors Harvest, which refuses entries on invoiced days.

**Anti-dashboard rules (testable)**
- No charts.
- No percentages.
- No KPI tiles.
- No "productivity" language.
- Totals are text aligned with the duration column.
- Colour appears only as client dots.

---

## G. Invoice creation and document design

**What the studied tools do**

- **Harvest.** You pick projects, choose hours and expenses and how to display them, then *Review invoice*. A **Detailed** display gives one line per entry, with notes. Hours from several projects can go on one invoice. (Read via search summaries of https://support.getharvest.com/hc/en-us/articles/360048686371 and https://support.getharvest.com/hc/en-us/articles/4411239677709. API docs list summary types free-form / project / task: https://help.getharvest.com/api-v1/invoices-api/invoices/create-an-invoice.)
- **Bonsai.** Project → Time → **"Invoice Unbilled Hours"** generates an invoice *plus a timesheet of tracked entries*. Line items can be grouped by role or date; totals are unchanged by grouping. Tax is applied after discount. (Read via search summary of https://help.hellobonsai.com/en/articles/1898575-invoicing-your-tracked-time.)
- **Cushion.** In the invoice, choose *entries → import entries*, with a date-range filter that reports "how many unbilled entries … and how many line items" they will become. Grouping is by **Description / Date / Project**. Billable rounding goes to 1 / 15 / 30 / 60 minutes. Project rate wins over the default rate. Overdue invoices are flagged. (Read: https://cushionapp.com/support/time-tracking/invoicing, https://cushionapp.com/support/invoicing.)
- **Stripe.** Recommended structure: business header → client → number / issue date / due date → itemised lines → subtotal / tax / discount → **total "impossible to miss"** → **payment instructions directly under the total** → footer with thanks, legal text and contact. (Read: https://stripe.com/en-cn/resources/more/creating-an-invoice-explained.) Stripe PDFs also support a memo, a footer for legal text (which cannot change after finalisation), and up to four header custom fields (https://docs.stripe.com/invoicing/customize).
- **invoice-generator.com.** Uses **"Quantity / Rate"** headers and shipping fields. This is exactly the product-sales feel R8 forbids. (Read: https://invoice-generator.com.)
- **Invoice Ninja.** 11 template designs on every plan, according to its marketing page (Read: https://invoiceninja.com). I did not inspect the designs. FreshBooks templates: **not verified** in this pass.
- **General guidance.** Right-align numbers so decimals stack. Put the total bottom-right and give it the most emphasis. Keep payment terms next to the total. (Read: https://alistapart.com/article/invoices/, https://www.sitepoint.com/design-an-invoice-that-practically-pays-itself/; secondary sources.)

**Recommended creation flow**

Fewest decisions: one, sometimes two.
1. **Invoices → New invoice.** Opens a single sheet.
2. **Client.** A list showing *uninvoiced hours per client* ("Acme — 12.50 h uninvoiced"). The client with the most uninvoiced billable hours is pre-selected.
3. **Range.** Defaults to **"Everything uninvoiced"**, because freelancers bill what is outstanding. Presets *Last month / This month / Custom* are one click away. *(Amends R8's step order: range becomes a default, not a decision.)*
4. **Review.** Eligible entries are grouped by project, **all checked**, with a live total ("18 entries · 12.50 h · €1,250.00"). Unchecking leaves an entry uninvoiced. The grouping choice is offered here: *One line per project* (default), *per day*, *per description*, or *per entry*. It is remembered per client.
5. **Create draft.** Goes straight into the **document preview, which is also the editor**: click any text to edit it, with a side list for tax %, discount, due-date terms and notes.
6. **Issue.** Assigns the next sequential number and locks the linked entries. Then **Download PDF**.

**Integrity notes for the design**
- Entries in a draft are *held*: they are hidden from other new drafts and shown in History as "in draft". This prevents double billing *before* issue.
- Numbers are assigned at issue, so there are no gaps from deleted drafts.
- Void releases the entries but keeps the voided invoice visible.
- Edit after issue = *Void and duplicate as draft*.

**Status display (quiet)**
- **Draft.** Muted text "Draft"; the amount is in muted ink.
- **Issued.** Plain text "Issued 2 Dec · due 1 Jan".
- **Paid.** Plain text "Paid 20 Dec" with a small ✓.
- **Overdue.** **The only coloured status.** Warm red or amber text: "Overdue · 9 days". It is derived from the due date and never stored.
- **Void.** Muted text with the amount struck through.
- All statuses are text in a column. No pill badges.

**The invoice document (A4 and Letter portrait, prints well in greyscale)**
- **Margins.** 18–20 mm. One sans family with true **tabular lining figures** (e.g. Inter or IBM Plex Sans, embedded). Two weights, regular and semibold. Black text; one optional accent used only for a 2 pt rule or the name.
- **Top band.**
  - Left: freelancer business name (16–18 pt semibold), then address and contact (9 pt, muted).
  - Right: **"Invoice"** (22–26 pt regular), then the meta block: *Invoice no.*, *Issue date*, *Due date*, with 8.5 pt muted labels over 10 pt values.
- **Second band.**
  - Left: **Bill to** (label 8.5 pt muted; client name 11 pt semibold; billing address 10 pt).
  - Right: an **amount-due summary**, *"€4,250.00 due 12 Jan 2027"* (14–16 pt). *(I recall Stripe-generated invoices put a large "amount due by date" line above the items; not re-verified in this pass.)*
- **Line table.** Columns **Description | Hours | Hourly Rate | Amount**, with Hours, Rate and Amount right-aligned.
  - Header: 8.5 pt, muted, with a 0.5 pt rule under it.
  - Body: 10 pt with about 7 pt row padding. No zebra striping and no vertical rules.
  - Description is two lines at most: line 1 is the project or work item (regular), line 2 is the period or detail (9 pt muted, e.g. "1–30 Nov · 14 entries").
  - Hours use **decimal, two places** ("12.50"), matching Klocked's "1.41 h" and how clients read hours.
  - **Printed hours × printed rate must equal the printed amount** to the cent. Round the hours *before* multiplying.
- **Totals block.** Under the Amount column, right-aligned: Subtotal, Discount (if any), Tax (label "VAT 21%", if any). Then a 0.75 pt rule, then **Total** at 13–14 pt semibold.
- **Payment details.** Directly beneath the totals, left-aligned across the width: "Payment details" with the bank, IBAN or other free text from Settings verbatim, plus *"Please reference INV-2026-014"*.
- **Notes and footer.** Optional notes or a thank-you line (9.5 pt). Footer (8 pt muted): business registration and tax ID, and "Page 1 of 2".
- **Long lists.**
  - Repeat the table header on every page and never split a row.
  - Keep the totals block together with at least the last two rows.
  - Continuation pages get a slim header: "INV-2026-014 · Acme Ltd · page 2 of 3".
  - When per-entry detail exceeds about 25 lines, default to **summary lines on page 1 plus a "Timesheet" appendix** (date, description, hours). This is Bonsai's invoice-plus-timesheet idea and Harvest's Detailed option, separated so page 1 stays clean.

---

## H. Light and dark

**Evidence**
- NN/g's literature review found that **light mode gives better reading performance for people with normal vision**, most clearly for small text. In simulated daytime conditions polarity made no difference. Some low-vision users benefit from dark mode. (https://www.nngroup.com/articles/dark-mode/)
- NN/g's user research (survey of 115 mobile users) split roughly **⅓ dark, ⅓ light, ⅓ both**. It advised that the best thing you can do is **mirror the user's preference and the system default**. Many respondents did not notice when an app violated their preference. (https://www.nngroup.com/articles/dark-mode-users-issues/)
- Klocked is dark-first with ten themes. Toggl ships a theme-cycle shortcut (`Alt+Shift+L`).

**Recommendation.**
- **Ship both, following the system by default, with a three-way override** (System / Light / Dark) in Settings.
- The **invoice preview and the PDF are always light** because they are paper.
- Build every colour as a semantic token from the first commit. Dark mode must be *designed*, not inverted: lift surfaces rather than adding shadows, and desaturate client hues.
- Test contrast in both themes. Never more than two themes.
- **Justification.** A timer is ambient. It stays open for hours beside dark-themed editors and in evening work, and a bright white window there is a real annoyance. The cost is small if tokens exist from day one.

---

## I. Accessibility for timers

1. **Never make ticking digits a live region.**
   - `role="timer"` has an **implicit `aria-live="off"`** (https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/timer_role).
   - The W3C ARIA WG minutes of 4 Dec 2025 report testers found **no screen reader/browser pair that announced timer updates** (https://www.w3.org/2025/12/04-aria-minutes.html).
   - Render digits as `<time datetime="PT1H24M7S">` and mark the per-second text `aria-hidden`.
   - Give each row an accessible name such as *"Acme, Website, running, 1 hour 24 minutes"*, updated at most once a minute and **not** live.
2. **One polite live region for state changes only.** For example: "Started Acme · Website", "Paused Acme · Website at 1 hour 24 minutes", "Stopped. Entry saved". Never per tick.
3. **Tabular numerals.**
   - Use `font-variant-numeric: tabular-nums` and verify the font actually has `tnum`. Pomofocus sets no tabular feature; Klocked does.
   - A proportional sans with tabular figures reads better than a full monospace face for the rest of the UI.
4. **Contrast.**
   - Muted and paused digits and all secondary labels must be ≥ 4.5:1. Klocked's 22% labels (about 1.9:1) and 45% paused digits (about 4.1:1) are the cautionary example.
   - Client dots are decorative, so text always carries the identity; but they need ≥ 3:1 against the surface if they are meant to be distinguishable (WCAG 1.4.11).
5. **Focus order with many rows.**
   - Visual order equals DOM order.
   - Each row is a `listitem` with a single tab stop on its primary toggle (Pause/Resume).
   - **Up/Down move between rows** (roving tabindex); Tab reaches Stop and More within the row.
   - Twelve timers is about 12 tab stops, not 36.
   - After Stop removes a row, focus moves to the next row (or to the start field if none are left).
6. **Reduced motion.** Under `prefers-reduced-motion: reduce`, turn off the breathing dot, row insert fades and panel slides. The changing digits are content, not animation.
7. **Seconds as an option.** A "Show seconds" setting (default on). When it is off, timers show `h:mm` and update once a minute. This reduces visual churn with 12 timers, in the spirit of WCAG 2.2.2.
8. **Target sizes.** ≥ 24×24 CSS px is the WCAG 2.5.8 AA minimum; use 44×44 for touch, with row toggles at least 40 px.
9. **Shortcuts.**
   - Single-character shortcuts (`S` start, `C` continue last, `?` help, `Alt+1…5` recents) can be turned off and are inert in fields (WCAG 2.1.4; Toggl does the same).
   - **No "Space = pause all"**: Space activates buttons.
   - "Pause all" lives in a menu, with an undo toast.

---

## Ten design principles for Tocktivity (testable)

1. The Timers screen shows no number that is not a duration, and no chart anywhere in the app.
2. Every running or paused timer is visible on the Timers screen without scrolling at 1280×800 for up to 8 timers, and without horizontal scrolling at 360 px for any number.
3. A recently used client/project pairing starts with exactly one click or two keystrokes.
4. Starting a timer never opens a modal dialog and never asks for a rate or a description.
5. Timer rows never change position while running; order changes only when a timer is added or removed.
6. Running and paused differ by at least two cues, one of them text, and neither cue is a coloured badge.
7. Colour appears only as client identity, focus, or the "overdue" status; removing all hue leaves the UI fully usable.
8. Elapsed-time digits use tabular figures, and no layout shift occurs when any digit changes or a timer pauses.
9. Screen readers hear about state changes (start, pause, resume, stop), never about ticking seconds.
10. On every invoice PDF, Hours × Hourly Rate equals Amount on every line exactly as printed, and the word "Quantity" appears nowhere.

---

## Three genuinely different concepts to mock up

### 1. "Stack": a single column of timer rows
- **Desktop.** A centred 720 px column. A slim top bar has the wordmark on the left; Timers · History · Invoices · Clients on the right, with a gear icon. Below it are the start combobox and the recents chips, then the timer rows (Klocked anatomy, adaptive density: hero for 1, large rows for 2–4, compact for 5+). Nothing else.
- **Phone.** The same column, with a 4-item bottom bar. The start field sits pinned above the bar, within thumb reach.
- **Start.** Type-to-filter combobox plus chips (section D).
- **Main risk.** At 1–2 timers it can look like a to-do list with clocks. The hero state must carry the Pomofocus calm.

### 2. "Desk": a focus timer plus a rail
- **Desktop.** Two zones. On the left (60%) is a large **focus timer**: the last one you touched, with Pomofocus-scale digits and its description editable underneath. On the right (40%) is a quiet rail of the other timers as compact rows; clicking one swaps it into focus. The start button is a large **+** under the rail and opens a full-height picker panel.
- **Phone.** The focus timer fills the top half and the rail becomes a list below.
- **Main risk.** It implies one timer matters more, which contradicts "independent and equal" (R1). The swap animation and "which is focused" become a new thing to learn.

### 3. "Ledger": today as a living timesheet
- **Desktop.** The home screen is **Today**, a Harvest-like day sheet. Running and paused timers are pinned at the top in larger type. Today's finished entries appear below them in the same row anatomy, then the day total. Starting a timer = typing in the empty "new line" at the bottom of the running group. History is the same component scrolled back in time.
- **Phone.** The same list.
- **Start.** Inline new-row typing (Enter starts it); recent pairings appear as ghost rows.
- **Main risk.** It drifts toward the admin timesheet that R9 warns against. Timers share the screen with records, so the main screen is no longer "almost entirely timers".

(The repository already contains concept files named `a-lanes`, `b-quiet` and `c-dock`. I deliberately did not open them, to keep this research unanchored. The lead should check whether these three overlap with them.)

---

## Verdicts on the lead's hypotheses

**H6: Amend.**
- Agree: a full responsive shell, timer screen as home, no separate window in release 1.
- Amend:
  - Use **four peer destinations (Timers, History, Invoices, Clients) with Settings behind a gear**, not five equal tabs. That is a 4-item bottom bar on phone, and no sidebar on desktop.
  - Build the timer list as a portable component so a Document Picture-in-Picture *Pop out* can follow in 1.1. That covers Chromium 116+ and Firefox 151+ desktop; Safari and mobile get nothing, and lose nothing.

**H9: Agree, with amendments.**
- Agree: one click restarts a recent pairing, and the description is optional and edited on the running row.
- Amend:
  - The picker must be a **type-to-filter combobox that matches client *or* project names and creates both inline**. "Client implied by grouping" is right for display, but typing the client name must find its projects.
  - If a paused timer of the same pairing exists, the chip **resumes** it by default.
  - Use `S` and `Alt+1…5` for keyboard starts.

**H12: Amend (reject the grid).**
- Reject: **use a single-column list of rows, not a responsive grid of cards.** Rows give one aligned column of tabular digits, stable positions, phone parity, and fewer borders. Grids misalign digits and reflow on insert. The only real-world multi-running-timer tracker I found (Klocked) uses rows, as does iOS Clock.
- Agree: tabular figures. But use a *proportional sans with `tnum`* for digits, or a mono only for digits (as Klocked does), not a monospaced UI.
- Agree: client colour as a small accent only.
- Amend: running vs paused shown by **digit colour plus a small "Paused" word plus the toggle glyph. Not weight**, which shifts width.

**H13: Agree.**
- Ship light and dark, following the system, plus a manual override.
- The invoice preview and PDF are always light.
- Semantic tokens from day one; at most two themes.
- The evidence (NN/g) supports mirroring the system preference, not a dark-only or light-only stance.
