---
name: Tocktivity
description: A calm multi-timer time tracker and invoicing tool for freelancers. One column of equal timer lanes, every duration on one right-hand edge.
colors:
  bg: "oklch(0.985 0.005 215)"
  bg-dark: "oklch(0.185 0.02 238)"
  surface: "oklch(1 0 0)"
  surface-dark: "oklch(0.225 0.022 238)"
  sunk: "oklch(0.958 0.009 218)"
  sunk-dark: "oklch(0.262 0.025 238)"
  ink: "oklch(0.24 0.035 238)"
  ink-dark: "oklch(0.95 0.008 215)"
  ink-2: "oklch(0.42 0.03 236)"
  ink-2-dark: "oklch(0.8 0.015 222)"
  ink-3: "oklch(0.52 0.025 234)"
  ink-3-dark: "oklch(0.69 0.018 226)"
  rule: "oklch(0.905 0.009 222)"
  rule-dark: "oklch(0.3 0.022 236)"
  edge: "oklch(0.6 0.022 232)"
  edge-dark: "oklch(0.56 0.025 232)"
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
  button-primary: { backgroundColor: "{colors.ink}", textColor: "{colors.bg}", typography: "{typography.control}", rounded: "{rounded.sm}", padding: "0 0.875rem", height: "2.25rem" }
  button-primary-disabled: { backgroundColor: "transparent", textColor: "{colors.ink-3}" }
  button-quiet: { backgroundColor: "transparent", textColor: "{colors.ink-2}", rounded: "{rounded.sm}" }
  button-danger: { backgroundColor: "transparent", textColor: "{colors.alarm}", rounded: "{rounded.sm}" }
  button-danger-hover: { backgroundColor: "{colors.alarm-soft}", textColor: "{colors.alarm}" }
  input: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.sm}", padding: "0 0.625rem", height: "2.25rem" }
  start-field: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.md}", padding: "0 0.4375rem 0 1rem", height: "3.25rem" }
  chip: { backgroundColor: "transparent", textColor: "{colors.ink-2}", rounded: "{rounded.full}", padding: "0 0.75rem 0 0.625rem", height: "2rem" }
  segmented-selected: { backgroundColor: "{colors.ink}", textColor: "{colors.bg}", rounded: "4px" }
  toast: { backgroundColor: "{colors.ink}", textColor: "{colors.bg}", rounded: "{rounded.md}", padding: "0.75rem 0.75rem 0.75rem 1rem" }
  banner: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.md}", padding: "0.75rem 1rem" }
  float: { backgroundColor: "{colors.float-7}", rounded: "50%", size: "0.625rem" }
---

# Design System: Tocktivity

Recorded from the shipped code on 2026-12-13. Token values in the frontmatter are copied from
`src/styles/tokens.css`; a `-dark` key is the second argument of that token's `light-dark()` pair.
Where this file and the code disagree, the code is right and this file is stale.

## Overview

**Creative North Star: "The Pool-Deck Timing Board"**

A timing board, not a dashboard. Every running job is an equal lane in one column, and every
duration ends on the same right-hand edge, so one glance down that edge reads the whole day. The
ground is tile white with a faint aqua cast, the ink is deep-water navy, and lanes are separated by
hairline rules. The interface is glanced at far more than it is operated, so it stays still: nothing
on the Timers screen is a metric, and the only thing that moves is the seconds.

The same restraint carries to History, Invoices, Clients and Settings: ruled ledger rows instead of
cards, one type family for words, one condensed digit face for durations, and outlined controls with
an ink-filled primary. The invoice is the one object that leaves the app, so it is a white page with
its own fixed palette in both themes.

**Key Characteristics:**
- One centred column (`--column: 47.5rem`, 760px); the invoice builder and invoice view widen to 66rem for a form beside a page.
- Durations right-aligned in one shared grid column, set in condensed tabular digits.
- Hue only on the client float (a 10px disc), the water-blue focus/selection/link colour, and the red kept for overdue and errors.
- Structure by hairline rules, not boxes. Boxes are reserved for the start field, fields, banners and floating layers.
- Timers are equals: row size follows how many timers there are, never which one it is.
- No charts, tiles, hero metrics, sidebars or eyebrow labels. One quiet line gives today's total.
- Sentence-case labels and plain verbs; controls name what they act on.

## Colors

Near-neutral navy and tile white, all in OKLCH, each token a `light-dark()` pair. The theme follows
the system (`color-scheme: light dark`) and can be pinned with `:root[data-theme='light'|'dark']`,
applied before first paint by an inline script in `index.html` from `localStorage['tocktivity:theme']`.

Hex values below are sRGB conversions computed for this document, for reference only; the OKLCH
values are the source. Three light values fall slightly outside sRGB and are shown clipped (`--accent`,
`--alarm-soft`, `--float-1`).

### Primary
| Token | Light | Dark | Role |
|---|---|---|---|
| `--accent` | `oklch(0.5 0.14 248)` ≈ #0066ae | `oklch(0.78 0.1 235)` ≈ #74c2ee | Focus ring, focused field border, links and `.link` buttons, text caret |
| `--accent-soft` | `oklch(0.93 0.035 235)` ≈ #d2ecfc | `oklch(0.33 0.055 242)` ≈ #19394f | Text selection, the highlighted option in the start list |

### Secondary
| Token | Light | Dark | Role |
|---|---|---|---|
| `--alarm` | `oklch(0.52 0.19 28)` ≈ #be241f | `oklch(0.76 0.14 28)` ≈ #fd8c7e | Overdue status, field errors, invalid field border, danger button text, alarm banner border |
| `--alarm-soft` | `oklch(0.955 0.025 28)` ≈ #ffeae7 | `oklch(0.3 0.06 28)` ≈ #47211c | Alarm banner ground, danger button hover ground |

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
| `--bg` | `oklch(0.985 0.005 215)` ≈ #f7fbfc | `oklch(0.185 0.02 238)` ≈ #0a141b | Page ground, top bar, phone tab bar, sticky invoice footer |
| `--surface` | `oklch(1 0 0)` #ffffff | `oklch(0.225 0.022 238)` ≈ #121d25 | Fields, start field, start list, banners, panels and dialogs |
| `--sunk` | `oklch(0.958 0.009 218)` ≈ #ebf3f5 | `oklch(0.262 0.025 238)` ≈ #19262f | Hover ground for buttons, rows, nav links, notes |
| `--ink` | `oklch(0.24 0.035 238)` ≈ #0e222e | `oklch(0.95 0.008 215)` ≈ #e9f0f2 | Text, digits, primary button fill, toast ground, selected segment, checkbox `accent-color` |
| `--ink-2` | `oklch(0.42 0.03 236)` ≈ #3e505b | `oklch(0.8 0.015 222)` ≈ #b4c0c5 | Secondary text: project names, notes, field labels, quiet seconds (`.qs`), `.muted` |
| `--ink-3` | `oklch(0.52 0.025 234)` ≈ #5b6c75 | `oklch(0.69 0.018 226)` ≈ #909ea4 | Tertiary text: placeholders, hints, lane seconds, "since 10:12", tags, a paused timer's digits, `.faint` |
| `--rule` | `oklch(0.905 0.009 222)` ≈ #dae1e4 | `oklch(0.3 0.022 236)` ≈ #233037 | Hairlines between lanes and ledger rows, section dividers, chip and dialog borders |
| `--edge` | `oklch(0.6 0.022 232)` ≈ #74838b | `oklch(0.56 0.025 232)` ≈ #667781 | Borders of controls (buttons, fields, segmented control, banners), scrollbar thumb |
| `--on-ink` | `var(--bg)` | `var(--bg)` | Text on an ink fill |

Fixed values outside the pairs: the dialog backdrop is `oklch(0.2 0.03 238 / 0.32)` in both themes;
the invoice paper has its own palette (see Components).

### Contrast
Computed for this document from the token values (WCAG 2 ratio, sRGB, clipped where noted above). Not
measured in a browser.

| Pair | Light | Dark |
|---|---|---|
| `--ink` on `--bg` / `--surface` / `--sunk` | 15.7 / 16.4 / 14.5 | 16.1 / 14.8 / 13.3 |
| `--ink-2` on `--bg` / `--surface` / `--sunk` | 8.1 / 8.4 / 7.5 | 10.0 / 9.2 / 8.3 |
| `--ink-3` on `--bg` / `--surface` / `--sunk` | 5.3 / 5.5 / 4.9 | 6.7 / 6.2 / 5.6 |
| `--ink-3` on `--accent-soft` | 4.48 (fails 4.5) | 4.40 (fails 4.5) |
| `--ink-2` on `--accent-soft` | 6.9 | 6.5 |
| `--on-ink` on `--ink` (primary button, toast) | 15.7 | 16.1 |
| `--accent` on `--bg` / `--surface` | 5.7 / 6.0 | 9.5 / 8.7 |
| `--alarm` on `--bg` / `--surface` / `--alarm-soft` | 5.8 / 6.1 / 5.3 | 8.2 / 7.5 / 6.2 |
| `--edge` (control border) on `--bg` / `--surface` | 3.8 / 3.9 | 4.0 / 3.7 |
| Floats on `--bg` (lowest to highest) | 3.05 (`--float-4`) to 4.44 | 7.5 to 9.8 |

`--ink-3` must not sit on `--accent-soft`; the start list switches its "Recent" tag to `--ink-2` on
the highlighted row for this reason. `--rule` is 1.3:1 against `--bg` and is decorative separation
only, never the sole boundary of a control.

### Named Rules
**The Float-Only Hue Rule.** Hue appears in three places and nowhere else: a client's float, the
water-blue accent for focus, selection and links, and the red alarm for overdue and errors. Buttons,
headings, rows and statuses other than "Overdue" are ink on ground.

**The Alarm Band Rule.** No client colour has a hue between 15 and 45. Nothing decorative can be
mistaken for an alarm.

**The Not-Colour-Alone Rule.** State is carried by a word and a control change as well as colour: a
paused lane dims its digits to `--ink-3`, says "Paused" in weight 600, and its button becomes Resume
with a play icon. A void invoice is struck through; overdue is red and weight 600.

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
| `--t-xs` | 0.8125 | 13 | Field labels, hints, error text, tags, lane state line |
| `--t-sm` | 0.875 | 14 | Buttons, nav links, chips, notes, banners, toasts, status words, secondary lines |
| `--t-md` | 0.9375 | 15 | Body (the `body` size), `h3`, group headings, lane names at five or more timers |
| `--t-lg` | 1.0625 | 17 | `h2`, wordmark, start field text, lane names at two to four timers, row durations in History |
| `--t-xl` | 1.375 | 22 | `h1`, the lane name of a single timer |
| `--t-2xl` | 1.75 | 28 | Defined in `tokens.css`; no use found in the stylesheets or component styles read |

Lane digits have their own sizes per density (see Layout). The Shell uses two literal sizes below the
scale, 0.75rem (phone tab labels, the active-timer count) and 0.6875rem (the count on a phone tab icon).

### Hierarchy
- **Digits** (500, `--digits` 2.75rem by default, line-height 1, letter-spacing -0.01em): live timer durations. Other durations (`.dur`) take the size of their context at 500 or 600.
- **Page title** (`h1`, 600, `--t-xl`, 1.25, -0.01em, `text-wrap: balance`): one per screen. On Timers it is visually hidden.
- **Section title** (`h2`, 600, `--t-lg`, 1.25): Settings sections, panel titles, empty states. Several screens set list headings to `--t-md`.
- **Body** (400, `--t-md`, 1.5): everything else. Textareas use 1.45.
- **Control** (500, `--t-sm`, 1): buttons, segmented control, top navigation.
- **Label** (500, `--t-xs`, `--ink-2`): field labels, sentence case, above the field.

Weights in use: 400, 500, 600, and 700 for the wordmark, the current phone tab, the invoice builder's
sum, and the invoice paper. The lane's client name is 600 inside a 400 heading; the project is 400 in `--ink-2`.

### Named Rules
**The Quiet Seconds Rule.** Hours and minutes are loud; seconds are small and muted. On a lane,
`.ss` is 0.5em of the digits (0.42em for a single timer, 0.62em at nine or more), weight 500,
`--ink-3`. Everywhere else, `.dur .qs` is `max(0.68em, 0.6875rem)` (never under 11px), weight 400,
`--ink-2`. The colon never blinks. A preference ("Show seconds on running timers") can hide lane seconds.

**The Tabular Rule.** `body` sets `font-variant-numeric: tabular-nums`; `.dur` adds
`font-feature-settings: 'tnum'` and `white-space: nowrap`; `.num` does the same for money in the
interface font. A figure never changes width as it ticks and never wraps.

### Formats and wording
- **Live timer:** `h:mm:ss` with quiet seconds (`clockParts`): `1:42:07`. Hours are not zero-padded.
- **Rows that are summed** (History rows and their day/week/month totals, the entry list in the invoice builder): `h:mm` plus quiet seconds, so a total equals the sum of the rows above it.
- **A figure that stands alone** (Today on Timers, "Ready to invoice", the browser tab title): `h:mm` (`hm`, minutes floored).
- **Invoices:** decimal hours to exactly two places (`formatHours`: `3.59`), so Hours × Hourly Rate visibly equals Amount.
- **Money:** `Intl.NumberFormat` currency style in the invoice's locale and currency, with the currency's own fraction digits; computed in minor units, never floats.
- **Dates:** invoice dates use `Intl.DateTimeFormat` `dateStyle: 'medium'` (`Dec 13, 2026`), formatted in UTC so a calendar date cannot shift. History headings use weekday, short month and day (`Friday, Dec 11`). Times of day use `hour: 'numeric', minute: '2-digit'` in the device locale.
- **Invoice columns** are "Description", "Hours", "Hourly Rate", "Amount". Never Quantity, Unit Price, Item or Product. Other invoice labels: "Invoice number", "Invoice date", "Due date", "Service period", "Bill to", "Amount due", "Subtotal", "Total (USD)", "Payment instructions", "Paid on", "Draft", "Void".
- **Labels are sentence case** ("Ready to invoice", "Discount and tax", "Line under your name"). There is no uppercase and no letter-spaced text anywhere in the app styles. The one title-case label is "Hourly Rate".
- **Buttons are a verb, or a verb and its object:** Start, Pause, Resume, Stop, Pause all, Save, Cancel, Add time, New invoice, Export CSV, Issue invoice, Delete draft, Keep the invoice. An ellipsis marks a button that opens a confirmation ("Issue invoice…", "Void this invoice…"). Confirmation titles are questions naming the object ("Issue this invoice?", "Void" plus the invoice number).
- **Controls name what they act on** for assistive technology: `aria-label="Pause Halden & Co, Website redesign"`.
- **Invoice status words:** "Not issued yet", "Issued", "Overdue", "Paid", "Void".

## Layout

One centred column. `.page` is `width: min(100% - 2 * var(--s4), var(--column))` with
`padding-block: var(--s6) var(--s8)`; `--column` is 47.5rem (760px). `.page.wide` sets `--column: 66rem`
(1056px) and is used only by the invoice builder and the invoice view, which split into a form column
(27rem and 25rem) and a sticky invoice preview (max 40rem and 38rem) with a `--s7` gap. The top bar is
`--bar` (3.5rem) tall, sticky, full width, with a bottom rule.

**Spacing tokens:** `--s1` 0.25rem (4px), `--s2` 0.5rem (8), `--s3` 0.75rem (12), `--s4` 1rem (16),
`--s5` 1.5rem (24), `--s6` 2rem (32), `--s7` 3rem (48), `--s8` 4rem (64). Typical use: `--s2` between
buttons, `--s3` row padding and form-row gaps, `--s4` between fields and grid columns, `--s5` under a
page head and inside panels, `--s6` between groups, `--s7` between Settings sections. Text indented
under a float aligns at 1.125rem (1.375rem on lanes at desktop width).

**Other widths:** side panel 27rem, modal 28rem, toasts 30rem, empty-state text 34rem, Settings prose 38rem.

### Breakpoints
Three queries carry all responsive behaviour, written in rem:

- `@media (max-width: 39.99rem)`: the phone layout (under 640px).
- `@media (max-width: 59.99rem)`: the invoice builder and invoice view stack into one column and the preview stops being sticky (under 960px).
- `@media (pointer: coarse)`: `--hit` grows from 2.25rem to 2.75rem and field text becomes 1rem.

There are no `min-width` queries and no container queries for layout; the invoice paper uses container
units for its own scale. Form rows reflow without queries: `repeat(auto-fit, minmax(9rem, 1fr))`.

### Phone layout (`max-width: 39.99rem`)
- The top bar drops to 3rem and keeps only the wordmark and the Settings gear; the four text links hide.
- A fixed bottom tab bar appears: four equal columns (Timers, History, Invoices, Clients), each a 22px icon over a 0.75rem label, `--bar` tall plus `env(safe-area-inset-bottom)`, top rule, `--bg` ground. The current tab is `--ink` at weight 700; others are `--ink-2` at 500. `main` gains matching bottom padding.
- Side panels become bottom sheets (full width, `max-height: 92dvh`, top corners `--r-md`); toasts and the invoice builder's sticky footer sit above the tab bar.
- Ledger rows regroup into two lines; History shows only the Period filter until "More filters" is opened.

### Timer board density
`TimerBoard.svelte` sets `data-density` from the number of active timers. All lanes share one grid
(`minmax(0, 1fr) auto auto` with `subgrid` rows), which is what puts every duration on one edge.

| Density | Timers | Digits | Row padding | Name | What changes |
|---|---|---|---|---|---|
| `solo` | 0–1 | 4.5rem (72px) | 2rem | `--t-xl` | Larger buttons (2.75rem tall, `--t-md`); note line at `--t-md`; seconds 0.42em |
| `few` | 2–4 | 2.75rem (44px) | 1.125rem | `--t-lg` | The base row: name, note line, digits over "since 10:12", labelled Pause and Stop |
| `some` | 5–8 | 2.125rem (34px) | 0.75rem | `--t-md` | Controls become icon-only squares (`--hit` wide) with a `--s2` gap |
| `many` | 9+ | 1.625rem (26px) | 0.5rem | `--t-md` | One line per timer: note moves beside the name, "Add a note" hides, only "Paused" shows as state, seconds 0.62em |

On phones the digits are 3.5rem / 2.25rem / 1.75rem / 1.5rem and controls are always icon-only
2.75rem squares. `solo` and `few` use two rows (name and duration, then note and controls) with
client and project stacked; `some` and `many` use one row and hide the note, which is reached by
opening the timer. A timer running longer than ten hours (`data-long`) keeps its warning on a line of
its own in every layout.

### Named Rules
**The One Edge Rule.** Durations are right-aligned in a shared column and nothing sits to their right
except that row's controls. Ledger rows follow the same habit: the figure column is last.

**The Equal Lanes Rule.** There is one row component. Its size is a function of the count, never of
which timer it is. Rows do not reorder while running; a new lane opens at the top.

**The Sums Add Up Rule.** A total is shown in the same format and precision as the rows above it.

## Elevation & Depth

Flat. Depth is tonal (`--bg`, `--surface`, `--sunk`) and ruled. Shadows exist only on things that
float above the page or represent a physical sheet; nothing at rest in the column has one.

### Shadow Vocabulary
- **Pop** (`--shadow-pop: 0 1px 2px oklch(0.2 0.03 238 / 0.08), 0 10px 30px -8px oklch(0.2 0.03 238 / 0.24)`): toasts, side panels, modals, the start field's suggestion list.
- **Paper** (`--shadow-paper: 0 1px 2px oklch(0.2 0.03 238 / 0.06), 0 14px 44px -14px oklch(0.2 0.03 238 / 0.2)`): the invoice sheet only.
- Two non-elevation uses of `box-shadow`: the current top-nav link's underline (`inset 0 -2px 0 var(--ink)`) and a 2px `--bg` ring separating the count badge from a phone tab icon.

### Motion
State changes only; nothing decorative.

- `--ease: cubic-bezier(0.16, 1, 0.3, 1)` and `--dur: 180ms`: colour, border and background transitions on controls and rows; toast and modal entrance (`rise`: fade up from 0.5rem).
- 220ms with `--ease` (written as a literal): a new lane's entrance via `@starting-style` (fade and 0.375rem drop), the side panel's `slide-in` (1.5rem from the right) and the phone sheet's `sheet-in` (1.5rem from below).
- History results dim to 0.55 opacity while loading with `transition: opacity 150ms 200ms`, so a read under a fifth of a second never flickers.
- `@media (prefers-reduced-motion: reduce)` sets every animation and transition duration to 0.01ms and `scroll-behavior: auto`.

## Shapes

Gently rounded controls on a ruled page.

- **Radii:** `--r-sm` 6px (buttons, fields, row hover, focus ring, list options), `--r-md` 10px (start field, banners, toasts, modals, popover, sheet corners), `--r-full` 999px (chips, count badges, colour swatches). Two literals: 4px inside the segmented control, 2px on the invoice sheet. Floats are circles (`border-radius: 50%`, 0.625rem; 1.125rem in the colour picker).
- **Rules:** 1px `--rule` hairlines: above and below every lane and ledger row, under the top bar, above the tab bar, between Settings sections, around panel head and foot.
- **Control borders:** 1px `--edge`, darkening to `--ink-2` on hover and `--accent` on focus.
- **Icons:** one inline SVG family (`Icon.svelte`): 20-unit grid, 1.75 stroke, round caps and joins, `currentColor`. Play, pause and stop are solid. Sizes in use: 14, 16, 18, 20, 22.
- The only gradient is a mask that fades the right end of the scrolling chip row.

## Components

### Buttons (`.btn`)
Plain outlined shapes; one ink-filled primary for the main action of a view or form.
- **Base:** transparent, 1px `--edge`, `--r-sm`, `min-height: var(--hit)`, padding `0 0.875rem`, `--t-sm` at 500, icon gap `--s2`.
- **Hover / active:** ground `--sunk` and border `--ink-2`; pressed ground `--rule`.
- **`.primary`:** `--ink` fill, `--on-ink` text; hover mixes the ink 86% with `--bg`.
- **`.quiet`:** no border, `--ink-2` text; hover `--sunk` ground and `--ink` text. Used for Stop, Pause all, Cancel, Keep, Later, panel close buttons and the gear.
- **`.danger`:** `--alarm` text on the normal outline; hover `--alarm` border on `--alarm-soft`. Deleting is two steps: a `.quiet.danger` button ("Delete", "Delete draft") reveals an outlined `.danger` confirm beside a quiet "Keep".
- **`.icon`:** square, `--hit` wide. **`.lg`:** 2.75rem tall, `--t-md`, padding `0 1.125rem`.
- **Disabled:** `opacity: 0.5`, `cursor: not-allowed` (also for `aria-disabled='true'`). A disabled primary is an outline instead: `--rule` border, transparent, `--ink-3` text, full opacity.
- **Busy:** `aria-busy='true'` gives `cursor: progress` and `opacity: 0.7`.
- **`.link`:** a button that reads as a link: `--accent`, 1px underline thickening to 2px on hover, 0.125rem block padding to stay 24px tall.

### Target sizes
`--hit` is 2.25rem (36px), 2.75rem (44px) under `pointer: coarse`. Buttons, fields, checkbox rows and
icon buttons use it. Inline text controls (`.link`, the lane name, "Today", the back link) are held to
a 24px minimum height. Under `max-width: 39.99rem`, lane controls are 2.75rem squares, start-list
options grow from 2.5rem to 2.75rem, and chips from 2rem to 2.25rem. Segmented buttons are `--hit` minus 6px.

### Fields (`.field`, `.input`, `.select`, `.textarea`, `.check`)
- **Style:** `--surface` ground, 1px `--edge`, `--r-sm`, `--hit` tall, padding `0 0.625rem`. Label above at `--t-xs` 500 `--ink-2`; `.hint` in `--ink-3`; `.error-text` in `--alarm`.
- **Hover / focus:** border `--ink-2`; on focus the border turns `--accent` and the ring sits flush (`outline-offset: 0`).
- **Invalid:** `aria-invalid='true'` turns the border `--alarm`, with the message tied by `aria-describedby`.
- **Select:** native, `appearance: none`, with an inline SVG chevron. **Textarea:** min 5rem, vertical resize. **Checkbox:** native 1rem box tinted by `accent-color: var(--ink)`, in a `--hit`-tall label.
- **Touch:** under `pointer: coarse`, fields and the lane note input are 1rem so iOS does not zoom on focus.

### Segmented control (`.seg`)
A 1px `--edge` frame with 2px padding; buttons at `--t-sm` 500 in `--ink-2`. The selected button
(`aria-pressed='true'` or `aria-checked='true'`) is `--ink` fill with `--on-ink` text. Used for Day /
Week / Month, paper size and theme, inside `role="group"`.

### Start field (`StartField.svelte`)
The one field that starts everything. A 3.25rem `--surface` box, 1px `--edge`, `--r-md`, with a play
glyph in `--ink-3`, a borderless `--t-lg` input and a primary Start button inside it. Focus is shown on
the box (`:focus-within`: `--accent` border plus a 2px outline at -1px). The list below is a `--surface`
popover with `--shadow-pop`; options are 2.5rem rows with a float, bold client, muted project and a
"Recent" tag; the active option has an `--accent-soft` ground. "New client" and "New project" options
lead with a plus icon.

### Quick-start chips
Pills for recent pairings with no active timer: 1px `--rule`, `--r-full`, `--ink-2` text, a float, hover
to `--edge` border on `--surface`. One row that scrolls sideways and fades out at the right; it never wraps.

### Timer lane (`.lane`, `TimerRow.svelte`)
Float, client (600) and project (`--ink-2`, after a middle dot), a note line beneath (a button that
becomes an inline field; "Add a note" with a pencil when empty), then digits with the state line under
them ("since 10:12" or "Paused"), then Pause/Resume and a quiet Stop. Pause and Resume share a minimum
width so Stop never shifts. `aria-busy='true'` dims the lane to 0.6. The footer line is "Today" with a
duration linking to History and, when two or more are running, a quiet "Pause all".

### Ledger rows (`.ledger`, `.rowlink`)
History, Invoices and Clients are ruled lists. Each row is a grid link or button that bleeds `--s2`
past the column on both sides and takes a `--sunk` ground with `--r-sm` on hover. Group headers carry
the heading on the left and the total on the right.

### Status words (`.status`)
Text only, `--t-sm` in `--ink-2`. Overdue is `--alarm` at 600; draft is `--ink-3`; void is `--ink-3`
struck through. No pills or badges. Small tags ("Recent", "Running", "Paused", "Not billable", an invoice number or "On a draft") are `--t-xs` `--ink-3` text.

### Banners and toasts
- **Banner:** a message with its actions: `--surface`, 1px `--edge`, `--r-md`, `--t-sm`. `data-tone='alarm'` uses the `--alarm` border on `--alarm-soft`. Alarm banners carry `role="alert"`.
- **Toast:** `--ink` ground, `--on-ink` text, `--r-md`, `--shadow-pop`, bottom centre, in a `role="status"` `aria-live="polite"` region. Its action (default "Undo") is an outline button in `--on-ink`.

### Panels and dialogs (`Dialog.svelte`)
Native `<dialog>` opened with `showModal()`, so the browser traps and returns focus; Escape and a
backdrop click close it. `kind="panel"` is a 27rem full-height sheet on the right with a ruled head,
scrolling body and a right-aligned footer (destructive action on the left, primary last); it edits a
time entry, client or project. `kind="modal"` is a 28rem centred box for confirmations and restore.

### Navigation (`Shell.svelte`)
Wordmark (700, `--t-lg`, -0.015em), four text links (`--t-sm` 500 `--ink-2`, hover `--sunk`), and a
quiet gear button for Settings. The current link is `--ink` at 600 with a 2px ink underline. When
timers are active and you are on another screen, "Timers" carries a round ink count badge. Phone
behaviour is under Layout.

### Empty states (`.empty`)
A heading and one or two sentences, left-aligned in the column, at most 34rem wide, with an action
where one exists. No illustration.

### Invoice paper (`InvoicePaper.svelte`)
A white sheet at the paper's real aspect ratio (A4 1.4142, Letter 1.2941), with `--shadow-paper` and
`color-scheme: light`. It ignores the theme because it is a preview of the PDF that gets sent: the
same `InvoiceDocument` object, already formatted, printed twice.

- **Palette (fixed, shared with `src/lib/pdf/definition.ts`):** ink `#0e1f29`, muted `#4a5d66`, rule `#b9c6cb`, accent `#013441` (business name only), ground `#fff`. Contrast on white: 16.8, 6.9 and 13.4 for the three text colours. On screen a void mark is `oklch(0.52 0.19 28)`.
- **Scale:** the base size is `max(1.68cqw, 7px)` of the sheet's width; everything else is in em: title 3em, amount due 2em, business name 1.65em, grand total 1.45em, client 1.25em, labels 0.9em. Weights are 400 and 700. Padding is `8cqw 8cqw 7cqw`.
- **Rules:** 1.5px ink under the column heads, under the last line and above the grand total; 1px `--p-rule` between lines. Numeric columns are right-aligned tabular figures.
- **PDF sizes (points):** body 10, title 26, business 14, client name 11, amount due 17, total 14, small labels 8.5, notes 9.25, footer 8; side margins 48; rules 0.75 and 0.4; figures use `tnum` and `lnum`.

**The White Page Rule.** The invoice never takes app tokens or the dark theme. Its four colours are
literals shared with the PDF.

### Accessibility commitments in the code
- **Skip link:** "Skip to content", first in the DOM, off-screen until `:focus-visible`; it moves focus to `main#main` (`tabindex="-1"`) itself because the hash is the route.
- **Focus:** `:focus-visible` is `outline: 2px solid var(--accent); outline-offset: 2px` on everything; fields and the start box draw it flush. Custom inputs (colour swatches, the file picker) show it with `:has(input:focus-visible)`.
- **Start field:** `role="combobox"` with `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` and `aria-activedescendant`; the list is `role="listbox"` with `role="option"` and `aria-selected`; arrow keys, Enter and Escape are handled on the input.
- **Ticking digits are silent:** the visible duration is `aria-hidden`; a `.vh` sibling gives the state and time in words ("Paused, 36 minutes"). There is no live region on a timer.
- **Navigation:** `aria-current="page"` on both the top links and the phone tabs; both `nav` elements are labelled "Main".
- **Forced colours:** `.float` gains a `CanvasText` border and a paused timer's digits use `GrayText`.
- **Touch:** `pointer: coarse` raises `--hit` to 44px and field text to 16px.
- **Reduced motion:** see Motion.

## Do's and Don'ts

### Do:
- **Do** put a new screen in the 47.5rem column and separate its rows with 1px `--rule` hairlines.
- **Do** right-align durations and money in the last column, in `.dur` or `.num`, so figures share an edge.
- **Do** show seconds quietly (`.dur .qs`) wherever rows are summed, and `h:mm` where a figure stands alone.
- **Do** use `--ink-2` for secondary text and `--ink-3` only on `--bg`, `--surface` or `--sunk`.
- **Do** give every state a word and a control change as well as any colour.
- **Do** keep controls at `--hit` and inline text controls at 24px or more.
- **Do** write labels in sentence case and buttons as verbs that name their object.
- **Do** build floating layers on native `<dialog>` with `--shadow-pop`.

### Don't:
- **Don't** add a second column, sidebar, or hero timer. One column; timers are equals.
- **Don't** use hue outside the client float, the accent (focus, selection, links) and the alarm (overdue, errors).
- **Don't** give a client a colour with a hue between 15 and 45.
- **Don't** use cards as structure. Lists are ruled rows; boxes are for fields, banners and floating layers.
- **Don't** add charts, tiles, KPI figures or hero metrics. Today's total is one quiet line.
- **Don't** add eyebrow labels, uppercase or letter-spaced text.
- **Don't** set durations in the interface font or in a monospaced face.
- **Don't** put a shadow on anything at rest in the column.
- **Don't** theme the invoice paper, or label its columns Quantity or Unit Price.
- **Don't** let a total use a different precision from the rows it sums.
- **Don't** blink the colon or animate anything that is not a state change.
