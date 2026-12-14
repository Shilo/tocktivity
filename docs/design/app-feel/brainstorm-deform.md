# Brainstorm: de-forming and de-texting the working screens

Lens: Timers (rows, note, entry editor), History (filters, rows, add and edit time), Clients and projects,
Invoices (list, builder, draft and issued view). "Object-focused" here means you act on the timer row, the entry,
the client or the invoice paper itself, and no form about the thing opens.
Author: interaction design brainstorm (Claude Fable 5.2), 2026-12-14. Nothing in the app was changed for this note.

Read for it: `PRODUCT.md`, `DESIGN.md`, `docs/design/design-decisions.md`, `docs/decisions.md` (D1–D3, D9–D11, D16,
D17), the components and routes named in the brief, `src/lib/db/repo.ts` (`updateEntry`, `saveClient`, `deleteEntry`,
the export list), `src/lib/state/app.svelte.ts` (stop, undo, bulk, `setNote`), `src/styles/ui.css` and `lanes.css`,
and the screenshots in `docs/design/final/shots/` (dark variants, the light ones for Clients and the builder, and
the phone variants). Reconciled with `brainstorm-settings.md`, `brainstorm-shell.md`,
`docs/research/app-feel-survey.md` (sections 6 and 8.4) and `docs/research/app-feel-klocked-pomofocus.md`.
I did no web research of my own; where I name an outside product the claim comes from those two research notes.

**Line numbers refer to commit `b36e2f8`** (checked with `git show HEAD:<file>`). While this note was being written
the working tree gained uncommitted changes from other work: the board-and-desk shell with container queries
(`Shell.svelte`, `TimerBoard.svelte`, `lanes.css`, `ui.css`), the Settings rework, the tax-number footer on the
invoice paper, and a pinned Timers foot. Those shift line numbers in `TimerBoard.svelte`, `lanes.css` and `ui.css`
and by a line or two elsewhere. They also already shorten two items in the text census (#5 and #6); I note that
there. `EntryPanel`, `ClientPanel`, `ProjectPanel`, `Clients` and `TimerRow` were untouched when I checked.

---

## The short version

- **Today the working screens show about 42 labelled inputs and 7 commit buttons** (count in section 1, with a
  four-line draft invoice). The draft invoice alone shows 17 inputs at once. After this proposal **no working screen
  shows a labelled input at rest except the start field.** A field exists only where you clicked, for as long as
  you are typing in it.
- **One grammar for every screen:**
  1. *A row is the object.* Click it and it opens where it stands: its texts become fields in the same positions.
  2. *A figure can be changed directly* (a rate, an hours figure, a note): click it, type, Enter.
  3. *A choice opens a menu at the thing* (period, client, due terms, paid).
  4. *Optional parts are absent until asked for:* "+ Charge", "+ Discount", "+ Tax", "+ Note", "+ Project".
  5. *Enter or clicking away saves. Escape puts it back.* No Save button, no panel title, no visible labels.
  6. *Only commitments get a dialog:* Issue, Void, Restore, and deletes that cannot be undone.
- **The 27rem side panel is retired for objects.** Entries, clients and projects are edited in a "lifted row" (the
  row itself, raised, with fields in place). `ProjectPanel.svelte` is deleted outright. Phones get a bottom sheet
  with the same contents.
- **Progressive disclosure hides defaults, never differences.** A manual rate, a "not billable" flag, a second
  stretch, a tax or an active filter is always visible. Only values that are still the default stay folded.
- **109 pieces of interface text were reviewed and 19 stay as they are.** Of the 47 that are explanatory
  sentences, hints or paragraphs, 6 survive in full. What survives prevents a billing mistake or data loss.
  Several warnings move from "always printed under a field" to "said once, at the moment it applies" (the
  rate-freeze sentence becomes three words in the confirmation toast: "for new time").
- **Three small primitives carry all of it:** `InlineEdit` (text or money in place), `Menu` (an anchored list) and
  the lifted-row card. Section 5 ranks 12 changes; the first four are each under a day and need none of the three.

---

## 0. Ground rules these ideas must not break

Taken from `docs/decisions.md`; every proposal below was checked against them.

| Rule | Where | What it means here |
|---|---|---|
| A rate is frozen on the entry when it is created; changing a default never reprices old time | D9 | Editing a client's rate on its row is safe. The user must still learn that old time keeps its rate, so the confirmation says it. |
| Moving an entry to another client or project re-resolves its rate unless it was set by hand | D9, `repo.ts:541-547` | The pair menu on an entry can change the money. The card shows the new rate immediately after the move. |
| Claimed entries (on a draft or an invoice) are read-only | D10, `repo.ts:525` | A locked row opens to plain text and a link to its invoice. It never shows fields. |
| Creating a draft reserves its entries in one transaction | D10 | "Create draft" stays an explicit button. Nothing creates a draft as a side effect of looking. |
| Issue asks once, naming client, period and total. Void asks what happens to the time | D10 | Both dialogs stay. |
| Every write is one checked transaction with a `rev`; the UI is commit-gated, nothing optimistic | D2, D3 | An in-place edit shows a pending state until the commit and keeps the typed text if the write is refused. |
| Rows never move while running; durations share one right edge | D1, DESIGN.md | An open row on the board overlays its neighbours and never pushes them. A figure edited in place keeps its right edge. |
| Every destructive act can be undone or asks once | design-decisions rule 6 | There is no repository call that restores a deleted entry, timer, client or draft. Those keep a two-step confirm. |
| The invoice on screen and the PDF are the same object printed twice; the paper never takes app tokens | D8, DESIGN.md | The paper never contains inputs. Editable regions on a draft are buttons that open an editor beside them. |

---

## 1. Form census

Every place the working screens show a label with an input, a select, a checkbox or a commit button.
"How often" is my estimate for a person who has finished setting up; it is not measured.
Settings is the other brainstormer's (`brainstorm-settings.md` section 1 counts 10 inputs and two Save buttons there).

### Timers

| Where | Controls | Fields | How often touched | Verdict |
|---|---|---|---|---|
| `StartField.svelte:87-154` | Combobox + Start | 1 | Many times a day | Keep. It is the app. |
| `TimerRow.svelte:94-104` | Note input, in place, no label, no button | 1 | Once per timer | Keep. This is the pattern the rest should copy. |
| `EntryPanel.svelte:254-406` as "Edit timer" | Client select (286), Project select (292), Note (301), stretch start per stretch (332), Hourly rate (353), Billable (370), Stop-at datetime + "Stop then" (373-381); Discard, Cancel, Save (387-404) | 7 + 4 buttons | Project: weekly. Start time: weekly. Stop-at: monthly. Rate, billable: almost never | Replace with the lifted row (3.2) |

### History

| Where | Controls | Fields | How often touched | Verdict |
|---|---|---|---|---|
| `History.svelte:206-264` filter form | Period (208), From and To (218-227, custom only), Client (235), Project (242, after a client), Invoicing (251), Search notes (259) | 4 at rest, up to 7 | Period: every visit. Client: most visits. Search: sometimes. Invoicing: rarely. Custom dates: rarely | One tool row of unlabelled menus (3.4) |
| `History.svelte:229-233` | "More filters" toggle (phones) | 1 button | Every phone visit that filters | Replaced by a filter icon |
| `History.svelte:274-278` | Day / Week / Month | 3 buttons | Rarely | Keep on a wide pane, else in "⋯" |
| `History.svelte:201-202` | Export CSV, Add time | 2 buttons | Export: monthly. Add time: weekly | Add stays; Export moves to "⋯" |
| `EntryPanel.svelte` as "Edit time" | Client, Project, Note, start and end per stretch (332, 337), "Add a stretch" (347), Hourly rate, Billable; Delete, Cancel, Save | 7 + 3 buttons | Note: often. End or start time: weekly. Project: weekly. Stretches, rate, billable: rarely | Lifted row (3.2) |
| `EntryPanel.svelte` as "Add time" | Client, Project, Note, Date (308), Start (312), End (316), Hourly rate, Billable; Cancel, Add time | 8 + 2 buttons | Weekly | Lifted row, four things visible |

### Clients and projects

| Where | Controls | Fields | How often touched | Verdict |
|---|---|---|---|---|
| `ClientPanel.svelte:167-274` | Name (186), Colour ×8 radios (201), Contact name (214), Email (219), Billing address (224), Default hourly rate (230), Notes (247); Delete, Archive, Cancel, Save (256-272) | 7 + 4 buttons | Rate: yearly. Address: once, before the first invoice. Everything else: once or never | Rate and colour on the row; the rest in the opened row (3.5) |
| `ProjectPanel.svelte:139-216` | Name (161), Hourly rate (176); Delete, Archive, Cancel, Save | 2 + 4 buttons | Name: once. Rate: rarely | Delete the component; both edited in place |
| `Clients.svelte:50, 61, 118, 72` | New client, Add project, Show archived | 3 buttons | Rarely (most clients are created from the start field) | Keep as inline affordances |

### Invoices

| Where | Controls | Fields | How often touched | Verdict |
|---|---|---|---|---|
| `Invoices.svelte:131-135` | All / Unpaid / Paid / Void | 4 buttons | Sometimes | Keep |
| `InvoiceBuilder.svelte:276-437` | Client select (286), Time from (295), From and To (305-316, custom), Lines on the invoice (318), one checkbox per project (355) and per entry (371), fallback rate (391, only when needed); Create draft / Save selection (431) | 3 selects + 1 checkbox per entry (14 in the screenshot) | Client: preset from the list. Period: monthly. Grouping: once. Ticks: every invoice, usually untouched | Selects become unlabelled menus; ticks stay, folded by project (3.7) |
| `InvoiceView.svelte:286-449` draft | Invoice date (290), Due date (294); per line a description (312) and hours (321); charge description, amount, Add (358-369); Discount kind (376) and value (393); Tax name (407) and percent (419); Notes (434); Delete draft (441-449) | 17 for a four-line draft | Dates: most invoices. Line wording: sometimes. Hours: rarely. Charges: sometimes. Discount: rarely. Tax: never, or set once. Notes: sometimes | An outline of rows, each edited in place; four "+" chips (3.7) |
| `InvoiceView.svelte:455-464` issued | Paid on date + Mark as paid | 1 + 1 button | Once per invoice | One split button: "Mark paid ▾" |
| `InvoiceView.svelte:489-515` | Issue dialog | 0 + 2 buttons | Once per invoice | Keep (section 6) |
| `InvoiceView.svelte:517-535` | Void dialog: 3 radios | 3 + 2 buttons | Almost never | Keep (section 6) |

**Totals at rest today:** History 4, entry editor 8 (7 when editing), client 7, project 2, builder 3 plus ticks,
draft 17, issued 1: about 42 labelled inputs, and 7 buttons whose job is "commit this form" (Save ×3, Create draft, Add, Mark as paid,
Stop then). **Fields touched at least monthly:** about 10 (note, start and end time, client and project of an entry,
period, client filter, invoice dates, line wording, paid). The other three quarters are paid for on every visit and
used a few times a year.

---

## 2. Text census

Every explanatory sentence, hint, lede, empty-state paragraph and helper line on the working screens.
Verdicts: **cut**, **shorten** (new wording given), **move** (said once, where and when it applies), **keep** (with the reason).
Labels of fields that disappear are grouped, not listed one by one.

### Timers and the entry editor

| # | Text | Where | Verdict |
|---|---|---|---|
| 1 | "Start a timer: client or project" (placeholder) | `StartField.svelte:117` | **shorten** to "Client or project". The play glyph and the Start button already say "start a timer". The full sentence stays as the accessible name (line 112). |
| 2 | "Type a client’s name to start a timer" (first-run placeholder) | `StartField.svelte:117` | **keep**. It is the whole first-run instruction once #5 goes. |
| 3 | "Recent" tag on list options | `StartField.svelte:142` | **cut**. Recents are already listed first. |
| 4 | "New client **X**" / "New project **X** for Client" | `StartField.svelte:145, 148` | **keep**. It stops a typo from silently creating a client. |
| 5 | "Start your first timer" + "Type a client’s name above and press Enter. That is all it takes. You can run as many timers at once as you need, and add projects, rates and invoices when you get to them." | `TimerBoard.svelte:131-135` | **cut**. The placeholder (#2) says the first sentence, and the rest describes features nobody needs yet. Focus the field on first run. (The working tree already shortens the paragraph to "Type a client’s name and press Enter."; the heading and that line still repeat the placeholder.) |
| 6 | "Nothing is running" + "Pick a recent job above, or type a client or project to start a timer. You have tracked 6:20 today; it is in History." | `TimerBoard.svelte:139-143` | **cut**. Show the foot line "Today 6:20" with zero timers too; it already links to History. An empty board under a start field needs no caption. (The working tree already does most of this: the paragraph is now "Nothing running." and the foot shows whenever there is time today.) |
| 7 | "Running for 14 h. Still working?" | `TimerRow.svelte:90-91` | **keep**. It catches a timer left on overnight before it is billed (D1). |
| 8 | "What are you working on?" (note placeholder) | `TimerRow.svelte:100` | **keep**. It lives inside the field and goes when you type. |
| 9 | "Add a note" + pencil on every note-less row | `TimerRow.svelte:111` | **shorten** to the pencil alone at rest on a fine pointer, with the words on hover, focus and in the accessible name. Keep the words on touch. A new timer already opens its note for typing (`noteFor`), so the feature is taught once. |
| 10 | "since 10:12" / "Paused" | `TimerRow.svelte:122` | **keep**. It is the state word the Not-Colour-Alone rule requires. |
| 11 | "Pause", "Resume", "Stop" button labels at one to four timers | `TimerRow.svelte:130, 134, 138` | **cut** visually at every density; keep them as accessible names and tooltips (they already are). The shell note makes the board compact with icon controls at every width anyway. |
| 12 | "Today" | `TimerBoard.svelte:117` | **keep**. |
| 13 | "Pause all" / "Resume 2" | `bulk.ts:13` | **keep**. |
| 14 | Toast "Stopped Halden & Co, Website redesign. 1:42 saved to History." + Undo | `app.svelte.ts:292` | **shorten** to "Stopped Halden & Co · 1:42" + Undo. |
| 15 | Toasts "Paused 3 timers." / "Resumed 3 timers." | `app.svelte.ts:311, 322` | **cut** as visible toasts (the rows show it). Announce the same words through the polite status region for screen readers. |
| 16 | Panel titles "Add time" / "Edit timer" / "Edit time" / "Invoiced time" | `EntryPanel.svelte:263` | **cut**. The opened row is its own title. The accessible name stays on the group. |
| 17 | "This time is on invoice INV-0003, so it cannot be changed. Open the invoice" | `EntryPanel.svelte:271-272` | **shorten** to "On INV-0003, so it can't be changed · Open invoice". It answers "why can't I edit this?" at the moment of asking. |
| 18 | Labels "Client", "Project", "Note", "Date", "Start", "End" | `EntryPanel.svelte:286-316` | **cut** visually. Each field sits where its value was printed; the names remain as `aria-label`. |
| 19 | "What was the work?" (placeholder) | `EntryPanel.svelte:302` | **shorten** to "Note". |
| 20 | "1:00 · ends the next day" | `EntryPanel.svelte:322` | **keep**. It stops an accidental 23-hour entry (D11). |
| 21 | "When" / "Stretches of work" (legend) | `EntryPanel.svelte:329` | **cut** "When". **shorten** the other to "Stretches", inside More. |
| 22 | "Add a stretch" | `EntryPanel.svelte:347` | **shorten** to "+ Stretch", inside More. |
| 23 | "Hourly rate (USD)" | `EntryPanel.svelte:354` | **shorten** to a "$/h" suffix on the field. |
| 24 | "Leave empty to use the project or client rate." | `EntryPanel.svelte:364` | **cut**. The placeholder already shows the inherited rate (line 361). |
| 25 | "Set by hand for this entry." | `EntryPanel.svelte:365` | **cut**. A hand-set rate is shown outside More (hide defaults, never differences), which says the same thing. |
| 26 | "No rate yet. You can set one here or when invoicing." | `EntryPanel.svelte:366` | **shorten** to the placeholder "No rate". |
| 27 | "From the client when this was tracked." | `EntryPanel.svelte:367` | **move**. Print it only when the entry's rate differs from today's default: "Tracked at $85.00, now $95.00". That is the one case where the user is puzzled. |
| 28 | "Billable" | `EntryPanel.svelte:370` | **keep** (a checkbox needs its word). |
| 29 | "Forgot to stop it? Stop at a time" + "Stop then" | `EntryPanel.svelte:375-378` | **shorten** to "Stop at [time] Stop". Inside More, and opened automatically when the long-run hint (#7) brought you here. |
| 30 | "Discard this timer and its time?" / "Delete this entry?" | `EntryPanel.svelte:390` | **keep**. Neither can be undone. |
| 31 | Toast "Added 1:00 to History." | `EntryPanel.svelte:180` | **cut**. The row appears, briefly highlighted. |
| 32 | Toast "Stopped and saved to History." | `EntryPanel.svelte:231` | **shorten** to "Stopped · 1:42". |
| 33 | Toasts "Timer discarded." / "Entry deleted." | `EntryPanel.svelte:243` | **keep**. Short confirmation of something destructive. |

### History

| # | Text | Where | Verdict |
|---|---|---|---|
| 34 | `h1` "History" | `History.svelte:199` | **cut** visually (the shell note, section 4 item 1, hides every title that repeats the navigation; keep it for assistive technology). |
| 35 | Labels "Period", "From", "To", "Client", "Project", "Invoicing", "Search notes" | `History.svelte:208-260` | **cut** visually; they become accessible names. Each menu's value is its own label ("This month", "All clients"). |
| 36 | "More filters" / "Fewer filters" | `History.svelte:231` | **cut**. A filter icon, with a dot when something is set. |
| 37 | "All time entries" (invoicing option) | `History.svelte:254` | **shorten** to "Any status". |
| 38 | "e.g. homepage" (placeholder) | `History.svelte:261` | **shorten** to "Search notes". The label is gone, so the placeholder must name the field, not give an example. |
| 39 | "47:54 tracked in 34 entries, 47:54 not yet invoiced, 3:00 not billable." | `History.svelte:271-272` | **shorten** to "47:54 · 34 entries · 12:10 not invoiced". Print the second and third figure only when they differ from the total. |
| 40 | "Today, Dec 13" / "Week of Dec 7" headings | `History.svelte:163-166` | **keep**. |
| 41 | Row tags "Running", "Paused", "INV-0003", "On a draft", "Not billable" | `History.svelte:301-304` | **keep**. State, and the mark that a row is locked. |
| 42 | "Showing the newest 150 of 400. Show more" | `History.svelte:316-317` | **shorten** to "150 of 400 · Show more". |
| 43 | "No time tracked yet" + "When you stop a timer it lands here, grouped by day, ready to check, correct and invoice. Start a timer" | `History.svelte:323-324` | **shorten** to "No time yet." |
| 44 | "Nothing matches these filters" + "Try a longer period or clear the search." + "Show everything" | `History.svelte:326-328` | **shorten** to "Nothing matches." + [Clear filters]. |
| 45 | "No time tracked yet" + "Stopped timers land here. You can also add time by hand." | `History.svelte:330-331` | **shorten** to "No time yet." The Add button is in the tool row. |

### Clients and projects

| # | Text | Where | Verdict |
|---|---|---|---|
| 46 | "No clients yet" + "A client holds a rate, billing details and projects. The quickest way to add one is to type a new name in the start field on Timers and press Enter. You can also add one here and fill in the details first." | `Clients.svelte:56-60` | **shorten** to "No clients yet." above an open name field. |
| 47 | "Every client is archived. Show them to restore one, or add a new client." | `Clients.svelte:67` | **shorten** to "All clients are archived." |
| 48 | "Show archived (3)" / "Hide archived" | `Clients.svelte:73` | **shorten** to "Archived (3)" as a disclosure. |
| 49 | "Archived clients" + "Archived clients do not appear when you start a timer. Their time and invoices are kept." | `Clients.svelte:80-81` | **cut** the sentence. The Archive toast says what happened, with Undo. Keep the heading as "Archived". |
| 50 | Contact line under each client ("Dr. Ana Sousa · office@brightwater.example") | `Clients.svelte:99-101` | **cut** from the list. It is on the opened row and on the invoice, the only places it matters. |
| 51 | "$85.00 / hour" | `Clients.svelte:37` | **shorten** to "$85.00/h". |
| 52 | "No rate set" | `Clients.svelte:102` | **shorten** to "Set rate". The figure is now a control, so its empty state is a verb. |
| 53 | "Client rate" on every project without its own rate (8 of 8 in the screenshot) | `Clients.svelte:112` | **cut**. Blank at rest. The client's rate shows as the placeholder when the project row is opened. |
| 54 | "Add project" under every client | `Clients.svelte:119` | **shorten** to "+ Project". |
| 55 | Panel titles "New client" / "Edit client" / "Archived client", "New project" / "Edit project" / "Archived project" | `ClientPanel.svelte:177`, `ProjectPanel.svelte:150` | **cut**. |
| 56 | "This client is archived, so it does not appear when you start a timer. Its time and invoices are unchanged." (and the project version) | `ClientPanel.svelte:183`, `ProjectPanel.svelte:158` | **shorten** to the tag "Archived" beside a [Restore] button. |
| 57 | Labels "Name", "Colour", "Contact name", "Email", "Billing address", "Notes" | `ClientPanel.svelte:187-248` | **cut** "Name" and "Colour" (the name is the row's title; swatches explain themselves and keep their group name). Contact, email and address become one block labelled "Bill to" (`brainstorm-settings.md` section 2). "Notes" becomes "Private note". |
| 58 | "Printed under “Bill to” on invoices." | `ClientPanel.svelte:227` | **cut**. The block is now called "Bill to". |
| 59 | "Default hourly rate (USD)" | `ClientPanel.svelte:231` | **cut**. It is the "$85.00/h" on the row. |
| 60 | "Projects without their own rate use this one. Changing a rate never changes time already tracked." | `ClientPanel.svelte:244` | **cut** the first sentence. **move** the second: after a rate change the toast reads "Otter Labs: $120.00/h for new time · Undo". Three words, said once, when it is true. |
| 61 | "Only for you. Notes never print." | `ClientPanel.svelte:250` | **cut**. "Private note" carries it. |
| 62 | "Leave it empty to use Otter Labs’s rate (none set yet). Changing a rate never changes time already tracked." | `ProjectPanel.svelte:191` | **cut**. The placeholder shows the client's rate; the toast is as in #60. |
| 63 | "Delete Otter Labs and its 2 projects?" | `ClientPanel.svelte:259` | **keep**. |
| 64 | Toasts "Added X." / "Added X to Y." / "Restored X." | `ClientPanel.svelte:110, 141`, `ProjectPanel.svelte:82, 113` | **cut**. The row appears or returns. |
| 65 | Toast "Archived X. It no longer appears when you start a timer." + Undo | `ClientPanel.svelte:131` | **shorten** to "Archived X" + Undo. |

### Invoices

| # | Text | Where | Verdict |
|---|---|---|---|
| 66 | "New invoice" page button | `Invoices.svelte:104` | **cut** when anything is ready to invoice. Each ready row gets its own "Invoice" button (3.6). |
| 67 | "Ready to invoice" | `Invoices.svelte:110` | **keep**. Two words, and the reason the screen exists. |
| 68 | "11 entries not yet invoiced" ×4 | `Invoices.svelte:117` | **shorten** to "11 entries". The heading says the rest. |
| 69 | "All invoices" | `Invoices.svelte:130` | **cut**. The All / Unpaid / Paid / Void control is the heading. |
| 70 | "Not issued yet" beside a row that already reads "Draft" | `Invoices.svelte:73` | **cut** for drafts. |
| 71 | "Issued Due Dec 22, 2026" / "Overdue Due Dec 3, 2026" / "Paid Dec 7, 2026" | `Invoices.svelte:75-81` | **shorten** to "Due Dec 22" / "Overdue · Dec 3" / "Paid Dec 7". Print the year only when it is not this year. |
| 72 | "No invoices here." | `Invoices.svelte:153` | **shorten** to "None." |
| 73 | "No invoices yet" + "An invoice is built from time you have tracked: choose a client, tick the entries, check the page, issue it and download the PDF. Each entry can only ever be on one invoice." + "Track some time first" | `Invoices.svelte:158-163` | **shorten** to "No invoices yet." |
| 74 | "New invoice" / "Change the time on this draft" (`h1`) | `InvoiceBuilder.svelte:264` | **shorten** to the client's float and name, which is also the client menu. |
| 75 | "No time to invoice yet" + "Invoices are made from tracked time. Start a timer, stop it when the work is done, then come back here." | `InvoiceBuilder.svelte:270-272` | **shorten** to "Nothing to invoice yet." |
| 76 | Labels "Client", "Time from", "From", "To", "Lines on the invoice" | `InvoiceBuilder.svelte:287-321` | **cut** visually. |
| 77 | "Changing this resets any line wording or hours you edited on the draft." | `InvoiceBuilder.svelte:328` | **move**. Ask at the moment of change and only if edits exist: "Regroup? 2 edited lines go back to the tracked wording and hours." D10 requires it be said first, and a confirm does that better than a hint. |
| 78 | "One timer for Otter Labs is still going, so its time is not listed. Stop it on Timers to include it." | `InvoiceBuilder.svelte:337-339` | **shorten** to "1 timer still running, not included · Timers". Keep: it prevents under-billing (D10). |
| 79 | "Choose both dates to list the time between them." | `InvoiceBuilder.svelte:345` | **shorten** to "Pick both dates." |
| 80 | "No note" / "No rate" (row marks) | `InvoiceBuilder.svelte:373-374` | **keep**. |
| 81 | "3 more uninvoiced entries are outside this period. Show them too" | `InvoiceBuilder.svelte:386-387` | **shorten** to "+ 3 older entries". Keep: it stops old work being forgotten (D10). |
| 82 | "Hourly rate for time that has none (USD)" + "It is saved on those entries when the draft is created." | `InvoiceBuilder.svelte:393-395` | **shorten** to "3 entries have no rate [ ] $/h". Cut the hint. |
| 83 | "Some of this time overlaps: 0:45 was tracked by more than one of these entries at once. That is fine if it is what you agreed; otherwise untick or edit an entry in History." | `InvoiceBuilder.svelte:402-403` | **shorten** to "0:45 of this time overlaps." Keep: D16 asks for the sentence and the amount. |
| 84 | "Nothing to invoice for X" + "There is uninvoiced time outside this period. Show all uninvoiced time" / "Every finished, billable entry for this client is already on an invoice." | `InvoiceBuilder.svelte:410-417` | **shorten** to "Nothing in this period · Show all" / "Everything is invoiced." |
| 85 | "14.75 h selected · $1,622.50" | `InvoiceBuilder.svelte:428` | **shorten** to "14.75 h · $1,622.50". |
| 86 | "A draft reserves this time so it cannot land on another invoice. Nothing is final until you issue it." | `InvoiceBuilder.svelte:435` | **cut**. "Create draft" already says it is not final, and the lock explains itself on the locked row (#17). |
| 87 | "No lines yet. Select some time on the left." | `InvoicePaper.svelte:78` | **shorten** to "No lines yet." On a phone the list is above, not left. |
| 88 | "Draft invoice for Brightwater Clinic" | `InvoiceView.svelte:263` | **shorten** to "Draft · Brightwater Clinic". |
| 89 | "Not issued yet, so it has no number and can still be changed." | `InvoiceView.svelte:265` | **cut**. The paper says "Draft" and everything on screen is editable. |
| 90 | "Issued Dec 8, 2026. Due Dec 22, 2026." / "Overdue by 10 days. Was due …" / "Paid on …" / "Void. Kept for your records; it no longer counts." | `InvoiceView.svelte:266-269` | **shorten** to "Due Dec 22" / "Overdue 10 days" / "Paid Dec 7" / "Void". The paper prints the dates. |
| 91 | "Download draft PDF" / "Download PDF", "Issue invoice…" | `InvoiceView.svelte:274, 277` | **shorten** to "PDF" with the download icon, and "Issue…". Full names stay as accessible names. |
| 92 | "Set due 14 days after the invoice date" | `InvoiceView.svelte:299` | **cut**. Replaced by the due-term chips of `brainstorm-settings.md` section 4. |
| 93 | "Time" + "Change which time is included (8)" | `InvoiceView.svelte:305-306` | **shorten** to "8 entries · Change". |
| 94 | "Tracked 3.59 h. Bill the tracked hours" | `InvoiceView.svelte:334-335` | **shorten** to "tracked 3.59 · Reset". Keep: D10 says an edited line shows the tracked hours. |
| 95 | "Other charges" + "A fixed fee or an expense. It has no hours." | `InvoiceView.svelte:345-346` | **cut**. "+ Charge" with the placeholder "Fee or expense". |
| 96 | "Discount and tax" + labels "Discount", "Discount value", "Tax name", "Tax percent" | `InvoiceView.svelte:373-419` | **cut**. "+ Discount" and "+ Tax" chips. |
| 97 | "Tax is worked out on the amount after any discount." | `InvoiceView.svelte:431` | **cut**. The paper's totals show Subtotal, Discount, Tax in that order with the figures. |
| 98 | "Notes on the invoice" | `InvoiceView.svelte:435` | **shorten** to "+ Note". |
| 99 | "Your business details and payment instructions come from Settings; the client's address from Clients." | `InvoiceView.svelte:439` | **cut** (also cut by `brainstorm-settings.md`). The From and Bill-to blocks on a draft's paper become the way in. |
| 100 | "Delete this draft? Its time goes back to uninvoiced." | `InvoiceView.svelte:443` | **keep**. No undo exists, and it says what happens to the time. |
| 101 | "Covers 13 time entries. They show as invoiced in History." | `InvoiceView.svelte:452` | **cut**. |
| 102 | "Payment" + "Paid on" | `InvoiceView.svelte:456-459` | **cut**. "Mark paid ▾". |
| 103 | "Correct this invoice" + "An issued invoice cannot be edited, because your client may already have it. Void it and, if needed, start a corrected one." | `InvoiceView.svelte:466-467` | **move**. Clicking the paper of an issued invoice answers with exactly this, shortened: "Issued invoices can't be changed. Void and correct…". The Void dialog already carries the rest. |
| 104 | "Marked paid by mistake? Mark as unpaid" | `InvoiceView.svelte:472-473` | **shorten** to "Mark unpaid" in the status menu, plus Undo on the paid toast. |
| 105 | "Open the invoice that replaced it" / "This replaces a voided invoice" | `InvoiceView.svelte:477, 481` | **shorten** to "Replaced by INV-0005" / "Replaces INV-0003". |
| 106 | Issue dialog: "**$935.85** to **Brightwater Clinic** for Nov 5 – Nov 26. It gets the next number and can no longer be edited. Its 8 time entries stay locked to it." + "Dated …, due …. Date it today instead" | `InvoiceView.svelte:499-507` | **shorten** to the title "Issue INV-0004?" (number shown, as the Settings note asks) and "$935.85 · Brightwater Clinic · Nov 5–26. Dated Dec 13, due Dec 27. After this it can't be edited." Keep "Date it today instead". |
| 107 | Void dialog: paragraph + "What should happen to its time?" + three options | `InvoiceView.svelte:520-528` | **keep**, tightened: "INV-0003 stays in your records, marked void. That does not recall the copy you sent." Options: "Start a corrected draft" / "Bill the time later" / "Don't bill the time". |
| 108 | Toast "Draft deleted. Its time can be invoiced again." | `InvoiceView.svelte:233` | **shorten** to "Draft deleted." |
| 109 | Toast "Invoice INV-0004 issued." | `InvoiceView.svelte:203` | **keep**, and give it the action "PDF". That is the next thing everyone does. |

**Tally of 109 items, by the first verdict in each row:** 38 cut, 49 shortened, 3 moved to the moment they apply
(#60 is also half moved), 19 kept. Counting only the explanatory sentences, hints, ledes, banners, confirms and
empty-state paragraphs (not labels, placeholders, tags or toasts), 47 exist and **6 survive in full**: the long-run
question, "ends the next day", the three delete confirms and the Void paragraph. Five more survive shortened to one
line because they stop under-billing or over-billing (#17, #78, #81, #83, #94).

---

## 3. The redesign, screen by screen

Wireframes are drawn at the width of the content pane, so they hold in today's 47.5rem column and on the shell
note's desk. Dark is the reference theme. Two dark-specific points apply everywhere:

- `--shadow-pop` is close to invisible on `--bg` (#0a141b). Anything raised (the lifted row, a menu) needs a
  1px `--edge` border as well. `--rule` is 1.3:1 and cannot be the only boundary.
- The hover ground for editable text is `--sunk`, as the timer note already uses (`lanes.css:129`). It is subtle
  in dark, so an *empty* editable value always shows a visible verb in `--ink-3` ("Set rate", "+ Note") and never
  relies on hover to be found.

### 3.1 Three primitives

**`InlineEdit`** (text or money). At rest it is a button showing the value. Click, Enter or F2 turns it into an
input in the same box, same type size and alignment. A right-aligned figure stays right-aligned so the shared edge
does not move. Enter commits, Escape restores, blur commits if the value is valid. An invalid value stays open with
`aria-invalid` and a one-line message under it, and nothing is stored. While the write is in flight the element is
`aria-busy` and dimmed (D3: nothing optimistic). The timer note (`TimerRow.svelte:44-70`) is this component
already; extract it.

**`Menu`**. A button and an anchored list (`role="menu"`, arrow keys, type-ahead, Escape returns focus). Used for
"⋯", due terms, "Mark paid ▾", the colour dot. Built on the Popover API; position it with CSS anchor positioning
where the supported browsers have it and a 20-line `getBoundingClientRect` fallback otherwise (support in the two
latest Firefox and Safari versions needs checking before relying on it). Filter menus are **not** this component:
they stay native `<select>` elements, restyled without a border (3.4).

**The lifted row.** The row you clicked, raised over its neighbours, with its texts turned into fields and one extra
line for what does not fit. It is an absolutely positioned child of the row's `<li>` (`position: relative` on the
`li`, the card bleeding `--s2` like `.rowlink` does), on `--surface` with a 1px `--edge` border and `--shadow-pop`.
It overlays the rows below and pushes nothing, which is what the timer board requires. It is not a modal and not in
the top layer, so it also works inside any pane or sheet the shell chooses, and never stacks a dialog on a dialog
(the survey's warning in section 6, pattern 5). On phones the same contents open in the existing bottom sheet
(`Dialog kind="panel"`).

### 3.2 The entry: one editor for a timer, a history row and "Add time"

**Open, at rest (default path: change the note or a time, press Enter).**

```
History, desktop — the row 6:53 – 7:43 opened
╔═════════════════════════════════════════════════════════════════════════════╗
║ [6:53 AM] – [7:43 AM]   ● [Fennel Press ▾] · [Author site ▾]          0:50  ║
║                         [Reading list                                    ]  ║
║ More ▾                                                   Delete      Done   ║
╚═════════════════════════════════════════════════════════════════════════════╝
 4:44 – 5:19 PM          ● Otter Labs · API maintenance                 0:34:42
```

```
"More" opened (only what is still at its default was hidden)
║ More ▴   Date [Dec 13, 2026]    Rate [70.00] $/h    ☑ Billable    + Stretch ║
```

```
A timer on the board (22.5–32rem pane, or a phone-width column)
╔════════════════════════════════════════╗
║ ● [Halden & Co ▾]             1:42:07  ║
║   [Website redesign ▾]          ⏸  ■   ║
║ [Homepage copy pass                  ] ║
║ since [10:20 AM]                       ║
║ More ▾                 Discard    Done ║
╚════════════════════════════════════════╝
 More ▴  Rate [95.00] $/h   ☑ Billable   Stop at [12:02 PM] [Stop]
```

```
Phone — bottom sheet, same parts
┌──────────────────────────────┐
│ Cancel                  Done │
│ ● Fennel Press ▾             │
│   Author site ▾              │
│ [Reading list              ] │
│ [6:53 AM] – [7:43 AM]   0:50 │
│ More ▾                       │
│ Delete                       │
└──────────────────────────────┘
```

- **Visible by default:** client and project (two borderless native selects side by side at first; later one
  combobox reusing `suggest()` from the start field, as the survey proposes), the note, start and end as native
  `type="time"` fields, the duration recomputed live.
- **Behind More:** date, rate, billable, stretches, and for a running timer "Stop at". **A value that is not the
  default is shown without opening More:** a hand-set rate, "not billable", more than one stretch ("3 stretches"
  opens them), an entry that ends on another day, and "Stop at" when the long-run hint brought you here.
- **Where you click decides where the caret lands** (pointer only): clicking the note on a History row opens the row
  with the note selected; clicking the time range focuses the start time. It feels like editing a cell, but the row
  is still one button, one tab stop and one large touch target.
- **Timers:** the note stays editable directly on the row, as today. The client name opens the lifted row. "since
  10:20" becomes clickable for a mouse and opens the same row with the start time focused; it is not a new tab stop.
- **Add time:** "+ Add time" opens an empty lifted row at the top of the list with four things: the pair, the note,
  the date (preset to today) and start–end. Enter adds it. Today's form presets 09:00–10:00; keep that.
- **Saving:** Enter, Done or clicking outside commits one `updateEntry` patch (only the keys that changed, as
  `EntryPanel.save` already builds it). Escape or Cancel discards. If the patch is refused the row stays open with
  the message and the typed values.
- **After a change to time or rate** (the two that change money) a toast offers Undo: "0:50 → 0:20 · Undo". Undo is
  a second `updateEntry` with the previous segments or rate against the new `rev`; no repository change is needed.
  Note and project changes get no toast; the row shows them.
- **Locked entries** open to plain text: the pair, the note, the times, and "On INV-0003, so it can't be changed ·
  Open invoice". No fields, no More.
- **Active timers listed in History.** The shell note asks that, while the board is on screen, History folds them
  into one quiet line under the day heading ("4 timers running · 5:30"). I agree, and it also means a running timer
  has exactly one place where it is edited. On a phone, where the board is covered, they stay as rows and open the
  same editor.

**Accessibility.** The row button's name is unchanged ("Fennel Press, Author site, 6:53 AM to 7:43 AM, 50
minutes"). Opening moves focus into the group, which is `role="group"` with `aria-label="Edit time: Fennel Press,
Author site"`. Every field has an `aria-label` ("Start", "End", "Note", "Client", "Project"). Tab walks the fields
and the foot; Escape returns focus to the row. Fields are `--hit` tall (36px, 44px coarse). On phones the sheet is
the native modal dialog, so focus is trapped and returned by the browser. History rows adopt one tab stop for the
list with Up and Down between rows (doc 03 section I; the survey repeats it), because 150 rows of tab stops is not
keyboard access.

**What could go wrong.**
- *Click-away saves a slip.* Mitigated by the Undo toast on time and rate, and by Escape. The alternative
  (click-away discards) loses typing, which is worse on a note.
- *Hidden functionality.* Rate, billable and stretches are one click further than today. They are also the three
  fields used least (section 1), and each shows itself when it holds anything unusual.
- *Stale write* (another tab changed the entry): the repository rejects it (D2); the row stays open and offers the
  current values, as the panel does today.
- *Delete has no undo.* `deleteEntry` and `discardTimer` remove the record. Keep the two-step confirm in the foot
  ("Delete this entry? Delete · Keep"). A real Undo would need a `restoreEntry` in the repository; worth doing,
  outside this lens.
- *The lifted row near the bottom of a short pane* can be clipped. Scroll it into view on open
  (`scrollIntoView({ block: 'nearest' })`).

### 3.3 Timers

```
Desktop, four timers (today's column)                      Board pane (shell note) or phone
┌────────────────────────────────────────────────────────┐ ┌──────────────────────────────┐
│ ▸ Client or project                           [Start]  │ │ ▸ Client or project  [Start] │
└────────────────────────────────────────────────────────┘ └──────────────────────────────┘
 (● Fennel · Author site) (● Brightwater · Newsletter) →    (● Fennel · Author) (● Bright→
 ────────────────────────────────────────────────────────   ──────────────────────────────
 ● Brightwater Clinic · Booking app      0:23:07   ⏸  ■     ● Brightwater Clinic  0:23:07
   ✎                                  since 11:39             Booking app           ⏸  ■
 ────────────────────────────────────────────────────────   ● Halden & Co         1:42:07
 ● Halden & Co · Website redesign        1:42:07   ⏸  ■       Homepage copy pass    ⏸  ■
   Homepage copy pass                 since 10:20           ● Otter Labs          0:36:12
 ────────────────────────────────────────────────────────     Paused                ▶  ■
 ● Otter Labs · API maintenance          0:36:12   ▶  ■     ──────────────────────────────
   Rate-limit bug                         Paused             Today 6:20            ⏸ all
 ────────────────────────────────────────────────────────
 Today 6:20                                  ⏸ Pause all
```

- **Editable in place:** the note (exists). Nothing else is added to the row itself.
- **Opens the lifted row:** the client name (as today it opens the panel), "since 10:20" for a mouse, and the
  long-run question.
- **Icon-only Pause, Resume and Stop at every count.** Two words fewer per row, and the board reads as the small
  object the owner pointed at. The play and pause shapes differ, the state word stays, and the names stay in
  `aria-label` and `title`.
- **No empty-state block.** With no timers the screen is the start field, the chips, and "Today 6:20". On first run
  the field has focus and its placeholder is the only sentence.
- **Default path:** type two letters, Enter, type the note that is already open, Enter. Unchanged, and already good.

**Accessibility.** No tab stops are added (name, note, toggle, stop today). Controls stay `--hit` squares, 44px on
touch and on phones. The pencil-only "add a note" button is 28px tall with the name "Add a note to Halden & Co,
Website redesign" (the name exists at `TimerRow.svelte:110`). Doc 03's roving-row suggestion remains open and is
independent of this.

**What could go wrong.** Icon-only Stop sits beside the toggle; a mis-click is covered by the eight-second Undo
(D1). A pencil without words is less discoverable for a mouse user who never hovers; the note opening itself on
every new timer is the teaching moment, and touch keeps the words.

### 3.4 History

```
Desktop
 This month ▾   All clients ▾   ⌕                       Day Week Month   + Add time   ⋯
 47:54 · 34 entries · 12:10 not invoiced
 Today, Dec 13                                                                 6:20:33
 ─────────────────────────────────────────────────────────────────────────────────────
 4 timers running · 5:30
 ─────────────────────────────────────────────────────────────────────────────────────
 6:53 – 7:43 AM        ● Fennel Press · Author site                            0:50:00
                         Reading list
 Friday, Dec 11                                                                6:04:44
 ─────────────────────────────────────────────────────────────────────────────────────
 4:44 – 5:19 PM        ● Otter Labs · API maintenance              INV-0003    0:34:42
```

```
A client chosen, search open, a status filter set
 This month ▾   Otter Labs ▾   All projects ▾   [⌕ rate-limit      ×]   Not invoiced ×
```

```
Phone
┌──────────────────────────────┐
│ This month ▾    ⌕  ⧩•  +  ⋯ │   ⧩ = filters (client, project, status); • = one is set
│ 47:54 · 34 entries           │
│ Today, Dec 13        6:20:33 │
│ ● Fennel Press · Author 0:50 │
│   6:53 – 7:43 AM             │
└──────────────────────────────┘
```

- **Filters are one row of unlabelled menus.** They stay native `<select>` elements with a new `.select.bare` style
  (no border at rest, `--ink` text, the existing chevron, `--sunk` on hover, the normal focus ring) and an
  `aria-label` each. Native selects keep the phone picker, type-ahead and screen-reader behaviour for free.
- **Search is an icon** that opens a field in the row. If a search is active the field stays open.
- **Status** (any / not invoiced / invoiced) is used least, so it lives in "⋯". When it is set, a removable chip
  "Not invoiced ×" appears in the tool row. That keeps the rule the code already states at `History.svelte:62`:
  a filter that narrows the list is never hidden.
- **"⋯" holds:** Show (any status, not invoiced, invoiced), Total by (day, week, month) when the pane is too narrow
  for the segmented control, and Export CSV. The shell note's sketch keeps Day Week Month in the tool row on a wide
  desk; I agree, so it is in the row at 44rem and wider (a container query) and in the menu below that.
- **Custom dates:** the last Period option, "Custom…", puts two native date fields in the row in place of the
  menu's value, with × to return to a preset.
- **Rows:** one button each, opening the lifted row (3.2). Nothing else on the row is a control.
- **Filters are remembered** while the app is open (shell note, section 4 item 5). Today they reset on every visit
  because they are component state.
- **Default path:** open History, read. No option needs choosing: "This month, all clients, by day".

**Accessibility.** Each select has an accessible name ("Period", "Client", "Project"); the search button is
"Search notes" with `aria-expanded`; the filter icon on phones reads "Filters, 1 active". The form keeps
`role="search"` and its label. All tool-row targets are `--hit` (36px, 44px coarse). The chip's × is a button named
"Clear filter: not invoiced".

**What could go wrong.**
- *A menu with no label is ambiguous when its value is generic.* "All clients" and "This month" name themselves;
  "Any status" would not, which is another reason it is in "⋯".
- *Export is one click further.* It is a monthly action; the menu item keeps the word "Export CSV".
- *A borderless select does not look like a control.* The chevron stays visible at rest, and hover and focus draw
  the ground and ring. In dark the chevron's stroke (`#708090`, 4.6:1 on `--bg` by my arithmetic, not measured in a
  browser) is the affordance, so it must not be dimmed.

### 3.5 Clients and projects

```
Desktop
 + Client                                                               Archived (2)
 ─────────────────────────────────────────────────────────────────────────────────────
 ● Brightwater Clinic                                                    $85.00/h   ⋯
     Booking app
     Newsletter                                                          $95.00/h
     + Project
 ─────────────────────────────────────────────────────────────────────────────────────
 ● Fennel Press                                                          Set rate   ⋯
     Author site
     + Project
```

```
Rate clicked                       "+ Project" clicked                 Colour dot clicked
 ● Brightwater Clinic  [85.00] $/h      Newsletter                      ● ● ● ● ● ● ● ●
                                        [Project name          ]        (a menu of 8 swatches)
                                        + Project
```

```
Client name clicked: the row opens
╔═════════════════════════════════════════════════════════════════════════════════════╗
║ ● [Brightwater Clinic                         ]                      [85.00] $/h    ║
║ Bill to                                                                             ║
║ ┌─────────────────────────────────────────────┐                                     ║
║ │ Dr. Ana Sousa                               │                                     ║
║ │ 9 Orchard Road                              │                                     ║
║ │ Boise, ID 83702                             │                                     ║
║ └─────────────────────────────────────────────┘                                     ║
║ + Private note                                                                      ║
║ Archive    Delete                                                            Done   ║
╚═════════════════════════════════════════════════════════════════════════════════════╝
```

```
Phone
┌──────────────────────────────┐
│ + Client        Archived (2) │
│ ● Brightwater Clinic $85.00/h│   tap the row → bottom sheet with name, rate,
│     Booking app              │   colour, Bill to, + Private note, Archive, Delete
│     Newsletter      $95.00/h │
│     + Project                │   tap a project → sheet with name and rate
└──────────────────────────────┘
```

- **In place, fine pointer:** the client's rate, a project's name and rate (clicking a project row turns it into
  two fields; the rate's placeholder is the client's rate), a new project's name, a new client's name ("+ Client"
  opens an empty row at the top: name, Enter; the colour is assigned as today).
- **Menu:** the colour dot (eight named swatches); "⋯" on a client (Archive, Delete) and on an opened project row.
- **Opened row:** name, rate, the "Bill to" block and "+ Private note". The block follows the Settings note's
  compose-and-fold model exactly: it shows contact, address and email as lines, and the first edit writes
  `{address, contactName: '', email: ''}` through `saveClient` in one transaction. No schema change.
- **Ask for the address where it is needed.** On a draft invoice the Bill-to block of the paper shows a draft-only
  "+ Address" when the client has none (3.7). Most people will never open a client to type it.
- **Rate change confirmation:** "Otter Labs: $120.00/h for new time · Undo". Undo is `saveClient` with the old rate.
- **Default path:** none of this screen is needed to start working. A client made from the start field has a name
  and a colour, and the first invoice asks for the rest.
- **`ProjectPanel.svelte` is deleted.** `ClientPanel.svelte` becomes the body of the opened row and of the phone
  sheet.

**Accessibility.** A client row is a group with separate sibling buttons: the name ("Brightwater Clinic, open"),
the rate ("Hourly rate, $85.00, edit"), the colour ("Colour: pink, change") and "More actions for Brightwater
Clinic". No button is nested in another; the name button stretches over the row with a pseudo-element and the other
three sit above it. Swatches are a `role="menu"` of `menuitemradio` items with the colour names already in
`ClientPanel.svelte:21`. Under `pointer: coarse` the rate, colour and project fields are **not** separate targets
(a 13px figure cannot be a 44px target without wrecking the row): the whole row is the target and opens the sheet,
where every control is 44px. The Bill-to textarea has a real label ("Bill to") and `aria-describedby` for "Printed
on invoices under the client's name".

**What could go wrong.**
- *An accidental rate edit* changes what future time bills at. It needs Enter or a blur with a valid amount to
  commit, it is confirmed by a toast with Undo, and existing entries are untouched by design (D9).
- *Blank instead of "Client rate"* could read as "this project bills nothing". The screen-reader name says "uses the
  client's rate", the opened row shows the client's rate as the placeholder, and a project with its own rate is the
  visible exception. If testing shows doubt, print the inherited figure in `--ink-3` instead; do not bring the words
  back eight times.
- *A stale write on a one-field edit* must not overwrite other fields. Build the `saveClient` input from the record
  as it is at commit time, not from when editing began; on a `stale` result re-read and retry once, which is safe
  because the edit is one key.
- *Archive and Delete in "⋯"* are hidden one level. Both are rare, Archive has Undo, Delete keeps its confirm with
  the project count.

### 3.6 Invoices: the list

```
Desktop
 Ready to invoice
 ─────────────────────────────────────────────────────────────────────────────────────
 ● Otter Labs             11 entries                              14:44     [Invoice]
 ● Fennel Press            7 entries                              10:47     [Invoice]

 ( All | Unpaid | Paid | Void )
 ─────────────────────────────────────────────────────────────────────────────────────
 Draft       ● Brightwater Clinic                                            $935.85
 INV-0003    ● Fennel Press                    Due Dec 22 ▾                $1,234.10
 INV-0002    ● Otter Labs                      Overdue · Dec 3 ▾           $1,954.70
 INV-0001    ● Halden & Co                     Paid Dec 7 ▾                $2,762.60
```

```
"Due Dec 22 ▾" opened              Phone
 ┌───────────────────┐             ┌──────────────────────────────┐
 │ Paid today        │             │ Ready to invoice             │
 │ Paid on…          │             │ ● Otter Labs  14:44 [Invoice]│
 └───────────────────┘             │   11 entries                 │
 ("Paid Dec 7 ▾" offers            │ ( All | Unpaid | Paid | Void)│
  "Mark unpaid")                   │ ● Fennel Press     $1,234.10 │
                                   │   Due Dec 22 ▾      INV-0003 │
                                   └──────────────────────────────┘
```

- **The pile of uninvoiced time is the object, and "Invoice" is its verb.** The page-level "New invoice" button
  goes: with no finished time there is nothing to invoice, and with some there is a row for it.
- **The status word of an issued invoice is a menu.** Marking paid is the one thing done to every issued invoice,
  and today it costs a navigation, a date field and a button. "Paid today" calls `markPaid` with today's date;
  "Paid on…" shows a native date field in the menu. Toast: "INV-0003 paid · Undo" (`unmarkPaid`).
- **Default path:** [Invoice] → [Create draft] → [Issue…] → confirm → PDF from the toast.

**Accessibility.** A ready row is a list item with text and one button named "Invoice Otter Labs, 11 entries, 14
hours 44 minutes". An invoice row keeps its link (the number and client, stretched over the row) and adds the status
button as a sibling: "INV-0003, due December 22, change status". The menu is the `Menu` primitive. "Overdue" keeps
its word and weight as well as its colour.

**What could go wrong.** Paid marked on the wrong row: Undo in the toast, and "Mark unpaid" in the same menu
afterwards. Removing "New invoice" removes a familiar anchor; if the owner misses it, keep it as a quiet "+" that
opens the builder on the client with the most uninvoiced time, which is what it does now.

### 3.7 Invoices: one desk, three states

The builder, the draft and the issued invoice become one place with the paper in the same position, so the page
does not jump between them. Today the builder's form column is 27rem and the view's is 25rem, and the paper is
40rem against 38rem (`InvoiceBuilder.svelte:449-456`, `InvoiceView.svelte:571-582`), so the sheet shifts when a
draft is created.

**State 1: choosing time (before a draft exists)**

```
 ‹ Invoices    ● Otter Labs ▾    All uninvoiced ▾                               Cancel
 ┌───────────────────────────────────┐    ┌──────────────────────────────────────────┐
 │ 1 timer still running, not        │    │ Mara Lindqvist                  Invoice  │
 │ included · Timers                 │    │                                   Draft  │
 │ ☑ API maintenance · 7     10:11 ▸ │    │ Bill to                                  │
 │ ☑ Mobile app · 4           4:33 ▸ │    │ Otter Labs                   $1,622.50   │
 │ + 3 older entries                 │    │ ──────────────────────────────────────── │
 │                                   │    │ API maintenance – Incident…  5.97  …     │
 │───────────────────────────────────│    │ …                                        │
 │ 14.75 h · $1,622.50 [Create draft]│    │                       Total  $1,622.50   │
 └───────────────────────────────────┘    └──────────────────────────────────────────┘
                                            One line per task ▾          A4 | Letter
```

- Client and period are two bare selects in the tool row. The client is preset from the row you came from.
- **Project groups are folded.** Each shows its tri-state checkbox, entry count and time; "▸" opens the entries to
  untick one. Everything is ticked by default, as today. A group opens by itself when it holds something that needs
  a decision: an entry with no rate, or an overlap.
- "One line per task ▾" moves under the paper, beside the Settings note's A4 | Letter switch. Both reshape the page
  and nothing else, so they sit with the page. They are draft-only controls outside the sheet, never on it.
- The sticky commit bar stays.

**State 2: draft**

```
 ‹ Invoices    Draft · Brightwater Clinic                         ⋯    ↓ PDF   [Issue…]
 ┌───────────────────────────────────┐    ┌──────────────────────────────────────────┐
 │ Dec 13 · due in 14 days         ▾ │    │ ┌ Mara Lindqvist ┐              Invoice  │
 │───────────────────────────────────│    │ └ Design & Dev…  ┘      ┌ Dec 13, 2026 ┐ │
 │ 8 entries                  Change │    │ ┌ Bill to          ┐    └ Dec 27, 2026 ┘ │
 │ Newsletter – Template tidy-up     │    │ │ Brightwater Cl.  │          $935.85    │
 │              3.59 h       $305.15 │    │ └ ┄ + Address ┄    ┘                     │
 │ Newsletter – December issue       │    │ ──────────────────────────────────────── │
 │              1.76 h       $149.60 │    │ Newsletter – Template…  3.59  $85 $305.15│
 │ Booking app – Staff rota view     │    │ …                                        │
 │              3.87 h       $328.95 │    │ ┄ + Charge ┄                             │
 │ Booking app – Reminder emails     │    │                       Total    $935.85   │
 │              1.79 h       $152.15 │    │ ┄ + How you get paid ┄                   │
 │───────────────────────────────────│    │ ┄ + Note ┄                               │
 │ + Charge  + Discount  + Tax  + Note    └──────────────────────────────────────────┘
 │                    Total  $935.85 │      One line per task ▾          A4 | Letter
 └───────────────────────────────────┘
```

```
A line clicked (in the outline)                     "Dec 13 · due in 14 days ▾" opened
 [Newsletter – Template tidy-up               ]      Invoice date  [Dec 13, 2026]
 [3.00] h at $85.00   tracked 3.59 · Reset  $255.00  Due ( On receipt | 7 | 14 | 30 | Pick a date )

"+ Tax" clicked                                      "+ Charge" clicked
 [VAT     ] [20] %   ☑ Add to new invoices too   ×   [Fee or expense              ] [0.00]   ×
```

- **The left column stops being a form and becomes an outline of the invoice:** ruled rows of text, each an
  `InlineEdit`. A line shows its wording, hours and amount; clicking it gives the two fields that exist today.
  Seventeen bordered inputs become zero at rest.
- **Optional parts are chips** until used: "+ Charge", "+ Discount", "+ Tax", "+ Note". A used one becomes a row
  with × to remove it; the chip returns. Wording and the "Add to new invoices too" checkbox on tax follow the
  Settings note (section 4), as do the due-term chips. A draft that already has tax (from the default) shows the
  row, not the chip.
- **Then the paper itself becomes clickable, on drafts only and for a fine pointer.** Each region that prints
  something editable is a button over that region: the From block (opens the Settings sheet at "On your invoices",
  as the Settings note specifies), Bill to (opens the client's row editor for that block), the dates, each line,
  and dashed "+" ghosts for what is absent. A click opens the same small editor the outline uses, anchored beside
  the region. **No input is ever placed on the sheet.** Both the Settings note (which rejects `contenteditable` on
  a page that scales to 7px type) and the survey (which wants the paper to be the editor, with conditions) are
  satisfied: you act on the paper, and the paper stays a faithful print. Hover tint and ghost outlines use the
  paper's own palette (`#013441` at about 6%, a dotted `#b9c6cb` line), never app tokens, and are not part of
  `InvoiceDocument`, so they cannot reach the PDF.
- **Keep the outline even after the paper is clickable.** It is the phone editor, the keyboard-friendly path and
  the survey's "reflowed single-column paper". If the owner ends up using only the paper on desktop, the outline
  can collapse to the entries line later.
- "⋯" in the tool row holds "Delete draft" (with its confirm) and nothing else.
- All edits save as they are made, as the draft already does (`InvoiceView.svelte:74-101`).

**State 3: issued**

```
 ‹ Invoices    INV-0003 · Fennel Press    Due Dec 22           Void…   ✓ Mark paid ▾   [↓ PDF]
                         ┌──────────────────────────────────────────┐
                         │                 (paper)                  │
                         └──────────────────────────────────────────┘
                           Replaces INV-0002
```

- **When it is issued the tools leave and the document remains.** No left column. The paper moves to the centre
  (220ms, none under reduced motion). The state change is shown by the object, not by a paragraph.
- "Mark paid ▾": the button marks it paid today; the caret offers "Paid on…". Once paid the button reads "Paid Dec
  7 ▾" and offers "Mark unpaid".
- "Void…" stays visible as a quiet danger button. The Klocked and Pomofocus note (section 5, trap 5) says billing
  actions must not be hidden in an overflow menu, and one quiet word costs nothing.
- Clicking the paper of an issued invoice opens a one-line note at the pointer: "Issued invoices can't be changed.
  Void and correct…". The explanation appears when someone tries, in place of a permanent section called "Correct
  this invoice".

```
Phone, draft
┌──────────────────────────────┐
│ ‹  Draft · Brightwater     ⋯ │
│ Dec 13 · due in 14 days    ▾ │
│ 8 entries             Change │
│ Newsletter – Template tidy-up│
│   3.59 h             $305.15 │   tap a row → bottom sheet with
│ Newsletter – December issue  │   its two fields at 44px
│   1.76 h             $149.60 │
│ + Charge + Discount + Tax …  │
│ Total                $935.85 │
│ ┌──────────────────────────┐ │
│ │        (paper)           │ │   the paper is a preview here,
│ └──────────────────────────┘ │   not a set of targets
│ [↓ PDF]            [Issue…]  │   pinned above the navigation
└──────────────────────────────┘
```

In `invoice-draft-phone.png` the paper starts roughly 1,500 CSS px down the page (estimated from the screenshot),
below every field. With the outline it starts after roughly eight rows.

**Accessibility.**
- Outline rows are buttons named in full: "Line: Newsletter – Template tidy-up, 3.59 hours, $305.15, edit". Their
  fields are "Description" and "Hours billed". Chips are buttons ("Add tax"); a revealed row's × is "Remove tax".
- Paper regions on a draft are real `<button>` elements wrapping the region's text, named "Edit dates: invoice date
  December 13, due December 27" and so on. The table keeps its semantics; the button sits inside the description
  cell and the row highlights. They are in the tab order after the outline, so a keyboard user meets the outline
  first and never needs the paper.
- On issued invoices the paper has no buttons, so the preview and the PDF read the same.
- Paper regions are small: a line is about 32px tall on a 38rem sheet (read off `invoice-draft-dark.png`) and
  about 20px on a phone. They are enabled only under `(hover: hover) and (pointer: fine)` and at 60rem and wider,
  where every row or block clears the 24px minimum. Everywhere else the outline's 44px rows are the targets.
- The Issue and Void dialogs are unchanged native modals.

**What could go wrong.**
- *Folded project groups let someone invoice entries they did not read.* The paper beside the list shows every line
  and the total, the group opens itself when a rate is missing or time overlaps, and a draft is still two explicit
  steps from being issued. If the owner prefers to see every entry, remember the last open or closed state; do not
  go back to fourteen rows by default.
- *Two editors for one thing* (outline and paper). They open the same component and write the same patch, so they
  cannot disagree; the cost is conceptual only.
- *A line edited by accident.* Hours show "tracked 3.59 · Reset" whenever they differ, which is both the warning
  and the undo. Wording has no reset today; regrouping restores it (and now asks first, #77).
- *Regrouping resets edits.* Today a hint says so; here a confirm asks, only when edits exist.
- *The paper and the PDF drifting* is the survey's condition for editing on the paper. It is outside this lens. The
  hot zones add no new printed content, and the tax-number mismatch the Settings note found is already fixed in
  the working tree.

---

## 4. Accessibility and risk, in one table

| Proposal | Keyboard | Screen-reader name | Touch target | Main risk | Mitigation |
|---|---|---|---|---|---|
| Text cuts (section 2) | n/a | Removed visible labels stay as `aria-label`; removed toasts for bulk pause are still announced | n/a | A cut sentence was the only place a rule was stated | Each rule that prevents a billing mistake is kept or moved to its moment (#27, #60, #77, #103) |
| Icon-only timer controls | Unchanged | "Pause Halden & Co, Website redesign" (exists) | `--hit` 36px, 44px coarse | Stop mis-click | Existing 8-second Undo |
| Bare filter selects | Native | `aria-label` per select | `--hit` | Does not look like a control | Chevron at rest, ground on hover, ring on focus |
| Search behind an icon | Button with `aria-expanded`; field takes focus | "Search notes" | `--hit` | An active search hidden | Field stays open while it holds text |
| Status filter in "⋯" | `Menu` arrows | "More", then radio items | `--hit` | A narrowing filter out of sight | Removable chip in the tool row whenever it is set |
| Lifted row | Enter opens, Tab through fields, Enter saves, Escape cancels and returns focus | Group "Edit time: …", each field labelled | Fields `--hit`; phones use the sheet | Click-away saves a slip | Undo toast on time and rate; Escape |
| "More" in the row | Button with `aria-expanded` | "More options" | `--hit` | Rate, billable, stretches hidden | Shown without opening when not default |
| `InlineEdit` on rate, project, line | Enter or F2 edits, Enter commits, Escape reverts | "Hourly rate, $85.00, edit" | 28px tall, fine pointer only; coarse pointers use the row | Accidental change | Needs Enter or a valid blur; toast with Undo on money |
| "+ Project", "+ Client" inline | Button becomes a field with focus | "Add a project to Otter Labs" (exists) | `--hit` | An empty Enter creates nothing; a typo creates a project | Empty input closes; project rename is one click |
| Colour dot menu | `menuitemradio`, arrows | "Colour: pink, change"; items by colour name | 24px dot inside a `--hit` button | Colour alone | Names exist in `ClientPanel.svelte:21` |
| "Invoice" on ready rows | Button | "Invoice Otter Labs, 11 entries, 14:44" | `--hit` | None new; it navigates, it does not create | Draft creation stays its own button |
| Status word as a paid menu | `Menu` | "INV-0003, due December 22, change status" | `--hit` | Wrong invoice marked paid | Toast Undo; "Mark unpaid" in the same menu |
| Draft outline rows and chips | Tab per row, Enter edits | "Line: …, edit"; "Add tax"; "Remove tax" | 44px rows on coarse | A chip hides a value that is set | A set value is always a row, never a chip |
| Folded project groups | Checkbox, then a disclosure button | "All time for API maintenance, 7 entries" | `--hit` | Unread entries invoiced | Opens itself on missing rate or overlap; paper shows the lines |
| Clickable paper (drafts) | Buttons after the outline in tab order | "Edit dates: …", "Edit line: …" | Fine pointer and 60rem+ only | Looks editable when issued; tiny on phones | No buttons on issued paper; outline elsewhere |
| Issued: no left column | n/a | Status in the tool row as text | `--hit` | Void less prominent | Kept visible as a quiet button; paper click explains |
| Delete and discard | Two-step in place | "Delete this entry?" | `--hit` | No undo exists in the repository | Confirm kept; `restoreEntry` suggested separately |

Commit-gated state (D3) applies to every in-place edit: the element is `aria-busy` from the gesture until the
transaction commits, and a refused write leaves the typed text in the field with the reason beside it, never in a
banner at the top of the page (today `InvoiceView.svelte:113` reports a bad hours figure there).

---

## 5. The twelve changes with the best feel for the effort

S is up to half a day, M is one to two days, L is three or more. Ordered by ratio; 1–4 need no new component.

| # | Change | Files | Size |
|---|---|---|---|
| 1 | **The text pass.** Apply section 2: cut the empty-state paragraphs, hints, ledes and redundant toasts; shorten the rest. Show the Timers foot with zero timers. | `TimerBoard.svelte`, `StartField.svelte`, `History.svelte`, `Clients.svelte`, `Invoices.svelte`, `InvoiceBuilder.svelte`, `InvoiceView.svelte`, `InvoicePaper.svelte`, `EntryPanel.svelte`, `ClientPanel.svelte`, `ProjectPanel.svelte`, `app.svelte.ts`; e2e text selectors | S |
| 2 | **Icon-only timer controls and a quiet note affordance.** | `lanes.css`, `TimerRow.svelte` | S |
| 3 | **History tool row.** Bare unlabelled selects in one line, search behind an icon, the phone "More filters" button replaced by a filter icon. (Status and Export stay where they are until #5.) | `History.svelte`, `ui.css` (`.select.bare`), `Icon.svelte` | S |
| 4 | **Issued invoice: actions in the tool row, no left column, paper centred;** same paper geometry in builder and view so it never jumps. | `InvoiceView.svelte`, `InvoiceBuilder.svelte` | S |
| 5 | **`Menu` primitive,** then History "⋯" (status, total by, export) and the invoice list's paid menu with Undo. | new `Menu.svelte`, `History.svelte`, `Invoices.svelte`, `InvoiceView.svelte` | M |
| 6 | **Draft outline.** Rows in place of inputs, "+ Charge / Discount / Tax / Note" chips, the dates row with due-term chips. | `InvoiceView.svelte`, new `InlineEdit.svelte` (extracted from `TimerRow.svelte`) | M |
| 7 | **Clients in place.** Rate on the row, project name and rate in the row, "+ Project" and "+ Client" inline, "Client rate" and the contact line gone, the rate toast with Undo. Delete `ProjectPanel.svelte`. | `Clients.svelte`, `InlineEdit.svelte`, `ProjectPanel.svelte` (removed) | M |
| 8 | **Entry editor trimmed to three things and More,** in the existing panel. This is the cheap half of #10 and is thrown away by it only in part: the logic and the More rule carry over. | `EntryPanel.svelte` | S |
| 9 | **Invoice list verbs.** "Invoice" on ready rows, no page-level New invoice, shortened status text. | `Invoices.svelte` | S |
| 10 | **The lifted row** for timers, history rows and Add time; bottom sheet on phones; Undo on time and rate changes; locked rows read-only. | new `EntryCard.svelte` (from `EntryPanel.svelte`), `History.svelte`, `Timers.svelte`, `TimerRow.svelte`, `ui.css`, `lanes.css` | L |
| 11 | **Builder: folded project groups, client and period in the tool row, grouping under the paper, the regroup confirm.** | `InvoiceBuilder.svelte`, `InvoiceView.svelte` | M |
| 12 | **Client row opens in place** with the Bill-to block (compose-and-fold), "+ Private note" and the colour menu; then **the clickable draft paper**, including "+ Address" in Bill to. | `Clients.svelte`, `ClientPanel.svelte`, `InvoicePaper.svelte` (optional `onedit` prop, draft only), `InvoiceView.svelte` | L |

Doing 1–4 alone removes most of the "website" reading of these screens in about two days: the paragraphs go, the
four filter labels go, the board's buttons shrink, and the issued invoice becomes a page with three buttons.

Left out of the twelve on purpose: a `restoreEntry` repository call so Delete can offer Undo; one combobox for
client and project in the entry editor (reusing `suggest()`); a "‹ December ›" stepper on the period; merging
`InvoiceBuilder` and `InvoiceView` into one component (the user sees one desk after #4 and #11 without it).

---

## 6. What I would not de-form

- **The start field.** It is a text field with a button, and it is the best control in the app.
- **The Issue dialog.** It is the one irreversible, client-facing act. A deliberate stop that names the number, the
  client, the period and the total is the feature (D10). It gets shorter, not lighter.
- **The Void dialog.** Three mutually exclusive outcomes for the time, each with consequences, is what radio buttons
  are for. Splitting it into menu items would hide the sentence that voiding does not recall the copy already sent.
- **Restore.** A modal with a preview and a safety copy (D4). Not mine, and correct.
- **The entry checklist in the builder.** "Which of these fourteen go on the invoice" is a checklist. I fold it by
  project; I would not replace ticks with swipes, drags or a transfer list.
- **Native date, time and select controls.** They are accessible, they give phones their wheels and pickers, and
  they cost nothing. A custom date picker would be a new form to maintain to remove an old one.
- **The stretches editor.** Pairs of exact date-times for an entry with pauses is rare, precise work. A plain list
  of `datetime-local` pairs inside More is honest. A draggable timeline was rejected in the design round
  (`design-decisions.md`) and should stay rejected.
- **The Bill-to block and the private note.** Free multi-line text is a textarea. It should look like the printed
  block; it should still be a textarea.
- **Add time on a phone.** Four facts are needed (who, when from, when to, and usually what). A short sheet with
  four fields is the right tool; only rate and billable leave it.
- **The fallback rate prompt in the builder.** When time has no rate the app must ask for a number before a draft
  exists (D9). One labelled field, shown only then.
- **The invoice paper as a surface for typing.** Regions open editors; the sheet never holds an input. The Settings
  note's reasons stand (type scales to 7px on phones, focus rings on the page make the preview lie, an `article`
  that is secretly a form).
- **Confirms for deletes that cannot be undone,** and error messages. These are the sentences that earn their space.
- **Hover-only affordances on touch, long-press actions and right-click menus.** Every in-place edit here has a
  visible target or a whole-row fallback; nothing is reachable only by a gesture you have to know about.

---

## 7. Where this agrees and disagrees with the other notes

| Topic | Other note | This note |
|---|---|---|
| Sender and client identity model | Settings: Name plus one free block, folded into `address` | Adopted unchanged for "Bill to" on the client. |
| Invoice options in context | Settings section 4: due chips, "+ Add tax" with "Add to new invoices too", "+ Add discount", "+ Add a note", paper switch under the preview, From block as a button, number shown in the Issue dialog | Adopted unchanged. I add "+ Charge", the outline that hosts them, and Bill to, dates and lines as further paper regions. |
| Editing on the paper | Survey 8.4 #1: make the paper the editor. Settings: no `contenteditable`; the block is a button | Regions are buttons that open an editor beside them. The outline is the survey's reflowed paper for phones. |
| Row editing | Survey 8.4 #3: each cell its own control | One button per row that opens the whole row with the caret where you clicked. Same feel, one tab stop, a 44px target, and no six controls per row. |
| Side panel | Survey: keep it for segments, rate, delete | Retired for objects. Those three live behind More in the lifted row. Settings keeps its sheet. |
| Areas as layers | Shell: board and desk, a 44px tool row per area, no titles, no modal areas | Every wireframe starts with that tool row. The lifted row is not modal, so it works on the desk and on the board. The card and the History tool row should follow the pane's width with container queries, as the shell note requires. |
| Running timers in History | Shell 3.3 asks History to fold them into one line beside the board | Agreed (3.2). |
| Day / Week / Month | Shell sketch: in the tool row | In the row on a wide pane, in "⋯" on a narrow one. |
| Void in an overflow menu | Klocked/Pomofocus note, trap 5: keep billing actions visible | Kept visible, quiet. Only "Delete draft" goes in "⋯". |
| Start field as a command menu | Survey proposes; shell declines | Not my lens. Nothing here depends on it. |
