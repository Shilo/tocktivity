Model: Claude Opus 5.5 (claude-opus-5-5), Implementation and Review Agent.

# Adversarial review of `docs/decisions.md` (D1–D14)

I read this as the person who has to build it. Most of the log is sound. Five things would hurt in production: the float arithmetic in D10, the eligibility of paused timers in D10, a void that silently re-bills work, the restore-generation fence the lead dropped, and the invoice counter after restore. Each fix is small.

---

## Per-decision verdicts

### D1. Timer model: **amend**
**Failure 1: overlapping segments after a backwards clock step.** The user pauses at 10:00 (segment ends 10:00). NTP then steps the clock back 3 min, and the user clicks Resume at "09:58". The new segment starts at 09:58, so the two segments overlap. `end = max(start, now)` protects only the close side.
**Fix:** resume starts at `max(at, lastEnd)`, and stop-while-paused sets `stoppedAt = max(at, lastEnd)`. Both are enforced in the repository.

**Failure 2: the away-gap notice deletes real work.** See dispute 6. On phones a backgrounded PWA is frozen within minutes. The user starts "Acme/Website" on the phone, locks it, and works on the laptop for 3 h. On unlock, the notice offers *Remove the gap*. One tap deletes 3 billable hours, and nothing ever showed a sleep.
**Fix:** drop the gap notice in v1. Fold its useful part into the long-run hint: *Stop at…* pre-fills "last seen 18:42" as a suggestion.

**Contradiction:** D4 indexes `active`, but IndexedDB cannot index `stoppedAt === null`. That index therefore needs a stored sparse field (`open: 1` on unstopped rows only), which contradicts "nothing running-related is stored". Allow it as a write-time-derived index key that only the repository writes.

### D2. Tabs and windows: **amend**
**Failure:** the user restores a backup in tab B. Tab A is frozen (phone, or Chrome Memory Saver) with an entry form open at `rev 5`, so it misses the channel message. The backup came from the Safari Home Screen copy, the transfer path D7 itself recommends. In that copy the same entry also reached `rev 5`, with different content. Tab A saves, the rev check passes, and the stale form silently overwrites restored data.
**Fix:** store `meta.generation` (a UUID rotated by restore). Every write transaction includes `meta` in its scope and rejects a tab whose boot generation differs. That is one extra `get` per write. The "re-read on focus" path needs this value anyway: without it a tab has nothing to compare against and cannot know that a restore happened.

**Implementer trap:** Svelte 5 `$state` proxies throw `DataCloneError` in `put()` and `postMessage()`. The repository must accept plain DTOs and build records itself, never persisting caller objects.

### D3. Durability and failure: **amend**
**Failure:** on a slow Android device a `strict` commit takes 150 ms. The user double-taps *Start* on the chip, and two inserts commit, giving two timers. Separately, Stop is clicked at 10:00:00.000 but the stop is stamped with transaction time 10:00:00.150. That matters little, except that a failed-and-retried Stop stamps the retry time, which could be minutes later.
**Fix:** every command carries an intent timestamp `at`, captured at the gesture, and creates carry a client-generated `id`. The repository treats a repeated create with an existing `id` as a no-op. The control shows a pending state until commit.

### D4. Storage and backup: **amend**
**Failure:** the user issues INV-0041 and INV-0042 on Monday, then on Friday restores last week's backup (counter = 41) after a botched bulk edit. The counter goes back to 41, and the next invoice reuses INV-0041, a number the client already holds. INV-0042's entries also return as uninvoiced, all pre-checked under "Everything uninvoiced", and get billed twice.
**Fixes:**
- (a) Before replacing data, read the current database's highest issued sequence. Set `next = max(backup.next, currentHighest + 1)`.
- (b) The preview states "Last invoice in this backup: INV-0040 (3 Dec)". If the database being replaced holds later numbers, list them and warn that their work will be re-billable.
- (c) Define which `meta` keys a restore overwrites. Backup bookkeeping and the generation must not come from the file.

**Gaps:** "34 changes since" needs a change counter written in every transaction. That again puts `meta` in every write scope, which the generation fence needs anyway. Drafts must omit `number` rather than store `''`: an empty string is a valid key, so the unique index would reject the second draft.

### D5. Cloud sync: **accept.**

### D6. Offline: **accept.**

### D7. PWA: **amend**
**Failure:** tab A clicks *Update ready → Reload*. The new worker's `cleanupOutdatedCaches` deletes the old hashed chunks. Tab B, still on the old build and offline, opens Invoices for the first time, and the lazy `import()` fails.
**Fix:** on `controllerchange`, every tab shows the reload prompt. A failed dynamic import shows "App updated — Reload", while unsaved form text stays on screen to copy.

### D8. Invoice PDF: **amend**
**Failure:** INV-0007 is issued in en-GB with A4 paper. Later the user switches the locale to de-DE and Letter, then re-downloads INV-0007. Dates, number formats and pagination all differ from the copy the client holds.
**Fix:** the issue snapshot freezes every formatting input: `locale`, currency code and minor digits, `paperSize`, `templateVersion`. `toInvoiceDocument` reads only the snapshot and never reads Settings. Renderer versions are pinned, and a golden test extracts text from a regenerated fixture PDF.

### D9. Rates and money: **amend**
- **Failure (currency):** the user has 200 entries at 8000 minor/h with the currency set to EUR. They switch Settings to USD "for a new client". Every rate and draft silently becomes USD, because entries carry no currency. **Fix:** lock the business currency once any priced entry or invoice exists.
- **Failure (unrated entries):** the builder "asks for a rate" but nothing says where the rate is written. If it goes only on the line, the billed entry keeps `rate: null`, which breaks R6 ("applicable hourly rate" kept on the entry). **Fix:** the supplied rate is written to the entries with `rateSource: 'manual'`, inside the create-draft transaction.
- **Ambiguity:** "whole seconds in arithmetic" does not say whether rounding happens per entry or per line. **Fix:** `entrySeconds = floor(Σ segment ms / 1000)` (what History shows), and a line uses Σ entrySeconds.

### D10. Invoices: **amend (most important)**
1. **Float arithmetic.** Implemented literally, `hours = roundHalfUp(…)/100` followed by `roundHalfUp(hours × rate)` gives 0.57 h × 5050 = 2878.4999999999995 in a double. That rounds to €28.78, but the printed 0.57 × 50.50 = 28.785 should be €28.79. **Fix:** integers only, `amount = roundHalfUp(hundredths × rate, 100)` using integer division (BigInt for the reference implementation in tests).
2. **Paused timers can be claimed.** The check is "still running", and a paused entry is not running. The user pauses a timer on 30 Nov and builds November's invoice, and the paused entry is claimed. On 1 Dec the user can no longer resume their own timer: it is read-only. Or, if the read-only rule leaks, time is added to a drafted entry. **Fix:** eligibility requires `stoppedAt !== null`, `billable`, a rate (after supplied rates), positive duration, the same client, and not claimed.
3. **Void re-bills written-off work.** See dispute 1.
4. **Missing operations.** Draft membership edits (add or remove entries) each need their own claiming transaction. Regrouping a draft resets hand-edited lines, and the user must be warned. A hand-edited hours line shows "Tracked 10.00 h · Billed 5.00 h", because the remainder is stranded.
5. **Other-charge amounts** must be ≥ 0. A negative line is a credit note in disguise.

### D11. Editing history: **amend**
**Failure:** the user creates a manual entry for 22:00 → 01:00 on 30 Nov. End < start, so validation rejects legitimate night work. Separately, the user cannot fix a running timer started 20 minutes late, because D11 covers only stopped entries.
**Fix:** an end at or before the start means the next day, shown as "01:00 (+1 day)". Active entries allow editing the description, project, and start of the first segment. Ambiguous DST times take the earlier offset and nonexistent ones are rejected, with a test for each.

### D12–D14. Navigation and layout: **accept.**

---

## Disputes

**1. Void semantics.** The lead is mostly right. Proposal A strands work: a wrong invoice must not lock 40 hours until a replacement is drafted. Proposal B's mandatory reason and attestation is ceremony the app cannot verify. **What breaks under the lead's version:** the user voids INV-0041 because the client refused to pay and the work is written off. The 40 h return to the uninvoiced pool. The builder's "Everything uninvoiced, all checked" default (UX research G) silently puts them on next month's invoice, so the client is billed twice for the same work. **Fix, with no new state:** the void dialog asks "What happens to these 14 entries (12.50 h)?". *Bill them again later* (released) or *Don't bill them* (released and set `billable = false`). Plus the existing *Void and start a corrected draft*.

**2. Day attribution.** The lead is right. Start-day attribution partitions entries, and invoices bill whole entries. Take the entry running 23:00 30 Nov to 02:00 1 Dec. It falls in the 1–30 Nov range in full (3.00 h), and the Dec range excludes it, so it is billed exactly once. Midnight splitting cannot be invoiced at all, because a lock cannot be split across two invoices, and day headers would stop matching their rows. A reporting zone fixes nothing here. **Residual hole:** the user makes the November invoice in Berlin and the December one in New York. An entry starting 00:30 1 Dec Berlin is 18:30 30 Nov in New York, so both ranges miss it. **Fix:** the builder always shows "3 older uninvoiced entries outside this range — include". Print the service period from the snapshot (frozen dates).

**3. No per-entry zone and no reporting-zone setting.** The lead is right for v1. Travel only regroups the History view. Issued documents are frozen and locks prevent double billing. **Required:** CSV exports ISO 8601 timestamps with offset, so a file's meaning does not depend on where it was exported.

**4. One business currency.** The lead is right, provided it is **locked once priced data exists** (D9). A later per-client migration is trivial: stamp every client and entry with the single currency.

**5. Regenerated PDFs.** The lead is right. Amounts are frozen integers, and archived bytes bloat every backup (about 50–100 kB per invoice with embedded fonts). It is only safe if the snapshot freezes all formatting inputs (D8 fix). Otherwise locale or paper-size edits change the PDFs the client already holds.

**6. Away-gap notice.** It is over-built in detection (thresholds, a `localStorage` stamp written every second by every tab, once-per-session rules) and under-specified in meaning. A gap means "no tab of this app was executing", not "the user was away". Mobile freezing, Memory Saver and closed laptops with an external monitor all trigger it on real work. **Cut it.** The long-run hint (> 10 h) covers the real case, the timer left running overnight, and its *Stop at…* can pre-fill the last-seen time. If the lead keeps it, *Remove the gap* must apply only when the open segment `{s, null}` has `s ≤ gapFrom` and the entry's `rev` is unchanged since the notice was shown. It replaces that segment with `{s, gapFrom}` and `{gapTo, null}`, where `gapTo` is the first tick after waking (never `now`). It never touches paused entries, stopped entries, or entries started during the gap.

**7. No restore-generation fence.** The lead is wrong. See D2: frozen tabs plus rev collisions between storage contexts let a stale form overwrite restored data. "Reload on focus" needs a generation value to compare. The fence costs one `meta` read per write.

**8. Default grouping.** The lead is right: the owner's example lists tasks. **Add:** the grouping key normalises descriptions (trim, collapse whitespace, case-fold) and displays the first spelling. Without it, "Fix bug" and "fix bug " become two lines and two roundings. Remember the choice per client.

**9. Other-charge lines.** In scope. Without them, a fixed fee or an expense forces the user to fabricate a time entry, which corrupts the R6 record. The cost is one union variant plus "—" in the Hours and Hourly Rate columns. Keep the amount nonnegative, with no quantity.

**10. "Also update N uninvoiced entries".** Not a violation. R7 forbids defaults rewriting entries, and this is an explicit, opt-in edit of unbilled records. **What breaks today:** on 1 Jan the user raises the rate and taps *Also update 37 entries*, not realising they include December's work, agreed at the old rate, so the client is overbilled. **Fix:**
- The choice shows the span: "37 entries, 3 Nov – 31 Dec".
- Scope is unclaimed entries (stopped or active) with a matching `rateSource` and scope and `rate === old`. Report draft-reserved entries as "not changed".
- The transaction rejects if the count differs from the one shown.

**11. Lean in-memory state.** The lead is right, with three implementation rules:
- Query results go in `$state.raw` (deep proxies over 20 k rows are slow, and see the clone trap in D2).
- Every query carries a sequence token. A late result is discarded after a newer invalidation or filter change.
- History merges the in-memory active entries so "today" and running rows tick with `now`, and running entries are never counted as 0.

The builder re-queries on every invalidation, so a claim made in another tab disappears from its list before *Create draft*. The transaction is still the real guard.

**12. Commit-gated UI with `strict` durability.** The lead is right. Timer commands are rare, and a 10–150 ms pending state is invisible next to lost data. This needs the D3 additions: intent timestamps, client IDs, and pending or disabled controls. Measure on a low-end Android as part of the PDF spike.

---

## Repository API (signatures only)

```ts
type Id = string; type Ms = number; type Minor = number; type Rev = number; type LocalDate = string;
type Err =
  | { code: 'stale'; current: unknown }          // rev mismatch: form keeps input
  | { code: 'locked'; invoiceId: Id }            // claimed entry
  | { code: 'ineligible'; entryIds: Id[]; reason: string }
  | { code: 'invalid'; issues: string[] }
  | { code: 'not-found' }
  | { code: 'generation' }                       // restore happened: reload
  | { code: 'storage'; cause: DOMException };
type R<T> = Promise<{ ok: true; value: T } | { ok: false; error: Err }>;

// Timers — `at` is gesture time; repo clamps to segment bounds; repeat create with same id is a no-op
startTimer(i: { id: Id; projectId: Id; description?: string; at: Ms }): R<TimeEntry>;
pauseTimer(id: Id, at: Ms): R<TimeEntry>;
resumeTimer(id: Id, at: Ms): R<TimeEntry>;
stopTimer(id: Id, at: Ms): R<TimeEntry>;          // also "Stop at…" with at in [lastStart, now]
discardTimer(id: Id): R<void>;                    // mis-click; unclaimed only
listActive(): Promise<TimeEntry[]>;

// Entries — rate re-resolution, startedAt/open index fields, lock checks all internal
createManualEntry(i: { id: Id; projectId: Id; start: Ms; end: Ms; description?: string; billable?: boolean; rate?: Minor | null }): R<TimeEntry>;
updateEntry(id: Id, rev: Rev, p: { description?: string; projectId?: Id; billable?: boolean; rate?: Minor | null; segments?: Segment[] }): R<TimeEntry>;
deleteEntry(id: Id, rev: Rev): R<void>;
queryEntries(q: { from?: Ms; to?: Ms; clientId?: Id; projectId?: Id; text?: string; invoiced?: boolean; billable?: boolean }): Promise<TimeEntry[]>;

// Clients / projects
saveClient(c: ClientInput, rev: Rev | null, reprice?: { expectedCount: number }): R<Client>;
saveProject(p: ProjectInput, rev: Rev | null, reprice?: { expectedCount: number }): R<Project>;
previewReprice(scope: { clientId: Id } | { projectId: Id }, newRate: Minor | null): Promise<{ count: number; from: Ms; to: Ms; inDrafts: number }>;
archiveProject(id: Id, rev: Rev, archived: boolean): R<Project>;
deleteClient(id: Id, rev: Rev): R<void>;          // only with no entries/invoices
deleteProject(id: Id, rev: Rev): R<void>;         // only with no entries

// Invoices — lines are computed inside the repo from re-read entries
eligibleEntries(clientId: Id, range?: { from: Ms; to: Ms }): Promise<{ inRange: TimeEntry[]; outsideRange: number }>;
createDraft(i: { id: Id; clientId: Id; entryIds: Id[]; grouping: Grouping; rates?: Record<Id, Minor> }): R<Invoice>;
setDraftEntries(id: Id, rev: Rev, add: Id[], remove: Id[]): R<Invoice>;
updateDraft(id: Id, rev: Rev, p: DraftPatch): R<Invoice>;      // dates, tax, discount, line overrides, other charges, grouping
deleteDraft(id: Id, rev: Rev): R<void>;
issueInvoice(id: Id, rev: Rev): R<Invoice>;                    // idempotent on an already-issued id
markPaid(id: Id, rev: Rev, on: LocalDate): R<Invoice>;
unmarkPaid(id: Id, rev: Rev): R<Invoice>;
voidInvoice(id: Id, rev: Rev, o: { entries: 'release' | 'write-off' | { replacementDraftId: Id } }): R<{ voided: Invoice; draft?: Invoice }>;
setNextInvoiceSequence(seq: number): R<void>;                  // rejects seq ≤ highest used

// Backup
exportBackup(): Promise<Blob>;
parseBackup(file: Blob): Promise<{ ok: true; preview: BackupPreview } | { ok: false; issues: string[] }>; // no writes
restoreBackup(p: BackupPreview, expectGeneration: string): R<void>; // counter = max(backup, current high-water)
exportCsv(q: EntryQuery): Promise<Blob>;
```

**Awkward spots:**
- D9's counted choice needs a preview and then a save with `expectedCount`, a two-step race the user can see.
- D10's hand-edited lines need stable line keys across regrouping.
- The D1 gap notice, if kept, needs its own command with expectations.
- D4's `active` index forces a derived field.

Everything else maps cleanly.

---

## Cheapest proofs (fake-indexeddb, two connections where noted)

1. `prop_timer_sequences` — random start/pause/resume/stop with random and backwards `at`: segments ordered and non-overlapping, at most one open (the last), elapsed ≥ 0, equal to a reference model.
2. `prop_commands_idempotent` — any command applied twice equals applying it once.
3. `resume_after_backwards_clock_no_overlap`.
4. `stop_while_paused_adds_zero_and_not_before_last_end`.
5. `elapsed_survives_8h_no_ticks_and_reload`.
6. `startedAt_and_open_key_track_segments_after_edit`.
7. `manual_entry_overnight_and_dst_fold_gap`.
8. `race_stop_stop_two_connections` — exactly one `stoppedAt`.
9. `race_resume_resume` — exactly one new open segment.
10. `race_pause_vs_stop` — the result is valid either way and a stale Pause never reopens.
11. `stale_rev_form_rejected_returns_current`.
12. `stale_generation_write_rejected_after_restore`.
13. `abort_after_first_put_leaves_no_partial_state`.
14. `double_start_same_id_creates_one_entry`.
15. `prop_single_claim` — random interleavings of draft create, membership edit, delete, issue, void (each mode), replace, entry edit and delete across two connections. Every `invoiceId` points to a live (non-void) invoice listing it, every live invoice's entries point back, and no entry is live on two invoices.
16. `claimed_entry_immutable_on_every_mutator` — table-driven over the whole API.
17. `draft_rejects_paused_running_unbillable_unrated_other_client_claimed`.
18. `unrated_entry_gets_manual_rate_in_draft_tx`.
19. `prop_numbers_unique_monotonic` — includes voids, deletes and `setNext` lower than used.
20. `issue_twice_concurrently_consumes_one_number`.
21. `restore_old_backup_keeps_counter_high_water`.
22. `void_release_vs_writeoff_vs_replacement`.
23. `paid_cannot_void_until_unmarked`.
24. `prop_line_arithmetic_integer` — BigInt reference, including the 0.57 h × 50.50 regression and 17/18/19-second entries.
25. `issued_document_unchanged_after_settings_client_locale_edits`.

---

## Undecided but needed on day one

1. **Client and project delete or archive rules** when entries or invoices exist. Archived projects in the picker and chips.
2. **Restore vs invoice history**: counter high-water, a "later invoices exist" warning, and which `meta` keys survive.
3. **Intent timestamps, client IDs and double-submit protection** for every command.
4. **Editing active timers**: start correction, plus discarding a mis-started timer.
5. **Draft membership edits, regroup-resets-overrides, and where a supplied rate is written.**
6. **Per-entry seconds rule and History duration format** (`h:mm` vs decimal hours), with the same rule in CSV.
7. **Currency lock and minor digits** (JPY, 3-decimal currencies).
8. **Overnight manual entries and DST input rules.**
9. **Week start, locale and date format**, and which of them the invoice snapshot freezes.
10. **Business-profile fields required before Issue** (name, address, payment instructions) and default due terms.
11. **`active` and `number` index representation** (sparse fields, no `''` or `null` keys).
12. **Zero-duration entries**: kept in history, never invoice-eligible.

## Five decisions most likely to cause rework if wrong

1. **D10 void and claim semantics.** These shape the entry–invoice invariant and every billing test.
2. **D1/D4 entry schema and indexes** (segments inline, the derived `open` key, `startedAt` copy). Changing them means a migration over all history.
3. **D11 start-day attribution in the device's zone.** It runs through every query, total, CSV and invoice range.
4. **D8 regeneration and the PDF library.** If the snapshot misses formatting inputs, issued documents drift, and swapping renderers reworks the projection.
5. **D2 without a generation fence.** Retrofitting it touches every write path. Adding it now costs one line per transaction.
