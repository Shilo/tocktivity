# What Tocktivity does

## Timers

- Start a timer by typing a client or project name and pressing Enter. A name that does not exist yet creates the
  client (or the project under a client) on the spot.
- Any number of timers run at the same time, including several for one client or project. Starting one never stops
  another. Each row has its own Pause, Resume and Stop.
- While nothing is running, up to four "start again" rows for the jobs used most recently. Once a timer is on
  screen they step aside; recent jobs are then in the start field's list.
- A note per timer, typed straight after starting and editable at any time.
- Pause all and Resume all, at the foot of the timers with today's total. They appear when two or more
  timers would be affected and count them when only some are ("Pause 2", "Resume 2"). There is deliberately no
  Stop all.
- The app opens on the timers alone. History, Invoices, Clients and Settings open when you click them: beside the
  timers in a wide window, with a divider you can drag (or move with the arrow keys), and over them in a narrow
  one. The Timers icon, the open area's icon, the × on the area or Escape gives the window back to the timers.
- The timers are sized to the window: one timer is shown very large, four are large, and thirteen still fit a
  laptop window without scrolling, one line each. Beside an open area they become a compact list.
- Elapsed time is derived from saved start, pause and resume timestamps. A reload, a sleeping laptop, a background
  tab or a browser restart changes nothing. The tab title shows the running time or the number of running timers.
- Undo for eight seconds after Stop. A hint appears on a timer that has run for more than ten hours, with "Stop at a
  time" in its panel for the case where it was forgotten.
- A second tab or window shows the same timers and follows changes made in the first.

## Clients and projects

- The list is edited where it stands: type a new client's name into the list, click a rate to change it, add a
  project under its client. A rate change applies to new time and offers Undo.
- Clients: name, colour, hourly rate; a "Bill to" block (contact, address, email) and a private note fold away.
- Projects per client: name and an optional rate; a project without one uses the client's rate.
- Archive and restore; delete only when nothing refers to the record.

## History

- Every entry, newest first, grouped by day, week or month with totals that are the exact sum of the rows.
- One tool row: period, client (then project), search, Add time, and a menu with invoiced-or-not, total by day,
  week or month, and Export CSV. A filter that is narrowing the list always stays visible. Search and the
  invoicing filter work in memory, so typing never waits.
- With the timer board on screen, timers still going are folded into one line per day instead of repeated as rows.
- Open any entry to change who it was for, its note and its times. Rate, billable and extra stretches are behind
  "More", and are shown without opening it whenever they differ from the usual.
- Add time by hand: date, start and end; an end before the start means the next day.
- Each row shows whether it is running, paused, not billable, on a draft, or on which invoice number.
- Entries on an invoice open read-only.
- Export the filtered list as CSV.

## Rates and money

- Rate is resolved project → client → entered by hand, and frozen on the entry when it is created, so changing a
  rate later never changes past work. Moving an entry to another client or project re-resolves it unless the rate
  was typed by hand.
- All money is whole minor units (cents); there is no floating-point arithmetic on amounts.
- One currency for the business, changeable until the first invoice exists.

## Invoices

- "Ready to invoice" lists each client's finished, billable, uninvoiced time, with one Invoice button each.
- Builder: client, period, tick entries by project or one by one, with the invoice page updating beside the list.
  It warns about timers still running for that client, time outside the chosen period, entries with no rate (and
  asks for one), and time that overlaps.
- A draft is the invoice page with a short outline beside it. Click a line's wording or hours to change them;
  add a charge, a discount, tax, a note or how you get paid only when wanted. Days to pay, tax and the note can
  be kept for new invoices from there. Lines by task, by project or one per entry; A4 or Letter under the page.
- A draft reserves its entries. Issuing names the number it will get (INV-0001, prefix and next number
  adjustable), asks for your name if it is missing, freezes every detail printed on it, and locks its entries.
- Statuses: draft, issued, overdue (worked out from the due date), paid, void.
- Mark as paid and undo that. Void keeps the invoice and its number and asks what happens to its time: start a
  corrected draft, bill it again later, or do not bill it.
- An invoice is written in the language the app is shown in when you issue it, and keeps that language, its number
  format and its dates whatever you choose later.
- The invoice says Hours, Hourly Rate and Amount. PDF download for drafts and issued invoices, A4 or Letter,
  generated in the browser.

## Data

- Stored in the browser's IndexedDB with strict durability; a change is shown as done only after it is saved.
- One-file backup (JSON) and restore with a preview that names what would be lost, and an automatic safety copy.
- A backup reminder a week after the last backup, or after 25 changes before the first one: a "Back up" control at the foot of the timers that
  downloads one in a click, and a dot on Settings while the timers are covered. It stays until a backup is made.
- Settings is a short page: the backup, your name and the lines under it as they print on invoices, the language and
  the theme. Payment details, a tax number, invoice defaults and the rest are behind labelled rows that show their
  current value. There are no Save buttons; a field is saved when you leave it.
- Works offline after the first visit and can be installed as an app. A new version waits for you to reload.

## Look and feel

- An application frame, not a page: a rail of icons, the timers, and at most one other area. Each icon shows its
  name on hover and keyboard focus, and the rail opens out to show all the names. Panes scroll; the window does
  not. No page titles, and very little explanatory text.
- Light and dark themes following the system, with an override. Invoices are always light.
- The Cuckoo mark identifies the rail toggle, browser tab and installed web app. The [brand guide](brand.md) includes artwork for reuse.
- Usable from 320 px phones to wide screens. In a narrow window the rail lies along the bottom with its names
  printed.
- Keyboard: Tab order follows the page, `N` focuses the start field, the start field is a standard combobox,
  dialogs trap and return focus. Durations are announced in words to screen readers.

## Languages

- English, Spanish, Simplified Chinese, Brazilian Portuguese, Japanese, German, French, Korean, Turkish and
  Indonesian. The app follows the browser's language until you choose one in Settings, and changes at once.
- Dates, times, amounts and hours are written the way the language writes them, and money and hours are typed the same way
  (`1.200,50` in German).
- The choice is remembered on this device. It is not part of a backup.

## Deliberately not included

Teams, employee monitoring, payroll, kanban, CRM, accounting, payment processing, analytics dashboards,
gamification, Pomodoro breaks, time rounding rules, cloud sync, multiple currencies per client, credit notes,
recurring invoices, emailing invoices.
