# Tocktivity — Product Requirements

Condensed from the owner's project handoff. This is the acceptance contract every agent works from.
Where this document and a later decision in `docs/decisions.md` disagree, the decision log wins (it records why).

## Mission

A professional, lightweight, web-based time tracker for freelancers who work for several
companies (clients) and projects at the same time. It combines:

- The visual simplicity and timer focus of Klocked and Pomofocus.
- Independent, **simultaneous** timers across clients and projects.
- A reliable, searchable history of tracked work.
- Professional invoices generated directly from tracked hours.
- A polished, calm interface that needs almost no learning.

**Simplicity is the primary product philosophy.** The app is a focused timer first; history,
clients/projects and invoicing are reached through progressive discovery. Do not drop important
functionality to look simple — organise it so people meet only what they need, when they need it.

Guiding sentence: *Make time tracking feel effortless, while making the records and invoices behind it dependable.*

## R1. Multiple simultaneous independent timers (critical)

- Any number of timers run at once (e.g. Company A/Website, Company B/Maintenance, Company A/Backend). No limit per client or project.
- Each timer has its own start, pause, resume and stop. Starting one never stops another.
- All active timers are visible together on the main screen, regardless of client. No workspaces that hide timers.
- Each timer shows its client, project, optional description, elapsed time, and running/paused state. Elapsed time is visually prominent.
- Timers are unaffected by navigating between pages, stay accurate when the tab is inactive, survive reloads/restarts, and restore correctly after browser or device sleep.
- Timers must not depend on one global ticking counter. A JS interval is never the source of truth: elapsed time is derived from persisted timestamps and pause/resume segments.
- Layout scales gracefully as timers are added; never assume one card is enough.

## R2. Clients (companies)

- Many clients in one app, one interface — no per-client accounts or workspaces.
- Fields: name; optional contact info, billing address, notes, default hourly rate.
- Each client owns projects, time entries and invoices. Easy to create, edit, select.

## R3. Projects

- Many projects per client. Create, edit, archive, organise.
- Optional default hourly rate per project.
- View history per project. Invoice selected projects or all billable work for a client.
- No task hierarchies, dependencies, milestones or boards.

## R4. Starting a timer / daily use

- Flow: open app → start timer → pick client → pick project → optional description → tracking. As few steps as possible.
- Shortcuts for recently used client/project pairs. Consider starting directly from a project.

## R5. Notes

- Optional short description per time entry; quick to enter; never required; editable later; kept in history.

## R6. History (critical)

Each entry keeps: client, project, optional description, start timestamp, end timestamp, actual
elapsed duration, pause segments, billable flag, applicable hourly rate, invoice association.

Users can: browse entries; see daily/weekly/monthly totals; filter by client, project, date range;
search descriptions; open an entry's details; edit entries; add manual entries; tell invoiced from uninvoiced.

A clean timesheet-style view. Not an analytics dashboard.

Accuracy must hold through backgrounding, sleep, tab suspension, reloads and restarts. **Data loss is unacceptable.**

## R7. Rates

- Rate inheritance: project rate → client default rate → explicitly entered rate. Never ask per session.
- Entries preserve the rate that applied, even if defaults change later.

## R8. Invoicing (critical)

Workflow: pick client → pick date range → review eligible uninvoiced entries → select → generate →
review/edit → export a professional PDF.

- Amount = hours × hourly rate, calculated automatically. User-facing labels are **Hours** and **Hourly Rate** (never Quantity / Unit Price). It must not feel like a product-sales tool.
- Invoice content: freelancer/business name, contact, address; client name and billing address; invoice number, invoice date, due date; service descriptions; hours; rate; line totals; subtotal; optional tax; optional discount; grand total; payment instructions.
- Tax stays optional and simple. No accounting or tax-compliance system.
- Invoice history is permanent: view, reopen, re-download; shows client, date, total, status. Statuses: draft, issued/sent, paid, overdue, void (as appropriate).
- **The same time entry can never be billed twice.** Entries link to invoices reliably. Deleting, voiding or correcting an invoice handles its entries safely and never corrupts the work record.
- PDF is mandatory and must look like a real freelancer invoice — attractive, readable, emailable. No payment processor or email integration.
- Separately: simple CSV export of time history, and a backup/restore path.

## R9. Design

- Minimal, clear, intuitive; progressive discovery; low cognitive load; minimal navigation; consistent patterns; clear hierarchy; immediate feedback; few decisions.
- The main screen is almost entirely timers: active timers, large readable elapsed times, an obvious way to start another, restrained navigation. No charts, analytics or business metrics there.
- Not a generic SaaS admin dashboard with a timer in the middle. Calm, focused, professional, enjoyable.
- Avoid excess cards, panels, borders, charts, badges and decoration. Every visible control earns its place.
- Evaluate: compact expandable timer window vs. full app shell vs. floating timer panel + workspace vs. responsive layout. Decide from mockups.
- Care for typography, spacing, alignment, colour, consistency, timer readability, subtle interaction, loading and empty states, dialogs, responsive behaviour; light/dark if justified.
- A small design system: type, spacing, colour, radius, borders, shadows, buttons, inputs, timer cards, navigation, dialogs, tables, invoice presentation.

## R10. Technology

- Svelte 5 with Runes, TypeScript, Vite, modern CSS.
- Investigate: vite-plugin-pwa, IndexedDB, local-first storage, optional sync, PDF libraries.
- KISS and YAGNI. No heavy UI kits, chart libraries or animation frameworks. Every dependency is justified.
- Not everything in localStorage. Weigh the risk of browser data loss; provide reliable backups. No accounts or cloud unless truly needed — the simplest architecture with adequate reliability wins.
- Fast load; responsive with many timers; secondary features lazy-loaded; PDF generation never blocks timers. Measure performance.

## R11. Process

- Research before design; mockups (2–3 genuinely different concepts) before full implementation; team critique; refinement; design system.
- Vertical slices: foundation → clients/projects/timers → history/billing → invoicing → refinement.
- Tests throughout: simultaneous timers, time accuracy (pause/resume, sleep, restart, timezone/DST, rounding), history, invoices, data integrity (reloads, multiple tabs, storage errors).
- Visual testing with real screenshots of every major screen, reviewed by the team.
- Independent review: authors never the only reviewers of their work. Repeat implement → test → review → fix.
- Git with Conventional Commits, small coherent commits, tests before committing.

## Non-goals

Team collaboration, employee monitoring, activity surveillance, scheduling, payroll, attendance,
Kanban, task dependencies, milestones, CRM, customer portals, inventory, product sales, full
accounting, tax filing, payment processing, complex financial reporting, productivity analytics,
gamification, Pomodoro break management. This is a count-up tracker.

## The fifteen questions the team must answer (see `docs/decisions.md`)

1. Implementation model for independent simultaneous timers.
2. Timer behaviour across browser tabs.
3. Persistence through sleep, shutdown, browser restart.
4. Storage architecture (simplicity vs. reliability).
5. Cloud sync in the first release?
6. Offline?
7. PWA?
8. Simplest reliable way to produce professional invoices.
9. Preserving historical hourly rates.
10. Invoice corrections and duplicate-billing prevention.
11. Editing historical entries.
12. Navigation structure.
13. Compact, expandable, or conventional full app?
14. Multiple timers at different screen sizes.
15. PDF generation and printing approach.
