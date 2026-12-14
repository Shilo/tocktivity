# Brainstorm: Settings, the sender block, and where every option lives

Lens: Settings, the sender's details on invoices, and the home of every existing option.
Author: product design brainstorm (Opus 5.5), 2026-12-14. Nothing in the app was changed for this note.

Read for it: `PRODUCT.md`, `DESIGN.md`, `docs/decisions.md` (D3, D4, D8, D9, D10, D11), `src/routes/Settings.svelte`,
`src/lib/domain/types.ts`, `src/lib/domain/invoice.ts` (`buildSnapshot`, `toInvoiceDocument`), `src/lib/pdf/definition.ts`,
`src/components/InvoicePaper.svelte`, `src/components/invoice/InvoiceBuilder.svelte` and `InvoiceView.svelte`,
`src/components/ClientPanel.svelte`, `src/lib/db/schema.ts`, the settings parts of `src/lib/db/repo.ts`
(`saveSettings`, `setNextSequence`, `issueInvoice`) and `src/lib/db/backup.ts` (`business()`, `settings()`, `snapshot()`),
`src/App.svelte` (backup reminder), and the screenshots `docs/design/final/shots/settings*.png` and `invoice-*.png`.
`docs/research/app-feel-survey.md` and `app-feel-klocked-pomofocus.md` did not exist when this was written, so they are
not reconciled here. A brief look at klocked.app confirmed what we already knew: it asks for almost nothing (no account,
a theme picker, a licence key). Pomofocus keeps its settings in a modal over the timer. That is the bar.

---

## The short version

- **Settings shrinks to one screen with three visible things:** a backup line, your name plus a free multi-line block
  under it, and the theme. The rest sits behind four labelled disclosures, and each one shows its current value
  while closed.
- **Sender model: "Name" plus one free "Under your name" block (option b), stored in the fields that already exist.**
  `name` stays `name`. The free block is written to `address`, and `contactName` and `email` are emptied in the same
  patch. Nothing about the schema, the backup format, the snapshots or the PDF renderer changes. v1 backups restore
  unchanged, and older app versions can still restore new backups.
- **The invoice options move to the draft:** due terms, tax, note, paper size and numbering get asked about on the
  draft or in the Issue dialog. Choosing one there can update the default in one visible gesture. Settings keeps
  them only so they can be found.
- **Everything saves as you go.** There is one confirm: changing currency when it would rescale rates, because that
  rounds money and cannot be undone by switching back.
- **Settings becomes a sheet over the current screen, not a page,** so you can watch the draft invoice behind it change.
- **Backup stays at the top, never inside a disclosure.** The reminder banner's button downloads the backup itself
  instead of sending you to Settings.

---

## 1. Inventory: every setting and sender field

Who needs it: **S** = solo freelancer with no company (the owner), **B** = registered business, **T** = charges tax / VAT.
Frequency is how often a person who has finished setting up touches it.

| # | Setting (today's label) | What it does (in code) | Needed by | How often | Verdict | Why |
|---|---|---|---|---|---|---|
| 1 | **Business name** (`business.name`) | Bold accent line at the top of the invoice. PDF author and footer-left. **Issuing is refused without it** (`issueInvoice`). | S B T | Once | **Show by default**, renamed **Name** | It is the only required sender field. For a freelancer, "business name" and their own name are the same thing, so the label should not suggest they need a company. It is also asked for **in context** in the Issue dialog when empty (§4). |
| 2 | **Line under your name** (`business.contactName`) | Second line in ink, printed only if it differs from the name. | Some S, B | Once | **Remove as a field**: merged into the free block | This is the field the owner found awkward. A company puts the person's name here and a freelancer puts a tagline. Both are just "lines under the name". |
| 3 | **Email** (`business.email`) | Printed after the address, with a small gap. Nothing else reads it: no mailto, no validation beyond `type=email`. | S B T | Once | **Remove as a field**: merged into the free block | Nothing uses it as structured data, so it is just one more line. |
| 4 | **Address** (`business.address`) | Muted lines under the name. Already multi-line. | B, many S | Once | **Becomes the free block** ("Under your name") | It is already the multi-line field the owner asked for. It just gets a better label and takes in #2 and #3. |
| 5 | **Tax ID** (`business.taxId`) | PDF: in the **footer of every page**, "Name · Tax ID X". Paper preview: in the header block (see the mismatch in §6). | B, T | Once, or never | **Disclose**: "Tax or VAT number" | The owner does not use it. Those who do are legally obliged to print it, and the footer is the conventional place for it on multi-page invoices. It stays a separate field so it keeps its printed label and placement. Folding it into the free block was considered and rejected (§2). |
| 6 | **Payment instructions** (`business.paymentInstructions`) | Block directly under the totals, labelled "Payment instructions". Frozen into the snapshot. | Most S B T | Once | **Disclose** in Settings as "How you get paid". **Also move into context**: an "Add how you get paid" ghost under the total on a draft. | The owner is "not sure how I want the invoice to look". The way to find out is to try it on the paper. The ghost is draft-only and never printed. |
| 7 | **Currency** | Formats all money. **Locked once any invoice exists** (drafts count: `saveSettings` counts the `invoices` store). Changing it **rescales every stored rate** when the decimal places differ (`rescaleMinor`, half-up, so USD→JPY→USD turns 85.50 into 86.00). | All | Once, before the first invoice | **Decide automatically** (already guessed from the locale). **Disclose** under "Invoice defaults". **Confirm in context** on the first invoice (§4). | It is a once-in-a-lifetime decision that matters only until the first invoice. Afterwards it is a read-only fact. |
| 8 | **Paper size** | A4 or Letter. Guessed from the region. Frozen into the snapshot at issue. | All | Once | **Decide automatically. Move into context**: an A4 · Letter switch under the draft preview. **Disclose** in Settings. | The preview shows the page's shape, so the choice explains itself there. In a list of settings it is a mystery. |
| 9 | **Number prefix** (`invoicePrefix`, default `INV-`) | Number format. | All | Rarely (yearly prefixes, migrating from another tool) | **Decide automatically. Move into context** (Issue dialog, "Change"). **Disclose** in Settings. | It only matters when an invoice is about to get a number. |
| 10 | **Next number** (`setNextSequence`) | Next sequence. The repository refuses anything at or below the highest number already used. | Migrating users | Once | Same as #9 | Same as #9. The repository guard makes it safe to save as you go (§3). |
| 11 | *(no UI)* `invoicePadding` (4) | Zero padding: `INV-0004`. | Nobody asks | Never | **Decide automatically**: keep it hidden | Exposing it adds a control that a prefix plus a starting number already covers. |
| 12 | **Payment due after (days)** (`dueDays`) | Due date of new drafts. Also the "Set due N days after" link. | All | Rarely | **Move into context**: due-term chips on the draft remember the last choice. **Disclose** in Settings. | People think "net 14" while writing the invoice, not while setting up. |
| 13 | **Add tax to new invoices** + name + rate (`defaultTax`) | Pre-fills tax on new drafts. | T only | Once | **Move into context**: "Add tax" on the draft, with "Add to new invoices too". **Disclose** in Settings. | Two thirds of the people we are designing for never charge tax. A tax checkbox on arrival tells them the app is for someone else. |
| 14 | **Default notes** (`defaultNotes`) | Pre-fills the note on new drafts. | Some | Once | **Move into context**: "Use on new invoices" beside the draft note. **Disclose** in Settings. | It is a remembered note, so it should be remembered where it is written. |
| 15 | **Theme** | System, Light or Dark. | All | Once (the owner tests in dark) | **Show by default** | It is often the first thing people open Settings for, it is one row, and it is part of the "feel". |
| 16 | **Show seconds on running timers** (`showSeconds`) | Hides `:ss` on running timers only. History always shows quiet seconds (D11). | Some | Once | **Disclose** under "More" | Real but minor. Hiding it costs nothing. |
| 17 | **Press N to start a timer** (`shortcuts`) | Turns the single-key shortcut on or off. | Keyboard and speech users | Rarely | **Disclose** under "More". **Do not remove.** | WCAG 2.2 SC 2.1.4 (Character Key Shortcuts) requires a way to turn off a one-character shortcut. That is why this toggle exists. |
| 18 | **Weeks start on** (`weekStart`) | History week grouping. Guessed from the locale. | Some | Once | **Decide automatically. Disclose** under "More" | The guess is right for most people. |
| 19 | *(no UI)* `locale` | Number and date formats. Frozen into snapshots. | All | Never | **Decide automatically**: keep it without UI | Adding a locale picker would be gold-plating. |
| 20 | **Storage permission** (`persisted` + "Ask the browser now") | Whether the browser promised not to evict the data (D3). | All | Once | **Show by default only when it is not granted** (one line plus a link). Otherwise it is silent. | When granted, it is reassurance nobody needs to read. When refused, it is a real risk and stays visible. |
| 21 | **Last backup** + **Download backup** | The only copy that survives a cleared browser (D4). | All | Weekly | **Show by default, at the top** | It is the safety net of a local-only app. It is never disclosed (§6). |
| 22 | **Restore from a backup…** | Replaces all data after a preview and an automatic safety copy (D4). | All, in a crisis | Almost never | **Show by default**, as a quiet secondary button next to Download | When someone needs it, they need it right away and under stress. It must not depend on finding a disclosure. |
| 23 | **About** (version) | Shows `APP_VERSION`. | Support | Never | **Remove the section.** Keep a one-line footer, "Tocktivity 1.0.0". | A heading and section for one number is text density. |

**Draft-only options** (not Settings today, but part of the "where does it live" question): issue date, due date,
discount, tax, note, other charges and line grouping all stay on the draft. Discount is never a default, which is
correct, since a discount is a decision about one client. §4 covers how they are presented.

**Count:** 23 items today: 10 visible inputs in two forms with two Save buttons, plus prefs, data and about. On
arrival the proposal shows **2 inputs, 1 segmented control, 1 status line and 2 buttons**.

---

## 2. The sender's identity model

### What the code fixes in place

- `BusinessParty = Party & { paymentInstructions; taxId }`, where `Party = { name, contactName, email, address }`.
  **`Party` is shared with clients**, so its keys cannot be removed without touching clients and their snapshots.
- `saveSettings` merges a partial `business` patch key by key, trimming each one, inside one transaction. Settings carry
  no `rev`, so two tabs editing different keys merge cleanly.
- `buildSnapshot` copies all six business keys into every issued invoice. `toInvoiceDocument` renders issued invoices
  **only** from the snapshot.
- `backup.ts` `business()` **requires all six keys to be strings**, both for settings and for each snapshot. Its
  `settings()` rebuilds the object from known keys only, so any new key would be silently dropped on restore unless the
  validator learns it.
- Every snapshot carries `template: 1` (`TEMPLATE_VERSION`), but no renderer branches on it yet. The renderers are
  `definition.ts` and `InvoicePaper.svelte`. Because PDFs are **regenerated** from snapshots (D8), any change to how a
  renderer reads `contactName` or `address` changes how **already-issued** invoices re-render, unless it is gated on
  `template >= 2`.
- Print order today: **name** (14 pt bold accent) → **contactName** (10 pt ink, only if ≠ name) → **address lines**
  (9 pt muted, blank lines dropped by `lines()`) → **email** (9 pt muted, small gap) → **tax ID** (PDF footer on
  every page).

### (a) Keep six fields, hide four

- **What the user sees:** Business name and Email visible. "Line under your name", Address, Tax ID and Payment
  instructions behind one "More details" disclosure.
- **Paper and PDF:** unchanged.
- **Data model:** none. Zero cost.
- **Verdict: no.** It hides the form without fixing it. The owner's complaint was the *model* (business name vs. line
  under your name vs. address). Hiding the address also breaks a near-universal expectation: most freelancers do put a
  postal address or at least a city on invoices.

### (b) "Name" plus one free multi-line block (recommended)

- **What the user sees:** two fields that look like the top-left of the invoice. The first is a single line set larger,
  like the printed name. The second is an auto-growing block of as many lines as they like: a tagline, their own name
  under a company name, an address, an email, a phone number, a website, a VAT number if they prefer it there.
- **Paper and PDF:** name prints as today. Every line of the block prints as today's address lines (muted, 9 pt), in
  the order typed. **The renderers do not change.**
- **Data model:** no change. See the mapping below.

### (c) One free block whose first line is the name

- **What the user sees:** one textarea, "What prints at the top of your invoices", with the first line shown bold.
  This is the most WYSIWYG and the least form-like.
- **Paper and PDF:** the same as (b). It is stored identically: first non-empty line to `name`, the rest to `address`.
- **Data model:** the same as (b).
- **Verdict: close second, rejected for behaviour, not cost.** The name is not just the first line. It is the one
  **required** field (issue refuses without it), it is the PDF author, and it is footer-left on every page. With one
  block, "required" becomes "the first line must not be blank", which is invisible. A pasted block that starts with an
  empty line or with "INVOICE FROM" silently becomes the name. (b) can be *styled* to look like (c) (one card, no
  visible gap, the name line larger) while keeping a field the app can point at ("Add your name").

### (d) Edit the sender block directly on the invoice paper

- **What the user sees:** on a draft, clicking the From block makes it editable in place, and the change is remembered.
- **Paper and PDF:** the same storage, so the same print.
- **Data model:** depends on the meaning of "remembered".
  - *Remembered as the global sender* (the draft renders from live settings anyway): **no model change.** It is a
    second editor for the same fields.
  - *Per-invoice override*: needs a new `sender?: BusinessParty` on draft invoices. `backup.ts` `invoice()` rejects
    drafts that carry a snapshot and rebuilds records from known keys, so the validator, `buildInvoiceRecord`, the
    tests and older app versions (which would silently drop the field) all have to change. Not worth it for a solo user.
- **The problem with true in-place `contenteditable`:** the paper scales its font to `max(1.68cqw, 7px)`, so on a phone
  you would be editing 7 px text. The paper is a faithful render of the PDF, so caret UI and focus rings on it make it
  lie. And a screen reader would meet an `article` that is suddenly a form.
- **Verdict: keep (d) as the *entry point*, not as the editor.** On a draft only, the From block on the paper is a
  button ("Edit your details"). It opens the Settings sheet scrolled to "On your invoices", with the paper still
  visible beside it on desktop. This gives the owner the "shape it by looking at it" loop without a second editing
  model.

### Recommendation: (b), with (d) as an entry point

**Fields on screen**

| Label | Stored in | Control | Notes |
|---|---|---|---|
| **Name** | `business.name` | single-line input, `autocomplete="name"`, maxlength 120, set at `--t-lg` 600 | Placeholder "Your name or business". This is the only field the app ever asks for. |
| **Under your name** | `business.address` (plus the one-time fold below) | auto-growing textarea, 2 rows minimum, maxlength 600 | Placeholder over three lines: "What you do / Address / Email or phone". The placeholder disappears on focus, so a screen reader also gets `aria-describedby` → "Printed under your name. As many lines as you like." |
| *(disclosed)* **How you get paid** | `business.paymentInstructions` | textarea | Placeholder "e.g. Bank transfer · IBAN … · Please quote the invoice number". |
| *(disclosed)* **Tax or VAT number** | `business.taxId` | input, maxlength 60 | Hint: "Printed at the foot of every page." |

**Reading (lossless composition).** When Settings opens, "Under your name" shows:

```ts
const under = [
  contactName.trim() && contactName.trim() !== name.trim() ? contactName.trim() : '',  // same rule the renderers use
  address,          // verbatim, internal line breaks kept
  email.trim(),
].filter(Boolean).join('\n');
```

**Writing (the fold happens once, on the first edit).** The first time the user changes "Under your name", Settings
writes **one** patch:

```ts
repo().saveSettings({ business: { address: under, contactName: '', email: '' } });
```

That is one `readwrite` transaction (D2), so the three keys can never be half-moved. Until that first edit, storage is
untouched and existing invoices print exactly as today. After it, every word the user had is still there, in the
order it printed. The only things lost are the field boundaries, which nothing in the code uses.

**What it costs:**

- **Schema:** none. `DB_VERSION` stays 1. No upgrade step.
- **Types:** none. `BusinessParty` and `Party` keep all their keys. `contactName` and `email` simply hold `''` for new
  users. `defaultSettings` is unchanged.
- **Backups:** none. New files still carry six string keys, so v1 files restore through the current `business()`
  validator, and **files from the new version also restore into older versions.** It is forward-compatible for free.
- **Snapshots:** none. Issued invoices keep their frozen six fields and re-render byte-for-byte as before.
- **Renderers:** none required. One visible difference for users who had a tagline in "Line under your name": after
  their first edit it prints in the muted address style instead of 10 pt ink. I accept that. If the owner misses the
  emphasis, add it under **`template: 2`**: first line of the block in ink at body size, and a typed blank line kept as
  a 0.4 em gap (today `lines()` drops blank lines). Gate both on `snap.template >= 2` so template-1 invoices never
  re-render differently. That is the first real use of the `template` field that D8 reserved.
- **Repo copy:** `issueInvoice`'s message "Add your business name in Settings before issuing." becomes "Add your name
  before issuing."
- **Tests:** `definition.test.ts` ("prints the line under the business name…") stays valid because the renderer is
  unchanged. Add a Settings unit test for compose and fold, including `contactName === name` and an empty address.
- **Paper placeholder:** `InvoicePaper` prints "Your business name" when the name is empty. Change it to "Your name".

**Rejected: folding Tax ID into the block.** A VAT-registered user *can* type "VAT SE556677…" as a line, and that is
legally enough. But the footer placement on every page is the convention for multi-page invoices
(`docs/research/03` §G), and it labels the number for people who do not know what label to use. The owner asked for
tax ID to be disclosed, not dissolved. Disclosing costs one row.

**The same model for clients (`ClientPanel.svelte`).** The client form has the same problem: Name, Contact name, Email,
Billing address and Notes as four separate fields. Apply the same compose-and-fold. Show **Name**, **Colour** and
**Hourly rate** by default. Put **"Bill to"** (one multi-line block: contact, address, email, folded into `address`
with `contactName` and `email` emptied on first edit through `saveClient`) and **Notes** behind disclosures. Same
zero-migration argument: `Client` keeps its keys, and client snapshots on issued invoices are untouched. That panel is
the de-forming brainstormer's territory; this is only to keep the two "who" blocks consistent.

---

## 3. Proposed Settings

### Arrival: desktop, dark (sheet on the right, 30rem; the current screen stays visible to the left)

```
                                              ┌─────────────────────────────────────────┐
  (the screen you came from stays here,       │ Settings                            [×] │
   under a light 20% scrim, so a draft        ├─────────────────────────────────────────┤
   invoice visibly updates as you type)       │                                         │
                                              │  ● Backed up 2 days ago                 │
                                              │    [↓ Download backup]   Restore…       │
                                              │                                         │
                                              │  ON YOUR INVOICES                       │
                                              │  Name                                   │
                                              │  ┌───────────────────────────────────┐  │
                                              │  │ Mara Lindqvist                    │  │  ← --t-lg 600
                                              │  ├───────────────────────────────────┤  │
                                              │  │ Design & Development              │  │  ← one card, the
                                              │  │ 48 Harbour Lane                   │  │    two fields share
                                              │  │ Portland, OR 97209                │  │    a border, like the
                                              │  │ mara@lindqvist.example            │  │    printed block
                                              │  └───────────────────────────────────┘  │
                                              │  Under your name                ✓ Saved │
                                              │                                         │
                                              │  ›  How you get paid   Bank transfer to…│
                                              │  ›  Tax or VAT number          Not set  │
                                              │  ›  Invoice defaults  INV-0004 · USD ·  │
                                              │                       Letter · 14 days  │
                                              │                                         │
                                              │  LOOK                                   │
                                              │  Theme    ( System | Light | Dark )     │
                                              │  ›  More           Seconds · N · Sunday │
                                              │                                         │
                                              │  Tocktivity 1.0.0                       │
                                              └─────────────────────────────────────────┘
```

Dark mode first: the sheet uses `--surface` (≈ #121d25) on the dark ground. Disclosure rows are 3rem-high ruled rows
(`--rule` hairlines, the same as ledger rows). The summary value is `--ink-2`, right-aligned and truncated with an
ellipsis. The chevron rotates 90° (200 ms, `--ease`, no motion under `prefers-reduced-motion`). The backup dot is
`--ink-2` when the backup is recent and the warm alarm tone when no backup exists or it is due. It is never the only
signal: the words carry the state.

### Arrival: phone (375 × 812, full-height bottom sheet)

```
┌───────────────────────────────┐
│ Settings                  [×] │
├───────────────────────────────┤
│ ● Backed up 2 days ago        │
│ [↓ Download backup] Restore…  │
│                               │
│ ON YOUR INVOICES              │
│ Name                          │
│ ┌───────────────────────────┐ │
│ │ Mara Lindqvist            │ │
│ ├───────────────────────────┤ │
│ │ Design & Development      │ │
│ │ 48 Harbour Lane           │ │
│ │ Portland, OR 97209        │ │
│ │ mara@lindqvist.example    │ │
│ └───────────────────────────┘ │
│ Under your name               │
│ › How you get paid       Set  │
│ › Tax or VAT number  Not set  │
│ › Invoice defaults  INV-0004… │
│                               │
│ LOOK                          │
│ Theme (System|Light|Dark)     │
│ › More                        │
│ Tocktivity 1.0.0              │
└───────────────────────────────┘
```

The backup button is above the fold on a 375 × 812 phone. That is the point of putting it first.

### The disclosures, opened

```
›  How you get paid                                       ⌄
   ┌──────────────────────────────────────────────┐
   │ Bank transfer to Lindqvist Studio            │
   │ Routing 000000000 · Account 000000000        │
   │ Please quote the invoice number.             │
   └──────────────────────────────────────────────┘
   Printed under the total.

›  Tax or VAT number                                      ⌄
   [ SE556677889901                  ]
   Printed at the foot of every page.

›  Invoice defaults                                       ⌄
   Numbers     [INV-  ][0004]        Next: INV-0004
   Due         ( On receipt | 7 | 14 | 30 | ___ days )
   Tax         ( None | Add… )       → [VAT ] [20 ] %
   Note        [ Thank you!                         ]
   Paper       ( A4 | Letter )
   Currency    USD · fixed after your first invoice
               (or a <select> while no invoice exists)

›  More                                                   ⌄
   [✓] Seconds on running timers
   [✓] N starts a new timer
   Weeks start  [Sunday ▾]
```

When storage is not persisted, one line appears under the backup row: "This browser may clear it if space runs low.
**Ask to keep it**". When the browser has agreed, nothing is said.

### What saves when

Today two sections have Save and Discard buttons and the preferences save instantly. The page has to explain this to
you ("These save as soon as you change them"). **Proposal: everything saves as you go.**

| Control | Saves on | Safety argument |
|---|---|---|
| Name, Under your name, How you get paid, Tax number, Note | `change` (blur), plus a 600 ms debounce while typing | `saveSettings` takes partial `business` patches and merges them key by key in one transaction. A mid-typing save is harmless because drafts re-render and issued invoices are frozen. The "follow later changes unless mid-edit" effect becomes per-field: a field with focus is not overwritten by another tab's write. |
| Under your name (first edit only) | same | Writes `{address, contactName: '', email: ''}` as one patch (§2). |
| Theme, Seconds, N shortcut, Week start, Paper, Due chips | immediately | Already the pattern. `setPref` already reverts the control if the write fails. |
| Prefix, Next number | blur, after inline validation | `setNextSequence` refuses anything at or below the highest number used, so an invalid value is shown inline (`aria-invalid` plus a message) and is never stored. The prefix is capped at 20 characters by the repository. The "Next: INV-0004" preview updates live as you type, before saving. |
| Tax default | blur, once both name and rate are valid | Invalid → inline error, nothing stored. "None" saves `null` at once. |
| **Currency** | **a confirm, not instant** | The one control where instant save is unsafe. If any client, project or entry has a rate **and** the decimal places differ (e.g. USD → JPY), the rescale rounds half-up, so switching back does **not** restore 85.50. Confirm: "Change to JPY? Rates keep their numbers and are rounded to whole yen: 12 rates change." [Change currency] [Keep USD]. If the digits match, or no rates exist, it saves at once. Shown only while no invoice exists. |
| Restore | its existing dialog | Unchanged (preview, safety copy, generation fence). |

**Feedback:** a quiet "✓ Saved" fades in beside the field's label for 1.5 s, announced once through an
`aria-live="polite"` region (not on every keystroke). Toasts for routine saves go. A failed save keeps the typed text,
shows "Not saved. **Try again**" under the field, and uses the existing persistent error banner (D3). Instant save is
also what makes a sheet safe: with Save buttons, a stray click on the backdrop would throw away typing. Without them,
closing loses nothing.

### The words, before and after

| Where | Before | After |
|---|---|---|
| Section | "Your business" | "On your invoices" |
| Section lede | "These print on every invoice. Invoices already issued keep the details they had." | *(cut. The title says where the fields print, and an issued invoice visibly keeps its own details.)* |
| Field | "Business name" | "Name" |
| Field | "Line under your name" / "Email" / "Address" | "Under your name" (one field) |
| Placeholder | "e.g. your own name, or what you do" | "What you do / Address / Email or phone" |
| Field | "Payment instructions" + hint "Bank details or how you like to be paid." | "How you get paid" + "Printed under the total." |
| Field | "Tax ID" | "Tax or VAT number" + "Printed at the foot of every page." |
| Section | "Invoices" + "Defaults for new invoices. You can still change the terms, tax and notes on each one." | disclosure "Invoice defaults" (its summary shows the values) |
| Currency | "It can no longer change, because you have invoices in USD." | "USD · fixed after your first invoice" |
| Currency hint | "Rates keep their numbers; nothing is converted." | *(only in the confirm, where it matters)* |
| Numbering | "Number prefix" / "Next number" / "The next invoice you issue will be INV-0004." | "Numbers [INV-][0004]  Next: INV-0004" |
| Due | "Payment due after (days)" | "Due" + chips |
| Tax | "Add tax to new invoices" / "Tax name" / "Rate (%)" / "No tax. You can still add it to a single invoice." | "Tax (None \| Add…)" → "[VAT] [20] %" |
| Notes | "Default notes" + "Printed at the end of each new invoice." | "Note" (placeholder "Thank you!") |
| Section | "Preferences" + "These save as soon as you change them." | "Look" (theme) + "More" |
| Pref | "Show seconds on running timers" | "Seconds on running timers" |
| Pref | "Press N on the Timers screen to start a new timer" | "N starts a new timer" |
| Section | "Your data" + "Everything you track lives in this browser on this device. Nothing is sent anywhere, so a backup file is the only copy that survives if this browser's data is cleared or the device is lost." | "● Backed up 2 days ago" / "● Not backed up yet. Your work is only in this browser." |
| Status | "Last backup: 2 days ago, 34 changes since." | "Backed up 2 days ago · 34 changes since" (the second clause only when > 0) |
| Persist | "This browser may clear data if the device runs low on space. Keep backups. Ask the browser now" / "This browser has agreed to keep your data." / "…has not yet been asked…" | "This browser may clear it if space runs low. **Ask to keep it**" (only when not granted; nothing otherwise) |
| Button | "Restore from a backup…" | "Restore…" |
| Toasts | "Business details saved." / "Invoice settings saved." | *(cut, replaced by the inline ✓)* |
| Toast | "Backup downloaded. Keep the file somewhere other than this device." | "Backup saved. Keep a copy off this device." |
| Section | "About" / "Tocktivity version 1.0.0" | footer "Tocktivity 1.0.0" |
| Draft side panel | "Your business details and payment instructions come from Settings; the client's address from Clients." | *(cut, replaced by the clickable From and Bill-to blocks on the draft paper)* |
| Issue dialog, no name | "Add your business name first. It is printed at the top of every invoice." [Open Settings] | inline field (§4) |

The visible prose on arrival goes from about 120 words to about 15.

---

## 4. Ask at the moment it matters

The principle (PRODUCT.md, principle 3): defaults are decided for the user, and **the choice is offered where its
effect is visible**. Each place that offers a choice can also write the default, in one visible gesture. Settings
keeps a copy only so it can be found. **No new stored fields are needed**: `dueDays`, `defaultTax`, `defaultNotes`,
`paper`, `invoicePrefix` and `nextSequence` already exist, and `createDraft` already copies the defaults onto each new
draft (`repo.ts` around line 1048). A draft owns its own values afterwards.

| Option | Asked when and where | How the default is remembered |
|---|---|---|
| **Name** | (1) In the **Issue dialog** if it is empty, which replaces today's dead end ("Open Settings" throws away the moment). (2) Clicking the **From block** on a draft paper opens the Settings sheet at "On your invoices". | The dialog writes `business.name`, then issues. Copy: *"Whose name goes at the top?"* [Name ______] [Issue invoice]. These are two transactions in order. `issueInvoice` re-checks the name in its own transaction, so this is safe. |
| **Under your name, How you get paid** | On the draft paper: the From block (as above), and a dashed, draft-only ghost under the total, "**+ How you get paid**", when it is empty. It is never printed or exported. | They are sender-wide by nature, so they are always the global value. |
| **Currency** | In the **New invoice builder, first invoice only** (while there are no invoices): a quiet line above the totals, "Amounts in USD · **Change**". Change opens the currency confirm from §3. The client panel's rate field shows "USD / h". | `settings.currency`. Once the first draft exists it is locked, and both prompts disappear. |
| **Numbering** | In the **Issue dialog, always**: "It will be **INV-0004**. **Change**". Today the dialog says "It gets the next number" without saying which one. "Change" expands `[prefix][next]` inline, with the same validation as Settings. | Writes `invoicePrefix` and `setNextSequence` before issuing. The yearly "INV-2027-" switch happens right where you would think of it. |
| **Due terms** | On the draft, the two date pickers become one row: **Due ( On receipt \| 7 \| 14 \| 30 \| Pick a date )**, with the invoice date shown as text plus "Change". | Picking a chip sets this draft's `dueDate` **and** `dueDays` silently. It is visible on every new draft and low-stakes, so a "remember?" question would be ceremony. "Pick a date" changes only this draft. |
| **Tax** | On the draft: "**+ Add tax**" (closed if the draft has none). It opens `[VAT] [20] %` and a ticked checkbox, "**Add to new invoices too**". When a draft has the default tax and you remove it: link "**Stop adding VAT to new invoices**". | Writes `defaultTax`. It is explicit because tax changes money. Silent remembering would surprise the freelancer who adds VAT for one domestic client. (A per-client tax default would fit that person better, but it is a new `Client` field with a backup-validator change. Flagged, not proposed.) |
| **Discount** | On the draft: "**+ Add discount**", closed by default. | Never a default. A discount is a decision about one client. |
| **Note** | On the draft: "**+ Add a note**", closed when empty. After you type: link "**Use on new invoices**" (or "Using on new invoices ✓" when it matches the default). | Writes `defaultNotes`. |
| **Paper** | A small `A4 \| Letter` switch under the draft preview. Since drafts render from live settings, the sheet's shape changes at once, so no explanation is needed. | Writes `settings.paper` (global). It is frozen per invoice at issue, as today. |
| **Grouping** | Stays in the builder as it is. | Optional later: remember the last choice. That would be a new optional `Settings` key. `backup.ts` `settings()` must accept a missing key and copy a present one, and older versions would ignore it. Cheap, but not needed for the feel. |

With these, **a first-time user can issue a correct invoice without ever opening Settings.** Their name is asked for in
the Issue dialog, and everything else either has a sound default or sits on the paper in front of them.

---

## 5. Page or sheet?

**A sheet.** Desktop: a right-hand panel built on the existing `Dialog kind="panel"`, widened from 27rem to 30rem.
Phone: the existing full-height bottom sheet. It is opened by the gear, over whatever screen you are on.

For the sheet:
1. **It is small now.** After §3 it holds 2 fields, 4 disclosures, a theme switch and a backup row. A whole page for
   that reads as "admin area". A sheet reads as "adjust and get back to work", which is the Pomofocus pattern the
   owner pointed to.
2. **Context makes it intuitive.** Open it from a draft invoice and the paper stays visible behind a light scrim. As
   you type your name, the paper's From block changes. That one moment does more for "I'm not sure how I want the
   invoice to look" than any help text. (Keep the scrim light, about 20%, so the paper is readable. The native modal
   still makes it inert, which is correct.)
3. **It is safe to dismiss** because everything saves as you go (§3). With the current Save buttons, a sheet would be a
   data-loss trap. That is why the page form existed.
4. **The app shell stays calm.** Settings is not a destination, so it never needs a tab, and the gear already sets that
   expectation.

Against, and the answers:
- *Deep links.* The backup banner and the Issue dialog link to `#/settings`. Keep the URL. Opening the sheet pushes a
  history entry (e.g. `…?settings` on the current route), so Back closes it and a cold load of `#/settings` opens the
  sheet over Timers.
- *Restore is heavy for a light surface.* Restore already opens its own modal with a preview and an automatic safety
  copy. A native `<dialog>` stacks correctly over another modal dialog. After a restore the app reloads its data
  anyway.
- *Focus and screen readers.* Native `<dialog>` with `showModal` traps and returns focus, and Escape closes it
  (`Dialog.svelte`). The sheet's `aria-label` is "Settings". Initial focus goes to the close button, not the Name
  field, so it does not pop a phone keyboard on open.
- *Long content.* If disclosures are opened, the sheet scrolls internally. On phones the header with ✕ stays sticky.

---

## 6. Risks

**Data safety (the one that cannot go wrong).**
- Backup is the **first** row of Settings and is never inside a disclosure. Restore stays visible next to it, as a
  quiet button.
- The reminder banner (`App.svelte`) gets a **"Download backup"** button that does the backup right there, instead of
  "Back up in Settings", which costs a navigation at the exact moment the user agreed to act. "Later" stays.
- If storage is not persisted, the warning line is shown by default, not disclosed.
- The currency confirm (§3) protects against the one lossy setting.
- The Next number keeps the repository's floor (never at or below a used number). Instant save cannot weaken it,
  because validation lives in `setNextSequence`, not in the form.
- The sender fold is a single transaction. Before the fold, storage is untouched. After it, all text is preserved.
  Issued invoices are untouched because they use snapshots.
- Multi-tab: per-field instant saves merge key by key. The same field edited in two tabs is last-writer-wins, as today
  (settings have no `rev`). A field with focus is never overwritten by a re-read. The restore generation fence (D2)
  is unchanged.

**Accessibility of disclosures.**
- Use native `<details>` / `<summary>`. Keyboard and expanded state come free, and Chromium's find-in-page opens a
  closed `<details>` to reveal a match, so "where is tax?" still works with Ctrl+F.
- **No heading or interactive element inside `<summary>`**: it flattens or breaks the button role in some screen
  readers. Section titles ("On your invoices", "Look") are real `h2`s outside the disclosures.
- The summary text includes the current value ("Tax or VAT number, Not set"), so a closed row is informative and nobody
  has to open it to check.
- An error inside a closed disclosure (e.g. a Next number entered in the Issue dialog that conflicts) opens it, focuses
  the field and links the message with `aria-describedby`. Never hide an invalid field.
- Rows are at least 44 px high (`--hit`). Chevrons are decorative (`aria-hidden`). Expand animation only without
  `prefers-reduced-motion`.
- "✓ Saved" is announced once through one shared polite live region, not per field and not per keystroke.
- The draft paper's From block becomes a `<button>` only on drafts, with the accessible name "Edit your details".
  Issued invoices render the same paper with no controls, so the PDF and the preview still match.

**Discoverability.**
- Tax ID behind a disclosure: the row label is visible and says "Tax or VAT number", which is the word people search
  for. The summary says "Not set".
- Defaults moved to the draft: Settings keeps a copy of each, so "where do I change the thank-you note?" has two answers
  and both work.
- "Under your name" as a catch-all: the three-line placeholder demonstrates the use, and the paper beside it confirms
  it. A user who wants the old tagline emphasis gets it under template 2 (§2), never retroactively.

**Found while reading (fix with this work).**
- **The paper preview and the PDF disagree about the tax ID.** `InvoicePaper.svelte` prints "Tax ID: …" in the From
  block (header). `definition.ts` prints it only in the page footer ("Name · Tax ID …"). The paper has no footer. The
  last commit's aim ("make the invoice page match the PDF") is therefore not met for anyone with a tax ID. Give the
  paper a footer line that matches the PDF and drop the header line.
- The Issue dialog does not show the number the invoice will receive (§4 fixes this).
- Any future renderer change that reads `address` or `contactName` differently must branch on `snapshot.template`,
  or issued invoices will re-render differently from the copy the client received.
