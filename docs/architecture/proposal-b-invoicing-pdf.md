> **Provenance.** Written by a GPT agent run through the Codex CLI (`codex exec -m gpt-6.2-sol`, reasoning effort `medium`; the CLI header confirmed both, although the agent itself could not see its effort setting). The agent could not read the workspace on this machine, so the lead supplied every input inline and copied the reply here unedited below this note.

Model: GPT-6 (Codex). Reasoning effort: not exposed to this session.

# Tocktivity invoicing and PDF proposal

**Decision requested.** Reserve time entries when a draft is saved. Freeze the billing record and assign its invoice number when it is issued. Keep issued and void invoices in history. Release entries from an issued invoice only after an explicit cancellation that accounts for any copy the client already received. Generate a selectable PDF with pdfmake in a lazy-loaded Web Worker.

## Decisions on the lead’s hypotheses

| Hypothesis | Decision | Reason |
|---|---|---|
| **H4** — Invoice snapshots, entry locks, immutable issued invoices, voids, sequential numbers | **Amend.** Keep the snapshot and `invoiceId` lock. Record payment and cancellation as lifecycle changes. Allow undoing an erroneous paid mark. Allow voiding an unpaid invoice after confirming that any external cancellation has been handled. Block direct void of a genuinely paid invoice. Allocate numbers only at issue, and let the user advance the next number. | An unconditional void can make work billable while the original invoice is still payable or has already been paid. Rewinding the counter can reuse a number on a PDF already in a client’s records. |
| **H5** — Lazy-loaded browser library downloads a PDF | **Agree.** Use a worker for the library load and rendering. Download a real PDF file. Printing can happen from that file. | A library loaded on demand can still stall timer interactions if its layout runs on the main thread. Browser print adds a dialog and device-dependent settings to the core export workflow. |
| **H8** — Integer money and seconds, two-decimal line hours, amount from rounded hours | **Agree, with a precise rounding rule.** Sum seconds within each line, round once to hundredths of an hour, then calculate the amount from the displayed hours and rate. Sum the displayed line amounts. Use exact integer arithmetic for intermediate products. | Billing from hidden precision makes visible multiplication disagree. Rounding every entry before grouping introduces a second rounding rule and changes the charge for short sessions. |

## A. Corrections and duplicate billing

### What the other tools do

| Tool | Documented behavior |
|---|---|
| **Harvest** | Supports invoice edits and deletion. Changing billed hours in a line leaves the entire underlying time entry locked. Removing a saved line or deleting the invoice releases its associated time. Harvest supports writing off a sent invoice and reopening it. Its help calls for an external formal credit memo when one is needed, and describes refunds and deductions on future invoices. [Editing and deleting](https://support.getharvest.com/hc/en-us/articles/360048181012-Editing-and-deleting-invoices-and-estimates) · [Write-offs](https://support.getharvest.com/hc/en-us/articles/360048180092-Mobile-app-Managing-invoices-in-the-Reports-tab) · [Credits and refunds](https://support.getharvest.com/hc/en-us/articles/360048686611-How-can-I-subtract-an-amount-from-or-add-a-credit-to-an-invoice) |
| **Toggl Track** | Creates an editable invoice from a project summary or individual entries. It supports fixed charges and PDF download. Its current admin guide lists download, duplication and deletion of previous invoices, and recommends tagging and filtering billed time. Its invoice help also contains an older export-only statement that conflicts with the management section on the same page. The documentation establishes a tagging workflow, with no documented automatic entry lock. [Invoice help](https://support.toggl.com/en-us/article/creating-invoices-in-toggl-track-1irsvlv/) · [Admin guide](https://support.toggl.com/en-us/article/premium-onboarding-guide-for-toggl-track-admin-10dqgzk/) |
| **FreshBooks** | Imports unbilled time and allows editing invoices. Deletion releases the time, and undeleting the invoice leaves that time unbilled. Invoices with online payments require a refund before deletion. FreshBooks supports credit notes and distinguishes undoing a recorded payment from refunding money. [Time invoicing](https://support.freshbooks.com/hc/en-us/articles/227602308-How-do-I-generate-an-invoice) · [Invoice management](https://support.freshbooks.com/hc/en-us/articles/4404632032013-How-do-I-manage-my-invoices) · [Credits](https://support.freshbooks.com/hc/en-us/articles/115011590827-How-do-credits-work) · [Payment changes](https://support.freshbooks.com/hc/en-us/articles/216631578-How-do-I-add-edit-or-delete-a-payment) |
| **Invoice Ninja** | Adding a task to an invoice marks the task invoiced and links it to the invoice. The task guide documents release on deletion. Cancellation retains linked payments, while reversal can move payments onto a credit. Deletion can free the original number for reuse. Its e-invoicing guide describes a credit note or negative invoice for correcting a sent Peppol invoice. [Tasks](https://invoiceninja.github.io/docs/user-guide/tasks) · [Invoice lifecycle](https://invoiceninja.github.io/docs/user-guide/invoices) · [E-invoicing](https://invoiceninja.github.io/docs/user-guide/einvoicing) |
| **Kimai** | Its shared export flag locks entries for ordinary users and excludes them from subsequent invoices by default. Kimai keeps a cancelled invoice and its number, but does not track its original entry membership or clear the export flags on cancellation. Recreating it requires deliberately including exported entries. Deletion is disabled by default. [Kimai invoices](https://www.kimai.org/documentation/invoices.html) |
| **solidtime** | Builds invoices from tracked time, supports draft → sent → paid, and supports tax, discounts, PDF and structured e-invoicing. The public product documentation I found does not establish when it reserves entries, releases them on deletion or void, or permits editing a sent invoice. Its invoicing feature is offered on paid Cloud and as an on-premise extension. [Invoicing workflow](https://www.solidtime.io/features/invoicing) · [Feature announcement](https://www.solidtime.io/blog/invoicing) |

### Tocktivity workflow

| Action | Invoice and time-entry behavior |
|---|---|
| **Save a draft** | Re-read the selected entries. Require completed, billable entries for the selected client with a resolved rate and matching currency. Create the draft and set `entry.invoiceId` in one transaction. History says **Reserved in draft**, with a link to the draft. The selection screen itself makes no reservation. |
| **Delete a draft** | Check its current status and revision. Clear the locks it owns and delete the draft in one transaction. Original durations, rates and notes survive. Drafts have no official number to consume. |
| **Add or remove entries on a draft** | Save the membership change and all claims and releases together. If a newly selected entry is already claimed, keep the existing draft intact and show which entry conflicted. Recalculate affected lines. If membership changes on a line with a manual hours or description override, show what will be reset before saving. |
| **Edit a tracked line** | A description edit affects only the invoice. An hours edit changes billed hours and the computed amount, while all source entries stay reserved in full. Show **Tracked 10.00 h · Billing 5.00 h** in the editor and make clear that the remaining five hours will not become selectable automatically. To bill a genuine remainder later, remove the affected entry, split the underlying work into disjoint records with preserved elapsed time, and select only the first billable portion. If entry splitting is deferred, whole-entry billing is the supported workflow. |
| **Add a manual line** | Save a labelled flat amount with zero source IDs. Use this for a fixed fee or reimbursable expense. It leaves history alone. Label the action **Add fixed fee or expense** so it does not become the normal path for billing tracked hours. Arbitrary manual descriptions cannot be matched reliably to source entries. |
| **Issue** | Review the exact client, issuer, payment instructions, dates, lines and totals. In one transaction verify the reviewed revision and current entry ownership, assign the number, freeze the snapshot, and move to `issued`. Preserve reservations as billed locks. Offer **Issue and download**, with **Download PDF** as a retry if export fails after issue. Issuing records issuance, while delivery happens outside the app. If draft export is offered, every page says **DRAFT** and carries no official number. |
| **Mark paid** | Record the date of confirmed full settlement. The invoice becomes `paid` and entry locks stay in place. The action is a record of payment received elsewhere. |
| **Undo paid mark** | Confirm that the payment was recorded in error. Return to `issued`, retain the previous payment date in the activity record, and recalculate the overdue badge. Entry ownership stays the same. |
| **Void an unpaid issued invoice** | Require a reason and confirmation that the invoice was never shared or that the recipient has been notified and any required external adjustment is complete. Store an external reference when one exists. Commit the void and release its entries together. Keep the number, amounts and original membership in history. Show **VOID** on every page of the cancellation copy. |
| **Void a paid invoice** | Block the direct action. An erroneous paid mark can be undone. A genuine payment requires external refund or credit handling, so v1 keeps the original paid invoice and its entries locked. A refund must never be recorded as an erroneous paid mark. |
| **Correct an issued invoice** | For an unpaid invoice that can be validly cancelled, offer **Void and create replacement draft**. In one transaction preserve the original, transfer selected entry claims to a new linked draft, and release any entries excluded from the replacement. Review the replacement and issue it under a fresh number. Render the original invoice reference on the replacement. For a partial correction that leaves the original payable, or a correction after payment, handle the credit or supplementary invoice externally and keep the original claims. |

**Why this correction policy.** Editing in place leaves the client and freelancer with two documents bearing the same identifier and different amounts. A linked credit note represents a reduction while preserving the original, and is appropriate when the original remains part of the accounting record. Void-and-reissue works when the original can be withdrawn in full. Tocktivity can support that narrower case without creating a payment or credit ledger. If the intended launch users routinely need credit notes or statutory e-invoices, treat that as a launch scope decision. For example, HMRC describes original-invoice references on VAT corrections, and the EU VAT Directive addresses documents that amend an original invoice. A local void label by itself cannot accomplish those external corrections. [HMRC VAT guide](https://www.gov.uk/guidance/vat-guide-notice-700) · [EU VAT Directive, Articles 219 and 226](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02006L0112-20250414)

### Transaction boundary and testable invariants

Use a single IndexedDB `readwrite` transaction spanning entries and invoices for any operation that changes ownership. Add the numbering settings store for issue. Read status, revision and ownership **inside** the transaction. Revision-check the entries the user reviewed before claiming them. Reject the entire draft save if any requested entry changed or was taken. All entry edits, deletes and bulk operations must check locks inside their own write transactions. Wait for transaction completion before signalling success, exporting, or broadcasting a refresh. Keep PDF work, user prompts and network requests outside the transaction. Overlapping IndexedDB write scopes serialize across tabs of the same database, so the second writer sees the first writer’s committed claims. [IndexedDB transaction specification](https://www.w3.org/TR/IndexedDB/)

Property-test randomized sequences of draft saves and edits, deletes, issue attempts, payment changes, voids, replacement creation and restore. Assert after every committed operation:

1. Every claimed entry belongs to exactly one `draft`, `issued` or `paid` invoice. Every source ID on one of those invoices points to an existing eligible entry owned by that invoice. Within an active invoice, each source ID occurs exactly once.
2. A draft deletion or void releases only the claims owned by that invoice. A void retains historical source IDs without claiming them. A void record can refer to a source that was later edited or deleted.
3. While an entry is claimed, operations outside invoicing cannot change or delete the underlying record. Invoice description and billed-hours overrides leave its elapsed time, rate, client and project intact.
4. Issue freezes number, financial inputs and output, parties, payment instructions, source membership and document settings. Payment changes never change those fields or claim ownership. A void never returns to `issued`.
5. A numbered invoice always remains in history. Each official number occurs once, including voids. In v1 a replacement belongs to the same client, references one void predecessor, and each predecessor has at most one direct replacement.
6. An aborted write preserves the previous state. A repeated create with the same draft ID and payload, or repeated issue of the same reviewed draft, cannot create a second invoice or consume another number.

**Integration tests.** Use two tabs to save overlapping selections at the same time, issue the same draft twice, issue two different drafts, and race issue against delete or edit. Inject an abort after the first write in a batch and reload. Repeat export after a simulated worker failure and verify the number and entry ownership. Exercise a sent-but-unpaid cancellation, a mistaken paid mark, and a paid invoice whose actual payment must be handled externally. The guarantee covers tracked entry IDs in one authoritative database. Separate browser profiles, stale backups and manually re-entered work can bypass that identity boundary.

## B. How entries become lines

Default to **project + description + historical hourly rate**. Trim and collapse whitespace for grouping, preserve meaningful differences in descriptions, and use the project name alone for a blank description. Offer **Project summary** and **Each entry** as alternatives. A project summary still splits by rate and uses a concise project label. Defer daily grouping until there is demand for daily subtotals. A daily mode would need a documented timezone, a policy for entries that cross midnight, and the same rate split.

| Grouping | Trade-off |
|---|---|
| Project + description | Retains enough service detail to justify the charge. Many unique notes can create many lines, so make Project summary easy to find. |
| Project | Shortest invoice for clients who approve at project level. Details disappear from the bill, while the app keeps the underlying entries available for review. |
| Each entry | Clear item-by-item evidence, with more pages and more rounding points. Useful when a client requires itemization. |
| Day | Helps clients reconcile to daily records. Splitting a midnight-spanning entry by day adds allocation rules and may produce different totals. |

**Arithmetic.** `roundHalfUp(n, d)` rounds the nonnegative integer ratio `n/d` to the nearest integer, with ties upwards. Use `bigint` for intermediate products and checked safe integers for persisted fields.

```text
hoursHundredths = roundHalfUp(sum(entrySeconds) * 100, 3600)
lineMinor       = roundHalfUp(hoursHundredths * hourlyRateMinor, 100)
subtotalMinor   = sum(lineMinor)
```

Render `hoursHundredths` to exactly two decimal places. Manual hours edits supply a replacement integer in the same unit. Never split a group across rates or average its rates. For two 20-second entries at $120/hour, grouping produces `0.01 × $120 = $1.20`. Itemizing produces two `0.01 × $120` lines and $2.40. The grouping control must update totals before approval, and it must be clear that grouping can change the amount. Surface positive-duration lines that round to `0.00` hours before issue so the freelancer can group them, exclude them, or knowingly bill them at zero. Exclude 6- and 15-minute increments from v1. They add per-entry versus per-invoice and minimum-charge decisions beyond the required display precision.

**Test.** Cover 17, 18 and 19 seconds, an exact half-cent, mixed historical rates in one project, tiny entries, overrides, large integer products, and deterministic order after reload. Extract the PDF line values and verify that an independent decimal calculator reproduces every line and subtotal.

## C. Overdue and the status machine

```text
draft ──issue──▶ issued ──record full settlement──▶ paid
                   ▲                                 │
                   └────── undo erroneous mark ───────┘
issued ──confirmed cancellation──▶ void
draft  ──delete──▶ removed
```

Derive **Overdue** when status is `issued`, total is positive and today is strictly later than the due date. Store issue and due dates as validated `YYYY-MM-DD` values and snapshot the business’s IANA timezone. Compute “today” in that timezone. An invoice is payable through its due date and becomes overdue at the next local midnight. Re-evaluate on view, on app resume and while a history view is open across that boundary. Use **Issued** in the app, since it cannot observe client delivery. Paid and overdue badges belong in history and do not change the original PDF.

A stored overdue state or nightly job can leave stale badges after sleep and races with payment changes. Test the due date itself, midnight on the next day, DST boundaries, a device in another timezone, reopening after a month, undoing payment on an overdue invoice and a zero-total invoice.

## D. Tax, discount and currency

**One optional, tax-exclusive rate** applied to the entire discounted subtotal. Store a label such as `VAT` or `GST` and an integer rate in basis points. An explicit zero rate can appear with its label. Offer one invoice-wide discount, either a percentage or fixed money amount, with the type chosen in a single control. All lines, including expenses, share the same tax treatment in v1. When a bill needs mixed treatments, inclusive prices or a different mandated calculation, it needs a different invoice workflow. Multiple tax rates and line-by-line allocations would turn one optional field into a tax model.

```text
discountMinor = fixedMinor or roundHalfUp(subtotalMinor * discountBps, 10000)
taxableMinor  = subtotalMinor - discountMinor
taxMinor      = roundHalfUp(taxableMinor * taxBps, 10000)
totalMinor    = taxableMinor + taxMinor
```

Validate that discount is between zero and subtotal, and that tax and discount percentages are between 0 and 100%. For a $120.00 subtotal, 10% discount and 20% VAT, display $12.00 discount, $108.00 taxable subtotal, $21.60 VAT and $129.60 total. A fully discounted invoice can show **No payment due**. Avoid negative invoice totals as a substitute for a credit note.

**One business currency in v1**, chosen before the first priced record. Snapshot the ISO currency code and minor-unit exponent on rates and invoices. “Minor units” applies to zero-decimal JPY and three-decimal currencies as well as cents. Prevent changing the business currency after priced records exist because a settings change cannot decide what the old amounts meant. If multiple currencies become a priority, prefer a client default with an explicit invoice currency derived from matching entry rates. A currency dropdown that simply relabels the amounts would turn, for example, USD 100 of work into EUR 100.

**Test.** Cover no tax, explicitly zero tax, fixed and percentage discounts, a full discount, a discount greater than subtotal, a tax half-unit, and JPY/USD/three-decimal formatting. Confirm that changing defaults cannot change a draft without review or change issued records at all.

## E. Invoice numbering and restore

Use `INV-000001` by default. Offer an editable prefix with a fixed separator and an editable starting or next sequence. Canonicalize the prefix to a short uppercase ASCII identifier and treat padding as a minimum width. Use a single increasing counter across prefix edits, no automatic year resets, and a unique IndexedDB index on the canonical full number. Keep a high-water mark that includes voids. Allow the user to skip ahead, for example when moving from an existing invoicing tool. Record deliberate advances in settings history. Gapless numbering would require reconciling external records and is a different promise from assigning unique sequential numbers. [HMRC invoice numbering guidance](https://www.gov.uk/guidance/record-keeping-for-vat-notice-70021) · [EU VAT Directive, Article 226](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02006L0112-20250414)

Read and advance the counter inside the issue transaction, alongside the unique-number insert and entry checks. A failed issue consumes nothing. Deleting a draft leaves no gap. Voiding leaves a visible numbered record. A network failure or download retry after issue never causes a new allocation.

Back up invoice snapshots and original PDFs, entries, locks, activity and numbering settings in one consistent export. Validate the entire backup before any live replacement. Reject duplicate numbers, invalid snapshots, broken active references and counter rollback against known local history. Calculate the next safe sequence above the highest issued or void sequence and honor any larger saved next value. Support full restore first. Defer merging independent invoice histories, which can collide by both invoice number and entry ID.

An older backup restored to an empty browser may omit issued invoices and their claims. Keep restored invoicing read-only until the user confirms whether anything was issued since the backup. If it was, require a newer backup or reconciliation against the original invoices and time records before enabling issue. Changing prefix alone only addresses the number collision. Test old and current backups, import of a void chain, absent and orphaned locks, a manipulated counter, simultaneous issue during restore, and restoration of the archived PDF. Label the backup with its export time and most recent issued number to help reconciliation.

## F. PDF generation

### Library comparison

Sizes below are public **minified + gzipped** estimates as checked on December 13, 2026. Package estimates, standalone distributions and Vite worker output can differ. Where only a package-level figure or an older version was available, it is labelled accordingly. Font files are extra. I verified the documentation and release records on the web. I did not build or benchmark the bundles in this environment.

| Option | Published gzip size, maintenance and licence | Invoice output |
|---|---|---|
| **pdfmake** | **307.2 kB** package estimate, with the bundle page leaving the measured version unspecified. **0.3.16**, released December 2026, is the version to spike. MIT. Default Roboto VFS is a separate asset. [Bundlephobia](https://bundlephobia.com/package/pdfmake) · [Changelog](https://github.com/bpampuch/pdfmake/blob/master/CHANGELOG.md) · [Browser setup](https://pdfmake.github.io/docs/0.3/getting-started/client-side/) | Selectable text, embedded fonts, column widths, repeated table headers, wrapping and page-count footers. A single document definition handles most of the layout. Custom fonts extend script coverage. Bidirectional layout and extraction still require real fixtures. [Tables](https://pdfmake.github.io/docs/document-definition-object/tables/) · [Footers](https://pdfmake.github.io/docs/0.3/document-definition-object/headers-footers/) · [RTL discussion](https://github.com/bpampuch/pdfmake/issues/1496) |
| **jsPDF + AutoTable** | **126.7 kB** for jsPDF 4.2.1 and **9.4 kB** for AutoTable’s package estimate, about **136 kB** added together. Measure the actual import graph. Both MIT, with maintained release lines. AutoTable 5.0.9 supports jsPDF 4. [jsPDF size](https://bundlephobia.com/package/jspdf) · [AutoTable size](https://bundlephobia.com/package/jspdf-autotable) · [AutoTable versions](https://www.npmjs.com/package/jspdf-autotable?activeTab=versions) | Selectable text via direct text and table APIs. AutoTable repeats headers and handles multiline rows. TTF embedding gives non-Latin glyph coverage where the font supports it. Verify complex shaping. The totals block, payment text and footer need more layout code. Strong fallback if pdfmake’s worker footprint is too high. [jsPDF fonts](https://github.com/parallax/jsPDF#use-of-unicode-characters--utf-8) · [AutoTable API](https://github.com/simonbengtsson/jsPDF-AutoTable) |
| **pdf-lib** | **173.3 kB** at 1.17.1, plus **334 kB** for the standalone `@pdf-lib/fontkit` package estimate if using custom fonts. MIT. Latest published core release I found is from 2021. [Core size](https://bundlephobia.com/package/pdf-lib@1.17.1) · [Fontkit size](https://bundlephobia.com/package/@pdf-lib/fontkit) · [Releases](https://github.com/Hopding/pdf-lib/releases) | Selectable text and custom embedding through fontkit. Excellent for editing or filling existing PDFs. Creating a variable-length invoice means owning row measurement, page breaks, header repetition and totals placement. Font embedding alone leaves bidi and text extraction to verify. [pdf-lib font embedding](https://github.com/Hopding/pdf-lib#embed-font-and-measure-text) |
| **`@react-pdf/renderer`** | **446.8 kB** package estimate. The upstream changelog reaches 4.9.2. MIT. Budget React and font assets separately when measuring a Svelte build. [Size](https://bundlephobia.com/package/@react-pdf/renderer) · [Changelog](https://github.com/diegomura/react-pdf/blob/master/packages/renderer/CHANGELOG.md) | Can run inside a Svelte app by installing React and constructing React elements with `createElement`, with no need to mount a React UI or use JSX. The renderer still requires React. It provides selectable text, registered fonts, wrapping and fixed repeated elements. Table columns and repeated headers require custom composition. [Renderer package](https://github.com/diegomura/react-pdf/blob/master/packages/renderer/package.json) · [Pagination](https://react-pdf.org/docs/v4/advanced) · [Fonts](https://github.com/diegomura/react-pdf-site/blob/master/docs/fonts.md) |
| **PDFKit** | **207.4 kB** package estimate at 0.20.2. **0.21.0** shipped in November 2026. A current standalone-browser gzip figure was unavailable. The standalone build includes extra font data. MIT. [Size](https://bundlephobia.com/package/pdfkit) · [Changelog](https://github.com/foliojs/pdfkit/blob/master/CHANGELOG.md?plain=1) · [Browser build notes](https://github.com/foliojs/pdfkit/releases) | Selectable text, embedded fonts and fontkit glyph layout. Version 0.21.0 adds repeating table header rows. Direct drawing and browser output give control, with more manual page composition than pdfmake. [PDFKit](https://github.com/foliojs/pdfkit) · [Tables](https://pdfkit.org/docs/table.html) |
| **html2pdf.js / html2canvas** | A public indexed estimate for html2pdf.js 0.14.0 showed **257.83 KiB**, but the live size field was unavailable, so treat the figure as provisional. Standalone html2canvas 1.4.1 is **45.43 KiB**. Both MIT. html2pdf.js last released in January 2026 and html2canvas in January 2022. [html2pdf.js size and metadata](https://javascriptlibraries.com/package/html2pdf.js) · [html2canvas size and metadata](https://javascriptlibraries.com/package/html2canvas) · [html2pdf.js releases](https://github.com/eKoopmans/html2pdf.js/releases) | Reject. It renders page content as images, so invoice text cannot be selected or searched. Browser font rendering can make a script look correct on the canvas while discarding the text itself. Page breaks and repeated headers are fragile, and sufficiently tall canvases can export blank. [Documented rendering limits](https://github.com/eKoopmans/html2pdf.js#known-issues) |
| **Print CSS + `window.print()`** | **0 kB** library code, plus print CSS and any web fonts. Browser-maintained. No additional package licence. [Print CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing) | Browser PDF output normally preserves text and benefits from browser shaping and fallback fonts. `@page` and table headers can provide a good result, but browser and print settings affect page size, margins, headers and pagination. The dialog blocks while open and offers no app-controlled PDF Blob. [Page rules](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40page) · [`window.print()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/print) |

### Implementation and release checks

Use **pdfmake 0.3.16** as the first implementation candidate. It earns its dependency through pagination, embeddable fonts and dynamic page footers. Use locally packaged, licensed font files only. Load regular and semibold faces when the worker first needs them, and include licence notices. Qualify extended Latin, Greek and Cyrillic in the first font set. Add further script fonts where the targeted release needs them, loaded on demand. Explicitly test glyph coverage, mixed-direction ordering and copy/paste with Arabic, Hebrew and CJK fixtures before claiming support. Preflight should identify offending fields if a document uses an unqualified script or missing glyph. An invoice with a corrupted name or payment reference should never pass silently.

Create the Vite module worker only on PDF preview or export. Import the pdfmake browser adapter inside it, return a Blob or transferable bytes, and keep download and Blob URL handling on the UI thread. Prove the pinned browser build can generate with local fonts in a worker before committing to the dependency. If it fails the compatibility or performance spike, use the jsPDF + AutoTable data API in the same worker boundary. A main-thread import is excluded from the normal export path. [Vite workers](https://vite.dev/guide/features.html#web-workers) · [pdfmake browser methods](https://pdfmake.github.io/docs/0.3/getting-started/client-side/methods/)

Use a shared document projection for the Svelte preview and worker. It owns all labels, formatted numeric text, dates, line order and document settings. Neither renderer calculates money. An optional **Preview PDF** opens the generated Blob to show exact page breaks. Omit a dedicated print stylesheet in v1. The PDF viewer can print the same artifact the client receives.

```ts
function toInvoiceDocument(invoice: Readonly<Invoice>): InvoiceDocument

// InvoiceDocument is structured-cloneable and contains formatted text,
// ordered rows, totals, parties, document labels, page size and template version.
function generateInvoicePdf(document: Readonly<InvoiceDocument>): Promise<Blob>
```

Generate from the committed snapshot after issue. Archive the first successfully generated original PDF under the invoice ID, with an atomic first-write-wins check across tabs, then download it. Re-download serves those same bytes, including after restore. A failed render or archive write leaves the issued snapshot available for retry. Paid and overdue states do not alter the original file. A void copy is a separately rendered document with a visible void mark and the original financial figures.

**Release checks.** Compare the HTML preview with extracted PDF text and review actual page images on A4 and Letter. Use one-page and 100-row fixtures, a row longer than a page, long unbroken references, fractional rates, address blocks, and every supported script. Check every line appears once, table headers repeat, the footer count is right, and the total and payment destination survive wrapping. Compare invoice-open and first-export transfer sizes from a production Vite build, including fonts, and verify no renderer assets load with the timer route. On supported desktop and mobile engines, start multiple timers, export a long invoice cold and warm, and interact with start, pause and stop during export. Compare against a no-export performance trace and confirm no PDF-attributable long tasks on the main thread. Check timestamp-derived elapsed accuracy after a background/resume cycle and verify download and retry behavior when offline with app assets available.

## G. Document layout

| Area | Specification |
|---|---|
| Paper | Portrait **A4** by default, **US Letter** for a US/Canada setup. Offer a profile setting and draft override. Freeze the selected size at issue. Use 42 pt side and top margins, and 48 pt at the bottom for the footer. |
| Header | **Invoice** at 28 pt semibold, with official number, issue date and due date in a right-aligned metadata block at 10 pt. Use the issuer name at 13 pt semibold. Display an unambiguous date such as `13 Dec 2026`. Show the currency code near the totals. |
| Parties | Seller name, address and contact information on the left. **Bill to**, client name and billing address on the right. Keep postal line breaks and show an optional registration or tax ID when supplied. Print the service period when present. |
| Table | **Description**, **Hours**, **Hourly Rate**, **Amount**. Give Description the remaining width after numeric columns of 56, 90 and 90 pt. Right-align numbers, use tabular figures where available, and reserve room for the configured currency precision. Use 10–10.5 pt body text, 9.5 pt semibold headers, and 7 pt vertical padding. Flat fees and expenses show a dash in Hours and Hourly Rate. Repeat headers and prefer keeping each row together when it fits on a fresh page. Allow a very tall description to continue, with its numeric values appearing once. |
| Totals | Right-aligned block about 225 pt wide. Show subtotal, optional discount, taxable subtotal when relevant, optional labelled tax and a 16 pt semibold grand total. Keep the block together. Use the same alignment as the Amount column. |
| Payment | A **Payment instructions** block in 10 pt type after the totals, with the reference or account details the client needs to pay. Allow wrapping and selectable text. Keep the label with its first line. |
| Footer | 8.5–9 pt, invoice number on the left and **Page N of M** on the right. On continuation pages use a compact header with the invoice number. Use near-black text, one restrained accent and light rules that remain legible in grayscale. |

Avoid clipping a long address, a large total or a bank reference. Use a short, sanitized filename such as `Invoice-INV-000042.pdf`. Review screenshots of a short invoice and a continuation page with a design engineer before approving the template.

## Minimal TypeScript model

```ts
type LocalDate = string // Validated YYYY-MM-DD.
type Minor = number     // Nonnegative safe integer.

type Party = {
  name: string
  addressLines: string[]
  contact?: string
  taxId?: string
}

type Currency = { code: string; minorUnitDigits: number }
type PaperSize = 'A4' | 'LETTER'

type Issuer = Party & { paymentInstructions: string }

type BusinessProfile = Issuer & {
  currency: Currency
  locale: string
  timeZone: string
  paperSize: PaperSize
  invoicePrefix: string
  nextSequence: number
}

type InvoiceLine =
  | {
      kind: 'time'
      description: string
      projectId: string
      entryIds: string[]
      trackedSeconds: number
      hoursHundredths: number
      hourlyRateMinor: Minor
      amountMinor: Minor
    }
  | {
      kind: 'fixed'
      description: string
      amountMinor: Minor
    }

type Discount =
  | { kind: 'percent'; bps: number }
  | { kind: 'fixed'; amountMinor: Minor }

type IdentifiedInvoice = {
  number: string
  sequence: number
  issuedAt: string
}

type InvoiceState =
  | { status: 'draft' }
  | (IdentifiedInvoice & { status: 'issued' })
  | (IdentifiedInvoice & { status: 'paid'; paidOn: LocalDate })
  | (IdentifiedInvoice & {
      status: 'void'
      voidedAt: string
      reason: string
      externalReference?: string
    })

type Invoice = InvoiceState & {
  id: string
  revision: number
  clientId: string
  replacesInvoiceId?: string
  issuer: Issuer
  client: Party
  issueDate: LocalDate
  dueDate: LocalDate
  servicePeriod?: { from: LocalDate; through: LocalDate }
  document: {
    currency: Currency
    locale: string
    timeZone: string
    paperSize: PaperSize
    templateVersion: number
  }
  lines: InvoiceLine[]
  tax?: { label: string; bps: number }
  discount?: Discount
  totals: {
    subtotalMinor: Minor
    discountMinor: Minor
    taxMinor: Minor
    totalMinor: Minor
  }
}
```

The time-entry store has one optional `invoiceId`. Put the original PDF and a small append-only lifecycle activity record in stores keyed by invoice ID. Validate imported data at runtime. Draft totals are recalculated by the billing function, and the issued totals are frozen with the invoice payload. Reject a restore if the frozen totals disagree with the stored arithmetic rules for that document version.

## Ten highest-priority failure modes

| Rank | Failure | Mitigation |
|---:|---|---|
| 1 | Two tabs bill overlapping entries. | Claim inside overlapping IndexedDB write transactions. Revalidate membership and reject partial claims. |
| 2 | A client pays the original and its replacement. | Require cancellation confirmation, preserve and link both numbers, and block direct paid void. |
| 3 | An old backup brings billed work back as unbilled or repeats an invoice number. | Restore snapshots, locks and numbering together. Require reconciliation when the backup may predate issued work. |
| 4 | Client, business address or payment instructions are wrong. | Review the full payer and payee details before issue, then freeze the approved values. |
| 5 | A rate or currency silently changes the charge. | Use historical rates, split mixed-rate groups and validate currency before claiming. |
| 6 | The visible figures cannot be re-added. | Use integer arithmetic and derive each amount from the displayed hours and rate. Test the extracted PDF with independent arithmetic. |
| 7 | Tax or discount is applied on the wrong base. | Use a single explicit formula and render the taxable subtotal when relevant. Keep mixed treatments outside v1. |
| 8 | An edited hours value leaves a remainder the freelancer expects to bill later. | Show tracked and billed hours side by side and explain the whole-entry claim before saving. |
| 9 | Export loses a row, corrupts a name or clips a payment reference. | Qualify fonts and text extraction, test long documents, and archive the exact original PDF. |
| 10 | Export freezes timer controls or a retry issues a second invoice. | Isolate PDF generation in the worker, commit issuance before export, and retry by invoice ID. |