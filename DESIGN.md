---
name: Tocktivity
description: A calm multi-timer time tracker and invoicing tool for freelancers. The timers have the window to themselves, sized to the room, every duration on one right-hand edge.
colors:
  bg: "oklch(0.985 0.005 215)"
  bg-dark: "oklch(0.185 0.02 238)"
  surface: "oklch(1 0 0)"
  surface-dark: "oklch(0.25 0.024 238)"
  sunk: "oklch(0.958 0.009 218)"
  sunk-dark: "oklch(0.29 0.026 238)"
  ink: "oklch(0.24 0.035 238)"
  ink-dark: "oklch(0.92 0.008 215)"
  ink-2: "oklch(0.42 0.03 236)"
  ink-2-dark: "oklch(0.76 0.015 222)"
  ink-3: "oklch(0.52 0.025 234)"
  ink-3-dark: "oklch(0.69 0.018 226)"
  rule: "oklch(0.905 0.009 222)"
  rule-dark: "oklch(0.34 0.022 236)"
  edge: "oklch(0.6 0.022 232)"
  edge-dark: "oklch(0.6 0.025 232)"
  fill: "oklch(0.24 0.035 238)"
  fill-dark: "oklch(0.84 0.012 220)"
  backdrop: "oklch(0.2 0.03 238 / 0.32)"
  backdrop-dark: "oklch(0.08 0.02 238 / 0.6)"
  accent: "oklch(0.5 0.14 248)"
  accent-dark: "oklch(0.78 0.1 235)"
  accent-soft: "oklch(0.93 0.035 235)"
  accent-soft-dark: "oklch(0.33 0.055 242)"
  alarm: "oklch(0.52 0.19 28)"
  alarm-dark: "oklch(0.76 0.14 28)"
  alarm-soft: "oklch(0.955 0.025 28)"
  alarm-soft-dark: "oklch(0.3 0.06 28)"
  float-0: "oklch(0.6 0.15 248)"
  float-0-dark: "oklch(0.74 0.12 248)"
  float-1: "oklch(0.62 0.11 200)"
  float-1-dark: "oklch(0.76 0.1 200)"
  float-2: "oklch(0.62 0.14 155)"
  float-2-dark: "oklch(0.76 0.13 155)"
  float-3: "oklch(0.64 0.13 110)"
  float-3-dark: "oklch(0.78 0.12 110)"
  float-4: "oklch(0.66 0.14 75)"
  float-4-dark: "oklch(0.8 0.12 75)"
  float-5: "oklch(0.62 0.17 345)"
  float-5-dark: "oklch(0.76 0.13 345)"
  float-6: "oklch(0.58 0.17 305)"
  float-6-dark: "oklch(0.74 0.13 305)"
  float-7: "oklch(0.56 0.03 240)"
  float-7-dark: "oklch(0.72 0.03 240)"
  paper: "#ffffff"
  paper-ink: "#0e1f29"
  paper-ink-2: "#4a5d66"
  paper-rule: "#b9c6cb"
  paper-accent: "#013441"
typography:
  digits: { fontFamily: "'Archivo Digits', 'Red Hat Text Variable', system-ui, sans-serif", fontSize: "2.75rem", fontWeight: 500, lineHeight: 1, letterSpacing: "-0.015em", fontFeature: "'tnum'" }
  page-title: { fontFamily: "'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: "1.375rem", fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.01em" }
  section-title: { fontFamily: "'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: "1.0625rem", fontWeight: 600, lineHeight: 1.25 }
  body: { fontFamily: "'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: "0.9375rem", fontWeight: 400, lineHeight: 1.5 }
  control: { fontFamily: "'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: "0.875rem", fontWeight: 500, lineHeight: 1 }
  label: { fontFamily: "'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.5 }
rounded:
  sm: "6px"
  md: "10px"
  full: "999px"
spacing:
  s1: "0.25rem"
  s2: "0.5rem"
  s3: "0.75rem"
  s4: "1rem"
  s5: "1.5rem"
  s6: "2rem"
  s7: "3rem"
  s8: "4rem"
components:
  button: { backgroundColor: "transparent", textColor: "{colors.ink}", typography: "{typography.control}", rounded: "{rounded.sm}", padding: "0 0.875rem", height: "2.25rem" }
  button-hover: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}" }
  button-active: { backgroundColor: "{colors.rule}" }
  button-primary: { backgroundColor: "{colors.fill}", textColor: "{colors.bg}", typography: "{typography.control}", rounded: "{rounded.sm}", padding: "0 0.875rem", height: "2.25rem" }
  button-primary-disabled: { backgroundColor: "transparent", textColor: "{colors.ink-3}" }
  button-quiet: { backgroundColor: "transparent", textColor: "{colors.ink-2}", rounded: "{rounded.sm}" }
  button-danger: { backgroundColor: "transparent", textColor: "{colors.alarm}", rounded: "{rounded.sm}" }
  button-danger-hover: { backgroundColor: "{colors.alarm-soft}", textColor: "{colors.alarm}" }
  input: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.sm}", padding: "0 0.625rem", height: "2.25rem" }
  select-bare: { backgroundColor: "transparent", textColor: "{colors.ink}", typography: "{typography.control}", rounded: "{rounded.sm}", height: "2.25rem" }
  select-bare-hover: { backgroundColor: "{colors.sunk}" }
  select-bare-on: { backgroundColor: "{colors.accent-soft}" }
  start-field: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.md}", padding: "0 0.3125rem 0 0.75rem", height: "2.75rem" }
  start-field-focus: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}" }
  start-again-row: { backgroundColor: "transparent", textColor: "{colors.ink-2}", rounded: "{rounded.sm}", padding: "0 0.5rem", height: "2.75rem" }
  start-again-row-hover: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}" }
  adder-pill: { backgroundColor: "transparent", textColor: "{colors.ink-2}", typography: "{typography.control}", rounded: "{rounded.full}", padding: "0 0.75rem 0 0.5rem", height: "2.25rem" }
  adder-pill-hover: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}" }
  segmented-selected: { backgroundColor: "{colors.fill}", textColor: "{colors.bg}", rounded: "4px" }
  rail-item: { backgroundColor: "transparent", textColor: "{colors.ink-3}", rounded: "{rounded.md}", size: "2.5rem" }
  rail-item-hover: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}" }
  rail-item-current: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}" }
  rail-label: { backgroundColor: "{colors.ink}", textColor: "{colors.bg}", rounded: "{rounded.sm}", padding: "0.3125rem 0.5rem" }
  rail-count: { backgroundColor: "{colors.fill}", textColor: "{colors.bg}", rounded: "{rounded.full}", height: "1rem" }
  close-control: { backgroundColor: "transparent", textColor: "{colors.ink-3}", rounded: "{rounded.sm}", size: "2.25rem" }
  close-control-hover: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}" }
  toolrow: { backgroundColor: "{colors.bg}", padding: "0.5rem 1.5rem", height: "3.25rem" }
  menu: { backgroundColor: "{colors.surface}", rounded: "{rounded.md}", padding: "0.25rem", width: "12rem" }
  menu-item: { backgroundColor: "transparent", textColor: "{colors.ink}", rounded: "{rounded.sm}", padding: "0 0.75rem 0 0.5rem", height: "2rem" }
  menu-item-hover: { backgroundColor: "{colors.sunk}" }
  switch: { backgroundColor: "transparent", rounded: "{rounded.full}", width: "2.25rem", height: "1.375rem" }
  switch-checked: { backgroundColor: "{colors.fill}" }
  disclosure-row: { backgroundColor: "transparent", textColor: "{colors.ink}", rounded: "{rounded.sm}", height: "2.75rem" }
  toast: { backgroundColor: "{colors.ink}", textColor: "{colors.bg}", rounded: "{rounded.md}", padding: "0.75rem 0.75rem 0.75rem 1rem" }
  banner: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.md}", padding: "0.75rem 1rem" }
  paper-tray: { backgroundColor: "{colors.sunk}", rounded: "{rounded.md}", padding: "1rem" }
  float: { backgroundColor: "{colors.float-7}", rounded: "50%", size: "0.625rem" }
---

# Design System: Tocktivity

Recorded from the shipped code on 2026-12-14, after the frame was rebuilt around the timers alone
(`docs/decisions.md`, D24, which supersedes the frame in D20 and the sheet in D21). Token values in the
frontmatter are copied from `src/styles/tokens.css`; a `-dark` key is the second argument of that
token's `light-dark()` pair. Where this file and the code disagree, the code is right and this file is
stale.

## Overview

**Creative North Star: "The Pool-Deck Timing Board"**

A timing board, not a dashboard. Every running job is an equal lane on a board that has the window to
itself, and every duration ends on the same right-hand edge, so one glance down that edge reads the
whole day. The ground is tile white with a faint aqua cast, the ink is deep-water navy, and lanes are
separated by hairline rules. The interface is glanced at far more than it is operated, so it stays
still: nothing on the board is a metric, and the only thing that moves is the seconds.

The frame is an application window, not a page. A rail of icons runs down the left edge, or along the
bottom of a narrow window, and the timers have the rest. History, Invoices, Clients and Settings open
one at a time, when asked for: beside the timers when the window is wide, with a divider that can be
dragged, or over them when it is not. Closing the area gives the window back to the timers. The window
never scrolls; each pane does. No area has a visible title: the rail names it, and the area starts
with a row of tools, where it has any, and then its object.

The same restraint carries to the areas: ruled ledger rows instead of cards, values changed where they
stand instead of in forms, rare actions in a menu, options closed until they are wanted, one type
family for words and one condensed digit face for durations. The invoice is the one object that
leaves the app, so it is a white page with its own fixed palette in both themes, lying on a tray.

**Key Characteristics:**
- A rail of icons (`--rail`, 3.25rem), the timers, and at most one area beside them from a 60rem window (`--board` sets the timers' width, and a divider moves it); below that an area covers the timers. Home is the timers alone.
- Panes scroll, the window does not. Layout inside a pane follows the width of the pane (CSS containers `board` and `desk`), not the width of the window.
- Durations right-aligned in one shared grid column, set in condensed tabular digits.
- Hue only on the client float (a 10px disc), the water-blue focus/selection/link colour, and the red kept for overdue, errors and a backup that is due.
- Structure by hairline rules, not boxes. Boxes are reserved for the start field, fields, banners, the paper tray and floating layers.
- Timers are equals, and they are sized to the room: one number, the height of the digits, follows the pane's size and the number of timers, never which timer it is.
- Few things in a row: glyphs for Pause, Resume and Stop, one state word ("Paused"), and nothing that only appears to fill space.
- No visible page titles, charts, tiles, hero metrics or eyebrow labels. One quiet line at the foot of the timers gives today's total.
- Notices are marks on the control that deals with them, not lines of text.
- Values are edited in place and saved as you go; a Save button appears only where pressing it is a real commitment.
- Sentence-case labels and plain verbs; controls name what they act on.

## Colors

Near-neutral navy and tile white, all in OKLCH, each token a `light-dark()` pair. The theme follows
the system (`color-scheme: light dark`) and can be pinned with `:root[data-theme='light'|'dark']`,
applied before first paint by an inline script in `index.html` from `localStorage['tocktivity:theme']`.
Dark is the reference theme for testing. In the second round the dark values were re-stepped so that
layers can be told apart; the light values did not change.

Hex values below are sRGB conversions computed for this document, for reference only; the OKLCH
values are the source. Three light values fall slightly outside sRGB and are shown clipped (`--accent`,
`--alarm-soft`, `--float-1`).

### Primary
| Token | Light | Dark | Role |
|---|---|---|---|
| `--accent` | `oklch(0.5 0.14 248)` ≈ #0066ae | `oklch(0.78 0.1 235)` ≈ #74c2ee | Focus ring, focused field border, the border of a value being edited in place, links and `.link` buttons, text caret, the divider's line while it is hovered, focused or dragged, the dot on the rail's "Update" icon |
| `--accent-soft` | `oklch(0.93 0.035 235)` ≈ #d2ecfc | `oklch(0.33 0.055 242)` ≈ #19394f | Text selection, the highlighted option in the start list, the ground of a filter that is narrowing a list |

### Secondary
| Token | Light | Dark | Role |
|---|---|---|---|
| `--alarm` | `oklch(0.52 0.19 28)` ≈ #be241f | `oklch(0.76 0.14 28)` ≈ #fd8c7e | Overdue status, field errors, invalid field border, danger button and danger menu item text, alarm banner border, the dot that says a backup is due |
| `--alarm-soft` | `oklch(0.955 0.025 28)` ≈ #ffeae7 | `oklch(0.3 0.06 28)` ≈ #47211c | Alarm banner and error bar ground, danger button hover ground |

### Tertiary: client floats
Eight identity colours for clients, used only as a disc. No hue between 15 and 45, which belongs to the alarm.

| Token | Light | Dark |
|---|---|---|
| `--float-0` | `oklch(0.6 0.15 248)` ≈ #1e85d4 | `oklch(0.74 0.12 248)` ≈ #6ab1f3 |
| `--float-1` | `oklch(0.62 0.11 200)` ≈ #0099a0 | `oklch(0.76 0.1 200)` ≈ #56c4ca |
| `--float-2` | `oklch(0.62 0.14 155)` ≈ #269e5f | `oklch(0.76 0.13 155)` ≈ #65c98c |
| `--float-3` | `oklch(0.64 0.13 110)` ≈ #91921f | `oklch(0.78 0.12 110)` ≈ #bcbe5e |
| `--float-4` | `oklch(0.66 0.14 75)` ≈ #c38300 | `oklch(0.8 0.12 75)` ≈ #ebb25f |
| `--float-5` | `oklch(0.62 0.17 345)` ≈ #ca549d | `oklch(0.76 0.13 345)` ≈ #eb8ec4 |
| `--float-6` | `oklch(0.58 0.17 305)` ≈ #925ac9 | `oklch(0.74 0.13 305)` ≈ #be95ec |
| `--float-7` | `oklch(0.56 0.03 240)` ≈ #657785 | `oklch(0.72 0.03 240)` ≈ #94a8b6 (the default when no colour is set) |

### Neutral
| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `oklch(0.985 0.005 215)` ≈ #f7fbfc | `oklch(0.185 0.02 238)` ≈ #0a141b | Window ground, the rail, tool rows, the sticky foot of an invoice in a narrow pane, the backup block and the name block in Settings, the text of a rail label, the ring around a dot or count on a rail icon |
| `--surface` | `oklch(1 0 0)` #ffffff | `oklch(0.25 0.024 238)` ≈ #17232c | Fields, the start field while it is focused, start list, menus, banners, panels and dialogs |
| `--sunk` | `oklch(0.958 0.009 218)` ≈ #ebf3f5 | `oklch(0.29 0.026 238)` ≈ #1f2d37 | Hover ground for buttons, rows, rail items, menu items and values edited in place; the current item on the rail; the start field at rest; the paper tray |
| `--ink` | `oklch(0.24 0.035 238)` ≈ #0e222e | `oklch(0.92 0.008 215)` ≈ #dfe6e8 | Text, digits, toast ground, the ground of a rail label, the ring of the chosen colour swatch, checkbox `accent-color` |
| `--ink-2` | `oklch(0.42 0.03 236)` ≈ #3e505b | `oklch(0.76 0.015 222)` ≈ #a7b3b8 | Secondary text: project names, notes, field labels, a disclosure's current value, quiet seconds (`.qs`), `.muted` |
| `--ink-3` | `oklch(0.52 0.025 234)` ≈ #5b6c75 | `oklch(0.69 0.018 226)` ≈ #909ea4 | Tertiary text: placeholders, hints, lane seconds, tags, a paused timer's digits, rail icons at rest, the close control, the add-note pencil, "Today" at the foot of the timers, the verb of an empty editable value, `.faint` |
| `--rule` | `oklch(0.905 0.009 222)` ≈ #dae1e4 | `oklch(0.34 0.022 236)` ≈ #2d3a42 | Hairlines between lanes and ledger rows, under tool rows, at the left edge of an area beside the timers, above the bottom bar; adder pill, menu and dialog borders; the hairline a floating layer carries in dark |
| `--edge` | `oklch(0.6 0.022 232)` ≈ #74838b | `oklch(0.6 0.025 232)` ≈ #72838d | Borders of controls (buttons, fields, segmented control, switch, banners), the start field's border on hover, the divider's grip |
| `--fill` | `var(--ink)` | `oklch(0.84 0.012 220)` ≈ #c2ccd0 | The fill of the one strong control: primary button, selected segment, a switch that is on, the count of active timers on the Timers icon. In dark it is a step below ink, so it leads without being a white slab |
| `--on-ink` | `var(--bg)` | `var(--bg)` | Text on an ink or fill ground |
| `--backdrop` | `oklch(0.2 0.03 238 / 0.32)` | `oklch(0.08 0.02 238 / 0.6)` | The dim behind a panel or dialog (`dialog::backdrop`) |

Fixed values outside the pairs: the invoice paper has its own palette (see Components).

### Contrast
Computed for this document from the token values (WCAG 2 ratio, sRGB, clipped where noted above). Not
measured in a browser.

| Pair | Light | Dark |
|---|---|---|
| `--ink` on `--bg` / `--surface` / `--sunk` | 15.7 / 16.4 / 14.5 | 14.7 / 12.6 / 11.1 |
| `--ink-2` on `--bg` / `--surface` / `--sunk` | 8.1 / 8.4 / 7.5 | 8.7 / 7.5 / 6.6 |
| `--ink-3` on `--bg` / `--surface` / `--sunk` | 5.3 / 5.5 / 4.9 | 6.7 / 5.8 / 5.1 |
| `--ink-3` on `--accent-soft` | 4.48 (fails 4.5) | 4.40 (fails 4.5) |
| `--ink-2` on `--accent-soft` | 6.9 | 5.7 |
| `--ink` on `--accent-soft` (a set filter) | 13.4 | 9.6 |
| `--on-ink` on `--fill` (primary button, selected segment, count) | 15.7 | 11.4 |
| `--on-ink` on `--ink` (toast, skip link, rail label) | 15.7 | 14.7 |
| `--accent` on `--bg` / `--surface` | 5.7 / 6.0 | 9.5 / 8.1 |
| `--alarm` on `--bg` / `--surface` / `--alarm-soft` | 5.8 / 6.1 / 5.3 | 8.2 / 7.0 / 6.2 |
| `--edge` (control border) on `--bg` / `--surface` | 3.8 / 3.9 | 4.8 / 4.1 |
| Floats on `--bg` (lowest to highest) | 3.05 (`--float-4`) to 4.44 | 7.5 to 9.8 |
| `--surface` / `--sunk` against `--bg` (layer steps) | 1.04 / 1.08 | 1.17 / 1.32 |
| `--rule` against `--bg` / `--surface` | 1.27 / 1.32 | 1.59 / 1.36 |

`--ink-3` must not sit on `--accent-soft`; text on a set filter is `--ink`, and its icon is `--ink-2`.
`--rule` is decorative separation only, never the sole boundary of a control. In light the layers
are told apart by shadow and rule more than by tone; in dark the tones themselves step apart.

### Named Rules
**The Float-Only Hue Rule.** Interface colours belong to a client's float, the
water-blue accent for focus, selection, links, a filter that is set and the mark that a new version is
ready, and the red alarm for overdue, errors and a backup that is due. Buttons, headings, rows and
statuses other than "Overdue" are ink on ground. The "backed up" dot in Settings is the accent, and
the alarm when a backup is due. The Cuckoo mark uses its fixed clock blue and apricot brand colours.

**The Alarm Band Rule.** No client colour has a hue between 15 and 45. Nothing decorative can be
mistaken for an alarm.

**The Not-Colour-Alone Rule.** State is never carried by colour alone. A paused lane dims its hours
and minutes to `--ink-3`, its pause glyph becomes a play glyph named Resume, and where the row has
room it says "Paused" in weight 600; stacked and one-line rows drop the word and keep the other two.
A void invoice is struck through; overdue is red and weight 600. A filter that is set changes its
ground and also shows its own value. A backup that is due is a red dot beside the words "Back up".

**The Quiet Fill Rule.** The strong control is filled with `--fill`, not `--ink`. In light the two are
the same; in dark the fill is one step dimmer than text, so a button never outshines the digits.

## Typography

**Interface font:** Red Hat Text Variable (`--font`: `'Red Hat Text Variable', system-ui, -apple-system, 'Segoe UI', sans-serif`).
Loaded from the npm package by `src/main.ts`: `import '@fontsource-variable/red-hat-text/wght.css'`
(weight axis only; self-hosted through the bundle, no network font request in `index.html`).

**Digit font:** Archivo Digits (`--font-digits`: `'Archivo Digits', 'Red Hat Text Variable', system-ui, sans-serif`).
Declared by `@font-face` in `tokens.css` from `src/assets/fonts/archivo-digits.woff2` (6,040 bytes),
`font-weight: 400 700`, `font-display: swap`. Per `src/assets/fonts/README.md` it is Archivo subset to
`0123456789:.,-+ hms` with the width axis pinned at 88. Used only by `.dur`.

**PDF fonts:** static Red Hat Text Regular and SemiBold TTFs in `src/assets/fonts/pdf/`, plus a Noto
Sans Greek/Cyrillic subset fetched only when a document needs those scripts. Loaded only by the PDF
worker, never by the app shell.

**Character:** a plain, slightly warm grotesque for words and a condensed, upright numeral for time.
Monospaced digits are not used; durations get one figure width from `tabular-nums` instead.

### Scale
| Token | rem | px | Used for |
|---|---|---|---|
| `--t-xs` | 0.8125 | 13 | Field labels, hints, error text, tags, the word "Paused" on a lane, the rail's flyout labels, the "Saved" mark, menu group labels |
| `--t-sm` | 0.875 | 14 | Buttons, names on the opened-out rail, menu items, bare selects, disclosure and setting rows, the note field on a lane, the project line of a compact lane, banners, toasts, status words, the foot of the timers |
| `--t-md` | 0.9375 | 15 | Body (the `body` size), `h3`, the word "Tocktivity" on the opened-out rail, group headings, an invoice's title in its tool row, start field text, lane names in one-line rows |
| `--t-lg` | 1.0625 | 17 | `h2`, your name in Settings, client names in the Clients list, panel titles, row durations in History |
| `--t-xl` | 1.375 | 22 | `h1` where one is shown |
| `--t-2xl` | 1.75 | 28 | Defined in `tokens.css`; no use found in the stylesheets or component styles read |

A full timer row is not set on this scale: its digits, name, padding and controls are worked out from
the room (see Layout). One literal sits below the scale, 0.6875rem (11px): the names printed under
the icons on the bottom bar, and the count on the Timers icon.

### Hierarchy
- **Digits** (500, line-height 1, letter-spacing -0.015em): live timer durations, at the size `src/lib/ui/fit.ts` gives them (`--digits`; 2.75rem when nothing has set it). Other durations (`.dur`) take the size of their context at 500 or 600.
- **Page title** (`h1`, 600, `--t-xl`, 1.25, -0.01em, `text-wrap: balance`): not shown in the frame. The timers, History, Clients, Settings, the invoice list and the invoice builder each keep a visually hidden `h1` (`.vh`) for screen readers. The one `h1` that is drawn is an invoice's own name in its tool row (its number at 700 and the client at 500, `--t-md`), which is the object, not a navigation label. The "could not open its data" screen is the only place the base size appears.
- **Section title** (`h2`, 600, `--t-lg`, 1.25): panel and dialog titles. List headings are set smaller: History's day headings and "Ready to invoice" at `--t-md`, the "On your invoices" heading in Settings at `--t-sm` in `--ink-2`.
- **Body** (400, `--t-md`, 1.5): everything else. Textareas use 1.45.
- **Control** (500, `--t-sm`, 1): buttons, segmented control, bare selects, names on the opened-out rail.
- **Label** (500, `--t-xs`, `--ink-2`): field labels, sentence case, above the field. In setting rows the label sits to the left of its control at `--t-sm` in `--ink`.

Weights in use: 400, 500, 600, and 700 for the word "Tocktivity", the count on the Timers icon, the
current name on the bottom bar, an invoice's number in its tool row, the total in the invoice builder
and the draft outline, and the invoice paper. The lane's client name is 600 inside a 400 heading; the
project is 400 in `--ink-2`.

### Named Rules
**The Quiet Seconds Rule.** Hours and minutes are loud; seconds are small and muted. On a lane,
`.ss` is 0.45em of the digits (0.6em in one-line rows, where the digits are small), weight 500,
`--ink-3`. Everywhere else, `.dur .qs` is `max(0.68em, 0.6875rem)` (never under 11px), weight 400,
`--ink-2`. The colon never blinks. A preference ("Seconds on running timers") can hide lane seconds.

**The Tabular Rule.** `body` sets `font-variant-numeric: tabular-nums`; `.dur` adds
`font-feature-settings: 'tnum'` and `white-space: nowrap`; `.num` does the same for money in the
interface font. A figure never changes width as it ticks and never wraps.

### Formats and wording
- **Live timer:** `h:mm:ss` with quiet seconds (`clockParts`): `1:42:07`. Hours are not zero-padded.
- **Rows that are summed** (History rows and their day/week/month totals, the entry list in the invoice builder): `h:mm` plus quiet seconds, so a total equals the sum of the rows above it.
- **A figure that stands alone** (Today at the foot of the timers, "Ready to invoice", the browser tab title): `h:mm` (`hm`, minutes floored).
- **Invoices:** decimal hours to exactly two places (`formatHours`: `3.59`), so Hours × Hourly Rate visibly equals Amount.
- **Money:** `Intl.NumberFormat` currency style in the invoice's locale and currency, with the currency's own fraction digits; computed in minor units, never floats. A rate in a list reads `$85.00/h` (`perHour`).
- **Dates:** dates printed on an invoice use `Intl.DateTimeFormat` `dateStyle: 'medium'` (`Dec 13, 2026`), formatted in UTC so a calendar date cannot shift. In the invoice list and tool row a date is short month and day, with the year only when it is not this year. History headings read "Today, Dec 14", "Yesterday, Dec 13", then weekday, short month and day (`Friday, Dec 11`). Times of day use `hour: 'numeric', minute: '2-digit'` in the device locale.
- **Invoice columns** are "Description", "Hours", "Hourly Rate", "Amount". Never Quantity, Unit Price, Item or Product. Other invoice labels: "Invoice number", "Invoice date", "Due date", "Service period", "Bill to", "Amount due", "Subtotal", "Total (USD)", "Payment instructions", "Paid on", "Tax ID", "Draft", "Void".
- **Ten languages** (D26). The English here is the source; the others are in `src/locales`, with the tone in `TRANSLATING.md`. Numbers, money and dates follow the language shown, and fields for money and hours take its decimal mark. A label wraps or ends in an ellipsis; no control has a fixed width that fits only its English.
- **Labels are sentence case** ("Ready to invoice", "How you get paid", "Lines under your name", "Days to pay"). There is no uppercase and no letter-spaced text anywhere in the app styles. The one title-case label is "Hourly Rate".
- **Buttons are a verb, or a verb and its object:** Start, Pause, Resume, Stop, Pause all, Resume all, Save, Cancel, Done, Add time, Create draft, Save selection, Download backup, Back up, Keep the invoice. On a timer row Pause, Resume and Stop are glyphs; the verb is the spoken name and the `title`, not a printed word. When only some timers match, the bulk buttons count them ("Pause 2", "Resume 2"). An ellipsis marks a control that opens a question before it acts ("Issue invoice…", "Void…", "Delete draft…", "Restore…", "Another day…"). Confirmation titles are questions naming the object ("Issue this invoice?", "Delete this draft?", "Void" plus the invoice number).
- **An adder is a plus and a noun** ("Client", "Project", "Charge", "Discount", "Tax", "Note"), with the full verb as its accessible name ("New client", "Add a charge").
- **Controls name what they act on** for assistive technology: `aria-label="Pause Halden & Co, Website redesign"`.
- **Invoice status words:** in the list a draft shows "Draft" where its number would be and no status; the others read "Due Dec 20", "Overdue · Dec 20", "Paid Dec 22" or "Void". An invoice's own tool row reads "Due Dec 20", "Overdue 3 days", "Paid Dec 22" or "Void".

## Layout

An application frame (`Shell.svelte`). `.app` is a grid filling `100dvh`: a row for alerts across the
top (only when there is one), and under it two columns, the rail (`--rail`) and `main`. `body` is
`overflow: hidden`. `main` holds up to three things:

- **The board** (`section.pane.board`, labelled "Timers") is the timers pane. It is mounted for the life of the app, and hidden, not removed, when an area covers it.
- **The divider** (`role="separator"`) stands between the board and an area, only while one is beside the other.
- **The desk** (`section.pane.desk`, labelled with the area's name) holds the one area that is open: History, Invoices, Clients or Settings. Its inner box scrolls on its own (`overflow-y: auto`, `scrollbar-gutter: stable`), and a close control sits at its top right.

`App.svelte` picks one of three layers from the route and from one window query, `(min-width: 60rem)`,
read in `src/lib/ui/layout.svelte.ts`:

| Layer | When | What is on screen |
|---|---|---|
| `none` | Home (`#/`), at every width. The app always opens here. | The timers alone. Nothing rests beside them. |
| `side` | An area is open and the window is at least 60rem wide, unless the area is an invoice being built or read. | The board on the left at `--board`, the divider, the desk in the rest with a `--rule` on its left edge. |
| `full` | An area is open in a narrower window; or an invoice is being built or read (any route under `#/invoices/`), at every width. | The area alone. The board is hidden and the Timers icon carries the count of active timers. |

Ways back to the timers alone: the Timers icon, the open area's own icon (from the area's front page;
from deeper inside it goes to the front page first), the close control, Escape (never while a field,
menu, list or dialog has it, and not from an invoice), and the browser's Back.

**The rail** is `--rail` wide: 3.25rem, or `--rail-open` (11.5rem) while `:root[data-rail='open']` is
set in a window of 40rem or more. Below 40rem `--rail` is 0 and the rail lies along the bottom as a
bar (see Narrow windows).

**The width of the board beside an area** is
`--board: clamp(20rem, var(--split, clamp(22.5rem, 32vw, 31rem)), 100vw - var(--rail) - 26rem)`.
`--split` is the width the divider was dragged to, in pixels, set on the root element and remembered in
`localStorage['tocktivity:split']`; when it is not set the board rests at `clamp(22.5rem, 32vw, 31rem)`.
The outer clamp holds the limits without script when the window shrinks: the timers keep at least
20rem and the area at least 26rem.

**Inside the board** (`TimerBoard.svelte`) there are three parts: the start field at the top, the
timers (the only part that scrolls, with a thin scrollbar), and the foot. Each part's content sits in
a column of `min(100% - 2 * var(--s5), var(--column))`; `--column` is 60rem. The start field is held
to 30rem inside that column, so it is as wide as a name, not as wide as the window. In a board
narrower than 40rem the side margin drops to `--s3`. Beside an area the start field's row is 3.25rem
tall, level with the area's tool row.

**Inside the desk**, `.page` has `padding: 0 var(--s5) var(--s7)` and starts at the pane's left edge.
Its children are capped at `--measure` (60rem) for reading; the tool row is not capped, and in a
window of 40rem or more it keeps 3.5rem clear at its right end for the close control. `.page.wide`
raises the cap to 72rem and is used by the invoice builder and the invoice view, which put the page
on its tray on the left and a narrow column on the right (23rem for the entry checklist, 21rem for a
draft's outline) with a `--s5` gap. An issued invoice has the page alone. Settings is one column of
34rem with `--s5` above it and `--s6` between its groups, and no tool row.

**Spacing tokens:** `--s1` 0.25rem (4px), `--s2` 0.5rem (8), `--s3` 0.75rem (12), `--s4` 1rem (16),
`--s5` 1.5rem (24), `--s6` 2rem (32), `--s7` 3rem (48), `--s8` 4rem (64). Typical use: `--s1` and
`--s2` between controls in a tool row and between items on the rail, `--s3` row padding and form-row
gaps, `--s4` between fields and inside the paper tray, `--s5` side padding of the desk and of the
board and inside panels, `--s6` between groups in Settings, `--s7` under the last thing on the desk.
Text indented under a float aligns at 1.125rem; on a lane the indent follows the name
(`0.625rem + 0.6 × --name`).

**Other widths:** side panel 28rem, modal 28rem, toasts 30rem, the start field 30rem, the Settings
column 34rem, empty-state text 34rem, a menu 12rem to 20rem.

### Breakpoints
Layout inside a pane answers to the width of the pane, not of the window. Two elements are CSS
containers (`container-type: inline-size`): the board pane is `board`, and the desk's scrolling box is
`desk`. So an area looks the same in a 400px window as it does beside the timers in a 1440px one.

| Container | Condition | What changes |
|---|---|---|
| `board` | `max-width: 39.99rem` | Side margin `--s3` and less space around the start field; start field text 1rem and its options 2.75rem tall. |
| `board` | `max-width: 25.99rem` | One-line timer rows close their column gap to `--s2`. |
| `desk` | `max-width: 47.99rem` | The invoice builder and invoice view stack into one column; their total and filled button move from the tool row to a sticky foot. |
| `desk` | `max-width: 43.99rem` | History's search shrinks to its icon until it is used. |
| `desk` | `max-width: 39.99rem` | Desk side padding drops to `--s4`; ledger rows regroup into two lines; the paper tray reaches the pane's edges. |
| `desk` | `max-width: 32.99rem` | History's client filter is an icon until set, "Add time" is an icon, and set filters drop to a line of their own. |

Two more thresholds on the board's width are read in script, because they feed the size of the timers
and not a style: rows stack in a board narrower than 26rem (23rem beside an area), and rows beside an
area are compact in a board narrower than 36rem (see Timer sizing).

Window queries are kept for what is truly about the window or the device:

- `(min-width: 60rem)`, read with `matchMedia` in `layout.svelte.ts`: an area opens beside the timers and not over them. It is the only query that decides how many panes there are.
- `@media (min-width: 40rem)` and `@media (max-width: 39.99rem)`: the rail stands at the left from 40rem and can be opened out; below that it is the bottom bar, the close control and the mark are not shown, side panels become bottom sheets (a dialog is laid out against the window, not a pane), and toasts rise to clear the bar.
- `@media (max-height: 22rem)`: nothing is pinned and the whole frame scrolls as one.
- `@media (pointer: coarse)`: `--hit` grows from 2.25rem to 2.75rem, field text becomes 1rem, the divider's zone to grab doubles, and the play glyph on a start-again row is always shown.
- `@media (hover: none)`: the add-note pencil is removed from timer rows (a note is added in the timer's editor), and on a first visit the rail starts opened out, since there is no hover to show a name.

Form rows reflow without queries: `repeat(auto-fit, minmax(9rem, 1fr))`. The invoice paper uses
container units for its own scale.

### Narrow windows (below 60rem)
There is no separate phone layout: the same panes, one at a time, and the same rail, which lies down
below 40rem.

- Home is the timers, full width. Opening History, Invoices, Clients or Settings covers them.
- From 40rem to 60rem the rail stays at the left edge. Below 40rem it is a bar along the bottom with a top `--rule`: equal cells 3.25rem tall, each an icon over its printed name (0.6875rem, 500). The current one is `--ink` with its name at 700 and no ground. The mark is not shown, and neither is the close control, because the bar already says "Timers".
- While the timers are covered, the Timers icon carries a round `--fill` count of active timers, and its accessible name becomes "Timers, 3 active". If a backup is due, Settings carries an `--alarm` dot.
- Side panels become bottom sheets (full width, `max-height: 92dvh`, top corners `--r-md`, a top rule).
- Toasts sit 3.5rem (plus the bottom safe-area inset) above the bottom edge, clear of the foot of the timers, and 7rem above it below 40rem, clear of the bar as well. Beside an area they centre over the board instead, because they come from Stop and Undo.
- The rail, the bar and the foot of the timers pad for the safe-area insets.

### Timer sizing
The timers are sized to the room they have. `fitTimers` in `src/lib/ui/fit.ts` takes the number of
timers, the size of the scrolling part of the board, and whether an area is beside it, and returns one
number, the height of the digits in pixels, with two flags. `TimerBoard.svelte` writes the number to
`--digits` on the list and the flags to `data-density` and `data-stacked`. Everything else in a row is
derived from `--digits` in `src/styles/lanes.css`:

| Part | Derived as |
|---|---|
| Name (`--name`) | `clamp(1rem, 0.36 × digits, 1.75rem)`, line-height 1.3 |
| Row padding (`--pad`) | `clamp(0.5rem, 0.28 × digits, 2rem)` above and below |
| Controls (`--ctl`) | `clamp(var(--hit), 0.62 × digits, 3.5rem)` square; the glyph is 0.4 of that, at least 1rem |
| Gap between columns | `clamp(var(--s3), 0.35 × digits, var(--s6))` |
| Note line | `clamp(var(--t-sm), 0.8 × name, var(--t-md))`, 1.75rem tall |

The digits start at 40% of the height each timer would have if the room were shared equally, and are
then held three ways. A ceiling: 8rem for one timer, 6rem for several; beside an area 3.5rem, or 2rem
in a board narrower than 36rem. A share of the row's width (counted up to 52rem), so the name keeps
its room: 22% for one timer alone, 12% otherwise; 24% and 16% in stacked rows. And a floor of 1.75rem,
below which they shrink a pixel at a time, to no less than 1.5rem, only to keep every timer and its
note on screen. If the smallest full rows would still scroll, every timer gets one line. The row
heights in `fit.ts` mirror `lanes.css`; they are changed together.

All rows share one grid (`minmax(0, 1fr) auto auto` with `subgrid` rows), which is what puts every
duration on one edge. A row is in one of four states:

| State | Set by | When | The row |
|---|---|---|---|
| Full | `data-density='full'` | The rows fit the room. | Name with its note under it, then the digits (with "Paused" under them when paused), then two glyph controls. A timer with no note is its name alone, centred on the time. |
| Line | `data-density='line'` | Even the smallest full rows would scroll. | One line per timer, at least 3.5rem tall: digits 1.625rem, name `--t-md`, padding 0.3125rem, controls `--hit` with a `--s1` gap, seconds 0.6em. The note, the pencil and the word "Paused" are not shown. |
| Stacked | `data-stacked` | The board is narrower than 26rem (23rem beside an area) and the rows are not one line each. | Two columns. The name has a line to itself so it is not cut short, the note follows, and the time (at the left, under the name) shares the last line with the controls (at the right, `--hit`). The word "Paused" is dropped. |
| Compact | `data-compact` | An area is beside the timers, the board is narrower than 36rem, and the rows are neither stacked nor one line each. | Client over project (`--t-sm`, no middle dot), each cut with an ellipsis on its own; the note is left to the timer's editor. |

A timer running longer than ten hours (`data-long`), and a note being typed, keep a line of their own
under the row in the line and compact states.

Getting smaller is immediate. Getting larger after a timer is stopped waits until the pointer has left
the list, so the next row's controls never slide under a hand about to click again.

### Named Rules
**The One Edge Rule.** Durations are right-aligned in a shared column and nothing sits to their right
except that row's controls. Ledger rows follow the same habit: the figure column is last. A stacked
row is the one exception: its time starts under the name, on a line it shares with the controls.

**The Equal Lanes Rule.** There is one row component. Its size is a function of the room and of the
count, never of which timer it is. Rows do not reorder while running; a new lane opens at the top.

**The Fit the Room Rule.** One number sizes the timers. A new part of a row takes its size from
`--digits`, and any change to a row's height is made in `lanes.css` and `fit.ts` together. There are
no steps by count.

**The Timers Alone Rule.** Home is the timers and nothing else. At most one area is open, it opens
when asked for, and closing it gives the window back.

**The Sums Add Up Rule.** A total is shown in the same format and precision as the rows above it.

**The Panes Scroll Rule.** The window never scrolls; a pane does. What must stay reachable is pinned
inside its pane: the start field and the foot of the board, the tool row of an area.

**The Pane Width Rule.** A layout rule inside a pane is written against the container it lives in
(`board` or `desk`). The window's width decides only how many panes there are and where the rail lies.

## Elevation & Depth

Flat. Depth is tonal (`--bg`, `--surface`, `--sunk`) and ruled. Shadows exist only on things that
float above the frame or represent a physical sheet; nothing at rest in a pane has one. In the dark
theme a shadow cannot be seen against the ground, so the tones step further apart there and a
floating layer also carries a hairline.

The panes are not lifted. The rail and the board share the window ground with no line between them; an
area beside the timers is set off by a 1px `--rule` on its left edge and nothing else; an area over
the timers replaces them and has no edge at all. The divider has no width of its own.

### Shadow Vocabulary
- **Pop** (`--shadow-pop: 0 0 0 1px light-dark(transparent, var(--rule)), 0 1px 2px light-dark(oklch(0.2 0.03 238 / 0.08), transparent), 0 10px 30px -8px light-dark(oklch(0.2 0.03 238 / 0.24), oklch(0 0 0 / 0.6))`): toasts, side panels, modals, menus, the start field's suggestion list. In light it is two soft shadows; in dark it is a 1px `--rule` ring and one deep black shadow.
- **Paper** (`--shadow-paper: 0 1px 2px oklch(0.2 0.03 238 / 0.06), 0 14px 44px -14px oklch(0.2 0.03 238 / 0.2)`): the invoice sheet only.
- One non-elevation use of `box-shadow`: a 2px `--bg` ring that separates a dot or the count from the rail icon it sits on.
- Menus, the start list and modals also have a real 1px `--rule` border in both themes; a side panel has one on its left edge (its top edge as a bottom sheet).
- A rail label (the name that flies out beside an icon) has no shadow: it is `--ink` with `--bg` text, so it stands off the ground by tone in both themes.
- The backdrop behind a panel or dialog is `--backdrop`: a 32% navy veil in light, a 60% near-black one in dark, so it always dims.

### Motion
State changes only; nothing decorative.

- `--ease: cubic-bezier(0.16, 1, 0.3, 1)` and `--dur: 180ms`: colour, border and background transitions on controls, rows, rail items and the start field; the divider's grip fading out and its line fading in; the add-note pencil and a start-again row's play glyph appearing; the switch's knob; a disclosure's chevron turning 90 degrees; toast, modal, menu and "Saved" mark entrance (`rise`: fade up from 0.5rem).
- 90ms with `--ease` (a literal): a rail label fading in and sliding 0.25rem. It is short so a name appears at once.
- 220ms with `--ease` (a literal): a lane's opacity (a new lane fades in via `@starting-style`), the side panel's `slide-in` (1.5rem from the right) and the bottom sheet's `sheet-in` (1.5rem from below).
- Timers change size without a transition.
- History results dim to 0.55 opacity while loading with `transition: opacity 150ms 200ms`, so a read under a fifth of a second never flickers.
- `@media (prefers-reduced-motion: reduce)` sets every animation and transition duration to 0.01ms and `scroll-behavior: auto`.

### Named Rules
**The Hairline in the Dark Rule.** A floating layer on a surface colour has a border as well as a
shadow in the dark theme. Use `--shadow-pop`, which carries the hairline, or add a 1px `--rule` border.

## Shapes

Gently rounded controls on a ruled frame.

- **Radii:** `--r-sm` 6px (buttons, fields, menu items, row hover, focus ring, list options, rail labels, the close control), `--r-md` 10px (start field, rail items and the mark's button, banners, toasts, modals, menus, the paper tray, the two blocks in Settings, sheet corners), `--r-full` 999px (adder pills, the timer count, colour swatches, the switch, the divider's grip). Two literals: 4px inside the segmented control, 2px on the invoice sheet. Floats and dots are circles (`border-radius: 50%`; a float is 0.625rem, 1.125rem in the colour picker).
- **Rules:** 1px `--rule` hairlines: under every lane but the last, around ledger rows, under a tool row, at the left edge of an area beside the timers, above the bottom bar, between disclosure rows, around panel head and foot. The foot of the timers has no rule above it.
- **Control borders:** 1px `--edge`, darkening to `--ink-2` on hover and `--accent` on focus.
- **Icons:** one inline SVG family (`Icon.svelte`): 20-unit grid, 1.75 stroke, round caps and joins, `currentColor`. Play, pause, stop and the three-dot "more" are solid. Sizes in use: 14, 16, 18, and the default 20 (the rail). On a timer row the glyph scales with its control.
- **The mark:** the collapsed rail uses the 26px transparent Cuckoo from [`public/favicon.svg`](public/favicon.svg). The open rail uses the [126px horizontal logo](public/brand/inline.svg), with the lettering centred optically beside the case. The button uses `--sunk` on hover. The [brand guide](docs/brand.md) documents the artwork and exports.
- **Dotted underline:** on a draft invoice, a figure that can be changed in place (hours, a discount, a tax rate) has a dotted `--edge` underline, since a touch screen has no hover to reveal it.
- There are no gradients.

## Components

### Buttons (`.btn`)
Plain outlined shapes; one filled primary for the main action of a pane, panel or dialog.
- **Base:** transparent, 1px `--edge`, `--r-sm`, `min-height: var(--hit)`, padding `0 0.875rem`, `--t-sm` at 500, icon gap `--s2`.
- **Hover / active:** ground `--sunk` and border `--ink-2`; pressed ground `--rule`.
- **`.primary`:** `--fill` ground and border, `--on-ink` text; hover mixes the fill 86% with `--bg`. In use: Start in the start field, shown once the field is focused or has text; "Create draft" / "Save selection" in the invoice builder; "Issue invoice…" on a draft; "PDF" on an issued invoice; Save / "Add time" in the entry panel; "Download backup" in Settings only while a backup is due; the confirming button of a dialog.
- **`.quiet`:** no border, `--ink-2` text; hover `--sunk` ground and `--ink` text. Used for the Stop glyph on a timer, "Pause all", "Resume all" and "Back up" at the foot of the timers, Cancel, Keep, panel close buttons, the default menu button, "+ Project".
- **`.danger`:** `--alarm` text on the normal outline; hover `--alarm` border on `--alarm-soft`. In a panel, deleting is two steps: a `.quiet.danger` button ("Delete", "Discard timer") reveals an outlined `.danger` confirm beside a quiet "Keep". On an invoice, a `.menu-item.danger` ("Delete draft…", "Void…") opens a dialog whose confirm is `.danger`.
- **`.icon`:** square, `--hit` wide. **`.lg`:** 2.75rem tall, `--t-md`, padding `0 1.125rem`.
- **Disabled:** `opacity: 0.5`, `cursor: not-allowed` (also for `aria-disabled='true'`). A disabled primary is an outline instead: `--rule` border, transparent, `--ink-3` text, full opacity.
- **Busy:** `aria-busy='true'` gives `cursor: progress` and `opacity: 0.7`.
- **`.link`:** a button that reads as a link: `--accent`, 1px underline thickening to 2px on hover, 0.125rem block padding to stay 24px tall.

### Target sizes
`--hit` is 2.25rem (36px), 2.75rem (44px) under `pointer: coarse`. Buttons, fields, checkbox rows and
icon buttons use it; a timer's controls are `--ctl`, which is never smaller than `--hit`. Inline text
controls (`.link`, the lane name, "Today") are held to a 24px minimum height. Smaller fixed heights,
each with a taller touch value: menu items 2rem (2.75rem), the buttons at the foot of the timers 2rem
(2.5rem), a value edited in place 1.75rem (2.25rem). Rail items and the mark are 2.5rem squares, and
3.25rem-tall cells on the bottom bar. The close control is 2.25rem. The add-note pencil is 1.75rem and
exists only where there is a hover. The divider draws no width but is grabbed in a zone 0.75rem wide
(1.5rem under `pointer: coarse`) that lies mostly on the area's side, clear of the timers' scrollbar.
Disclosure rows, setting rows and start-again rows are 2.75rem. Start-list options are 2.5rem (2.75rem
in a board narrower than 40rem). Segmented buttons are `--hit` minus 6px.

### Fields (`.field`, `.input`, `.select`, `.textarea`, `.check`)
- **Style:** `--surface` ground, 1px `--edge`, `--r-sm`, `--hit` tall, padding `0 0.625rem`. Label above at `--t-xs` 500 `--ink-2`; `.hint` in `--ink-3`; `.error-text` in `--alarm`.
- **Hover / focus:** border `--ink-2`; on focus the border turns `--accent` and the ring sits flush (`outline-offset: 0`).
- **Invalid:** `aria-invalid='true'` turns the border `--alarm`, with the message tied by `aria-describedby`.
- **Select:** native, with an inline SVG chevron. Its open list looks like a menu: `--surface`, 1px `--rule`, `--r-md`, `--shadow-pop`, 2rem options (2.75rem on touch) at `--t-sm` with a `--sunk` ground on hover or focus, a tick column (`--tick`), and `hr` as a `--rule` line. In a setting row the list lines up with the control's right edge. This needs `appearance: base-select` (Chrome and Edge 135); other browsers show the system's list. **Textarea:** min 5rem, vertical resize. **Checkbox:** native 1rem box tinted by `accent-color: var(--ink)`, in a `--hit`-tall label.
- **Letter blocks:** where two fields print as one block (your name over the lines under it in Settings; contact name over address in a client's "Bill to"), they share one bordered box and the focus ring is drawn on the box.
- **Touch:** under `pointer: coarse`, fields and the lane note input are 1rem so iOS does not zoom on focus.

### Bare select (`.select.bare`)
A select that reads as text with a caret, for tool rows and other places where a boxed field would
make a form. No border, transparent ground, `--t-sm` at 500, as wide as its value
(`field-sizing: content`); hover ground `--sunk`. With `data-on` (it is narrowing the list) its ground
is `--accent-soft`. Used for History's period, client and project filters, the client and period of
the invoice builder, the client and project of the entry panel, and "One line per task" under the
invoice page.

### Segmented control (`.seg`)
A 1px `--edge` frame with 2px padding; buttons at `--t-sm` 500 in `--ink-2`. The selected button
(`aria-pressed='true'` or `aria-checked='true'`) is `--fill` with `--on-ink` text. Used for small
exclusive choices that should stay visible, inside `role="group"`: the invoice list's All / Unpaid /
Paid / Void, paper size, theme, days to pay, tax on or off.

### Switch (`.switch`)
An on/off setting that takes effect at once: a native checkbox with `role="switch"`, drawn as a
2.25rem by 1.375rem pill with a 1px `--edge` border and a 1rem `--ink-2` knob. On, the pill is `--fill`
and the knob `--on-ink`, moved 0.875rem. It sits at the right end of a setting row whose whole label
is the target. Forced-colours mode maps it to `CanvasText`, `Highlight` and `HighlightText`.

### Disclosure row (`.discs`, `.disc`) and setting row (`.rows`, `.srow`)
- **Disclosure row:** a native `details` drawn as a ruled row 2.75rem tall: the name at 500 on the left, the current value right-aligned in `--ink-2` (one line, ellipsis), then a chevron in `--ink-3` that turns 90 degrees when open. The value is hidden while the row is open, because the body then shows it. Hover ground `--sunk`. Used in Settings ("How you get paid", "Tax or VAT number", "Invoice defaults", "More"), the client panel ("Bill to", "Private note") and the entry panel ("More").
- **Setting row:** a name on the left (`--t-sm`, `--ink`) and its control at the right, 2.75rem tall; `.srow.stack` puts the control under the name; `.srow-note` is a right-aligned line beneath for a hint or an error.

### Tool row (`.toolrow`)
The first thing in an area, in place of a title: what is listed on the left, the few things you can
do on the right. Sticky at the top of the desk, at least 3.25rem tall, `--bg` ground with a bottom
`--rule`, full pane width, `--s2` gap; `.grow` is a spacer.

- **History:** bare selects for period, client and project, a search field that is transparent until hovered or used, then an outlined "Add time" and a "More" menu.
- **Clients:** an outlined "+ Client" and, when anything is archived, a "More" menu.
- **Invoice builder and invoice view:** a quiet back chevron, the object (client and period selects, or the invoice's number, client and status word), then the actions, ending in the one filled button.
- The invoice list has no tool row: it starts with "Ready to invoice".

### Menu (`Menu.svelte`, `.menu-item`)
The home of an area's rare actions and of choices that do not need to stay on screen. A button
(by default a quiet icon button with three dots; or text with a down caret) opens a list under it:
`--surface`, 1px `--rule`, `--r-md`, `--shadow-pop`, 12rem to 20rem wide, aligned to the button's
start or end. Items are 2rem rows at `--t-sm` with a `--sunk` ground on hover or focus;
`.menu-item.danger` is `--alarm`; a disabled item is `--ink-3`. `role="menuitemradio"` and
`role="menuitemcheckbox"` items keep a tick column so labels line up, and choosing one leaves the menu
open so the tick is seen to move. `.menu-label` names a group in `--ink-3` at `--t-xs`; `.menu-sep` is
a `--rule` line. Arrow keys, Home and End move; Escape closes and returns focus to the button.
In use: History's "Show", "Total by" and "Export CSV"; "Show archived" in Clients; "Paid today" /
"Paid yesterday" on an invoice row; "Mark paid", "Void…" and "Delete draft…" on an invoice.

### Edit-in-place value (`InlineEdit.svelte`, `BlockEdit.svelte`)
A value you change where it stands. At rest it is a button that shows the value in the surrounding
type, with a `--sunk` ground on hover and a text cursor; a click or Enter turns it into a field in the
same place (1px `--accent` border, `--surface`). Enter saves, Escape puts the old value back, leaving
the field saves. A value that cannot be stored keeps the field open with the reason in a small
`--alarm` box beneath. An empty value shows a verb in `--ink-3` ("Set rate", "Add a description") so
it can be found without hovering. `BlockEdit.svelte` is the same idea for a few lines of text (an
invoice's note, how you get paid): three lines clamped at rest, a textarea when open.
In use: a client's hourly rate in the Clients list; a draft invoice's line descriptions, hours,
discount and tax.

### Start field (`StartField.svelte`)
The one field that starts everything, and at rest one quiet line: a plus glyph in `--ink-3` and the
placeholder "New timer" on a `--sunk` ground, 2.75rem tall, `--r-md`, with a transparent 1px border
and no button. It is at most 30rem wide.

- **Hover:** the border turns `--edge`.
- **In use** (`:focus-within`): the ground turns `--surface`, the border `--accent` with a 2px outline at -1px, and the primary Start button appears inside the right end (2.125rem tall). The button also stays while the field holds text.
- **Text:** a borderless input at `--t-md` (1rem in a board narrower than 40rem, so iOS does not zoom). Before the first client exists the placeholder is "Type a client's name".
- **List:** a `--surface` popover under the field with a 1px `--rule` border, `--r-md` and `--shadow-pop`, at most `min(22rem, 60dvh)` tall. Options are 2.5rem rows with a float, bold client and muted project; the active option has an `--accent-soft` ground. "New client" and "New project" options lead with a plus icon. Recent jobs come first, so with a timer running this list is where a recent job is started again.

It stays at the top of the board while the timers scroll.

### Start-again rows (`TimerBoard.svelte`)
Offered only while nothing is running or paused: up to four recent pairings, as quiet rows where the
timers would be. Each is a 2.75rem button in `--ink-2` with a float, the client, the project in
`--ink-3` after a middle dot, and a 14px play glyph at the right that appears on hover or focus
(always, under `pointer: coarse`). Hover gives the row a `--sunk` ground and `--ink` text, bleeding
`--s2` past the column like a ledger row. One press starts the timer, and the rows step aside.

### Timer lane (`.lane`, `TimerRow.svelte`)
Sized by `--digits` (see Timer sizing). From the left: the float, the client (600) and the project
(`--ink-2`, after a middle dot) as one button that opens the timer's editor; the note under them; the
digits; two controls.

- **Note:** a note is a button in `--ink-2` that becomes a field in place (1px `--edge`, `--accent` when focused; Enter saves, Escape puts the old note back, leaving saves). A timer without a note shows nothing until the pointer is on the row or focus reaches it, and then a 1.75rem pencil in `--ink-3` beside its name. Where there is no hover the pencil is not drawn and a note is added in the editor.
- **Digits:** hours and minutes in `--ink`, quiet seconds in `--ink-3`. Paused, the hours and minutes dim to `--ink-3` and "Paused" (`--t-xs`, 600, `--ink-2`) sits under them. It is the only state word; a running timer has none, and its start time is not shown.
- **Controls:** two glyph-only buttons with a `--s2` gap: Pause or Resume (outlined) and Stop (`.quiet`). Their names are spoken ("Pause Halden & Co, Website redesign") and shown as a `title` ("Pause", "Resume", "Stop and save"), not printed.
- **Long run:** past ten hours the note line reads "Running for 11 h." with a "Still working?" link.
- **Busy:** `aria-busy='true'` dims the lane to 0.6.

### Foot of the timers (`TimerBoard.svelte`)
One quiet line pinned to the bottom of the board, 2.75rem tall at `--t-sm`, with no rule above it. It
is shown once there is a timer, any time today, or a backup that is due. On the left "Today" in
`--ink-3` and its duration in `--ink-2` at 500, linking to History. On the right, quiet buttons 2rem
tall: "Back up" while a backup is due, then the bulk controls with a 14px glyph: "Pause all" when two
or more timers run, "Resume all" when two or more are paused, "Pause 2" / "Resume 2" when only some of
several match, and nothing with a single timer (`src/lib/ui/bulk.ts`).

### Ledger rows (`.ledger`, `.rowlink`)
History, Invoices and Clients are ruled lists. Each row is a grid link or button that bleeds `--s2`
past its column on both sides and takes a `--sunk` ground with `--r-sm` on hover. Group headers carry
the heading on the left and the total on the right.

- **History:** while the board is on screen, running and paused timers are not repeated as rows; each day shows them as one quiet line ("2 timers running") with their time, counted in the day's total.
- **Clients:** the list is the editor. A client's row is its float and name (opens the client panel) and its rate at the right edge, edited in place. Projects are indented beneath; "+ Project" opens a name field in the list, and "+ Client" opens one at the top. Enter adds; Escape closes.
- **Invoices:** "Ready to invoice" rows carry one outlined verb, "Invoice". An issued or paid row has a three-dot menu at its right edge for payment.

### Status words (`.status`)
Text only, `--t-sm` in `--ink-2`. Overdue is `--alarm` at 600; draft is `--ink-3`; void is `--ink-3`
struck through. No pills or badges. Small tags ("Running", "Paused", "Not billable", "Archived", "No
rate", an invoice number or "On a draft") are `--t-xs` `--ink-3` text.

### Banners, bars and toasts
- **Banner:** a message with its actions: `--surface`, 1px `--edge`, `--r-md`, `--t-sm`. `data-tone='alarm'` uses the `--alarm` border on `--alarm-soft`. Alarm banners carry `role="alert"`.
- **Bar:** only what stops the work takes a full-width bar above the rail and the panes: an error, or "This tab is out of date". `--alarm-soft` ground with a bottom `--alarm` rule, `role="alert"`. Everything else is a mark on its own control (see Notices).
- **Toast:** `--ink` ground, `--on-ink` text, `--r-md`, `--shadow-pop`, bottom centre, in a `role="status"` `aria-live="polite"` region. Its action (default "Undo") is an outline button in `--on-ink`.

### Panels and dialogs (`Dialog.svelte`)
Native `<dialog>` opened with `showModal()`, so the browser traps and returns focus; Escape and a
backdrop click close it. `kind="panel"` is a 28rem full-height sheet on the right with a ruled head
and a scrolling body (`dialog.panel`); `kind="modal"` is a 28rem centred box (`dialog.modal`).

- **Client and project panels** (`ClientPanel.svelte`, `ProjectPanel.svelte`): the name is the panel's title and also its field. Each field is kept as soon as you leave it. The foot has quiet "Archive" (or "Restore") and a two-step "Delete" on the left and an outlined "Done" on the right. There is no Save and no Cancel.
- **Entry panel** (`EntryPanel.svelte`): the one panel that is still a commitment. It opens on three things (who, the note, when); rate, billable, "Stop at" and extra stretches sit in a "More" disclosure while they hold their defaults, and stand outside it when they differ. The foot has the two-step delete on the left, then quiet "Cancel" and a primary "Save" (or "Add time"). Time that is on an invoice is shown as text with a primary "Close".
- **Modals** are for questions before something that cannot be taken back or that needs one more fact: issuing an invoice (which also asks for your name if none is set), voiding, deleting a draft, "Another day…" for a payment date, changing the currency, restoring a backup. Actions are right-aligned: a quiet way out first ("Keep as draft", "Keep the invoice"), then the confirm.

### Navigation (the rail, `Shell.svelte`)
A column of icons at the left edge, `--rail` (3.25rem) wide, on the window ground with no rule. From
the top: the mark, Timers, History, Invoices, Clients; at the foot Settings, with the "Update" icon
above it when a new version is waiting. Items are `--s1` apart.

- **Item:** a 2.5rem square with `--r-md`, a 20px icon in `--ink-3`. Hover and the current item (`aria-current="page"`) are `--ink` on a `--sunk` ground. Timers is current at home.
- **Names:** on hover and on keyboard focus an item's name appears at once beside it as a label: `--ink` ground, `--bg` text, `--t-xs` at 600, `--r-sm`, padding `0.3125rem 0.5rem`, 0.5rem from the icon. It does not take the pointer.
- **Opened out:** clicking the mark (its label reads "Show names") widens the rail to `--rail-open` (11.5rem) and prints every name beside its icon (`--t-sm`, 500; the current one 600), with the word "Tocktivity" beside the mark. Clicking the mark again closes it. The choice is remembered on the device (`localStorage['tocktivity:rail']`); it starts opened out where there is no hover. The rail never opens on hover.
- **The same icon opens and puts away:** on an area's front page its own icon closes it. From deeper inside the area the icon goes to the front page first.
- **Count:** while the timers are covered, the Timers icon carries the number of active timers: a 1rem `--fill` pill at its top right, 0.6875rem at 700, with a 2px `--bg` ring.
- **Below 40rem** the rail is a bar along the bottom with the names printed under the icons (see Narrow windows).

### Divider (`Shell.svelte`, `src/lib/ui/split.svelte.ts`)
The line between the timers and an area beside them. It has no width of its own; the line seen at rest
is the area's `--rule` edge. A small grip is always there to say it moves: 5px by 2.25rem, `--edge` at
0.55 opacity, `--r-full`, centred on the line. On hover, focus or drag the grip fades out and a 3px
`--accent` line runs the full height; the cursor is `col-resize`.

- **Pointer:** drag to any width inside the limits (the timers at least 20rem, the area at least 26rem). A click without a drag steps through three widths: the narrowest, the resting width and half the row.
- **Keys:** arrows move it 16px (64px with Shift), Home and End go to the limits, Enter and Space step through the three widths. Escape gives up a drag and puts the line back, without closing the area.
- The width is kept in pixels on the device and written to `--split`.

### Close control (`Shell.svelte`)
Every area has the same way out at its top right, 0.5rem from the top and 1rem from the right: a
2.25rem square with an 18px cross in `--ink-3`, `--ink` on `--sunk` on hover. It is a link to `#/`
named "Close History" (or the area's name), with the `title` "Close (Esc)". It is not shown below
40rem, where the bar's Timers item does the same job.

### Notices
A notice is a mark on the control that deals with it, not a line of text.

- **A backup is due:** a "Back up" button at the foot of the timers, led by a 7px `--alarm` dot; one press downloads the backup. There is no way to put it off: it stays until a backup is made. While the timers are covered, and only then, Settings carries a 0.5rem `--alarm` dot at the top right of its icon, and its accessible name becomes "Settings. A backup is due." In Settings the backup block's own dot turns from `--accent` to `--alarm` and "Download backup" becomes the filled button.
- **A new version is ready:** a download icon on the rail above Settings with a 0.5rem `--accent` dot, labelled "Update". Pressing it reloads; timers keep running.
- Dots on rail icons have a 2px `--bg` ring so they read against the icon.

### Settings (`Settings.svelte`, at `#/settings`)
A page like the other three areas, opened from the rail: beside the timers from 60rem, over them below
that. One column of 34rem with a hidden `h1`, no tool row and no Save button. A text field is saved
when you leave it; switches and choices save at once; leaving the page or hiding the tab saves
whatever was typed. A small "Saved" mark with a tick appears by the field. It opens on the backup
block (a `--bg` box with a 1px `--rule` border, `--edge` when a backup is due, `--r-md`; never folded
away), then "On your invoices" (your name and the lines under it, as one letter block), then the language (a
`.select` in a setting row: "Automatic · English", naming the language that gives, a line, then each language by its own name) and the theme; the rest sits in disclosure rows that show their current value. Changing to a currency with different
decimals still asks in a dialog.

### Empty states
One plain sentence where the list would be, and an action only where one helps. No heading and no
illustration.

- `.empty` (History): `--ink-2`, at most 34rem wide, left-aligned, with one outlined button: "Nothing matches." and "Clear filters"; "No time in this period." and "Show all time"; "No time yet." (with "Start a timer" only when the board is covered).
- Elsewhere a single muted line: "No clients yet." in Clients, "No invoices yet. Finished time shows up here, ready to invoice." in Invoices.
- The timers have no empty message of their own. With nothing running they show the start-again rows; before the first client exists, "Press Enter to start your first timer." in `--ink-3` at `--t-sm`; with neither, the start field and nothing else.

### Invoice draft (`InvoiceView.svelte`, `InvoiceBuilder.svelte`)
The page is the object and it redraws with every change. Beside it (under it in a narrow pane) a draft
has a short outline rather than a form: its dates, its lines with hours and wording edited in place,
and the total. Every change is saved as it is made. What a draft does not have yet (a charge, a
discount, tax, a note, how you get paid) is a closed adder: a pill with a plus and the noun (1px
`--rule`, `--r-full`, `--hit` tall, `--ink-2`), which opens one row for typing and disappears once the
part exists. Where a draft differs from the default, a small "Use on new invoices" link offers to make
it the default. An issued invoice is fixed: the page, a status word, and a few actions in the tool row.

### Paper tray (`PaperTray.svelte`)
The desk the invoice page lies on, shared by the builder and the invoice view so the page never moves
between them. A `--sunk` ground with `--r-md` and `--s4` padding, so in the dark theme the white page
is a sheet on a desk and not a bright wall. The sheet is centred and fitted to the window's height:
`min(100%, clamp(22rem, calc((100dvh - 11rem) / var(--ratio)), 40rem))`. A foot under the sheet
holds the controls that reshape the page and nothing else: a bare select for how lines are grouped
and a segmented control for paper size. Beside a draft's outline the tray is sticky under the tool
row. In a desk narrower than 40rem it reaches the pane's edges and loses its radius.

### Invoice paper (`InvoicePaper.svelte`)
A white sheet at the paper's real aspect ratio (A4 1.4142, Letter 1.2941), with `--shadow-paper` and
`color-scheme: light`. It ignores the theme because it is a preview of the PDF that gets sent: the
same `InvoiceDocument` object, already formatted, printed twice. It always lies on the paper tray.

- **Palette (fixed, shared with `src/lib/pdf/definition.ts`):** ink `#0e1f29`, muted `#4a5d66`, rule `#b9c6cb`, accent `#013441` (the sender's name only), ground `#fff`. Contrast on white: 16.8, 6.9 and 13.4 for the three text colours. On screen a void mark is `oklch(0.52 0.19 28)`.
- **Scale:** the base size is `max(1.68cqw, 7px)` of the sheet's width; everything else is in em: title 3em, amount due 2em, sender's name 1.65em, grand total 1.45em, client 1.25em, labels 0.9em. Weights are 400 and 700. Padding is `8cqw 8cqw 7cqw`.
- **Rules:** 1.5px ink under the column heads, under the last line and above the grand total; 1px `--p-rule` between lines. Numeric columns are right-aligned tabular figures.
- **Foot:** a tax number, when set, prints in a small line at the foot with the sender's name, not in the sender block.
- **PDF sizes (points):** body 10, title 26, sender's name 14, client name 11, amount due 17, total 14, small labels 8.5, notes 9.25, footer 8; side margins 48; figures use `tnum` and `lnum`.

**The White Page Rule.** The invoice never takes app tokens or the dark theme. Its four colours are
literals shared with the PDF.

### Accessibility commitments in the code
- **Skip link:** "Skip to content", first in the DOM, off-screen until `:focus-visible`; it moves focus to `main#main` (`tabindex="-1"`) itself because the hash is the route.
- **Focus:** `:focus-visible` is `outline: 2px solid var(--accent); outline-offset: 2px` on everything; fields and the start box draw it flush. Custom inputs (colour swatches, the file picker) show it with `:has(input:focus-visible)`. When an area covers or uncovers the board and focus would be lost, it is moved to `main`.
- **Names without titles:** each area keeps a visually hidden `h1`; the two panes are `section`s labelled "Timers" and the area's name.
- **Start field:** `role="combobox"` with `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` and `aria-activedescendant`; the list is `role="listbox"` with `role="option"` and `aria-selected`; arrow keys, Enter and Escape are handled on the input.
- **Menu:** the button has `aria-haspopup="menu"` and `aria-expanded`; the list is `role="menu"` with `menuitem`, `menuitemradio` or `menuitemcheckbox` children and `aria-checked`.
- **Edit in place:** the resting button is named "{what it is}: {value}. Edit"; a refusal is announced with `role="alert"`.
- **Ticking digits are silent:** the visible duration is `aria-hidden`; a `.vh` sibling gives the state ("Running" or "Paused") and the time in words ("Paused, 36 minutes"). There is no live region on a timer.
- **Navigation:** one `nav` labelled "Main"; `aria-current="page"` on the current item (Timers at home). Every item is named by `aria-label`, and the visible name is hidden from assistive technology so it is not read twice. The mark is a button with `aria-expanded`, named "Show the names" or "Hide the names". The Timers item counts active timers while they are covered, and Settings says when a backup is due.
- **Divider:** a focusable `role="separator"` with `aria-orientation="vertical"`, named "Width of the timers", with `aria-controls` and its value, minimum and maximum as a share of the row. It never needs a drag.
- **Glyph-only controls** (a timer's Pause, Resume and Stop, the pencil, the close control) each have an accessible name that says what they act on, and a `title`.
- **Saving as you go:** Settings announces "Saved" through a polite live region.
- **Forced colours:** `.float` gains a `CanvasText` border, a paused timer's digits use `GrayText`, and the switch uses system colours.
- **Touch:** `pointer: coarse` raises `--hit` to 44px and field text to 16px. Where there is no hover, nothing depends on one: the rail starts with its names showing, and a note is added in the timer's editor.
- **Reduced motion:** see Motion.

## Do's and Don'ts

### Do:
- **Do** open a new area on the desk: a `.page` with a `.vh` heading, a `.toolrow` first where it has tools, then its object, with rows separated by 1px `--rule` hairlines.
- **Do** write layout rules inside a pane against the pane (`@container board` or `@container desk`), so a screen behaves the same beside the timers and alone in a small window.
- **Do** size anything on a timer row from `--digits`, and change `lanes.css` and `fit.ts` together when a row's height changes.
- **Do** right-align durations and money in the last column, in `.dur` or `.num`, so figures share an edge.
- **Do** show seconds quietly (`.dur .qs`) wherever rows are summed, and `h:mm` where a figure stands alone.
- **Do** let a value be changed where it stands and saved when it is left; close a panel that saves as it goes with "Done".
- **Do** leave room for longer words: let a label wrap or end in an ellipsis, and check it in German and Japanese at 320px.
- **Do** put rare actions in a menu and options behind a disclosure row that shows its current value.
- **Do** hide defaults, never differences: a setting at its default may sit behind "More"; one that differs, and a filter that is narrowing a list, is always in view.
- **Do** show a notice as a mark on the control that deals with it: a dot, and a short verb where one press can settle it.
- **Do** use `--ink-2` for secondary text and `--ink-3` only on `--bg`, `--surface` or `--sunk`.
- **Do** give every state a control change as well as any colour, and a word where the row has room.
- **Do** give a glyph-only control a spoken name that says what it acts on, and a `title`.
- **Do** keep controls at `--hit` and inline text controls at 24px or more.
- **Do** give every way of using the pointer a way without it: the divider has keys and a click, a name on the rail shows on focus as well as hover.
- **Do** write labels in sentence case and buttons as verbs that name their object.
- **Do** build panels and dialogs on native `<dialog>`, and give every floating layer on a surface colour `--shadow-pop`, so that in dark it has a border as well as a shadow.
- **Do** lay the invoice page on the paper tray.

### Don't:
- **Don't** show a page title that repeats a navigation label. The rail names the area; keep a `.vh` heading for screen readers.
- **Don't** rest anything beside the timers at home, and don't open two areas at once. An area opens when asked for and closes again.
- **Don't** add a second way round the app: a top strip, tabs or a menu button. The rail is the frame, and it lies along the bottom only below 40rem.
- **Don't** open the rail on hover. Names fly out one at a time; the rail opens out only when the mark is pressed.
- **Don't** put more than one filled button in a pane, panel or dialog. In the timers it is Start, and only while the start field is in use.
- **Don't** add a Save button except for a real commitment (saving an entry, creating a draft, issuing an invoice). Settings, clients, projects and draft figures save as you go.
- **Don't** unmount, replace or mirror the timers, and don't size one timer differently from another: timers are equals.
- **Don't** size the timers in steps by count, or let them grow under the pointer. One number comes from the room, and growing waits until the pointer has left the list.
- **Don't** print Pause, Resume or Stop as words in a timer row, and don't add a state line other than "Paused".
- **Don't** add to the timers pane to fill space. With room to spare the timers get larger; nothing else moves in.
- **Don't** turn a notice into a line of text or give it a way to be put off. A backup that is due stays marked until it is made.
- **Don't** let the window scroll, and don't size a layout by the window when it lives in a pane.
- **Don't** use hue outside the client float, the accent (focus, selection, links, a set filter, an update that is ready) and the alarm (overdue, errors, a backup that is due).
- **Don't** give a client a colour with a hue between 15 and 45.
- **Don't** fill a control with `--ink` in place of `--fill`.
- **Don't** use cards as structure. Lists are ruled rows; boxes are for the start field, fields, banners, the paper tray and floating layers.
- **Don't** lay out a screen as a form of labelled boxes when its values can be read as a row and edited in place.
- **Don't** add charts, tiles, KPI figures or hero metrics. Today's total is one quiet line.
- **Don't** add eyebrow labels, uppercase or letter-spaced text.
- **Don't** set durations in the interface font or in a monospaced face.
- **Don't** put a shadow on anything at rest in a pane, or rely on a shadow alone to lift a layer in dark.
- **Don't** theme the invoice paper, or label its columns Quantity or Unit Price.
- **Don't** let a total use a different precision from the rows it sums.
- **Don't** blink the colon or animate anything that is not a state change.
