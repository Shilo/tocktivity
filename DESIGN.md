---
name: Tocktivity
description: A calm multi-timer time tracker and invoicing tool for freelancers. A timer board that never leaves the window, every duration on one right-hand edge.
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
  digits: { fontFamily: "'Archivo Digits', 'Red Hat Text Variable', system-ui, sans-serif", fontSize: "2.75rem", fontWeight: 500, lineHeight: 1, letterSpacing: "-0.01em", fontFeature: "'tnum'" }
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
  start-field: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.md}", padding: "0 0.4375rem 0 1rem", height: "3.25rem" }
  chip: { backgroundColor: "transparent", textColor: "{colors.ink-2}", rounded: "{rounded.full}", padding: "0 0.625rem 0 0.5rem", height: "1.75rem" }
  segmented-selected: { backgroundColor: "{colors.fill}", textColor: "{colors.bg}", rounded: "4px" }
  strip: { backgroundColor: "{colors.bg}", textColor: "{colors.ink-2}", typography: "{typography.control}", height: "2.75rem" }
  strip-link-current: { backgroundColor: "{colors.sunk}", textColor: "{colors.ink}", rounded: "{rounded.sm}", height: "2rem" }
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

Recorded from the shipped code on 2026-12-14, after the second design round (`docs/decisions.md`,
D20 to D22). Token values in the frontmatter are copied from `src/styles/tokens.css`; a `-dark` key is
the second argument of that token's `light-dark()` pair. Where this file and the code disagree, the
code is right and this file is stale.

## Overview

**Creative North Star: "The Pool-Deck Timing Board"**

A timing board, not a dashboard. Every running job is an equal lane on a board that never leaves the
window, and every duration ends on the same right-hand edge, so one glance down that edge reads the
whole day. The ground is tile white with a faint aqua cast, the ink is deep-water navy, and lanes are
separated by hairline rules. The interface is glanced at far more than it is operated, so it stays
still: nothing on the board is a metric, and the only thing that moves is the seconds.

The frame is an application window, not a page. One 44px strip runs across the top; under it the
timer board is a pane of its own, and History, Invoices or Clients open on a desk beside it when the
window is wide, or over it when it is not. The window never scrolls; each pane does. No area has a
visible title: the strip names it, and the area starts with a row of tools and then its object.

The same restraint carries to the desk: ruled ledger rows instead of cards, values changed where they
stand instead of in forms, rare actions in a menu, options closed until they are wanted, one type
family for words and one condensed digit face for durations. The invoice is the one object that
leaves the app, so it is a white page with its own fixed palette in both themes, lying on a tray.

**Key Characteristics:**
- One strip (`--strip`, 2.75rem), a permanent timer board (`--board`), and a desk beside it from a 60rem window; below that an area covers the board and the strip offers one link back.
- Panes scroll, the window does not. Layout follows the width of the pane (CSS containers `strip`, `board`, `desk`), not the width of the window.
- Durations right-aligned in one shared grid column, set in condensed tabular digits.
- Hue only on the client float (a 10px disc), the water-blue focus/selection/link colour, and the red kept for overdue, errors and a backup that is due.
- Structure by hairline rules, not boxes. Boxes are reserved for the start field, fields, banners, the paper tray and floating layers.
- Timers are equals: row size follows how many timers there are and how wide the board is, never which one it is.
- No visible page titles, charts, tiles, hero metrics or eyebrow labels. One quiet line at the foot of the board gives today's total.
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
| `--accent` | `oklch(0.5 0.14 248)` ≈ #0066ae | `oklch(0.78 0.1 235)` ≈ #74c2ee | Focus ring, focused field border, the border of a value being edited in place, links and `.link` buttons, text caret, the border of the strip's "Update" button |
| `--accent-soft` | `oklch(0.93 0.035 235)` ≈ #d2ecfc | `oklch(0.33 0.055 242)` ≈ #19394f | Text selection, the highlighted option in the start list, the ground of a filter that is narrowing a list, the ground of the "Update" button |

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
| `--bg` | `oklch(0.985 0.005 215)` ≈ #f7fbfc | `oklch(0.185 0.02 238)` ≈ #0a141b | Window ground, the strip, tool rows, the sticky foot of an invoice in a narrow pane, the backup block and the name block inside the Settings sheet |
| `--surface` | `oklch(1 0 0)` #ffffff | `oklch(0.25 0.024 238)` ≈ #17232c | Fields, start field, start list, menus, banners, panels and dialogs |
| `--sunk` | `oklch(0.958 0.009 218)` ≈ #ebf3f5 | `oklch(0.29 0.026 238)` ≈ #1f2d37 | Hover ground for buttons, rows, strip links, menu items and values edited in place; the current area in the strip; the paper tray |
| `--ink` | `oklch(0.24 0.035 238)` ≈ #0e222e | `oklch(0.92 0.008 215)` ≈ #dfe6e8 | Text, digits, toast ground, the ring of the chosen colour swatch, checkbox `accent-color` |
| `--ink-2` | `oklch(0.42 0.03 236)` ≈ #3e505b | `oklch(0.76 0.015 222)` ≈ #a7b3b8 | Secondary text: project names, notes, field labels, a disclosure's current value, quiet seconds (`.qs`), `.muted` |
| `--ink-3` | `oklch(0.52 0.025 234)` ≈ #5b6c75 | `oklch(0.69 0.018 226)` ≈ #909ea4 | Tertiary text: placeholders, hints, lane seconds, "since 10:12", tags, a paused timer's digits, the verb of an empty editable value, `.faint` |
| `--rule` | `oklch(0.905 0.009 222)` ≈ #dae1e4 | `oklch(0.34 0.022 236)` ≈ #2d3a42 | Hairlines between lanes and ledger rows, under the strip and tool rows, between the two panes; chip, menu and dialog borders; the hairline a floating layer carries in dark |
| `--edge` | `oklch(0.6 0.022 232)` ≈ #74838b | `oklch(0.6 0.025 232)` ≈ #72838d | Borders of controls (buttons, fields, segmented control, switch, banners) |
| `--fill` | `var(--ink)` | `oklch(0.84 0.012 220)` ≈ #c2ccd0 | The fill of the one strong control: primary button, selected segment, a switch that is on, the timer count beside "Timers". In dark it is a step below ink, so it leads without being a white slab |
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
| `--on-ink` on `--ink` (toast, skip link) | 15.7 | 14.7 |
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
**The Float-Only Hue Rule.** Hue appears in three places and nowhere else: a client's float, the
water-blue accent for focus, selection, links and a filter that is set, and the red alarm for overdue,
errors and a backup that is due. Buttons, headings, rows and statuses other than "Overdue" are ink on
ground. The "backed up" dot in Settings is the accent, and the alarm when a backup is due.

**The Alarm Band Rule.** No client colour has a hue between 15 and 45. Nothing decorative can be
mistaken for an alarm.

**The Not-Colour-Alone Rule.** State is carried by a word and a control change as well as colour: a
paused lane dims its digits to `--ink-3`, says "Paused" in weight 600, and its button becomes Resume
with a play icon. A void invoice is struck through; overdue is red and weight 600. A filter that is
set changes its ground and also shows its own value.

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
| `--t-xs` | 0.8125 | 13 | Field labels, hints, error text, tags, lane state line, quick-start chips, the backup reminder, menu group labels |
| `--t-sm` | 0.875 | 14 | Buttons, strip links, menu items, bare selects, disclosure and setting rows, notes, banners, toasts, status words, the board foot, lane names at nine or more timers in a narrow board |
| `--t-md` | 0.9375 | 15 | Body (the `body` size), `h3`, the wordmark, group headings, an invoice's title in its tool row, lane names in a narrow board |
| `--t-lg` | 1.0625 | 17 | `h2`, start field text, client names in the Clients list, panel titles, lane names at two to four timers in a wide board, row durations in History |
| `--t-xl` | 1.375 | 22 | `h1` where one is shown, the lane name of a single timer in a wide board |
| `--t-2xl` | 1.75 | 28 | Defined in `tokens.css`; no use found in the stylesheets or component styles read |

Lane digits have their own sizes per density and board width (see Layout). One literal sits below the
scale: 0.75rem for the timer count beside "Timers" in the strip.

### Hierarchy
- **Digits** (500, `--digits` 2.75rem by default, line-height 1, letter-spacing -0.01em): live timer durations. Other durations (`.dur`) take the size of their context at 500 or 600.
- **Page title** (`h1`, 600, `--t-xl`, 1.25, -0.01em, `text-wrap: balance`): not shown in the frame. The board, History, Clients, the invoice list and the invoice builder each keep a visually hidden `h1` (`.vh`) for screen readers. The one `h1` that is drawn is an invoice's own name in its tool row (its number at 700 and the client at 500, `--t-md`), which is the object, not a navigation label. The "could not open its data" screen is the only place the base size appears.
- **Section title** (`h2`, 600, `--t-lg`, 1.25): panel and dialog titles. List headings are set smaller: History's day headings and "Ready to invoice" at `--t-md`, the "On your invoices" heading in Settings at `--t-sm` in `--ink-2`.
- **Body** (400, `--t-md`, 1.5): everything else. Textareas use 1.45.
- **Control** (500, `--t-sm`, 1): buttons, segmented control, strip links, bare selects.
- **Label** (500, `--t-xs`, `--ink-2`): field labels, sentence case, above the field. In setting rows the label sits to the left of its control at `--t-sm` in `--ink`.

Weights in use: 400, 500, 600, and 700 for the wordmark, an invoice's number in its tool row, the
total in the invoice builder and the draft outline, and the invoice paper. The lane's client name is
600 inside a 400 heading; the project is 400 in `--ink-2`.

### Named Rules
**The Quiet Seconds Rule.** Hours and minutes are loud; seconds are small and muted. On a lane,
`.ss` is 0.5em of the digits (0.42em for a single timer, 0.62em at nine or more), weight 500,
`--ink-3`. Everywhere else, `.dur .qs` is `max(0.68em, 0.6875rem)` (never under 11px), weight 400,
`--ink-2`. The colon never blinks. A preference ("Seconds on running timers") can hide lane seconds.

**The Tabular Rule.** `body` sets `font-variant-numeric: tabular-nums`; `.dur` adds
`font-feature-settings: 'tnum'` and `white-space: nowrap`; `.num` does the same for money in the
interface font. A figure never changes width as it ticks and never wraps.

### Formats and wording
- **Live timer:** `h:mm:ss` with quiet seconds (`clockParts`): `1:42:07`. Hours are not zero-padded.
- **Rows that are summed** (History rows and their day/week/month totals, the entry list in the invoice builder): `h:mm` plus quiet seconds, so a total equals the sum of the rows above it.
- **A figure that stands alone** (Today on the board, "Ready to invoice", the browser tab title): `h:mm` (`hm`, minutes floored).
- **Invoices:** decimal hours to exactly two places (`formatHours`: `3.59`), so Hours × Hourly Rate visibly equals Amount.
- **Money:** `Intl.NumberFormat` currency style in the invoice's locale and currency, with the currency's own fraction digits; computed in minor units, never floats. A rate in a list reads `$85.00/h` (`perHour`).
- **Dates:** dates printed on an invoice use `Intl.DateTimeFormat` `dateStyle: 'medium'` (`Dec 13, 2026`), formatted in UTC so a calendar date cannot shift. In the invoice list and tool row a date is short month and day, with the year only when it is not this year. History headings read "Today, Dec 14", "Yesterday, Dec 13", then weekday, short month and day (`Friday, Dec 11`). Times of day use `hour: 'numeric', minute: '2-digit'` in the device locale.
- **Invoice columns** are "Description", "Hours", "Hourly Rate", "Amount". Never Quantity, Unit Price, Item or Product. Other invoice labels: "Invoice number", "Invoice date", "Due date", "Service period", "Bill to", "Amount due", "Subtotal", "Total (USD)", "Payment instructions", "Paid on", "Tax ID", "Draft", "Void".
- **Labels are sentence case** ("Ready to invoice", "How you get paid", "Lines under your name", "Days to pay"). There is no uppercase and no letter-spaced text anywhere in the app styles. The one title-case label is "Hourly Rate".
- **Buttons are a verb, or a verb and its object:** Start, Pause, Resume, Stop, Pause all, Resume all, Save, Cancel, Done, Add time, Create draft, Save selection, Download backup, Keep the invoice. When only some timers match, the bulk buttons count them ("Pause 2", "Resume 2"). An ellipsis marks a control that opens a question before it acts ("Issue invoice…", "Void…", "Delete draft…", "Restore…", "Another day…"). Confirmation titles are questions naming the object ("Issue this invoice?", "Delete this draft?", "Void" plus the invoice number).
- **An adder is a plus and a noun** ("Client", "Project", "Charge", "Discount", "Tax", "Note"), with the full verb as its accessible name ("New client", "Add a charge").
- **Controls name what they act on** for assistive technology: `aria-label="Pause Halden & Co, Website redesign"`.
- **Invoice status words:** in the list a draft shows "Draft" where its number would be and no status; the others read "Due Dec 20", "Overdue · Dec 20", "Paid Dec 22" or "Void". An invoice's own tool row reads "Due Dec 20", "Overdue 3 days", "Paid Dec 22" or "Void".

## Layout

An application frame (`Shell.svelte`). `.app` is a grid of three rows filling `100dvh`: alerts (only
when there is one), the strip (`--strip`, 2.75rem, 44px), and `main`. `body` is `overflow: hidden`.
`main` holds one or two panes:

- **The board** (`section.pane.board`, labelled "Timers") is mounted for the life of the app. It is hidden, not removed, when an area covers it.
- **The desk** (`section.pane.desk`) holds History, Invoices or Clients. It scrolls on its own (`overflow-y: auto`, `scrollbar-gutter: stable`).

`App.svelte` picks one of three layers from the window, read once in `src/lib/ui/layout.svelte.ts`:

| Layer | When | What is on screen |
|---|---|---|
| `side` | Window at least 60rem wide. For the invoice builder and a single invoice, at least 80rem. | The board on the left at `--board` (`clamp(22.5rem, 32vw, 31rem)`), a `--rule` divider, the desk in the rest. With no area asked for, the desk rests on History. |
| `full` | Narrower than that, with an area open. | The area alone. The board is hidden and the strip's first cell becomes the "Timers" link. |
| `none` | Narrower than that, at home. | The board alone, as wide as the window. |

**Inside the board** (`TimerBoard.svelte`) there are three fixed parts and one that scrolls: the
start field and quick-start chips at the top, the lanes (the only part that scrolls), the one-line
backup reminder when a backup is due, and the foot. Each part's content sits in a column of
`min(100% - 2 * var(--s4), var(--column))`; `--column` is 44rem. In a board narrower than 40rem the
side margin drops to `--s3`.

**Inside the desk**, `.page` has `padding: 0 var(--s5) var(--s7)` and starts at the pane's left edge.
Its children are capped at `--measure` (60rem) for reading; the tool row is not capped. `.page.wide`
raises the cap to 72rem and is used by the invoice builder and the invoice view, which put the page
on its tray on the left and a narrow column on the right (23rem for the entry checklist, 21rem for a
draft's outline) with a `--s5` gap. An issued invoice has the page alone.

**Spacing tokens:** `--s1` 0.25rem (4px), `--s2` 0.5rem (8), `--s3` 0.75rem (12), `--s4` 1rem (16),
`--s5` 1.5rem (24), `--s6` 2rem (32), `--s7` 3rem (48), `--s8` 4rem (64). Typical use: `--s1` and
`--s2` between controls in a tool row, `--s3` row padding and form-row gaps, `--s4` between fields and
inside the paper tray, `--s5` desk side padding and inside panels, `--s6` between groups in the
Settings sheet, `--s7` under the last thing on the desk. Text indented under a float aligns at
1.125rem (1.375rem on lanes in a wide board).

**Other widths:** side panel 28rem, modal 28rem, toasts 30rem, empty-state text 34rem, a menu 12rem
to 20rem.

### Breakpoints
Layout answers to the width of a pane, not of the window. Three elements are CSS containers
(`container-type: inline-size`): `.app` is `strip`, the board pane is `board`, the desk pane is `desk`.
So the board looks the same in a 400px window as it does beside an area in a 1440px one.

| Container | Condition | What changes |
|---|---|---|
| `strip` | `max-width: 23.5rem` | Area names in the strip become icons (2.5rem squares). |
| `board` | `max-width: 39.99rem` | Compact one-row lanes, smaller digits, icon-only controls, tighter margins; start field text 1rem and its options 2.75rem tall. |
| `board` | `max-width: 22.99rem` | Stacked lanes: name and time on the first line, note and controls on the second. |
| `desk` | `max-width: 47.99rem` | The invoice builder and invoice view stack into one column; their total and filled button move from the tool row to a sticky foot. |
| `desk` | `max-width: 43.99rem` | History's search shrinks to its icon until it is used. |
| `desk` | `max-width: 39.99rem` | Desk side padding drops to `--s4`; ledger rows regroup into two lines; the paper tray reaches the pane's edges. |
| `desk` | `max-width: 32.99rem` | History's client filter is an icon until set, "Add time" is an icon, and set filters drop to a line of their own. |

Window queries are kept for what is truly about the window or the device:

- `(min-width: 60rem)` and `(min-width: 80rem)`, read with `matchMedia` in `layout.svelte.ts`: the layers above. They are the only `min-width` queries.
- `@media (max-width: 39.99rem)`: side panels become bottom sheets (a dialog is laid out against the window, not a pane).
- `@media (max-height: 22rem)`: nothing is pinned and the whole frame scrolls as one. `@media (max-height: 26rem)`: the quick-start chips hide to give the timers their height.
- `@media (pointer: coarse)`: `--hit` grows from 2.25rem to 2.75rem and field text becomes 1rem.
- `@media (hover: hover) and (pointer: fine)`: a lane without a note shows only its pencil until the pointer is near.

Form rows reflow without queries: `repeat(auto-fit, minmax(9rem, 1fr))`. The invoice paper uses
container units for its own scale.

### Narrow windows (below 60rem)
There is no separate phone layout and no bottom bar: the same strip and the same panes, one at a time.

- Home is the board, full width. Opening History, Invoices or Clients covers it.
- While the board is covered, the strip's first cell is a link back: a chevron, "Timers", and a round `--fill` count of active timers. Its accessible name is "Timers, 3 active".
- Below 23.5rem the three area names are icons with the name as `title` and `aria-label`.
- Side panels become bottom sheets (full width, `max-height: 92dvh`, top corners `--r-md`, a top rule).
- Toasts sit 3.5rem (plus the bottom safe-area inset) above the bottom edge, clear of the board's foot. Beside the board they centre over the board instead, because they come from Stop and Undo.
- The board's foot and the strip pad for the safe-area insets.

### Timer board density
`TimerBoard.svelte` sets `data-density` from the number of active timers. All lanes share one grid
(`minmax(0, 1fr) auto auto` with `subgrid` rows), which is what puts every duration on one edge.

A wide board (40rem or more; only possible when the board has the window to itself):

| Density | Timers | Digits | Row padding | Name | What changes |
|---|---|---|---|---|---|
| `solo` | 0–1 | 4.5rem (72px) | 2rem | `--t-xl` | Larger buttons (2.75rem tall, `--t-md`); note line at `--t-md`; seconds 0.42em |
| `few` | 2–4 | 2.75rem (44px) | 1.125rem | `--t-lg` | The base row: name, note line, digits over "since 10:12", labelled Pause and Stop |
| `some` | 5–8 | 2.125rem (34px) | 0.75rem | `--t-md` | Controls become icon-only squares (`--hit` wide) with a `--s2` gap |
| `many` | 9+ | 1.625rem (26px) | 0.5rem | `--t-md` | One line per timer: note moves beside the name, "Add a note" hides, only "Paused" shows as state, seconds 0.62em |

A narrow board (under 40rem; always the case beside the desk, where the board is at most 31rem):

| Density | Digits | Row padding | Name | Row |
|---|---|---|---|---|
| `solo` | 2.5rem (40px) | 1rem | `--t-lg` | One compact row |
| `few`, `some` | 1.625rem (26px) | 0.5rem | `--t-md` | One compact row |
| `many` | 1.375rem (22px) | 0.3125rem | `--t-sm` | One line; the note is reached by opening the timer |

A compact row is name over note on the left, then the duration, then two icon-only `--hit` squares
(Pause or Resume, Stop) with a `--s1` gap. The start time is not shown; only "Paused" earns a word
under the digits. Under 23rem the row stacks for every density except `many`: the name keeps the
first line beside the time, the controls drop to the note's line, and the word "Paused" is dropped
because the play icon and dimmed digits already say it. A timer running longer than ten hours
(`data-long`) keeps its warning on a line of its own in every layout.

### Named Rules
**The One Edge Rule.** Durations are right-aligned in a shared column and nothing sits to their right
except that row's controls. Ledger rows follow the same habit: the figure column is last.

**The Equal Lanes Rule.** There is one row component. Its size is a function of the count and of the
board's width, never of which timer it is. Rows do not reorder while running; a new lane opens at the top.

**The Sums Add Up Rule.** A total is shown in the same format and precision as the rows above it.

**The Panes Scroll Rule.** The window never scrolls; a pane does. What must stay reachable is pinned
inside its pane: the start field and the foot of the board, the tool row of an area.

**The Pane Width Rule.** A layout rule is written against the container it lives in (`strip`, `board`
or `desk`). The window's width decides only how many panes there are.

## Elevation & Depth

Flat. Depth is tonal (`--bg`, `--surface`, `--sunk`) and ruled. Shadows exist only on things that
float above the frame or represent a physical sheet; nothing at rest in a pane has one. In the dark
theme a shadow cannot be seen against the ground, so the tones step further apart there and a
floating layer also carries a hairline.

### Shadow Vocabulary
- **Pop** (`--shadow-pop: 0 0 0 1px light-dark(transparent, var(--rule)), 0 1px 2px light-dark(oklch(0.2 0.03 238 / 0.08), transparent), 0 10px 30px -8px light-dark(oklch(0.2 0.03 238 / 0.24), oklch(0 0 0 / 0.6))`): toasts, side panels, modals, menus, the start field's suggestion list. In light it is two soft shadows; in dark it is a 1px `--rule` ring and one deep black shadow.
- **Paper** (`--shadow-paper: 0 1px 2px oklch(0.2 0.03 238 / 0.06), 0 14px 44px -14px oklch(0.2 0.03 238 / 0.2)`): the invoice sheet only.
- One non-elevation use of `box-shadow`: a 2px `--bg` ring separating the backup-due dot from the gear.
- Menus, the start list and modals also have a real 1px `--rule` border in both themes; a side panel has one on its left edge (its top edge as a bottom sheet).
- The backdrop behind a panel or dialog is `--backdrop`: a 32% navy veil in light, a 60% near-black one in dark, so it always dims.

### Motion
State changes only; nothing decorative.

- `--ease: cubic-bezier(0.16, 1, 0.3, 1)` and `--dur: 180ms`: colour, border and background transitions on controls and rows; the switch's knob; a disclosure's chevron turning 90 degrees; toast, modal, menu and "Saved" mark entrance (`rise`: fade up from 0.5rem).
- 220ms with `--ease` (written as a literal): a new lane's entrance via `@starting-style` (fade and 0.375rem drop), the side panel's `slide-in` (1.5rem from the right) and the bottom sheet's `sheet-in` (1.5rem from below).
- History results dim to 0.55 opacity while loading with `transition: opacity 150ms 200ms`, so a read under a fifth of a second never flickers.
- `@media (prefers-reduced-motion: reduce)` sets every animation and transition duration to 0.01ms and `scroll-behavior: auto`.

### Named Rules
**The Hairline in the Dark Rule.** A floating layer in the dark theme has a border as well as a
shadow. Use `--shadow-pop`, which carries the hairline, or add a 1px `--rule` border.

## Shapes

Gently rounded controls on a ruled frame.

- **Radii:** `--r-sm` 6px (buttons, fields, strip links, menu items, row hover, focus ring, list options), `--r-md` 10px (start field, banners, toasts, modals, menus, the paper tray, the two blocks in Settings, sheet corners), `--r-full` 999px (chips, the timer count, colour swatches, the switch). Two literals: 4px inside the segmented control, 2px on the invoice sheet. Floats are circles (`border-radius: 50%`, 0.625rem; 1.125rem in the colour picker).
- **Rules:** 1px `--rule` hairlines: above and below every lane and ledger row, under the strip, under a tool row, between the board and the desk, above the board's foot and its backup reminder, between disclosure rows, around panel head and foot.
- **Control borders:** 1px `--edge`, darkening to `--ink-2` on hover and `--accent` on focus.
- **Icons:** one inline SVG family (`Icon.svelte`): 20-unit grid, 1.75 stroke, round caps and joins, `currentColor`. Play, pause, stop and the three-dot "more" are solid. Sizes in use: 14, 16, 18, and the default 20.
- **Dotted underline:** on a draft invoice, a figure that can be changed in place (hours, a discount, a tax rate) has a dotted `--edge` underline, since a touch screen has no hover to reveal it.
- The only gradient is a mask that fades the right end of the scrolling chip row.

## Components

### Buttons (`.btn`)
Plain outlined shapes; one filled primary for the main action of a pane, panel or dialog.
- **Base:** transparent, 1px `--edge`, `--r-sm`, `min-height: var(--hit)`, padding `0 0.875rem`, `--t-sm` at 500, icon gap `--s2`.
- **Hover / active:** ground `--sunk` and border `--ink-2`; pressed ground `--rule`.
- **`.primary`:** `--fill` ground and border, `--on-ink` text; hover mixes the fill 86% with `--bg`. In use: Start on the board; "Create draft" / "Save selection" in the invoice builder; "Issue invoice…" on a draft; "PDF" on an issued invoice; Save / "Add time" in the entry panel; "Download backup" in Settings only while a backup is due; the confirming button of a dialog.
- **`.quiet`:** no border, `--ink-2` text; hover `--sunk` ground and `--ink` text. Used for Stop, Pause all and Resume all, Cancel, Keep, panel close buttons, the default menu button, "+ Project".
- **`.danger`:** `--alarm` text on the normal outline; hover `--alarm` border on `--alarm-soft`. In a panel, deleting is two steps: a `.quiet.danger` button ("Delete", "Discard timer") reveals an outlined `.danger` confirm beside a quiet "Keep". On an invoice, a `.menu-item.danger` ("Delete draft…", "Void…") opens a dialog whose confirm is `.danger`.
- **`.icon`:** square, `--hit` wide. **`.lg`:** 2.75rem tall, `--t-md`, padding `0 1.125rem`.
- **Disabled:** `opacity: 0.5`, `cursor: not-allowed` (also for `aria-disabled='true'`). A disabled primary is an outline instead: `--rule` border, transparent, `--ink-3` text, full opacity.
- **Busy:** `aria-busy='true'` gives `cursor: progress` and `opacity: 0.7`.
- **`.link`:** a button that reads as a link: `--accent`, 1px underline thickening to 2px on hover, 0.125rem block padding to stay 24px tall.

### Target sizes
`--hit` is 2.25rem (36px), 2.75rem (44px) under `pointer: coarse`. Buttons, fields, checkbox rows,
icon buttons and lane controls use it. Inline text controls (`.link`, the lane name, "Today") are held
to a 24px minimum height. Smaller fixed heights, each with a taller touch value: strip links 2rem
(2.5rem), menu items 2rem (2.75rem), the board's bulk buttons 2rem (2.5rem), a value edited in place
1.75rem (2.25rem), quick-start chips 1.75rem (2.25rem). The gear is 2.25rem (2.5rem). Disclosure rows
and setting rows are 2.75rem. Start-list options are 2.5rem (2.75rem in a narrow board). Segmented
buttons are `--hit` minus 6px.

### Fields (`.field`, `.input`, `.select`, `.textarea`, `.check`)
- **Style:** `--surface` ground, 1px `--edge`, `--r-sm`, `--hit` tall, padding `0 0.625rem`. Label above at `--t-xs` 500 `--ink-2`; `.hint` in `--ink-3`; `.error-text` in `--alarm`.
- **Hover / focus:** border `--ink-2`; on focus the border turns `--accent` and the ring sits flush (`outline-offset: 0`).
- **Invalid:** `aria-invalid='true'` turns the border `--alarm`, with the message tied by `aria-describedby`.
- **Select:** native, `appearance: none`, with an inline SVG chevron. **Textarea:** min 5rem, vertical resize. **Checkbox:** native 1rem box tinted by `accent-color: var(--ink)`, in a `--hit`-tall label.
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
The one field that starts everything. A 3.25rem `--surface` box, 1px `--edge`, `--r-md`, with a play
glyph in `--ink-3`, a borderless `--t-lg` input and a primary Start button inside it. Focus is shown on
the box (`:focus-within`: `--accent` border plus a 2px outline at -1px). The list below is a `--surface`
popover with a 1px `--rule` border and `--shadow-pop`; options are 2.5rem rows with a float, bold
client and muted project; the active option has an `--accent-soft` ground. "New client" and "New
project" options lead with a plus icon. It stays at the top of the board while the lanes scroll.

### Quick-start chips
Pills for up to four recent pairings with no active timer: 1px `--rule`, `--r-full`, 1.75rem tall,
`--t-xs`, `--ink-2` text, a float, hover to `--edge` border on `--surface`. One row that scrolls
sideways and fades out at the right; it never wraps, and the fade is removed while a chip has focus.

### Timer lane (`.lane`, `TimerRow.svelte`)
Float, client (600) and project (`--ink-2`, after a middle dot), a note line beneath (a button that
becomes an inline field; "Add a note" with a pencil when empty), then digits with the state line under
them ("since 10:12" or "Paused"), then Pause/Resume and a quiet Stop. In a wide board Pause and
Resume share a minimum width so Stop never shifts; in a narrow board both controls are icon-only
squares. The name is a button that opens the timer's editor. `aria-busy='true'` dims the lane to 0.6.
With no timers the board says "Nothing running." (or, before the first client exists, "Press Enter to
start your first timer.") in `--ink-3`.

### Board foot (`TimerBoard.svelte`)
Pinned to the bottom of the board, in the same place with one timer or twelve; shown once there is a
timer or any time today. A top `--rule`, 2.75rem tall, `--t-sm`. On the left "Today" and a duration,
linking to History. On the right the bulk controls as quiet buttons with a 14px icon: "Pause all"
when two or more timers run, "Resume all" when two or more are paused, "Pause 2" / "Resume 2" when
only some of several match, and nothing with a single timer (`src/lib/ui/bulk.ts`).

Above the foot, only while a backup is due, sits the one-line reminder: a 7px `--alarm` dot, "Last
backup 9 days ago" or "Not backed up yet" in `--ink-2` at `--t-xs`, a "Download backup" link and a
plain "Later". It is 2rem tall and never pushes the timers down. The same state puts an `--alarm` dot
on the gear.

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
- **Bar:** only what stops the work takes a full-width bar above the strip: an error, or "This tab is out of date". `--alarm-soft` ground with a bottom `--alarm` rule, `role="alert"`. Everything else is a mark on its own control: an "Update" button in the strip, a dot on the gear, the reminder line in the board.
- **Toast:** `--ink` ground, `--on-ink` text, `--r-md`, `--shadow-pop`, bottom centre, in a `role="status"` `aria-live="polite"` region. Its action (default "Undo") is an outline button in `--on-ink`.

### Panels and dialogs (`Dialog.svelte`)
Native `<dialog>` opened with `showModal()`, so the browser traps and returns focus; Escape and a
backdrop click close it. `kind="panel"` is a 28rem full-height sheet on the right with a ruled head
and a scrolling body (`dialog.panel`); `kind="modal"` is a 28rem centred box (`dialog.modal`).

- **Settings** (`Settings.svelte`, at `#/settings`, opened from the gear over whatever is on screen): a head with the title and a close button, no foot and no Save button. A text field is saved when you leave it; switches and choices save at once; closing the sheet or hiding the tab saves whatever was typed. A small "Saved" mark with a tick appears by the field for 1.8 seconds. On arrival it shows the backup block (never folded away), "On your invoices" (your name and the lines under it, as one letter block), and the theme; the rest sits in disclosure rows that show their current value. Changing to a currency with different decimals still asks in a dialog.
- **Client and project panels** (`ClientPanel.svelte`, `ProjectPanel.svelte`): the name is the panel's title and also its field. Each field is kept as soon as you leave it. The foot has quiet "Archive" (or "Restore") and a two-step "Delete" on the left and an outlined "Done" on the right. There is no Save and no Cancel.
- **Entry panel** (`EntryPanel.svelte`): the one panel that is still a commitment. It opens on three things (who, the note, when); rate, billable, "Stop at" and extra stretches sit in a "More" disclosure while they hold their defaults, and stand outside it when they differ. The foot has the two-step delete on the left, then quiet "Cancel" and a primary "Save" (or "Add time"). Time that is on an invoice is shown as text with a primary "Close".
- **Modals** are for questions before something that cannot be taken back or that needs one more fact: issuing an invoice (which also asks for your name if none is set), voiding, deleting a draft, "Another day…" for a payment date, changing the currency, restoring a backup. Actions are right-aligned: a quiet way out first ("Keep as draft", "Keep the invoice"), then the confirm.

### Navigation (the strip, `Shell.svelte`)
One row, `--strip` (2.75rem) tall, at every width: `--bg` ground, a bottom `--rule`, three cells.

- **First cell:** the wordmark "Tocktivity" as plain text (700, `--t-md`, -0.015em); it is the brand, not a link. While an area covers the board it is replaced by the link back to the board: a chevron, "Timers" at 600, and a round `--fill` count of active timers. "Timers" is not a destination anywhere else, because the board is always there or one click away.
- **Areas:** History, Invoices, Clients as links 2rem tall (`--t-sm` 500 `--ink-2`, hover `--sunk`). The current one is `--ink` at 600 on a `--sunk` ground, with `aria-current="page"`. Beside the board the wordmark's cell is as wide as the board, so the links start at the divider.
- **Tools:** an "Update" button only when a new version is waiting (`--accent` border on `--accent-soft`, 600), then the gear, which opens Settings and carries an `--alarm` dot when a backup is due.

### Empty states
One plain sentence where the list would be, and an action only where one helps. No heading and no
illustration.

- `.empty` (History): `--ink-2`, at most 34rem wide, left-aligned, with one outlined button: "Nothing matches." and "Clear filters"; "No time in this period." and "Show all time"; "No time yet." (with "Start a timer" only when the board is covered).
- Elsewhere a single muted line: "Nothing running." on the board, "No clients yet." in Clients, "No invoices yet. Finished time shows up here, ready to invoice." in Invoices.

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
`min(100%, clamp(22rem, calc((100dvh - 13.5rem) / var(--ratio)), 40rem))`. A foot under the sheet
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
- **Ticking digits are silent:** the visible duration is `aria-hidden`; a `.vh` sibling gives the state and time in words ("Paused, 36 minutes"). There is no live region on a timer.
- **Navigation:** one `nav` labelled "Main"; `aria-current="page"` on the current area; narrow-strip icons keep their names in `aria-label`; the gear's name says when a backup is due.
- **Saving as you go:** Settings announces "Saved" through a polite live region.
- **Forced colours:** `.float` gains a `CanvasText` border, a paused timer's digits use `GrayText`, and the switch uses system colours.
- **Touch:** `pointer: coarse` raises `--hit` to 44px and field text to 16px.
- **Reduced motion:** see Motion.

## Do's and Don'ts

### Do:
- **Do** open a new area on the desk: a `.page` that starts with a `.toolrow` and then its object, with rows separated by 1px `--rule` hairlines.
- **Do** write layout rules against the pane (`@container board` or `@container desk`), so a screen behaves the same beside the board and alone in a small window.
- **Do** right-align durations and money in the last column, in `.dur` or `.num`, so figures share an edge.
- **Do** show seconds quietly (`.dur .qs`) wherever rows are summed, and `h:mm` where a figure stands alone.
- **Do** let a value be changed where it stands and saved when it is left; close a panel that saves as it goes with "Done".
- **Do** put rare actions in a menu and options behind a disclosure row that shows its current value.
- **Do** hide defaults, never differences: a setting at its default may sit behind "More"; one that differs, and a filter that is narrowing a list, is always in view.
- **Do** use `--ink-2` for secondary text and `--ink-3` only on `--bg`, `--surface` or `--sunk`.
- **Do** give every state a word and a control change as well as any colour.
- **Do** keep controls at `--hit` and inline text controls at 24px or more.
- **Do** write labels in sentence case and buttons as verbs that name their object.
- **Do** build panels and dialogs on native `<dialog>`, and give every floating layer `--shadow-pop`, so that in dark it has a border as well as a shadow.
- **Do** lay the invoice page on the paper tray.

### Don't:
- **Don't** show a page title that repeats a navigation label. The strip names the area; keep a `.vh` heading for screen readers.
- **Don't** put more than one filled button in a pane, sheet or dialog. On the board it is Start.
- **Don't** add a Save button except for a real commitment (saving an entry, creating a draft, issuing an invoice). Settings, clients, projects and draft figures save as you go.
- **Don't** unmount, replace or mirror the timer board, and don't make it a hero: timers are equals.
- **Don't** add a bottom bar, an icon rail or a second strip. One frame at every width.
- **Don't** let the window scroll, and don't size a layout by the window when it lives in a pane.
- **Don't** use hue outside the client float, the accent (focus, selection, links, a set filter) and the alarm (overdue, errors, a backup that is due).
- **Don't** give a client a colour with a hue between 15 and 45.
- **Don't** fill a control with `--ink` in place of `--fill`.
- **Don't** use cards as structure. Lists are ruled rows; boxes are for fields, banners, the paper tray and floating layers.
- **Don't** lay out a screen as a form of labelled boxes when its values can be read as a row and edited in place.
- **Don't** add charts, tiles, KPI figures or hero metrics. Today's total is one quiet line.
- **Don't** add eyebrow labels, uppercase or letter-spaced text.
- **Don't** set durations in the interface font or in a monospaced face.
- **Don't** put a shadow on anything at rest in a pane, or rely on a shadow alone to lift a layer in dark.
- **Don't** theme the invoice paper, or label its columns Quantity or Unit Price.
- **Don't** let a total use a different precision from the rows it sums.
- **Don't** blink the colon or animate anything that is not a state change.
