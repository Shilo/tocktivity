By Claude Fable 5.2 (model ID `claude-fable-5-2`), 14 December 2026.

# The frame, second proposal: timers alone, areas on request

Replaces the frame in D20. Sizes are arithmetic, not measured from a build.

## 1. Navigation

**A 48px icon rail on the left from 600px; below that, a bottom bar with a word under each icon.** Items: Timers,
History, Invoices, Clients, and Settings at the foot.

- **Not the strip:** rows need height, and a desktop window has width to spare. The strip also puts four words above
  the timers.
- **Not a single menu button** (nearest to Klocked): two clicks per visit, and the way back is hidden.
- **No rail on phones:** D20's objection stands, and touch needs permanent labels.

**Labels.** A tooltip on hover and keyboard focus. A chevron at the rail's foot widens it to 184px with words. From
1100px that pushes the content and is remembered; narrower, it overlays and closes after a choice. Rejected:
widening on hover, which fires by accident.

**Brand.** The favicon mark tops the rail, with "Tocktivity" beside it when widened. On phones the name is on the
empty home and in Settings.

**Notices.** Rail items above Settings, present only while true: *Update* and *Back up* (one click downloads). No
"Later": they stay until done. On phones: a dot on the Settings tab and the first row of Settings.

## 2. Home: timers only

**Fit rule.** Row height is the list's height divided by the number of timers, between 44px (48px for touch) and
220px. Digits are 42% of the row height, at most 11% of the list's width (18% when the name sits above), between
22px and 128px. Built as a size container given the count as a custom property; the density steps in
`lanes.css` go. The column is at most 60rem wide. Up to three timers are centred vertically.

**A row:** colour dot, client · project, digits, pause or resume, stop. Paused is dimmed digits and a play glyph.
Under 30rem wide, rows of 112px or more put the name above the digits.

| Timers | 1440 × 900 | 800 × 700 | 390 × 844 |
|---|---|---|---|
| 0 | Start field, four recent jobs, backup line if due | Same | Same, under the name |
| 1 | Row 220px, digits 92px | 220px, 79px | 220px, 64px |
| 4 | 213px, 89px | 163px, 68px | 176px, 64px |
| 12 | 71px, 30px | 54px, 23px | 58px on one line, 24px |
| Scrolls from | 20 timers | 15 | 15 |

**What leaves or goes quiet**

- *Start field and chips:* "+ New timer" (N) in the foot opens a right-hand panel holding the field, the recents
  and a note.
- *Note line and pencil:* in the timer's panel (click the name). A note shows only when two rows share a client and
  project.
- *"since 9:12" and "Paused":* gone.
- *Pause and stop:* stay; stop is a quiet glyph.
- *Foot:* one line: + New timer, today's total, Pause all or Resume all (D22).
- *Backup line:* the rail item; a line only on the empty home.

**Count, four timers.** 1440px: about 91 today (strip 5, start field 3, chips 3, rows 25, foot 2, History 53), 30
proposed (rail 7, rows 20, foot 3). 390px: 37, then 28.

## 3. Opening and closing an area

Under 1024px History covers the timers. From 1024px the timers move into a left pane with today's compact rows, and
History opens beside them. Settings behaves the same; the sheet goes.

**Back to timers only:** the Timers item, which shows the count while the timers are covered; the lit icon again;
an × ending each area's tool row from 600px; Escape outside panels, menus and fields; the browser's Back.

**Divider**

- Timers pane 360px by default, 320px to half the window; the area never under 560px.
- A 1px line with a 12px grab zone, resized live.
- Focusable `role="separator"`: ←/→ move 16px, with Shift 64px; Home/End go to the limits.
- Double-click or Enter resets it.
- Remembered per device (`localStorage`), one value for all areas.

**Invoices.** One draft or invoice takes the whole window whenever the split would leave it under 860px (about
1280px, as today). The divider keeps to the same limit.

## 4. Cut, and refused

**Cut,** besides section 2's list: History as the resting desk, the strip and its "‹ Timers" slot, the Settings
sheet, the density steps.

**Refused**

- *Stop behind hover.* A stopped timer is the product's output, and touch has no hover.
- *No backup reminder.* It gets smaller, but stays while due.
- *No total for today.* It makes opening History optional.
- *No Pause all.* The owner's rule.

## 5. Risks, and the case against

- Icons get guessed wrong; Timers and History must not both be clocks.
- Starting a second timer by mouse takes two clicks, not one.
- On phones a dot is a weaker backup reminder than today's line.
- Rows resize when a timer starts or stops; phones get two bottom bars.

**Against, 1: filling the window may misread "focus".** Klocked and Pomofocus feel small because they do not
stretch: a fixed 480–560px object in empty space. Rows 213px tall with 89px digits may read as a wall display.
Prototype this against fixed, centred rows.

**Against, 2: the rail is still chrome.** Five permanent icons, plus another pattern on phones, give up D20's "one
frame at every size" and double the shell's tests. A corner menu is closer to "timers only"; I chose the visible
way back.

## Wireframes

### Home at 1440 × 900, four timers

```text
┌────┬────────────────────────────────────────────────────────────────────┐
│ ▪  │                                                                    │
│ Ti*│   o Brightwater Clinic · Booking app      0:23:07     [ || ]  []   │
│ Hi │ ────────────────────────────────────────────────────────────────── │
│ In │   o Halden & Co · Website redesign        1:42:07     [ || ]  []   │
│ Cl │ ────────────────────────────────────────────────────────────────── │
│    │   o Otter Labs · API maintenance          0:36:12     [ >  ]  []   │
│    │ ────────────────────────────────────────────────────────────────── │
│    │   o Fennel Press · Catalogue layout       2:49:07     [ || ]  []   │
│ Se │ ────────────────────────────────────────────────────────────────── │
│ >> │   + New timer                          Today 0:23      Pause 3     │
└────┴────────────────────────────────────────────────────────────────────┘
 Letters stand for icons: o colour dot, || pause, > resume, [] stop, * the lit item.
 Rail 48px: mark, Timers, History, Invoices, Clients; Settings and the label
 chevron at the foot. Rows 213px (852px of list / 4), digits 89px, column 960px,
 centred. Row three is paused: dimmed digits, play glyph, no word.
```

### Home at 390 × 844, four timers

```text
┌────────────────────────────────────────────────┐
│ o Brightwater Clinic · Booking app             │
│ 0:23:07                           [ || ]  []   │
│ ────────────────────────────────────────────── │
│ o Halden & Co · Website redesign               │
│ 1:42:07                           [ || ]  []   │
│ ────────────────────────────────────────────── │
│ o Otter Labs · API maintenance                 │
│ 0:36:12  (dimmed)                 [ >  ]  []   │
│ ────────────────────────────────────────────── │
│ o Fennel Press · Catalogue layout              │
│ 2:49:07                           [ || ]  []   │
│ ────────────────────────────────────────────── │
│ + New timer              Today 0:23    Pause 3 │
├────────────────────────────────────────────────┤
│ Timers*  History   Invoices   Clients  Settings│
└────────────────────────────────────────────────┘
 Rows 176px: 844 less the 56px bar, 48px foot and 34px safe area leaves 706px / 4.
 Digits 64px, under the name. Bar: an icon over each word.
```

### History open at 1440 × 900

```text
┌────┬────────────────────────────────╥────────────────────────────────────────────────────────────┐
│ ▪  │ o Brightwater · … 0:23  ||  [] ║ This month v  All clients v  Search     + Add time  ...  x │
│ Ti │ o Halden & Co · … 1:42  ||  [] ║ 44:01 · 28 entries · not invoiced                          │
│ Hi*│ o Otter Labs · A… 0:36  >   [] ║ Today, Dec 14                                         0:23 │
│ In │ o Fennel Press ·… 2:49  ||  [] ║   3 running, 1 paused                                      │
│ Cl │                                ║ Yesterday, Dec 13                                     5:57 │
│    │                                ║   8:05 PM – 8:55 PM   o Fennel Press · Author site    0:50 │
│    │                                ║ Friday, Dec 11                                        6:05 │
│ Se │                                ║   3:24 PM – 4:34 PM   o Otter Labs · API maintenance  1:10 │
│ >> │ + New timer     0:23   Pause 3 ║   …                                                        │
└────┴────────────────────────────────╨────────────────────────────────────────────────────────────┘
       timers pane, 360px       <-> divider: drag, arrow keys, double-click resets;  x closes History
```

### History open at 390 × 844

```text
┌────────────────────────────────────────────────┐
│ This month v   All clients v   Search    ...   │
│ 44:01 · 28 entries · not invoiced              │
│ Today, Dec 14                             0:23 │
│   3 running, 1 paused                          │
│ Yesterday, Dec 13                         5:57 │
│   8:05 PM – 8:55 PM                       0:50 │
│   o Fennel Press · Author site                 │
│   …                                            │
├────────────────────────────────────────────────┤
│ Timers 4  History*  Invoices  Clients  Settings│
└────────────────────────────────────────────────┘
 History covers the timers. The Timers tab carries the count and is the way back.
```

### The rail, labelled and not; the phone bar

```text
┌──────────────────────┐    ┌────┐
│ ▪   Tocktivity       │    │ ▪  │
│                      │    │    │
│ Ti  Timers           │    │ Ti │  hover or focus shows a tooltip: "Timers"
│ Hi  History          │    │ Hi │
│ In  Invoices         │    │ In │
│ Cl  Clients          │    │ Cl │
│                      │    │    │
│ Up• Update           │    │ Up•│  only while a new version is waiting
│ Bk• Back up          │    │ Bk•│  only while a backup is due
│ Se  Settings         │    │ Se │
│ <<  Hide labels      │    │ >> │  the chevron switches between the two
└──────────────────────┘    └────┘
  184px, with words         48px

┌────────────────────────────────────────────────┐
│ Timers   History   Invoices  Clients  Settings•│
└────────────────────────────────────────────────┘
  under 600px: always labelled; a dot on Settings for update or backup
```
