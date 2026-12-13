# Design decisions

How the interface got from three concepts to the one that was built, and why.

## The three concepts

| | A · Lanes | B · Quiet | C · Dock |
|---|---|---|---|
| Idea | Every timer an equal row; a timeline strip per row | One large timer, the rest as small rows; near-monochrome | Timer cards plus a dock that follows you to other screens |
| Files | `concepts/a-lanes.html` | `concepts/b-quiet.html` | `concepts/c-dock.html` |
| Screens | `concepts/shots/a-*.png` | `concepts/shots/b-*.png` | `concepts/shots/c-*.png` |

## What the team said

Three reviewers read the mockups and their screenshots independently, each from a different angle
(`critique/opus-clarity-and-craft.md`, `critique/opus-scale-and-access.md`, `critique/gpt-architecture-quality.md`).

- **All three rejected C.** Cards cost 258–370 px per timer, the dock shows times it cannot control, and its tiles
  ("Awaiting payment", "Ready to invoice") are the business metrics the brief told us to avoid — one was also wrong.
- **Two ranked A first, one ranked B first, and all three asked for the same hybrid:** A's equal rows, start field
  and invoice builder with a live preview, in B's restrained look and slim top bar.
- **All three removed A's timeline strip.** It implies a shared time axis it does not have, a paused stretch is
  invisible on it, and it is hidden on phones.
- **They found the same gaps in every concept:** nothing happens after Stop (no confirmation, no undo); a timer left
  running overnight goes unnoticed; "Today" left out finished work; no way to reach Settings on a phone; twelve
  buttons all named "Pause".

## What the lead decided where reviewers disagreed

| Question | Positions | Decision |
|---|---|---|
| A large display for a single timer? | Clarity reviewer: yes, a hero at one. Architecture reviewer: never, same row at 1 and 12. | **One component whose size follows the count.** One timer is large because there is room, in the same anatomy; nothing is ever ranked above anything else. |
| Do recent chips resume a paused timer or start a new one? | Split. | **Chips only list pairings with no active timer**, so the question cannot arise. Resume lives on the row. |
| Show "Running" on every row? | Architecture reviewer: yes. Clarity reviewer: only "Paused". | **Paused rows say "Paused"; running rows say "since 10:12"** and tick. Screen readers get the state in words on every row. At twelve timers only "Paused" remains visible. |
| Clients as a fourth destination? | Research and architecture: four. Market research: three. | **Four**, plus Settings behind a gear. Clients hold rates, which invoices depend on. |
| A list of running timers on other screens? | Scale reviewer: a popover with controls. | **A count beside "Timers" and the live time in the browser tab.** The popover is deferred; the invoice builder warns when its client still has a timer going. |
| "Stop all"? | Scale reviewer: yes, with undo. | **No.** "Pause all" covers leaving the desk; one mis-click should not end a day of records. |

## The direction

**A timing board, not a dashboard.** Each running job is a lane in one column, and every duration ends on the same
right-hand edge, so a glance down that edge reads the whole day.

- **World:** a pool-deck timing board. Tile-white ground with a faint aqua cast, deep-water navy ink, hairline lane
  rules. Hue appears only as a small coloured float that identifies a client, a water blue for focus and selection, and
  a warm red kept for overdue invoices and errors. No hue between 15° and 45° is ever a client colour, so nothing
  decorative can be mistaken for an alarm.
- **Type:** Red Hat Text for words. Durations use Archivo's condensed numerals (a 6 kB subset holding only digits and
  a colon). Monospaced digits were tried and rejected in `type-specimen.html`: slashed zeros and wide colons read as
  code, not time.
- **Quiet seconds:** hours and minutes are loud; seconds are half the size and muted. Twelve timers can tick without
  the screen flickering, and the ticking still proves each one is alive.
- **Formats:** `h:mm:ss` on a live timer, with the seconds small. Wherever rows are added up (History, the entry
  list when building an invoice) the same quiet seconds stay, so a total always equals the sum of the rows above
  it. A figure that stands alone shows `h:mm`. An invoice shows decimal hours to two places, where
  Hours × Hourly Rate must visibly equal the Amount.
- **Light and dark** follow the system, with an override. An invoice is always a white page.

## Rules the screens follow

1. Timers are equals. Size depends on how many there are.
2. Rows never move while running; the newest timer opens at the top, next to the field that started it.
3. One field starts everything: type part of a client or project, press Enter. New clients and projects are created
   from the same field.
4. Nothing on the Timers screen is a metric. One line gives today's total.
5. State is never colour alone: a word, a shape, and the control all change.
6. Every destructive act can be undone or asks once, naming what it affects.
7. Totals add up to the rows above them.
8. Controls say what they act on: "Pause Halden & Co, Website redesign".
9. Works at 320 px, with the keyboard alone, and at 200% zoom.
10. The invoice on screen and the PDF are the same object printed twice.

## Final screens

Captured from the running app with demonstration data: `final/shots/`.
