> **Provenance.** Written by a GPT agent run through the Codex CLI (`codex exec -m gpt-6.2-sol`, reasoning effort `medium`; the CLI header confirmed both, although the agent itself could not see its effort setting). The agent could not read the workspace on this machine, so the lead supplied every input inline and copied the reply here unedited below this note.

Model: GPT-6 | Reasoning effort: unavailable to this session

# Tocktivity architecture proposal

Ship a local-first app with `idb` over IndexedDB, timestamp-based timers, portable JSON backups, and an installable offline PWA. Keep the first release single-device and single-storage-context. Treat timer transitions, rate snapshots, and invoice links as durable business records. A user action is saved when its transaction commits.

The supplied `docs/requirements.md` is the acceptance contract for this proposal. In particular, R7 settles the default for historical rates, and R8 requires duplicate-billing prevention in the database write path. Browser behavior below is based on web research. The tests are proposed release checks.

## Decisions on the lead’s hypotheses

| Hypothesis | Decision | Reason and failure scenario |
| --- | --- | --- |
| **H1. Local-first, IndexedDB, persistence request, JSON backup, optional folder backups, CSV** | **Amend** | Keep local-first, IndexedDB, JSON and CSV. Request persistent storage, show its actual status, and make external JSON backup part of release one. Defer automatic folder backups. A denied persistence request, cleared browser profile, or revoked folder permission can leave the only copy gone. A CSV cannot reconstruct paused segments and invoice relationships. |
| **H2. An unstopped entry is a timer, with ordered segments and a shared render tick** | **Agree, with clock safeguards** | One record owns its whole timeline. Persist transitions and derive elapsed time. A system clock moved backward can give a negative segment, and a forward jump can look like billable work. Validate transitions and surface suspicious times for review. |
| **H3. Transaction per mutation, BroadcastChannel invalidation, no leader** | **Amend** | The transaction is the right authority. Add revision checks, a restore-generation fence, and a resnapshot path when messages are missed. Two tabs can still overwrite each other if they read before opening their write transactions. A Safari Home Screen app and its browser tab can have separate databases even at the same URL. |
| **H7. Installable offline PWA, with safe updates** | **Agree, with a release gate** | Installation suits a frequently opened timer, and offline launch matters when it is needed most. Require proof that an update preserves running timers and pending edits, and that stale windows recover from a database upgrade. A forced activation can leave old JavaScript running against a newer database or requesting old assets. |

## 1. Independent simultaneous timers

**Recommendation.** Every timer is a `TimeEntry` keyed by a UUID. Its timeline has the following shape. `startedAtMs` is an indexed copy of the first segment start and is written with the segments in the same transaction.

```ts
type Segment = { startMs: number; endMs: number | null };

type EntryTimeline = {
  startedAtMs: number;
  stoppedAtMs: number | null;
  segments: [Segment, ...Segment[]];
  needsTimeReview?: true;
};
```

- **Start** inserts an entry with one open segment. Start on any client/project pair without consulting the number of other active entries. If the user opens the picker first, carry the click timestamp into the confirmed start and show that tracking is pending until the selection is saved.
- **Pause** closes the open segment. **Resume** appends an open segment. **Stop** closes any open segment and sets `stoppedAtMs`. Stopping from paused records when Stop was pressed and adds zero work.
- An entry is active while `stoppedAtMs === null`. Its final segment distinguishes running from paused. Sum `endMs - startMs` for closed segments and `max(0, nowMs - startMs)` for an open segment. One visible-page tick updates the display, and foregrounding takes a fresh wall-clock sample. There are no periodic timer writes.

Store UTC epoch milliseconds for instants. Set a reporting timezone once from the device’s IANA timezone and let the user change it explicitly. Keep date filters, calendar totals and edit fields in that zone. Travel or DST leaves elapsed duration unchanged. Calculate calendar boundaries in the reporting zone and split totals by intersecting worked segments with those boundaries. A calendar day may span 23 or 25 hours. When entering local times, reject nonexistent times and show both offset choices for repeated times. Show the zone alongside ambiguous inputs. [MDN on JavaScript date and time](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date)

Sleep counts in full. On reopening or returning after a long gap, offer **Review time** for a suspicious timer and give the user an explicit adjustment preview. Start with a one-hour observation gap or a 12-hour open segment as review triggers, and tune them after use. While the page has recent foreground samples, compare wall-clock deltas with `performance.now()` deltas to flag abrupt changes of several seconds. Across suspend or restart, missing time and a clock correction can look identical. An optional review can preserve valid work. Persist a review flag when a suspicious duration is saved, and require confirmation or correction before invoicing that entry. [MDN on monotonic time and sleep behavior](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)

If a wall-clock change would close a segment before it started or resume before the previous segment ended, leave the record intact and show a time correction form. Allow a confirmed, valid timestamp to complete the action. For live start edits, label **Entry start** and **Current segment start** separately when they differ. An entry-start edit changes the first segment and its indexed start. A current-segment edit changes the open segment, bounded by the prior segment’s end and the current wall time. Preserve the other segments and preview the duration change.

**Alternatives considered.** Per-timer intervals and persisted counters accrue errors when scheduling stops. A persisted monotonic anchor cannot recover true elapsed wall time across all browser and device restarts. Timestamp segments preserve the evidence the browser actually has.

**Failure scenarios and tests.** With a fake clock, run three timers including two for the same project. Pause one, stop another, advance the clock eight hours with zero ticks, and reload the third. Test small NTP adjustments, a large forward jump, a backward jump before both Pause and Resume, DST in both directions, travel, cross-midnight totals and edits that cross a neighboring segment. On real devices, sleep and wake with a running timer and a paused one, then verify that only the running timer accrued time.

## 2. Multi-tab and installed windows

**Recommendation.** Give every user mutation one `readwrite` transaction spanning every affected store and a `meta` store. Re-read the rows inside it, verify the intent against current state, then write and await `tx.done`. IndexedDB serializes overlapping write transactions. Keep I/O such as file access, PDF generation and network requests outside the transaction. The common `meta` store gives writes an inexpensive serialization point and carries a database revision plus a restore-generation UUID. Increment the revision only on actual changes. Every intent carries the generation it was created against. [IndexedDB transaction scheduling](https://www.w3.org/TR/IndexedDB/#transaction-scheduling), [idb transaction lifetime](https://github.com/jakearchibald/idb#transaction-lifetime)

- Timer actions carry the displayed entry revision and the clicked timestamp. The first valid Stop or Pause wins. A second identical action on the same resulting entry returns its committed state without writing again. If Pause wins a Pause/Stop race, a stale Stop receives the paused record and the user can Stop again from there. A stale Pause after Stop cannot reopen the entry. Resume retries must never append two segments.
- Edits carry the revision loaded by the form. Show the current record and preserve the user’s form input on conflict. Creation retries reuse the same UUID and check for an existing row. Invoice commands recheck every entry and the invoice revision in the same transaction.
- After commit, broadcast an invalidation with the generation and revision. Each window re-reads IndexedDB. Coalesce refreshes and discard late query results after a newer invalidation or a filter change. Recheck on startup, focus, becoming visible and `pageshow`. A low-frequency revision check while visible covers lost messages, including a writer killed after commit and before broadcast. BroadcastChannel carries hints within a shared storage partition. [MDN on BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API)
- Test installed windows on each supported platform. Where a browser tab and installed window share the database, they use the same protocol. WebKit documents separate website data after adding a site to the Home Screen or Dock. Explain this before installation where applicable, offer JSON transfer, and direct users to continue in the destination after verifying it. The two contexts otherwise keep independent copies, including independent invoice eligibility and numbering. [WebKit on installed app storage](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/#login-cookies)

**Alternatives considered.** Web Locks can coordinate work that spans resources outside IndexedDB. Transaction scopes already cover this release’s mutations, including restore and invoice issuance. A leader tab adds takeover and suspension behavior to a workflow every tab can perform independently. If folder backups are added later, use unique filenames so concurrent writers need no shared-file lock. [MDN on Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)

**Failure scenarios and tests.** Race two windows on Stop/Stop, Pause/Stop, Resume/Resume, a note edit, invoice reservation and invoice issuance. Assert outcomes in storage. Suppress broadcasts, suspend one window, and delay an older query past a newer one. Restore during a stale edit and verify that the pre-restore intent fails even if the imported copy contains the same entry ID and revision. Run the timer and invoice tests in an actual installed window paired with a browser tab on supported platforms.

## 3. Durability, eviction and failed writes

**Recommendation.** Request `{ durability: 'strict' }` on user-data writes wherever the engine supports it. Check the actual transaction mode where available. On an engine without the option, use the engine default and keep the same commit-gated UI. `strict` requests stronger persistence before completion. With `relaxed`, completion can occur after data reaches the operating system but before it reaches persistent media. Measure strict write latency on target devices. Timer transitions are infrequent enough to justify the stronger request. [IndexedDB durability modes](https://www.w3.org/TR/IndexedDB/#transaction-durability-hint)

Killing a tab before feedback can leave either the old state or the fully committed new state. Successful writes can outlive the tab, and a success event can be lost before it is displayed. Individual request success does not imply commit. A normal tab or browser restart should recover the committed database. OS crash or power loss is where relaxed durability matters most. Sleep requires no flush from app code because transitions are persisted at the time of the action. [IndexedDB commit and transaction completion](https://www.w3.org/TR/IndexedDB/#transaction-lifetime)

- Request `navigator.storage.persist()` during onboarding or from storage settings. Display the result with backup status. Persistence reduces browser eviction risk when granted. User deletion, profile loss and device failure remain recovery cases. On an empty store, distinguish a successful empty read from a failed read, and show **Restore backup** on the first-run screen. A fully cleared origin may leave no record of earlier use. [MDN on persistent storage](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist), [MDN on quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- WebKit documents a seven-day cap for script-writable storage, including IndexedDB, after seven days **of Safari use** without interaction with the site. Home Screen web apps have a separate use counter, and WebKit says it expects first-party app data to survive this cap. WebKit also documents heuristic grants for persistent mode. Confirm behavior on release-target devices and keep external backup available for both modes. Private sessions may support IndexedDB with different limits and usually discard their data when the session ends. A successful test write does not establish long-term storage. Avoid private-mode detection and explain the storage boundary in setup and backup settings. [WebKit on the seven-day cap](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/#7-day-cap-on-all-script-writeable-storage), [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/), [MDN on private browsing storage](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria#private_browsing)
- While saving, show a pending state. On abort, quota error, or a disconnected database, keep the committed view and retain the user’s input in the open window. A failed Stop explicitly says **Stop didn’t save. This timer is still running** if re-read confirms it. Offer **Retry** with the original intent timestamp and UUID, subject to revision and timeline checks. If commit status is uncertain, reconnect and reconcile before retrying. If the database cannot be read, show the uncertainty and disable new writes. Keep export available whenever reads succeed.

**Alternatives considered.** `localStorage` and unload-time recovery writes cannot provide atomic multi-record updates. Origin-private caches and OPFS copies share the profile failure boundary. User-selected external copies address a different failure.

**Failure scenarios and tests.** Abort between entry and invoice writes, inject quota and closed-connection errors, and close a tab both before commit and after commit but before notification. On restart, assert old-or-new state with no partial rows or duplicate entries on retry. Manually verify browser restart, a killed browser process, clear-site-data recovery, private-session teardown and persistence denial. Safari’s policy needs a longitudinal device check using real usage and inactivity. A fake clock cannot establish how the browser evicts storage.

## 4. Storage architecture and backup

**Recommendation.** Use `idb`. Its typed schema and small Promise wrapper make complete transactions easy to review while preserving IndexedDB’s transaction and upgrade semantics. Keep a plain TypeScript repository at the boundary. [idb documentation](https://github.com/jakearchibald/idb)

| Store | Key and initial indexes |
| --- | --- |
| `clients` | `id` |
| `projects` | `id`, plus `clientId` |
| `entries` | `id`. `[startedAtMs, id]`, `[clientId, startedAtMs, id]`, `[projectId, startedAtMs, id]`, and `invoiceId`. A derived `activeKey: 1` exists only on unstopped rows and is indexed. Omit the backing `invoiceId` field for unlinked rows or use an unindexed `null` value. |
| `invoices` | `id`. `[clientId, issueDate, id]` and a unique normalized invoice number on issued records, including voids. Store lines inside the invoice. |
| `settings` | Singleton, keyed by `id` |
| `meta` | Singleton containing generation and commit revision. Keep the next invoice sequence here if using generated numbers. |

Load active entries, clients, projects and settings at boot. In Svelte, use `$state` for the current view and form inputs and `$derived` for derived values such as the visible elapsed times. Use plain database snapshots for views and explicit repository commands for mutations. Query history by indexed date range and page by `[start, id]`, then match description text within the filtered results. Compute period totals from overlapping worked segments. For v1, stream candidate entries whose start is before the upper bound and calculate intersections, including entries that started before the lower bound. At 20,000 entries, measure broad search and old-period totals before adding a search or overlap index. Never block the timers screen on a history query. [Svelte on `$state`](https://svelte.dev/docs/svelte/$state)

Use one fixed database name and an explicit integer schema version. Apply ordered upgrades inside the `versionchange` transaction. Prefer additive changes. For a destructive transformation, test rollback and take a verified export first. Keep import-format versions independent of IndexedDB versions, and migrate supported JSON in memory before writing. Surface open and upgrade errors. Never recover by deleting and recreating the database.

**Backup contract.** Export one consistent read transaction across all product stores into `{ format: "tocktivity-backup", version, exportedAtMs, data }`. Include settings, client/project records, entries including active timers, and all invoice snapshots and links. Preserve IDs and business timestamps. Exclude browser handles, caches, and local revision metadata. Rebuild indexes and the next invoice sequence from the imported data, preserving reserved issued numbers. Use a timestamped JSON filename. Show the last export and the number of subsequent changes so users can tell when their copy is behind. CSV summarizes history and is useful for review and portability.

**Restore contract.** Ship replace only. Parse and validate before writes. Reject unknown newer versions, duplicate IDs, broken references, bad segment order, invalid currency or amounts, impossible invoice links and duplicate issued numbers. Preview counts, backup age and active timers. State that a running timer resumes from the original timestamp and that records created after the backup, including invoice links, will be replaced. For a nonempty database, require an export of the current snapshot and explicit confirmation. Since a download click does not prove the file was saved, ask the user to confirm they have the recovery copy. Then replace all product records and rotate the generation in one transaction. Compare the current generation and revision with the preview before clearing anything. If a timer or invoice changed meanwhile, require a fresh preview and recovery export. A failed restore leaves the old database intact.

An old backup can legitimately omit an invoice already sent. Show that risk at restore and ask the user to reconcile newer issued numbers and billed entries before resuming invoice issuance from an older snapshot. For a move between storage contexts, verify counts and recent invoices in the destination before continuing there. A live copy in each context creates independent billing records.

**Alternatives considered.** Raw IndexedDB saves a dependency and adds transaction/event plumbing. Dexie is reasonable if query composition and live observations materially simplify the measured workload. SQLite-WASM with OPFS adds worker, VFS and browser concurrency decisions and still lives under origin storage. JSON as the primary database makes routine atomic writes and indexing harder. Merge restore requires conflict and invoice reconciliation rules, so defer it. Folder backup is a follow-up using a user-granted directory, unique dated files, a completed-write check, and a visible last successful backup. Writes can only be promised while the app can run and access that directory. [Dexie `liveQuery`](https://dexie.org/docs/liveQuery()), [SQLite WASM persistence](https://sqlite.org/wasm/doc/trunk/persistence.md), [MDN on directory picker support and permissions](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker)

**Failure scenarios and tests.** Seed 20,000 entries over five years, including long intervals, shared timestamps and cross-midnight work. Measure cold startup, history page latency, broad description search, totals and memory on a modest target device. Round-trip running and paused timers plus issued and void invoices. Import malformed files, dangling references, future versions and duplicate billing links. Race restore against Stop and invoice issuance, and force a quota failure after clearing stores inside the restore transaction. Verify that rollback preserves the original records and that stale forms cannot write into the replacement.

## 5. Cloud sync

**Recommendation.** Defer sync and accounts. Use stable UUIDs for entities and cross-record links. Preserve `createdAtMs` and `updatedAtMs` for records that change, and keep local revisions for optimistic concurrency. Treat wall timestamps as audit data. A later sync design needs server-assigned ordering or explicit conflict resolution, especially for time edits and issued invoices. Keep issued invoice snapshots and archive referenced projects and clients.

Add tombstones when sync exists and another replica can retain a deleted row. Release one can hard-delete eligible unlinked entries and drafts through explicit transactions. Starting sync later means seeding from one chosen authoritative database. Combining two existing local databases is a separate import and reconciliation problem.

**Alternatives considered.** Cloud backup would reduce single-device risk but adds account setup, privacy decisions, and remote recovery. Full sync additionally needs invoice uniqueness across devices and a concurrency policy for offline edits. Those are release-sized features.

**Failure scenarios and tests.** If two offline devices eventually invoice the same entry, timestamp-based last-write-wins could make one invoice disappear or leave both issued. Preserve the data needed for a later explicit conflict workflow. Today, export and restore into a fresh profile and verify that every ID, reference, timestamp and invoice number round-trips.

## 6. Offline behavior

**Recommendation.** Precache the full release artifact needed for core workflows. Include lazy JavaScript chunks, local fonts, icons, and the chosen PDF generator and its assets. Lazy-load and execute secondary features on demand. Once the worker controls the page and the precache has installed, offline users must be able to track, search, edit, back up, restore, draft invoices and export PDFs. All product writes stay local. A first-ever visit needs a successful online load. Show **Ready offline** only after the shell is ready.

**Alternatives considered.** An HTML-only shell leaves history and invoicing liable to fail on first offline use. Running timers in a service worker adds a lifecycle dependency to a design that already recovers from persisted timestamps.

**Failure scenarios and tests.** Make the install fail partway and verify the offline-ready indicator stays off. After a successful install, disconnect the network, cold-launch, and open history and PDF export for the first time. Repeat with an update waiting. Check that PDF generation leaves active timers responsive on a modest device. [Workbox service-worker lifecycle](https://developer.chrome.com/docs/workbox/service-worker-lifecycle)

## 7. PWA and updates

**Recommendation.** Use `vite-plugin-pwa` with a generated worker, a manifest and a **prompted** update flow. Let the browser activate a waiting worker normally when old clients close. Also offer **Update and reload** so someone who keeps a timer window open for weeks can update directly. Check for updates at startup and periodically when online and visible. Use native `registration.waiting` and `controllerchange` state to handle workers installed by another window. Test the pinned plugin version in production builds. [Vite PWA prompt documentation](https://vite-pwa-org.netlify.app/guide/prompt-for-update.html), [Chrome Workbox update guidance](https://developer.chrome.com/docs/workbox/handling-service-worker-updates)

1. In the initiating window, wait for writes to settle and resolve unsaved form edits before requesting activation. Running timers can stay running. Once the new worker controls the window, reload it once.
2. Other windows receive **Update ready** and retain their unsaved input. A worker taking control does not replace the JavaScript already executing. If an old window attempts to load a stale chunk, show a reload recovery action and preserve its local input while it is open. Deploy assets before publishing the new worker and retain previous hashed assets on the host for online recovery.
3. The worker manages assets only. Every app window opens a specific IndexedDB schema version. On `versionchange`, stop accepting writes and close the database connection promptly. Existing transactions can finish. Preserve the form on screen for review or copying, and require reload before saving it with the new code. The upgrader shows a **Close or reload the other Tocktivity window** recovery state if blocked. An old build that receives `VersionError` offers reload and never retries with an unversioned open. If a migration fails, the upgrade rolls back and the app surfaces the failure.
4. Keep releases with unchanged schemas compatible at the record and command level. Bump the schema version when old code could write incompatible data, even if the object stores stay the same. A deployment rollback must understand the highest schema already shipped. Keep the HTTPS origin stable so the app can reach its existing database. [IndexedDB upgrade transactions](https://www.w3.org/TR/IndexedDB/#upgrade-transaction-construct), [IndexedDB `blocked` events](https://www.w3.org/TR/IndexedDB/#eventdef-idbopendbrequest-blocked)

**Alternatives considered.** Auto-update and forced reload can discard unfinished input. Waiting only for every client to close is safe for assets but can strand a user who keeps the app open. Prompted activation with database version handling and a tested reload path balances the two.

**Failure scenarios and tests.** Use two production builds and two windows, with a running timer and a dirty edit in the non-initiating window. Test an update discovered by the other window, an already waiting worker, a blocked migration, a retry after closing the blocker, a stale chunk, a migration abort and a stale build reopening after migration. Verify the dirty input remains available until the user handles it, the timer continues from its original start, and both windows can subsequently launch the new build offline.

## 9. Historical hourly rates and money

**Recommendation.** Snapshot the applied hourly rate at Start. Resolve project default first, then client default. If both are absent, allow tracking with a missing rate and let the user supply an entry rate before billing. Zero is a valid explicit rate. A manual entry uses the current default as a visible proposal, since the app cannot infer the historical rate for backdated work. The user can override it when saving. Invoice lines take their own snapshot at draft creation and freeze at issuance.

A change to the project rate applies to future entries. Existing running, paused and completed entries keep the rate they carried at creation, including when they are uninvoiced. Put **Applies to new entries** on the default-rate editor. If a freelancer agreed to a retroactive change, they can explicitly edit the affected unreserved entries. This gives R7 predictable behavior. Resolving at Stop would reprice a long-running timer during a rate change. Resolving at invoice time would reprice old work and obscure which agreement applied.

Use **one invoice currency per client** at a time. A setting supplies the initial currency for new clients. Store the ISO currency code with every rate and invoice. Keep the client currency fixed once work or invoices exist in v1, so a rate edit cannot accidentally relabel monetary amounts. Store rates and totals as safe integer minor units. Use bounded integer arithmetic with `BigInt` intermediates, and currency-aware formatting. Round each line half-up once from `workedMs × rateMinor / 3_600_000`. Sum rounded lines, apply an optional percentage discount, then calculate optional percentage tax on the discounted subtotal. Store percentages in basis points and round each adjustment once. Calculate from exact durations even if displayed decimal **Hours** are shortened. Show the duration or disclose the rounding on review and PDF when necessary to explain a line total. [MDN on currency formatting and minor units](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#digit_options)

**Alternatives considered.** A single app currency simplifies settings but constrains freelancers with international clients. Mixed-currency invoices require conversion rules, which v1 avoids. Binary floating point for monetary totals risks inconsistent rounding.

**Failure scenarios and tests.** Change a rate during a timer and race a rate edit from another tab against Start. The transaction should snapshot one valid committed default, and later changes should leave the entry intact. Verify missing versus zero, project/client precedence, manual overrides, currency mismatch, zero- and three-decimal currencies, half-minor-unit boundaries and arithmetic overflow rejection.

## 11. Historical edits, manual entries and invoice locks

**Recommendation.** For an unreserved entry, allow edits to description, client/project, billable flag, applied rate, start, end, and pauses. Moving an entry requires a valid client/project pair and a compatible currency. Show the existing rate and make any rate replacement explicit. Enter a manual record with start/end or start/duration. Store it as a stopped entry with one segment initially. For an entry with pauses, expose the segment or pause editor and derive duration from the timeline. Changing the final worked endpoint when the original entry ended running updates the stop timestamp with it. For an entry stopped while paused, show the worked end and stop time separately.

- Validate finite integer timestamps, calendar input, ordered non-overlapping segments, within-entry boundary consistency, at most one open segment and no open segment on stopped entries. A zero-length segment is valid for an immediate Pause or Stop. An invoice-eligible entry needs positive worked time. Reject future times in completed manual records and ordinary history edits. Route clock-discrepancy cases through explicit review.
- Permit overlap across entries, even on the same project. Give a non-blocking overlap notice on entry edit and invoice review. Totals sum work across entries. Date-scoped invoice selection uses the entry start in the reporting timezone and bills each selected entry whole. Label the date convention where the user picks a range.
- Draft creation atomically reserves each selected entry with `invoiceId` and inserts the draft. Eligibility requires a stopped, positive-duration, reviewed, billable entry with a rate, matching client/currency and no existing reservation. Drafts can change presentation fields or adjust tax and discount. To change billed time or rate, release the entry, edit it, and select it again. Deleting a draft releases its reservations in the same transaction.
- Issue in one transaction. Recheck reservations, snapshot parties and line values, allocate a unique number, and commit the issued state. An issued invoice locks its number, billing details and line values. Its linked entries lock the work record, rate, description, project, billable flag and deletion. Payment status and void metadata can change separately. Show overdue as a derived status from the due date. Render and re-download PDFs from the issued snapshot so renaming a client or changing settings leaves past documents consistent.
- Void retains the original invoice, number, and line snapshots. In v1, voiding alone keeps the entry locked. An explicit **Void and create replacement draft** action atomically voids the issued invoice and transfers its entry reservations to the correction draft. Release those reservations back to the void record if the correction draft is removed. A replacement can revise the invoice presentation or selected entries through this correction flow. When a previously issued line’s underlying time or rate needs correction, edit a proposed copy of the entry in the correction draft, then apply it atomically with replacement issuance. Keep the original billed values in the void invoice snapshot. This permits only one live billing claim per entry and preserves the original record of what was billed.

**Alternatives considered.** Blocking all overlap would break simultaneous timers. Allowing draft edits to write around entry reservations creates competing billing claims. Mutating an issued invoice would change what a previously downloaded document represents. Immediately releasing entries on void would put them back into the general billable list without an explicit correction decision.

**Failure scenarios and tests.** Add, remove and move pauses, edit an active segment from a stale tab, and manually enter time inside and beside an existing timer. Race draft creation for one entry and issue against draft removal. Confirm that only one reservation succeeds. Force failure while creating a replacement, then verify invoice statuses, line snapshots and reservations remain consistent. Void, replace, delete an unissued replacement, and re-download the original with the same billing values.

## Proposed TypeScript model

Types below represent domain records. Validate them at runtime at input and import boundaries. The internal `activeKey` is derived when writing an IndexedDB entry. Local revisions advance on every record change, including invoice linking. An issued invoice retains its invoice number when voided.

```ts
type Id = string;
type EpochMs = number;
type Minor = number;
type Currency = string; // Validated ISO 4217 code.
type CalendarDate = string; // Validated YYYY-MM-DD.
type NonEmpty<T> = [T, ...T[]];

type RecordMeta = {
  id: Id;
  createdAtMs: EpochMs;
  updatedAtMs: EpochMs;
  revision: number;
};

type BillingParty = {
  name: string;
  contact?: string;
  address?: string;
};

type Rate = {
  currency: Currency;
  minorPerHour: Minor;
};

type Client = RecordMeta & BillingParty & {
  currency: Currency;
  defaultRateMinor: Minor | null;
  notes?: string;
  archivedAtMs?: EpochMs;
};

type Project = RecordMeta & {
  clientId: Id;
  name: string;
  defaultRateMinor: Minor | null;
  archivedAtMs?: EpochMs;
};

type TimeEntry = RecordMeta & {
  clientId: Id;
  projectId: Id;
  description?: string;
  startedAtMs: EpochMs;
  stoppedAtMs: EpochMs | null;
  segments: NonEmpty<Segment>;
  needsTimeReview?: true;
  billable: boolean;
  rate: Rate | null;
  invoiceId: Id | null;
};

type InvoiceLine = {
  entryId: Id;
  serviceDescription: string;
  workDate: CalendarDate;
  workedMs: number;
  rateMinorPerHour: Minor;
  totalMinor: Minor;
};

type EntryCorrection = {
  entryId: Id;
  expectedRevision: number;
  startedAtMs: EpochMs;
  stoppedAtMs: EpochMs;
  segments: NonEmpty<{ startMs: EpochMs; endMs: EpochMs }>;
  rate: Rate;
};

type InvoiceBase = RecordMeta & {
  clientId: Id;
  issueDate: CalendarDate;
  dueDate: CalendarDate;
  currency: Currency;
  seller: BillingParty;
  customer: BillingParty;
  paymentInstructions?: string;
  lines: NonEmpty<InvoiceLine>;
  subtotalMinor: Minor;
  discountBps: number;
  discountMinor: Minor;
  taxBps: number;
  taxMinor: Minor;
  totalMinor: Minor;
  replacesInvoiceId?: Id;
};

type Invoice = InvoiceBase & (
  | {
      state: "draft";
      number?: never;
      corrections?: EntryCorrection[];
    }
  | {
      state: "issued" | "paid";
      number: string;
      issuedAtMs: EpochMs;
      paidAtMs?: EpochMs;
    }
  | {
      state: "void";
      number: string;
      issuedAtMs: EpochMs;
      paidAtMs?: EpochMs;
      voidedAtMs: EpochMs;
      voidReason: string;
    }
);

type Settings = {
  id: "settings";
  revision: number;
  reportingTimeZone: string;
  defaultCurrency: Currency;
  seller: BillingParty;
  paymentInstructions?: string;
};
```

## Proposed module layout and dependencies

```text
src/lib/
  model.ts            Domain types and shared validation
  timers.ts           Pure transitions, elapsed time and calendar helpers
  billing.ts          Rates, eligibility, money arithmetic and snapshots
  db/
    schema.ts         Store definitions and ordered migrations
    repository.ts     Transactions, commands, queries and connection lifecycle
  backup.ts           JSON validation, format upgrades, restore and CSV export
  app.svelte.ts       Reactive views, clock samples and cross-window refresh
  pwa.ts              Registration, offline status and update prompt
  invoice-pdf.ts      Lazy-loaded renderer for invoice snapshots
```

Keep Svelte, TypeScript and Vite as required. Add `idb` for typed IndexedDB transactions and `vite-plugin-pwa` for build-time precaching and worker generation. Use browser APIs for UUIDs, formatting, file download and invalidation. Use `fake-indexeddb` as a test dependency for running repository tests in memory. Select the PDF renderer in the separate invoicing decision, with offline packaging, typography, pagination and render responsiveness as acceptance criteria. [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB)

## Test strategy

| Layer | Coverage |
| --- | --- |
| **Unit with injected wall and monotonic clocks** | Timer transitions, elapsed calculations without ticks, clock anomalies, DST gap and fold input, calendar totals, edits, rates, invoice eligibility, rounding and backup validation. |
| **Repository with `fake-indexeddb`** | Overlapping connections, transaction abort, retry identity, stale revisions, draft reservations, unique numbers, replacement invoices, atomic import, migration fixtures, and wide-range history with shared timestamps. Use fault injection for quota and abort UI paths. |
| **Real browser automation** | Run against Chromium, Firefox and WebKit targets. Check tab-to-tab races, dropped invalidation, reload, offline cold launch, update from two deployed builds and schema blocking. Inspect persisted state after failures. Capture real screenshots of timers, history, clients/projects, invoice review and backup or error states for team review. |
| **Real-device and profile checks** | Safari tab versus Home Screen or Dock storage, supported Chromium installed windows, OS sleep and restart, browser-process kill, private browsing, quota and eviction behavior, permission denial, real PDF download and backup recovery. A WebKit automation pass is insufficient evidence for installed Safari behavior. |

Release checks should assert that only one live invoice can claim an entry, aborted writes leave every affected store consistent, a timer recovers correctly after sleep and restart, and the latest supported backup restores into a clean profile. Have someone other than the author reproduce the update and recovery checks before shipping.

## Top ten silent-loss or corruption risks

Ranked by expected impact on a freelancer’s records and how readily the failure could go unnoticed.

| Rank | Failure | Mitigation |
| --- | --- | --- |
| 1 | Browser eviction, profile removal or device loss takes the only copy. | Request persistent storage, show export age and changes since export, and verify portable recovery in a fresh profile. |
| 2 | Restoring an old or partial backup wipes newer work or reopens already-billed entries. | Validate the whole file, preview replacement, save the outgoing snapshot, fence concurrent writes, restore atomically and reconcile invoices issued since the backup. |
| 3 | A failed or interrupted write looks saved. | Await commit, keep the last committed state visible, show retryable errors, reconcile uncertain outcomes and reuse creation IDs. |
| 4 | Two tabs overwrite edits or apply stale timer transitions. | Read inside the transaction, compare revisions and generations, handle duplicate actions and recover from missed invalidation. |
| 5 | The same entry reaches two drafts or live invoices. | Reserve inside one transaction, recheck during issue, and move reservations atomically during correction. |
| 6 | An update strands a stale tab or opens an incompatible database. | Prompt for reload, explicitly version database opens, handle blocked upgrades, preserve dirty form input and validate migratable release pairs. |
| 7 | The user unknowingly forks records between a Safari tab, installed app or different browser profile. | Explain storage boundaries, verify transfer with JSON, and identify the destination as the active copy. |
| 8 | Clock jumps or calendar input silently stretch, shorten or reorder work. | Store UTC instants, validate transitions, surface anomaly review and disambiguate local times. |
| 9 | Default-rate edits or rounding change historical charges. | Snapshot rates at entry creation and amounts at invoice issuance. Calculate with minor-unit integers and a single rounding rule. |
| 10 | CSV or an incomplete download is mistaken for a complete backup. | Label JSON as the restore format, communicate export completion accurately and test round-trip recovery with active timers and invoices. |