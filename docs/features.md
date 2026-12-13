# What Tocktivity does

## Timers

- Start a timer by typing a client or project name and pressing Enter. A name that does not exist yet creates the
  client (or the project under a client) on the spot.
- Any number of timers run at the same time, including several for one client or project. Starting one never stops
  another. Each row has its own Pause, Resume and Stop.
- Up to four "start again" buttons for the pairings used most recently that have no timer going.
- A note per timer, typed straight after starting and editable at any time.
- Pause all (there is deliberately no Stop all).
- The list tightens as it grows: one timer is shown large, nine or more as compact rows. On a phone, five or more
  take one row each so the whole day still fits one screen.
- Elapsed time is derived from saved start, pause and resume timestamps. A reload, a sleeping laptop, a background
  tab or a browser restart changes nothing. The tab title shows the running time or the number of running timers.
- Undo for eight seconds after Stop. A hint appears on a timer that has run for more than ten hours, with "Stop at a
  time" in its panel for the case where it was forgotten.
- A second tab or window shows the same timers and follows changes made in the first.

## Clients and projects

- Clients: name, colour, contact name, email, billing address, notes, default hourly rate.
- Projects per client: name and an optional rate; a project without one uses the client's rate.
- Archive and restore; delete only when nothing refers to the record.

## History

- Every entry, newest first, grouped by day, week or month with totals that are the exact sum of the rows.
- Filter by period (this week, last week, this month, last month, all time, custom dates), client, project and
  invoiced or not; search notes. Search and the invoicing filter work in memory, so typing never waits. On a
  phone the filters beyond Period fold behind "More filters".
- Open any entry to change its client, project, note, each start and end, rate, or whether it is billable.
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

- "Ready to invoice" lists each client's finished, billable, uninvoiced time.
- Builder: client, period, tick entries by project or one by one, with the invoice page updating beside the list.
  It warns about timers still running for that client, time outside the chosen period, entries with no rate (and
  asks for one), and time that overlaps.
- Lines by task, by project or one per entry. Line wording and billed hours can be edited; fixed charges can be
  added; one discount (percent or amount) and one tax.
- A draft reserves its entries. Issuing gives it the next number (INV-0001, prefix and next number adjustable),
  freezes every detail printed on it, and locks its entries.
- Statuses: draft, issued, overdue (worked out from the due date), paid, void.
- Mark as paid and undo that. Void keeps the invoice and its number and asks what happens to its time: start a
  corrected draft, bill it again later, or do not bill it.
- The invoice says Hours, Hourly Rate and Amount. PDF download for drafts and issued invoices, A4 or Letter,
  generated in the browser.

## Data

- Stored in the browser's IndexedDB with strict durability; a change is shown as done only after it is saved.
- One-file backup (JSON) and restore with a preview that names what would be lost, and an automatic safety copy.
- A reminder after a week of changes without a backup.
- Works offline after the first visit and can be installed as an app. A new version waits for you to reload.

## Look and feel

- Light and dark themes following the system, with an override. Invoices are always light.
- Usable from 320 px phones to wide screens; bottom tab bar on phones.
- Keyboard: Tab order follows the page, `N` focuses the start field, the start field is a standard combobox,
  dialogs trap and return focus. Durations are announced in words to screen readers.

## Deliberately not included

Teams, employee monitoring, payroll, kanban, CRM, accounting, payment processing, analytics dashboards,
gamification, Pomodoro breaks, time rounding rules, cloud sync, multiple currencies per client, credit notes,
recurring invoices, emailing invoices.
