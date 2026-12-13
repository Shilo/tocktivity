# Decision log review (GPT)

> **Provenance.** Written by a GPT agent run through the Codex CLI (`codex exec -m gpt-6.2-sol`, reasoning effort `medium`; the CLI header confirmed both). The agent could not read the workspace on this machine, so the lead supplied every input inline and copied the reply here unedited below this note.

# Tocktivity decision log review

## D1–D14 verdicts

**D1 — Amend.** A user pauses at 10:15, the device clock moves back to 09:55, and they resume. Resume appends an open segment starting before the previous segment closed. Stop clamps that segment’s end against its own start, leaving overlapping intervals and potentially overstated billable time. Clamp resume against the previous end and stop against the last segment boundary, including when stopping a paused timer. Preserve the original click timestamp on retry and reuse a preallocated entry ID for the same Start intent. Separate Start intents may create timers for the same project. Clamping preserves record integrity. Elapsed time across a clock change and restart may still need manual correction.

**D2 — Amend.** Tab A opens entry X at revision 7. Tab B restores a backup containing an older version of X that also has revision 7. A submits before processing the broadcast. The transaction accepts the stale form and overwrites restored data. Add a database generation token to every mutation intent and compare it inside the write transaction. Rotate it atomically on restore. For timer commands, also check the segment or revision the action was based on so a delayed Pause cannot close a newly resumed segment. Keep broadcast and focus refresh. [IndexedDB transaction scopes](https://www.w3.org/TR/IndexedDB/)

**D3 — Amend.** A freelancer accumulates a week of work after persistent storage is denied. Storage pressure evicts the origin before the first backup reminder. The app opens empty and the work is gone. Show the persistence result and offer a backup as soon as there is work worth saving. Preserve failed write inputs and report exactly what is still unsaved. Replace “a few ms” with a measurement requirement. The owner must resolve the gap between an absolute data-loss requirement and browser-only storage with manual backups. [Browser storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

**D4 — Amend.** A user issues invoice 104, sends it, then restores a backup made before issuance. The restore rolls back the invoice, entry locks, and counter. The next issue can bill the same work and reuse 104 while the client still holds it. Block ordinary replacement when it would drop or roll back locally known numbered invoices. In disaster recovery with only an old backup, require reconciliation of later invoices and their entries before enabling issue. A higher counter alone leaves the duplicate-work path open. Make replacement atomic. Tie the safety export and preview to a dataset revision, and abort if intervening writes invalidate them.

**D5 — Accept.**

**D6 — Amend.** A user opens the app online, sees Timers, then disconnects before precaching completes. The first PDF download needs a worker or font that is unavailable. Define offline readiness as a successfully precached build controlling the page. Verify the production manifest includes the worker, fonts and lazy chunks, then test a cold offline launch through PDF download. [Workbox installation and control](https://developer.chrome.com/docs/workbox/modules/workbox-window) · [Workbox precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching)

**D7 — Amend.** Tab A accepts an update while tab B holds an unsaved invoice edit. The new worker takes control and B’s next lazy import can fail if the old assets are gone. A schema upgrade can also force B to close its database connection. Give each tab control over its reload, keep dirty inputs recoverable through the handoff, and test two-tab activation and migration with the chosen registration code. Keep the Safari install warning. Export and import are a transfer between separate stores, and the user needs to know which copy to continue using. [Workbox update behavior](https://developer.chrome.com/docs/workbox/handling-service-worker-updates) · [WebKit storage isolation](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/)

**D8 — Amend.** The user issues a PDF with payment instructions, changes their business profile and locale, then re-downloads after an app update. If the shared projection reads current settings or changes formatting rules, the same number can produce a different document. Freeze every rendered business field, including payment instructions, and store the document locale and projection version or the formatted document itself. Keep the worker spike. Include multi-page pagination, long descriptions and addresses, Unicode glyphs, and timer responsiveness in its pass criteria.

**D9 — Amend.** A user records ten hours at USD 100/hour, then changes the business currency to EUR. The invoice gets EUR from Settings and bills the old numeric rate as EUR 100/hour. Changing to a currency with a different minor-unit scale can also change the magnitude. Set one currency before the first monetary record and lock it once monetary data exists. Remove bulk repricing from the default-rate save. Treat explicit changes to individual unclaimed entries as corrections.

**D10 — Amend.** A freelancer sends an invoice, notices a typo, voids it locally, then issues a corrected draft. The first PDF is still payable from the client’s perspective. Both documents now demand payment for the same work. Gate release on explicit confirmation that the original was never sent or has been withdrawn with the recipient. Preserve original source entry IDs and link the replacement. Recheck eligibility and ownership on every draft membership change and at issue, including stopped status, billable status, client, rate and reservation ownership. Change the arithmetic promise to “Amount is the currency-rounded product of the printed Hours and Hourly Rate.”

**D11 — Amend.** A freelancer enters 01:15–01:45 on the autumn clock-change day, having worked from the first 01:15 to the second 01:45. A parser resolves both to the first occurrence, recording 30 minutes instead of 90. Require disambiguation for repeated times and reject nonexistent wall times with a correction prompt. Preserve the exact instant when an existing timestamp is saved unchanged. Update `startedAt` and segment bounds together.

**D12 — Accept.**

**D13 — Accept.**

**D14 — Amend.** At 320 px, a user with long client and project names starts several timers, one of which passes 100 hours. A rigid shared grid either clips elapsed time or pushes controls off screen. Stack identity and description at narrow widths, allow the elapsed field to grow, and keep each timer’s controls accessible without horizontal scrolling. Verify long names, large text, and many rows in the same component.

## Disputes

1. **Void and release.** The lead is right that a safely withdrawn invoice should release work even if a replacement is created later. Proposal A’s replacement requirement strands that work, while creating a draft does nothing to withdraw the original. Proposal B is right about explicit external handling. Record the user’s acknowledgement and the void timestamp. A required free-text reason adds friction without resolving the external risk. An optional reason is enough. The app can enforce one live invoice claim per entry and retain prior claims in void snapshots. It depends on the freelancer’s acknowledgement for external withdrawal.

2. **Day attribution and invoice ranges.** The lead is right to keep whole entries for the timesheet and for selection. The 30 Nov 23:00–1 Dec 02:00 entry contributes all three hours to 30 Nov and appears only in the November invoice picker, assuming no pause or offset change. Label both views “by start date” and show that the row ends on 1 Dec. Query the interval from the selected first day’s local midnight up to the midnight after the last day. Midnight splitting answers “when was time worked?” and would need split rows or a separate aggregate. Partial billing would also require finer-grained locks, beyond R8.

3. **No per-entry zone or reporting-zone setting.** The lead is half right. UTC timestamps are enough for elapsed time, and a per-entry zone adds complexity to range queries. With the current device zone, travel can move a near-midnight entry across a month boundary between review and billing. Use one persisted business reporting zone, seeded from the device and visible on date filters. A Settings control can wait. Build each query’s bounds and labels in that zone, and freeze issue and due dates as calendar dates.

4. **One currency.** The lead is right. R8 needs several clients, and contains no multi-currency workflow. Lock the business currency as in D9 and use its minor-unit precision throughout. Currency changes would need an explicit policy for historical rates and unbilled work.

5. **PDF regeneration.** The lead is right for R8. Permanent access to invoice content can use a frozen document snapshot with a tested rendering contract. Preview and PDF should share that snapshot. Pagination and file bytes can change across renderer upgrades. Proposal B’s archive is warranted if the owner requires the exact originally distributed artifact.

6. **Away gap and long-run hint.** The lead is right to drop the invoice gate. The gap notice is under-specified and over-built for v1. A shared `lastSeen` can come from a different tab, and tick silence can mean throttling while the freelancer was still working. Ship the long-run hint and a manual segment editor first. If the shortcut stays, preview a specific `[gapStart, gapEnd)` in the entry and require confirmation. In one transaction, verify the generation, revision, unlocked state and that both bounds still lie within the observed open segment. Replace `[start, null]` with `[start, gapStart]` and `[gapEnd, null]`, omitting an empty leading segment, recompute `startedAt` if needed, and increment `rev` and `updatedAt`. Reject stale or overlapping edits. The timer remains running and only the confirmed interval is removed.

7. **Restore fence.** The lead is wrong. Reload messaging runs after commit, and an already-open form or queued write can beat it. Restoring rows restores old revisions too. A fresh token in `meta`, checked inside each write transaction, closes the race without a leader or extra lock. Keep dirty form input available for manual recovery when the token changes.

8. **Default grouping.** The lead is right. The owner’s sample is task-level, and project-only grouping discards task descriptions. Group by project, trimmed description and exact frozen rate within the invoice currency. When users group by project, keep different rates separate. Grouping changes rounding. Two 18-second entries round to 0.01 hours each when separate and 0.01 hours total when grouped. Show the recalculated total before issue and keep one default in the main flow.

9. **Other charges.** YAGNI. R8 specifies invoices generated from tracked hours and explicitly names tax and discount. A fixed fee or expense introduces another line type, blank Hours and Hourly Rate cells, and eligibility questions for invoices with zero entries. Defer it until the owner requests that billing workflow.

10. **Bulk repricing on default changes.** Remove it. R7 protects the applicable rate on the entry, including unbilled work. “Uninvoiced” is a reservation state and says nothing about the rate agreed when the work happened. Opt-in reduces accidental use, but coupling repricing to the default-rate save still invites a retroactive change. Keep direct per-entry rate correction. On project moves, preview any inherited rate change and let the user retain the old rate.

11. **Active-only memory.** The lead is right. Compute totals over the full filtered query before pagination. Include running and paused entries in History totals using one sampled `now` and deduplicate against any live overlay. Search descriptions across the entire selected range, including offscreen results. Index-select candidates for History and the invoice builder, filter in memory for v1, and revalidate the final selection inside the reservation transaction. Measure wide-range search before adding a full-text index.

12. **Commit gating and `strict`.** Keep both for user records. Immediate pending feedback satisfies R9 while commit gating protects R6. The log supplies no measured latency. Flushes and queueing on busy or slow devices make visible tail latency plausible. Compare strict and default with click-to-commit and click-to-painted-state p50/p95/p99 on a low-end phone and desktop, including contention and bulk restore. Use a provisional p95 target of 100 ms for timer commands and show pending state immediately. Strict is a durability hint and earns its use here because primary records are hard to reconstruct and writes are discrete. [IndexedDB durability](https://www.w3.org/TR/IndexedDB/) · [Chromium’s change to relaxed by default](https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed)

## Day-one decisions still missing

1. **Backup recovery policy.** Define restore lineage, stale-backup reconciliation, the safety-file handoff, and the point at which recovered data may issue invoices.
2. **Write intent contract.** Specify generation checks, revision or segment preconditions, stable Start IDs, pending feedback, and how retries preserve the original timestamp and payload.
3. **Invoice ownership rules.** Define draft membership changes, void acknowledgement and provenance, and which operations recheck each entry’s eligibility.
4. **Billing arithmetic.** Specify second quantization, integer rounding and overflow bounds, zero-hour lines, manual-hour precision, discount limits, and the tax rounding point.
5. **Calendar semantics.** Set the reporting zone, week start, date range bounds, DST input rules, and the rule for when a due date becomes overdue.
6. **Actual IndexedDB keys.** `true`, `false`, and `null` are invalid index keys. Use a numeric or string active marker if indexed, and use string `invoiceId` values for owner lookups. Define the query for unclaimed records explicitly. [IndexedDB valid keys](https://www.w3.org/TR/IndexedDB/#key-construct)
7. **Client and project lifecycle.** Define archival visibility, deletion with references, and whether moves across clients are permitted.
8. **Invoice issuance and export sequence.** Decide how drafts are identified, when a number becomes permanent, and how users retry a failed PDF export after issuance without issuing again.
9. **Release checks.** Name the supported browser matrix and set acceptance budgets for offline readiness, many running timers, history search, and PDF generation.

## Five decisions most likely to cause rework

1. **D10 — Invoice lifecycle and entry ownership.** Mistakes reach client-facing documents and every editing path.
2. **D4 — Restore and backup semantics.** A bad restore can erase both the billing ledger and the information needed to reconstruct it.
3. **D9 — Rate, currency and money representation.** Wrong assumptions propagate through entries, drafts, totals and PDFs.
4. **D1 — Timer invariants and command identity.** Every write, elapsed total, export and restore relies on them.
5. **D11 — Reporting zone and date attribution.** Changing the rule shifts historical totals and invoice eligibility after users have learned to rely on them.