# Challenge: the v2 frame

Author: sceptical design review (Claude Opus 5.5), 2026-12-14. Checked against D20, `lanes.css` and the owner's words.

## A. Icon rail

**Objection.** The pinned, labelled rail is a second layout (two widths, two label modes, saved state) bought for
one-time learning. Native `title` tooltips take about a second and never appear on focus or touch. Timers and History
would both be clock-like icons.
**Failure.** At 1366×768 a first-time user wants last week's hours. They hover two clocks, wait, and open Invoices.
**Verdict: keep, with changes.**
- No pin and no wordmark.
- The top slot is Timers, drawn as the app mark, with a count badge when the timers are hidden.
- Instant custom label flyouts on hover and focus, showing the shortcut ("History · H").
- No rail background or border. The active item gets full contrast and a 2px bar.
- The backup and update notices become dots on the rail, not lines on the board.

A 48px rail is 3–6% of the width. One menu button puts History, used daily, two clicks away.

## B. Timers-only home

**Objection.** Dividing the height stretches: two timers on 1440×900 get rows of about 370px. Every start or stop
also resizes every row. The owner said *fit*, not *fill*.
**Failure.** With four timers running, the user stops the third. The rows grow, the fourth row's Stop slides under
the pointer, and a quick second click ends the wrong timer.
**Verdict: replace with steps.**
- **Digit size:**
  - by count: 1 → 8rem, 2–3 → 4.5rem, 4–6 → 3rem, 7–10 → 2.25rem, 11+ → 1.75rem;
  - capped at 22cqi solo and 12cqi otherwise;
  - if the rows don't fit the height, drop one step.
- **When it changes:** only on a count change or a debounced resize. Shrink at once; grow only after the pointer
  leaves the list.
- **Layout:** top-aligned, never stretched. Column `min(100%, 44rem)`, or 56rem solo (the name stacked over the
  digits).
- **The rest scales from the digits:** name `clamp(1rem, 0.33×digits, 1.75rem)`; note 0.85× name, one line; seconds
  0.45em. Controls 44px (56px solo); rows at least 56px.
- **Beside an area:** the same rule. The width cap makes the list compact, with no separate compact mode.

At 1440×900 (about 750px free):
- 0: the empty state.
- 1: a 128px block.
- 2: rows of about 120px.
- 4: about 96px.
- 8: about 68px.
- 12: about 56px; they fit.
- 20: the pane scrolls; the field and the foot stay pinned.

A 390px phone is width-capped: about 86px solo, about 47px otherwise.

## C. Areas beside the timers

**Objection.** Re-clicking an icon to close it is hidden. The installed app has no Back button.
**Failure.** At 800 wide, History covers the timers, and nothing labelled leads back.
**Verdict: keep, with changes.**
- **Getting out:**
  - a visible × ("Close · Esc") on every area; a second click on the icon is only a shortcut;
  - closing goes to `#/`;
  - rail items are links with `aria-current="page"`, not `aria-pressed`;
  - Esc closes the innermost layer first, never an area while a field has focus;
  - the app launches with timers only.
- **Splitting:** from 60rem; below that the area covers the timers.
- **Divider:**
  - minimums of 20rem (timers) and 26rem (area);
  - store a ratio and clamp it on resize; if the minimums don't fit, cover the timers and keep the ratio;
  - 24px grab zone, `touch-action: none`;
  - snaps at 30/45/60%, and a plain click on the grip cycles them (WCAG 2.5.7 needs a non-drag way);
  - `role="separator"`, focusable, `aria-valuenow/min/max` in percent, `aria-controls`; arrows ±5%, Home/End, and
    Enter resets.
- **Invoice documents take the whole window.** Paper plus the outline needs about 1100px.

## D. Settings as an area

**Objection.** Fields save when you leave them (D21). Esc, Back or the icon unmounts the area before blur fires.
**Failure.** The user types their name, presses Esc, and the name is lost.
**Verdict: keep, with one change.** Commit the focused field before any area change.

## E. Editing in a right panel

**Verdict: keep.** The panel covers the area, never the timers.

## Phones

Use a bottom bar: a rail costs 12% of the width, and the bar sits under the thumb.
- **Labels:** touch has no hover, so show 11px labels under the icons.
- **Insets:** `viewport-fit=cover` with safe-area padding.
- **Keyboard:** hide the bar while the keyboard is up. Cap the start list at `visualViewport.height` minus the
  field's bottom edge.

## Chips

Most restarts are a paused timer still on the board, which is already one click. So show up to three "start again"
rows on the **empty** board only. When timers exist, recents live in the field's list.

## Missed or over-read

"Use the screen" means fit, not stretch. Nobody asked for the pin or the wordmark. The backup line and the note
pencil are still on home.

## Ranked changes

1. Stepped sizing with height and width caps, top-aligned, changing only with the count; grow lazily.
2. A visible × and Esc on every area; links with `aria-current`; launch to timers only.
3. No pinned rail: instant flyouts, and labels on the phone bar.
4. Invoice documents take the whole window; the mark shows a count badge.
5. Divider: a clamped ratio, cover as the fallback, snaps, click to cycle, separator semantics.
6. "Start again" rows on the empty board only.
7. Notices become rail dots; the note pencil appears on hover or focus.
8. Commit Settings fields before leaving; hide the phone bar while the keyboard is up.

## Three checks

1. **Dark screenshots** at 1440×900, 1366×768, 800×600 and 390×844, with 0/1/2/4/8/12 timers. Nothing scrolls up to
   12 at 1440×900.
2. **Pause-button positions** before and after pause, start and stop. Pause must move it 0px, and so must a stop
   while the pointer is in the list.
3. **First-use test with three people:** "find yesterday's hours", "get back to just the timers", "widen the
   timers". Record success and time.
