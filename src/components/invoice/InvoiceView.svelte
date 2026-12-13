<script lang="ts">
  /*
    One invoice. A draft is edited here field by field (each change is saved as it is made, so there is
    never an unsaved form); an issued invoice is fixed and only moves between issued, paid and void.
  */
  import InvoicePaper from '../InvoicePaper.svelte';
  import Dialog from '../Dialog.svelte';
  import Icon from '../Icon.svelte';
  import { app, clientOf, describe, newId, refresh, repo } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { addDays, toLocalDate } from '$lib/domain/dates';
  import { clientParty, displayStatus, toInvoiceDocument } from '$lib/domain/invoice';
  import { currencyDigits, decimalString, formatMoney, parseMoneyInput } from '$lib/domain/money';
  import type { ChargeInput, DraftPatch, Invoice, Result, VoidMode } from '$lib/domain/types';

  let { id }: { id: string } = $props();

  let invoice = $state.raw<Invoice | null>(null);
  let missing = $state(false);
  let problem = $state('');
  let working = $state(false);
  let confirmIssue = $state(false);
  let confirmVoid = $state(false);
  let confirmDelete = $state(false);
  let voidMode = $state<'release' | 'write-off' | 'replace'>('replace');
  let paidOn = $state(toLocalDate(Date.now()));
  let pdfBusy = $state(false);
  let chargeText = $state('');
  let chargeAmount = $state('');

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
  const dateFmt = $derived(new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }));
  const showDate = (d: string): string => dateFmt.format(new Date(`${d}T12:00:00`));
  const timeLines = $derived(invoice ? invoice.lines.filter((l) => l.kind === 'time') : []);
  const charges = $derived(invoice ? invoice.lines.filter((l) => l.kind === 'charge') : []);
  const entryCount = $derived(timeLines.reduce((n, l) => n + (l.kind === 'time' ? l.entryIds.length : 0), 0));
  const overdueDays = $derived(invoice ? Math.round((Date.parse(today) - Date.parse(invoice.dueDate)) / 86400e3) : 0);

  // Draft edits are saved one after another, each against the revision the previous one produced.
  let queue: Promise<void> = Promise.resolve();
  let failures = 0;
  function act(op: (inv: Invoice) => Promise<Result<Invoice>>): Promise<boolean> {
    const next = queue.then(async () => {
      if (!invoice) return false;
      problem = '';
      const res = await op(invoice);
      if (!res.ok) {
        failures++;
        problem = describe(res.error);
        await refresh();
        return false;
      }
      loadSeq++;
      invoice = res.value;
      await refresh();
      return true;
    });
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }
  /** A patch given as a function is built from the invoice as it stands when its turn in the queue comes. */
  const patch = (p: DraftPatch | ((inv: Invoice) => DraftPatch)): Promise<boolean> =>
    act((inv) => repo().updateDraft(inv.id, inv.rev, typeof p === 'function' ? p(inv) : p));

  function setHours(key: string, input: HTMLInputElement, tracked: number, saved: number): void {
    const t = input.value.trim().replace(',', '.');
    if (t === '') {
      void patch({ lineEdits: [{ key, hundredths: null }] });
      return;
    }
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) {
      // Put the saved figure back so the field never shows something the invoice does not hold.
      input.value = decimalString(saved, 2);
      problem = 'Hours must be a number, for example 2.50. The line still bills the hours shown.';
      return;
    }
    const hundredths = Math.round(n * 100);
    void patch({ lineEdits: [{ key, hundredths: hundredths === tracked ? null : hundredths }] });
  }

  function setTax(label: string, percent: string): void {
    const p = percent.trim().replace(',', '.');
    if (p === '' || Number(p) === 0) {
      void patch({ tax: null });
      return;
    }
    const n = Number(p);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      problem = 'Tax must be a percentage between 0 and 100.';
      return;
    }
    void patch({ tax: { label: label.trim() || 'Tax', bps: Math.round(n * 100) } });
  }

  function setDiscount(kind: string, value: string): void {
    const v = value.trim();
    if (kind === 'none' || v === '') {
      void patch({ discount: null });
      return;
    }
    if (kind === 'percent') {
      const n = Number(v.replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        problem = 'A percentage discount must be between 0 and 100.';
        return;
      }
      void patch({ discount: { kind: 'percent', bps: Math.round(n * 100) } });
    } else {
      const amount = parseMoneyInput(v, digits);
      if (amount === null) {
        problem = 'The discount is not a valid amount.';
        return;
      }
      void patch({ discount: { kind: 'fixed', amount } });
    }
  }

  function chargesOf(inv: Invoice): ChargeInput[] {
    return inv.lines.filter((l) => l.kind === 'charge').map((c) => ({ key: c.key, description: c.description, amount: c.amount }));
  }
  const removeCharge = (key: string): Promise<boolean> => patch((inv) => ({ charges: chargesOf(inv).filter((x) => x.key !== key) }));
  async function addCharge(): Promise<void> {
    const text = chargeText;
    const amountText = chargeAmount;
    const amount = parseMoneyInput(amountText, digits);
    if (!text.trim() || amount === null) {
      problem = 'A charge needs a description and an amount.';
      return;
    }
    const saved = await patch((inv) => ({ charges: [...chargesOf(inv), { description: text.trim(), amount }] }));
    // Clear only what was submitted; anything typed while it was saving stays.
    if (saved && chargeText === text && chargeAmount === amountText) {
      chargeText = '';
      chargeAmount = '';
    }
  }

  /** Moves the invoice date to today and keeps the same number of days until it is due. */
  function dateToday(): void {
    if (!invoice) return;
    const term = Math.max(0, Math.round((Date.parse(invoice.dueDate) - Date.parse(invoice.issueDate)) / 86400e3));
    confirmIssue = false;
    void patch({ issueDate: today, dueDate: addDays(today, term) }).then((ok) => {
      if (ok) void openIssue();
    });
  }

  // The confirmation names a total, so it opens only after every pending edit has been saved, and
  // issuing is tied to the exact revision the dialog showed.
  let confirmRev = 0;
  async function openIssue(): Promise<void> {
    const before = failures;
    await queue;
    if (failures !== before || !invoice) return;
    confirmRev = invoice.rev;
    confirmIssue = true;
  }
  async function issue(): Promise<void> {
    working = true;
    const rev = confirmRev;
    const ok = await act((inv) => repo().issueInvoice(inv.id, rev));
    working = false;
    confirmIssue = false;
    if (ok && invoice) toast(`Invoice ${invoice.number} issued.`);
  }

  async function doVoid(): Promise<void> {
    if (!invoice) return;
    working = true;
    problem = '';
    const replacementDraftId = newId();
    const mode: VoidMode = voidMode === 'replace' ? { replacementDraftId } : voidMode;
    const res = await repo().voidInvoice(invoice.id, invoice.rev, mode);
    working = false;
    confirmVoid = false;
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast(`Invoice ${invoice.number} voided.`);
    if (res.value.draft) go(`/invoices/${res.value.draft.id}`);
    else invoice = res.value.voided;
  }

  async function removeDraft(): Promise<void> {
    if (!invoice) return;
    const res = await repo().deleteDraft(invoice.id, invoice.rev);
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast('Draft deleted. Its time can be invoiced again.');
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

<div class="page wide">
  {#if missing}
    <div class="empty">
      <h1>This invoice does not exist</h1>
      <p>It may have been a draft that was deleted.</p>
      <a class="btn" href="#/invoices">All invoices</a>
    </div>
  {:else if invoice && doc}
    <div class="page-head">
      <div class="title">
        <a class="back" href="#/invoices"><Icon name="chevron" size={16} />Invoices</a>
        <h1>{invoice.number ?? 'Draft invoice'} <span class="for">for {invoice.snapshot?.client.name ?? client?.name}</span></h1>
        <p class="status" data-s={shown}>
          {#if shown === 'draft'}Not issued yet, so it has no number and can still be changed.
          {:else if shown === 'issued'}Issued {showDate(invoice.issueDate)}. Due {showDate(invoice.dueDate)}.
          {:else if shown === 'overdue'}Overdue by {overdueDays} {overdueDays === 1 ? 'day' : 'days'}. Was due {showDate(invoice.dueDate)}.
          {:else if shown === 'paid'}Paid{invoice.paidOn ? ` on ${showDate(invoice.paidOn)}` : ''}.
          {:else}Void. Kept for your records; it no longer counts.{/if}
        </p>
      </div>
      <div class="actions">
        <button type="button" class="btn" class:primary={!isDraft && shown !== 'void'} onclick={downloadPdf} disabled={pdfBusy} aria-busy={pdfBusy}>
          <Icon name="download" size={16} />{isDraft ? 'Download draft PDF' : 'Download PDF'}
        </button>
        {#if isDraft}
          <button type="button" class="btn primary" onclick={openIssue} disabled={!invoice.lines.length}>Issue invoice…</button>
        {/if}
      </div>
    </div>

    {#if problem}<p class="banner" data-tone="alarm" role="alert"><span>{problem}</span></p>{/if}

    <div class="split">
      <div class="side form-grid">
        {#if isDraft}
          <section class="form-grid" aria-label="Dates">
            <div class="form-row">
              <div class="field">
                <label for="iv-date">Invoice date</label>
                <input id="iv-date" class="input" type="date" value={invoice.issueDate} onchange={(e) => e.currentTarget.value && patch({ issueDate: e.currentTarget.value })} />
              </div>
              <div class="field">
                <label for="iv-due">Due date</label>
                <input id="iv-due" class="input" type="date" value={invoice.dueDate} min={invoice.issueDate} onchange={(e) => e.currentTarget.value && patch({ dueDate: e.currentTarget.value })} />
              </div>
            </div>
            <p class="hint">
              <button type="button" class="link" onclick={() => patch({ dueDate: addDays(invoice!.issueDate, settings.dueDays) })}>Set due {settings.dueDays} days after the invoice date</button>
            </p>
          </section>

          <section aria-labelledby="iv-lines">
            <div class="sec-head">
              <h2 id="iv-lines">Time</h2>
              <a class="link" href="#/invoices/{invoice.id}/time">Change which time is included ({entryCount})</a>
            </div>
            <ul class="lines">
              {#each timeLines as l (l.key)}
                {#if l.kind === 'time'}
                  <li>
                    <input
                      class="input"
                      type="text"
                      value={l.description}
                      aria-label="Line description"
                      maxlength="300"
                      onchange={(e) => patch({ lineEdits: [{ key: l.key, description: e.currentTarget.value }] })}
                    />
                    <div class="hours">
                      <input
                        class="input num"
                        type="text"
                        inputmode="decimal"
                        value={decimalString(l.hundredths, 2)}
                        aria-label="Hours billed for {l.description}"
                        onchange={(e) => setHours(l.key, e.currentTarget, l.trackedHundredths, l.hundredths)}
                      />
                      <span class="faint">h at {money(l.rate)}</span>
                      <span class="num amount">{money(l.amount)}</span>
                    </div>
                    {#if l.hundredths !== l.trackedHundredths}
                      <p class="hint">
                        Tracked {decimalString(l.trackedHundredths, 2)} h.
                        <button type="button" class="link" onclick={() => patch({ lineEdits: [{ key: l.key, hundredths: null }] })}>Bill the tracked hours</button>
                      </p>
                    {/if}
                  </li>
                {/if}
              {/each}
            </ul>
          </section>

          <section aria-labelledby="iv-charges">
            <h2 id="iv-charges">Other charges</h2>
            <p class="hint">A fixed fee or an expense. It has no hours.</p>
            <ul class="lines">
              {#each charges as c (c.key)}
                <li class="charge">
                  <span>{c.description}</span>
                  <span class="num amount">{money(c.amount)}</span>
                  <button type="button" class="btn quiet icon" aria-label="Remove {c.description}" onclick={() => removeCharge(c.key)}>
                    <Icon name="x" size={16} />
                  </button>
                </li>
              {/each}
            </ul>
            <form
              class="add-charge"
              aria-label="Add a charge"
              onsubmit={(e) => {
                e.preventDefault();
                void addCharge();
              }}
            >
              <input class="input" type="text" bind:value={chargeText} placeholder="Description" aria-label="Charge description" maxlength="300" />
              <input class="input num" type="text" inputmode="decimal" bind:value={chargeAmount} placeholder="0.00" aria-label="Charge amount in {currency}" />
              <button type="submit" class="btn">Add</button>
            </form>
          </section>

          <section class="form-grid" aria-labelledby="iv-adjust">
            <h2 id="iv-adjust">Discount and tax</h2>
            <div class="form-row">
              <div class="field">
                <label for="iv-dkind">Discount</label>
                <select
                  id="iv-dkind"
                  class="select"
                  value={invoice.discount?.kind ?? 'none'}
                  onchange={(e) => {
                    const input = document.getElementById('iv-dvalue') as HTMLInputElement | null;
                    if (e.currentTarget.value === 'none') setDiscount('none', '');
                    else if (input?.value) setDiscount(e.currentTarget.value, input.value);
                  }}
                >
                  <option value="none">None</option>
                  <option value="percent">Percent</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </div>
              <div class="field">
                <label for="iv-dvalue">Discount value</label>
                <input
                  id="iv-dvalue"
                  class="input num"
                  type="text"
                  inputmode="decimal"
                  value={invoice.discount ? (invoice.discount.kind === 'percent' ? decimalString(invoice.discount.bps, 2) : decimalString(invoice.discount.amount, digits)) : ''}
                  placeholder="0"
                  onchange={(e) => setDiscount((document.getElementById('iv-dkind') as HTMLSelectElement).value === 'none' ? 'percent' : (document.getElementById('iv-dkind') as HTMLSelectElement).value, e.currentTarget.value)}
                />
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label for="iv-tlabel">Tax name</label>
                <input
                  id="iv-tlabel"
                  class="input"
                  type="text"
                  value={invoice.tax?.label ?? ''}
                  placeholder="e.g. VAT"
                  maxlength="40"
                  onchange={(e) => invoice?.tax && setTax(e.currentTarget.value, decimalString(invoice.tax.bps, 2))}
                />
              </div>
              <div class="field">
                <label for="iv-tpct">Tax percent</label>
                <input
                  id="iv-tpct"
                  class="input num"
                  type="text"
                  inputmode="decimal"
                  value={invoice.tax ? decimalString(invoice.tax.bps, 2) : ''}
                  placeholder="0"
                  onchange={(e) => setTax((document.getElementById('iv-tlabel') as HTMLInputElement).value, e.currentTarget.value)}
                />
              </div>
            </div>
            <p class="hint">Tax is worked out on the amount after any discount.</p>
          </section>

          <div class="field">
            <label for="iv-notes">Notes on the invoice</label>
            <textarea id="iv-notes" class="textarea" value={invoice.notes} maxlength="1000" onchange={(e) => patch({ notes: e.currentTarget.value })}></textarea>
          </div>

          <p class="hint">Your business details and payment instructions come from <a href="#/settings">Settings</a>; the client's address from <a href="#/clients">Clients</a>.</p>

          <div class="danger-zone">
            {#if confirmDelete}
              <span class="muted">Delete this draft? Its time goes back to uninvoiced.</span>
              <button type="button" class="btn danger" onclick={removeDraft}>Delete draft</button>
              <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>Keep</button>
            {:else}
              <button type="button" class="btn quiet danger" onclick={() => (confirmDelete = true)}>Delete draft</button>
            {/if}
          </div>
        {:else}
          <dl class="facts">
            <dt>Total</dt>
            <dd class="num total">{money(invoice.totals.total)}</dd>
            <dt>Invoice date</dt>
            <dd>{showDate(invoice.issueDate)}</dd>
            <dt>Due</dt>
            <dd>{showDate(invoice.dueDate)}</dd>
            <dt>Time entries</dt>
            <dd>{invoice.snapshot?.entryIds.length ?? entryCount}</dd>
          </dl>

          {#if invoice.status === 'issued'}
            <section class="form-grid" aria-labelledby="iv-pay">
              <h2 id="iv-pay">When it is paid</h2>
              <div class="pay">
                <div class="field">
                  <label for="iv-paidon">Paid on</label>
                  <input id="iv-paidon" class="input" type="date" bind:value={paidOn} max={today} />
                </div>
                <button type="button" class="btn" onclick={() => act((inv) => repo().markPaid(inv.id, inv.rev, paidOn))}><Icon name="check" size={16} />Mark as paid</button>
              </div>
            </section>
            <section class="form-grid" aria-labelledby="iv-wrong">
              <h2 id="iv-wrong">If it is wrong</h2>
              <p class="hint">An issued invoice cannot be edited, because your client may already have it. Void it and, if needed, start a corrected one.</p>
              <button type="button" class="btn danger start" onclick={() => (confirmVoid = true)}>Void this invoice…</button>
            </section>
          {:else if invoice.status === 'paid'}
            <p class="hint">
              Marked paid by mistake?
              <button type="button" class="link" onclick={() => act((inv) => repo().unmarkPaid(inv.id, inv.rev))}>Mark as unpaid</button>
            </p>
          {:else if invoice.status === 'void'}
            {#if invoice.replacedBy}
              <p class="hint"><a href="#/invoices/{invoice.replacedBy}">Open the invoice that replaced it</a></p>
            {/if}
          {/if}
          {#if invoice.replaces}
            <p class="hint"><a href="#/invoices/{invoice.replaces}">This replaces a voided invoice</a></p>
          {/if}
        {/if}
      </div>

      <div class="preview"><InvoicePaper {doc} /></div>
    </div>

    <Dialog open={confirmIssue} label="Issue invoice" onclose={() => (confirmIssue = false)}>
      <div class="modal-body">
        <h2>Issue this invoice?</h2>
        {#if !settings.business.name.trim()}
          <p>Add your business name first. It is printed at the top of every invoice.</p>
          <div class="modal-actions">
            <button type="button" class="btn quiet" onclick={() => (confirmIssue = false)}>Not now</button>
            <a class="btn primary" href="#/settings">Open Settings</a>
          </div>
        {:else}
          <p>
            <b>{money(invoice.totals.total)}</b> to <b>{client?.name}</b>{doc.period ? ` for ${doc.period}` : ''}. It gets the next number and can no
            longer be edited. Its {entryCount} time {entryCount === 1 ? 'entry' : 'entries'} stay locked to it.
          </p>
          <p>
            Dated {showDate(invoice.issueDate)}, due {showDate(invoice.dueDate)}.
            {#if invoice.issueDate !== today}
              <button type="button" class="link" onclick={dateToday}>Date it today instead</button>
            {/if}
          </p>
          <div class="modal-actions">
            <button type="button" class="btn quiet" onclick={() => (confirmIssue = false)}>Keep as draft</button>
            <button type="button" class="btn primary" onclick={issue} disabled={working} aria-busy={working}>Issue invoice</button>
          </div>
        {/if}
      </div>
    </Dialog>

    <Dialog open={confirmVoid} label="Void invoice" onclose={() => (confirmVoid = false)}>
      <div class="modal-body">
        <h2>Void {invoice.number}?</h2>
        <p>
          The invoice and its number stay in your records, marked void. Voiding does not recall a copy you already sent, so tell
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
  {/if}
</div>

<style>
  .title {
    display: grid;
    gap: var(--s1);
    min-width: 0;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    color: var(--ink-2);
    font-size: var(--t-sm);
    text-decoration: none;
  }
  .back :global(svg) {
    transform: rotate(180deg);
  }
  .back:hover {
    color: var(--ink);
  }
  .for {
    font-weight: 400;
    color: var(--ink-2);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .split {
    display: grid;
    grid-template-columns: minmax(0, 25rem) minmax(0, 1fr);
    gap: var(--s7);
    align-items: start;
    margin-top: var(--s5);
  }
  .side {
    gap: var(--s6);
  }
  .preview {
    position: sticky;
    top: calc(var(--bar) + var(--s4));
    max-width: 38rem;
    width: 100%;
    justify-self: center;
  }
  .sec-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s2);
  }
  .sec-head .link {
    font-size: var(--t-sm);
  }
  .lines {
    list-style: none;
    padding: 0;
    margin-top: var(--s2);
  }
  .lines li {
    display: grid;
    gap: var(--s2);
    padding-block: var(--s3);
    border-bottom: 1px solid var(--rule);
  }
  .hours {
    display: grid;
    grid-template-columns: 5rem auto 1fr;
    align-items: center;
    gap: var(--s2);
    font-size: var(--t-sm);
  }
  .amount {
    justify-self: end;
    font-weight: 600;
  }
  .lines .charge {
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
  }
  .add-charge {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 6.5rem auto;
    gap: var(--s2);
    margin-top: var(--s3);
  }
  .danger-zone {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2);
    padding-top: var(--s4);
    border-top: 1px solid var(--rule);
  }
  .facts {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--s2) var(--s5);
    margin: 0;
    align-items: baseline;
  }
  .facts dt {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .facts dd {
    margin: 0;
  }
  .total {
    font-size: var(--t-xl);
    font-weight: 700;
  }
  .pay {
    display: flex;
    align-items: end;
    gap: var(--s2);
  }
  .start {
    justify-self: start;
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

  @media (max-width: 59.99rem) {
    .split {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--s6);
    }
    .preview {
      position: static;
    }
  }
</style>
