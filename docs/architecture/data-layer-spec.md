# Data layer specification

The implementable form of decisions D1–D11 and D16–D17 in `docs/decisions.md`. Where this file and the code
disagree after implementation, the code and its tests win and this file is corrected.

## Layout

```
src/lib/domain/     pure functions, no browser APIs, no Svelte
  types.ts          every record and DTO type
  time.ts           segments, elapsed, command transitions, formatting (h:mm, h:mm:ss)
  dates.ts          LocalDate, local-day bounds, ranges, week start, wall-clock parsing (DST rules)
  money.ts          integer arithmetic and rounding
  money-text.ts     amounts, hours and percentages as text, and amounts read back from what was typed
  rates.ts          rate resolution
  invoice.ts        eligibility, grouping, lines, totals, overlap, snapshot
  labels.ts         the words printed on an invoice: the English ones, and the check of a stored set
  document.ts       toInvoiceDocument: what a renderer prints of an invoice (apart, so the timers do not load it)
src/lib/db/
  schema.ts         open, version upgrades
  repo.ts           every mutation and query (the only writer)
  backup.ts         export, parse/validate, restore
  csv.ts            CSV export
```

Tests sit beside the code as `*.test.ts` (Vitest, `fake-indexeddb`, injected clock, no real timers).

## Types

```ts
type Id = string;            // crypto.randomUUID()
type Ms = number;            // UTC epoch milliseconds
type Minor = number;         // integer minor currency units
type LocalDate = string;     // 'YYYY-MM-DD', a calendar date with no zone

interface Base { id: Id; rev: number; createdAt: Ms; updatedAt: Ms }

interface Client extends Base {
  name: string; contactName: string; email: string; address: string; notes: string;
  rate: Minor | null; color: number;          // index into the client palette
  archived: boolean;
}
interface Project extends Base { clientId: Id; name: string; rate: Minor | null; archived: boolean }

interface Segment { start: Ms; end: Ms | null }
interface TimeEntry extends Base {
  clientId: Id; projectId: Id | null; description: string;
  segments: Segment[];        // ordered, non-overlapping, end >= start, only the last may be open
  startedAt: Ms;              // = segments[0].start (indexed copy, repo-maintained)
  stoppedAt: Ms | null;       // null = active
  open?: 1;                   // present only while stoppedAt === null (sparse index, repo-maintained)
  billable: boolean;
  rate: Minor | null; rateSource: 'project' | 'client' | 'manual' | 'none';
  invoiceId?: Id;             // present only while claimed by a draft or issued/paid invoice
}

type Grouping = 'task' | 'project' | 'entry';   // task = project + description + rate
interface TimeLine {
  kind: 'time'; key: string; description: string; entryIds: Id[];
  trackedHundredths: number;  // from the entries
  hundredths: number;         // billed; equals tracked unless edited
  rate: Minor; amount: Minor; edited: boolean;
}
interface ChargeLine { kind: 'charge'; key: string; description: string; amount: Minor }   // amount >= 0
type Line = TimeLine | ChargeLine;

interface Discount { kind: 'percent'; bps: number } | { kind: 'fixed'; amount: Minor }   // (union)
interface Tax { label: string; bps: number }

interface Party { name: string; contactName: string; email: string; address: string }
interface Invoice extends Base {
  clientId: Id; status: 'draft' | 'issued' | 'paid' | 'void';
  number?: string; sequence?: number;          // present from issue onwards
  issueDate: LocalDate; dueDate: LocalDate; paidOn?: LocalDate; voidedAt?: Ms;
  periodFrom: LocalDate | null; periodTo: LocalDate | null;   // derived from entries at issue
  grouping: Grouping; lines: Line[];
  discount: Discount | null; tax: Tax | null; notes: string;
  totals: { subtotal: Minor; discount: Minor; tax: Minor; total: Minor };
  // frozen at issue; while draft these are filled live from Settings and the client
  snapshot?: {
    business: Party & { paymentInstructions: string; taxId: string };
    client: Party;
    currency: string; currencyDigits: number; locale: string; paper: 'A4' | 'Letter'; template: number;
    labels?: InvoiceLabels;    // the printed words (D26); absent on invoices issued before, which print ENGLISH_LABELS
    entryIds: Id[];            // provenance, kept after void
  };
  replacedBy?: Id; replaces?: Id;
}

interface Settings {
  business: Party & { paymentInstructions: string; taxId: string };
  currency: string; locale: string; paper: 'A4' | 'Letter';
  invoicePrefix: string; invoicePadding: number; nextSequence: number;
  dueDays: number; defaultTax: Tax | null; defaultNotes: string;
  weekStart: 0 | 1 | 6; theme: 'system' | 'light' | 'dark'; showSeconds: boolean; shortcuts: boolean;
}
// meta store keys: 'settings', 'generation' (string), 'highestSequence' (number),
// 'changeCount' (number), 'lastBackupAt' (Ms | null), 'changesAtBackup' (number), 'persisted' (boolean | null)
```

## Stores and indexes

| Store | Key | Indexes |
|---|---|---|
| `clients` | `id` | — |
| `projects` | `id` | `clientId` |
| `entries` | `id` | `startedAt`; `[clientId, startedAt]`; `open` (sparse); `invoiceId` (sparse) |
| `invoices` | `id` | `number` (unique, sparse); `clientId` |
| `meta` | key string | — |

## Rules the repository enforces

Every mutation is one `readwrite` transaction with `durability: 'strict'` whose scope includes `meta`. It:

1. reads `meta.generation` and fails with `generation` if it differs from the one the connection booted with;
2. re-reads every record it will change and checks the intent (`rev` for form saves, state for timer commands);
3. writes, increments `rev`, sets `updatedAt`, increments `meta.changeCount`;
4. resolves only after `tx.done`, then posts `{type:'changed', stores:[…]}` on the `BroadcastChannel`.

Results are `{ ok: true, value } | { ok: false, error }` with error codes `stale`, `locked`, `ineligible`,
`invalid`, `not-found`, `generation`, `storage`. Nothing throws for an expected failure.

No result holds a sentence. `invalid`, and a backup that cannot be read, carry `issues: { code, vars?, at? }[]`: what is wrong,
its figures, and the record or field it is in. `ineligible` counts its entries by reason. `lib/ui/issues.ts` words them.

`openRepo` must be given `invoiceLanguage()`, the words and locale of an invoice written now. It is asked at each write
that needs it (a line without a description, the snapshot). If it throws, the write fails and nothing is stored.

**Timer commands** (`at` = time of the gesture; `now` comes from an injected clock):

| Command | Effect | Idempotence |
|---|---|---|
| `startTimer({id, clientId, projectId, description, at})` | insert entry, one open segment at `at`, rate resolved project → client → none | same `id` again returns the existing entry |
| `pauseTimer(id, at)` | close open segment at `max(start, at)` | paused or stopped: no change |
| `resumeTimer(id, at)` | append `{start: max(at, lastEnd), end: null}` | running: no change; stopped: `invalid` |
| `stopTimer(id, at)` | close open segment at `max(start, at)`; `stoppedAt` = that end, or `max(at, lastEnd)` if paused; remove `open` | stopped: no change |
| `reopenTimer(id, rev, wasRunning)` | undo of Stop: clear `stoppedAt`, set `open`; if `wasRunning`, reopen the last segment | rejected if claimed or `rev` changed |
| `discardTimer(id)` | delete an active, unclaimed entry | — |

**Entries.** `createManualEntry`, `updateEntry(id, rev, patch)`, `deleteEntry(id, rev)`. A claimed entry rejects every
mutation with `locked`. Segment validation: ordered, non-overlapping, `end >= start`, no end in the future, an open
segment only on an active entry. Changing client or project re-resolves the rate unless `rateSource === 'manual'`.
Setting `rate` by hand sets `rateSource: 'manual'`. `startedAt` and `open` are recomputed on every write.

**Invoices.**

- `eligibleEntries(clientId, range?)` → `{ inRange, outsideRange, activeCount }`. Eligible = stopped, billable,
  `floor(ms/1000) > 0`, same client, no `invoiceId`. Range is by local start day (D11).
- `createDraft({id, clientId, entryIds, grouping, fallbackRate?})` claims every entry or aborts with `ineligible`
  listing the offenders. Entries with `rate === null` take the current project → client default, else `fallbackRate`
  (written as `rateSource: 'manual'`); if neither exists the draft is `invalid`.
- `setDraftEntries(id, rev, add, remove)`, `updateDraft(id, rev, patch)` (dates, tax, discount, notes, grouping,
  line edits, charge lines), `deleteDraft(id, rev)` (releases entries).
- `issueInvoice(id, rev)` → re-checks every entry is still claimed by this draft, takes `sequence =
  max(settings.nextSequence, highestSequence + 1)`, formats `number`, writes the snapshot, advances both counters.
  Calling it on an already issued invoice returns it unchanged.
- `markPaid(id, rev, on)`, `unmarkPaid(id, rev)`.
- `voidInvoice(id, rev, mode)` with `mode` = `'release'` | `'write-off'` | `{ replacementDraftId }`. Only `issued`.
  Removes `invoiceId` from the entries (and sets `billable = false` for write-off), or moves them to a new draft.
- `setNextSequence(n)` rejects `n <= highestSequence`.

**Clients and projects.** `saveClient`, `saveProject` (`rev: null` creates), `setArchived`, `deleteClient` /
`deleteProject` (rejected with `invalid` if any entry or invoice refers to it). Names are trimmed and must be non-empty;
duplicates are allowed but the start field shows them apart.

**Settings.** `saveSettings(patch)`. Changing `currency` is rejected once any invoice exists; before that it rescales
every stored rate if the two currencies have different decimal places.

## Arithmetic (all integers)

```
entrySeconds   = floor(Σ (end − start) / 1000)                     // closed segments only
hundredths     = floor((Σ entrySeconds × 100 + 1800) / 3600)       // hours × 100, half-up
amount         = floor((hundredths × rate + 50) / 100)             // minor units, half-up
subtotal       = Σ amounts
discountAmount = percent: floor((subtotal × bps + 5000) / 10000), capped at subtotal; fixed: min(amount, subtotal)
taxAmount      = floor(((subtotal − discountAmount) × bps + 5000) / 10000)
total          = subtotal − discountAmount + taxAmount
```

Tests check these against a BigInt reference, including 0.57 h × 50.50 = 28.79 and entries of 17, 18 and 19 seconds.

## Backup format

```json
{ "format": "tocktivity-backup", "version": 1, "exportedAt": 0, "app": "x.y.z",
  "data": { "clients": [], "projects": [], "entries": [], "invoices": [], "settings": {}, "highestSequence": 0 } }
```

`parseBackup` validates without writing: format and version, every reference resolves, segments are valid, invoice
numbers are unique, every `invoiceId` points to a live invoice that lists the entry and the reverse. `restoreBackup`
replaces all five stores in one transaction, rotates `generation`, keeps `highestSequence = max(file, current)`,
and resets the backup bookkeeping. The preview reports counts, the file's date, its last invoice number, and any
invoice numbers in the current data that the file does not contain.

## Tests that must exist

The 25 named in `docs/architecture/review-decisions-opus.md` under "Cheapest proofs", written with a seeded
random generator (no property-testing dependency), plus: currency change blocked after the first invoice; restore
preview lists later invoices; CSV cells beginning with `= + - @` are neutralised; a 22:00 → 01:00 manual entry;
DST fold and gap parsing in `Europe/Berlin` and `America/New_York` (run with `TZ` set).
