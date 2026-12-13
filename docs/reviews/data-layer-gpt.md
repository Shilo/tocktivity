# Data layer: adversarial review (GPT 6.2 Sol, medium)

Reviewer: GPT 6.2 Sol at medium reasoning, run through the Codex CLI with all source inline (commit b1ce779). The author of the code (an Opus 5.5 agent) did not take part. The lead's response to each finding is in `data-layer-response.md`.

---

**Critical**

- `src/lib/db/repo.ts`, `previewRestore`, `restoreBackup`, `issueInvoice`. Preview a backup containing draft D with entry E. In another tab, issue D and send it. Confirm the restore. `if (expectGeneration !== generation)` still passes because issuing does not rotate generation. Restore clears the issued invoice and reinstates D and its claim on E. Issuing D again bills E under a new number while the original remains outstanding. Bind confirmation to the preview’s generation and change count. Preserve an issuance ledger across restores and require reconciliation before restored entries can be billed again, including when the outstanding invoice already existed at preview time.

**High**

- `src/lib/db/repo.ts`, `write`, `restoreBackup`. Queue `deleteEntry(E, 1)` on the same repo immediately after starting a restore that contains E at rev 1. The queued transaction reads the new generation, and the restore’s `afterCommit` updates the closure before that read resolves. `if (gen !== generation)` passes and the delete removes restored data. Capture the expected generation when the command is submitted. Require callers to carry the generation their edit was based on, or retire the repo after restore so old forms cannot submit against it.

- `src/lib/db/repo.ts`, `pauseTimer`, `resumeTimer`, `stopTimer`, `discardTimer`. `timerCommand` checks `if (rev !== undefined && e.rev !== rev)`, but these timer transitions supply no rev, and discard checks only whether the entry is active. Tab A sees a running timer. Tab B pauses and resumes it. A’s stale discard deletes every segment. A delayed stop with a timestamp before the new segment’s start instead closes that segment at its start, losing its elapsed time. Require the observed rev for all four commands and distinguish retries from new commands.

- `src/lib/domain/time.ts`, `reopenShape`, and `src/lib/db/repo.ts`, `reopenTimer`. Create a stopped manual entry and call `reopenTimer(id, rev, true)`. `if (wasRunning) … last.end = null` reopens it from its original start, counting the entire gap since the manual entry ended. Even a genuine undo can lose time if the clock rolls back before the reopened segment is stopped again. Persist the prior timer state and stop end, require a matching stop event for undo, and preserve that end as a floor.

- `src/lib/db/repo.ts`, `issueInvoice`, `restoreBackup`. Issue sequence 1 with prefix `INV-1` and padding 0, producing `INV-11`. Restore a backup from before issuance, change the prefix to `INV-`, and set the next sequence to 11. Restore retains `Math.max(currentHighest, fresh.highestSequence)`, but issue checks only `index('number').getKey(number)`. The old row is gone, so `INV-11` is reused. Retain a durable registry of issued numbers and check it in the issue transaction.

- `src/lib/db/backup.ts`, `list`, `client`, `project`, `entry`, `invoice`. A file with `entries: [null]` and no invoice claims passes validation. The parser’s `if (!isObj(o) || !base(...)) return null` returns silently, and `if (r) out.push(r)` drops the row. Restore then clears existing entries and succeeds with none. Report an indexed validation error for every rejected row and reject sparse arrays passed directly to restore.

- `src/lib/db/backup.ts`, `line`, `snapshot`, `validateBackupData`. Restore a draft with a positive time line whose `entryIds` is `[]`. `o.entryIds.every(isId)` accepts it, and `issueInvoice` accepts the empty line ID set against empty claims. This issues time charges with no locked entries. The same validator accepts an issued USD snapshot with `currencyDigits: 0`, causing `toInvoiceDocument` to display 12,345 cents as $12,345. Require nonempty time provenance, check snapshot IDs against line IDs, and validate digits against the snapshot currency.

- `src/lib/domain/money.ts`, `computeTotals`. Add a charge of `Number.MAX_SAFE_INTEGER` and any positive supported tax small enough for the tax itself to fit. `total: subtotal - d + t` exceeds the safe range, yet draft save and issuance can persist it. `decimalString` then throws on rendering. Check the final total before any write and handle arithmetic overflow as validation failure. In `backup.ts`, also catch overflow from `amountFor` and `computeTotals` so malformed files return issues.

- `src/lib/db/repo.ts`, `saveSettings`, and `src/lib/db/backup.ts`, `client`, `project`, `entry`. With no invoices, save a USD client rate of `1_000_000_000_000` and switch to KWD. `rate: rs(c.rate)` stores `10_000_000_000_000`, which is safe as an integer but exceeds `isValidRate`’s cap. The app exports a backup it then refuses to restore. Validate every rescaled rate against the shared limit before committing, or use a currency-aware limit consistently.

**Medium**

- `src/lib/db/repo.ts`, `setNextSequence`, `issueInvoice`. Set the next sequence to `Number.MAX_SAFE_INTEGER` and issue. `nextSequence: sequence + 1` immediately makes the exported settings unrestorable. The next issue can also store an unsafe sequence. Represent exhaustion explicitly and validate the allocation before writing. Apply the same boundary during restore.

- `src/lib/db/repo.ts`, `updateEntry`, and `src/lib/domain/time.ts`, `validateSegments`. Pass a segment array with valid closed segments at indices 0 and 2 and a hole at 1. `.map` preserves the hole and `segments.forEach` skips it. The write succeeds, `closedMs` throws when its iterator hits `undefined`, and JSON export produces a `null` segment the parser rejects. Validate every index and reject holes before writing.

- `src/lib/db/repo.ts`, `exportBackup`, `markBackedUp`. Export at count 10, export again at 11, acknowledge 11, then acknowledge the delayed export at 10. The unconditional `setMeta('changesAtBackup', changeCountAtExport)` moves the backup marker backwards. An old pre-restore acknowledgement on the restoring repo can also replace the restored marker. Return a generation-bound export token and accept acknowledgements monotonically within that generation.

**Checked:** Within an intact generation, draft claims, release, replacement, and issuance are atomic. Competing claims serialize, claimed entries are locked against ordinary edits and deletes, and the live unique index prevents concurrent duplicate numbers. Ordinary elapsed-time math uses epoch differences across midnight and DST. In-range line arithmetic is half-up, and tax uses the discounted subtotal.

**Missing tests**

- Restore after preview while another tab issues, plus a same-repo mutation queued behind restore.
- Restore a pre-issue draft and verify that previously billed time and formatted numbers remain reserved.
- Stale timer commands, manual-entry reopen, and undo after clock rollback.
- Backup round trips for malformed rows, sparse segments, empty time provenance, mismatched currency digits, and rescaled rates.
- Final-total overflow, sequence exhaustion, and reverse-order backup acknowledgements.