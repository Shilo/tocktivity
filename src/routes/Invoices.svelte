<script lang="ts">
  /*
    Invoices: the list, and under it the builder (`/invoices/new`, `/invoices/<id>/time`) and one
    invoice (`/invoices/<id>`). The list leads with what can be invoiced now, because that is why
    people come here: each pile of finished time is a row with one verb, "Invoice".
  */
  import InvoiceBuilder from '../components/invoice/InvoiceBuilder.svelte';
  import InvoiceView from '../components/invoice/InvoiceView.svelte';
  import Dur from '../components/Dur.svelte';
  import Menu from '../components/Menu.svelte';
  import { app, clientOf, projectOf, readFailed, repo, run } from '$lib/state/app.svelte';
  import { route } from '$lib/ui/router.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { entrySeconds } from '$lib/domain/time';
  import { addDays, toLocalDate } from '$lib/domain/dates';
  import { buildTimeLines, displayStatus } from '$lib/domain/invoice';
  import { currencyDigits, formatMoney } from '$lib/domain/money';
  import { resolveRate } from '$lib/domain/rates';
  import type { Id, Invoice, TimeEntry } from '$lib/domain/types';

  const sub = $derived(route.parts[1] ?? '');
  const mode = $derived(!sub ? 'list' : sub === 'new' ? 'new' : route.parts[2] === 'time' ? 'time' : 'view');

  interface Waiting {
    clientId: Id;
    seconds: number;
    count: number;
    /** What the time is worth before tax; null while some of it has no hourly rate. */
    amount: number | null;
  }

  let invoices = $state.raw<Invoice[]>([]);
  let waiting = $state.raw<Waiting[]>([]);
  let loaded = $state(false);
  let filter = $state<'all' | 'open' | 'paid' | 'void'>('all');

  const today = $derived(toLocalDate(clock.now));
  const settings = $derived(app.settings);

  /** The same sum the builder will show: one line per task, each rounded on its own. */
  function worth(clientId: Id, entries: TimeEntry[]): number | null {
    const client = clientOf(clientId);
    const rated: TimeEntry[] = [];
    for (const e of entries) {
      const rate = e.rate ?? (client ? resolveRate(projectOf(e.projectId) ?? { rate: null }, client).rate : null);
      if (rate === null) return null;
      rated.push(e.rate === null ? { ...e, rate } : e);
    }
    return buildTimeLines(rated, 'task', (id) => projectOf(id)?.name).reduce((sum, l) => sum + l.amount, 0);
  }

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
      const map = new Map<Id, TimeEntry[]>();
      for (const e of open) {
        if (e.stoppedAt === null || entrySeconds(e) <= 0) continue;
        const list = map.get(e.clientId);
        if (list) list.push(e);
        else map.set(e.clientId, [e]);
      }
      waiting = [...map.entries()]
        .map(([clientId, list]) => ({ clientId, count: list.length, seconds: list.reduce((s, e) => s + entrySeconds(e), 0), amount: worth(clientId, list) }))
        .sort((a, b) => b.seconds - a.seconds);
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

  const liveMoney = (m: number): string => {
    const currency = settings?.currency ?? 'USD';
    return formatMoney(m, currency, currencyDigits(currency), settings?.locale ?? 'en-US');
  };
  function money(i: Invoice): string {
    const currency = i.snapshot?.currency ?? settings?.currency ?? 'USD';
    const digits = i.snapshot?.currencyDigits ?? currencyDigits(currency);
    return formatMoney(i.totals.total, currency, digits, i.snapshot?.locale ?? settings?.locale ?? 'en-US');
  }
  /** A date in a list: the year is printed only when it is not this one. */
  function showDate(d: string): string {
    const opts: Intl.DateTimeFormatOptions = d.slice(0, 4) === today.slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
    return new Intl.DateTimeFormat(settings?.locale, opts).format(new Date(`${d}T12:00:00`));
  }
  function word(i: Invoice): string {
    const s = displayStatus(i, today);
    if (s === 'draft') return '';
    if (s === 'paid') return i.paidOn ? `Paid ${showDate(i.paidOn)}` : 'Paid';
    if (s === 'void') return 'Void';
    return s === 'overdue' ? `Overdue · ${showDate(i.dueDate)}` : `Due ${showDate(i.dueDate)}`;
  }

  async function markPaid(i: Invoice, on: string): Promise<void> {
    const paid = await run(`Marking ${i.number} as paid`, (r) => r.markPaid(i.id, i.rev, on));
    if (!paid) return;
    toast(`${i.number} paid.`, { actionLabel: 'Undo', action: () => void run(`Marking ${i.number} as unpaid`, (r) => r.unmarkPaid(paid.id, paid.rev)) });
  }
  const markUnpaid = (i: Invoice): Promise<unknown> => run(`Marking ${i.number} as unpaid`, (r) => r.unmarkPaid(i.id, i.rev));
</script>

{#if mode === 'new'}
  {#key route.path}<InvoiceBuilder initialClient={route.parts[2] ?? ''} />{/key}
{:else if mode === 'time'}
  {#if draftOf}
    {#key draftOf.id}<InvoiceBuilder draft={draftOf} />{/key}
  {:else if loaded}
    <div class="page">
      <h1 class="vh">Draft not found</h1>
      <p class="none muted">This draft is gone: it was issued or deleted. <a href="#/invoices">Invoices</a></p>
    </div>
  {/if}
{:else if mode === 'view'}
  {#key sub}<InvoiceView id={sub} />{/key}
{:else}
  <div class="page">
    <h1 class="vh">Invoices</h1>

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
                  <span class="facts">
                    <span class="count">{w.count} {w.count === 1 ? 'entry' : 'entries'}<span class="vh">{' not yet invoiced, '}</span></span>
                    <span class="len"><Dur seconds={w.seconds} exact={false} /></span>
                    <span class="num amt">{#if w.amount !== null}{liveMoney(w.amount)}{:else}<span class="tag">No rate yet</span>{/if}</span>
                  </span>
                  <span class="btn go">Invoice</span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if invoices.length}
        <section aria-labelledby="inv-all">
          <div class="list-head">
            <h2 id="inv-all" class="vh">All invoices</h2>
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
                <li class="inv-row">
                  <a class="rowlink inv" href="#/invoices/{i.id}" data-void={s === 'void'}>
                    <span class="num no">{i.number ?? 'Draft'}</span>
                    <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{i.snapshot?.client.name ?? c?.name ?? 'Unknown client'}</b></span>
                    <span class="status" data-s={s}>{word(i)}</span>
                    <span class="num total">{money(i)}</span>
                  </a>
                  {#if i.status === 'issued' || i.status === 'paid'}
                    <span class="row-menu">
                      <Menu label="Payment for {i.number}">
                        {#if i.status === 'issued'}
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(i, today)}>Paid today</button>
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(i, addDays(today, -1))}>Paid yesterday</button>
                        {:else}
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markUnpaid(i)}>Mark unpaid</button>
                        {/if}
                      </Menu>
                    </span>
                  {/if}
                </li>
              {/each}
            </ul>
          {:else}
            <p class="muted none">None.</p>
          {/if}
        </section>
      {:else if !waiting.length}
        <p class="muted none">No invoices yet. Finished time shows up here, ready to invoice.</p>
      {/if}
    {/if}
  </div>
{/if}

<style>
  section {
    margin-top: var(--s5);
  }
  section h2 {
    font-size: var(--t-md);
    padding-bottom: var(--s2);
  }
  .list-head {
    display: flex;
    padding-bottom: var(--s3);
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

  /* ---------- Ready to invoice: the pile of time, and its one verb ---------- */
  .ready {
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: var(--s4);
  }
  .facts {
    display: flex;
    align-items: baseline;
    gap: var(--s4);
    min-width: 0;
  }
  .count {
    font-size: var(--t-sm);
    color: var(--ink-2);
    white-space: nowrap;
  }
  .len {
    min-width: 3.75rem;
    text-align: right;
    font-size: var(--t-lg);
    font-weight: 500;
  }
  .amt {
    min-width: 6.5rem;
    text-align: right;
    font-weight: 600;
  }
  .tag {
    font-size: var(--t-xs);
    font-weight: 400;
    color: var(--ink-3);
  }
  .ready:hover .go {
    border-color: var(--ink-2);
  }

  /* ---------- Issued invoices ---------- */
  .inv-row {
    position: relative;
  }
  .inv {
    grid-template-columns: 6.5rem minmax(0, 1fr) 9rem 7rem;
    align-items: baseline;
    column-gap: var(--s4);
    /* Room for the row's menu, on every row, so the totals share one edge. */
    padding-right: calc(var(--hit) + var(--s3));
  }
  .row-menu {
    /* Centred without a transform: a transform would trap the open menu under the rows below. */
    position: absolute;
    top: 0;
    bottom: 0;
    right: calc(-1 * var(--s2));
    display: flex;
    align-items: center;
  }
  .no {
    font-weight: 600;
  }
  .status {
    white-space: nowrap;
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
    padding-block: var(--s5);
    font-size: var(--t-sm);
  }

  @container desk (max-width: 39.99rem) {
    .ready {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas:
        'who go'
        'facts go';
      row-gap: 0.125rem;
    }
    .ready .who {
      grid-area: who;
    }
    .ready .facts {
      grid-area: facts;
      flex-wrap: wrap;
      gap: 0 var(--s3);
      padding-left: 1.125rem;
    }
    .ready .go {
      grid-area: go;
    }
    .len,
    .amt {
      min-width: 0;
      font-size: var(--t-sm);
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
    .inv .status {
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
