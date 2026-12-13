*Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), research agent, 2026-12-13.*

# 02 — How open-source time trackers and invoicing tools actually implement timers, rates and invoice locking

## Method and scope

I read source files directly through the GitHub API (`gh api repos/.../contents/...`, `git/trees`, `gh search code`, `gh issue view`). I made no clones. Every path below was fetched and read on 2026-12-13 at the default branch named in the link. Where I could not confirm something, I say "not verified". Repository statistics come from `gh api repos/...`. "Open" counts are GitHub's `open_issues_count`, which includes open PRs. Contributor counts come from the `contributors?anon=1` pagination header.

| Project | Licence (GitHub) | Stars | Contributors | Recent releases | Open issues+PRs |
|---|---|---|---|---|---|
| kimai/kimai | AGPL-3.0 | 5,214 | 88 | 2.74.0 (2026-11-28), 2.73.0, 2.72.1 — roughly weekly | 112 |
| solidtime-io/solidtime | AGPL-3.0 | 9,177 | 15 | v0.24.0 (2026-12-10), v0.23.0 (11-19) — roughly monthly | 36 |
| super-productivity/super-productivity | MIT | 24,594 | 603 | v20.3.2 (2026-12-06), v20.2.0, v20.1.0 — weekly | 1,326 |
| almarklein/timetagger | GPL-3.0 | 1,823 | 28 | v26.1.3 (2026-02-02) — slow | 109 |
| traggo/server | GPL-3.0 | 1,646 | 18 | v0.8.3 (2026-03-01) — slow | 77 |
| titraio/titra | AGPL-3.0 | 499 | 23 | v1.2.2 (2026-12-12) | 8 |
| anuko/timetracker | NOASSERTION | 208 | 22 | no GitHub releases; last push 2023-12-28 (dormant) | 25 |
| ever-co/gauzy | AGPL-3.0 | 8,949 | 123 | several per day | 59 |
| muety/wakapi | MIT | 4,489 | 88 | 2.19.1 (2026-12-13) | 33 |
| ActivityWatch/activitywatch | MPL-2.0 | 20,063 | 38 | v0.14.3 (2026-11-15) | 144 |
| cattr-app/server-application | NOASSERTION | 103 | 21 | v4.4.0 (2026-11-06) | 22 |
| invoiceninja/invoiceninja | NOASSERTION (source-available; exact terms not verified) | 10,699 | 131 | v5.14.1 (2026-11-27) — several per week | 248 |
| InvoiceShelf/InvoiceShelf | AGPL-3.0 | 2,132 | 153 | 3.0.0-alpha.18 / 2.4.9 (2026-12-05) | 81 |
| midday-ai/midday | AGPL-3.0 | 15,160 | not checked | not checked | not checked |

Main conclusion: **no project I read combines (a) several concurrent timers, (b) pause/resume segments, (c) a rate snapshot per entry, and (d) a hard invoice↔entry lock.** Each property does exist somewhere, though, and so does each failure mode.

---

## 1. Kimai (PHP/Symfony, server-rendered)

**Timer representation.** A running timesheet is a row in `kimai2_timesheet` with `end_time IS NULL` ([src/Entity/Timesheet.php](https://github.com/kimai/kimai/blob/main/src/Entity/Timesheet.php)):

```php
public function isRunning(): bool { return $this->end === null; }
public function setEnd(?DateTime $end): Timesheet {
    $this->end = $end;
    if (null === $end) { $this->duration = 0; $this->rate = 0.00; } ...
```

Duration is persisted only when the entry stops (`DurationCalculator` returns early while `getEnd()` is null and then applies `RoundingService::applyRoundings`). It is `end - begin - break`. `getDuration()` carries the docblock "Do not rely on the results of this method for running records." No ticking value is ever stored. **There is no pause.** You get a `break` integer (seconds, entered manually) and "restart", which `TimesheetService::restartTimesheet()` implements as *a new record copied from the old one*. Recovery after a reload is trivial because state lives on the server.

**Simultaneous timers.** These are configurable. `timesheet.active_entries.hard_limit` defaults to `1` and must be greater than 0 ([src/DependencyInjection/Configuration.php](https://github.com/kimai/kimai/blob/main/src/DependencyInjection/Configuration.php)). The **soft limit no longer exists**: migration [Version20230126002050](https://github.com/kimai/kimai/blob/main/migrations/Version20230126002050.php) ("Cleanup after 2.0") deletes `timesheet.active_entries.soft_limit`. Enforcement is in the service layer, inside the save transaction, and *it stops the oldest*. It does not reject the new one ([src/Timesheet/TimesheetService.php](https://github.com/kimai/kimai/blob/main/src/Timesheet/TimesheetService.php)):

```php
$activeEntries = array_reverse($activeEntries);
$needsStop = \count($activeEntries) - $hardLimit;
foreach ($activeEntries as $activeEntry) {
    if ($timesheet->getId() !== $activeEntry->getId() && $needsStop > 0) { $this->stopTimesheet($activeEntry); ...
```

**Persistence and timezones.** The table has 11 indexes, including `(user,start_time)`, `(end_time,user)` for "find active", and `(date_tz,user)`. `date_tz` is documented as "the date in the user timezone (not in UTC) … ONLY used in statistic queries". It is derived from `begin` when the entry is set. The `timezone` column stores the IANA zone of begin/end. So **Kimai defines "a day" as the local calendar date of the entry's start, in the timezone recorded on the entry.** An entry that crosses midnight counts entirely towards its start day. `fixTimezone()` overwrites the entry's timezone with the user's current timezone on save, and open bugs show the cost when users travel: [#6286](https://github.com/kimai/kimai/issues/6286) "Inconsistent start/end time rendering - timezone issue" (a traveller sees 8:38 PM become 11:38 PM between list and edit form) and [#5617](https://github.com/kimai/kimai/issues/5617) "Timezone Bug". [#2844](https://github.com/kimai/kimai/issues/2844) is instructive because it is *not* a bug: 31 Oct 2021 00:00 → 1 Nov 00:00 really was 25 h in Europe, and the user expected 24 h. That makes it a UX test case for DST.

**Rates.** `RateService::calculate()` ([src/Timesheet/RateService.php](https://github.com/kimai/kimai/blob/main/src/Timesheet/RateService.php)) returns `Rate(0,0)` while the entry is running. The rate is computed on stop or save. The best-fitting rate is chosen by score: customer 1, project 3, activity 5, +1 if user-specific (`getScore()` in `src/Entity/*Rate.php`). The user's preference is the fallback. The entry stores `rate` (the total, float), `hourly_rate`, `fixed_rate` and `internal_rate`. Once `hourlyRate` is set, `??=` keeps it, so **later default changes do not touch existing entries**. `RateResetCalculator` (priority 50, runs first) clears the rates when `project`, `activity` or `user` changes, unless a rate field was edited in the same changeset. Two instructive bugs:
- [#1988](https://github.com/kimai/kimai/issues/1988) "Editing timesheet record with a rate factor applied, keeps applying the factor with each edit". The code comment `// do not apply once a value was calculated - see #1988` is the fix. Re-deriving from an already-derived value compounds.
- [#6239](https://github.com/kimai/kimai/issues/6239) (open): an explicit billable Yes/No sent together with a project change is overwritten by the rate reset.

Money is stored as `FLOAT` columns. Avoid that.

**Invoicing.** There is **no foreign key between timesheets and invoices.** `Invoice` (`src/Entity/Invoice.php`) has statuses `new | pending | paid | canceled`, and `isOverdue()` is computed. `InvoiceService::createInvoice()` checks `hasInvoice($number)` (throws `DuplicateInvoiceNumberException`), renders the file, saves, then calls `markEntriesAsExported()`. That sets a boolean `exported` on each timesheet. `deleteInvoice()` deletes the file and dispatches `InvoiceDeleteEvent`, and code search finds **no subscriber**. So deleting an invoice *does not* un-export its timesheets. Nothing records which invoice billed which entry. The default invoice query uses `'exported' => self::STATE_NOT_EXPORTED` ([src/Repository/Query/InvoiceQuery.php](https://github.com/kimai/kimai/blob/main/src/Repository/Query/InvoiceQuery.php)), which is the only duplicate-billing guard. Editing an exported entry needs the `edit_exported_timesheet` permission ([src/Voter/TimesheetVoter.php](https://github.com/kimai/kimai/blob/main/src/Voter/TimesheetVoter.php)). Open bug [#6384](https://github.com/kimai/kimai/issues/6384) shows a side path where a team lead can *stop* an exported running entry and change its end, duration and rate. A lock enforced by one check in one path leaks. Invoice-number bug: [#5247](https://github.com/kimai/kimai/issues/5247) "Invoice number not iterated". The PDF comes from server-side templates (Twig/HTML → PDF, plus DOCX/XLSX renderers).

**Take / avoid.** Take: "running = no end" with duration only computed on stop, timezone recorded per entry, and rate reset when project changes. Avoid: the boolean `exported` without an invoice id, deletion that does not release, float money, and stopping the oldest timer silently.

---

## 2. solidtime (Laravel + Vue)

**Timer.** `time_entries.end IS NULL` means running. `getDuration()` returns null while running ([app/Models/TimeEntry.php](https://github.com/solidtime-io/solidtime/blob/main/app/Models/TimeEntry.php)). The front end ([resources/js/packages/composables/src/timeEntries/useTimer.ts](https://github.com/solidtime-io/solidtime/blob/main/resources/js/packages/composables/src/timeEntries/useTimer.ts)) sends UTC ISO strings (`dayjs().utc().format()`). Elapsed time is derived from `start`, never stored. Pause is modelled as **break entries**: `startBreak()` stops the work entry and creates a `type: 'break'` entry "using one timestamp, so the entries touch exactly". `resumeWorkAfterBreak()` then creates a *new* work entry. A model `saving` hook forces breaks to be non-billable with no project.

**Single timer**, enforced in the controller with check-then-insert. There is no DB constraint ([app/Http/Controllers/Api/V1/TimeEntryController.php](https://github.com/solidtime-io/solidtime/blob/main/app/Http/Controllers/Api/V1/TimeEntryController.php)):

```php
// A user can only have one running time entry, across all organizations
if ($request->input('end') === null && TimeEntry::query()->where('user_id', $member->user_id)->whereNull('end')->exists()) {
    throw new TimeEntryStillRunningApiException; }
```

The UI also guards against races: "Never start a second work entry next to a running one (double-click race)".

**Rates. The key finding for H11.** `billable_rate` is an int in cents on the entry. Resolution order is project-member → project → member → organization ([app/Service/BillableRateService.php](https://github.com/solidtime-io/solidtime/blob/main/app/Service/BillableRateService.php)). The open-source edition has no client rate in the chain. The value is a "computed attribute": `setComputedAttributeValue('billable_rate')` runs on **every** store *and* update, so editing only the description of an old entry re-resolves its rate. When a project's rate changes, `ProjectController::update` calls `updateTimeEntriesBillableRateForProject()` unconditionally. That function bulk-updates **all billable entries of the project**, with no date or invoiced filter. The UI's "prompt" ([BillableRateModal.vue](https://github.com/solidtime-io/solidtime/blob/main/resources/js/packages/ui/src/BillableRateModal.vue)) offers only **"Yes, update existing time entries"** or Cancel. There is no "only new entries" option. The maintainers say this is deliberate in [#936](https://github.com/solidtime-io/solidtime/issues/936): "Our billable rates are calculated based on … the effective billable rate … so they are reproducable and recomputable. In order to keep this behaviour … we'd have to introduce time ranges for the billable rates." That is the strongest argument *against* a pure snapshot: history can always be recomputed. It is also exactly what R7 forbids ("Entries preserve the rate that applied, even if defaults change later").

**Reporting.** Day grouping is `date(<start converted to the requested timezone>)`, computed at query time with the *viewer's* timezone (`TimeEntryAggregationService::getGroupByQuery` → `TimezoneService::getLocalDateTimeSqlExpression`). This differs from Kimai's stored `date_tz`.

**Invoicing.** There is no invoice code in the open-source tree (`grep -i invoice` over 1,948 paths returns 0). Issues mention invoices in the hosted product, which is not verified.

**Instructive issues.** [#915](https://github.com/solidtime-io/solidtime/issues/915) and [#1225](https://github.com/solidtime-io/solidtime/issues/1225): dashboard totals for *running* entries were wrong or negative because SQL `now()` was timezone-shifted against naive UTC timestamps. [#1189](https://github.com/solidtime-io/solidtime/issues/1189): a partial update with only `end` bypassed `after_or_equal:start`, so negative durations were stored. [#1397](https://github.com/solidtime-io/solidtime/issues/1397) (open): stop sends a PUT without an id because the optimistic running entry was never created server-side, so the timer never stops. [#1040](https://github.com/solidtime-io/solidtime/issues/1040): timer starts at 1:00:00 because of a server/DB timezone mismatch.

**Take / avoid.** Take: integer cents, UTC instants, invariants re-validated on partial updates. Avoid: re-resolving rates on every save and retroactive bulk rewrites. If Tocktivity offers "apply new rate to existing entries", it must be opt-in and limited to **uninvoiced** entries.

---

## 3. Super Productivity (Angular/NgRx, local-first, IndexedDB)

**Time is tick-accumulated, not timestamped.** The task's persisted data is `timeSpentOnDay: { 'YYYY-MM-DD': ms }` ([src/app/features/tasks/task.model.ts](https://github.com/super-productivity/super-productivity/blob/master/src/app/features/tasks/task.model.ts)). A shared 1 s interval ([src/app/core/global-tracking-interval/global-tracking-interval.service.ts](https://github.com/super-productivity/super-productivity/blob/master/src/app/core/global-tracking-interval/global-tracking-interval.service.ts)) emits wall-clock deltas, not fixed increments:

```ts
consumeCurrentTick(): Tick {
  const now = Date.now();
  // A clock stepped back (by hand or by NTP) makes the difference negative;
  // count nothing rather than subtract time already tracked.
  const delta = Math.max(0, now - this._currentTrackingStart);
  this._currentTrackingStart = now;
  return { duration: delta, date: this._dateService.todayStr(), timestamp: now };
}
```

and the reducer adds `duration` to `timeSpentOnDay[date]` ([task.reducer.ts](https://github.com/super-productivity/super-productivity/blob/master/src/app/features/tasks/store/task.reducer.ts) `on(TimeTrackingActions.addTimeSpent, …)`). The weaknesses are visible in the code itself:
1. **The whole gap after throttling or sleep is attributed to `todayStr()` at the moment of the next tick.** A laptop closed at 23:00 and opened at 08:00 books 9 h on the *new* day (or on the task at all, unless the idle dialog intervenes). `triggerWakeUpTick(maxDurationMs)` exists precisely to *clamp* such gaps on mobile resume.
2. Ticks are throttled in hidden tabs, so they re-sample on `focus`/`visibilitychange` (comment cites #5464).
3. A NaN guard exists because "NaN/Infinity → JSON.stringify → null → auto-fix zeroes the day".
4. **Durability lags the UI.** Ticks update NgRx state every second, but the persistent, synced op (`syncTimeSpent`) is batched every `SYNC_INTERVAL_MS = 5 * 60 * 1000` ([src/app/features/tasks/task-time-sync.service.ts](https://github.com/super-productivity/super-productivity/blob/master/src/app/features/tasks/task-time-sync.service.ts)). It is flushed on task change or stop and "when the page is hidden" (`task.service.ts`). A crash before a flush loses up to 5 minutes.

**Single timer.** There is one `currentTaskId` in task state. There is no concept of concurrent timers.

**Persistence.** An event-sourced operation log in IndexedDB database `SUP_OPS`, with a snapshot, tail replay and compaction after 500 appends (`src/app/op-log/persistence/*`, [docs/sync-and-op-log/operation-log-architecture.md](https://github.com/super-productivity/super-productivity/blob/master/docs/sync-and-op-log/operation-log-architecture.md)). The doc admits: "The reducer deliberately runs before the asynchronous append. If persistence fails, live state can therefore be ahead of the durable log; the client surfaces a reload action." Startup calls `_requestPersistence()` and `_initBackups()` ([startup.service.ts](https://github.com/super-productivity/super-productivity/blob/master/src/app/core/startup/startup.service.ts)).

**Multi-tab: they refuse it.** `_checkIsSingleInstance()` posts `newTabOpened` on `BroadcastChannel('superProductivityTab')` and waits 50 ms. If a live tab answers `alreadyOpenElsewhere`, the new tab shows a blocker. Critical sections use Web Locks. The doc says: "The app does **not** broadcast operation payloads between live tabs."

**Sync.** Vector clocks with LWW. Open issue [#10379](https://github.com/super-productivity/super-productivity/issues/10379): a concurrent edit on another device "silently erases … tracked time (whole-entity LWW)". [#10378](https://github.com/super-productivity/super-productivity/issues/10378): tracking the same task on two devices lost one device's time. Additive per-day counters do not merge safely under entity-level LWW. Timezone: [#12035](https://github.com/super-productivity/super-productivity/issues/12035) — week ranges start a week early east of UTC because `getTimezoneOffset()` was applied to local-midnight dates.

**Take / avoid.** Take: `Math.max(0, …)` against clock steps, re-sampling on visibility/focus, `navigator.storage.persist()`, automatic backups. Avoid: ticks as a source of truth, day-attribution at tick time, and a gap between visible state and durable state.

---

## 4. TimeTagger (Python→JS via PScript; local cache + server)

**Record:** `{key, mt, t1, t2, ds, st}` (`RECORD_SPEC` in [timetagger/app/stores.py](https://github.com/almarklein/timetagger/blob/main/timetagger/app/stores.py)). `t1`/`t2` are epoch seconds. **A record is running when `t1 == t2`.** It is not updated while running. Elapsed time is `now - t1` at render time. Deletion is soft: `make_hidden()` prefixes `ds` with `HIDDEN`, so the deletion syncs. Pause works like Kimai's: `resume_record()` creates a *new* record with the same description.

**Single timer, UI-enforced only.** `RecordStore._running_records` has the comment "Should be 0, 1, or occasionally maybe a few". `submit()` calls `_stop_all_running_records()` under the comment "# Prevent multiple timers at once" ([timetagger/app/dialogs.py](https://github.com/almarklein/timetagger/blob/main/timetagger/app/dialogs.py)). The server enforces nothing.

**Store and sync.** The client caches everything in IndexedDB (`AsyncStorage`, db `"timeturtle"`, in `tools.py`). It pushes items with `st == 0` and pulls `updates?since=server_time`. Merge rule (`_filter_outdated`): when both items are server-stamped, higher `st` wins; otherwise `new.mt >= cur.mt` wins. The server ([timetagger/server/_apiserver.py](https://github.com/almarklein/timetagger/blob/main/timetagger/server/_apiserver.py)) re-puts its own item when `cur_item["mt"] > item["mt"]` and assigns a strictly increasing `st = max(server_time, cur.st + 0.0001)`. This is simple per-record LWW with a monotonic server stamp. Day and week bucketing use browser-local `Date(y,m,d)` arithmetic (`dt.py`).

**Issues.** [#623](https://github.com/almarklein/timetagger/issues/623): running timers show 0 in reports because `t1 == t2`. Any "running" sentinel must be special-cased in every aggregate. [#441](https://github.com/almarklein/timetagger/issues/441): DST breaks targets. [#314](https://github.com/almarklein/timetagger/issues/314): a 21:00→02:00 record became negative. [#443](https://github.com/almarklein/timetagger/issues/443): two tabs plus sleep. The reporter's server `.db` file "hasn't been updated since December 15th 2023". The data lived only in the browser cache, sync errors showed in an indicator the user never noticed, and the records were lost. **A durability failure that is not surfaced looks to the user like data loss.**

---

## 5. Traggo (Go + GraphQL + React) — the only multi-timer server I found

**Model** ([model/timespan.go](https://github.com/traggo/server/blob/master/model/timespan.go)): `StartUTC`, `EndUTC *time.Time`, **`StartUserTime`, `EndUserTime`, `OffsetUTC`**, tags and a note. Running means `end_user_time IS NULL`. **There is no limit.** [timespan/timers.go](https://github.com/traggo/server/blob/master/timespan/timers.go) returns *all* running spans for the user, newest first. `StopTimeSpan` rejects "already has an end date". The UI ([ui/src/timespan/ActiveTrackers.tsx](https://github.com/traggo/server/blob/master/ui/src/timespan/ActiveTrackers.tsx)) lists them under "Active Timers". Each card renders `RelativeToNow` ([ui/src/common/RelativeTime.tsx](https://github.com/traggo/server/blob/master/ui/src/common/RelativeTime.tsx)), which runs a **per-card** `useInterval(…, 1000)` that only re-renders `now - from`. Elapsed is derived and the interval only repaints, which matches H2 except that the tick is per card instead of shared. There is no pause.

Storing both the UTC instant and the "user wall time" is the right idea for "which day was this?". The issues show the risk of two representations drifting apart: [#221](https://github.com/traggo/server/issues/221) (open) — `start_user_time` saved with `+00:00` instead of the local offset. [#169](https://github.com/traggo/server/issues/169) — an active timer showed 2 h 20 instead of 4 h 20. [#141](https://github.com/traggo/server/issues/141) — negative per-day sums in charts. [#214](https://github.com/traggo/server/issues/214) — a tab left open for hours silently stops saving (session expiry), which a local-first app avoids.

---

## 6. Secondary projects (one idea each)

- **Titra** ([imports/ui/pages/track/components/timetracker.js](https://github.com/titraio/titra/blob/HEAD/imports/ui/pages/track/components/timetracker.js)): the running timer is *not* a timecard. It is a user-profile setting (`timer`, `timer_project`, `timer_start_time`) with a `Meteor.setInterval` that recomputes `dayjs.preciseDiff(dayjs(), storedTimer)`, and the timecard is written only on stop. So an entry does not exist in history until it stops, and losing that setting loses the time. **Avoid:** a running timer must be a real entry from the first millisecond.
- **Anuko Time Tracker** ([mysql.sql](https://github.com/anuko/timetracker/blob/master/mysql.sql)): `tt_log(date, start TIME, duration TIME, invoice_id, billable, paid, …)` uses local date and time with no timezone. A running record is `start IS NOT NULL AND duration = 0` (`ttTimeHelper::getUncompleted`). **There is no rate on the record.** Cost is computed at report time as `l.billable * coalesce(upb.rate,0) * time_to_sec(l.duration)/3600` ([ttReportHelper.class.php](https://github.com/anuko/timetracker/blob/master/WEB-INF/lib/ttReportHelper.class.php)), so changing a rate rewrites history. Good idea: `ttInvoiceHelper::delete($invoice_id, $delete_invoice_items)` ([ttInvoiceHelper.class.php](https://github.com/anuko/timetracker/blob/master/WEB-INF/lib/ttInvoiceHelper.class.php)) makes deletion an explicit choice: **release the entries** (`invoice_id = null`) or soft-delete them with the invoice.
- **Ever Gauzy** ([packages/core/src/lib/time-tracking/timer/timer.service.ts](https://github.com/ever-co/gauzy/blob/develop/packages/core/src/lib/time-tracking/timer/timer.service.ts)): a running log is `isRunning: true, stoppedAt: startedAt`. Each start calls `stopPreviousRunningTimers()`, where a run "from another client ends at its last heartbeat". Start and stop are serialised per employee (`inEmployeeTurn`), and the create is written "in one transaction with the check that … left no other run going (`isOnlyRun`)". The fix came from [#11826](https://github.com/ever-co/gauzy/issues/11826): "Two starts at the same moment (two devices, a double submit) both create a running log". **Read-check-write must be one atomic unit.**
- **Wakapi** ([services/duration.go](https://github.com/muety/wakapi/blob/master/services/duration.go)) and **ActivityWatch** ([aw-core aw_transform/heartbeats.py](https://github.com/ActivityWatch/aw-core/blob/master/aw_transform/heartbeats.py)) derive durations from heartbeats. Gaps longer than a timeout (`HeartbeatsTimeout`) or `pulsetime` are not counted, and Wakapi also breaks durations at day boundaries (`sameDay`). These are surveillance-style models and the wrong primary model for a manual count-up tracker. The idea worth borrowing is a **"last seen alive" timestamp** on running entries, so that after a long gap (sleep) the app can *offer* to trim the gap without deciding for the user.
- **Cattr** (`app/Models/TimeInterval.php`): only closed `start_at/end_at` intervals uploaded by a desktop agent, plus activity and screenshot fields. Not relevant beyond confirming the non-goal.
- **Midday** (AGPL, 15k stars; freelancer suite): `tracker_entries` has `start`, `stop`, `duration`, **`rate numeric(10,2)` and `currency` per entry, and `billed boolean`** ([packages/db/src/schema.ts](https://github.com/midday-ai/midday/blob/main/packages/db/src/schema.ts)). Its `createFromTracker` mutation ([apps/api/src/trpc/routers/invoice.ts](https://github.com/midday-ai/midday/blob/main/apps/api/src/trpc/routers/invoice.ts)) sums durations for a date range and multiplies by the **project's current** `rate` (`amount = totalHours * Number(projectData.rate)`). It ignores the per-entry snapshot, and the router never mentions `billed` (grep: 0 hits). Nothing stops you from invoicing the same range twice. A snapshot that the invoice path ignores protects nothing.
- **TaskNotes** (Obsidian plugin, MIT, local-first; [src/types.ts](https://github.com/callumalpass/tasknotes/blob/main/src/types.ts)): `TimeEntry { startTime: string; endTime?: string; … duration?: number; // Legacy field; duration should be derived from start/end timestamps }`. The task owns an array of segments, and an open segment is the active one. That comment records a migration *away from* a stored duration towards derivation.
- **Svelte / local-first trackers:** GitHub search found no non-trivial Svelte time tracker (results had 0–1 stars). Nothing is worth learning from there.

---

## 7. Invoice Ninja v5 (Laravel; React/Flutter clients)

**Tasks are segment lists.** This is the closest existing analogue to H2. `tasks.time_log` is a JSON array of `[start, end, description, billable]` in epoch seconds. `end` is `0`/`false` while running. `calcDuration()` sums the segments and uses `time()` for an open one, clamping each with `max(end-start,0)`. `isRunning()` checks the last segment ([app/Models/Task.php](https://github.com/invoiceninja/invoiceninja/blob/v5-stable/app/Models/Task.php)). `TaskRepository::save()` ([app/Repositories/TaskRepository.php](https://github.com/invoiceninja/invoiceninja/blob/v5-stable/app/Repositories/TaskRepository.php)) handles the actions:

```php
if ($data['action'] == 'start') { $task->is_running = true; $time_log[] = [strtotime('now'), false]; }
elseif ($data['action'] == 'resume') { $task->is_running = true; $time_log[] = [strtotime('now'), false]; }
elseif ($data['action'] == 'stop' && $task->is_running) { $time_log[count($time_log) - 1][1] = time(); ...
```

Two lessons follow. (1) `start` and `resume` do **not** check whether a segment is already open, so a double submit appends a second open segment. (2) `is_running` is a **denormalised flag** stored next to the segments, and [#9854](https://github.com/invoiceninja/invoiceninja/issues/9854) "Permanent false is_running" shows it drifting from `time_log`. I found no single-running-task enforcement in `TaskRepository::save` (not verified in the clients).

**Rate is resolved lazily.** `Task::getRate()` returns `task.rate` if > 0, then `project.task_rate`, then the client's `default_task_rate` setting, then the company's. Nothing is frozen on the task. The rate becomes fixed only when it is copied into an invoice line item (cost). `taskValue()` rounds hours to 2 decimals before multiplying (`getQuantity(): round(calcDuration/3600, 2)`).

**Statuses** (`app/Models/Invoice.php`): DRAFT 1, SENT 2, PARTIAL 3, PAID 4, CANCELLED 5, REVERSED 6. **OVERDUE −1 and UNPAID −2 are pseudo-statuses computed from due date and balance**, not stored.

**Linking tasks.** `InvoiceService::linkEntities()` ([app/Services/Invoice/InvoiceService.php](https://github.com/invoiceninja/invoiceninja/blob/v5-stable/app/Services/Invoice/InvoiceService.php)) first nulls `invoice_id` on all tasks of this invoice. It then sets `invoice_id = this invoice` on every task whose id appears in a line item's `task_id`:

```php
Task::query()->withTrashed()->where('company_id', ...)->whereIn('id', $tasks->pluck('task_id'))->update(['invoice_id' => $this->invoice->id]);
```

The lock is **derived from line items, and the last writer wins**. The update does not check whether the task already belongs to another invoice, and I found no validation rule that rejects it (`gh search code` for such a rule returned nothing; not exhaustively verified). A task on invoice A can be silently re-pointed to invoice B while A's line items still bill it.

**Delete / cancel / reverse.** `MarkInvoiceDeleted::cleanup()` renames the number to `"{number}_deleted"` (or `_deleted_N`) and **releases tasks and expenses** (`$this->invoice->tasks()->update(['invoice_id' => null])`). It also adjusts payments, ledger and balance, then soft-deletes the invoice. Renaming frees the original number for reuse. `HandleCancellation` sets balance 0 and status CANCELLED, writes a ledger adjustment and keeps a backup for `reverse()`. It **does not release tasks**, which stay linked to the cancelled invoice. `HandleReversal` (for paid invoices) creates a **credit** for the paid amount, "Credit for reversal of {number}", and sets REVERSED.

**Locking and numbering.** `Invoice::isLocked()` reads the client setting `lock_invoices`: `off | when_sent | when_paid | end_of_month`. `ApplyNumber` assigns the number either `when_saved` or `when_sent` (`counter_number_applied`). Assigning on send avoids burning numbers on abandoned drafts. The PDF comes from server-side headless Chromium (`pdf_generator_real` defaults to `snappdf`; PhantomJS cloud is optional, see `config/ninja.php`). Relevant issues: [#13547](https://github.com/invoiceninja/invoiceninja/issues/13547) — reducing a paid invoice's total below the amount paid leaves a negative balance and flips the status from Paid to Sent. Editable issued invoices corrupt state. [#12158](https://github.com/invoiceninja/invoiceninja/issues/12158) — recurring `next_send_date` was wrong across DST.

## 8. InvoiceShelf (Crater fork; Laravel + Vue)

There is **no time tracking at all** (no task or time-entry models in 2,962 paths). It has two status axes in [app/Domains/Sales/Models/Invoice.php](https://github.com/InvoiceShelf/InvoiceShelf/blob/3.x/app/Domains/Sales/Models/Invoice.php): `status` (DRAFT, SENT, VIEWED, COMPLETED) and `paid_status` (UNPAID, PARTIALLY_PAID, PAID). Editability is `getAllowEditAttribute()`: false if the invoice has credit notes, otherwise governed by the company setting `retrospective_edits` (`disable_on_invoice_sent | disable_on_invoice_partial_paid | disable_on_invoice_paid`). Credit notes are invoices with `isCreditNote()`, and [InvoicePolicy](https://github.com/InvoiceShelf/InvoiceShelf/blob/3.x/app/Domains/Sales/Policies/InvoicePolicy.php) calls them "a reversal, immutable once minted". Deletion is refused when payment allocations exist (`InvoiceService::delete`). **Numbering** ([SerialNumberService.php](https://github.com/InvoiceShelf/InvoiceShelf/blob/3.x/app/Domains/Sales/Application/SerialNumberService.php)) uses `orderByDesc('sequence_number')->first() + 1`, i.e. *max + 1*. Deleting the newest invoice therefore reuses its number, and two concurrent creates can collide. The PDF is server-side **dompdf** (`app/Platform/Pdf/Rendering/DompdfDriver.php`).

## 9. Client-side PDF invoice implementations

| Repo | Stars / licence | Engine | Notes |
|---|---|---|---|
| [VladSez/easy-invoice-pdf](https://github.com/VladSez/easy-invoice-pdf) | 1,139 / AGPL-3.0 | `@react-pdf/renderer` 4.6.1, in browser | Templates in `src/app/(main)/(app)/components/invoice-templates/…`; `Font.register` for custom fonts; `paddingBottom: 50` workaround for fixed-footer overlap (comment links react-pdf #774); multi-page demo. React-only, so not suitable for Svelte without bundling React. |
| [al1abb/invoify](https://github.com/al1abb/invoify) | 6,409 / MIT | `puppeteer-core` + `@sparticuz/chromium` (server) | Not client-side. |
| [tuanpham-dev/react-invoice-generator](https://github.com/tuanpham-dev/react-invoice-generator) | 679 / MIT | `@react-pdf/renderer` ^3.4.2 | React-only. |
| [baptistejamin/node-microinvoice](https://github.com/baptistejamin/node-microinvoice) | 145 / MIT | `pdfkit` 0.12.3 | Imperative layout. |

Library status (GitHub): jsPDF MIT, 31k stars, active. pdfmake 12k stars, licence reported as NOASSERTION (verify the LICENSE file before adopting). pdf-lib MIT, last push **2024-07-17** (stale). pdfkit MIT, active. @react-pdf MIT (React). Typst Apache-2.0 (a WASM build exists, but I did not verify browser bundle size). I found no Svelte-native invoice PDF project of note. The decision is between a declarative engine such as pdfmake (tables paginate automatically and header rows repeat; fonts must be embedded as VFS) and the browser's own print-to-PDF of a print-CSS page. I did not measure bundle sizes, which are **not verified** here.

---

## 10. Synthesis

### 10.1 Recommended time-entry model

```ts
type Ms = number;                       // UTC epoch milliseconds
interface Segment { start: Ms; end: Ms | null }       // at most one null, and only the last
interface TimeEntry {
  id: string;                           // UUID, created client-side before the first paint
  clientId: string; projectId: string | null; description: string;
  segments: Segment[];                  // ordered, non-overlapping, end >= start
  stoppedAt: Ms | null;                 // explicit: distinguishes "paused" from "finished"
  tz: string;                           // IANA zone at creation (e.g. "Europe/Berlin")
  billable: boolean;
  rateCents: number | null; rateSource: 'project' | 'client' | 'manual' | 'none';
  currency: string;
  invoiceId: string | null;             // the lock (see 10.3)
  lastSeenAt: Ms | null;                // optional heartbeat while running (gap detection)
  rev: number; createdAt: Ms; updatedAt: Ms; deletedAt: Ms | null;  // soft delete
}
// derived only — never stored: isRunning, isPaused, elapsedMs(now), day buckets
```

Each part is justified by what the projects above do:
- **Segments on one entry.** Invoice Ninja's `time_log` and TaskNotes' `timeEntries` both do this. Every single-interval tool fakes pause/resume by creating *new* records (Kimai restart, TimeTagger resume, solidtime break entries). R6 requires "pause segments" on the entry and an invoice line per entry, so segments fit R6.
- **No stored `isRunning`/`duration`.** Invoice Ninja #9854 (flag drift) and TaskNotes' "Legacy field; duration should be derived". If a cached total is needed for indexes, recompute it inside the same write transaction.
- **Explicit `stoppedAt`.** "All segments closed" is ambiguous between paused and stopped. Kimai, TimeTagger and solidtime all needed an explicit end marker.
- **Starting or resuming an entry that is already open is a no-op.** This addresses Invoice Ninja's unguarded `start`/`resume` and solidtime's double-click comment.
- **`tz` per entry.** Kimai's `timezone`/`date_tz` and Traggo's `StartUserTime`/`OffsetUTC` exist because "which day" must not change when the user travels (Kimai #6286, Traggo #221). Store the zone name, not an offset, so DST is handled.
- **Day totals split each segment at local midnights in `tz`.** Kimai books the whole entry to its start day, and Super Productivity books the whole sleep gap to the wake-up day. Both are wrong for an overnight entry. Wakapi already splits at day boundaries.
- **Elapsed time is absolute.** 23 h and 25 h days are correct (Kimai #2844).
- **Running entries must be included in every aggregate, using `now`.** TimeTagger #623 and solidtime #915/#1225 show what happens otherwise.
- **`lastSeenAt` (optional) records the time the app was last known to be awake**, as Gauzy's heartbeat and the ActivityWatch pulsetime do. On wake, if `now - lastSeenAt` exceeds a threshold, *offer* to trim the gap. Never trim automatically: R1 says timers keep running through sleep.
- **Indexes:** `byInvoice (invoiceId)`, `byClientStart ([clientId, segments[0].start])`, `open (stoppedAt === null)`. Running entries are few, so they can be scanned without an index.

### 10.2 Rate-snapshot policy

1. Resolve the rate when the entry is **created**, in this order: project rate, then client rate, then null. Store `rateCents` and `rateSource`. Money is always integer cents, never float (contrast Kimai's `FLOAT` columns; solidtime uses int cents).
2. Re-resolve **only** when the user changes the entry's project or client *and* `rateSource !== 'manual'`. This is Kimai's `RateResetCalculator`. Apply it to the rate alone and never overwrite an explicit billable choice made in the same edit (Kimai #6239).
3. **Never** re-resolve on other edits. solidtime's recompute-on-every-update means a description edit silently re-prices old work. Never derive a value from an already-derived value (Kimai #1988).
4. When a project or client default changes, keep existing entries unchanged. Optionally offer "apply to N **uninvoiced** entries", which must be opt-in, preview the count and exclude invoiced entries. This is the inverse of solidtime's forced dialog (#936).
5. An entry with a null rate is allowed and is flagged at invoice time (Midday throws `PROJECT_NO_RATE`; we should let the user enter a rate on the draft).
6. The invoice line **copies** hours and rate. The invoice never reads the live project rate (Midday's flaw).

### 10.3 Invoice ↔ entry locking and void semantics

- **One-to-one lock field `entry.invoiceId`**, written in the **same IndexedDB readwrite transaction** as the invoice record. Inside that transaction, abort if any selected entry has `invoiceId !== null`, is running (`stoppedAt === null`) or is soft-deleted. Invoice Ninja's `linkEntities` overwrites without checking. Kimai has no link at all.
- **Drafts.** A draft holds line items snapshotted from entries plus the locks, so two drafts cannot claim one entry. The draft is editable. Offer "refresh from entries" rather than live-binding. Deleting a draft releases its entries (Invoice Ninja and Anuko both release on delete). Hard-delete is fine because a draft has no number.
- **Numbers.** Assign the number at **issue**, not at draft creation (Invoice Ninja's `when_sent`). Take it from a stored monotonic counter in the same transaction, not max+1 (InvoiceShelf reuses numbers after deleting the newest), and check uniqueness (Kimai's `hasInvoice`). Numbers are never freed: Invoice Ninja's `_deleted` renaming makes a number reusable.
- **Issued invoices are immutable** except for status, payment date and notes. Invoice Ninja #13547 shows what edits after payment do. Entries locked by an issued invoice cannot have their time, rate, billable flag or client changed by **any** code path. Enforce this in the repository layer, not the UI, because Kimai #6384 leaked through a "stop" side path.
- **Void** keeps the record, number, snapshot and PDF, sets `status = void` and **releases the entries** in the same transaction, so they can be re-invoiced. This is the explicit version of Anuko's "release" choice. Invoice Ninja's *cancel* keeps tasks linked to a cancelled invoice, which strands them. Issued invoices are never deleted. A paid invoice must be un-marked as paid before it can be voided. A credit note (InvoiceShelf, Invoice Ninja reversal) is out of scope for v1. Void-and-reissue covers corrections.
- **"Overdue" is computed** (issued, unpaid and due date past), as Invoice Ninja's −1 pseudo-status and Kimai's `isOverdue()` do. Do not store it.
- Status machine: `draft → issued → paid`; `issued → void`; `paid → issued` (undo); `draft → deleted`.

### 10.4 Real-world bugs that need Tocktivity tests

1. Start/resume on an already open entry creates a second open segment (Invoice Ninja `TaskRepository`).
2. A stored running flag drifts from the segments (Invoice Ninja #9854).
3. Double submit or two tabs start the same timer twice, or a stop races a start (Gauzy #11826, solidtime UI comment).
4. A stale tab overwrites newer data (TimeTagger #443). Test with a `rev` check.
5. A partial edit produces end < start (solidtime #1189, TimeTagger #314, Traggo #141).
6. The clock steps backwards and elapsed must never go negative (Super Productivity `consumeCurrentTick`).
7. A running entry counts as 0 in totals or reports (TimeTagger #623, solidtime #915/#1225).
8. DST days of 23 h and 25 h, for both totals and entries (Kimai #2844, TimeTagger #441, Invoice Ninja #12158).
9. A user changes timezone or travels, and display and day attribution stay stable (Kimai #6286/#5617, Traggo #221/#169).
10. Week start for zones east of UTC (Super Productivity #12035).
11. An overnight entry or a sleep gap is attributed to the right days (Super Productivity wake-up tick).
12. A rate edit compounds on re-save (Kimai #1988), or an explicit billable flag is lost on project change (Kimai #6239).
13. A default-rate change alters existing entries (solidtime #936, by design there).
14. An invoiced entry is modified through a side path such as stop, bulk edit or import (Kimai #6384).
15. One entry is linked to two invoices (Invoice Ninja `linkEntities`, Midday `createFromTracker`).
16. Deleting or voiding an invoice leaves entries locked (Kimai) or strands them (Invoice Ninja cancel).
17. An invoice number is not incremented (Kimai #5247), reused after delete (InvoiceShelf max+1, Invoice Ninja rename) or duplicated.
18. A paid or issued invoice's total is edited (Invoice Ninja #13547).
19. A timer "started" in the UI never persisted, so stop fails (solidtime #1397). Persist before showing as running.
20. A write fails silently and the user believes the data is saved (TimeTagger #443, Super Productivity's "live state ahead of durable log").
21. Rounding: the sum of rounded line totals differs from the computed total (Invoice Ninja rounds hours to 0.01 before multiplying).

### 10.5 Code reuse

I agree with the default: **no code reuse, learn from the designs.** The reasons are:
- **Licences.** Kimai, solidtime, InvoiceShelf, Gauzy, Midday and easy-invoice-pdf are AGPL-3.0. TimeTagger and Traggo are GPL-3.0. Invoice Ninja's licence is reported by GitHub as NOASSERTION (source-available; exact terms not verified). Copying from any of these would impose their terms on Tocktivity.
- **Super Productivity** is MIT, but its time model is the one we reject, and it is tied to Angular/NgRx.
- **Wakapi** (MIT) and **ActivityWatch** (MPL-2.0) solve a different problem.

The only "reuse" worth making is *dependencies*, not code: jsPDF (MIT) or pdfmake (confirm licence) for PDF, and possibly `idb` for IndexedDB. A second agent should evaluate those separately with measured bundle sizes.

---

## 11. Verdicts on the lead's hypotheses

**H2 — agree, with four amendments.** Segment lists with derived elapsed time are proven in practice (Invoice Ninja `time_log`, TaskNotes). Every tick-accumulating design shows the failure modes R1 forbids (Super Productivity's day misattribution, 5-minute durability window and NaN guards). A shared render tick that only repaints is what Traggo does per card. The amendments:
1. Add explicit `stoppedAt`, because "paused = all closed and not stopped" needs a stopped marker.
2. Never persist `isRunning` or a running duration.
3. Store the entry's IANA `tz` and split day totals per segment at local midnight.
4. Make start/resume on an open entry an idempotent no-op, and validate `end >= start` on every write path.

**H3 — agree for v1, with amendments.** Super Productivity's choice (block a second tab, plus Web Locks) is evidence that live multi-tab writing is hard. Its difficulty, though, comes from *continuous tick writes and op-log replay*. With derived time there is no periodic writer, so mutations are rare discrete events. IndexedDB readwrite transactions on overlapping stores are serialised, so one read-modify-write transaction per mutation is atomic. That is enough to avoid Gauzy #11826-style double starts, provided nothing awaits non-IDB work inside the transaction. The amendments:
1. Add `rev` to every record and reject writes based on a stale `rev`, so a form opened in tab A cannot clobber a stop made in tab B (TimeTagger #443).
2. Request `navigator.storage.persist()` and surface every failed write loudly (Super Productivity and TimeTagger both show the silent version).
3. BroadcastChannel is a notification only, and every tab must also re-read on `visibilitychange`, because messages to frozen tabs can be missed.

No leader election is needed.

**H4 — agree, with four amendments.**
1. The lock check and the invoice write must be one transaction, and they must *reject* entries already claimed. Invoice Ninja's last-writer-wins `linkEntities` is the anti-pattern.
2. Assign the number at issue from a monotonic counter, and never free or reuse a number (InvoiceShelf max+1, Invoice Ninja `_deleted` rename).
3. Void must keep the number, snapshot and PDF while releasing the entries (Invoice Ninja's cancel strands tasks, and Kimai's delete keeps them exported). Issued invoices can be voided but never deleted, and paid invoices must be un-paid first.
4. Store no "overdue" status; derive it.

**H11 — agree with the snapshot, and amend the trigger.** solidtime deliberately does the opposite: rates are recomputable, project-rate changes rewrite all entries, and the rate is recomputed on every update (#936). That directly violates R7, so their design is rejected *for this product*. Kimai, the most mature reference, freezes the rate when the entry is saved after stopping, not at creation. That makes no practical difference for us, because the rate is known at start and storing it then lets a running card show the amount accruing. The amendments:
1. Re-resolve only when the entry's project or client changes and the rate was not set manually (Kimai `RateResetCalculator`), and never on any other edit (Kimai #1988, solidtime).
2. Store `rateSource`.
3. Use integer cents.
4. Copy the rate onto the invoice line as a second snapshot. The invoice must never consult live defaults (Midday's flaw).
5. Optionally offer an opt-in "apply new default to uninvoiced entries" action.
