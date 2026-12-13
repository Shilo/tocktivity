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

## D12–D14. Navigation and layout — Decided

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
