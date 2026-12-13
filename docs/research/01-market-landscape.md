Written by Claude Opus 5.5 (model ID `claude-opus-5-5`), Research and UX agent, 2026-12-13.

# 01 — Market landscape: time trackers, multi-timers and time-to-invoice

## 0. Scope, method and limits of the evidence

- **Coverage.** About 55 products in 6 groups. 10 get a deep dive (§3).
- **Sources.**
  - Primary pages: vendor help centres, API docs, forums and changelogs, Apple App Store listings, GitHub (via the GitHub API) and two pages opened in a real browser (klocked.app, pomofocus.io).
  - Part of the web research was done by three helper agents. I re-checked or completed the open-source figures, TimeTagger, Teamwork, Kimai invoicing and the WebKit storage policy myself.
- **What could not be fetched.**
  - G2, Capterra, GetApp, TrustRadius and Reddit refused every automated request. So **no G2/Capterra rating in this document is verified**; any such figure is labelled.
  - Harvest's help centre returned 403. Harvest quotes come from search-engine extracts of the cited help pages.
  - Google Play pages returned empty, and Chrome Web Store pages loaded for some products only.
- **Evidence labels.**
  - **[V]** independently verifiable: a store rating or count I saw, or a GitHub figure.
  - **[C]** vendor claim.
  - **[NV]** not verified.
  - Store figures are from the US App Store unless noted.
- **Volatility.** The market is moving. Toggl relaunched as "Toggl 2.0" in Sep 2026 and shipped a new invoicing feature in Dec 2026, so Toggl details are the most likely to change.

---

## 1. Executive summary

1. **Simultaneous timers are rare, and mainstream trackers refuse them on purpose.**
   - Every big web tracker checked stops the running timer when another starts. Each has a doc or staff statement saying so: Harvest, Toggl Track, Clockify, TMetric, Everhour, My Hours, Hubstaff, TimeCamp, TrackingTime, Teamwork, Super Productivity and TimeTagger.
   - The vendors give their reasons openly:
     - TMetric: you are "working on one task, not two".
     - TimeTagger's maintainer: "people typically do one thing at a time".
     - Clockk: it "felt like it was acting unethically" to bill overlapping time.
2. **Products that do allow parallel timers fall into three kinds:**
   - **Stopwatch toys with no invoicing:** Klocked, MultiTimer, the time-to-decimal multi-stopwatch page, TinyStopwatch.
   - **Personal loggers:** aTimeLogger, Simple Time Tracker.
   - **Billing trackers where it is an opt-in setting:**
     - Tyme (Apple only, invoicing through plugins)
     - OfficeTime (dated desktop app)
     - Kimai (self-hosted, admin setting, default 1)
     - Clockwork for Jira

   **No product I found combines all of these:** parallel timers by default, all visible on one screen, built-in invoicing that locks entries, on the web, with no account.
3. **Demand is real but low-volume.** The evidence is forum threads with replies but almost no votes: Toggl in 2025–26, Clockify in 2020–24, a ClickUp request with 11 votes, and TimeTagger #384. The best evidence that the market exists is that Klocked was built around exactly this pitch: "Parallel stopwatches for consultants who bill by the hour". Klocked is v1.0, Windows-only, has no invoicing and shows no adoption data.
4. **The biggest risk of parallel timers is billing honesty, not engineering.** Running timers in parallel inflates the hours billed. Upwork forum posters call overlapping hourly tracking a terms violation, and an Asana moderator called parallel Everhour timers "double billing". **Tocktivity must show overlaps, not hide them** (§6.2).
5. **Invoice locking has converged on one pattern.** Entries go on an invoice, get flagged as billed or locked, and are released if the invoice is deleted (Harvest, Clockify, FreshBooks, My Hours, Everhour, Invoice Ninja). There are two known weak spots to avoid:
   - **Kimai** does not record which entries are on which invoice, and cancelling an invoice does not release them.
   - **FreshBooks**: restoring a deleted invoice does not re-mark its entries as billed, so the same time can be billed twice.
6. **Local-first, no-account trackers exist and are liked** (Klocked, Simple Time Tracker, Pomofocus without sign-in, Timemator). A web app, however, carries a storage risk that a native app does not. Safari's Intelligent Tracking Prevention (ITP) deletes a site's script-writable storage, IndexedDB included, "after seven days of Safari use without user interaction on the site". Home-screen web apps are exempt.

---

## 2. Market map (wide scan)

"Parallel?" means more than one timer running at once for one user.

| Group | Product | Parallel? | Built-in invoicing from time | Key source |
|---|---|---|---|---|
| Commercial | Harvest | No. Starting one stops the other (same day) | Yes, entries lock | support.getharvest.com/hc/en-us/articles/360048181892 |
| | Toggl Track / Toggl 2.0 | No (staff, Feb 2025) | Yes since Dec 2026, locks on finalize | community.toggl.com/t/parallel-task-or-interrupts/982 |
| | Clockify | No (staff, 4 replies) | Yes on Standard+, "Invoiced" tag | forum.clockify.me/t/simultaneous-task/241 |
| | TMetric | No ("two timers cannot be running") | Yes, mark-invoiced locks | tmetric.com/help/.../can-i-have-two-active-timers-at-the-same-time |
| | Everhour | No (API auto-stops) | Yes, 5-seat minimum | developers.everhour.com/api-reference/timers/start-timer.md |
| | My Hours | No | Yes (Pro), locks at draft | help.myhours.com/en/articles/7959650 |
| | Hubstaff | No (an overlapping manual entry *replaces* the original) | NV | support.hubstaff.com/add-time-for-two-projects-simultaneously/ |
| | TimeCamp | No ("exploring potential solutions") | NV | timecamp.com/faq/.../can-timecamp-track-time-for-multiple-tasks-simultaneously/ |
| | TrackingTime | No ("only track one task at a time") | NV | support.trackingtime.co/faqs/product/can-i-track-multiple-tasks-at-the-same-time |
| | Teamwork | Several timers *exist*, only one *runs*; clicking play on another pauses the running one | n/a (PM suite) | support.teamwork.com/projects/time/multiple-timers |
| | Paymo | NV. "Active Timers" is an admin view of the team; a 2020 review snippet says no | Yes | help.paymoapp.com/en/articles/11584 |
| | actiTIME, Timely/Memory, RescueTime, EARLY (ex-Timeular) | NV / not applicable (RescueTime and Timely track automatically) | EARLY: PDF export only; RescueTime: none | actitime.com/user-guide; help.rescuetime.com/article/387 |
| Freelancer + invoicing | FreshBooks | One docked timer (NV whether more are possible) | Yes, 3 line formats | support.freshbooks.com/hc/en-us/articles/227602308 |
| | Bonsai | One global timer (NV) | Yes, rounding applied at invoice time | intercom.help/bonsai/en/articles/1898575 |
| | Zoho Invoice | One timer at the bottom-left (NV) | Yes, 5 line-composition modes, free | zoho.com/us/invoice/help/timesheet/charge-the-customer.html |
| | Plutio | One global timer | Yes, invoiced entries "can't be selected" | help.plutio.com/help/invoicing-from-time-entries |
| | Moxie, Indy | Indy: pause one session to start another | Yes | vendor pages (NV detail) |
| | Moon Invoice | Timer with pause | "Create an Invoice for Time Log" (steps NV) | help.mooninvoice.com/hc/en-us/sections/18207105126937 |
| | Wave | No native timer | Uses Harvest/Zapier instead | search summary (NV) |
| | Timing (Mac) | Singular "running timer" in docs (NV) | No; billing *status* only, invoices via GrandTotal | timingapp.com/help/grandtotal |
| | **Tyme** (Apple) | **Yes, setting** ("several tasks run in parallel") | No; GrandTotal/Lexware/sevdesk plugins | tyme-app.com/en/faq/ |
| | **OfficeTime** (Mac/Win/iOS) | **Yes, setting** (default stops) | NV | officetime.net/dev/help/using-multiple-timers/ |
| | On The Job (Mac) | NV; v4 in beta, v3 last updated 2012 | Yes, clients contain jobs and invoices | stuntsoftware.com/onthejob/ |
| | Hours (iOS) | NV now; a 2014 review says it "can't run multiple timers at once" | Pro tier | apps.apple.com/us/app/hours/id895933956 |
| | Billings Pro | n/a; Self-Serve edition end-of-life, Cloud edition continues | Yes | marketcircle.com/bpsa-eol-faq/ |
| | HourStack, Tackle, Daily | Calendar- or prompt-based, not timer-based | No | vendor sites |
| | Cushion (cushionapp.com) | Site live; time tracking not mentioned. The 2025 "Cushion shuts down" news is a different company | — | techcrunch.com/2025/01/30/... |
| Multi-timer specialists | **Klocked** (Windows) | **Yes, always**; free tier caps at 3 timers | No; "copy entry" to a PSA | klocked.app (browser) |
| | MultiTimer (iOS) | Yes; tiles on a board, mostly countdowns | No | apps.apple.com/gb/app/id973421278 |
| | Timerow (iOS, new) | Yes, "multiple timers simultaneously… on one screen" | No | apps.apple.com/app/id6757266181 |
| | TinyStopwatch (Mac) | Yes, in the paid Plus tier | No | apps.apple.com/app/tinystopwatch/id1447754003 |
| | time-to-decimal "multiple stopwatches" (web) | Yes, with a **Parallel/Switch mode toggle** | CSV/JSON only | time-to-decimal-org.pages.dev/multiple-stopwatches |
| | aTimeLogger | Yes, "Simultaneous activities (enable them in Settings)" | No | apps.apple.com/app/id576718804 |
| | Simple Time Tracker (Android, open source) | Yes, a "multitasking" setting (default NV) | No | github.com/Razeeman/Android-SimpleTimeTracker/issues/430 |
| | Clockwork for Jira | Yes by default; auto-stop is opt-in (snippet) | n/a | docs.herocoders.com/clockwork/running-timers |
| | Clockk | Tracks automatically; "single attribution" (one client billed at a time) is now the default | — | clockk.com/blog/single-attribution-automated-time-tracking |
| Minimal / focus | Pomofocus, Session, Flow, Be Focused, Tide, Timery, Timemator, Klokki | Single timer (Timery is single because Toggl is) | No | §6.1 |
| Open source | Kimai, solidtime, Super Productivity, ActivityWatch, Traggo, TimeTagger, Titra, Wakapi, Anuko, Invoice Ninja, InvoiceShelf, Crater, Cattr, Watson, Timewarrior, Ever Gauzy | Kimai: setting. TimeTagger and Super Productivity: no. Invoice Ninja: per-task timers (NV whether they run concurrently). Others: see report 02 | Kimai, Invoice Ninja, InvoiceShelf, Crater, Gauzy | §4 |

---

## 3. Deep dives (the 10 most relevant)

### 3.1 Comparison table

| | Klocked | Tyme | Kimai | Harvest | Toggl Track | Clockify | FreshBooks | Bonsai | Invoice Ninja | OfficeTime |
|---|---|---|---|---|---|---|---|---|---|---|
| Platform | Windows desktop; Mac "coming soon" | Mac, iOS, Watch; web beta | Self-hosted web | Web, desktop, mobile | Web, desktop, mobile | Web, desktop, mobile | Web, mobile | Web, mobile | Web, desktop, mobile; self-hostable | Mac, Win, iOS |
| Parallel timers | **Yes, core idea** | **Yes, setting** | **Yes, admin setting (default 1)** | No | No | No | One docked timer | One timer | Per-task timers (concurrency NV) | **Yes, setting** |
| Many running timers shown as | Stacked rows, each with large monospace time, status word and play/pause; share bar; total | Menu bar; Watch pins running timers on top; Live Activity | Header clock becomes a dropdown list | — | — | — | — | — | Kanban cards with play icon | Separate windows |
| Organisation | Client — Task per timer | Category > Project > Task > Subtask; no client entity | Customer > Project > Activity | Client > Project > Task | Workspace > Client > Project > Task + tags | Workspace > Client > Project > Task + tags | Client > Project > Service | Client > Project > Task/Service | Client > Project (optional) > Task > time entries | Projects, categories |
| History | End-of-day list (Pro) | Worksheet; per-entry "slots" or one "cluster" per day | Timesheet list, filters, export | Day, Week grid, Calendar; lock date | Calendar, List, weekly Timesheet | List, weekly grid, Calendar; lock before a date | Day, Week grid, Month, All | Time page + per-project tab | Task table; kanban | Session list |
| Invoice from time | No | Via plugins; billed status locked once GrandTotal marks it | Yes; "export" flag locks entries; **no entry-to-invoice link** | Yes; entries locked, released on delete | Yes (Dec 2026); locks on finalize; changes via correction or write-off | Yes; "Invoiced" tag; released on delete | Yes; marked billed; released on delete | Yes; Billed status; asks what to do with entries on delete | Yes; task → line; released on delete | NV |
| Rate snapshot | n/a | "Completed tasks lock their rate & rounding" | Per record | Per task rate on entry (API) | Rate precedence chain | Rates at several levels | From chosen billing rate | Rate on line | Project → client → company fallback | NV |
| Price (solo) | Free (3 timers) / $12 once | €6.99/mo or €59.99/yr | Free (self-host); cloud NV | Free: 1 seat, 2 projects, incl. invoicing; $11/seat/mo | Free (manual-amount invoice); Starter $9–12 | Free; invoicing from $5.49/mo | from $23/mo | Essentials $19–25/mo | Free; Pro $13.99/mo | NV |
| Adoption evidence | **None found**: unsigned installer, placeholder GitHub link [V] | US iOS 4.5★ / 54 ratings [V]; "50,000+ users" [C] | 5.2k GitHub stars, 88 contributors, release 2.74.0 on 2026-11-28 [V] | iOS 4.5★ / 2.7K [V]; Chrome ≈30K users, 2.8★ [V]; "70K+ businesses" [C] | iOS 4.8★ / 9.6K [V]; Chrome ≈300K users, 3.1★ [V] | iOS 4.6★ / ≈4.7K [V]; Chrome ≈300K users, 2.8★ [V] | iOS 4.7★ / 11K [V] | "10,000+ firms" [C] | 10.7k GitHub stars [V]; iOS 4.6★ / 178 [V] | NV |

### 3.2 Notes per product (what matters for Tocktivity)

**Klocked** (klocked.app; seen in a browser). The nearest competitor in concept and the owner's stated visual reference.
- **Main screen:** one window with one row per timer. Each row has:
  - a coloured dot and "Client — Task"
  - a status word (RUNNING / PAUSED / IDLE)
  - a large monospace time
  - a single play/pause button and a remove ×

  Under the rows sit a bar showing each timer's share of the time and a "TOTAL TRACKED" figure.
- **Keyboard:** keys 1–9 toggle timers; Space pauses everything.
- **End-of-day view (Pro):** hours per client in decimals with a "Copy entry" button for pasting into a professional-services (PSA) tool.
- **Storage:** offline only, no account, no sync.
- **Weaknesses:**
  - no invoicing
  - history is no more than a daily summary
  - Windows only
  - unsigned installer, which triggers a SmartScreen warning
  - no evidence of adoption
- **Lesson:** it proves the *presentation* (a stack of rows, one control per row) but not the *business*. Klocked deliberately stops where Tocktivity's hard parts begin: history, rates and invoices.

**Tyme.** The only polished billing tracker where parallel timers are a first-class setting: Settings > General, choose whether a new timer "stops the others, or whether several tasks run in parallel".
- **Records:** it stores per-entry "slots" or one "cluster" per task per day. Rounding is per task and applied to totals while the raw times stay untouched. "Completed tasks lock their rate & rounding, so past totals never change."
- **Billing lock:** once GrandTotal marks a record as billed, Tyme labels it "Managed by GrandTotal" and the status can no longer be changed. That is a genuine lock against double billing.
- **Weaknesses:**
  - Apple only
  - no invoices of its own
  - categories stand in for clients
  - no documented main-window layout for several running timers
  - App Store complaints about repeated rating prompts

**Kimai** (open source). Parallel timers are a system setting: "Permitted number of simultaneously running time entries", default 1, with hard and soft limits.
- **Display:** running entries sit in a dropdown under the header clock, which hides them. That is the opposite of R1.
- **Maintainer's reasoning:** a default of 1 is "probably what most people expect" (PR #386).
- **Invoicing** (kimai.org/documentation/invoices.html):
  - Invoicing sets a shared *export* flag. Ordinary users can then no longer edit those records, and later invoices exclude them.
  - But Kimai "doesn't track which items went into a specific invoice", and **cancelling an invoice does not reset the flag**.
  - Deleting invoices is discouraged, because numbers are derived from the invoice count and a deletion can lead to a number being reused.
  - **This is an anti-pattern to avoid.**

**Harvest.** The reference for honest time-to-invoice.
- **Workflow:** New invoice > client > "tracked time" > projects and date range > grouping (the Detailed option gives one line per entry).
- **Shortcut:** the Uninvoiced report has an *Invoice* button that pre-fills one client's unbilled time. It is the best shortcut in the category.
- **Entry fields:** each entry carries `is_billed`, `is_locked`, `locked_reason` and an `invoice` id (API v2).
- **Delete:** deleting an invoice unlocks its hours and marks them uninvoiced.
- **Manual marks:** entries can be marked invoiced, uninvoiced or written off by hand.
- **Weaknesses:** no parallel timers. A timer started on an earlier day can keep running unnoticed (Harvest has a "stuck or runaway timer" help article). The Chrome extension is rated 2.8★.
- **Free plan:** 1 seat and 2 projects, *including* invoicing. That is the price anchor for a solo freelancer.

**Toggl Track / Toggl 2.0.** The best-known one-click timer.
- **Timer page:** three views — Calendar, List grouped by day, and weekly Timesheet.
- **New invoicing (Dec 2026):** Bills > Invoices > New > client, which pulls in uninvoiced hours.
  - "Finalizing gives the invoice its number and locks the time on it, so the same hours can't be billed twice."
  - Corrections and write-offs replace deletion.
  - A "First day to invoice" cut-off keeps old time from being pulled in.
- **Rate precedence, first match wins:** project member → project → member → role → workspace.
- **Praise and complaints (App Store):** praised as "simplistic straight to the point" and for cross-device sync. Criticised for crashes and duplicate entries, rushed redesigns and fear of paywalls.
- **Parallel timers:** staff, Feb 2025: Toggl "doesn't currently support … parallel timers". Users on that thread later asked to "run multiple timers at the same time" (Nov 2025) and wrote "Please add parallel independent timers" (Jun 2026).

**Clockify.**
- **Invoice workflow:** Create invoice > client, number and dates > "Import time and expenses" (projects, date range, display format).
- **Marking:** imported entries get a green "Invoiced" tag. Deleting the invoice reverts them to Uninvoiced. The effect of Void on entries is **not documented**.
- **Statuses:** Unsent, Sent, Partially paid, Paid, Void, Overdue. This list is nearly identical to R8's.
- **Weaknesses:** invoicing needs a paid tier. App Store complaints say the redesign removed autofill and that offline use is weak.
- **Parallel timers:** staff answered "not possible" four times between 2020 and 2024. Overlapping manual entries are allowed.

**FreshBooks.**
- **Three entry points:**
  - the Time Tracking page > Generate Invoice (unbilled hours shown next to each client)
  - a project
  - Invoices > New > "Import Unbilled Time"
- **Review Unbilled Time dialog:** date range, projects, expenses, then a line format:
  - *Detailed*: one line per entry
  - *Grouped*: by service, team member or day
  - *Simple*: one line per project
- **Limit:** 400 time-entry lines per invoice. Above that, attach a "Time Entry Details" PDF.
- **Delete:** the entries revert to unbilled. But "Undeleting the invoice will not change the status of the time entries", which is a documented route to billing the same time twice.
- **Pricing:** expensive for this audience; Lite is $23/month for 5 billable clients.

**Bonsai.**
- **Quickest route:** Project > Time tab > **Invoice Unbilled Hours**. It produces an invoice with a timesheet attached.
- **Grouping:** lines are grouped by rate by default and can be regrouped by task, service or date ("Invoice totals remain the same").
- **Rounding:** 15 min, 30 min or 1 hour, applied *only on the invoice*, leaving the entries unchanged.
- **Timesheet appendix:** can appear in full, as a link, or not at all.
- **Delete:** asks what to do with the linked hours.
- **Weaknesses:** a broad suite (proposals, contracts, CRM) that is heavy for timer-first users. Basic, the cheapest tier, has no invoicing.

**Invoice Ninja.**
- **Timers:** every task has its own timer. A task with an open time entry is "Running", and running tasks show live durations on the kanban board. Concurrency is plausible but not verified.
- **Rate fallback:** project → client default task rate → company default, with a per-task override. This matches R7 almost exactly.
- **Invoicing:** "Invoice Task" or "Add to Invoice" turns one task into one line. Optional settings add date and time logs to the line.
- **Delete:** "if the invoice is later deleted, the task is released back to an uninvoiced state."
- **Weaknesses:**
  - Users cannot lock invoiced tasks against editing (forum thread 11846).
  - GitHub issue #1744 (web): the live timer drifts after the machine is suspended. That is exactly R1's failure mode, and the cause is a ticking counter used as the source of truth.

**OfficeTime.**
- "By default OfficeTime stops one timer when you start another." The "When Starting a Timer" preference, or "Multiple Timers" on iOS, changes that.
- A second simultaneous timer may need File > New Window. That is a clumsy way to present parallel work, and a reminder that **parallel timers need a layout designed for them**, not a flag bolted on.

---

## 4. Open-source adoption (verified, GitHub API, 2026-12-13)

| Project | Stars | Contributors* | Created | Latest release | Note |
|---|---|---|---|---|---|
| Super Productivity | 24.6k | 603 | 2017 | v20.3.2, 2026-12-06 | One active task at a time |
| ActivityWatch | 20.1k | 38 | 2016 | v0.14.3, 2026-11-15 | Automatic tracking |
| Invoice Ninja | 10.7k | 131 | 2013 | v5.14.1, 2026-11-27 | Invoicing; task timers |
| solidtime | 9.2k | 15 | 2024 | v0.24.0, 2026-12-10 | Fast-growing; pre-1.0 |
| Ever Gauzy | 8.9k | 123 | 2019 | v111.332.2, 2026-12-10 | Large enterprise platform |
| Crater | 8.4k | — | 2019 | 6.0.6, **2022-03-06** | Last push 2024-08; effectively dormant |
| Kimai | 5.2k | 88 | 2016 | 2.74.0, 2026-11-28 | Most mature tracker with invoicing |
| Wakapi | 4.5k | — | 2019 | 2.19.1, 2026-12-13 | Coding-time tracker |
| Watson (jmaupetit) | 2.6k | 69 | 2015 | v3.0.2, 2026-11-26 | Command line |
| InvoiceShelf | 2.1k | 153 | 2024 | 2.4.9, 2026-12-05 | Active fork of Crater |
| TimeTagger | 1.8k | 28 | 2020 | v26.1.3, 2026-02-02 | Parallel timers refused by design (#384) |
| Timewarrior | 1.7k | 56 | 2018 | v1.10.0, 2026-08-02 | Command line |
| Traggo | 1.6k | 18 | 2018 | v0.8.3, 2026-03-01 | **Repository archived** |
| Simple Time Tracker | 1.3k | — | 2020 | v1.62, 2026-11-29 | Parallel via "multitasking" |
| Titra | 0.5k | 23 | 2016 | v1.2.2, 2026-12-12 | — |
| Anuko Time Tracker | 0.2k | 22 | 2016 | no GitHub releases; last push 2023-12 | Dormant on GitHub |
| Cattr (server) | 0.1k | — | 2023 | v4.4.0, 2026-11-06 | Monitoring-oriented |

\*Contributors include anonymous ones; "—" means not counted.

**Reading.** Stars measure developer interest, not freelancer use. The projects with invoicing that are mature and maintained are Kimai, Invoice Ninja and InvoiceShelf. None of them is timer-first.

---

## 5. Synthesis

### 5.1 Patterns worth learning from: X does Y, which works because Z

1. **Klocked: one row per timer with a single toggle, a monospace number and a status word.** It works because when several timers run, the eye needs a fixed column of digits that do not jiggle, plus a text label for state. A status shown only by colour fails on a crowded screen and for colour-blind users.
2. **Klocked and the time-to-decimal multi-stopwatch: number keys 1–9 toggle timers; Space pauses all.** It works because it turns several timers into something like a mixing desk: switching between them costs one keystroke and no pointing.
3. **Pomofocus: the browser tab title shows the live time, and the background colour encodes the mode.** It works because users leave the tab, and the tab strip is the only place they still see it. For Tocktivity, the title could show the number running plus the most recently started timer, e.g. "2 running · 1:12:40".
4. **Timery (4.8★ / 1.1K ratings [V]): saved timers, "Start your most-used timers with one tap", on widgets and in the menu bar.** It works because most freelancers rotate between 3–8 client/project pairs. A saved pair turns starting a timer into recognition instead of recall.
5. **Teamwork: paused timers stay listed under the running one, ready to resume.** It works because "paused" is a real state of work. Tocktivity should make this the norm, since every timer may be running.
6. **Harvest: an "Invoice" button on the Uninvoiced report pre-fills the client's unbilled time.** It works because the question a freelancer actually asks is "what do I owe myself from whom?". An entry point from that answer removes the separate pick-client and pick-dates steps.
7. **Bonsai and Tyme: rounding happens on the invoice, or on totals, never to the raw entry.** It works because the work record stays honest while billing still follows the freelancer's commercial convention.
8. **Tyme: "Completed tasks lock their rate & rounding."** It works because later changes to default rates cannot rewrite the past. This is R7.
9. **FreshBooks and Zoho Invoice: a choice of line composition.** FreshBooks offers Detailed (per entry), Grouped and Simple (per project); Zoho offers five modes. It works because clients differ: some want every entry, most want one line per project.
10. **Clockk's single attribution and the Raycast Kimai extension's warning that totals "can exceed wall-clock time".** These show that showing the sum of time and the elapsed wall-clock time *separately* is the honest way to present parallel work.

### 5.2 The best solutions for several running timers at once, and their weaknesses

| Solution | What it does well | Weakness |
|---|---|---|
| Klocked | Every timer visible as a row; one control per row; keyboard; local | No history depth, rates or invoices; free tier capped at 3 timers; Windows only |
| Tyme | Parallel mode inside a serious billing tracker; rates and rounding locked | Parallel is a setting not shown on screen; Apple only; invoicing outsourced |
| Kimai | Configurable limit, with a warning ("soft") or a block ("hard") | Running timers hidden in a header dropdown; admin-only setting; default 1 |
| OfficeTime | It works at all | Needs separate windows |
| time-to-decimal page | Parallel/Switch toggle, groups, Start-all / Pause-all, decimal hours | A web toy; ads; no clients or invoices |
| MultiTimer / Timerow | Tile grid scales to many timers | No billing model |

**Takeaway.** Nobody presents parallel timers *and* protects billing at the same time. Tocktivity should:
- make parallel the default (R1 requires it);
- offer an optional "Switch mode" (starting one pauses the others) as a convenience, since some users want auto-switch, as the ClickUp and Clockwork evidence shows;
- show overlaps honestly.

### 5.3 Client/project organisation for a single freelancer

- **Client > Project is the market's settled model** (Harvest, Toggl, Clockify, FreshBooks, Bonsai, Invoice Ninja, My Hours).
- **Extra levels mostly add friction for one person.** Tasks under projects, tags and workspaces exist for teams. Tyme and Timing show what happens without a real client entity: invoicing gets awkward because the client is a category or project.
- **Clockify's client is only a grouping**, cannot be set on an entry, and its labels are renamable. That is a sign the third level is optional.
- **Recommendation:**
  - Two levels (client > project), per R2/R3.
  - Project archiving rather than deleting.
  - A per-client and per-project colour, used as the dot on timer rows (Klocked).
  - Rate inheritance project → client (Invoice Ninja's chain, minus company level unless needed).
  - Allow creating a project *inside the timer picker*: a first-run user should never be sent to a Clients page before they can start a timer.

### 5.4 History and timesheet designs

- **The market offers three views:** List grouped by day (Toggl, Clockify), Week grid (Harvest, Clockify, FreshBooks) and Calendar/timeline (Harvest, Toggl, Timing, Hours).
  - For *verifying and billing*, the **day-grouped list with day, week and month totals** is the most useful. It shows descriptions and invoice status inline.
  - The **week grid** is built for entering time after the fact, mostly in teams.
  - A **calendar** is the best way to see *overlaps*. That matters for Tocktivity because parallel timers create overlaps by design.
- **What to show on each entry:**
  - billed status as a quiet label: Uninvoiced, then Invoiced #0007 linked to the invoice (Bonsai's "Edit Entry" banner links to the invoice)
  - an overlap marker
  - edits in place
- **Lock rules:**
  - Harvest and Clockify lock *periods*; that is a team-approval concept and not needed here.
  - **Lock invoiced entries** (Harvest, TMetric) and explain why when the user tries to edit one.
- **Later, not now:** a calendar-style day view for checking overlaps. Not in v1 unless overlaps prove confusing.

### 5.5 Time-to-invoice workflows, step by step, and where they add friction

**Typical steps (FreshBooks, Harvest, Clockify):**
1. Open Invoices.
2. New.
3. Pick client.
4. Choose source (time).
5. Pick projects.
6. Pick date range.
7. Pick line format.
8. Preview.
9. Edit numbers and dates.
10. Save as draft.
11. Send or download.
12. Later, mark it paid.

**Where the friction is:**
- **Steps 1–6:** the user re-enters context the app already knows (which client has unbilled time). Harvest's Uninvoiced report button and Bonsai's "Invoice Unbilled Hours" skip them.
- **Step 7:** asking for a format every time. Remember it per client.
- **Step 9:** missing business details discovered at the end. Ask for the freelancer's name and address once, the first time an invoice is created, not at onboarding.
- **Lock timing differs:**
  - My Hours locks entries in the period as soon as a draft exists.
  - Toggl locks only when the invoice is finalized.
  - Clockify only tags entries.
  - Locking at draft is safer but surprises users who want to fix an entry. Toggl's lock at finalize, plus *reserving* draft entries so no other invoice can select them (Plutio: invoiced entries "can't be selected"), is the best balance.
- **Correction is the least documented part everywhere.** Clockify does not document what void does to entries; FreshBooks' undelete bug; Kimai's cancel does not release entries. **Recommended model:**
  - Issued invoices are never hard-deleted.
  - *Void* keeps the number and a frozen copy of its lines, and releases the entries back to uninvoiced.
  - Drafts can be deleted, which releases their entries.
  - A paid invoice cannot be voided without an explicit confirmation.
  - Every entry stores a reference to its invoice (avoid Kimai's flag with no reference).
- **The minimum flow that meets R8:** one of two starts, then three steps.
  - Start either from History ("Bill 14.5 uninvoiced hours for Client A") or from Invoices > New > client.
  - A review screen: entries pre-selected by date range, each with a checkbox; rate shown; overlap warnings.
  - The invoice editor with a live PDF preview.
  - Issue and download the PDF.

### 5.6 Features and patterns to deliberately avoid

1. **Hiding running timers in a header widget or dropdown** (Kimai, FreshBooks, Plutio, Zoho). This contradicts R1, and it is how runaway timers happen (Harvest's "stuck or runaway timer" article; a FreshBooks review describes a timer "still tracking time from a job I did quite a while ago").
2. **Using a ticking counter as the source of truth.** Invoice Ninja's timer drifts after suspend (issue #1744).
3. **A billed flag with no link to the invoice** (Kimai), and **manual "Mark as Unbilled" as a casual action** (FreshBooks, Bonsai). Both let the same time be billed twice. If unmarking exists, do it by voiding the invoice.
4. **Automatic or activity tracking** (Timely, RescueTime, Timing, ActivityWatch, Clockk). It is the surveillance category the requirements' non-goals exclude, and it is heavy to build.
5. **Suite creep** (Bonsai, Paymo, Plutio: proposals, contracts, CRM, kanban). It is what makes these products "SaaS admin dashboards with a timer". Users praise Toggl for "straight to the point".
6. **Per-seat minimums and invoicing behind a paywall** (Everhour's 5-seat minimum; Clockify invoicing from Standard). This is irrelevant to v1 pricing, but a reminder that free and complete is a differentiator.
7. **Opening a separate window to run a second timer** (OfficeTime).
8. **A free tier with a timer cap** (Klocked caps at 3). Capping the defining feature contradicts R1.

### 5.7 Where the real gap is, honestly

**The gap is real but narrow.**
- It exists as a *combination*:
  - parallel timers as the default and all visible together;
  - a trustworthy history;
  - built-in invoices that link and lock entries;
  - in a browser;
  - with no account.
- No product I checked has all five.
  - Klocked has the first, plus no account.
  - Tyme has the first (as a setting) and good billing integrity, but is Apple only with no invoices of its own.
  - Harvest has everything except parallel timers and local-first storage.

**But demand is thin and vendors' refusals are principled.**
- Forum threads show a steady trickle and no vote surges.
- Mainstream vendors believe single-timer is what "most people expect".

**What follows:**
- Tocktivity will not win on "multi-timer" alone. It should be positioned as a *calm, honest freelancer tracker in which parallel timers are natural*.
- The overlap question must be part of the core design, not an afterthought, because it is the first objection any experienced freelancer, or their client, will raise.
- Invoicing integrity is the second differentiator. Most competitors have holes in void and undelete handling.
- Klocked is a direct new entrant aimed at the same pitch. Tocktivity's edge over it is history plus invoicing, which is exactly where Klocked stops.

### 5.8 Recommendations, ranked by impact

1. **Show parallel time honestly.**
   - Every timer runs independently (R1).
   - The main screen shows the *wall-clock time covered* next to the *sum of timers* when they differ (the Clockk lesson).
   - History marks overlapping entries.
   - The invoice review step warns ("3 entries overlap other billed work by 1h 20m") without blocking.
   - Optional "Switch mode" in Settings: starting a timer pauses the others. Default off.
2. **Invoice integrity model:**
   - every entry carries an invoice reference;
   - entries on a draft are reserved;
   - entries on an issued invoice are locked;
   - void keeps the number and the frozen lines, and releases the entries;
   - drafts can be deleted, which releases their entries;
   - issued invoices are never hard-deleted;
   - rate (and any rounding) is snapshotted into the line.
3. **One-click restart of recent pairs** (Timery, Klocked): the 3–6 most recent or pinned client/project pairs as start buttons on the timer screen, plus number-key and Space shortcuts.
4. **Rows, not cards, for timers.** A fixed column of large tabular-figure times, a status word, one primary toggle per row, and secondary actions in an overflow. It has to scale to 10+ timers on a laptop and 4–5 on a phone.
5. **Bill from where the unbilled time is.** An "uninvoiced hours" figure per client in History or Clients, with a "Create invoice" button that pre-fills client and range (Harvest, Bonsai). The line format (per entry / per project) is remembered per client.
6. **Storage you can trust in a browser** (see H1):
   - IndexedDB;
   - ask for persistent storage with `navigator.storage.persist()` (granted at the browser's discretion);
   - encourage installing as a PWA, especially on Safari, because of the 7-day rule;
   - visible "last backup" status with gentle reminders;
   - a single-file JSON backup and restore.
7. **Live time in the tab title** (Pomofocus).
8. **Invoice PDF with an optional timesheet appendix** (Bonsai, FreshBooks), because clients of hourly freelancers often ask for the breakdown.
9. **Rounding applied at invoice time only** (Bonsai, Tyme) — as a single invoice option, if it is in scope at all (see H10).

---

## 6. Supporting detail

### 6.1 What makes the minimalist apps feel simple

- **Pomofocus** (seen in a browser):
  - one card with three mode tabs, one huge numeral and **one START button**; tasks sit underneath;
  - Report, Settings and Sign-in in a quiet header; sign-in is optional;
  - Space starts and pauses; 1–3 switch modes;
  - the background colour shows the mode;
  - the tab title counts down.
- **Session** (4.8★ / 368 [V]): "State your focus", then a single start. The review praise is about a sleek UI and a small status-bar display.
- **Flow** (4.8★ / 1.8K Mac [V]) and **Be Focused** ("5M users" [C]): live in the menu bar and start with one right-click. Reviews praise "no bells and whistles".
- **Timery** (4.8★ / 1.1K [V]): saved timers, eight widgets, Siri/Shortcuts, current entry in the menu bar.
- **Hours** (4.5★ / ≈7K [V]): a timeline on top and a list of timers below; tap a timer to start. iMore: it "requires very few steps".
- **Simple Time Tracker** (1.3k GitHub stars [V]): a grid of one-tap activity buttons; no account; offline.
- **Common traits:**
  - one dominant number;
  - one primary control;
  - starting by recognition (saved or recent items), not by filling a form;
  - single-key shortcuts;
  - presence outside the main window (tab title, menu bar, widget);
  - no setup before the first start;
  - customisation limited to themes.

### 6.2 Why vendors refuse parallel timers, and why users want them

- **Refusals:**
  - TMetric's "one task, not two".
  - TimeTagger #384: "a deliberate choice… people typically do one thing at a time". The maintainer proposed, rather than a visible control, a setting that turns off auto-close, because a visible option "will add clutter and confusion" for the majority.
  - Kimai PR #386: a default of 1.
  - Clockk's ethics reversal.
  - A ManageEngine manager whose technician "click[ed] 4 or 5 at once" and inflated reports.
  - An Upwork forum thread on overlapping billing.
- **Wants:**
  - a day-long "clock-in" timer plus per-job timers (Clockify forum);
  - waiting or background work for one client while actively working for another;
  - context switching without losing time (Kimai #386; Klocked);
  - one shared device logging for several people (ClickUp, 11 votes);
  - "Please add parallel independent timers" (Toggl, Jun 2026).
- **What this means:** legitimate freelancer cases exist — background work such as a deploy, render or on-call period, and a meeting for one client while a retainer clock runs for another. **Whether the client agreed to pay for overlapping time is a business question the app should surface, not decide.**

---

## 7. The lead's hypotheses — verdicts

**H1. No accounts and no backend in v1; data lives in the browser with explicit backup and restore. — AGREE, with two amendments.**

Evidence for:
- Klocked, Simple Time Tracker, Timemator and Pomofocus (without sign-in) show that no-account trackers are liked.
- Harvest and Toggl reviews complain about sync bugs, duplicate entries and integrations breaking; a backend brings its own failure modes.
- The requirements' "data loss is unacceptable" is not automatically met by a backend either.

Evidence against:
1. **Browser storage is not durable by default.** WebKit deletes all script-writable storage (IndexedDB included) after 7 days of Safari use without interaction with the site, unless the app is installed to the home screen. Persistent mode via `persist()` is granted heuristically.
2. **The most loved feature of mainstream trackers is being everywhere at once:** Toggl's cross-device sync, Timery's widgets and menu bar. A timer started on the laptop cannot be stopped from the phone in v1.

Amendments:
- (a) Treat backup as a *core feature*, not a setting: last-backup indicator, reminders, one-file export, restore tested in CI. Prompt Safari users to install, and request persistent storage.
- (b) Design the data model to be ready for sync now — UUIDs, timestamped append-style segments, soft deletes — so optional sync later does not mean a migration.

**H6. A full responsive app with the timer screen as home and 4–5 destinations, rather than a tiny floating window. — AMEND.**
- **Agree with a full app.** Every product with invoicing is one, and history plus invoices need room.
- **A floating window is not a reliable web primitive.** The Document Picture-in-Picture API is "not Baseline" (MDN), and OfficeTime's separate windows show the cost.
- **But 4–5 equal destinations is a SaaS shell.** The simple products have one screen plus quiet secondary access: Klocked has one window and an end-of-day view; Pomofocus keeps Report and Settings in a header.
- **Recommendation:**
  - 3 primary destinations: **Timers (home), History, Invoices**.
  - **Clients** reached from the picker, from History filters and from a quieter link.
  - **Settings**, including backup, behind a menu or avatar position.
  - Add tab-title time, so the app stays "present" without a floating window.

**H9. One click for a recent client/project pair; at most click, pick project (client implied), go. — AGREE, and tighten.**
- Timery's one-tap saved timers, Klocked's number keys, Pomofocus templates and Simple Time Tracker's one-tap grid all support it.
- **Amendments:**
  - (a) The picker should be **one type-to-search field over "Client / Project"**, not two dropdowns. That is in effect what R4's "pick client → pick project" collapses to.
  - (b) Allow creating a client or project inline from the picker, so a first-time user is never sent to a Clients page before they can start.
  - (c) The description is editable *while running* and never asked for before start.
  - (d) Number-key toggles and Space for "pause all" on desktop.
  - (e) "Restart" on a recent pair should create a new entry, not resume an old one. Resume is for paused timers only.

**H10. Rounding, tags, estimates/budgets, expenses and reports/charts are left out of v1. — MOSTLY AGREE; amend rounding and expenses.**
- **Agree** on tags (they serve teams, and TimeTagger shows they can replace parallel timers, which is not our model), estimates/budgets, and reports/charts (R6 and R9 forbid analytics; History totals are enough).
- **Rounding:** billing in 6- or 15-minute increments is a widespread freelancer convention. Bonsai, Tyme, Harvest and FreshBooks all offer it.
  - Never round stored entries.
  - Do let the invoice show rounded hours *or* let the user edit hours on an invoice line. One of the two is needed in v1, or users will edit numbers by hand and break the link between invoice and entries.
  - Recommendation: v1 ships **editable line hours, with the original tracked hours shown beside them**. Defer a rounding setting.
- **Expenses:** agree, no expense tracking. But allow **one free-form invoice line**, a description and an amount, because hourly freelancers routinely add a fixed fee or a pass-through cost (Toggl Premium fixed fees; FreshBooks and Bonsai lines).

---

## 8. Not verified / open questions

- **Review sites and Reddit:** all G2 and Capterra ratings and review counts (sites blocked), and Reddit user sentiment (blocked).
- **Parallel timers, unconfirmed:**
  - Paymo, actiTIME, Timely, Timemator, ManicTime, Klokki, Grindstone, Timeneye, the current Hours app, FreshBooks, Bonsai, Zoho Invoice.
  - Invoice Ninja (concurrent task timers are structurally plausible but untested).
  - The default for Simple Time Tracker's multitasking setting.
- **Invoice behaviour, unconfirmed:** what void does to entries in Clockify; what invoice deletion does in Toggl, Paymo and TMetric; rate snapshotting in FreshBooks.
- **Klocked:** any adoption or user data whatsoever, and the Mac release.
- **Years in market:** not checked systematically, except where GitHub creation dates are given.
