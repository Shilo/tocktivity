# Architecture as built

One page on how the finished app is put together. The reasons behind each choice are in
[`../decisions.md`](../decisions.md); the exact rules of the data layer are in
[`data-layer-spec.md`](data-layer-spec.md).

## Shape

A static, local-first web app. There is no server: the browser holds the program (cached by a service worker) and
the data (IndexedDB). Building produces a folder of files that any static host can serve.

```
src/
  lib/domain/   Pure rules, no browser APIs: time, money, rates, dates, invoices. Unit-tested.
  lib/db/       The only code that touches IndexedDB: schema, repository, backup, CSV. Unit-tested.
  lib/state/    One reactive store the screens read, and one clock.
  lib/pdf/      Invoice PDF: a pure layout builder and a web worker that runs pdfmake.
  lib/i18n.ts   The words of the timers; area-words.ts brings those of the other screens when one is opened.
  lib/ui/       Formatting, the hash router, the rule that sizes the timers, the divider, toasts, downloads,
                service-worker registration.
  components/   The frame, timer board, start field, panels, dialogs, the invoice paper.
  routes/       The five screens: Timers, History, Invoices, Clients, Settings.
  locales/      The words themselves: one file per language, and one more in areas/.
  styles/       Tokens, base, shared controls, timer lanes. Plain CSS.
  dev/          Fictional demonstration and performance data. Never in the real build.
```

Dependencies point one way: `routes` and `components` → `state` → `db` → `domain`. `domain` imports nothing.

## The four ideas that carry the product

### 1. A timer is data, not a running process

A time entry stores a list of segments, each a start and an end timestamp. A running timer is an entry whose last
segment has no end. Elapsed time is always computed: the sum of the closed segments plus (now − the open start).
Nothing counts up in memory, so closing the tab, reloading, sleeping the laptop or restarting the browser cannot
lose or distort time. The screen redraws once a second from one shared clock; that tick only repaints.

Starting, pausing, resuming and stopping are each one small write to one entry. There is no "current timer", so any
number can run side by side and none knows about the others.

### 2. Every write goes through one repository, and says what it saw

Each record has a revision number. A command names the revision it was looking at; if the record has changed since
(another tab, a restore), the write is refused and the screen re-reads instead of overwriting. Writes use
IndexedDB's strict durability, are queued per database, and report success only after the transaction commits. A
second tab learns of changes through a BroadcastChannel and re-reads when it regains focus.

### 3. An entry can belong to at most one invoice

Putting time on an invoice stamps each entry with that invoice's id, in the same transaction that creates the
draft. An entry that carries a stamp is not offered again and cannot be edited or deleted. Deleting a draft or
voiding an invoice removes the stamps, again in one transaction. So "billed twice" is not a state the database can
hold, whichever screen or tab asks.

An issued invoice freezes a complete snapshot (business and client details, every line, the totals, the labels).
The screen and the PDF both draw from that snapshot and never recompute, so an old invoice keeps the rate and
wording it was issued with whatever changes later. Invoice numbers come from a counter and a registry of every
number ever issued; neither goes backwards, even across a restore.

### 4. Money and hours are integers

Money is whole minor units (cents). Time is whole seconds. Invoice hours are hundredths of an hour, rounded half
up. A line's amount is computed with integer arithmetic so that Hours × Hourly Rate equals the Amount shown, to the
cent, and the totals are the sum of the lines.

## The frame

`App.svelte` reads the address and decides one thing: which area, if any, was asked for. `#/` is the timers alone.
`components/Shell.svelte` draws the rail of icons, the timers and at most one area: beside the timers with a
divider from 60rem of width, over them below that, and over them always for an invoice being built or read. Each
area is loaded when first opened, so the first load carries only the timers.

`lib/ui/fit.ts` is a pure function from the pane's size and the number of timers to one number, the height of the
digits. The timer board sets it as a CSS variable and `styles/lanes.css` derives every other size in a row from
it. The reasons are in decision D24.

## Rates

The rate is settled when an entry is created: the project's rate if it has one, else the client's, else none. That
rate and where it came from are stored on the entry, so changing a default later never reprices past work. Moving
an entry to another client or project looks the rate up again, unless it was typed by hand. An entry with no rate
can still be tracked; the invoice builder asks for one, and writes it onto the entry in the same transaction that
creates the draft. The invoice line then carries its own copy.

## Languages

No layer below the screen holds a sentence. The repository and the backup reader report a refusal as a code with its
figures, and `lib/ui/issues.ts` words it. The words are JSON files, two for each language: `locales/<id>.json` is read
before the first paint, `locales/areas/<id>.json` with the first area opened. The repository is handed a function
that gives the language of an invoice (its words and its locale) and asks it at each write, so `lib/db` depends on no
dictionary, and a draft cannot be issued while the words are missing. The reasons are in decision D26.

## PDF

`lib/pdf/definition.ts` turns an invoice document into a pdfmake layout: a pure function, tested without a
browser. `lib/pdf/worker.ts` runs pdfmake in a web worker with the embedded fonts. The worker, pdfmake and the
fonts (about 316 kB compressed) are downloaded the first time a PDF is made, never on first load, and are in the
offline cache. pdfmake has no fallback from one font to the next, so `definition.ts` names the font of each run of
text. The Japanese, Chinese and Korean fonts are 1.7 to 3.2 MB each: a PDF that needs one fetches it, and the service
worker keeps it from then on.

## Offline and updates

`vite-plugin-pwa` generates a service worker that caches every built file on the first visit and takes control of
the open page at once, so the app then works with no network. A new version is downloaded in the background and
waits: the app shows "Reload to update" and never reloads on its own, so a form being filled in is never thrown
away.

## Backup

A backup is one JSON file of every store plus a version and the issued-number registry. Restoring validates the
whole file first and reports every problem by row; shows a preview of what will be replaced; saves a safety copy of
the current data; and then replaces everything in one transaction, bound to the state that was previewed.

## What was deliberately left out

Accounts, a server, sync, teams, reports and charts, idle detection, payment collection, email. See
[`../limitations.md`](../limitations.md).
