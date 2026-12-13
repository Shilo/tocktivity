# Data layer: response to the adversarial review

Response to `data-layer-gpt.md`. Every finding was real and is accepted. Each fix has a test that failed before the change; the repository tests are in `src/lib/db/repo.test.ts` under `review fixes`. A mutation check then reverted each fix one at a time, and every revert made at least one test fail.

- **Critical: restore vs a change after the preview.** Accepted. `BackupPreview` now carries the `generation` and `changeCount` it read. `restoreBackup(data, exportedAt, expectGeneration, expectChangeCount)` checks both inside the restore transaction and returns `stale` ("Your data changed since the preview. Check the preview again."). RestoreDialog shows the message and a "Check the preview again" button. Test: `restore_refused_when_data_changed_since_preview`.
- **High: command queued behind a restore.** Accepted. `write` captures the generation when the command is submitted, so a command queued behind the restore returns `generation`. Test: `queued_write_behind_restore_is_refused`.
- **High: stale timer commands.** Accepted. `pauseTimer`, `resumeTimer` and `stopTimer` take `(id, rev, at)`, and `discardTimer` takes `(id, rev)`. A rev mismatch returns `stale`; repeating a command at the current rev when the timer is already in that state is a no-op. Tests: `stale_timer_commands_are_refused`, plus the updated `race_*` and `prop_commands_idempotent`.
- **High: `reopenTimer` on manual or old entries, and clock rollback.** Accepted.
  - `stopTimer` writes a `stopUndo {rev, at, wasRunning}` marker. `buildEntryRecord` drops it at any later rev.
  - `reopenTimer` refuses unless the marker exists, the rev matches, the stop is at most 2 minutes old by the repo clock, and `wasRunning` agrees with the marker. Manual entries never get the marker.
  - The reopen keeps the stop end and adds a new open span from it, so the stop time acts as a floor.
  - Tests: `reopen_is_only_a_recent_undo_of_stop`, `undo_after_clock_rollback_keeps_stopped_time`, and `reopen restores running or paused` in time.test.
- **High: invoice number reused across a restore.** Accepted.
  - A new `meta.issuedNumbers` registry holds every issued number. New databases create it empty, and older ones fill it from their invoices on open.
  - `issueInvoice` checks both the registry and the number index in the same transaction.
  - Restore sets the registry to the union of the current registry, the file's numbers and the file's own registry. The registry is an optional `BackupData.issuedNumbers` field, so older files still load.
  - Tests: `issued_numbers_stay_reserved_across_restore`, `issued_numbers_registry_is_seeded_on_open`, and `a file from before the issued-number registry still loads`.
- **High: rows dropped silently in backup.** Accepted. `list` loops by index, and every hole or rejected row now produces an indexed issue. Test: `every rejected row is an indexed issue, holes included, and nothing is dropped`, plus the `a null row` case.
- **High: empty time-line `entryIds`, snapshot ids and `currencyDigits`.** Accepted.
  - Id arrays must be dense, and time lines must have at least one entry.
  - A snapshot's `entryIds` must match the ids on its lines.
  - `currencyDigits` must match the currency.
  - Tests: three new cases in `rejects …`.
- **High: overflow in totals.** Accepted.
  - All stored amounts and rates share one cap, `MAX_MINOR`, used by `isMoney` and `isValidRate`.
  - `checkedTotals` validates totals on draft create, update, regroup and issue, and in backup validation. Charges and fixed discounts are capped too.
  - A `RangeError` inside a write returns `invalid` instead of being thrown.
  - Tests: `money_overflow_refused_before_write`, plus the cases `a charge past the money cap` and `a client rate past the cap`.
- **High: currency rescale past the cap.** Accepted. The change is refused before any write, and the message names each client, project or entry it affects. Test: `currency_rescale_past_cap_refused_naming_record`.
- **Medium: sequence exhaustion.** Accepted. `MAX_SEQUENCE` is 999,999,999. `setNextSequence` and `issueInvoice` refuse anything above it. Backup validation caps the sequence and allows `nextSequence` up to `MAX + 1`. Tests: `sequence_cap_refuses_numbers_past_999999999` and `a sequence past 999,999,999`.
- **Medium: sparse segment arrays.** Accepted. `validateSegments` loops by index and rejects holes, and `updateEntry` uses `Array.from`. Tests: `sparse_segments_rejected` and the `a hole` case in time.test.
- **Medium: `markBackedUp` order.** Accepted. `exportBackup` now returns `generation`, and the new signature is `markBackedUp(changeCount, generation, at?)`. A different generation returns `invalid`. An acknowledgement older than the recorded one is a no-op, so the marker only moves forward. Test: `markBackedUp_only_moves_forward_within_its_generation`.

Changes outside the data layer:
- `app.svelte.ts`, `EntryPanel.svelte`, `RestoreDialog.svelte` and `seed.ts`, as directed.
- One line in `Settings.svelte`, which was not on the list: it passes the export's `generation` to `markBackedUp`, because the build fails without it.
