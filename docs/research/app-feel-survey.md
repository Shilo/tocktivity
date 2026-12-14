Written by Claude Fable 5.2 (model ID `claude-fable-5-2`), design research agent, 13–14 December 2026.

# App-feel survey: shells, compact timers, minimal settings, invoice identity and de-forming

This is the second research round. It builds on `01-market-landscape.md`, `02-open-source-implementations.md`
and `03-ux-and-invoice-design.md` and does not repeat them. Klocked and Pomofocus are covered by another
researcher and are left out here on purpose.

**The question.** Tocktivity works, but it reads as a website with forms: a top tab bar, pages with headings,
and a long Settings form. What do the best small tools do instead, and what should we change?

## 0. Method, evidence labels and limits

| Label | Meaning |
|---|---|
| **[O]** | Observed by me in a browser on 13–14 Dec 2026 (DOM measured with script, plus a screenshot). |
| **[S]** | Read in the project's public source on GitHub (default branch, same dates). File paths are given. |
| **[R]** | Read from a vendor page through a fetch tool. The tool summarises, so wording is paraphrased. |
| **[X]** | Search-engine extract of a page I could not open (403 or script-only). Treat as weak. |
| **[M]** | From memory. **Not verified** in this pass. |
| **[I]** | My inference or design reasoning. |

Limits that matter:

- **I did not install or sign in to anything.** Toggl, Clockify, Harvest, solidtime, Kimai, Linear, Things,
  Timery, Timing, Session, Daily, Timemator and Hours were not seen running. For closed apps I only have
  what their public pages say, and most marketing pages do not describe layout. Those rows say so.
- **Vertical-space figures are measured only where marked [O].** Figures derived from CSS class names or
  constants in source are marked [S] and are computed, not measured.
- Help centres for Harvest, Wave and Bonsai returned 403. Apple HIG pages were read through Apple's JSON
  endpoint for the same pages. Material 3 pages are script-only; I used the Android developer pages instead.
- `early.app` now redirects to `timetac.com` [O: HTTP 301]. I did not follow it. EARLY/Timeular is **not
  verified** anywhere in this report.
- Quotation is kept to interface labels (button names, placeholders), which identify the control. Guidance
  text is paraphrased.

What Tocktivity looks like today, from the code (so the comparison is concrete) [S, this repo]:

- `src/components/Shell.svelte`: a sticky top bar (`--bar` = 3.5 rem = 56 px) with a wordmark link, four text
  links and a gear. Under 640 px the top bar shrinks to 48 px, the links hide, and a fixed bottom tab bar
  (56 px plus safe area) appears. **A 380 px side window therefore pays about 104 px for two bars.**
- `src/routes/Settings.svelte`: one page, five headed sections, two forms with their own Save and Discard
  buttons (6 business fields; currency, paper, prefix, next number, due days, tax on/name/rate, default
  notes), four preferences, backup, and About.
- `ClientPanel` has 7 labelled fields. `InvoiceView` puts dates, discount, tax and notes in a form beside the
  paper, and its Issue dialog can send the user to Settings.

---

## 1. Summary of findings

1. **Apps that feel like apps spend one bar of chrome, not two, and put it on the long side of the window.**
   On wide windows that is a left rail or sidebar (0 px of height). On narrow windows it is one bottom bar or
   one thin top strip, never both a branded header and a tab bar. Super Productivity measures 51 px of
   header plus a 260 px sidebar that collapses to a 56 px rail on desktop, and 56 + 56 px on a 380 px window
   [O, S]. solidtime shows a 230 px sidebar on wide screens and a roughly 36 px strip with a drawer below
   that [S].
2. **The running timer lives in the chrome, so it never leaves the screen.** solidtime puts a "Current Timer"
   block in the sidebar [S]. Kimai puts a start/stop control with the live duration in the top bar [S].
   Toggl has a floating mini timer and a tray menu [R]. Super Productivity has a play button and a
   tracked-task element in the header [O, S]. Tocktivity only shows a count badge when you leave Timers.
3. **Secondary areas are rarely "pages with forms".** Settings is a dialog with tabs (Toggl desktop [R]), a
   searchable tabbed page of collapsed sections (Super Productivity [O, S]), or four dropdowns (Traggo [S]).
   Task-specific options sit next to the task: Toggl's Timer page has its own display-settings button [R];
   Stripe keeps paper size and custom fields in the invoice editor's "Advanced options" [R].
4. **Rows stay small when the row is not a form.** ActivityWatch's multi-timer stopwatch prints one line of
   text per timer with two small buttons [S]. Traggo renders every running timer as a card containing tag,
   start and end editors, which is why its rows are tall [S]. solidtime gets inline editing *and* a short
   row by making each cell a click-to-edit control, and it switches to a two-line layout with **container
   queries**, so the row adapts to the width of its container, not of the screen [S].
5. **Minimal apps expose very few settings and hide the rest in context.** Traggo exposes four [S]. Cushion
   shows tax only if you enable it and asks for the first invoice number on the invoice itself [R].
   Stripe defaults paper size from the customer's locale [R]. Apple's guidance says the same: few settings,
   good defaults, and task options changed where the task is [R].
6. **For the sender's identity, the simplest serious tool asks for one free text box.** invoice-generator.com
   has a single multi-line field with the placeholder "Who is this from?" and it is the only sender field
   [O]. Tools that split it into name, street, zip, city, country, email and phone, all required
   (invoify [S]), are the over-specified end. A middle model is name + one address block required, with tax
   number, email, bank account and notes optional and individually hideable (easy-invoice-pdf [S]).
7. **Three de-forming patterns recur and all have known failure modes.** (a) Edit on the paper
   (react-invoice-generator [O, S]; FreshBooks' in-document business details [R]). (b) "+ Add …" pills that
   reveal an optional field (invoice-generator.com "+ Discount", "+ Shipping" [O]; invoify and
   easy-invoice-pdf do it in source [S]). (c) Popovers and menus anchored to the thing (Linear's contextual
   command menu [R]; solidtime's row controls and right-click menu [S]). They fail on labels for assistive
   technology, on touch (no hover), and on discoverability. Section 6 lists the failures per pattern.

---

## 2. A — App shell and navigation in small tools

### 2.1 What each product does

| Product | Persistent chrome | Vertical cost | On a phone / narrow | Secondary areas | Evidence |
|---|---|---|---|---|---|
| **Super Productivity** (MIT) | Left sidebar, 260 px, resizable, collapses to a 56 px icon rail with a toggle button. A header row with page title, play, add and panel buttons | 51 px header at 1024 px wide | Under 600 px: 56 px header + 56 px bottom bar with Today, one re-bindable slot (Planner), a centre "+" button, a panels slot (Notes) and "Menu". Menu opens the sidebar as a 300 px overlay drawer with a backdrop and trapped focus | Settings is a routed page. Notes, schedule and plugins open in a right-hand panel beside the list. Add-task is a global bar over a backdrop | [O] app.super-productivity.com; [S] `src/app/app.component.html`, `core-ui/magic-side-nav/*`, `core-ui/mobile-bottom-nav/*`, `core-ui/layout/layout.service.ts` |
| **solidtime** (AGPL-3.0) | Fixed left sidebar, 230 px. Top to bottom: organisation switcher + a search button that opens a command palette; a "Current Timer" block with time and start/stop; nav (Dashboard, Time, Calendar, Timesheet, Reporting, Goals); "Manage" (Projects, Clients, Members, Tags, Invoices); "Admin" (Billing, Import / Export, Settings); profile settings at the foot | 0 px on wide screens | Below Tailwind's `lg` (1024 px by default; their config not checked): sidebar becomes a 280 px slide-in drawer with a dimmed backdrop; a strip of about 36 px holds the drawer button, organisation switcher and palette button | All are routed pages. Entry create/edit also has modals. Rows have a right-click menu | [S] `resources/js/Layouts/AppLayout.vue`, `Components/CurrentSidebarTimer.vue` |
| **Kimai** (AGPL-3.0) | Tabler admin layout, horizontal or vertical by a bundle setting. The top bar carries a start/stop button with the live duration, a "recent activities" button and user shortcuts | Not measured | The duration text hides below the `sm` breakpoint and the button becomes icon-only | Starting a record opens a modal form. Recent activities open in a modal. Preferences are a page of fieldsets | [S] `templates/base.html.twig`, `templates/partials/ticktack.html.twig`, `recent-activities.html.twig`, `templates/user/preferences.html.twig` |
| **Traggo** (GPL-3.0) | Material-UI app bar + 240 px drawer. Drawer groups: Dashboards, Timesheet (List, Calendar), User (Tags, Devices, Settings), Admin | App bar height not measured | Drawer is permanent from the `md` breakpoint up and a temporary overlay below it | Routed pages. Dialogs for adding tags, devices, dashboards | [S] `ui/src/common/Page.tsx`, `ui/src/Router.tsx` |
| **ActivityWatch web UI** (MPL-2.0) | Top navbar: Activity, Timeline, Stopwatch, a Tools dropdown, Raw Data, Settings | Not measured | Below `lg` the items move into a drawer opened from a toggle | Settings is a page with a vertical pill list of groups on the left and one group shown at a time | [S] `src/components/Header.vue`, `src/views/settings/Settings.vue` |
| **Invoice Ninja React UI** (Elastic License 2.0, source-available) | Left sidebar, 256 px, or a 64 px "mini sidebar" by a user setting | 0 px | A separate off-canvas mobile sidebar | Settings is its own area with sub-tabs (Company details: Details, Address, Logo, Defaults, Documents, Custom fields) | [S] `src/components/layouts/Default.tsx`, `src/pages/settings/company/common/hooks/useCompanyDetailsTabs.tsx` |
| **Toggl Track web** | Left sidebar grouped Track / Plan / Analyze, workspace switcher on top. The Timer page has its own collapsible right sidebar (daily and weekly totals, Goals, Favorites) and its own settings button | Not verified | Not verified (native apps) | Reports etc. are pages. Display options for the Timer page (entry grouping, shortcuts on/off, show activity) sit behind that page's settings button, not in global settings | [X] docs.toggl.com/toggl-2.0-end-user-guide; [R] support.toggl.com/the-timer-page |
| **Toggl desktop + mini timer** | Main window with List and Calendar views switched at the top. Optional **mini timer**: a small bar that floats above other windows with description, project/task, tags, billable, running time and start/stop; draggable, resizable, remembers position. Tray / menu-bar menu can start, continue and stop | Mini timer size not stated | n/a | Preferences are a tabbed dialog (eight tabs on Windows). Reports open the web app | [R] docs.toggl.com/toggl-2-0-desktop-app; support.toggl.com/toggl-track-desktop-app-for-windows |
| **Clockify web** | Left sidebar (help pages refer to Time Tracker, Calendar, Dashboard, Reports, Projects, Team, Clients, Tags). Whether it collapses: **not verified** | Not verified | Not verified | Pages | [X] clockify.me/help/getting-started/clockify_basics/introduction-to-clockify |
| **Harvest** | A new navigation rolled out in 2026 with a temporary switch back to the old one. **Layout not verified** (help centre 403) | — | — | — | [X] support.getharvest.com article 44165229587469 |
| **Timery** | Feature areas named on its site: Saved Timers, Time Entries, Reports, "Manage Projects & More". Mac menu bar shows the current entry with stop, edit and start-saved-timer. iPad and Mac can open several windows as a dashboard. **Tab structure not verified** | — | — | — | [R] timeryapp.com |
| **Tyme** | Menu-bar item opens search and recent tasks to start and stop. On the Watch, running timers are pinned to the top of the list | — | — | Parallel timers are a switch in Settings > General | [R] tyme-app.com/en/faq |
| **Timing, Timemator, Session, Daily, Hours** | Their public pages name features (timeline, reports, a "timer window", a periodic prompt, a visual timeline) but **do not describe the shell**. Not verified | — | — | — | [R] timingapp.com, timemator.com, stayinsession.com, dailytimetracking.com, hourstimelord.com |
| **Things 3** | Sidebar of lists. "Slim Mode" hides it with a two-finger swipe; you then switch lists by clicking the window title. iPad: swipe the sidebar away. Type anywhere to jump to a list ("Type Travel") | 0 px for navigation | iPhone navigation not described on the page | A to-do opens in place as a white sheet; tags, checklist, dates are tucked into a corner until wanted | [R] culturedcode.com/things/features |
| **Linear** | Sidebar: Inbox, My Issues, Workspace, Your teams, Favorites. Cmd/Ctrl+K command menu; `/` search; two-key jumps such as G then I; `?` lists shortcuts. The command menu also opens next to a clicked element (assignee, priority). Sidebar can collapse | 0 px | Not verified | Not verified | [R] linear.app/enablement/guides/navigating-linear; linear.app/changelog/2019-10-07-contextual-command-menu; [X] collapse and peek |
| **Raycast** | No chrome: one search field. Enter runs the primary action; Cmd+K opens an Action Panel listing every action for the selected item, each with its shortcut shown beside it | — | n/a | — | [X] manual.raycast.com/action-panel |
| **invoice-generator.com** | A website header (History, Guides, Templates, Sign In, Sign Up), then the invoice itself as the whole page, with Download and "Invoice Settings" in a side column | 54 px site header | Not checked | Settings are a collapsible block beside the paper | [O] |

Platform guidance that explains the pattern:

- **Android / Material.** The standard adaptive scaffold shows a bottom navigation bar when the window is
  compact and a navigation rail otherwise. Compact means under 600 dp wide; the classes are defined by
  **window** size, explicitly not by device type, and can change while the app runs. [R]
  developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation and
  …/use-window-size-classes. *This is exactly Tocktivity's 380 px side-window case: a desktop window that
  is "compact".*
- **Apple HIG, tab bars.** Tab bars are for navigation, not actions; fewer tabs are easier; keep the bar
  visible as people move between sections; on iPad it may convert to a sidebar; keep a customisable list to
  five or fewer. [R] developer.apple.com/design/human-interface-guidelines/tab-bars

### 2.2 What separates "application" from "website" in these products [I, from the table]

1. **One navigation surface per window size.** None of the app-like products shows a branded header *and* a
   tab bar. Super Productivity's phone header is the current list's title and actions, not a logo.
2. **No wordmark in the working chrome.** solidtime, Super Productivity, Linear and Things spend that corner
   on a switcher, a toggle or nothing.
3. **Fixed viewport, panes scroll inside.** solidtime's layout is a full-height container whose main pane
   scrolls [S]. The window does not scroll as a document, so the chrome and the running timer cannot scroll
   away.
4. **The primary object is reachable from everywhere.** A running timer is in the sidebar, the top bar, a
   floating mini window or the menu bar.
5. **Things open in place.** A to-do becomes a sheet (Things); a panel opens beside the list (Super
   Productivity); a popover opens at the clicked property (Linear). Navigation is kept for changing *area*,
   not for editing one object.
6. **Keyboard reaches everything, and there is a visible button for it.** solidtime puts a search button for
   its command palette in the sidebar and in the mobile strip [S], so the palette is not keyboard-only.

### 2.3 Four shell patterns that fit Tocktivity

The app's home is a board of running timers. The other areas are History, Invoices, Clients and Settings.

**Pattern 1 — Top strip (today's shell, tightened).** One top bar with the four areas; on narrow windows a
bottom bar. Seen in ActivityWatch and Kimai's horizontal layout.

**Pattern 2 — Adaptive rail.** A narrow icon rail on the left when the window is wide; the same items as one
bottom bar when it is compact; no top bar at any width. Seen in Super Productivity (56 px rail, bottom bar
under 600 px), Invoice Ninja (64 px mini sidebar) and Android's default scaffold.

**Pattern 3 — Board only, everything else over it.** No persistent navigation. The board fills the window.
A single quiet control (a title that is a menu, as in Things' Slim Mode, or a "⋯") opens History, Invoices,
Clients and Settings as sheets or full-window overlays that close back to the board. Toggl's mini timer and
menu-bar apps are the extreme form.

**Pattern 4 — Docked board + work pane.** On wide windows the board is a permanent column on the left
(about 360–400 px) and the right pane shows History, Invoices or Clients. On compact windows only one of
the two is visible and a bar switches. Relatives: solidtime's timer block in the sidebar, Super
Productivity's right panel, Teamwork's dockable timers panel (doc 03, section C).

| | Desktop-wide (≥ 1100 px) | Narrow side window (~380 px) | Phone |
|---|---|---|---|
| **1. Top strip** | **For:** nothing to learn; no width lost. **Against:** 56 px of height on every screen for four words; still reads as a site header; the board is hidden whenever you are elsewhere | **Against:** today this costs two bars (about 104 px of 600–800). Collapsing to one top strip of four icons would fix the cost but puts targets at the top, far from the start field | **For:** the bottom bar is the native pattern. **Against:** the extra top bar only holds a logo and a gear |
| **2. Adaptive rail** | **For:** 0 px of height; about 56 px of width that a 760 px column does not need; reads as an app at a glance; the rail foot is a natural home for the gear and a "running" indicator. **Against:** icon-only items need labels or tooltips; the board is still hidden on other areas | **For:** one bar only (bottom), so about 56 px. Same layout as phone, so one "compact" design to maintain. **Against:** a bottom bar is slightly unusual in a desktop window; a 48 px rail is the alternative but takes 13% of the width | **For:** identical to the platform convention (bottom bar, 4 items). **Against:** Settings needs a home outside the bar |
| **3. Board only** | **For:** maximum calm; closest to a utility. **Against:** History and the invoice editor are large, long-lived work, and an overlay is the wrong container for them; overlays over overlays (invoice → client → project) get deep; no deep links unless overlays are also routes; areas are less discoverable | **For:** the best fit of all four here; the window is just timers. **Against:** two taps to reach anything else | **Against:** hides navigation behind a menu, which platform guidance advises against for primary areas |
| **4. Docked board + pane** | **For:** the only pattern where timers stay visible and controllable while you review History or build an invoice; uses a wide screen properly. **Against:** two live regions compete; the invoice paper needs about 800 px, so under ~1200 px the board must collapse to a slim strip; more states to design and test | **For:** the side window shows exactly the board column, with no special mode. **Against:** needs the same compact switcher as pattern 2 anyway | Same as pattern 2 on a phone (one pane at a time) |

Honest notes:

- Patterns 2 and 4 are not exclusive. Pattern 4 is pattern 2 plus one extra behaviour at the largest size.
- Doc 03 rejected a sidebar because a nav sidebar is the first step toward a dashboard. That still holds for
  a 230–260 px labelled sidebar with groups (solidtime, Traggo). A 56 px rail with four icons is a different
  thing: it removes a bar and adds none.
- Pattern 3 is the right design for the **pop-out** (Document Picture-in-Picture, doc 03 section E) and for
  an installed-app side window, not for the whole product.

---

## 3. B — Compact multi-timer presentation

Doc 03 section C already settled rows over cards and the row anatomy. New evidence only:

| Product | How several running timers are shown | Per row | Bulk controls | Evidence |
|---|---|---|---|---|
| **ActivityWatch Stopwatch** | A "Running" heading and a plain list; a history list grouped by date below; a button to load more running timers | One wrapped line: bold label, then running-for duration and start time, optional tags in small text underneath. Small labelled buttons: Stop, Edit (opens a modal). History rows get "Start new" | None | [S] `src/views/Stopwatch.vue`, `src/components/StopwatchEntry.vue` |
| **Traggo** | An "Active Timers" heading and one paper card per timer, above the finished list. Column capped at 1000 px | Tag selector, start and end date-time editors, the duration (min-width 70 px), a "⋮" menu | None | [S] `ui/src/timespan/DailyPage.tsx`, `ActiveTrackers.tsx`, `TimeSpan.tsx` |
| **Kimai** | On the current main branch the top-bar control binds to the **first** active record only; the tab title shows the first duration | Stop icon + duration | None | [S] `assets/js/plugins/KimaiActiveRecords.js` (`_setEntries`, `_updateDuration`) |
| **time-to-decimal multi-stopwatch** | Cards, each with name, colour, group (A/B/C), a hotkey picker, laps | Elapsed time and state; own lap history | "Start all", "Pause all", "Reset all"; per-group "Start group A" / "Pause group A"; a Mode switch between Parallel and Switch; a summary with running count, combined elapsed and decimal hours | [R] time-to-decimal-org.pages.dev/multiple-stopwatches |
| **MultiTimer (iOS)** | A board of tiles that adapts to the space; a tile can open in its own focused view | Name, colour, icon; chosen extra info | Paid tier: custom buttons that control several timers with one tap. No built-in "all" | [R] apps.apple.com/app/id973421278 |
| **Tyme (Watch)** | Running timers pinned to the top of the task list | — | — | [R] tyme-app.com/en/faq |
| **Toggl mini timer** | One entry only | Description, project/task, tags, billable, time, start/stop in a single bar | — | [R] docs.toggl.com/toggl-2-0-desktop-app |
| **solidtime entry rows** (finished entries, one timer) | List grouped by day | Wide: checkbox, description (inline input), project/task dropdown, tags, billable toggle, time range, duration (inline input), play, "⋯". Narrow: line 1 description + duration; line 2 project, tags, billable, play, "⋯". The play button is at 60% opacity until hover or focus | A mass-action row appears when rows are selected; hidden below the `sm` breakpoint | [S] `resources/js/packages/ui/src/TimeEntry/TimeEntryRow.vue`, `resources/js/Pages/Time.vue` |

What to take from this [I]:

1. **Short rows come from showing text, not editors.** ActivityWatch's row is the cheapest that still works:
   identity, elapsed, one button. Traggo shows what happens when the row is the edit form.
2. **Let the row respond to its container.** solidtime uses container queries (`@lg:` variants) so the same
   row component is one line in a wide pane and two lines in a narrow one. Tocktivity needs this if the board
   is ever docked as a column (pattern 4) or popped out, because viewport media queries will be wrong there.
3. **Bulk controls are rare and simple where they exist.** Only the stopwatch toy has them, as three plain
   buttons plus a running-count summary. No billing tracker has "pause all", because none has parallel timers
   on screen. There is no convention to follow, so keep it literal: the words "Pause all".
4. **Do not copy the hover-dimmed action** (solidtime's 60% play button) for the primary toggle. It has no
   hover on touch and lowers contrast. It is acceptable only for tertiary actions.
5. **Per row, at 380 px** [I, consistent with doc 03]: client dot · "Client · Project" (one line, truncates) ·
   elapsed (tabular, right) · pause/resume. Second line only if there is a description or the timer is
   paused. Stop and everything else go in the row's opened state or a "⋯" menu. That is two targets per row,
   not four.
6. **Bulk control placement** [I]: one text button in the board's header row beside the total, shown only when
   two or more timers are running: "Pause all". After use it becomes "Resume 3", which resumes exactly the
   timers that this action paused, not timers the user had paused earlier. Pair it with an undo toast, as doc
   03 already required.

---

## 4. C — Settings minimalism

### 4.1 What minimal and maximal apps expose

| Product | Settings exposed | How the rest is hidden | Evidence |
|---|---|---|---|
| **Traggo** | Four dropdowns in total: date locale, theme, first day of the week, date-time input style | Nothing else exists | [S] `ui/src/setting/SettingsPage.tsx` |
| **solidtime** | Organisation: name, billable rate, number/date format, time-entry settings. Profile: theme, notifications, account | Split by owner (organisation vs profile); each is a stack of small independent sections with their own save | [S] `resources/js/Pages/Teams/Show.vue`, `Pages/Profile/Show.vue` |
| **ActivityWatch** | About fifteen components | A vertical list of groups (General, Appearance, …); one group visible at a time; a one-line help text per group | [S] `src/views/settings/Settings.vue` |
| **Super Productivity** | Very many | A search field over all settings that jumps to the tab, expands the section and scrolls to it; six tabs; collapsible sections with only the first open; a help toggle per section; the same switch is deliberately repeated on the tab where people look for it; project settings are reached from a right-click on the list background | [O]; [S] `pages/config-page/config-page.component.html`, `features/config/config-section/*`, `features/config/settings-search.util.ts`, `app.component.html` |
| **Toggl desktop** | Eight preference tabs on Windows (General, Reminders, Calendar & Timeline, Shortcuts, Pomodoro, Proxy, Autotracker, Account) | Tabs | [R] support.toggl.com/toggl-track-desktop-app-for-windows |
| **Toggl web, Timer page** | Display options for that page only (entry grouping, calendar hours, shortcuts on/off, show activity) | Behind the page's own settings button, next to the thing they change | [R] support.toggl.com/the-timer-page |
| **Kimai** | User preferences grouped in fieldsets by section; system configuration has its own templates (who may open it: not checked) | Split between personal preferences and system configuration | [S] `templates/user/preferences.html.twig`, `templates/system-configuration/` (listing only) |
| **Stripe Invoicing** | Account level: numbering prefix, next sequence, default memo, default footer, default payment terms, tax IDs, branding, public business details | Per-invoice options sit in the editor: currency and tax display in an "Items Options" dialog behind "⋯"; tax, coupon and supply date under "Item options" per line; custom fields and PDF page size under "Advanced options". Page size defaults from the customer's locale | [R] docs.stripe.com/invoicing/customize, docs.stripe.com/invoicing/dashboard |
| **Cushion** | Preferences hold auto-increment and default net terms | Tax rates appear on an invoice only if enabled; the first invoice number is typed on the invoice itself | [R] cushionapp.com/support/invoicing |
| **FreshBooks** | Business profile in Settings | Since January 2023 the business details can also be edited from inside an invoice, estimate or proposal (hover the block, "Edit Business Information") | [R] freshbooks.com/blog/product-updates-2023 |
| **Wave** | Business profile; invoice customisation | The invoice page links to edit business address, contact details, title, summary and logo. A warning says the change applies to the profile and affects past invoices | [X] support.waveapps.com articles 208621656, 208624326 |

### 4.2 The techniques, with where they fail

| Technique | Example | Fails when |
|---|---|---|
| **Have fewer settings** (pick a default and remove the choice) | Traggo's four | The default is wrong for a real group of users and there is no way out |
| **Derive the default from the environment** | Stripe: page size from locale; numbering scheme from account country | The guess is wrong on a legal or money field and the user does not see it. Show derived values on the object |
| **Ask in context, on first need** | Cushion: first invoice number on the invoice. FreshBooks and Wave: business details from the invoice | The first invoice is the worst moment for a long questionnaire. Ask only what blocks the task; make the rest "+ Add" |
| **Remember the last choice** | [M] common in invoice tools; **not verified** for any product here | Silent stickiness surprises. Wave's warning that one edit changes past invoices is the cautionary case. Snapshot issued documents (Stripe saves the business name on the invoice when it is finalised [R]) |
| **Disclose in two levels at most** | Stripe "Advanced options"; Super Productivity collapsibles | More than two levels; a vague label such as "More"; frequently needed items placed behind the disclosure. NN/g: the split must put everything frequent up front, the way in must be obvious, and designs beyond two levels test poorly [R] nngroup.com/articles/progressive-disclosure |
| **Search the settings** | Super Productivity | Only justified when there are too many settings. It is a symptom, not a goal |
| **Put view options on the view** | Toggl Timer page settings button | Options scatter and users cannot find "where was that switch". Keep a single row in Settings that points to them, or mirror them (Super Productivity mirrors one switch on purpose) |

Apple's guidance, paraphrased [R] developer.apple.com/design/human-interface-guidelines/settings: too many
settings make an app less approachable and each setting harder to find; choose defaults that suit most
people; let people change task-specific options without going to the settings area; keep the settings area
for general, rarely changed things.

### 4.3 Applying it to Tocktivity's current settings [I]

| Current setting | Verdict | Where it goes |
|---|---|---|
| Business name, line under name, email, address | Move | The "From" block on the invoice paper (section 5) |
| Tax ID | Move, hidden until wanted | "+ Add tax ID" on the paper; suggested when tax is added |
| Payment instructions | Move, hidden until wanted | "+ Add payment details" under the totals on the paper |
| Currency | Ask once, in context | Where the first hourly rate is typed (the unit beside the number), defaulting from locale. It already locks after the first invoice, so it is a one-time choice, not a setting |
| Paper size | Derive | Default from locale (Stripe precedent). Change it in the invoice's export menu ("A4 / Letter"); remember the choice |
| Number prefix, next number | Move | Click the number on a draft invoice. First invoice: editable in place (Cushion precedent). Later: a small "Numbering…" popover anchored to the number |
| Payment due after (days) | Move | Click the due date on the paper: presets 7 / 14 / 30 and a custom value (easy-invoice-pdf shows the same three presets [O]) |
| Default tax (on, name, rate) | Move | "+ Add tax" in the totals block. Never on by default |
| Default notes | Move | "+ Add note" on the paper |
| Theme | Keep, visible | Settings sheet |
| Show seconds | Keep, behind disclosure | Settings sheet, "More"; or on the board's own "⋯" menu, since it is a view option of the board |
| Shortcut on/off | Keep, behind disclosure | Settings sheet, "More" (needed for WCAG 2.1.4, doc 03) |
| Weeks start on | Derive, keep behind disclosure | Default from locale; override under "More". (`Intl.Locale` week info support across browsers: **not verified**; fall back to Monday) |
| Backup and restore | Keep, visible | Settings sheet. This is the one setting with a safety role, so it stays on the first level |
| About / version | Keep | One muted line at the foot |

For terms that move to the invoice (tax, due days, note), the defaulting rule that needs no settings screen
is **precedent**: a new invoice starts with the terms of this client's most recent invoice, otherwise of the
user's most recent invoice, otherwise none. This is my proposal, not an observed pattern; it needs a design
review because it changes behaviour silently between clients.

---

## 5. D — The sender's identity on an invoice

### 5.1 What tools ask for

| Tool | Sender fields | Required | Optional / hidden | When asked | Evidence |
|---|---|---|---|---|---|
| **invoice-generator.com** | **One multi-line text box**, placeholder "Who is this from?". A logo drop area ("+ Add Your Logo") | The box is marked required in the DOM | "Ship To" is marked "(optional)". Notes and Terms are visible free-text boxes. Tax is visible; "+ Discount" and "+ Shipping" reveal rows. Every printed label (Bill To, Date, Payment Terms, Due Date, PO Number, Notes, Terms, Tax …) is itself an editable input. Currency and types sit in a collapsed "Invoice Settings" block | On the invoice, every time; no profile needed | [O] |
| **react-invoice-generator** (MIT) | Company, name, address line, city/state/zip line, country, logo: separate one-line inputs placed on the paper | None; all start empty | Notes and Terms blocks are pre-filled with example text | On the paper | [O]; [S] `src/data/initialData.ts`, `src/components/InvoicePage.tsx` |
| **easy-invoice-pdf** (AGPL-3.0 per doc 02) | Name; address (one field up to 500 characters) | Name and address | Tax number with a user-editable label (default "VAT no"); email; account number; SWIFT/BIC; notes. Each has its own show-in-PDF switch and most have editable labels. Sellers are saved in browser storage and picked from a list | In a form beside a live PDF preview; "New Seller" opens a dialog | [O] easyinvoicepdf.com; [S] `src/app/schema/index.ts` (`sellerSchema`) |
| **invoify** (MIT) | Name, address, zip code, city, country, email, phone | **All seven**, with minimum lengths | "Add custom input" key/value pairs for anything else (for example a tax number). Bank name, account name and account number are a separate required section | Step 1 of a five-step wizard | [S] `lib/schemas.ts`, `app/components/invoice/form/sections/BillFromSection.tsx` |
| **Invoice Ninja** | Company details: name, ID number, VAT number, website, email, phone, size, industry, classification (includes "individual"); address in six parts; logo; defaults (payment terms, terms, footer); custom fields | Not stated in docs or source I read | Size and industry are for the owner's reference only | In Settings, before or after the first invoice | [S] `src/pages/settings/company/components/Details.tsx`; [R] invoiceninja.github.io/docs/user-guide/basic-settings |
| **Stripe Invoicing** | Public business information: business name, support email, support address and phone, website | Not stated | Tax IDs (added in invoice settings, chosen per invoice); a footer meant for legally required text such as a registration number; a memo; up to four custom header fields | Account setup. The name is frozen on each invoice at finalisation | [R] docs.stripe.com/invoicing/customize |
| **Zoho Invoice** | Organisation name, logo, industry, location; address; contact email, website; currency, fiscal year, language, time zone, date format | Marked with an asterisk; which ones: not readable from the page | Company ID, Tax ID and custom fields print only if added to the address format | Mostly filled from sign-up answers | [R] zoho.com/in/invoice/help/settings/organization-settings.md |
| **FreshBooks** | Business profile ("Basic Information") | Not verified | — | Settings, or from inside the document since January 2023 | [R] freshbooks.com/blog/product-updates-2023; [X] support article 360002789691 |
| **Wave** | Business name, address, contact details, logo; invoice title and summary. A trading name can go in the summary or notes | Not verified | — | From the invoice page or profile settings | [X] support.waveapps.com |
| **Bonsai** | Account: business name, address, default currency. Invoice defaults: late fees, tax rate, due dates, VAT/Tax ID, default client note | Not verified | — | Account and invoice settings | [X] help.hellobonsai.com (403 on direct fetch) |
| **Cushion** | Sender fields are not described on its invoicing page | — | — | — | [R] cushionapp.com/support/invoicing |
| **Harvest** | **Not verified** (help centre 403) | — | — | — | — |

Pattern [I]: the tools built for *anyone to make one invoice now* (invoice-generator.com,
react-invoice-generator) ask for a free block on the paper. The tools built as *accounts* (Stripe, Zoho,
Invoice Ninja) ask for a structured company profile because they also send email, calculate tax and report.
Tocktivity is local, has no email and no tax engine, so it is in the first group.

### 5.2 General reality check (not legal advice)

What an invoice must contain depends on the country and on whether the sender is registered for VAT or a
similar tax. Stripe's own documentation says the same and tells users to check [R]. Two public references:

- **UK government guidance** lists: a unique identification number; the seller's name, address and contact
  information; the customer's name and address; a clear description of what is charged; the supply date; the
  invoice date; the amounts; VAT if applicable; the total. A sole trader must also show their own name and
  any business name used, and, if using a business name, an address where legal documents can be delivered.
  VAT-registered parties must use VAT invoices, which carry more. [R]
  gov.uk/invoicing-and-taking-payment-from-customers/invoices-what-they-must-include
- **EU VAT rules** distinguish full and simplified invoices. A full VAT invoice includes, among other things,
  the issue date, a sequential number, the supplier's VAT identification number, both parties' names and
  addresses, a description, and the VAT rate and amount. National rules add detail. [R, and X for the
  Directive's Article 226] taxation-customs.ec.europa.eu/taxation/vat/vat-businesses/invoicing_en. The fetch
  tool's summary of that page's table was internally inconsistent, so check the page before relying on any
  single row.
- United States: I did not verify any federal format requirement. **Not verified.**

Consequences for the model [I]:

- A **name** and a way to **reach or locate** the sender (address or contact) are the common floor. A person's
  own name is a valid sender name; no company is needed.
- A **tax ID** matters exactly when tax is charged, so its prompt belongs beside the tax line.
- A **registration or legal line** is jurisdiction-specific; a free footer or note covers it (Stripe's footer
  exists for this).
- Tocktivity already has the unique sequential number, both dates, the period on each line and totals.
- The app should not claim an invoice is compliant. It can make the usual parts easy and leave free text for
  the rest.

### 5.3 The true minimum

**One required thing: a name. One free multi-line block holds everything else.** That is invoice-generator's
model with one refinement: the first line is the name, so the app can print it with emphasis and use it in
file names, while the user still types a single block.

---

## 6. E — De-forming: patterns, exemplars, failure modes

| # | Pattern | Who does it well | How it is built | Where it fails |
|---|---|---|---|---|
| 1 | **Edit on the paper** (the document is the form) | react-invoice-generator: every text on the page is an input with no visible box; 45 controls and no separate form [O]. invoice-generator.com: a paper-shaped form with visible boxes, including editable labels [O]. FreshBooks and Wave: business details editable from the document [R, X] | Inputs styled as the printed text; a transparent dotted border that shows on hover or focus (react-invoice-generator's computed border is 1 px dotted transparent at rest [O]) | **Accessibility:** react-invoice-generator has zero `<label>` elements [O]; names come only from placeholders, which vanish once filled. Every on-paper field needs a real accessible name. **Discoverability:** borderless text does not look editable; touch has no hover to reveal it. Empty fields must show a visible placeholder or "+ Add" chip. **Phone:** a scaled A4 page is unreadable and untappable at 380 px; the paper must reflow to one column for editing and only the PDF is A4. **Fidelity:** the screen paper and the PDF are two renderers and drift (this repo already needed a fix to make them match, commit 556fe8f). **Computed values** (amounts, totals) look like text beside editable text; clicking them should explain, not do nothing |
| 2 | **Form beside a live preview** (the alternative to 1) | Stripe invoice editor [R]; easy-invoice-pdf: left form with 61 inputs, right PDF viewer [O]; invoify wizard [S] | Structured form, debounced render | It is still a form, and on a phone the preview drops below the fold. It is the right choice when fields are many and structured; Tocktivity's are few |
| 3 | **"+ Add …" reveal** (optional parts are absent until asked for) | invoice-generator.com: "+ Discount", "+ Shipping", "+ Line Item" [O]. invoify: discount, tax and shipping were three always-visible switches and were changed to add-actions, each removable again; the source comment calls it progressive disclosure [S, `app/components/invoice/form/Charges.tsx`]. easy-invoice-pdf: a dashed pill component used for "Add discount", "Custom column", "QR code"; an added card takes the pill's place and pills stay last in the row [S, `add-pill-button.tsx`; O] | A button that swaps itself for the field and focuses it; a remove control on the revealed field | Too many pills become a hidden menu (easy-invoice-pdf is near that point). Anything most users need must not be behind a pill. The revealed field must be removable and keyboard reachable. State must persist, or the user re-adds it on every invoice |
| 4 | **Click-to-edit cells in a row** | solidtime: description and duration are inputs in the row; project, tags and time range are dropdowns anchored to their cell; billable is a toggle [S]. Things: the to-do opens in place and rarely used fields stay in a corner [R] | Each cell is a control with its own popover; changes save on commit | Accidental edits with no undo. Small targets on touch (WCAG 2.5.8: 24 px minimum; doc 03 asks for 44 px). A row with six live controls is six tab stops; use one tab stop per row and arrow keys inside (doc 03 section I). Invoiced (locked) rows must look different from editable ones |
| 5 | **Popover anchored to the thing** | Linear: the command menu opens next to the clicked property [R]. Stripe: "Item options" under each line [R] | A popover or small menu positioned at the element, focus moved inside, Escape returns focus | On a phone it must become a bottom sheet. Hover-triggered popovers break WCAG 1.4.13 unless dismissible, hoverable and persistent [R, w3.org Understanding 1.4.13]; trigger on click. Popover inside a panel inside a sheet is too deep |
| 6 | **Defaults instead of questions** | Stripe: page size from locale, automatic numbering [R]. Cushion: auto-increment after the first number [R] | Derive, show the result on the object, allow change in place | A wrong silent default on a legal or money field. Never default tax on. Show every derived value where it prints |
| 7 | **Context menu on the object** | solidtime rows: right-click offers Continue, Edit, Duplicate and more [S]. Super Productivity: right-click on the list background for project settings; long-press on a bottom-bar slot re-binds it [S] | Native-feeling menu on right-click or long-press | Invisible. Long-press collides with scrolling and text selection on touch. Always pair with a visible "⋯" that opens the same menu (solidtime does) |
| 8 | **Command menu / type-to-act** | Linear (Cmd/Ctrl+K, two-key jumps) [R]; Raycast (Enter = primary action, Cmd+K = all actions with shortcuts shown) [X]; solidtime (palette with a visible search button on desktop and mobile) [S]; Things (type anywhere to jump) [R]; Super Productivity (settings search, shortcuts dialog) [O, S] | One input that searches destinations, objects and actions | Invisible to newcomers and useless on touch unless there is a button for it. Single-key shortcuts need an off switch (WCAG 2.1.4). With only five areas a separate palette is poor value; reuse an input the user already has |
| 9 | **Save as you go, with undo** | Tocktivity's own preferences already do this [S, this repo]. Apple's guidance favours changing options in place [R] | Commit on blur or Enter; toast with Undo for destructive or bulk changes | Half-typed values committed on blur; validation errors with no obvious "submit" moment. Needs inline errors beside the field and a visible saved state |

---

## 7. F — Open-source notes: how the relevant components are structured

Ideas only. Nothing here should be copied as code. AGPL and GPL projects must not be copied into
Tocktivity at all; Invoice Ninja's React UI is under the Elastic License 2.0, which is source-available and
not an open-source licence.

**Super Productivity** — MIT — github.com/super-productivity/super-productivity (branch `master`)

- *Shell.* `src/app/app.component.html` is three siblings in one flex container: `<magic-side-nav>`, a
  `<main>` holding a `<right-panel>` that wraps the header and the router outlet, and `<mobile-bottom-nav>`
  rendered only when a layout signal says so. The bottom bar is not a restyled sidebar; it is a separate
  component with its own five slots.
- *Breakpoint as state.* `core-ui/layout/layout.service.ts` turns a media query (under 600 px) into a signal
  (`isShowMobileBottomNav`) that templates read, instead of duplicating CSS breakpoints in each component.
- *Rail.* `core-ui/magic-side-nav/magic-side-nav.component.ts` has a collapsed width constant of 56, a mobile
  overlay width of 300, drag-to-resize that snaps into compact mode, and it stores expanded/compact and the
  width in local storage. Navigation items are data (`magic-nav-config.service.ts`) with types such as
  route, tree, menu, action and separator, rendered by one list component.
- *Settings.* `pages/config-page/config-page.component.html` is a search field, a tab group and, per tab, a
  loop over section configs. Each section (`features/config/config-section/`) is a collapsible with a help
  toggle; fields come from declarative form configs in `features/config/form-cfgs/*.const.ts`.
  `settings-search.util.ts` builds a search index from those same configs, so a result knows its tab, the
  section to expand and the element to scroll to.
- *Observed:* 260 px sidebar and 51 px header at 1024 px; 56 px header and 56 px bottom bar at 380 px.

**solidtime** — AGPL-3.0 — github.com/solidtime-io/solidtime (branch `main`)

- *Shell.* `resources/js/Layouts/AppLayout.vue`: a fixed sidebar and a main column that is a full-height
  scroll container. The same sidebar element becomes the mobile drawer by toggling a transform; a teleported
  backdrop closes it. The command palette provider is mounted once in the layout.
- *Timer in chrome.* `Components/CurrentSidebarTimer.vue`: a label, the running time and a start/stop button,
  about 60 px tall (computed from its spacing classes, not measured), always in the sidebar.
- *Rows.* `packages/ui/src/TimeEntry/TimeEntryRow.vue` contains two layouts in one component, chosen by
  container-query classes, and wraps the row in a context-menu trigger. Each editable cell is its own
  component (`TimeEntryDescriptionInput`, `TimeEntryRowDurationInput`, `TimeEntryRangeSelector`,
  `TimeTrackerProjectTaskDropdown`).
- *Settings.* `Pages/Teams/Show.vue` stacks independent small form sections separated by a border component.
  Simple, but it is the "long form page" look Tocktivity wants to leave.

**Kimai** — AGPL-3.0 — github.com/kimai/kimai (branch `main`)

- `templates/base.html.twig` extends a Tabler layout and injects, into the top bar, a running-record control
  (`partials/ticktack.html.twig`) and a recent-activities button that loads a modal.
- `assets/js/plugins/KimaiActiveRecords.js` updates every element carrying a start timestamp once per tick
  (one shared updater for the whole page, including list rows), sets the document title to the first running
  duration, and swaps the favicon when something is running.

**Traggo** — GPL-3.0 — github.com/traggo/server (branch `master`)

- `ui/src/timespan/DailyPage.tsx` is the whole home screen: start input, active timers, finished entries.
- `ui/src/setting/SettingsPage.tsx`: four native selects that save on change. No sections, no save button.

**ActivityWatch web UI** — MPL-2.0 — github.com/ActivityWatch/aw-webui (branch `master`)

- `src/views/Stopwatch.vue` + `src/components/StopwatchEntry.vue`: several timers can run at once; one shared
  `now` value is passed to every row, so there is a single clock for the list.
- `src/views/settings/Settings.vue`: groups are data (id, label, help, component list); the URL selects the
  group, so each settings group is linkable.

**Invoice Ninja React UI** — Elastic License 2.0 — github.com/invoiceninja/ui (branch `main`)

- `src/components/layouts/Default.tsx` chooses between a 256 px sidebar and a 64 px mini sidebar from a
  per-user setting and renders a separate mobile sidebar.
- Company details are split across tabs (`useCompanyDetailsTabs.tsx`), which is the opposite of what a solo
  freelancer needs.

**Simple invoice generators**

- `tuanpham-dev/react-invoice-generator` — MIT. One `InvoicePage` component renders the same tree twice:
  as editable inputs on screen and as PDF primitives for export (its `Editable*` components take a `pdfMode`
  flag). That is one way to stop the screen and the PDF drifting apart.
- `al1abb/invoify` — MIT. A five-step wizard; sender schema with seven required fields; optional charges as
  add-actions.
- `VladSez/easy-invoice-pdf` — AGPL-3.0 (per doc 02). Seller schema with per-field visibility flags and
  editable labels; a reusable dashed "add" pill.

---

## 8. Recommendations for Tocktivity

All of section 8 is **[I]**: my recommendations, to be tested in mock-ups before anything is built.

### 8.1 Shell: the adaptive rail, with the board docked on very wide windows

**Choose pattern 2 (adaptive rail). Add pattern 4's docked board as a later step. Use pattern 3 only for the
pop-out.**

| Window | Chrome | Cost |
|---|---|---|
| Wide (≥ 720 px) | A left rail about 56 px wide: four icons with small labels (Timers, History, Invoices, Clients); at the foot a gear. No top bar, no wordmark | 0 px of height (today 56) |
| Compact (< 720 px): narrow desktop window and phone | One bottom bar with the same four items. No top bar | About 56 px (today about 104) |
| Very wide (≥ ~1200 px), later step | The board stays as a left column (about 380 px) while History, Invoices or Clients fill the rest | 0 px |

Why this one:

1. **It removes a bar at every size and adds none.** It is the largest visible change toward "application" for
   the least new behaviour. The routes, lazy loading and deep links stay as they are.
2. **It matches how the 380 px window is classified.** Platform guidance sizes navigation by window, not by
   device; a 380 px desktop window is compact and gets the compact layout. One compact design serves both the
   side window and the phone.
3. **It has a working open-source precedent** whose numbers we measured (Super Productivity: 56 px rail,
   56 px bottom bar).
4. **It leaves room to grow into pattern 4**, which is the only pattern that solves "I cannot see my timers
   while I am in History or building an invoice". Build the board row with container queries now so docking
   needs no rewrite.

What goes with it:

- **Settings stops being a destination.** The gear opens a sheet: a dialog on wide windows, a bottom sheet on
  compact ones. On compact windows the gear sits at the right end of each view's own header row (the row
  that already carries the view's total or primary action), not in the bottom bar.
- **Running state is in the chrome.** On areas other than Timers, the rail's Timers item (and the bottom
  bar's) shows the count and, when exactly one timer runs, its elapsed time. Clicking it opens the board;
  a long-press or secondary click offers "Pause all". Keep the running time in the tab title (doc 03).
- **The window does not scroll; panes do.** Make the shell a fixed-height grid so the bar and the start field
  cannot scroll away.
- **No page headings that repeat the navigation.** The rail already says where you are. A view's first row
  should be its working controls (start field, filter line, "New invoice").

Risks to check in mock-ups: icon recognisability for History vs Invoices (keep the text labels under the
icons); whether a bottom bar in a narrow desktop window feels odd to the owner (the alternative is a 48 px
rail at all widths, which costs 13% of 380 px); focus order with the rail before the content.

### 8.2 Minimal Settings

A sheet about 420 px wide. No Save buttons; everything applies at once.

**Shown by default (three things):**

1. **Appearance** — System / Light / Dark.
2. **Backup** — one status line (last backup, changes since) and "Download backup". "Restore from a backup…"
   as a quiet second action. The storage-persistence sentence appears only when the browser has *not*
   agreed to keep data.
3. **Your details on invoices** — one row showing the name, or "Not set yet", that opens the same on-paper
   editor used on invoices (section 8.3). There is no second form.

**Behind one disclosure, "More options":**

- Show seconds on running timers.
- Keyboard shortcuts on/off (with a link that lists them).
- Week starts on (pre-set from locale).
- Paper size (pre-set from locale; also changeable from an invoice's export menu).
- Invoice numbering: prefix and next number (also reachable by clicking the number on a draft).

**Foot:** version, one muted line.

**Removed from Settings entirely:** business name and the five other identity fields, currency, payment
terms, default tax, default notes. They move onto the invoice and the rate field as described in 4.3.
The Issue dialog must never send the user to Settings; whatever it needs is fixed on the paper in front of
them.

This is two disclosure levels (sheet, then "More options"), which is the limit the NN/g guidance supports.

### 8.3 "Your details on invoices": the minimal model

**Data.**

| Field | Shape | Required | Default visibility |
|---|---|---|---|
| **From** | One multi-line text block. The first line is the name and prints with emphasis; the following lines print as typed (address, email, phone, anything) | First line required **to issue**; never required to draft or preview | Always on the paper |
| **Tax ID** | One line with an editable label (default taken from the tax name, for example "VAT no") | No | Absent until "+ Add tax ID"; the app offers it when the user adds tax to an invoice |
| **Payment details** | One multi-line text block | No | Absent until "+ Add payment details" under the totals |
| **Logo** | — | — | Not now. Nobody asked; it adds layout and storage work |

**Behaviour.**

1. **Asked on the first invoice, on the paper.** The From block shows a placeholder where the name will
   print ("Your name") and a second muted line ("Address, email — anything your client needs"). Clicking it
   edits in place. No dialog, no trip to Settings.
2. **Identity is global; issued invoices are frozen.** Editing the From block on any draft updates the
   profile for future drafts and other open drafts. Issued invoices keep the snapshot they were issued with
   (the app already promises this; Stripe does the same with the business name). Say so once, in a line
   under the block while it is being edited. This avoids Wave's hazard, where one edit changes past invoices.
3. **Terms are per invoice and start from precedent** (section 4.3): tax, due days and note are copied from
   the client's last invoice, shown on the paper, and removable.
4. **A person's own name is enough.** No "business name" wording anywhere. The placeholder is "Your name".
5. **No compliance claims.** A short help line may say that requirements differ by country and that the
   block is free text for whatever applies.

**Migration from today's six fields:** name, line under name, address and email join into the From block in
that order; tax ID becomes the optional tax ID line; payment instructions become the payment block.

### 8.4 The five highest-value de-forming moves

Ordered by how much "form" each removes for the effort.

1. **Make the invoice paper the editor for everything that prints.** From block, number, dates, due terms,
   line descriptions, tax, discount, notes and payment details are edited where they appear, with "+ Add
   tax", "+ Add discount", "+ Add note" and "+ Add payment details" in place of today's always-visible side
   form. Keep one small side strip only for things that do not print (status, Issue, Download). Conditions:
   real accessible names on every on-paper field; a reflowed single-column "paper" under ~720 px; one shared
   layout description feeding both the screen paper and the PDF so they cannot drift.
2. **Delete the two Settings forms** by doing 8.2 and 8.3. This removes about fifteen labelled inputs and two
   Save buttons from the app, and it removes the "Open Settings" detour from issuing.
3. **Let the timer row and the history row be their own editors.** Click the description to type; click the
   duration to adjust; click "Client · Project" to re-pick with the same combobox as the start field. The
   side panel remains only for what cannot fit in a row (pause segments, a rate override, delete). On compact
   windows the row expands downward instead of opening a panel. One tab stop per row, arrows between rows.
4. **Turn Clients into a list you act on, not a list that opens a seven-field form.** Show name, colour dot
   and rate on the row, each editable in place; "+ Add project" as an inline row under the client; contact,
   billing address and notes appear only as "+ Add" items inside the opened client. The billing address is
   better asked on the first invoice for that client, in the Bill-to block on the paper, where it is needed.
5. **Promote the start field to the one input for everything.** It already finds and creates clients and
   projects. Let it also match the five areas and a handful of actions ("History", "Invoice Acme", "Pause
   all", "Download backup"), with a visible button to open it and `/` or Ctrl/Cmd+K as shortcuts. That gives
   a command menu without a second component, a touch entry point, and no new concept for the user.

Do not do: a settings search (we will have too few settings to need one), hover-only edit affordances,
long-press-only actions, or a wizard for the first invoice.

---

## 9. Not verified / open questions

- The shells of Clockify, Harvest (2026 navigation), Timery, Timing, Timemator, Session, Daily, Hours and
  EARLY. A person with accounts or the installed apps should capture screenshots if these matter.
- Toggl's mini timer dimensions and its current Windows behaviour (community posts describe a disputed
  redesign; I did not confirm the present state).
- Whether any invoicing product copies terms from the client's previous invoice (the "precedent" rule in 4.3
  is my proposal).
- Browser support for locale week information, and the right locale-to-paper-size and locale-to-currency
  mapping.
- Whether Ctrl/Cmd+K conflicts with browser shortcuts in the browsers Tocktivity supports.
- US invoice content rules. The EU table should be re-read at the source before anyone quotes it.
- solidtime's Tailwind breakpoint values and Traggo's app-bar height were taken from framework defaults, not
  measured.

## 10. Sources

Open-source files read (GitHub, default branches, 13–14 Dec 2026):

- github.com/super-productivity/super-productivity — `src/app/app.component.html`;
  `src/app/core-ui/magic-side-nav/` (`magic-side-nav.component.html|ts|scss`, `magic-nav-config.service.ts`);
  `src/app/core-ui/mobile-bottom-nav/mobile-bottom-nav.component.html`;
  `src/app/core-ui/layout/layout.service.ts`; `src/app/pages/config-page/config-page.component.html`;
  `src/app/features/config/` (`config-section/config-section.component.html`,
  `global-config-form-config.const.ts`, `settings-search.util.ts`, `form-cfgs/time-tracking-form.const.ts`);
  `LICENSE`
- github.com/solidtime-io/solidtime — `resources/js/Layouts/AppLayout.vue`;
  `resources/js/Components/CurrentSidebarTimer.vue`, `TimeTracker.vue`; `resources/js/Pages/Time.vue`,
  `Pages/Teams/Show.vue`; `resources/js/packages/ui/src/TimeEntry/TimeEntryRow.vue`; `LICENSE.md`
- github.com/kimai/kimai — `templates/base.html.twig`; `templates/partials/ticktack.html.twig`,
  `recent-activities.html.twig`; `templates/user/preferences.html.twig`;
  `assets/js/plugins/KimaiActiveRecords.js`; `LICENSE`
- github.com/traggo/server — `ui/src/common/Page.tsx`; `ui/src/Router.tsx`; `ui/src/timespan/DailyPage.tsx`,
  `ActiveTrackers.tsx`, `Tracker.tsx`, `TimeSpan.tsx`; `ui/src/setting/SettingsPage.tsx`; `LICENSE`
- github.com/ActivityWatch/aw-webui — `src/components/Header.vue`, `StopwatchEntry.vue`;
  `src/views/Stopwatch.vue`; `src/views/settings/Settings.vue`; `LICENSE.txt`
- github.com/invoiceninja/ui — `src/components/layouts/Default.tsx`;
  `src/pages/settings/company/components/Details.tsx`;
  `src/pages/settings/company/common/hooks/useCompanyDetailsTabs.tsx`; `LICENSE`
- github.com/tuanpham-dev/react-invoice-generator — `src/components/InvoicePage.tsx`;
  `src/data/initialData.ts`; `LICENSE`
- github.com/al1abb/invoify — `lib/schemas.ts`; `app/components/invoice/InvoiceForm.tsx`;
  `app/components/invoice/form/Charges.tsx`; `app/components/invoice/form/sections/BillFromSection.tsx`
- github.com/VladSez/easy-invoice-pdf — `src/app/schema/index.ts`;
  `src/app/(main)/(app)/components/invoice-form/sections/seller-information.tsx`;
  `…/sections/components/add-pill-button.tsx`

Pages observed in a browser:

- https://invoice-generator.com
- https://app.super-productivity.com (Today view at 1024 px and 380 px; `#/config`)
- https://tuanpham-dev.github.io/react-invoice-generator/
- https://easyinvoicepdf.com

Pages read through a fetch tool:

- https://docs.toggl.com/toggl-2-0-desktop-app
- https://support.toggl.com/toggl-track-desktop-app-for-windows
- https://support.toggl.com/the-timer-page
- https://timeryapp.com · https://timemator.com · https://dailytimetracking.com · https://www.stayinsession.com
- https://timingapp.com · https://hourstimelord.com · https://www.tyme-app.com/en/faq/
- https://culturedcode.com/things/features/
- https://linear.app/enablement/guides/navigating-linear
- https://linear.app/changelog/2019-10-07-contextual-command-menu
- https://docs.stripe.com/invoicing/customize · https://docs.stripe.com/invoicing/dashboard
- https://cushionapp.com/support/invoicing
- https://www.zoho.com/in/invoice/help/settings/organization-settings.md
- https://invoiceninja.github.io/docs/user-guide/basic-settings
- https://www.freshbooks.com/blog/product-updates-2023
- https://time-to-decimal-org.pages.dev/multiple-stopwatches
- https://apps.apple.com/app/id973421278
- https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation
- https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes
- https://developer.apple.com/design/human-interface-guidelines/settings (via Apple's JSON for that page)
- https://developer.apple.com/design/human-interface-guidelines/tab-bars (same)
- https://www.nngroup.com/articles/progressive-disclosure/
- https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html
- https://www.gov.uk/invoicing-and-taking-payment-from-customers/invoices-what-they-must-include
- https://taxation-customs.ec.europa.eu/taxation/vat/vat-businesses/invoicing_en

Search-engine extracts only (page not opened):

- https://docs.toggl.com/toggl-2.0-end-user-guide
- https://clockify.me/help/getting-started/clockify_basics/introduction-to-clockify
- https://support.getharvest.com/hc/articles/44165229587469-Navigating-Harvest
- https://support.waveapps.com/hc/en-us/articles/208621656-Create-an-invoice
- https://support.waveapps.com/hc/en-us/articles/208624326-Edit-your-business-information
- https://support.freshbooks.com/hc/en-us/articles/360002789691
- https://help.hellobonsai.com/en/articles/3161415-how-to-add-or-update-default-information-on-invoices-late-fees-tax-rate-etc
- https://manual.raycast.com/action-panel
- https://linear.app/docs/peek
