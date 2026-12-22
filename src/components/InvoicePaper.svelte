<script lang="ts">
  /*
    The invoice as a page. It prints exactly what `toInvoiceDocument` hands it and does no arithmetic,
    so it cannot drift from the PDF, which renders the same object with the same layout
    (`src/lib/pdf/definition.ts`). Always light, whatever the app theme.
  */
  import { t } from 'whisper-i18n/svelte';
  import type { InvoiceDocument } from '$lib/domain/types';

  let { doc }: { doc: InvoiceDocument } = $props();
  const L = $derived(doc.labels);
  const mark = $derived(doc.isDraft ? L.draft : doc.status === 'void' ? L.void : null);
  const paid = $derived(doc.status === 'paid');
  /** The line under the business name, unless it only repeats the name. */
  const second = $derived(doc.from.contactName && doc.from.contactName !== doc.from.name ? doc.from.contactName : '');
</script>

<div class="sheet" data-paper={doc.paper}>
  <article class="paper" lang={doc.locale} aria-label="{L.title} {doc.number ?? L.draft}">
    <header class="top">
      <div class="from">
        <p class="biz" class:tight={!!second}>{doc.from.name || t('paper.yourName')}</p>
        {#if second}<p class="second">{second}</p>{/if}
        {#each doc.from.addressLines as line}<p>{line}</p>{/each}
        {#if doc.from.email}<p class="gap">{doc.from.email}</p>{/if}
      </div>
      <div class="meta">
        <p class="title">{L.title}</p>
        {#if mark}<p class="mark" data-void={doc.status === 'void'}>{mark}</p>{/if}
        <dl>
          <!-- As in the PDF: a draft has no number yet, so it prints no number row. -->
          {#if doc.number}
            <dt>{L.number}</dt>
            <dd>{doc.number}</dd>
          {/if}
          <dt>{L.issueDate}</dt>
          <dd>{doc.issueDate}</dd>
          <dt>{L.dueDate}</dt>
          <dd>{doc.dueDate}</dd>
        </dl>
      </div>
    </header>

    <section class="parties">
      <div class="billto">
        <p class="cap">{L.billTo}</p>
        <p class="client">{doc.billTo.name}</p>
        {#if doc.billTo.contactName && doc.billTo.contactName !== doc.billTo.name}<p>{doc.billTo.contactName}</p>{/if}
        {#each doc.billTo.addressLines as line}<p>{line}</p>{/each}
        {#if doc.billTo.email}<p class="quiet gap">{doc.billTo.email}</p>{/if}
        {#if doc.period}<p class="quiet period">{L.period} {doc.period}</p>{/if}
      </div>
      <div class="due" data-void={doc.status === 'void'}>
        <p class="cap">{paid || doc.status === 'void' ? L.total : L.amountDue}</p>
        <p class="sum">{doc.total}</p>
        <p class="quiet">{paid && doc.paidOn ? `${L.paidOn} ${doc.paidOn}` : `${L.dueDate} ${doc.dueDate}`}</p>
      </div>
    </section>

    <table>
      <thead>
        <tr>
          <th scope="col">{L.description}</th>
          <th scope="col" class="n">{L.hours}</th>
          <th scope="col" class="n">{L.rate}</th>
          <th scope="col" class="n">{L.amount}</th>
        </tr>
      </thead>
      <tbody>
        {#each doc.lines as line}
          <tr>
            <td>{line.description || '—'}</td>
            <td class="n">{line.kind === 'charge' ? '—' : line.hours}</td>
            <td class="n">{line.kind === 'charge' ? '—' : line.rate}</td>
            <td class="n">{line.amount}</td>
          </tr>
        {:else}
          <tr><td colspan="4" class="none">{t('paper.noLines')}</td></tr>
        {/each}
      </tbody>
    </table>

    <dl class="totals">
      <!-- As in the PDF: a subtotal is only worth a row when a discount or tax changes it. -->
      {#if doc.discount || doc.tax}
        <dt>{L.subtotal}</dt>
        <dd>{doc.subtotal}</dd>
      {/if}
      {#if doc.discount}
        <dt>{doc.discount.label}</dt>
        <dd>{doc.discount.amount}</dd>
      {/if}
      {#if doc.tax}
        <dt>{doc.tax.label}</dt>
        <dd>{doc.tax.amount}</dd>
      {/if}
      <dt class="grand" class:alone={!doc.discount && !doc.tax}>{L.total} ({doc.currency})</dt>
      <dd class="grand" class:alone={!doc.discount && !doc.tax}>{doc.total}</dd>
    </dl>

    {#if doc.paymentInstructions.length}
      <section class="pay">
        <p class="cap strong">{L.paymentInstructions}</p>
        {#each doc.paymentInstructions as line}<p>{line}</p>{/each}
      </section>
    {/if}
    {#if doc.notes.length}
      <section class="notes">
        {#each doc.notes as line}<p>{line}</p>{/each}
      </section>
    {/if}
    <!-- As in the PDF, where the tax number prints at the foot of every page beside the name. -->
    {#if doc.from.taxId}
      <footer class="foot">{doc.from.name} · {L.taxId} {doc.from.taxId}</footer>
    {/if}
  </article>
</div>

<style>
  /* Sizes are in em of a font size tied to the sheet's width, so the page scales like a real one. */
  .sheet {
    --ratio: 1.4142;
    container-type: inline-size;
    color-scheme: light;
  }
  .sheet[data-paper='Letter'] {
    --ratio: 1.2941;
  }
  .paper {
    --p-ink: #0e1f29;
    --p-ink-2: #4a5d66;
    --p-rule: #b9c6cb;
    --p-accent: #013441;
    min-height: calc(100cqw * var(--ratio));
    padding: 8cqw 8cqw 7cqw;
    background: #fff;
    color: var(--p-ink);
    font-size: max(1.68cqw, 7px);
    line-height: 1.4;
    box-shadow: var(--shadow-paper);
    border-radius: 2px;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
  .quiet {
    color: var(--p-ink-2);
    font-size: 0.95em;
  }
  .gap {
    margin-top: 0.4em;
  }
  .top {
    display: flex;
    justify-content: space-between;
    gap: 4em;
  }
  .from {
    color: var(--p-ink-2);
    font-size: 0.95em;
  }
  .biz.tight {
    margin-bottom: 0.1em;
  }
  .second {
    margin-bottom: 0.6em;
    font-size: 1.08em;
    color: var(--p-ink);
  }
  .biz {
    margin-bottom: 0.5em;
    font-size: 1.65em;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: var(--p-accent);
  }
  .meta {
    flex: none;
    text-align: right;
  }
  .title {
    font-size: 3em;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.02em;
  }
  .mark {
    margin-top: 0.3em;
    font-size: 1.2em;
    font-weight: 700;
    color: var(--p-ink-2);
  }
  .mark[data-void='true'] {
    color: oklch(0.52 0.19 28);
  }
  .meta dl {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: end;
    align-items: baseline;
    gap: 0.35em 2em;
    margin: 1.1em 0 0;
    font-variant-numeric: tabular-nums;
  }
  .meta dt {
    color: var(--p-ink-2);
    font-size: 0.9em;
    text-align: left;
  }
  .meta dd {
    margin: 0;
  }
  .cap {
    margin-bottom: 0.3em;
    font-size: 0.9em;
    font-weight: 700;
    color: var(--p-ink-2);
  }
  .cap.strong {
    color: var(--p-ink);
  }
  .parties {
    display: flex;
    justify-content: space-between;
    gap: 3em;
    margin-top: 4em;
  }
  .client {
    margin-bottom: 0.15em;
    font-size: 1.25em;
    font-weight: 700;
  }
  .period {
    margin-top: 0.9em;
  }
  .due {
    flex: none;
    text-align: right;
  }
  .sum {
    font-size: 2em;
    font-weight: 700;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
  }
  .due[data-void='true'] .sum {
    color: var(--p-ink-2);
    text-decoration: line-through;
  }
  table {
    width: 100%;
    margin-top: 3.4em;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  th {
    padding: 0 0 0.7em;
    border-bottom: 1.5px solid var(--p-ink);
    font-size: 0.9em;
    font-weight: 700;
    color: var(--p-ink-2);
    text-align: left;
    white-space: nowrap;
  }
  td {
    padding: 0.85em 0;
    border-bottom: 1px solid var(--p-rule);
    vertical-align: top;
  }
  tbody tr:last-child td {
    border-bottom: 1.5px solid var(--p-ink);
  }
  th.n,
  td.n {
    padding-left: 2em;
    text-align: right;
    white-space: nowrap;
  }
  td.none {
    padding-block: 2em;
    color: var(--p-ink-2);
  }
  .totals {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    width: max-content;
    min-width: 48%;
    max-width: 100%;
    gap: 0.55em 0;
    margin: 1.4em 0 0 auto;
    font-variant-numeric: tabular-nums;
  }
  .totals dt {
    color: var(--p-ink-2);
  }
  .totals dd {
    margin: 0;
    padding-left: 2em;
    text-align: right;
  }
  /* Both cells stretch to the row's height so their top borders meet as one rule. */
  .totals .grand {
    align-self: stretch;
    display: flex;
    align-items: flex-end;
    justify-content: flex-end;
    margin-top: 0.2em;
    padding-top: 0.6em;
    border-top: 1.5px solid var(--p-ink);
    font-weight: 700;
    color: var(--p-ink);
  }
  /* As in the PDF: no rule when Total is the only row, because the table's closing rule is right above it. */
  .totals .grand.alone {
    border-top-color: transparent;
    margin-top: 0;
    padding-top: 0;
  }
  .totals dt.grand {
    justify-content: flex-start;
    padding-bottom: 0.2em;
  }
  .totals dd.grand {
    margin-top: 0.138em;
    padding-top: 0.414em;
    font-size: 1.45em;
    line-height: 1.1;
  }
  .pay {
    margin-top: 4em;
  }
  .notes {
    margin-top: 1.6em;
    color: var(--p-ink-2);
  }
  .foot {
    margin-top: 4em;
    font-size: 0.8em;
    color: var(--p-ink-2);
  }
</style>
