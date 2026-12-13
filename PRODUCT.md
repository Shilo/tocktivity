# Product

<!-- impeccable:product-schema 1 -->

> Source: written from the owner's project handoff (condensed in `docs/requirements.md`). The owner
> delegated ordinary product decisions and asked not to be consulted on them, so no interview was
> held. Anything marked *(inferred)* is the lead's reading of the brief, not a confirmed answer.

## Platform

web

## Stack

Svelte 5 with Runes, TypeScript, Vite, modern CSS — specified by the owner. Storage, PWA and PDF
choices are decided by the team; see `docs/decisions.md`.

## Users

Freelancers and independent workers who serve several companies and projects at the same time and
bill by the hour. One person, one device at a time *(inferred)*, working at a desk across a full
day, with the tracker open in a tab or installed window beside their real work. They glance at it
far more often than they operate it.

## Product Purpose

Track time for several clients and projects at once, keep a dependable record of that work, and
turn the record into professional invoices. Success: a freelancer opens it, understands it at once,
starts several timers for different clients, and forgets about it until it is time to review the
work and bill for it.

## Positioning

Timers are genuinely independent and simultaneous — starting one never stops another — and every
running timer is visible together on one screen, across all clients. The same record that the timers
build is what gets invoiced, with no export step between them.

## Operating Context

- A working day with parallel engagements: a build running for one client while answering another, a call overlapping a deploy.
- Long-lived tab or installed window; the machine sleeps, the browser restarts, the tab is backgrounded for hours.
- End of week or month: review the timesheet, correct mistakes, generate invoices, download PDFs, send them by ordinary email.
- Vocabulary: client (company), project, time entry, description, hours, hourly rate, invoice. Never quantity, unit price, item, product, workspace.

## Capabilities and Constraints

- Any number of simultaneous timers, each with start, pause, resume, stop.
- Clients with optional contact, billing address, notes, default rate; projects per client with optional rate, archivable.
- History: browse, daily/weekly/monthly totals, filter by client/project/date, search descriptions, edit, add manual entries, see invoiced vs. uninvoiced.
- Invoices from selected uninvoiced entries: hours × hourly rate, optional tax and discount, numbering, statuses, permanent history, PDF download. An entry can never be billed twice.
- CSV export of time, and backup/restore.
- Elapsed time is always derived from persisted timestamps, never from a ticking counter. Data loss is unacceptable.
- Not a business suite: no teams, monitoring, scheduling, payroll, boards, CRM, accounting, payment processing, analytics, gamification or Pomodoro breaks.

## Brand Commitments

- Name: Tocktivity (working name, from the repository) *(inferred)*.
- The owner's stated references for *feel*, not for copying: Klocked and Pomofocus — simple, timer-first.
- Calm, focused, professional, enjoyable. Explicitly not a generic SaaS admin dashboard.

## Evidence on Hand

No customers, testimonials, pricing or usage data exist. Demonstration data in mockups and
screenshots is synthetic and must stay recognisably so (Company A-style placeholder clients).

## Product Principles

1. Timer first: the first screen is for the work happening now.
2. Effortless in, dependable out: starting is one gesture; the record behind it is exact.
3. Progressive discovery: people meet a capability when they need it, not before.
4. Nothing that is not about time or billing for it.
5. The record is the user's: it stays on their device and can always be taken out.

## Accessibility & Inclusion

WCAG 2.2 AA as the working standard *(inferred)*. Timer-specific needs: ticking digits must not be
announced every second, state must not rely on colour alone, all controls keyboard-operable,
reduced-motion respected.
