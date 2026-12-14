<script lang="ts">
  /*
    Invoices: the list, and under it the builder (`/invoices/new`, `/invoices/<id>/time`) and one
    invoice (`/invoices/<id>`). The list leads with what can be invoiced now, because that is why
    people come here.
  */
  import InvoiceBuilder from '../components/invoice/InvoiceBuilder.svelte';
  import InvoiceView from '../components/invoice/InvoiceView.svelte';
  import Icon from '../components/Icon.svelte';
  import Dur from '../components/Dur.svelte';
  import { app, clientOf, readFailed, repo } from '$lib/state/app.svelte';
  import { route } from '$lib/ui/router.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { entrySeconds } from '$lib/domain/time';
  import { toLocalDate } from '$lib/domain/dates';
  import { displayStatus } from '$lib/domain/invoice';
  import { currencyDigits, formatMoney } from '$lib/domain/money';
  import type { Id, Invoice } from '$lib/domain/types';

  const sub = $derived(route.parts[1] ?? '');
  const mode = $derived(!sub ? 'list' : sub === 'new' ? 'new' : route.parts[2] === 'time' ? 'time' : 'view');

  let invoices = $state.raw<Invoice[]>([]);
  let waiting = $state.raw<{ clientId: Id; seconds: number; count: number }[]>([]);
  let loaded = $state(false);
  let filter = $state<'all' | 'open' | 'paid' | 'void'>('all');

  const today = $derived(toLocalDate(clock.now));
  const settings = $derived(app.settings);

  let seq = 0;
  $effect(() => {
    void app.version;
    const token = ++seq;
    Promise.all([repo().listInvoices(), repo().queryEntries({ invoiced: false, billable: true })]).then(([inv, open]) => {
      if (token !== seq) return; // A newer read has started.
      invoices = inv.sort((a, b) => {
        // Drafts first, then newest number first.
        if ((a.status === 'draft') !== (b.status === 'draft')) return a.status === 'draft' ? -1 : 1;
        return (b.sequence ?? 0) - (a.sequence ?? 0) || b.createdAt - a.createdAt;
      });
      const map = new Map<Id, { clientId: Id; seconds: number; count: number }>();
      for (const e of open) {
        if (e.stoppedAt === null) continue;
        const s = entrySeconds(e);
        if (s <= 0) continue;
        const w = map.get(e.clientId) ?? { clientId: e.clientId, seconds: 0, count: 0 };
        w.seconds += s;
        w.count += 1;
        map.set(e.clientId, w);
      }
      waiting = [...map.values()].sort((a, b) => b.seconds - a.seconds);
      loaded = true;
    }, readFailed);
  });

  const shown = $derived(
    invoices.filter((i) => {
      if (filter === 'all') return true;
      if (filter === 'open') return i.status === 'draft' || i.status === 'issued';
      return i.status === filter;
    }),
  );
  const draftOf = $derived(mode === 'time' ? (invoices.find((i) => i.id === sub && i.status === 'draft') ?? null) : null);

  function money(i: Invoice): string {
    const currency = i.snapshot?.currency ?? settings?.currency ?? 'USD';
    const digits = i.snapshot?.currencyDigits ?? currencyDigits(currency);
    return formatMoney(i.totals.total, currency, digits, i.snapshot?.locale ?? settings?.locale ?? 'en-US');
  }
  const dateFmt = $derived(new Intl.DateTimeFormat(settings?.locale, { month: 'short', day: 'numeric', year: 'numeric' }));
  const showDate = (d: string): string => dateFmt.format(new Date(`${d}T12:00:00`));
  const WORD = { draft: 'Not issued yet', issued: 'Issued', overdue: 'Overdue', paid: 'Paid', void: 'Void' } as const;

  function detail(i: Invoice): string {
    const s = displayStatus(i, today);
    if (s === 'draft') return '';
    if (s === 'paid') return i.paidOn ? showDate(i.paidOn) : '';
    if (s === 'void') return `Issued ${showDate(i.issueDate)}`;
    return `Due ${showDate(i.dueDate)}`;
  }
</script>

{#if mode === 'new'}
  {#key route.path}<InvoiceBuilder initialClient={route.parts[2] ?? ''} />{/key}
{:else if mode === 'time'}
  {#if draftOf}
    {#key draftOf.id}<InvoiceBuilder draft={draftOf} />{/key}
  {:else if loaded}
    <div class="page">
      <div class="empty">
        <h1>This draft is not available</h1>
        <p>It may have been issued or deleted.</p>
        <a class="btn" href="#/invoices">All invoices</a>
      </div>
    </div>
  {/if}
{:else if mode === 'view'}
  {#key sub}<InvoiceView id={sub} />{/key}
{:else}
  <div class="page">
    <div class="page-head">
      <h1>Invoices</h1>
      <a class="btn primary" href="#/invoices/new"><Icon name="plus" size={16} />New invoice</a>
    </div>

    {#if loaded}
      {#if waiting.length}
        <section aria-labelledby="inv-ready">
          <h2 id="inv-ready">Ready to invoice</h2>
          <ul class="ledger">
            {#each waiting as w (w.clientId)}
              {@const c = clientOf(w.clientId)}
              <li>
                <a class="rowlink ready" href="#/invoices/new/{w.clientId}">
                  <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? 'Unknown client'}</b></span>
                  <span class="muted small">{w.count} {w.count === 1 ? 'entry' : 'entries'} not yet invoiced</span>
                  <span class="len"><Dur seconds={w.seconds} exact={false} /></span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if invoices.length}
        <section aria-labelledby="inv-all">
          <div class="list-head">
            <h2 id="inv-all">All invoices</h2>
            <div class="seg" role="group" aria-label="Show">
              {#each [['all', 'All'], ['open', 'Unpaid'], ['paid', 'Paid'], ['void', 'Void']] as [value, label] (value)}
                <button type="button" aria-pressed={filter === value} onclick={() => (filter = value as typeof filter)}>{label}</button>
              {/each}
            </div>
          </div>
          {#if shown.length}
            <ul class="ledger">
              {#each shown as i (i.id)}
                {@const s = displayStatus(i, today)}
                {@const c = clientOf(i.clientId)}
                <li>
                  <a class="rowlink inv" href="#/invoices/{i.id}" data-void={s === 'void'}>
                    <span class="num no">{i.number ?? 'Draft'}</span>
                    <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{i.snapshot?.client.name ?? c?.name ?? 'Unknown client'}</b></span>
                    <span class="state"><span class="status" data-s={s}>{WORD[s]}</span><span class="muted small">{detail(i)}</span></span>
                    <span class="num total">{money(i)}</span>
                  </a>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="muted none">No invoices here.</p>
          {/if}
        </section>
      {:else if !waiting.length}
        <div class="empty">
          <h2>No invoices yet</h2>
          <p>
            An invoice is built from time you have tracked: choose a client, tick the entries, check the page, issue it and download the PDF.
            Each entry can only ever be on one invoice.
          </p>
          <a class="btn" href="#/">Track some time first</a>
        </div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  section {
    margin-top: var(--s6);
  }
  section h2 {
    font-size: var(--t-md);
    padding-bottom: var(--s2);
  }
  .list-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s2);
    padding-bottom: var(--s2);
  }
  .list-head h2 {
    padding: 0;
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .who b {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .small {
    font-size: var(--t-sm);
  }
  .ready {
    grid-template-columns: minmax(0, 1fr) auto 5.25rem auto;
    align-items: center;
    column-gap: var(--s4);
  }
  .len {
    justify-self: end;
    font-size: var(--t-lg);
    font-weight: 500;
  }
  .inv {
    grid-template-columns: 6.5rem minmax(0, 1fr) minmax(0, 14rem) 7rem;
    align-items: baseline;
    column-gap: var(--s4);
  }
  .no {
    font-weight: 600;
  }
  .state {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--s2);
  }
  .total {
    justify-self: end;
    font-weight: 600;
  }
  .inv[data-void='true'] .total,
  .inv[data-void='true'] .no {
    color: var(--ink-3);
    text-decoration: line-through;
  }
  .none {
    padding-block: var(--s4);
  }

  @container desk (max-width: 39.99rem) {
    .ready {
      grid-template-columns: minmax(0, 1fr) auto auto;
      grid-template-areas:
        'who len go'
        'sub len go';
    }
    .ready .who {
      grid-area: who;
    }
    .ready .small {
      grid-area: sub;
      padding-left: 1.125rem;
    }
    .ready .len {
      grid-area: len;
    }
    .inv {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas:
        'who total'
        'state no';
      row-gap: 0.125rem;
    }
    .inv .who {
      grid-area: who;
    }
    .inv .total {
      grid-area: total;
    }
    .inv .state {
      grid-area: state;
      padding-left: 1.125rem;
    }
    .inv .no {
      grid-area: no;
      justify-self: end;
      font-weight: 400;
      font-size: var(--t-sm);
      color: var(--ink-2);
    }
  }
</style>
