# Decision log

Status key: **Decided** (lead's decision after cross-review) · **Revised** (the review changed the lead's draft) · **Pending**.
Each entry records the decision, why, what was rejected, and who disagreed.

Inputs: `docs/requirements.md`; research `docs/research/01–03`; architecture proposals
`docs/architecture/proposal-a-timers-storage.md` and `proposal-b-invoicing-pdf.md` (GPT 6.2 Sol); reviews of the
draft of this log `docs/architecture/review-decisions-gpt.md` and `review-decisions-opus.md`; design critiques in
`docs/design/critique/`. The implementable form of D1–D11 is `docs/architecture/data-layer-spec.md`.

---

## Team and process

- **Lead / design engineer:** Claude Fable 5.2.
- **Research, UX, implementation, review:** Claude Opus 5.5 at high effort (several agents).
- **Architecture and quality:** GPT 6.2 Sol at medium effort through the Codex CLI. Its sandboxed shell
  cannot read this workspace on this machine, so these agents receive every input inline and return a
  document that the lead saves unchanged. They cannot run code; anything they propose that needs
  measuring is measured by an Opus agent or the lead.
- Every decision below was circulated as *Proposed* and attacked by one agent from each model family
  before being marked *Decided*. Where the two reviewers disagreed with each other, the entry says so.

---

## D1. Timer model — Revised

A timer is a time entry that has not been stopped.

- An entry holds ordered, non-overlapping **segments** `{start, end|null}` in UTC epoch milliseconds; only the last
  may be open. Running = last segment open. Paused = all closed and not stopped. Elapsed = Σ closed segments +
  `max(0, now − openStart)`. No running flag, counter or duration is stored.
- Start inserts an entry; pause closes the segment; resume appends one; stop closes and sets `stoppedAt`.
  Commands are idempotent (resume on a running entry does nothing; a second Stop does nothing).
- **Every command carries the time of the gesture** (`at`), and every create carries an id made in the page. A retry
  therefore records the original moment, and a double-tap on Start makes one timer, not two. *(Both reviewers.)*
- **Clock steps backwards never corrupt a record:** a segment end is `max(start, at)`, a resume starts at
  `max(at, previous end)`, and a stop while paused is stamped `max(at, previous end)`. *(Both reviewers found the
  resume case missing from the draft.)*
- One shared one-second UI tick (a `$state` "now", resampled on `visibilitychange`, `focus` and `pageshow`)
  repaints every timer. It is never the source of truth and writes nothing.
- No limit on simultaneous timers, including several for the same client and project. A project is optional.
- **Order is fixed:** newest first, by start. Pausing or resuming never moves a row.
- **Long-run hint:** an open segment older than 10 hours shows "Running for 14 h. Still working?" with *Stop at a
  time…*, which opens the entry editor. Nothing stops automatically.
- **Undo after Stop** for eight seconds restores the entry exactly as it was (still running, or paused). A mis-started
  timer can be discarded.

Rejected: per-timer intervals or persisted counters (drift, loss on suspend); a persisted monotonic clock (does not
survive restart); a `needsTimeReview` flag that blocks invoicing (GPT proposal A). **Cut after review:** the "away gap"
notice from the draft. Both reviewers showed it cannot tell a sleeping laptop from a phone that froze the tab while the
freelancer kept working elsewhere, so its one-tap *Remove the gap* could delete real billable time.

## D2. Tabs and windows — Revised

- Every mutation is **one** IndexedDB `readwrite` transaction that re-reads the rows it touches, checks the intent
  against current state, writes, and awaits commit. Nothing but IndexedDB is awaited inside it.
- Records carry `rev`. Form saves send the `rev` they loaded; a stale `rev` is rejected, the form keeps the user's
  input and offers the current record. Timer commands are state-checked (first valid Stop wins).
- **Restore fence (lead overruled by both reviewers):** `meta.generation` is a random token rotated by every restore.
  Each tab remembers the generation it booted with; every write transaction reads it and refuses to write if it
  changed. Without it, a frozen tab holding an open form could overwrite freshly restored data, because revision
  numbers from two copies of the data can collide.
- After commit, a `BroadcastChannel` message tells other tabs to re-read. Tabs also re-read on
  `visibilitychange`/`focus`, because frozen tabs miss messages.
- The repository takes plain objects and builds records itself; Svelte state proxies never reach IndexedDB.
- No leader election, no Web Locks, no single-tab lockout.

## D3. Durability and failure — Revised

- IndexedDB transactions use `durability: 'strict'` for user data.
- The UI is commit-gated: a control shows a pending state from the gesture until its transaction commits, and the
  timer appears only then. There is no optimistic state to roll back. Budget: p95 under 100 ms from click to commit,
  measured in the refinement phase rather than assumed.
- `navigator.storage.persist()` is requested on the first timer start. Settings states the result in plain words.
  If the browser refused, the backup reminder appears sooner (see D4).
- A failed write shows a persistent banner naming what did not save, with Retry; the view re-reads committed
  state. The database is never deleted or recreated to "recover".
- A failed open shows a full-page explanation, with Export where reads still work.

*Open risk recorded for the owner:* "data loss is unacceptable" cannot be met absolutely by any browser-only store.
The app does what a browser allows (strict commits, persistence request, visible backups) and says so in Known limitations.

## D4. Storage and backup — Revised

- **IndexedDB through `idb`** (≈1.5 kB gzip). Stores: `clients`, `projects`, `entries`, `invoices`, `meta`.
  Index keys are never booleans or nulls: active entries carry a sparse `open: 1`, claimed entries a string
  `invoiceId`, issued invoices a `number`; drafts simply have no `number` property.
- In memory: clients, projects, settings and **active** entries. History and the invoice builder query by index
  range on demand, keep results in `$state.raw`, and discard late results.
- **Backup:** one JSON file taken in a single read transaction; includes running timers, invoices and locks.
- **Restore replaces everything**, after validation and a preview (counts, backup date, last invoice number in the
  file), and after downloading a safety copy of the current data. Two guards against re-billing after an old backup:
  the invoice counter becomes `max(backup, highest number ever issued here + 1)`, and if the current data holds
  invoices newer than the backup, the preview lists them and warns that their work will look uninvoiced again.
  *(GPT wanted restore blocked until such invoices are reconciled; the lead chose the warning, with Opus, because a
  blocked restore is worse on the day someone needs one.)*
- Settings shows "Last backup 12 days ago, 34 changes since". A gentle reminder appears after 7 days with changes.
- **CSV export** of the filtered history, safe against spreadsheet formula injection, timestamps in ISO 8601 with offset.

Rejected: `localStorage`; Dexie (25 kB for query sugar); SQLite-WASM/OPFS (worker and VFS complexity, same eviction
boundary); merge-restore; automatic folder backups via File System Access (Chromium-only) — deferred.

## D5. Cloud sync — Decided

None in the first release, and no accounts. Kept sync-friendly at near-zero cost: UUID keys and
`createdAt`/`updatedAt`/`rev` on every record. No tombstones.

## D6. Offline — Decided

Fully offline after the first complete load: the service worker precaches the shell, lazy chunks, fonts and the PDF
generator. "Ready offline" means a precached build controls the page; an end-to-end test loads cold offline and
downloads a PDF. Timers never depend on the service worker.

## D7. PWA — Revised

`vite-plugin-pwa` in **prompt** mode. A waiting update shows "Update ready — Reload" and never reloads on its own.
When another tab activates the update, every tab shows the prompt; a lazy import that fails for that reason shows the
same prompt and leaves any typed text on screen. On IndexedDB `versionchange` an old tab closes its connection and asks
for a reload. Safari keeps separate storage for a Home Screen app and a tab: the install hint says so and points to
backup and restore.

## D8 / D15. Invoice PDF — Decided (pdfmake)

- A real PDF generated in the browser, lazily loaded, in a Web Worker, with selectable text and embedded fonts.
  No print-dialog workflow.
- **Library: pdfmake 0.3.** Both candidates (pdfmake and jsPDF 4 + AutoTable 5) were built against the same four
  fixtures by an Opus agent (`docs/architecture/spike-pdf.md`, pages in `spikes/pdf/out/`). jsPDF was smaller
  (263 KiB against 393 KiB gzip on first export) and faster (92 ms against 223 ms cold for a short invoice), but
  needed an 88-line text engine of our own, custom-drawn table cells and build-time number fonts, and it prints
  garbled Helvetica without an error when handed a WOFF font. pdfmake does tabular figures, kerning, font fallback,
  line breaking and rows taller than a page itself. The lead chose the larger, slower library because it is the one
  with less of our own code to be wrong on a client-facing document; its cost is paid only when exporting, inside a
  worker, and never on the main thread (no task over 50 ms measured). Red Hat Text has no Greek or Cyrillic, so a
  Noto Sans fallback loads only when a document needs it.
- One projection `toInvoiceDocument(invoice)` produces every label and formatted number; the on-screen preview and
  the PDF both render that object. Neither renderer does arithmetic.
- PDFs are **regenerated from the frozen snapshot**, not stored. The snapshot therefore freezes every input to the
  page: business and client details, payment instructions, lines, totals, currency code and decimal places, locale,
  paper size and template version. The projection reads nothing but the snapshot. *(Both reviewers.)*

Rejected: rasterising HTML; `@react-pdf`; pdf-lib; storing PDF bytes (GPT proposal B) — bloats every backup; worth
revisiting only if byte-identical copies are ever required.

## D9. Rates and money — Revised

- Rate at entry creation: project rate → client rate → none. The resolved rate and its source are frozen on the
  entry. Changing a default later never changes existing entries.
- Moving an entry to another client or project re-resolves the rate unless it was set by hand. No other edit touches it.
- An entry with no rate can be tracked. When it is invoiced it takes the current default if there is one, otherwise
  the builder asks; either way the rate is written onto the entry in the same transaction that creates the draft.
- Money is integer minor units. Durations are integer milliseconds in storage; an entry's billable seconds are
  `floor(ms / 1000)`, the same figure History shows.
- **One currency for the business.** It can be changed only while no invoice exists; after that it is fixed, because
  entries and invoices carry plain numbers.

Rejected: resolving rates at invoice time (reprices old work); per-client currency (GPT proposal A). **Cut after
review:** the draft's "also update N uninvoiced entries" when a default rate changes. Opus would keep it with more
guards; GPT called it a retroactive reprice. The lead cut it: correcting a rate on individual entries covers the need
without a bulk action that can overbill.

## D10. Invoices, corrections, duplicate billing — Revised

- States: `draft → issued → paid`; `paid → issued`; `issued → void`. **Overdue is derived**, never stored.
- **Creating a draft reserves its entries** in the same transaction that writes the draft. An entry is eligible only if
  it is **stopped** (not running, not paused), billable, has positive duration, belongs to the client and is unclaimed;
  otherwise the whole transaction aborts. Adding or removing entries later is its own checked transaction. This is the
  duplicate-billing guarantee, enforced in the data layer.
- Deleting a draft releases its entries in the same transaction.
- **Issue** assigns the number from a counter that only moves forward (`INV-0001`; prefix and next number editable,
  never below a used one), freezes the snapshot (D8) and makes the invoice immutable except for paid and void.
  It asks for one confirmation naming client, period and total, and requires a business name.
- **Void** keeps the invoice, its number and snapshot, and asks what happens to its entries: *Bill them again later*
  (released), *Don't bill them* (released and marked non-billable), or *Start a corrected draft* (moved to a new draft
  in the same transaction). The dialog says plainly that voiding does not recall a copy already sent. A paid invoice
  must be un-marked first. *(Opus's three-way question adopted; GPT's required attestation rejected as ceremony the app
  cannot verify.)* Credit notes are out of scope.
- Claimed entries are read-only everywhere, enforced in the repository.
- **Lines:** default grouping is *project + description + rate*, with descriptions compared after trimming and
  ignoring case; alternatives *by project* and *each entry*. Different rates never share a line.
- **Arithmetic is integer-only:** `hundredths = roundHalfUp(Σseconds × 100 / 3600)`,
  `amount = roundHalfUp(hundredths × rate / 100)`, subtotal = Σ amounts, discount then tax each rounded half-up once.
  The printed Amount is always the currency-rounded product of the printed Hours and Hourly Rate. *(Opus found the
  float version bills 0.57 h × 50.50 as 28.78.)*
- Draft lines can have their description and hours edited (the line then shows the tracked hours beside the billed
  hours). A draft can carry *other charge* lines (description + non-negative amount). Regrouping a draft resets edited
  lines and says so first.
- **Tax:** one optional labelled percentage on the discounted subtotal. **Discount:** percentage or fixed amount.
- The builder warns when the client still has a running or paused timer, and when older uninvoiced work lies outside
  the chosen range.
- No time rounding (6/15-minute increments) in v1.

Rejected: editing issued invoices in place; an `exported` flag without a link (Kimai); last-writer-wins linking
(Invoice Ninja); max+1 numbering (InvoiceShelf reuses numbers); keeping entries locked after void unless a replacement
exists (GPT proposal A). **Disagreement kept on record:** GPT considers *other charge* lines out of scope; the lead
kept them, with Opus and the market research, because without them a fixed fee forces a fabricated time entry.

## D11. Editing history and calendar rules — Revised

- Unclaimed entries: description, client/project, billable, rate, start, end and individual segments are editable in
  a side panel (a sheet on phones). Active timers allow description, project and start. Overlap **between** entries
  is allowed.
- Manual entry: date, start, and end or duration. An end at or before the start means the next day and is shown as
  "01:00 (+1 day)". A wall-clock time that occurs twice on a clock-change day takes the first occurrence; one that does
  not exist is rejected with a message.
- **Days:** an entry belongs to the local day on which it started, in the device's time zone; a day's total is the sum
  of its rows, so the sheet adds up, and a row that ends on another day says so. Invoice date ranges use the same rule,
  so an entry is in exactly one month.
- **Seconds are shown quietly wherever rows are summed** (History rows and totals, the invoice picker). *Revised
  during the build:* the first version printed finished time as h:mm rounded down, and a day of seven timer entries
  showed rows adding to 10:08 under a total of 10:11. A sheet that visibly fails to add up costs more trust than
  three extra small digits, so each duration is written `2:19` with `:50` beside it at two-thirds size in the
  secondary colour, the same treatment as a running timer. Totals are sums of exact seconds; nothing is rounded
  until an invoice line converts to hundredths of an hour (D10).
- Week start follows the locale and can be changed in Settings. Issue and due dates are calendar dates, not instants.
- In the app durations read `h:mm` (live timers `h:mm:ss`); invoices use decimal hours to two places. Stated in Settings.

Rejected: splitting entries across midnight; a per-entry time zone. **Disagreement kept on record:** GPT wants a stored
business reporting zone so that travel cannot regroup History; the lead and Opus hold that locks and frozen invoice
dates already prevent wrong billing, and the builder's "older uninvoiced work" line catches the stragglers.

## D12–D14. Navigation and layout — Decided, navigation superseded by D20

*The top bar, the phone bottom bar and "no sidebar" below were replaced by D20 after the owner used the first version.
The timer rows, the start field, the totals line and the themes stand.*

- A full responsive app with timers as home. Slim top bar: wordmark; **Timers · History · Invoices · Clients**;
  Settings behind a gear. Phones: the same four in a bottom bar, gear in the header. No sidebar, dock or second window.
  On other screens the Timers item carries the count of active timers; the browser tab title carries the live time.
- Timers are **equal rows in one centred column** sharing one grid, so digits form a single right-hand edge.
  Size depends on how many timers there are, never on which timer it is; the same component at every count.
- Starting: one combobox that matches client or project names, shows recents when empty, and creates clients and
  projects inline; plus up to four one-click recents that list only pairings with no active timer.
- A quiet line under the list gives today's total and, with two or more running, *Pause all*.
- Light and dark, following the system with a manual override; invoices are always light.

Rejected: card grid; hero plus compact rows (ranks equal timers); persistent dock; KPI tiles; status pills; a timeline
strip per row (misstates time, invisible when paused, absent on phones); *Stop all* (one mis-click ends a day's
records). **Deferred:** a popover with timer controls on other screens; a Document Picture-in-Picture pop-out.
**Disagreements kept on record:** the market research prefers three destinations with Clients tucked away; one design
critic wanted a hero for a single timer (answered by count-based size).

## D16. Honest overlap — Decided

Simultaneous timers can bill the same minute twice. That is the product's purpose across different clients, but inside
one invoice it deserves a sentence: the invoice review notes when selected entries overlap each other and by how much.
No blocking, no adjustment. *(Raised by the market research as the first objection a client will make.)*

## D17. Client and project lifecycle — Decided

Clients and projects are archived, not deleted, once they have entries or invoices; archived ones leave the start
field and recents but stay in History and on invoices. Deletion is allowed only when nothing refers to the record.
A project stays with its client; entries can move between projects and clients while unclaimed.

## D18. Supported browsers and budgets — Decided

Current and previous major versions of Chrome, Edge, Firefox and Safari (the CSS uses `light-dark()` and subgrid).
Budgets, checked in the refinement phase: first-load JavaScript at most 60 kB gzip excluding the lazily loaded PDF
generator; 50 running timers repaint without long tasks; History over 10,000 entries answers in under 200 ms;
a 100-line invoice PDF in under 2 s.

**Measured (`scripts/perf.mjs`, results in `docs/test-results.md`).** Three budgets were met outright. The
History budget was met for what a person does repeatedly — opening History on this month, searching, regrouping —
but not for the first read of all 10,000 entries at once, which is bounded by IndexedDB handing over the records
(0.4–1 s on the test machine, without blocking the page). Measuring it exposed a real fault: search re-read the
database on every keystroke. Search and the invoicing filter now run in memory. The lead considered an in-memory
cache of all entries to bring the all-time read under budget and rejected it: a second copy of the data that must be
kept in step across tabs is a larger risk to correctness than a sub-second wait on a rare action, and the list
dims rather than freezes while it loads. The budget is therefore restated as: **every repeated History action under
200 ms at 10,000 entries; the one-off read of everything is not covered.**

## D19. Offline as built — Decided

`vite-plugin-pwa` 2 (Workbox) in prompt mode, as D7 planned. Two details settled during the build: the service
worker claims the open page on its first activation (`clientsClaim`), because without it a screen not yet opened
failed to load if the connection dropped before the first reload (found by the offline end-to-end test); and
updates still wait for the person to press "Reload to update" (`skipWaiting` stays off), so a new version never
replaces the page under a form being filled in. The final code review objected to `clientsClaim`: a page that no
worker controls (one that was force-reloaded) can be claimed by a new version mid-session, after which an old
lazily loaded screen may fail to load. The lead kept it: that failure needs an unusual sequence and already ends in
a "Reload" prompt with no data at risk, whereas without the setting a first visit that goes offline cannot open
screens it has not yet opened. The PDF generator and its fonts are in the precache, so invoices
can be exported offline. Cost: three development packages (`vite-plugin-pwa` and `workbox-build` run at build time; a small part of
`workbox-window` is bundled to register the worker) and `npm audit` advisories in the build-only dependencies,
recorded in `limitations.md`.

---

# Second round: app feel

The owner used the first version and asked for it to be "more web app-based and not heavily website layout, and also
not heavily form-based", with settings and options behind progressive discovery, and tested in dark mode. Inputs:
research `docs/research/app-feel-klocked-pomofocus.md` and `app-feel-survey.md`; four brainstorm reports in
`docs/design/app-feel/` (shell, Settings, de-forming, and an integrator's critique). Team for this round: Claude
Fable 5.2 (lead, shell and de-forming brainstorms, survey) and Claude Opus 5.5 at high effort (Klocked and Pomofocus
research, Settings brainstorm, integrator), as the owner asked.

Klocked was studied from its public site only. It was **not installed**: it is a Windows program with an unsigned
installer whose own site tells people to click past the SmartScreen warning, and it has no public source. Its ideas
(a small fixed object, one dominant control per row, no page titles, settings as a short sheet) were taken as
principles. Nothing of its layout or functions was copied.

## D20. Board and desk — Superseded in part by D24 (the strip, History resting beside the timers, the notices)

- **The timer board is a pane that never unmounts.** From 60rem (960px) it stands on the left
  (`clamp(22.5rem, 32vw, 31rem)`) and History, Invoices or Clients open on a "desk" beside it. Below that width an
  area covers the board and the first cell of the strip becomes "‹ Timers" with the count of timers, one click back.
  The invoice builder and a single invoice take the full window below 80rem, because a page of paper needs the width.
- **One 44px strip at every width** replaces the site header and the phone bottom bar: the wordmark as plain text
  (it is the brand, not a link), History · Invoices · Clients, the update button when a new version is waiting, and
  the gear. Labels become icons when the strip is narrower than 23.5rem. "Timers" is no longer a destination,
  because the board is always there or one click away.
- **In a wide window at home the desk rests on History**, so the two panes show the same day: live on the left,
  recorded on the right.
- **Panes scroll; the window does not.** Each pane is a CSS container and all layout rules follow the pane's width,
  not the window's, so the board looks the same in a 400px window as beside an area in a 1440px one.
- **Today, Pause all and Resume all are pinned to the foot of the board**, in the same place with one timer or twelve.
- **Notices leave the page flow.** An update is a button in the strip; the backup reminder is one line above the
  board's foot; only errors and "this copy is out of date" still take a bar.
- **No visible page titles.** The strip already names the area; each area starts with a tool row and its object. A
  hidden heading is kept for screen readers.

Why: 47% of a 1440px window was empty margin, every area change threw the timers away, and a header with a
wordmark, a centred column and page titles is what makes a tool read as a site. The shell brainstorm and the
integrator reached the same shape independently.

Rejected: areas as modal sheets over the board (the timers behind a modal cannot be clicked, and editors would
stack dialog on dialog); a left icon rail (a fourth of a phone's width for three links); a bottom bar on phones
(the integrator still prefers one for touch — kept on record; the strip won because one frame at every size is
simpler to learn and to test); a command palette as the main navigation (hidden); a mirror of the timers on other
screens that shows clocks it cannot control (D12's objection, which stands). **Cost recorded in `limitations.md`:**
on a phone browser the address bar no longer collapses on scroll, because the document itself does not scroll.

## D21. Settings is a short sheet that saves itself — Decided; it is a page since D24, not a sheet

- Settings opens as a sheet from the gear, over whatever is on screen, at `#/settings`.
- **What shows:** the backup (first, never folded away), "On your invoices" — your **name** and one free block of
  **lines under your name** — and the theme. **Behind disclosures, each showing its current value:** how you get
  paid, tax or VAT number, invoice defaults (numbering, due days, tax, note, paper, currency), and "More"
  (seconds, the N shortcut, the first day of the week).
- **"Business name" is now "Your name".** The owner invoices under their own name and does not use a tax number.
- **The free block is stored in the fields that already exist**: no schema, backup-format or PDF change. It reads as
  the old second line, address and email joined; the first edit writes it all into the address field and clears the
  other two, in one write. An old backup restores and prints exactly as before.
- **No Save buttons.** A field is saved when you leave it; switches and choices save at once. Changing the currency
  to one with different decimals still asks, because it changes how every amount is read.
- The tax number prints in the invoice's footer line, on screen and in the PDF alike, not in the sender block.

Why: the old page showed 22 fields and three Save buttons to a person who needs two of them. Rejected: one field per
line of the letterhead (the form the owner objected to); a wizard; saving on a typing timer — the integrator showed
that each timed save counts as a change and would bring the backup reminder forward, so the field saves once, on
leaving. Invoice options are also offered on the draft itself, where their effect can be seen (D23).

## D22. Resume all, and the dark theme — Decided

- **Pause all / Resume all:** the board offers "Pause all" when two or more timers run and "Resume all" when two or
  more are paused. When only some of several match, the button counts them ("Pause 2", "Resume 2"). With one timer
  there is no bulk button. This is the owner's rule, word for word. The survey suggested "Resume" should bring back
  only the timers that Pause all had paused; the simpler count-based rule was kept because it needs no hidden memory.
- **Dark is the reference theme for testing**, because it is the owner's. The integrator computed that panels sat
  1.09:1 above the page (no visible layer), hairlines at 1.26:1, shadows invisible, and the dialog backdrop slightly
  *lighter* than the page. Dark values were re-stepped (page, surface, sunk now 1.17 and 1.32 apart; rules 1.59),
  floating layers carry a hairline as well as a shadow, the backdrop dims, text is a step less bright, and the one
  filled button uses a new `--fill` that is strong without being a white slab (11.4:1 for its label). Light values
  did not change. The installed app's title bar and launch colour are now the dark page colour.

## D23. Objects first, forms last — Decided

One grammar for every screen, from the de-forming brainstorm (`docs/design/app-feel/brainstorm-deform.md`):

- **A tool row instead of a page head.** Each area starts with one row of its few actions and filters; rare ones
  live in a "⋯" menu. Filters are selects that read as text. A filter that is narrowing the list always stays
  visible, so nobody wonders where their entries went.
- **A figure or a name is changed where it stands.** Click it, type, Enter; Escape puts it back. Used for a
  client's rate, a project's name and rate, and the hours and wording of an invoice line.
- **Optional parts are closed adders**: "+ Project", "+ Charge", "+ Discount", "+ Tax", "+ Note". A draft with
  no tax shows no tax controls at all.
- **Hide defaults, never differences.** The entry editor shows who, the note and when; rate, billable and extra
  stretches are behind "More" — unless the entry has a hand-set rate, is not billable, has several stretches or
  ends on another day, in which case that fact is shown without opening anything.
- **Invoice options are asked on the invoice.** Days to pay, tax, the note and how you get paid are set on the
  draft, beside the page that shows their effect, each with "Use on new invoices". Issuing shows the number the
  invoice will get and, if your name is missing, asks for it there. Nothing sends you away to Settings.
- **The invoice page comes first**, on a tray so that in the dark theme the white page is not a jump from black.
  An issued invoice is the page and three actions.
- **Words are labels, not instructions.** Ledes, hints that explain an obvious control, and confirmations of what
  the screen already shows were cut (about 90 of 109 pieces of explanatory text were cut or shortened). Warnings
  that protect money or records stayed: overlapping time, time with no rate, what voiding does, a timer left
  running overnight, and the two-step confirm on deletes that cannot be undone.
- **Running timers appear once.** With the board on screen, History folds them into one line per day.

Kept as forms on purpose: the start field; the Issue and Void dialogs (the two acts a client sees); Restore; the
checklist of entries when building an invoice; native date, time and select controls; the editor for an entry
with several stretches; Add time.

Not done in this round, and why:
- **One-click drafts from "Ready to invoice"** (the integrator's proposal). The builder still asks which time to
  include. A draft made without that look could carry early-month work nobody meant to bill; this is the owner's
  call.
- **The "lifted row"** editor that would replace the side panel for entries (the de-forming brainstorm's largest
  item, three or more days). The panel was slimmed instead.
- **Undo for deleting an entry or a draft.** It needs a restore call in the data layer; the confirm stays.
- **A keyboard layer** beyond N (1–9 for timers, H/I/C for areas) and **a pop-out mini window**.
- **Changing the invoice number from the Issue dialog.** It is shown there; it is changed in Settings, under
  Invoice defaults.

**Independent review.** The shell and Settings were reviewed by an Opus agent that had not written them. It found
one data-loss bug — leaving a Settings field that had not been typed in could write a stale value over the lines
under the name — which was fixed by saving only fields that were typed in, with an end-to-end test. Its other
findings (values lost on Escape or tab close, problems hidden behind the sheet, Back leaving the app after a
cold-opened sheet, the N shortcut not focusing, a switch invisible in forced colours) were fixed in the same
commit. The three screen reworks were reviewed the same way; see `test-results.md`.

## D24. Timers alone — Decided (supersedes the frame in D20 and the sheet in D21)

The owner tried D20 and rejected the frame: "still overcomplicating this… too [much] text density or element
density", "on the first load, it shows the timer only", "the settings page should be a page itself", "we also need a
way to drag the split view", and a side rail of icons instead of the top bar. "Use as much of the screen" was
clarified as "fit the timer within the screen instead of adding more content".

Two agents worked before anything was built: a Fable 5.2 designer wrote a proposal
(`design/app-feel/v2-proposal.md`) and an Opus 5.5 engineer attacked the lead's draft plan
(`design/app-feel/v2-challenge.md`). Where they disagreed the choice and its reason are below.

- **Home is the timers and nothing else.** `#/` shows a field to start a timer, the timers, and one quiet line at
  the foot (today's total, Pause all or Resume all). History no longer rests beside them. The app always launches
  here.
- **Areas open when asked for and close again.** History, Invoices, Clients and Settings open from the rail: beside
  the timers from 60rem, over them below that. Ways back to the timers alone: the Timers icon, the open area's own
  icon, the × at the top of the area (from 40rem; below that the bar's Timers is the way), Escape (never while a
  field, menu or dialog has it, and not from inside an invoice, which has its own way back to the list), and the
  browser's Back.
- **Settings is a page** like the other three. It still saves as you go; leaving the page saves the field the
  cursor is in.
- **The divider can be dragged.** Pointer, arrow keys (16px, 64px with Shift), Home and End; a click or Enter steps
  through three widths, so a drag is never required. The timers keep at least 20rem and the area at least 26rem.
  The width is remembered on the device, in pixels, and CSS holds it inside the limits when the window shrinks.
- **A rail of icons replaces the top strip.** Timers, History, Invoices, Clients; Settings at the foot. Each icon
  shows its name at once on hover and on keyboard focus, and the app's mark at the top of the rail opens it out to
  show every name and the word "Tocktivity" (remembered; it starts opened out on touch screens, which have no
  hover). Below 40rem the rail lies along the bottom with the names printed under the icons.
- **The timers are sized to the room** (`lib/ui/fit.ts`). One number, the height of the digits, is worked out from
  the pane's size and the number of timers; the name, padding and controls follow it. One timer in a laptop window
  has 128px digits; four have 75px; eleven still show their notes; from twelve each timer is one line; thirteen fit
  a 1440×900 window without scrolling. Beside an open area the timers become a compact list, because the area has
  the attention and the names need the room. Stopping a timer makes the rest larger only after the pointer has left
  the list, so the next row's controls never slide under a hand about to click again.
- **Fewer things in a row.** Pause, Resume and Stop are glyphs with spoken names, not words. "since 9:14" is gone;
  "Paused" stays under dimmed digits. A timer without a note shows a pencil beside its name on hover or focus and
  nothing before that; on touch a note is added in the timer's editor.
- **The start field rests as one quiet line** ("+ New timer") and becomes a field, with its Start button, when you
  go to it. It is as wide as a name, not as wide as the window.
- **"Start again" is offered only while nothing is running.** With a timer on screen, recent jobs are in the start
  field's list.
- **Notices are marks, not lines.** A backup that is due is a "Back up" control at the foot of the timers that
  downloads one in a click, and a red dot on Settings while the timers are covered. There is no "Later": it stays until a backup is made. A new
  version is an icon on the rail.
- **An invoice being built or read takes the whole window** at every width (D20 allowed it beside the timers from
  80rem). A page and its outline need the room; the Timers icon shows how many timers are going (running or paused) behind it.

Counted on the home screen at 1440px with four timers: about 90 things to read or press before (the proposal's
count), about 40 now: 7 on the rail, 2 in the start field, 28 in the four rows, 2 at the foot.

Where the two agents disagreed:
- *Fill the window, or fit it?* The proposal divided the height equally among the timers (rows up to 220px); the
  challenge wanted fixed steps and rows that never stretch, because rows that resize on every start and stop move
  the Stop button. Taken: sizes follow the room continuously but rows keep their natural height at the top of the
  pane, sizes are capped (one timer 8rem, several 6rem), and growing waits for the pointer to leave.
- *Opening the rail out.* The challenge called it a second layout for little gain; the owner had asked for "some
  intuitive way to see the text of each icon", and it also gives the name of the app a home. Taken, as one
  remembered switch with no hover-to-expand.
- *The start field.* The proposal moved it into a right-hand panel behind "+ New timer". Kept in place: typing a
  name and pressing Enter is the fastest thing the app does, and a panel would add a step to it. It was made quiet
  instead.

Rejected: a single menu button in a corner (History two clicks away, the way back hidden); hover-to-expand on the
rail (fires by accident); storing the divider as a ratio (the timers pane then changes width whenever the window
does); a rail on phones (an eighth of the width).

**Found on the way.** A project name confirmed with Enter and followed at once by Escape was dropped if the
project before it was still being saved. Names confirmed during a save now wait in a queue and are added even if
the field has been closed. An existing end-to-end test caught it.

**Independent review of D24 as built.** An Opus 5.5 agent that had not written it checked the result against the
owner's words, screenshot by screenshot, and reviewed the code. It found nine defects, seven of them fixed before
the commit, and eight points of design, six acted on. The list is in `test-results.md`. Two of its design points
were declined: centring a short list of timers in the window (the rows would move every time a timer is started or
stopped), and making Stop as prominent as Pause (stopping is the rarer and weightier act).

Not done, and said plainly: with one timer in a wide window the digits stop at 128px, because the name sits beside
them and would be cut if they grew; a layout with the name above very large digits was not built. The rail's hover
names cannot be dismissed with Escape. None of this was tried on a real phone or with a screen reader.

## D25. Cuckoo identity

The owner chose the Cuckoo Sketch Match, an apricot bird in a blue clock case. The name evokes a clock's sound.
The eye shares the case colour so it reads as a cutout. Lightening the bird improved its contrast with the case
and kept the transparent mark legible on both app backgrounds.
The transparent icon uses the same artwork in both themes and across browser, regular install and desktop formats.
The open rail uses the horizontal logo. Apple touch and maskable web icons provide a
full-bleed background for launcher cropping. The [platform review](design/branding/icon-platforms.md) records the
reasons and the differences across the owner's other apps.

The [brand guide](brand.md) names the SVG masters and the generated web and future desktop files. The horizontal logo
is cached for offline navigation. The other brand downloads and social preview are separate public assets.
The service worker keeps direct requests for them out of the app shell fallback. Install icon URLs include a
hash of the artwork so browsers can detect changes. Workbox serves the versioned URLs from the icon precache.

## D26. Ten languages (Decided)

The owner asked for the interface in English (the source), Spanish, Simplified Chinese, Brazilian Portuguese,
Japanese, German, French, Korean, Turkish and Indonesian, through the owner's own library, whisper-i18n.

- **Two files a language.** The words of the timers and the frame are read before the first paint; the words of
  every other screen arrive with the first area opened. In one file, the longest language put the first load 604
  bytes over the budget of D18. The budget now counts the scripts and the timers' words of the language that needs
  most. Rejected: raising the budget, and drawing first and filling the words in after (the page would jump).
- **The language is the browser's until one is chosen** in Settings, on a row above the theme. Each is listed by its
  own name. The choice belongs to the device, like the open rail and the divider, so it is not in a backup: a file restored
  on another computer does not change the language there.
- **Numbers and dates follow the language shown.** The region the data was set up with is kept while it is a region of that
  language, so a person who uses en-GB dates or de-CH amounts keeps them. Fields for money and hours show, and read,
  the decimal mark of that language.
- **An invoice is written in the language shown when it is issued, and stays in it.** Its words are frozen in the
  snapshot beside its rates (D8). Invoices issued before this change carry no words and print the English they were
  issued with; those words are constants and never change. A draft follows the interface. Rejected for now: a language per client. It is the
  natural next step if someone bills abroad in another language, but nobody has asked, and switching the app before
  issuing does the same.
- **The data layer returns codes, not sentences.** The repository and the backup reader say what was wrong as a code
  and its figures; the screen turns that into a sentence. Before, the English sentences were made in `lib/db`.
- **PDF fonts for Japanese, Chinese and Korean** are the Noto Sans faces, up to 3.2 MB a language. They are fetched by
  the first invoice that needs one and then kept for offline use, not fetched by everyone on the first visit.
- **Stays English:** CSV headings and file names (programs read them), currency codes, the demonstration data, and
  the name and description an installed app shows to the system.

The translations were written by Claude and read again against a guide of terms, not by native speakers. The least
certain ones are listed in `limitations.md`.
