# Tocktivity user guide

Tocktivity tracks time for people who work for several clients at once, and turns that time into invoices. It
keeps everything in your browser on this device: there is no account and your data is not sent anywhere.

Everything the app does is listed in [features.md](features.md); what it does not do is in
[limitations.md](limitations.md).

## Start a timer

The app opens on the timers and nothing else.

1. Click **New timer** (or press `N`) and type a client's name.
2. Press Enter. If the client does not exist yet, it is created on the spot.
3. To time a project, type its name (alone, or after the client's) and pick it from the list that appears as you
   type. A project name that the client does not have yet is offered as a new project.

A note can be typed straight after starting. Later, hover the timer and click the pencil beside its name, or
click the name to open the timer's editor.

## Run several timers

Start another timer the same way. Starting one never stops another, and you can run several for the same client.

Each timer has its own controls:

| Control | What it does |
|---|---|
| Pause (two bars) | Stops the clock on this timer and keeps it in the list. |
| Resume (triangle) | Carries on from where it was paused. |
| Stop (square) | Ends the timer and saves its time to History. **Undo** is offered for eight seconds. |

With two or more timers, **Pause all** and **Resume all** appear at the foot of the list, next to today's total.
There is no Stop all, on purpose.

The timers are sized to the window: one timer is drawn very large, and a dozen are small enough to stay on
screen together. When nothing is running, the jobs you used most recently are offered as rows to start again.

Time is worked out from saved start and stop times, so reloading the page, closing the tab, a sleeping laptop or
a restarted computer changes nothing. A timer left running for more than ten hours shows a hint; open it and set
**Stop at** to end it at the time you actually finished.

## Move around

History, Invoices, Clients and Settings open from the icons at the left edge (along the bottom on a phone).

- Hover an icon to see its name. Click the mark at the top of the rail to show every name.
- In a wide window the area opens beside the timers. Drag the line between them to give either side more room,
  or focus it and use the arrow keys. The app remembers where you left it.
- In a narrow window the area covers the timers.
- To get back to the timers alone: click **Timers**, click the open area's icon again, click the × at the top
  right of the area, or press Escape.

## Clients, projects and rates

Open **Clients**. The list is edited where it stands:

- Type a new client's name into the list and press Enter.
- Click a rate to change it. The new rate applies to time tracked from now on; past entries keep the rate they
  were tracked at. **Undo** is offered.
- Add a project under its client. A project can have its own rate; without one it uses the client's.
- Click a client's name for its colour, its "Bill to" details for invoices, and a private note.
- A client or project that is no longer needed can be archived, and restored later.

## History

Open **History** to see every entry, newest first, with totals.

- The row of tools at the top narrows the list by period, by client and project, and by search.
- **Add time** records work you did not time: a date, a start and an end.
- Click an entry to change who it was for, its note or its times.
- The menu (⋯) groups totals by day, week or month, filters by invoiced or not, and exports the list you are
  looking at as a CSV file.

Entries on an invoice open read-only. To change one, void the invoice or delete the draft first.

## Make an invoice

1. Open **Invoices**. "Ready to invoice" lists each client with finished, billable time not yet invoiced.
2. Click **Invoice** beside a client. Choose the period and tick the entries; the invoice page updates beside the
   list. The app warns about timers still running for that client, entries with no rate, and overlapping time.
3. The draft is the invoice page itself. Click a line's wording or its hours to change them. Add a charge, a
   discount, tax, a note or payment details only if you want them. Choose lines by task, by project or one per
   entry, and A4 or Letter.
4. Click **Issue invoice**. The app shows the number it will get and asks for your name if Settings does not
   have it yet. Issuing freezes everything printed on the invoice and locks its entries.
5. Click **PDF** to download it. The PDF is made in your browser.

An entry can only be on one invoice at a time. Check the amounts and the tax before you send an invoice;
Tocktivity does not give tax advice.

After issuing you can mark an invoice as paid (and undo that). **Void** keeps the invoice and its number and asks
what should happen to its time: start a corrected draft, bill it again later, or do not bill it.

## Settings

Settings is a short page: the backup, your name and the lines under it as they print on invoices, the language, and
the theme (system, light or dark). Payment details, a tax number, the invoice prefix and next number, and the currency are
behind rows that show their current value. There are no Save buttons; a field is saved when you leave it.

The currency can be changed until the first invoice exists.

**Language.** The app follows your browser's language until you choose one. Numbers and dates change with it, and so
does what you type: `95,50` in German is `95.50` in English. New invoices are written in the language shown when you
issue them; invoices already issued keep theirs.

## Back up your data

Your data lives in this browser on this device. Clearing the browser's site data, or losing the device, loses it
unless you have a backup file.

- **Settings → Download backup** saves one JSON file with everything.
- **Restore from a backup** replaces the current data with a file. It shows what would be replaced first and
  saves a safety copy of the current data before it changes anything.
- A **Back up** control appears at the foot of the timers when there are changes and the last backup is at least a
  week old, or after 25 changes if you have never made one. One click downloads a backup.

To move to another browser or device, download a backup there and restore it here. Restore replaces; it does not
merge.

## Install it and use it offline

After the first visit the app works without a connection, including making PDFs. (A PDF with Japanese, Chinese or
Korean text needs a connection the first time, for its font.) In Chrome or Edge, use the
install button in the address bar to keep it as an app; in Safari on iPhone or iPad, use Share → Add to Home
Screen. An installed copy in Safari keeps its own separate data.

When a new version is ready, an update mark appears on the rail. The app reloads only when you click it, so
nothing you are typing is lost.

## Keyboard

| Key | What it does |
|---|---|
| `N` | Focus the start field. |
| Enter | Start the timer you typed, or confirm the field you are in. |
| Escape | Close the open area, a menu or a dialog. |
| Arrow keys on the divider | Move it; Shift moves it further; Home and End go to the limits. |
| Tab | Moves through every control in the order it appears. |
