<script lang="ts">
  /*
    One invoice, and the page is the object. A draft has a short outline beside the page (under it in a narrow
    pane): dates, lines, and whatever has been added. Figures are changed where they stand and every change is
    saved as it is made, so there is never an unsaved form. What a draft does not have (a charge, a discount,
    tax, a note) is a closed "+" until it is wanted. An issued invoice is fixed: it has the page, and a few
    actions in the tool row.
  */
  import { tick } from 'svelte';
  import PaperTray from './PaperTray.svelte';
  import BlockEdit from './BlockEdit.svelte';
  import Dialog from '../Dialog.svelte';
  import Icon from '../Icon.svelte';
  import InlineEdit from '../InlineEdit.svelte';
  import Menu from '../Menu.svelte';
  import { app, clientOf, describe, newId, refresh, repo, run } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { addDays, daysBetween, toLocalDate } from '$lib/domain/dates';
  import { clientParty, displayStatus, toInvoiceDocument } from '$lib/domain/invoice';
  import { currencyDigits, decimalString, formatHours, formatMoney, parseMoneyInput } from '$lib/domain/money';
  import type { ChargeInput, DraftPatch, Grouping, Invoice, Paper, Result, Tax, TimeLine, VoidMode } from '$lib/domain/types';

  let { id }: { id: string } = $props();

  let invoice = $state.raw<Invoice | null>(null);
  let missing = $state(false);
  let problem = $state('');
  let working = $state(false);
  let confirmIssue = $state(false);
  let confirmVoid = $state(false);
  let confirmDelete = $state(false);
  let askPaidOn = $state(false);
  let voidMode = $state<'release' | 'write-off' | 'replace'>('replace');
  let paidOn = $state(toLocalDate(Date.now()));
  let pdfBusy = $state(false);

  /** The one "+" that is open for typing, if any. Nothing is stored until it holds a value. */
  let adding = $state<null | 'charge' | 'discount' | 'tax' | 'note' | 'pay'>(null);
  let adderProblem = $state('');
  let chargeText = $state('');
  let chargeAmount = $state('');
  let discountText = $state('');
  let discountKind = $state<'percent' | 'fixed'>('percent');
  let taxLabel = $state('');
  let taxPct = $state('');
  /** A due date picked by hand, not one of the usual terms. */
  let customDue = $state(false);
  /** A default was just taken off this draft; offer to stop adding it to new invoices too. */
  let droppedTax = $state<Tax | null>(null);
  let droppedNote = $state(false);
  let regroupTo = $state<Grouping | null>(null);
  let adders = $state<HTMLElement>();

  const settings = $derived(app.settings!);
  const today = $derived(toLocalDate(clock.now));

  // Only the newest read may land, and a write that has committed outranks any read started before it.
  let loadSeq = 0;
  $effect(() => {
    void app.version;
    const token = ++loadSeq;
    repo()
      .getInvoice(id)
      .then(
        (inv) => {
          if (token !== loadSeq) return;
          invoice = inv ?? null;
          missing = !inv;
        },
        () => {
          if (token === loadSeq) problem = 'This invoice could not be read from the browser\'s storage. Reload the page.';
        },
      );
  });

  const client = $derived(invoice ? clientOf(invoice.clientId) : undefined);
  const clientName = $derived(invoice?.snapshot?.client.name ?? client?.name ?? 'Unknown client');
  const isDraft = $derived(invoice?.status === 'draft');
  const shown = $derived(invoice ? displayStatus(invoice, today) : 'draft');
  const doc = $derived.by(() => {
    if (!invoice) return null;
    if (invoice.status !== 'draft') return toInvoiceDocument(invoice);
    return client ? toInvoiceDocument(invoice, { settings, client: clientParty(client) }) : null;
  });
  const currency = $derived(invoice?.snapshot?.currency ?? settings.currency);
  const digits = $derived(invoice?.snapshot?.currencyDigits ?? currencyDigits(settings.currency));
  const locale = $derived(invoice?.snapshot?.locale ?? settings.locale);
  const money = (m: number): string => formatMoney(m, currency, digits, locale);
  /** In the tool row the year is printed only when it is not this one; a confirmation always prints it. */
  function showDate(d: string, full = false): string {
    const year = full || d.slice(0, 4) !== today.slice(0, 4);
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) }).format(new Date(`${d}T12:00:00`));
  }
  const timeLines = $derived(invoice ? invoice.lines.filter((l): l is TimeLine => l.kind === 'time') : []);
  const charges = $derived(invoice ? invoice.lines.filter((l) => l.kind === 'charge') : []);
  const entryCount = $derived(timeLines.reduce((n, l) => n + l.entryIds.length, 0));
  const editedCount = $derived(timeLines.filter((l) => l.edited).length);
  const overdueDays = $derived(invoice ? daysBetween(invoice.dueDate, today) : 0);
  const statusWord = $derived.by(() => {
    if (!invoice || shown === 'draft') return '';
    if (shown === 'issued') return `Due ${showDate(invoice.dueDate)}`;
    if (shown === 'overdue') return `Overdue ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`;
    if (shown === 'paid') return invoice.paidOn ? `Paid ${showDate(invoice.paidOn)}` : 'Paid';
    return 'Void';
  });

  // The invoice this one replaced, or was replaced by, named by its number.
  let related = $state.raw<{ id: string; text: string } | null>(null);
  $effect(() => {
    const other = invoice?.replacedBy ?? invoice?.replaces;
    const by = !!invoice?.replacedBy;
    if (!other) {
      related = null;
      return;
    }
    let live = true;
    void repo()
      .getInvoice(other)
      .then((inv) => {
        if (live && inv) related = { id: other, text: `${by ? 'Replaced by' : 'Replaces'} ${inv.number ?? 'a draft'}` };
      });
    return () => {
      live = false;
    };
  });

  // Draft edits are saved one after another, each against the revision the previous one produced.
  let queue: Promise<void> = Promise.resolve();
  let failures = 0;
  /** Runs one write. Resolves to null when it saved, or to the reason it did not. */
  function act(op: (inv: Invoice) => Promise<Result<Invoice>>, quiet = false): Promise<string | null> {
    const next = queue.then(async () => {
      if (!invoice) return 'This invoice is no longer here.';
      problem = '';
      const res = await op(invoice);
      if (!res.ok) {
        failures++;
        const message = describe(res.error);
        if (!quiet) problem = message;
        await refresh();
        return message;
      }
      loadSeq++;
      invoice = res.value;
      await refresh();
      return null;
    });
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }
  type Patch = DraftPatch | ((inv: Invoice) => DraftPatch);
  /** A patch given as a function is built from the invoice as it stands when its turn in the queue comes. */
  const write = (p: Patch, quiet: boolean): Promise<string | null> => act((inv) => repo().updateDraft(inv.id, inv.rev, typeof p === 'function' ? p(inv) : p), quiet);
  /** A change made from a control: a refusal is reported at the top of the outline. */
  const patch = async (p: Patch): Promise<boolean> => (await write(p, false)) === null;
  /** A change typed into a value where it stands: a refusal is reported beside that value. */
  const edit = (p: Patch): Promise<string | null> => write(p, true);

  // ------------------------------------------------------------ dates

  const term = $derived(invoice ? daysBetween(invoice.issueDate, invoice.dueDate) : 0);
  const terms = $derived([...new Set([0, 7, 14, 30, settings.dueDays])].sort((a, b) => a - b));
  const otherTerm = $derived(customDue || !terms.includes(term));

  function setIssueDate(value: string): void {
    if (!value) return;
    // The days to pay stay the same, so the due date moves with the invoice date.
    void patch((inv) => ({ issueDate: value, dueDate: addDays(value, Math.max(0, daysBetween(inv.issueDate, inv.dueDate))) }));
  }
  function setTerm(days: number): void {
    customDue = false;
    void patch((inv) => ({ dueDate: addDays(inv.issueDate, days) }));
  }

  // ------------------------------------------------------------ lines

  function saveHours(l: TimeLine, text: string): Promise<string | null> | string {
    const t = text.replace(',', '.');
    if (t === '') return edit({ lineEdits: [{ key: l.key, hundredths: null }] });
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) return 'Enter the hours as a number, for example 2.50.';
    const hundredths = Math.round(n * 100);
    return edit({ lineEdits: [{ key: l.key, hundredths: hundredths === l.trackedHundredths ? null : hundredths }] });
  }

  function chargesOf(inv: Invoice): ChargeInput[] {
    return inv.lines.filter((l) => l.kind === 'charge').map((c) => ({ key: c.key, description: c.description, amount: c.amount }));
  }
  async function removeCharge(key: string): Promise<void> {
    if (await patch((inv) => ({ charges: chargesOf(inv).filter((x) => x.key !== key) }))) await backTo('Add a charge');
  }
  let addingCharge = false;
  async function addCharge(): Promise<void> {
    // Enter twice, or Enter and then the button, must not add the charge twice.
    if (addingCharge) return;
    const text = chargeText.trim();
    const amount = parseMoneyInput(chargeAmount, digits);
    if (!text || amount === null) {
      adderProblem = 'A charge needs a description and an amount.';
      return;
    }
    addingCharge = true;
    try {
      adderProblem = (await edit((inv) => ({ charges: [...chargesOf(inv), { description: text, amount }] }))) ?? '';
      if (!adderProblem) await close(true);
    } finally {
      addingCharge = false;
    }
  }

  // ------------------------------------------------------------ the closed "+" parts

  function open(what: NonNullable<typeof adding>): void {
    adding = what;
    adderProblem = '';
    chargeText = chargeAmount = discountText = taxLabel = taxPct = '';
    discountKind = 'percent';
  }
  /** Closes the open "+". After a keyboard commit, focus goes back to the row of "+" buttons. */
  async function close(refocus: boolean | string = false): Promise<void> {
    adding = null;
    adderProblem = '';
    if (refocus) await backTo(typeof refocus === 'string' ? refocus : '');
  }
  /** Focus must not fall to the page when the row it was on goes away: it lands on that row's "+". */
  async function backTo(label: string): Promise<void> {
    await tick();
    const named = label ? adders?.querySelector<HTMLElement>(`button[aria-label="${label}"]`) : null;
    (named ?? adders?.querySelector<HTMLElement>('button'))?.focus();
  }
  const focus = (node: HTMLElement): void => node.focus();
  /** Enter in a new row swaps its field for the saved value; if that dropped focus on the page, it goes to the "+" row. */
  async function keepFocus(): Promise<void> {
    await tick();
    if (!document.activeElement || document.activeElement === document.body) await backTo('');
  }

  const percentText = (bps: number): string => decimalString(bps, 2).replace(/\.?0+$/, '');
  function parsePercent(text: string): number | null {
    const n = Number(text.trim().replace(/%$/, '').replace(',', '.'));
    return text.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) : null;
  }

  function saveDiscount(kind: 'percent' | 'fixed', text: string): Promise<string | null> | string {
    if (text.trim() === '')
      return edit({ discount: null }).then((refused) => {
        // The row goes with the discount; put focus on its "+" instead of the page.
        if (!refused) void backTo('Add a discount');
        return refused;
      });
    if (kind === 'percent') {
      const bps = parsePercent(text);
      if (bps === null) return 'Enter a percentage from 0 to 100.';
      return edit({ discount: bps === 0 ? null : { kind: 'percent', bps } });
    }
    const amount = parseMoneyInput(text, digits);
    if (amount === null) return 'Enter an amount, for example 25.00.';
    return edit({ discount: amount === 0 ? null : { kind: 'fixed', amount } });
  }
  async function commitDiscount(refocus = false): Promise<void> {
    if (discountText.trim() === '') return;
    adderProblem = (await saveDiscount(discountKind, discountText)) ?? '';
    if (adderProblem) return;
    await close(refocus);
    await keepFocus();
  }
  function pickDiscountKind(kind: 'percent' | 'fixed'): void {
    const d = invoice?.discount;
    if (!d) {
      discountKind = kind;
      void commitDiscount();
      return;
    }
    // The figure stays as typed; only what it means changes.
    const text = d.kind === 'percent' ? percentText(d.bps) : decimalString(d.amount, digits);
    void Promise.resolve(saveDiscount(kind, text)).then((message) => {
      if (message) problem = message;
    });
  }

  const sameTax = (a: Tax | null, b: Tax | null): boolean => (a === null || b === null ? a === b : a.label === b.label && a.bps === b.bps);
  async function commitTax(refocus = false): Promise<void> {
    if (taxPct.trim() === '') return;
    const bps = parsePercent(taxPct);
    if (bps === null || bps === 0) {
      adderProblem = 'Enter a rate above 0, up to 100.';
      return;
    }
    adderProblem = (await edit({ tax: { label: taxLabel.trim() || 'Tax', bps } })) ?? '';
    if (!adderProblem) {
      droppedTax = null;
      await close(refocus);
      await keepFocus();
    }
  }
  function saveTaxPct(text: string): Promise<string | null> | string {
    const bps = parsePercent(text);
    if (bps === null || bps === 0) return 'Enter a rate above 0, up to 100.';
    return edit((inv) => ({ tax: { label: inv.tax?.label ?? 'Tax', bps } }));
  }
  const saveTaxLabel = (text: string): Promise<string | null> => edit((inv) => ({ tax: inv.tax ? { label: text || 'Tax', bps: inv.tax.bps } : null }));
  async function removeTax(): Promise<void> {
    if (!invoice?.tax) return close('Add tax');
    const was = invoice.tax;
    if (!(await patch({ tax: null }))) return;
    if (sameTax(was, settings.defaultTax)) droppedTax = was;
    await backTo('Add tax');
  }
  async function removeDiscount(): Promise<void> {
    if (!invoice?.discount) return close('Add a discount');
    if (await patch({ discount: null })) await backTo('Add a discount');
  }

  async function saveNote(text: string): Promise<string | null> {
    const message = await edit({ notes: text });
    if (!message) droppedNote = text === '' && settings.defaultNotes !== '';
    return message;
  }
  /** How you get paid is the sender's, not one invoice's: it prints on every draft and every new invoice. */
  async function savePay(text: string): Promise<string | null> {
    const res = await repo().saveSettings({ business: { paymentInstructions: text } });
    if (!res.ok) return describe(res.error);
    await refresh();
    return null;
  }

  // ------------------------------------------------------------ defaults, set where their effect shows

  async function useAsDefault(what: string, change: Parameters<ReturnType<typeof repo>['saveSettings']>[0], said: string): Promise<void> {
    if ((await run(what, (r) => r.saveSettings(change))) !== null) toast(said);
  }
  function setPaper(size: Paper): void {
    if (settings.paper !== size) void run('The paper size', (r) => r.saveSettings({ paper: size }));
  }
  function pickGrouping(value: Grouping): void {
    if (!invoice || value === invoice.grouping) {
      regroupTo = null;
      return;
    }
    // Regrouping rebuilds the lines from the entries, so wording and hours edited by hand would be lost: ask first.
    if (editedCount > 0) regroupTo = value;
    else void patch({ grouping: value });
  }
  function regroup(): void {
    const value = regroupTo;
    regroupTo = null;
    if (value) void patch({ grouping: value });
  }

  // ------------------------------------------------------------ issue, paid, void, delete

  /** Moves the invoice date to today and keeps the same number of days until it is due. */
  function dateToday(): void {
    if (!invoice) return;
    const days = Math.max(0, daysBetween(invoice.issueDate, invoice.dueDate));
    confirmIssue = false;
    void patch({ issueDate: today, dueDate: addDays(today, days) }).then((ok) => {
      if (ok) void openIssue();
    });
  }

  // The confirmation names a total, so it opens only after every pending edit has been saved, and
  // issuing is tied to the exact revision the dialog showed.
  let confirmRev = 0;
  let nextNumber = $state('');
  let nameText = $state('');
  let issueProblem = $state('');
  const needName = $derived(!settings.business.name.trim());
  async function openIssue(): Promise<void> {
    const before = failures;
    await queue;
    if (failures !== before || !invoice) return;
    confirmRev = invoice.rev;
    issueProblem = '';
    try {
      // Asked of the data layer, which also counts numbers issued before a restore.
      nextNumber = await repo().nextInvoiceNumber();
    } catch {
      nextNumber = '';
    }
    confirmIssue = true;
  }
  async function issue(): Promise<void> {
    if (working) return;
    issueProblem = '';
    working = true;
    try {
      if (needName) {
        // The sender's name is asked for here, at the one moment it is needed, and kept for every later invoice.
        const name = nameText.trim();
        if (!name) {
          issueProblem = 'Enter the name to print at the top.';
          return;
        }
        const saved = await repo().saveSettings({ business: { name } });
        if (!saved.ok) {
          issueProblem = describe(saved.error);
          return;
        }
        await refresh();
      }
      const rev = confirmRev;
      const refused = await act((inv) => repo().issueInvoice(inv.id, rev));
      confirmIssue = false;
      if (!refused && invoice) toast(`${invoice.number} issued.`);
    } finally {
      working = false;
    }
  }

  async function markPaid(on: string): Promise<void> {
    askPaidOn = false;
    const refused = await act((inv) => repo().markPaid(inv.id, inv.rev, on));
    if (!refused && invoice) toast(`${invoice.number} paid.`, { actionLabel: 'Undo', action: () => void markUnpaid() });
    await holdFocus();
  }
  async function markUnpaid(): Promise<string | null> {
    const refused = await act((inv) => repo().unmarkPaid(inv.id, inv.rev));
    await holdFocus();
    return refused;
  }
  /** The button that was pressed is replaced when the status changes; focus goes to the tool row, not the page. */
  async function holdFocus(): Promise<void> {
    await tick();
    if (document.activeElement && document.activeElement !== document.body) return;
    document.querySelector<HTMLElement>('.toolrow .actions button:not([disabled])')?.focus();
  }

  async function doVoid(): Promise<void> {
    if (!invoice) return;
    working = true;
    problem = '';
    const replacementDraftId = newId();
    const mode: VoidMode = voidMode === 'replace' ? { replacementDraftId } : voidMode;
    await queue;
    const res = await repo().voidInvoice(invoice.id, invoice.rev, mode);
    working = false;
    confirmVoid = false;
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast(`${invoice.number} voided.`);
    if (res.value.draft) go(`/invoices/${res.value.draft.id}`);
    else invoice = res.value.voided;
  }

  async function removeDraft(): Promise<void> {
    if (!invoice) return;
    confirmDelete = false;
    // An edit still being written finishes first, so the draft is deleted at its latest revision.
    await queue;
    const res = await repo().deleteDraft(invoice.id, invoice.rev);
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast('Draft deleted.');
    go('/invoices');
  }

  async function downloadPdf(): Promise<void> {
    if (!doc || pdfBusy) return;
    pdfBusy = true;
    problem = '';
    try {
      const { downloadInvoicePdf } = await import('$lib/pdf');
      await downloadInvoicePdf(doc);
    } catch (e) {
      problem = `The PDF could not be made. ${e instanceof Error ? e.message : ''}`;
    } finally {
      pdfBusy = false;
    }
  }
</script>

{#snippet pdfButton(primary: boolean)}
  <button type="button" class="btn" class:primary onclick={downloadPdf} disabled={pdfBusy} aria-busy={pdfBusy} aria-label={isDraft ? 'Download draft PDF' : 'Download PDF'}>
    <Icon name="download" size={16} />PDF
  </button>
{/snippet}

{#snippet draftActions()}
  {@render pdfButton(false)}
  <button type="button" class="btn primary" onclick={openIssue} disabled={!invoice?.lines.length}>Issue invoice…</button>
{/snippet}

<div class="page wide">
  {#if missing}
    <h1 class="vh">Invoice not found</h1>
    <p class="lone muted">This invoice is gone: it may have been a draft that was deleted. <a href="#/invoices">Invoices</a></p>
  {:else if invoice && doc}
    <div class="toolrow">
      <a class="btn quiet icon back" href="#/invoices" aria-label="Back to invoices" title="Back"><Icon name="chevron" size={18} /></a>
      <div class="where">
        <h1 class="title">
          <b class="num">{invoice.number ?? 'Draft'}</b><span class="vh">{isDraft ? ' invoice for ' : ' for '}</span>
          <span class="float" data-c={client?.color ?? 7}></span>
          <span class="for">{clientName}</span>
        </h1>
        {#if statusWord}<p class="status" data-s={shown}>{statusWord}</p>{/if}
      </div>
      <div class="actions">
        {#if isDraft}
          <Menu label="More">
            <button type="button" role="menuitem" class="menu-item danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} />Delete draft…</button>
          </Menu>
          <span class="top">{@render draftActions()}</span>
        {:else}
          {#if invoice.status === 'issued'}
            <Menu label="Mark paid" text="Mark paid" variant="btn">
              <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(today)}>Paid today</button>
              <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(addDays(today, -1))}>Paid yesterday</button>
              <button
                type="button"
                role="menuitem"
                class="menu-item"
                onclick={() => {
                  paidOn = today;
                  askPaidOn = true;
                }}>Another day…</button
              >
            </Menu>
            <Menu label="More">
              <button type="button" role="menuitem" class="menu-item danger" onclick={() => (confirmVoid = true)}>Void…</button>
            </Menu>
          {:else if invoice.status === 'paid'}
            <Menu label="More">
              <button type="button" role="menuitem" class="menu-item" onclick={() => markUnpaid()}>Mark unpaid</button>
            </Menu>
          {/if}
          {@render pdfButton(shown !== 'void')}
        {/if}
      </div>
    </div>

    {#if problem}<p class="banner" data-tone="alarm" role="alert"><span>{problem}</span></p>{/if}

    <div class="split" class:solo={!isDraft}>
      <div class="sheet">
        <PaperTray {doc} label={isDraft ? 'Invoice preview' : 'Invoice'}>
          {#snippet foot()}
            {#if isDraft}
              <select
                class="select bare"
                aria-label="Lines on the invoice"
                value={regroupTo ?? invoice!.grouping}
                onchange={(e) => pickGrouping(e.currentTarget.value as Grouping)}
              >
                <option value="task">One line per task</option>
                <option value="project">One line per project</option>
                <option value="entry">One line per entry</option>
              </select>
              <div class="seg" role="group" aria-label="Paper size">
                {#each ['A4', 'Letter'] as const as size (size)}
                  <button type="button" aria-pressed={settings.paper === size} onclick={() => setPaper(size)}>{size}</button>
                {/each}
              </div>
              {#if regroupTo}
                <p class="regroup" role="alert">
                  <span>Regrouping resets {editedCount === 1 ? 'the line you edited' : `the ${editedCount} lines you edited`}.</span>
                  <button type="button" class="btn" onclick={regroup}>Regroup</button>
                  <button type="button" class="btn quiet" onclick={() => (regroupTo = null)}>Keep</button>
                </p>
              {/if}
            {/if}
          {/snippet}
        </PaperTray>
        {#if related}<p class="related"><a href="#/invoices/{related.id}">{related.text}</a></p>{/if}
      </div>

      {#if isDraft}
        <div class="outline">
          <section class="dates" aria-label="Dates">
            <label class="pair">
              <span class="k">Dated</span>
              <input class="input bare" type="date" value={invoice.issueDate} onchange={(e) => setIssueDate(e.currentTarget.value)} />
            </label>
            <div class="pair">
              <span class="k" id="iv-term">Days to pay</span>
              <div class="seg" role="group" aria-labelledby="iv-term">
                {#each terms as days (days)}
                  <button type="button" aria-pressed={!otherTerm && term === days} aria-label={days === 0 ? '0 days: due on receipt' : `${days} days`} onclick={() => setTerm(days)}>{days}</button>
                {/each}
                <button type="button" aria-pressed={otherTerm} onclick={() => (customDue = true)}>Other</button>
              </div>
            </div>
            {#if otherTerm}
              <label class="pair">
                <span class="k">Due</span>
                <input
                  class="input bare"
                  type="date"
                  value={invoice.dueDate}
                  min={invoice.issueDate}
                  onchange={(e) => e.currentTarget.value && patch({ dueDate: e.currentTarget.value })}
                />
              </label>
            {:else if term !== settings.dueDays}
              <button type="button" class="link dflt" aria-label="Use on new invoices: days to pay" onclick={() => useAsDefault('The days to pay', { dueDays: term }, `New invoices will be due in ${term} ${term === 1 ? 'day' : 'days'}.`)}>
                Use on new invoices
              </button>
            {/if}
          </section>

          <section aria-label="Lines">
            <div class="lines-head">
              <span>{entryCount} {entryCount === 1 ? 'entry' : 'entries'}</span>
              <a class="link" href="#/invoices/{invoice.id}/time" aria-label="Change which time is included">Change</a>
            </div>
            <ul class="lines">
              {#each timeLines as l (l.key)}
                <li class="line">
                  <span class="desc">
                    <InlineEdit value={l.description} label="Line description" empty="Add a description" maxlength={300} onsave={(text) => edit({ lineEdits: [{ key: l.key, description: text }] })} />
                  </span>
                  <span class="calc">
                    <span class="fig">
                      <InlineEdit value={decimalString(l.hundredths, 2)} label="Hours billed for {l.description}" inputmode="decimal" maxlength={12} size={7} onsave={(text) => saveHours(l, text)}>
                        {formatHours(l.hundredths, locale)} h
                      </InlineEdit>
                    </span>
                    <span class="faint">× {money(l.rate)}</span>
                  </span>
                  <span class="num amount">{money(l.amount)}</span>
                  {#if l.hundredths !== l.trackedHundredths}
                    <p class="was">
                      Tracked {decimalString(l.trackedHundredths, 2)} h.
                      <button type="button" class="link" aria-label="Reset to the tracked hours" onclick={() => patch({ lineEdits: [{ key: l.key, hundredths: null }] })}>Reset</button>
                    </p>
                  {/if}
                </li>
              {/each}
              {#each charges as c (c.key)}
                <li class="line">
                  <span class="one">{c.description}</span>
                  <span class="num amount">{money(c.amount)}</span>
                  <button type="button" class="btn quiet icon x" aria-label="Remove {c.description}" title="Remove" onclick={() => removeCharge(c.key)}><Icon name="x" size={16} /></button>
                </li>
              {/each}
              {#if adding === 'charge'}
                <li class="line">
                  <form
                    class="charge-form"
                    aria-label="Add a charge"
                    onsubmit={(e) => {
                      e.preventDefault();
                      void addCharge();
                    }}
                  >
                    <input
                      class="input"
                      type="text"
                      bind:value={chargeText}
                      placeholder="Fee or expense"
                      aria-label="Charge description"
                      maxlength="300"
                      use:focus
                      onkeydown={(e) => e.key === 'Escape' && close('Add a charge')}
                    />
                    <input
                      class="input num"
                      type="text"
                      inputmode="decimal"
                      bind:value={chargeAmount}
                      placeholder="0.00"
                      aria-label="Charge amount in {currency}"
                      onkeydown={(e) => e.key === 'Escape' && close('Add a charge')}
                    />
                    <button type="submit" class="btn">Add</button>
                  </form>
                  <button type="button" class="btn quiet icon x" aria-label="Cancel the charge" title="Cancel" onclick={() => close('Add a charge')}><Icon name="x" size={16} /></button>
                </li>
              {/if}

              {#if invoice.discount || adding === 'discount'}
                {@const d = invoice.discount}
                <li class="line sum">
                  <span class="one">
                    <span class="k">Discount</span>
                    {#if d}
                      <span class="fig">
                        <InlineEdit
                          value={d.kind === 'percent' ? percentText(d.bps) : decimalString(d.amount, digits)}
                          label="Discount value"
                          inputmode="decimal"
                          maxlength={16}
                          size={7}
                          onsave={(text) => saveDiscount(d.kind, text)}
                        />
                      </span>
                    {:else}
                      <input
                        class="input num short"
                        type="text"
                        inputmode="decimal"
                        placeholder="0"
                        aria-label="Discount value"
                        bind:value={discountText}
                        use:focus
                        onchange={() => commitDiscount()}
                        onkeydown={(e) => e.key === 'Escape' && close('Add a discount')}
                      />
                    {/if}
                    <select class="select bare unit" aria-label="Discount" value={d?.kind ?? discountKind} onchange={(e) => pickDiscountKind(e.currentTarget.value as 'percent' | 'fixed')}>
                      <option value="percent">%</option>
                      <option value="fixed">{currency}</option>
                    </select>
                  </span>
                  <span class="num amount">{d ? money(-invoice.totals.discount) : ''}</span>
                  <button type="button" class="btn quiet icon x" aria-label="Remove the discount" title="Remove" onclick={removeDiscount}><Icon name="x" size={16} /></button>
                </li>
              {/if}

              {#if invoice.tax || adding === 'tax'}
                {@const t = invoice.tax}
                <li class="line sum">
                  <span class="one">
                    {#if t}
                      <span class="k"><InlineEdit value={t.label} label="Tax name" maxlength={40} size={10} onsave={saveTaxLabel} /></span>
                      <span class="fig"><InlineEdit value={percentText(t.bps)} label="Tax percent" inputmode="decimal" maxlength={8} size={6} onsave={saveTaxPct}>{percentText(t.bps)}%</InlineEdit></span>
                    {:else}
                      <span
                        class="pair"
                        onfocusout={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void commitTax();
                        }}
                      >
                        <input
                          class="input short name"
                          type="text"
                          placeholder="VAT"
                          aria-label="Tax name"
                          maxlength="40"
                          bind:value={taxLabel}
                          use:focus
                          onkeydown={(e) => (e.key === 'Escape' ? close('Add tax') : e.key === 'Enter' && commitTax(true))}
                        />
                        <input
                          class="input num short"
                          type="text"
                          inputmode="decimal"
                          placeholder="20"
                          aria-label="Tax percent"
                          bind:value={taxPct}
                          onkeydown={(e) => (e.key === 'Escape' ? close('Add tax') : e.key === 'Enter' && commitTax(true))}
                        />
                      </span>
                      <span class="faint">%</span>
                    {/if}
                  </span>
                  <span class="num amount">{t ? money(invoice.totals.tax) : ''}</span>
                  <button type="button" class="btn quiet icon x" aria-label="Remove the tax" title="Remove" onclick={removeTax}><Icon name="x" size={16} /></button>
                  {#if t && !sameTax(t, settings.defaultTax)}
                    <p class="was">
                      <button type="button" class="link" aria-label="Use on new invoices: this tax" onclick={() => useAsDefault('The tax for new invoices', { defaultTax: { label: t.label, bps: t.bps } }, `New invoices will add ${t.label}.`)}>
                        Use on new invoices
                      </button>
                    </p>
                  {/if}
                </li>
              {/if}

              <li class="line total">
                <span class="one">Total</span>
                <span class="num amount">{money(invoice.totals.total)}</span>
              </li>
            </ul>
            {#if adderProblem}<p class="error-text" role="alert">{adderProblem}</p>{/if}
          </section>

          {#if invoice.notes || adding === 'note'}
            <section class="block" aria-label="Note">
              <span class="k">Note</span>
              <BlockEdit
                value={invoice.notes}
                label="Note on the invoice"
                placeholder="Thank you!"
                start={adding === 'note'}
                onsave={saveNote}
                ondone={() => adding === 'note' && close()}
              />
              {#if invoice.notes && invoice.notes !== settings.defaultNotes}
                <button type="button" class="link dflt" aria-label="Use on new invoices: this note" onclick={() => useAsDefault('The note for new invoices', { defaultNotes: invoice!.notes }, 'New invoices will carry this note.')}>
                  Use on new invoices
                </button>
              {/if}
            </section>
          {/if}

          {#if settings.business.paymentInstructions || adding === 'pay'}
            <section class="block" aria-label="How you get paid">
              <span class="k">How you get paid</span>
              <BlockEdit
                value={settings.business.paymentInstructions}
                label="How you get paid"
                placeholder={'Bank transfer to …\nPlease quote the invoice number.'}
                start={adding === 'pay'}
                onsave={savePay}
                ondone={() => adding === 'pay' && close()}
              />
            </section>
          {/if}

          <div class="adders" bind:this={adders}>
            {#if adding !== 'charge'}
              <button type="button" class="chip" aria-label="Add a charge" onclick={() => open('charge')}><Icon name="plus" size={14} />Charge</button>
            {/if}
            {#if !invoice.discount && adding !== 'discount'}
              <button type="button" class="chip" aria-label="Add a discount" onclick={() => open('discount')}><Icon name="plus" size={14} />Discount</button>
            {/if}
            {#if !invoice.tax && adding !== 'tax'}
              <button type="button" class="chip" aria-label="Add tax" onclick={() => open('tax')}><Icon name="plus" size={14} />Tax</button>
            {/if}
            {#if !invoice.notes && adding !== 'note'}
              <button type="button" class="chip" aria-label="Add a note" onclick={() => open('note')}><Icon name="plus" size={14} />Note</button>
            {/if}
            {#if !settings.business.paymentInstructions && adding !== 'pay'}
              <button type="button" class="chip" aria-label="Add how you get paid" onclick={() => open('pay')}><Icon name="plus" size={14} />How you get paid</button>
            {/if}
          </div>

          {#if droppedTax && !invoice.tax && sameTax(droppedTax, settings.defaultTax)}
            {@const was = droppedTax}
            <button
              type="button"
              class="link dflt"
              onclick={async () => {
                await useAsDefault('The tax for new invoices', { defaultTax: null }, `New invoices will not add ${was.label}.`);
                droppedTax = null;
              }}>Stop adding {was.label} to new invoices</button
            >
          {/if}
          {#if droppedNote && !invoice.notes && settings.defaultNotes}
            <button
              type="button"
              class="link dflt"
              onclick={async () => {
                await useAsDefault('The note for new invoices', { defaultNotes: '' }, 'New invoices will carry no note.');
                droppedNote = false;
              }}>Stop adding this note to new invoices</button
            >
          {/if}
        </div>
      {/if}
    </div>

    {#if isDraft}
      <div class="foot">
        <p class="foot-total"><span class="vh">{'Total '}</span><b class="num">{money(invoice.totals.total)}</b></p>
        {@render draftActions()}
      </div>
    {/if}

    <Dialog open={confirmIssue} label="Issue invoice" onclose={() => (confirmIssue = false)}>
      <form
        class="modal-body"
        onsubmit={(e) => {
          e.preventDefault();
          void issue();
        }}
      >
        <h2>Issue this invoice?</h2>
        <p>
          <b>{money(invoice.totals.total)}</b> to <b>{clientName}</b>{doc.period ? ` for ${doc.period}` : ''}.
        </p>
        <p>
          {#if nextNumber}It will be <b class="num">{nextNumber}</b>, dated{:else}Dated{/if}
          {showDate(invoice.issueDate, true)} and due {showDate(invoice.dueDate, true)}. After this it can no longer be edited.
          {#if invoice.issueDate !== today}
            <button type="button" class="link" onclick={dateToday}>Date it today instead</button>
          {/if}
        </p>
        {#if needName}
          <div class="field">
            <label for="iv-name">Your name</label>
            <input
              id="iv-name"
              class="input"
              type="text"
              maxlength="120"
              autocomplete="name"
              bind:value={nameText}
              aria-describedby="iv-name-hint"
              aria-invalid={issueProblem && !nameText.trim() ? 'true' : undefined}
            />
            <span class="hint" id="iv-name-hint">It prints at the top of every invoice.</span>
          </div>
        {/if}
        {#if issueProblem}<p class="error-text" role="alert">{issueProblem}</p>{/if}
        <div class="modal-actions">
          <button type="button" class="btn quiet" onclick={() => (confirmIssue = false)}>Keep as draft</button>
          <button type="submit" class="btn primary" disabled={working} aria-busy={working}>Issue invoice</button>
        </div>
      </form>
    </Dialog>

    <Dialog open={confirmVoid} label="Void invoice" onclose={() => (confirmVoid = false)}>
      <div class="modal-body">
        <h2>Void {invoice.number}?</h2>
        <p>
          It stays in your records, marked void, and keeps its number. That does not recall a copy you already sent, so tell
          {invoice.snapshot?.client.name ?? 'your client'} it is cancelled.
        </p>
        <fieldset class="choices">
          <legend>What should happen to its time?</legend>
          <label class="check"><input type="radio" bind:group={voidMode} value="replace" />Start a corrected draft with the same time</label>
          <label class="check"><input type="radio" bind:group={voidMode} value="release" />Bill it again later (it returns to uninvoiced)</label>
          <label class="check"><input type="radio" bind:group={voidMode} value="write-off" />Do not bill it (it is marked not billable)</label>
        </fieldset>
        <div class="modal-actions">
          <button type="button" class="btn quiet" onclick={() => (confirmVoid = false)}>Keep the invoice</button>
          <button type="button" class="btn danger" onclick={doVoid} disabled={working} aria-busy={working}>Void invoice</button>
        </div>
      </div>
    </Dialog>

    <Dialog open={confirmDelete} label="Delete draft" onclose={() => (confirmDelete = false)}>
      <div class="modal-body">
        <h2>Delete this draft?</h2>
        <p>Its time goes back to uninvoiced.</p>
        <div class="modal-actions">
          <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>Keep</button>
          <button type="button" class="btn danger" onclick={removeDraft}>Delete draft</button>
        </div>
      </div>
    </Dialog>

    <Dialog open={askPaidOn} label="Paid on" onclose={() => (askPaidOn = false)}>
      <form
        class="modal-body"
        onsubmit={(e) => {
          e.preventDefault();
          if (paidOn) void markPaid(paidOn);
        }}
      >
        <h2>When was {invoice.number} paid?</h2>
        <input class="input paid-on" type="date" aria-label="Paid on" bind:value={paidOn} max={today} required />
        <div class="modal-actions">
          <button type="button" class="btn quiet" onclick={() => (askPaidOn = false)}>Cancel</button>
          <button type="submit" class="btn primary">Mark paid</button>
        </div>
      </form>
    </Dialog>
  {/if}
</div>

<style>
  /* ---------- Tool row: where you are, and the few things you can do to it ---------- */
  .back :global(svg) {
    rotate: 180deg;
  }
  .title {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
    font-size: var(--t-md);
    letter-spacing: 0;
  }
  .title b {
    font-weight: 700;
  }
  .for {
    min-width: 0;
    overflow: hidden;
    font-weight: 500;
    color: var(--ink-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .where {
    display: flex;
    flex: 1 1 10rem;
    align-items: center;
    gap: var(--s3);
    min-width: 0;
  }
  .where .status {
    white-space: nowrap;
  }
  .actions,
  .top {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .lone {
    padding-block: var(--s5);
    font-size: var(--t-sm);
  }
  .banner {
    margin-bottom: var(--s3);
  }

  /* ---------- The page, and the outline beside it ---------- */
  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 21rem);
    gap: var(--s5);
    align-items: start;
  }
  .split.solo {
    grid-template-columns: minmax(0, 1fr);
  }
  .sheet {
    position: sticky;
    top: calc(3.25rem + var(--s3));
    display: grid;
    gap: var(--s2);
    min-width: 0;
  }
  .solo .sheet {
    position: static;
  }
  .related {
    font-size: var(--t-sm);
    text-align: center;
  }
  .regroup {
    display: flex;
    flex-wrap: wrap;
    flex-basis: 100%;
    align-items: center;
    justify-content: center;
    gap: var(--s2);
    font-size: var(--t-sm);
  }

  .outline {
    display: grid;
    gap: var(--s4);
    min-width: 0;
    font-size: var(--t-sm);
  }
  .k {
    color: var(--ink-2);
    font-size: var(--t-xs);
    font-weight: 500;
    white-space: nowrap;
  }
  .dates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s1) var(--s4);
  }
  .pair {
    display: inline-flex;
    align-items: center;
    gap: var(--s2);
  }
  /* A date that reads as text until it is touched. */
  .input.bare {
    width: auto;
    padding-inline: 0.375rem;
    border-color: transparent;
    background: transparent;
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .input.bare:hover {
    border-color: transparent;
    background: var(--sunk);
  }
  .input.bare:focus-visible {
    border-color: var(--accent);
    background: var(--surface);
  }
  .dates .seg button {
    padding-inline: 0.625rem;
  }
  .dflt {
    justify-self: start;
    font-size: var(--t-xs);
  }

  .lines-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s2);
    padding-bottom: var(--s1);
    color: var(--ink-2);
    font-size: var(--t-xs);
  }
  .lines {
    list-style: none;
    padding: 0;
    border-top: 1px solid var(--rule);
  }
  /* One grid for every row, so the amounts share an edge and the remove buttons a column. */
  .line {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto var(--hit);
    align-items: center;
    column-gap: var(--s2);
    min-height: 2.75rem;
    padding-block: var(--s1);
    border-bottom: 1px solid var(--rule);
  }
  .desc {
    grid-column: 1 / 3;
    min-width: 0;
    font-weight: 500;
  }
  .desc :global(.ie) {
    overflow-wrap: anywhere;
  }
  .calc,
  .one {
    grid-column: 1;
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .one {
    overflow-wrap: anywhere;
  }
  /* A figure you can change says so with a dotted rule, since a touch screen has no hover. */
  .fig {
    flex: none;
  }
  .fig :global(.ie) {
    white-space: nowrap;
    text-decoration: underline dotted var(--edge);
    text-underline-offset: 0.3em;
  }
  .amount {
    grid-column: 2;
    justify-self: end;
    font-weight: 600;
  }
  .x {
    grid-column: 3;
    justify-self: end;
    color: var(--ink-3);
  }
  .was {
    grid-column: 1 / -1;
    color: var(--ink-2);
    font-size: var(--t-xs);
  }
  .sum .k {
    min-width: 4rem;
    color: var(--ink);
    font-size: var(--t-sm);
  }
  .total {
    border-bottom: 0;
    font-weight: 600;
  }
  .total .amount {
    font-size: var(--t-lg);
    font-weight: 700;
  }
  .charge-form {
    grid-column: 1 / 3;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 5.5rem auto;
    gap: var(--s2);
  }
  .short {
    width: 4.5rem;
    flex: none;
  }
  .short.name {
    width: 6rem;
  }
  .unit {
    flex: none;
    padding-left: 0.375rem;
  }

  .block {
    display: grid;
    gap: 0.125rem;
  }
  .adders {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .adders:empty {
    display: none;
  }
  /* A part the invoice does not have yet: closed until it is wanted. */
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    min-height: var(--hit);
    padding: 0 0.75rem 0 0.5rem;
    border: 1px solid var(--rule);
    border-radius: var(--r-full);
    background: none;
    color: var(--ink-2);
    font-size: var(--t-sm);
    font-weight: 500;
    white-space: nowrap;
    transition:
      border-color var(--dur) var(--ease),
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .chip:hover {
    border-color: var(--edge);
    background: var(--surface);
    color: var(--ink);
  }

  /* ---------- The foot: the total and the one filled button, pinned where a thumb is ---------- */
  .foot {
    display: none;
  }

  .choices {
    display: grid;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .choices legend {
    padding: 0;
    margin-bottom: var(--s1);
    font-weight: 600;
  }
  .paid-on {
    max-width: 12rem;
  }

  @container desk (max-width: 47.99rem) {
    .split {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--s4);
    }
    .sheet {
      position: static;
    }
    .top {
      display: none;
    }
    .foot {
      position: sticky;
      bottom: 0;
      z-index: 4;
      display: flex;
      align-items: center;
      gap: var(--s2);
      max-width: none;
      margin: var(--s4) calc(-1 * var(--s5)) calc(-1 * var(--s7));
      padding: var(--s2) var(--s5);
      border-top: 1px solid var(--rule);
      background: var(--bg);
    }
    .foot-total {
      flex: 1;
      font-size: var(--t-lg);
    }
    .total {
      display: none;
    }
  }
  @container desk (max-width: 39.99rem) {
    .foot {
      margin-inline: calc(-1 * var(--s4));
      padding-inline: var(--s4);
    }
  }
  /* The two fields of a new tax: one group for focus, no box of its own. */
  .pair {
    display: contents;
  }
</style>
