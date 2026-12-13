# Decision log

Status key: **Proposed** (under team review) · **Decided** (lead's decision after review) · **Revised**.
Each entry records the decision, why, what was rejected, and who disagreed.

Inputs: `docs/requirements.md`; research `docs/research/01–03`; architecture proposals
`docs/architecture/proposal-a-timers-storage.md` and `proposal-b-invoicing-pdf.md` (GPT 6.2 Sol);
design critiques in `docs/design/critique/`.

---

## Team and process

- **Lead / design engineer:** Claude Fable 5.2.
- **Research, UX, implementation, review:** Claude Opus 5.5 at high effort (several agents).
- **Architecture and quality:** GPT 6.2 Sol at medium effort through the Codex CLI. Its sandboxed shell
  cannot read this workspace on this machine, so these agents receive every input inline and return a
  document that the lead saves unchanged. They cannot run code; anything they propose that needs
  measuring is measured by an Opus agent or the lead.
- Every decision below was first circulated as *Proposed* and attacked by at least one agent from each
  model family before being marked *Decided*.

---

## D1. Timer model — Proposed

A timer is a time entry that has not been stopped.

```ts
interface Segment { start: number; end: number | null }   // UTC epoch ms; only the last may be open
interface TimeEntry {
  id: string; clientId: string; projectId: string; description: string;
  segments: Segment[];            // ordered, non-overlapping, end >= start
  startedAt: number;              // = segments[0].start, indexed copy
  stoppedAt: number | null;       // null = active (running or paused)
  billable: boolean;
  rate: number | null;            // minor units per hour, frozen on the entry
  rateSource: 'project' | 'client' | 'manual' | 'none';
  invoiceId: string | null;       // the billing lock
  rev: number; createdAt: number; updatedAt: number;
}
```

- Running = last segment open. Paused = all segments closed and `stoppedAt === null`. Elapsed =
  Σ closed segments + `max(0, now − openStart)`. Nothing running-related is stored: no flag, no counter, no duration.
- Start inserts an entry; pause closes the segment; resume appends one; stop closes and sets `stoppedAt`.
  Every command is idempotent (resume on a running entry does nothing). `end = max(start, now)` so a
  backwards clock step can never produce a negative segment.
- One shared one-second UI tick (a `$state` "now", resampled on `visibilitychange`, `focus` and `pageshow`)
  repaints every timer. It is never the source of truth and writes nothing.
- No limit on simultaneous timers, including several for the same project.
- **Away gap notice:** the tick notices when it was suspended (gap > 5 min between ticks; on cold start,
  a `lastSeen` stamp in `localStorage`). If timers were running across the gap the app keeps the time —
  as the requirements demand — and shows one quiet notice per session offering *Remove the gap* per
  timer (it inserts a pause for exactly the gap). Never automatic.
- **Long-run hint:** an open segment older than 10 h shows "Still running?" on its row with *Stop at…*.

Rejected: per-timer intervals or persisted counters (drift, loss on suspend — Super Productivity shows
the failure modes); a persisted monotonic clock (does not survive restart); a `needsTimeReview` flag
that blocks invoicing (GPT proposal A) — too heavy, replaced by the two hints above.

## D2. Tabs and windows — Proposed

- Every mutation is **one** IndexedDB `readwrite` transaction that re-reads the rows it touches, checks
  the intent against current state, writes, and awaits commit. No awaits on anything but IndexedDB inside it.
- Records carry `rev`. Form saves send the `rev` they loaded; a stale `rev` is rejected and the form keeps
  the user's input and shows the current record. Timer commands are state-checked rather than rev-checked
  (first valid Stop wins; a second Stop is a no-op).
- After commit, a `BroadcastChannel` message tells other tabs to re-read. Tabs also re-read on
  `visibilitychange`/`focus`, because frozen tabs miss messages.
- No leader election, no Web Locks, no single-tab lockout.

Rejected: blocking a second tab (Super Productivity); Web Locks (transaction scopes already serialise);
a restore-generation fence (GPT proposal A) — restore instead reloads every tab via the channel and on focus.

## D3. Durability and failure — Proposed

- IndexedDB transactions use `durability: 'strict'` for user data.
- The UI is commit-gated: a timer appears as running only after its insert commits (a few ms). No optimistic state to roll back.
- `navigator.storage.persist()` is requested on the first timer start (a user gesture); Settings shows the result.
- Any failed write surfaces as a persistent error banner naming what did not save, with Retry; the view
  re-reads the committed state. The database is never deleted or recreated to "recover".
- A failed open (blocked upgrade, corrupt store, private mode limits) shows a full-page explanation with
  Export where reads still work.

## D4. Storage — Proposed

- **IndexedDB through `idb`** (≈1.5 kB). Stores: `clients`, `projects`, `entries`
  (indexes: `startedAt`, `[clientId, startedAt]`, `invoiceId`, `active`), `invoices` (index: `number` unique, `[clientId, issueDate]`), `meta`
  (settings, business profile, invoice counter, backup bookkeeping).
- In memory (Svelte `$state`): clients, projects, settings and **active** entries, loaded at boot.
  History and the invoice builder query by index range on demand; nothing else is held.
- Integer schema version with ordered, additive upgrades inside `versionchange`.
- **Backup:** one JSON file `{ format: 'tocktivity-backup', version, exportedAt, data }` taken in a single
  read transaction; includes running timers, invoices and locks. **Restore replaces everything**, after full
  validation (references, segment order, duplicate numbers, version) and a preview (counts, backup date);
  it first downloads a safety copy of the current data. Settings shows "Last backup: 12 days ago ·
  34 changes since" and the app reminds gently after 14 days with changes.
- **CSV export** of the filtered history (formula-injection safe).

Rejected: `localStorage` (no transactions, 5 MB); Dexie (25 kB for query sugar we do not need);
SQLite-WASM/OPFS (worker + VFS complexity, same eviction boundary); merge-restore (needs conflict
rules); automatic folder backups via File System Access (Chromium-only, permission re-prompts) — deferred.

## D5. Cloud sync — Proposed

None in the first release, and no accounts. Kept sync-friendly at near-zero cost: UUID keys,
`createdAt`/`updatedAt`/`rev` on every record. No tombstones (deletes are real deletes).

## D6. Offline — Proposed

Fully offline after first load: the service worker precaches the shell, all lazy chunks, fonts and the PDF
generator. Timers never depend on the service worker.

## D7. PWA — Proposed

Yes, with `vite-plugin-pwa` in **prompt** mode. A waiting update shows a quiet "Update ready — Reload";
it never reloads on its own (a tab may hold an unsaved form). On IndexedDB `versionchange` an old tab
closes its connection and asks for a reload. Running timers are unaffected by reloads by construction (D1).
Safari keeps separate storage for a Home Screen app and a tab: the install hint says so and points to backup/restore.

## D8 / D15. Invoice PDF — Proposed, pending a measured spike

- A real PDF file generated in the browser, lazily loaded, in a Web Worker, with selectable text and
  embedded fonts. No print-dialog workflow and no print stylesheet in v1 (the PDF viewer prints the same artefact).
- Candidates: **pdfmake 0.3** (declarative tables, repeated headers, page footers; ≈300 kB gz + fonts) versus
  **jsPDF + AutoTable** (≈136 kB gz, more hand layout). An Opus agent builds both against the same
  invoice fixture, measures real bundle bytes and main-thread impact, and the lead picks from the rendered pages.
- One projection `toInvoiceDocument(invoice)` produces every label and formatted number; the on-screen
  preview and the PDF both render that object, so they cannot drift. Neither renderer does arithmetic.
- PDFs are **regenerated from the frozen invoice snapshot** on re-download, not stored as blobs.

Rejected: html2canvas-style rasterising (unselectable text); `@react-pdf` (needs React); pdf-lib (stale;
we would own pagination); archiving PDF bytes in IndexedDB (GPT proposal B) — bloats backups for little gain.

## D9. Rates and money — Proposed

- Rate inheritance at entry creation: project rate → client rate → none. The resolved rate and its source
  are frozen on the entry. Changing a default later never changes existing entries.
- When a default rate is changed and uninvoiced entries exist at the old inherited rate, the save offers
  an explicit, counted choice: *Only new work* (default) or *Also update N uninvoiced entries*.
- Moving an entry to another project re-resolves the rate unless it was set by hand. No other edit touches the rate.
- An entry with no rate can be tracked; the invoice builder asks for a rate before it can be billed.
- Money is integer minor units; durations are integer milliseconds in storage and whole seconds in arithmetic.
- **One currency for the business** in v1 (Settings), snapshotted onto each invoice.

Rejected: resolving rates lazily at invoice time (solidtime/Midday reprice old work); per-client currency
(GPT proposal A) — real but not required; revisit after release.

## D10. Invoices, corrections, duplicate billing — Proposed

- States: `draft → issued → paid`; `paid → issued` (undo a mistaken mark); `issued → void`. **Overdue is derived**
  (issued, unpaid, past due date), never stored.
- **Creating a draft reserves its entries** (`entry.invoiceId = draft.id`) in the same transaction that writes the
  draft; the transaction aborts if any entry is already claimed, still running, or belongs to another client.
  This is the duplicate-billing guarantee, enforced in the data layer, not the UI.
- Drafts are editable and deletable; deleting releases the entries in the same transaction.
- **Issue** assigns the number from a counter that only moves forward (prefix + padded sequence; the user may
  raise the next number, never lower it below a used one), freezes a full snapshot (business details, client
  details, lines, tax, discount, totals, currency) and becomes immutable except for paid/void.
- **Void** keeps the invoice, number and snapshot and **releases its entries**, after a confirmation that says
  so. A paid invoice must be un-marked first. *Void and start a corrected draft* does both in one transaction.
  Credit notes are out of scope.
- Entries claimed by any invoice are read-only everywhere (edit, delete, move, bulk), enforced in the repository.
- **Lines:** default grouping is *project + description + rate* (the owner's example invoice lists tasks);
  alternatives *by project* and *each entry*. Different rates never share a line.
  `hours = roundHalfUp(Σseconds × 100 / 3600) / 100`; `amount = roundHalfUp(hours × rate)`; subtotal = Σ amounts.
  Printed Hours × printed Hourly Rate always equals the printed Amount.
- Draft lines can have their description and hours edited by hand (entries stay reserved in full), and a
  draft can carry *other charge* lines (description + amount) for a fixed fee or expense.
- **Tax:** one optional labelled percentage on the discounted subtotal. **Discount:** percentage or fixed amount.
- No time rounding (6/15-minute increments) in v1.

Rejected: editing issued invoices in place; an `exported` boolean without a link (Kimai); last-writer-wins
linking (Invoice Ninja); max+1 numbering (InvoiceShelf reuses numbers); keeping entries locked after void
unless a replacement is created (GPT proposal A) — strands work when the invoice was simply wrong.

## D11. Editing history — Proposed

- Unclaimed entries: description, client/project, billable, rate, start, end and individual segments are
  editable in a side panel (bottom sheet on phones). Validation: ordered, non-overlapping segments,
  `end >= start`, no future end. Overlap **between** entries is legitimate and allowed.
- Manual entry: date, start, and end or duration → one stopped entry with one segment; rate resolved as usual.
- Claimed entries are read-only with a link to their invoice.
- **Days:** an entry belongs to the local day on which it started, in the device's current time zone; a day's
  total is the sum of the rows shown under it, so the sheet always adds up. Durations are absolute, so
  DST days are simply 23 or 25 hours long.

Rejected: splitting entries across midnight for day totals (Opus research) — totals would not equal the
visible rows; a per-entry stored time zone and a reporting-zone setting — complexity without a v1 user need.

## D12–D14. Navigation and layout — Proposed

- A full responsive app, timers as home. Slim top bar: wordmark; **Timers · History · Invoices · Clients**;
  Settings behind a gear. Phones: the same four in a bottom bar. No sidebar, no dock, no separate window.
- Timers are **equal rows in one centred column** sharing one grid, so digits form a single column and
  rows never move while running. Density adapts to the count (larger when few, compact when many) using
  the same row component at every count. No hero timer, no cards, no timeline strip.
- Starting: one combobox (*Start a timer — client or project*) that matches either name, shows recents
  first, and creates clients and projects inline; plus up to four one-click recent chips. Chips list only
  pairings with no active timer, so a chip never duplicates or ambiguously resumes.
- The timer list is built to work at 320 px so a Document Picture-in-Picture pop-out can follow later.
- Light and dark, following the system with a manual override; invoices are always light.

Rejected: card grid (digits misalign, reflow on insert); hero + compact rows (false ranking among equal
timers); persistent dock (read-only chrome); KPI tiles and status pills on Invoices.
