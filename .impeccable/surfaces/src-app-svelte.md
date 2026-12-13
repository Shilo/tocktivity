---
version: 1
slug: "src-app-svelte"
primary_target: "src/App.svelte"
related_targets: ["src/routes/Timers.svelte","src/routes/History.svelte","src/routes/Invoices.svelte","src/routes/Clients.svelte","src/routes/Settings.svelte"]
---

# Surface brief: the Tocktivity app

Scope: every screen of the app (Timers, History, Invoices, Clients, Settings). Mode: Operate. Build path: code-led.

Audience and job: one freelancer, at a desk or on a phone between tasks, keeping several client jobs timed at once and billing them later. The task on the main screen is to see what is running, start another job, pause or stop one, and leave. Proof is the numbers themselves: totals that add up and an invoice whose Hours × Hourly Rate equals its Amount.

Constraints: timers are equals (no hero once there are two); no charts, tiles or metrics on Timers; hours shown as h:mm in the app and as decimal hours on invoices; invoices always render light; WCAG 2.2 AA.

Unresolved: none blocking. A pop-out mini window and a running-timers popover on other screens are deferred.

## Direction contract

THESIS: A timing board, not a dashboard. Every running job is an equal lane in one column, and all durations share a single right-hand edge, so one glance down that edge reads the whole day. It refuses the tracker default of a hero timer beside a sidebar, cards and KPI tiles.

OWN-WORLD: Pool-deck timing board. Tile-white ground with a faint aqua cast, deep-water navy ink, hairline lane rules. Hue appears only as small lane-float discs that identify clients, a water-blue focus and selection, and a warm red kept for overdue and errors. Red Hat Text for words; condensed Archivo numerals for durations. Controls are plain outlined shapes, with one ink-filled primary per view.

STORY: The visitor sees what is running, trusts it is being kept, starts another job from one field, and goes back to work. Later the same rows become an invoice.

FIRST VIEWPORT: A slim top bar (wordmark, four destinations, gear). A centred column about 760 px wide: the start field with its Start button, recent pairings beneath it, then the lanes. Each lane reads float, client and project, note, then digits right-aligned (hours and minutes large, seconds small and quiet), then Pause and Stop. One quiet line with today's total closes the list.

FORM: Swim-lane timing board, position 6 on the ordered list; seed:2b465029c9982a19. Signature interaction: quiet seconds, and a new lane opening in place with its note field focused. Motion grammar: 160 to 220 ms ease-out for state changes only; nothing decorative; the colon never blinks.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
