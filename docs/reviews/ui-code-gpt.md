# UI code: adversarial review (GPT 6.2 Sol, medium)

Reviewer: GPT 6.2 Sol at medium reasoning through the Codex CLI, all source inline. The reviewer wrote none of this code (the lead and an Opus 5.5 agent did). The lead's response follows the findings.

---

Critical — `src/components/invoice/InvoiceView.svelte`: `queue.then(async () => {`, `problem = describe(res.error);`, and `await act((inv) => repo().issueInvoice(inv.id, inv.rev))`. Change billed hours and immediately open the issue dialog. It can show the old total while the edit is pending. If the edit succeeds, confirmation can issue a different total. If it fails, the queue still runs the issue operation and clears the error. Invalid hours rejected locally also leave issuance enabled. Require dirty fields to validate and save before showing confirmation, then issue only the revision whose total the user confirmed.

Critical — `src/App.svelte` and `src/lib/ui/toasts.svelte.ts`: `if (pwa.offlineReady) toast(...)` synchronously reaches `toasts.list = [...toasts.list.slice(-2), ...]`. When readiness becomes true, the effect subscribes to the list it replaces. It can repeatedly enqueue toasts and hit Svelte’s effect update limit. Emit once per readiness transition and keep toast state reads out of the effect’s dependencies with `untrack`.

High — `src/components/invoice/InvoiceView.svelte`: `if (want !== id) return; invoice = inv ?? null;` checks identity but ignores request order. An older fetch for the same invoice can overwrite a newer fetch or a successful `invoice = res.value`, restoring stale amounts, status and revision. Guard reads by generation and invalidate outstanding reads when a mutation commits.

High — `src/components/invoice/InvoiceView.svelte`: `patch({ charges: [...chargeInputs(), ...] })` and `patch({ charges: chargeInputs().filter(...) })` build whole-list replacements before the write queue runs. Remove two charges quickly and the second replacement can restore the first. Adding another charge while a save is pending can also lose the new input when `chargeText = ''; chargeAmount = '';` runs. Build replacements inside the queue from its current invoice, capture submitted input, and clear only that submission after success.

High — `src/components/invoice/InvoiceBuilder.svelte`: `if (!id || r === null) ... return;` precedes `const token = ++seq`, and `disabled={saving || !selected.length}` permits submission during a valid filter change. Switch clients or periods while a read is pending. Old rows remain selectable during the next read, or reappear after clearing a custom date because the early return leaves the old token valid. The user can submit the wrong period’s time or get an avoidable client mismatch. Invalidate on every change, reset the active count, and require a loaded result matching the current client and range before enabling save.

High — `src/components/invoice/InvoiceBuilder.svelte`: `await repo().setDraftEntries(...)` precedes `await repo().updateDraft(..., { grouping })`, and the grouping control stays editable. Change membership and grouping, then encounter a conflict on the second write. The screen reports failure after membership has already changed. Changing grouping during the first write can also change what gets saved. Capture the submitted values, lock the controls, and save both changes atomically against one revision.

High — `src/components/invoice/InvoiceBuilder.svelte`: `buildTimeLines(rated.ready, grouping, ...)` regenerates the preview from entries. Open the time picker for a draft with edited billed hours or wording. Even before changing the selection, the preview can show a different amount or description from the saved draft. Use the same line reconciliation as the save operation, retaining existing overrides wherever the save retains them.

High — `src/components/StartField.svelte` and `src/components/TimerRow.svelte`: `onstart(s); query = '';` and `editing = false; ... onnote(text);` discard the editable input before either callback can report success. A rejected start or note write leaves the user without their submitted text in the editor. Return an explicit save result and retain the input through failure. Clear only the successfully saved input, preserving anything typed while waiting.

High — `src/lib/ui/datetime.ts`: `new Date(y, mo - 1, d, h, mi, 0, 0)` resolves an ambiguous fall-back time to the earlier occurrence. A timestamp from the second 01:30 formats identically and parses an hour earlier. Preserve the original instant for untouched values and ask which occurrence to use when an edited wall time is ambiguous.

High — `src/routes/Invoices.svelte` and `src/components/invoice/InvoiceBuilder.svelte`: the list’s `Promise.all(...).then(...)` and the builder’s `uninvoiced = map` accept every response. Two refreshes can complete out of order, restoring old invoice statuses or balances. An old list response can even remove `draftOf` and unmount an open editor. Version every read and invalidate it on teardown. For these reads and those in History and InvoiceView, surface failures with a retryable error state. The shown chains only handle fulfillment.

Medium — `src/routes/History.svelte`: `if (mine !== seq) return` protects response ordering, but `disabled={!rows.length}` leaves Export CSV enabled for the previous result. Change a filter and export before the new query finishes. The file contains the old selection under the new filters. Associate rows and invoice metadata with their completed query and disable export until it matches.

Medium — `src/components/invoice/InvoiceBuilder.svelte`: `if (key !== seededFor) ... checked = next; includeOlder = false;` remembers only the last filter combination. Untick entries, visit another period, then return. Previously excluded entries are checked again and can be billed. Preserve explicit choices per client and range. Also distinguish an incomplete custom range from the empty result that currently says every finished billable entry is already invoiced.

Medium — `src/components/Shell.svelte`: `href="#main"` and `src/lib/ui/router.svelte.ts`: `const path = raw.startsWith('/') ? raw : \`/${raw}\`;`. Activate Skip to content from an invoice. The hash router switches to Timers and can destroy the open form. Intercept activation, focus and scroll `main`, and preserve the route hash.

Medium — `src/routes/History.svelte` and `src/components/Dur.svelte`: `aria-label="Edit ... {hm(...)}"` overrides the row’s content as its accessible name, and `{spoken(seconds * 1000)}` omits seconds. A 45-second row is announced as `0:00`, with its visible status and note missing from the button name. Provide complete spoken durations and expose meaningful row details through the button’s name or description.

Medium — `src/components/invoice/InvoiceView.svelte`: `return client ? toInvoiceDocument(...) : null` and `{:else if invoice && doc}` leave the entire page blank if an open draft loses its client. Keep the invoice visible with an explicit missing-client state and offer whatever recovery actions the repository permits.

Medium — `src/routes/Invoices.svelte`, `src/components/invoice/InvoiceBuilder.svelte`, and `src/components/invoice/InvoiceView.svelte` use `$derived(toLocalDate(Date.now()))` without a reactive dependency. Leave a screen open across midnight and overdue status, period presets or “Date it today” can use yesterday. Use a reactive local date that updates at midnight and on foreground return.

Medium — `src/routes/History.svelte`: the totals and group sums each run `for (const e of rows)` with `clock.now`. With 10,000 entries and a timer running, the row limit still leaves two full scans and repeated date grouping per tick. Cache fixed durations and group membership, then update open segments on clock ticks.

Low — `src/routes/History.svelte`: `? ' (next day)' : ''` labels any different end date as the following day. A Friday timer stopped Monday gets the wrong label. Show the actual end date or the calendar-day difference.

Low — `src/App.svelte`: `Number(localStorage.getItem(SNOOZE) ?? 0)` can throw during initialization when storage access is denied. Guard the read and fall back to zero.

Sound — Timer rows and the tab title derive elapsed time from segments and sampled time. The clock does not accumulate elapsed seconds.

Sound — The invoice paper uses the document’s Hours, Hourly Rate and Amount headers. The issued view uses the frozen document context and hides draft editing controls.

Sound — Shown invoice membership writes go through repository operations. The repository’s exclusivity enforcement is outside the supplied code.

Sound — The shown `$state.raw` collections are replaced on update. Keying invoice views by ID isolates their local state when navigating between invoices.
---

## Lead's response

| Finding | Ruling | What changed |
|---|---|---|
| Issue dialog can show a total that a pending edit then changes | Accepted | The dialog opens only after the save queue has drained and no pending edit failed; issuing is tied to the revision the dialog showed (`openIssue`, `confirmRev`). Invalid hours put the saved figure back in the field. |
| Offline-ready effect subscribes to the toast list and can loop | Accepted | The toast is now sent from the registration callback; no effect. |
| Older read of the same invoice can overwrite a newer one | Accepted | Reads carry a sequence number; a committed write outdates reads in flight. Same guard on the invoice list, the builder's two reads, and History. Rejected reads show a banner with Reload. |
| Charge add/remove built whole lists before their turn in the queue | Accepted | Patches are built inside the queue from the invoice as it then stands; the add form clears only the text that was submitted. |
| Builder: old rows selectable while a new client or period loads | Accepted | Every change outdates reads in flight; the list and the button wait for a result that matches the menus. |
| Builder: membership and grouping are two writes | Partly accepted | The form is inert while saving and saves the values captured at the press. The two writes stay separate (the repository has no combined operation and both are individually safe); a failure of the second says exactly what was and was not saved. |
| Builder preview dropped edited wording and hours of an existing draft | Accepted | The preview runs the same `carryEdits` as saving. |
| Start field and note field clear before the write is confirmed | Rejected with reason | A failed start or note shows a banner with "Try again" that replays the same text (`failed(..., retry)`), so the input is not lost. Keeping the field populated would leave a second, competing copy. |
| Ambiguous wall time on a clock-change day takes the first occurrence | Rejected: decided | Decision D11. Untouched values keep their stored instant; only a value the person retypes is resolved, and to the first occurrence. |
| Export CSV enabled for the previous result while a query runs | Accepted | Disabled until the list matches the filters. |
| Ticks forgotten when leaving and returning to a period | Accepted | A tick set or cleared by hand is kept for the client; only entries not seen before take the default. An incomplete custom range says "Choose both dates". |
| Skip link navigates the hash router to Timers | Accepted | It focuses the main region itself. |
| History row name hid the note and status; durations spoken without seconds | Accepted | The row's own text is its name; finished durations are spoken in full ("34 minutes 42 seconds"). |
| Draft with a missing client renders blank | Rejected with reason | The repository refuses to delete a client that any invoice or entry refers to (D17), so a draft cannot lose its client. |
| "Today" not reactive across midnight | Accepted | Derived from the shared clock, which resamples on focus and visibility. |
| History rescans every row each second | Accepted | Sums of finished entries are computed once per query; a tick adds only entries still running. |
| "(next day)" for any later day | Accepted | Shows the end date when it is more than one day later. |
| `localStorage` read can throw at start-up | Accepted | Guarded. |
