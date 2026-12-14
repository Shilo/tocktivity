Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), acting as design researcher, 13–14 December 2026.

# Why Klocked and Pomofocus feel like small applications, not websites with forms

**Question.** The owner says Tocktivity "works well" but feels like a website with forms. They point at Klocked
("I love how simple and small it feels") and Pomofocus as the feel to aim for. This report explains *why* those
two feel small and app-like, in terms a designer can act on.

**Relation to earlier research.** Round 1 already recorded the Klocked row anatomy, its colours and contrast
problems (`03-ux-and-invoice-design.md` §A), Pomofocus's colours, digit size and tab title (same file), and
the market position of both (`01-market-landscape.md` §3.2, §6.1). This report does not repeat those details.
It adds what was missing: the full inventory of each surface, the exact disclosure mechanisms (what is a modal,
a menu, a popup window, an inline expansion), the settings and report dialogs, the running-state behaviour,
the narrow-window behaviour, and the principles that follow.

**Evidence labels.** **Observed**: I inspected the live page in the built-in browser (viewport 1024 × 768
unless stated) on 13–14 Dec 2026, including computed sizes and styles. **Source**: read from the site's own
HTML or JavaScript bundle (public files served to every visitor). **Read**: taken from a third-party page,
with URL. **Inferred**: my reasoning. **Unverified**: I could not confirm it. I installed nothing,
downloaded no installer (for Klocked I sent a `HEAD` request only), created no account and submitted no form.
On Pomofocus I opened menus and dialogs, opened the Add Task editor and cancelled it, and started and paused
the timer for a few seconds.

---

## 1. What each app is

### 1.1 Klocked

| Fact | Status and source |
|---|---|
| Tagline: parallel stopwatches for consultants who bill by the hour, copying entries into a PSA tool | Observed, https://klocked.app/ |
| Platform: **Windows desktop app**. One installer, `klocked-setup.exe`. "macOS coming soon" | Observed, same page |
| Version shown: v1.0.0. Footer claims "MIT licensed" | Observed; licence **unverified** (see below) |
| Installer size 76,472,998 bytes (≈73 MiB), served from Netlify | Observed via `HEAD` request only |
| Probably an Electron-style app (bundled browser engine) because of that size | **Inferred, unverified** |
| Free: up to 3 timers, Midnight theme, "Pause all". Pro: $12 one-time for unlimited timers, 10 themes, end-of-day registration view, keyboard shortcuts, licence key | Observed, pricing section |
| Fully offline, no account, no sync | Observed, feature card "Always offline" |
| Pro is sold through a Lemon Squeezy checkout titled "Klocked Pro License"; the checkout has no product description | Read, klocked.lemonsqueezy.com checkout page (read only) |
| The installer is unsigned; the page tells users to click through the SmartScreen warning | Observed |

**What I looked for and did not find.**
- The whole site is one HTML file (887 lines). `robots.txt`, `sitemap.xml`, `/privacy`, `/changelog`,
  `/blog`, `/docs`, `/faq` and `/manifest.json` all return 404. The footer's Privacy and GitHub links point
  to `#`.
- I found no changelog, docs, FAQ, blog, screenshots of the real app, or demo video.
- The Wayback Machine has only 2021–2023 captures that are redirects, apparently from an earlier owner of the
  domain.
- GitHub search found one repository named `Klocked` with the description "Time tracking for consultants".
  It was created 2026-04-13, is empty (size 0) and has no licence file. I cannot confirm it belongs to the same
  author. **The MIT claim is therefore unverified, and no source code is public.**
- Web searches (standard and extended) return nothing for Klocked. Product Hunt returns 403 to automated
  requests, so whether it is listed there is **unverified**. I found no Microsoft Store listing.

**Consequence.** Everything below about Klocked's interface comes from **the HTML mock of its window on the
landing page**, not from the running app. The mock shows macOS traffic-light buttons although the app is
Windows-only, so it is a stylised picture, not a screenshot. Treat it as the author's *intended* feel.

### 1.2 Pomofocus

| Fact | Status and source |
|---|---|
| A customisable Pomodoro timer that runs in desktop and mobile browsers | Observed, https://pomofocus.io/ |
| Made by Yuya Uzu; "©Pomofocus 2019-2026. All Rights Reserved." Closed source | Observed, footer |
| Two URLs serve the same app. `/` is the app followed by a long SEO article, with an ad script loaded. `/app` (footer link "SIMPLE PAGE") is the app alone, exactly one viewport tall | Observed |
| Desktop builds offered: macOS 1.2.3 (`.dmg`), Windows 1.2.0 and Linux 1.2.0 (`.zip`), unsigned | Observed, download section (not downloaded) |
| Desktop builds are probably Electron (the bundle contains an `electron-google-login` route) | Source, main bundle; **inferred** |
| Built with React, Redux-style slices, styled-components, a few Tailwind utilities, Sentry | Source, bundle and class names |
| Free features: estimated finish time, templates (3), visual reports, custom settings | Observed, page text |
| Premium: projects, yearly reports, CSV download of history, unlimited templates, Todoist, webhooks, no ads | Observed, page text |
| Tasks are kept in the browser when signed out; reports need sign-in | Observed (Report says so); Read, Product Hunt thread |
| Launched on Product Hunt in 2019, about 101 upvotes. Commenters praised the minimal design | Read, https://www.producthunt.com/posts/pomofocus-io |

**Open-source clones (structure only, no code taken).**
- `usmansbk/usman-pomofocus-clone`: 104 stars, **no licence**. Its components are `Header`, `Timer`,
  `Progress`, `Modal`, `Settings`, `Report/{Summary,Detail}`, `Menu`, `Switch`, `Slider`, `Select`, plus
  one `timerSlice`. That is one screen, one modal component and a handful of form atoms.
- `bermarte/pomofocus` and `razvanbrb/Pomofocus`: MIT, 10 stars each, vanilla JS study projects. Nothing
  beyond what the live app shows.
- The real Pomofocus code (public bundle, not open source) keeps a **single `visibleModal` slot** in global
  state. Only one layer can be open at a time. 22 modal identifiers exist, among them `MODAL_CONFIG`,
  `MODAL_REPORT`, `MODAL_KEYBORAD_SHORTCUTS` (sic), `MODAL_TEMPLATE_SELECTION`, `MODAL_EDIT_POMODORO_CNT`,
  `MODAL_DOWNLOAD_REPORT` and `MODAL_WEBHOOK_FORM`. Every secondary feature is one of these layers. None is a
  route.

---

## 2. Anatomy of the main surface

### 2.1 Klocked: the window mock (as rendered: 560 × 351 px)

In order, top to bottom:

1. **Title bar**, 44 px: three window dots and the title "Klocked — Task Timer" in 12 px mono at low
   contrast. No logo, menu, toolbar, search, tabs or account.
2. **Timer rows**, each 530 × 65 px with a 6 px gap and a 14 px window inset. Left to right, every row has:
   - a 7 px colour dot (one colour per client);
   - the name "Client — Task" and, under it, a tiny uppercase state word (`running` / `paused` / `idle`);
   - the elapsed time, right-aligned, 20 px light mono with tabular figures;
   - **one 30 px round toggle**, solid accent with a pause glyph on the running row and a faint grey disc
     with a play glyph on the others;
   - a faint × to remove the timer.
3. **Share bar**: a 3 px line split into one segment per timer (63% / 28% / 9% in the mock), in the timer
   colours at falling opacity. It replaces a chart.
4. **Footer**, 45 px: "TOTAL TRACKED" in tiny mono, and the total in 15 px mono.

**Not on the surface:** an add-timer button, a text field, settings, theme picker, licence entry, history,
export, the end-of-day view, help, or any sentence. How a timer is created, named or recoloured is not
shown anywhere on the site (**unverified**; see §6).

**Smaller variant.** The theme previews (312 × 191 px) show an even barer row: dot, client name only, 14 px
time and a 24 px toggle. There is no state word and no ×. The running row is marked only by its tint and
the filled toggle.

**End-of-day view (Pro), mock 592 px wide.** A header reading "Registration entries" plus today's date. Then
one card per client: dot, client name, **decimal hours** (13 px mono), a two-line editable note
(`textarea`), and a pill button "Copy entry". There is nothing else: no date picker, totals table, filter or
export menu.

**Quirk to ignore.** In the hero mock, names render centred. The page's hero centring is inherited, so this is
a landing-page artefact rather than a design decision (inferred).

### 2.2 Pomofocus: `/app` (observed, 1024 × 768)

The column is about 620 px wide. The timer card inside it is 480 px. In order:

1. **Header strip**: the wordmark with a check icon on the left. On the right are four translucent buttons,
   each 32 px tall with a 13 px label: **Report** (85 px), **Setting** (86 px), **Sign In** (86 px), and a
   **⋮** button (34 px). A 1 px divider sits under the header.
2. **Timer card**, slightly lighter than the background:
   - a segmented mode control: **Pomodoro / Short Break / Long Break** (16 px, the current one bold on a
     darker chip);
   - **25:00** in 120 px bold;
   - **START**, 200 × 55 px, 22 px bold, white with text in the background colour, with a 6 px "key lip"
     shadow under it. It is the only solid white block on the screen.
3. **Session line**: "#1" (16 px light), then "Time to focus!" (18 px, weight 100). This is the only sentence
   on the surface. It reads "Time for a break!" in the break modes.
4. **Tasks header**: "Tasks" (18 px bold), a ⋮ button on the right, and a 2 px rule.
5. **Add Task**: a dashed-outline, full-width target with a ⊕ icon.
6. *(Source, bundle; shown only when tasks exist.)* A summary line under the list:
   `Pomos: n / m  Finish At: hh:mm (x h)`.

The whole page is ten controls on one colour field and does not scroll.

**Running state (observed after clicking START):**
- START becomes **PAUSE**. The button drops 6 px and loses its shadow, so it looks like a pressed key.
- A **skip** icon (⏭) appears to the right of the button. It exists only while the timer runs.
- A 3 px white progress line grows along the header divider.
- The tab title counts down ("24:57 - Time to focus!").
- Leaving the page while it runs triggers a "timer is still running" guard (source: a `beforeunload`
  handler).
- The START button's tooltip is "Press spacebar to start/pause", so the shortcut is taught on the control
  itself.

**Mode change (observed):** the entire background cross-fades over 0.5 s (red → blue for Long Break). The
title changes with it.

**Narrow window (observed at 300 × 640):**
- Header buttons collapse to **icon-only squares** and the wordmark collapses to the icon.
- Mode tabs shorten to **Pomo / Short / Long**.
- Nothing moves into a hamburger menu and nothing reflows into a different layout. Only the labels shrink.
- The CSS breakpoints in the bundle are 600 px and 400 px.

---

## 3. How advanced features are disclosed

### 3.1 Pomofocus (observed unless marked)

| Feature | Trigger | Mechanism |
|---|---|---|
| Settings | "Setting" button, or **S** | Centred **modal sheet**, 400 px wide, 8 px radius, white, scrolls inside itself. The page behind dims. One **OK** in a grey footer, × in the header. URL does not change |
| Report | "Report" button, or **R** | Wider modal (~600 px) with a segmented control **Summary / Detail / Ranking**. Summary: three stat tiles (hours focused, days accessed, day streak) and a Focus Hours chart with **Week / Month / Year🔒** and a "This Week ‹ ›" pager. Detail: a paged table (date, project/task, minutes). Signed out, each says it needs sign-in |
| CSV export | Inside Report (premium) | Its own modal (`MODAL_DOWNLOAD_REPORT`, source). Not visible signed out |
| Shortcuts | Header ⋮ → "Shortcuts" | Modal with three grouped tables: **Timer** (Space, 1, 2, 3), **On task form** (Ctrl+T/I/D/N/P), **General** (T add task, R report, S setting, Ctrl+W small window) |
| Account, premium | Header ⋮ → Login, Premium; "Sign In" button | Menu → modal |
| Bulk task actions | Tasks ⋮ | **Popover menu**: Clear finished tasks · Use Template · Import from Todoist🔒 · Clear act pomodoros · Hide tasks🔒 · (divider) · Clear all tasks |
| Add a task | "Add Task" target, or **T** | **Inline expansion** in the list, focus in the field. Contents: a large borderless input ("What are you working on?"), an *Est Pomodoros* number with ▲▼, the text links "+ Add Note" and "+ Add Project", and Cancel / Save in a grey footer. No dialog |
| Edit a task | Task's own ⋮ (source) | The **same inline card** in place of the row, adding an "Act /" count and a trash button (source, task-form chunk) |
| Small window | Setting → Theme → "Small Window: Open ↗", or **Ctrl+W** | `window.open('/app', 'Pomofocus', 'height=2000,width=10')` (source). A **separate, minimum-width popup window** running the same app, reused by name |
| Destructive or lossy actions | — | Browser-native `confirm()` dialogs: delete, clear all tasks, switching task resets the timer, closing an edited form "The change will be lost" (source) |
| Session counter "#1" | Click (inferred) | A modal to edit the count (`MODAL_EDIT_POMODORO_CNT`, source; not observed) |

**How the Setting sheet is grouped.** It is one column of rows, label on the left and control on the right.
Groups are separated by a thin rule and titled with a small grey uppercase heading plus a 12 px icon:

- **TIMER**:
  - *Time (minutes)*: three small number fields in one row (Pomodoro 25 / Short Break 5 / Long Break 15);
  - Auto Start Breaks (toggle);
  - Auto Start Pomodoros (toggle);
  - Long Break interval (number).
- **TASK**: Auto Check Tasks ⓘ (toggle); Check to Bottom ⓘ (toggle).
- **SOUND**:
  - Alarm Sound: a select ("Kitchen"), a volume slider and a repeat count;
  - Focus Sound: a select ("None") and a slider.
- **THEME**:
  - Color Themes: three colour swatches, one per mode;
  - Hour Format (select);
  - Dark Mode when running (toggle);
  - Small Window (Open ↗).
- **NOTIFICATION**: Reminder (Last / 0 min); Mobile Alarm ⓘ "+ Add this device".
- **REPORT**: Start of the week (select).
- **INTEGRATION**: Todoist ⓘ (Connect🔒); Webhook ⓘ (Add🔒).

Explanations live in **ⓘ** icons, not in helper paragraphs. Every row is one line. The sheet is about
1,870 px tall but shows as one 400 px column.

### 3.2 Klocked (from the site only)

- **Keyboard:** 1–9 toggle timers; Space pauses all. Shortcuts are a Pro feature.
- **Export:** "Copy entry" puts project, activity type, hours and note on the **clipboard** for pasting into
  a PSA tool. There is no file export.
- **End-of-day view:** exists (Pro) as a separate panel titled "Registration entries". **Whether it is a
  second window, a view swap or a panel is unverified.**
- **Themes and licence key:** exist. **Where they are reached is unverified.** No gear, menu or nav appears
  in any mock.
- **Inferred:** the main window shows nothing but timers. Every other function is either keyboard-driven or
  lives in a secondary view.

---

## 4. Why they feel small: 12 transferable principles

Each principle gives the evidence, then how it could apply to Tocktivity. The current Tocktivity shape, for
reference, is a header with five destinations (Timers, History, Clients, Invoices, Settings). Each is a
routed page with an `h1` page head, and entities are edited in side panels with their own `h2`.

**1. A fixed narrow column, the same width everywhere.**
- *Evidence:* Klocked's window is 560 px; its end-of-day view is 592 px. Pomofocus's card is 480 px inside a
  ~620 px column, and its Setting sheet is 400 px. Neither ever uses the full width of a large screen. Empty
  space around a small object reads as "a window", while a layout that stretches reads as "a page".
- *Apply:* give Timers, History and Settings one column of about 560–640 px, centred, at every viewport
  width. Only the invoice document gets more width (see §5).

**2. The surface is the app; everything else is a layer over it.**
- *Evidence:* Pomofocus has no routes for its features. Report, Setting, Shortcuts and templates are all
  modals in a single slot, and the URL stays `/app`. Klocked's window has no navigation at all.
- *Apply:* make Timers the permanent base. Open History, Clients and Settings as sheets or drawers *over*
  it, so running timers stay visible or one Escape away. Keep a hash per sheet so Back closes it (§5).

**3. One dominant control per screen and one control per object.**
- *Evidence:* On Pomofocus, START is the only solid white block (200 × 55 px), and everything else is
  translucent. In Klocked each row has exactly one 30 px toggle, and only the running row's toggle is filled.
- *Apply:* per timer row, show the play/pause toggle and nothing else that competes with it. Edit and delete
  should come from the row itself or an overflow menu. On the base screen, the only strong control is the
  start field or "+".

**4. State changes the object itself, not a label next to it.**
- *Evidence:* Pomofocus's button *presses down* (moves 6 px, loses its shadow) and swaps START/PAUSE. A skip
  icon appears only while running, a progress line grows, and the background changes hue with the mode.
  Klocked tints the running row and fills its toggle, while paused digits dim.
- *Apply:* show "running" with the row tint, the filled toggle and full-strength digits. Keep any text state
  word tiny and secondary. Reveal row actions that only make sense while running (for example "stop and
  save") only on running rows.

**5. No page headers and no descriptive paragraphs.**
- *Evidence:* Pomofocus's surface has one sentence ("Time to focus!"). Klocked's mock has none. Pomofocus
  explains settings with ⓘ icons, and its headings are one or two words in small grey capitals.
- *Apply:*
  - Remove page `h1` heads such as "History", "Clients" and "Settings"; a sheet title does that job.
  - Move helper text into ⓘ or `title` tooltips.
  - Write empty states as one line plus one action.
  - Name things with nouns ("Rate", "Due in"), not instructions.

**6. Create and edit in place.**
- *Evidence:* Pomofocus's Add Task expands *where the task will appear*, focused and ready to type. Editing
  turns the row into the same card. Klocked's end-of-day note is a textarea inside the client card, edited
  where it is read.
- *Apply:*
  - Turn a history entry or timer into an inline editor (description, client/project, times) instead of
    opening a separate "Edit time" panel with its own heading.
  - Use one card design for "new" and "edit".
  - Keep Cancel/Save small at the card's foot, with Enter and Escape working.

**7. Rare actions go behind one overflow menu per zone.**
- *Evidence:* Pomofocus has exactly two ⋮ menus. The header one holds account, premium and shortcuts. The
  Tasks one holds the six bulk operations, with the destructive one last after a divider.
- *Apply:* give each zone one ⋮ for its rare actions: History (export CSV, bulk move), Clients (show
  archived), Settings (backup and restore). Frequent actions stay visible; rare ones never take a permanent
  button.

**8. Settings is a short sheet of one-line rows, not a page of forms.**
- *Evidence:* Pomofocus's Setting is a 400 px sheet with seven icon-headed groups. Every row is
  label-left/control-right on one line, it uses toggles and small number fields, and one OK closes it.
- *Apply:* make Tocktivity's Settings a sheet with groups such as *Business*, *Invoices*, *Preferences*,
  *Data* and *About*, in one-line rows. Multi-line business details (address, payment text) can open their
  own small sub-sheet or expand in place, so the settings list itself stays scannable.

**9. Presence outside the surface.**
- *Evidence:* Pomofocus counts down in the tab title. It also offers a **Small Window**: a minimum-width popup
  of `/app` opened with `window.open` (Ctrl+W). Klocked *is* a small desktop window.
- *Apply:* Tocktivity already plans a tab title (round 1). Add a "small window" command that opens a
  timers-only view in a narrow popup. Check whether the Document Picture-in-Picture API is available
  (Chromium only; **not verified for our target browsers**) for an always-on-top variant. This is the
  cheapest way for a web app to *become* a small window.

**10. Single-key shortcuts, taught on the control.**
- *Evidence:* Pomofocus uses Space, 1–3, T, R and S. START's tooltip names Space, and there is a
  shortcuts sheet behind ⋮. Klocked uses 1–9 and Space.
- *Apply:*
  - 1–9 toggle timers; N or T starts a new one.
  - H, C and I open History, Clients and Invoices; comma or S opens Settings.
  - Escape closes the top layer.
  - Put each shortcut in its control's tooltip and list them all in one sheet.
  - Round 1's caveat stands: don't bind bare Space to "pause all" while a button has focus.

**11. Very few type sizes, families and colours.**
- *Evidence:* Klocked uses two families (a sans for names and a mono for numbers) and an accent only on the
  running row. Pomofocus uses one hue per mode and makes all text white at a few weights.
- *Apply:*
  - Cap the base surface at about four text sizes: digits, names, meta and the tiny caps label.
  - Use one accent, reserved for "running".
  - Use client colour only as the dot.

**12. A one-line summary replaces a dashboard.**
- *Evidence:* Klocked uses a 3 px share bar plus "TOTAL TRACKED" in the footer. Pomofocus shows
  "Pomos n/m · Finish At hh:mm" under the list. Both answer "how is today going?" without a report screen.
- *Apply:* put a footer on the Timers surface with today's total, the share bar by client and perhaps
  "unbilled this month". The full History and report views then become occasional, not daily.

**Two smaller observations that support these principles:**
- *Shrink labels, don't reflow.* At 300 px, Pomofocus turns labelled buttons into icons and shortens tab
  names. The layout never changes shape, which keeps the "same object" feeling on phones. Apply the same rule
  to the top bar instead of switching to a different mobile navigation pattern.
- *The app page has no scroll.* `/app` is exactly one viewport, and the marketing article lives on `/`. Keep
  Tocktivity's base screen within one viewport for a normal number of timers, about 1–6.

---

## 5. What does not transfer, and the traps

**Tocktivity is not single-purpose.** Pomofocus and Klocked each do one thing and export the rest: Pomofocus
to a sign-in-gated report, Klocked to the clipboard. Tocktivity *is* the history and billing system. So:

- **Invoices need a document-sized view.** An invoice is an A4-proportioned page with line items, totals and
  a PDF. It does not fit a 400–600 px sheet. Give the invoice builder or viewer a deliberately larger layer,
  such as a full-height sheet or a "document mode". Don't squeeze it into the timer column.
- **History is a working table, not a read-only report.** Pomofocus's Report is charts plus a paged
  read-only table. Tocktivity's History needs filters, date ranges, bulk selection and in-place edits. Opening
  it as a modal works only if editing inside it does *not* open a second modal; use inline editing (principle
  6). Pomofocus's single-slot modal design avoids stacking only because it has no deep editing.
- **Clients and projects carry rates, currencies and archive state.** They are real records. In-place editing
  works, but they still need complete forms somewhere. Hide the form *until asked*; don't pretend it doesn't
  exist.

**Traps of imitation:**
1. **Klocked's timers are persistent slots** (idle rows at 0:00:00). Ours are entries in progress that end
   up in history. Copying its idle rows would add clutter (round 1 made the same point).
2. **Painting the whole background by state** (Pomofocus) needs *one* state. With several timers there
   isn't one.
3. **Losing the URL.** Pomofocus's modals never change the address. In a web app with History, Invoices and
   back-button habits, sheets should still have hash routes, so Back closes the layer and links to an
   invoice keep working.
4. **Native `confirm()` dialogs** (Pomofocus) are the most "website" element in either app. Use an in-app
   confirm, or better, undo.
5. **Hiding critical billing actions in ⋮.** "Issue invoice", "Void" and "Mark paid" are primary in their
   context and must stay visible there. Only *rare* actions belong in overflow.
6. **Decorative low contrast.** Klocked's tiny labels fail WCAG AA (measured in round 1). Pomofocus's status
   line uses font weight 100. Being small doesn't excuse being illegible.
7. **Marketing mock ≠ product.** Everything about Klocked here comes from its landing page, which shows
   macOS window dots on a Windows-only app. Don't treat its exact pixels as tested design.
8. **Themes as a feature.** Klocked sells ten. They add nothing to the feel the owner describes.
9. **Premium locks and ads in the surface.** Pomofocus shows 🔒 items in menus and settings and loads an ad
   script on `/`. Each lock is a control that does nothing. Not relevant to us, but don't add "coming soon"
   items for the same reason.
10. **The popup small window has limits.** Popup blockers, no mobile support, and the browser sets the
    minimum width. Offer it as a bonus, not as the main way to stay present.

---

## 6. Open questions that public material cannot answer

**Klocked (would need the installed app):**
- Real window size, whether it resizes, its minimum size, and whether it has always-on-top, a tray icon or a
  taskbar timer.
- How a timer is added, named, recoloured or reordered. The mock shows no add control, and no keyboard key
  for "new" is documented.
- Where the end-of-day view, themes and licence-key entry are reached (second window, view swap, menu?).
- Whether any history is kept beyond today, what happens at midnight, and whether idle rows persist across
  days.
- The exact text format "Copy entry" puts on the clipboard.
- Whether it is Electron (suggested by the 73 MiB installer), whether the claimed MIT source exists anywhere,
  and the status of the Mac release. There is also no adoption data.

**Pomofocus:**
- How a saved task row looks and behaves: selecting it, the check circle, the act/est count, and the row ⋮
  edit card. I did not save a task, so this comes from source strings only.
- What "Dark Mode when running" looks like, and what "Auto Switch Tasks" (present in the bundle, not in the
  signed-out Setting sheet) does.
- The logged-in Report contents, the Ranking tab, and the CSV columns.
- The real size of the "Small Window" popup across browsers (it requests width 10, so the browser's minimum
  applies).
- Whether the desktop build adds always-on-top or tray behaviour. A Product Hunt reply suggests the desktop
  app can stay above other windows; **unverified**.

---

## Sources

- Klocked landing page and its HTML/CSS: https://klocked.app/ (observed 13 Dec 2026; installer checked by
  `HEAD` only: https://klocked.app/klocked-setup.exe)
- Klocked Pro checkout (title only): https://klocked.lemonsqueezy.com/checkout/buy/87126536-33da-429c-840e-7bc74722f21f
- GitHub repository search for "klocked": https://api.github.com/search/repositories?q=klocked
- Wayback Machine index: https://web.archive.org/cdx/search/cdx?url=klocked.app*
- Pomofocus app: https://pomofocus.io/ and https://pomofocus.io/app (observed 13–14 Dec 2026), and its
  public bundles under https://pomofocus.io/dist/ (strings and modal identifiers only)
- Pomofocus on Product Hunt: https://www.producthunt.com/posts/pomofocus-io
- Clones, for structure and licence only: https://github.com/usmansbk/usman-pomofocus-clone (no licence),
  https://github.com/bermarte/pomofocus (MIT), https://github.com/razvanbrb/Pomofocus (MIT)
- Earlier rounds: `docs/research/01-market-landscape.md`, `docs/research/03-ux-and-invoice-design.md`
