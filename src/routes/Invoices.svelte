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
  import { t } from 'whisper-i18n/svelte';
  import { app, clientOf, formatLocale, projectOf, readFailed, repo, run } from '$lib/state/app.svelte';
  import { route } from '$lib/ui/router.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { entrySeconds } from '$lib/domain/time';
  import { addDays, toLocalDate } from '$lib/domain/dates';
  import { buildTimeLines, displayStatus } from '$lib/domain/invoice';
  import { currencyDigits } from '$lib/domain/money';
  import { formatMoney } from '$lib/domain/money-text';
  import { resolveRate } from '$lib/domain/rates';
  import type { WhisperKey } from 'whisper-i18n';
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
  type Filter = 'all' | 'open' | 'paid' | 'void';
  let filter = $state<Filter>('all');
  const FILTERS: [Filter, WhisperKey][] = [
    ['all', 'invoices.filterAll'],
    ['open', 'invoices.filterUnpaid'],
    ['paid', 'invoices.filterPaid'],
    ['void', 'invoices.filterVoid'],
  ];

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
    return buildTimeLines(rated, 'task', (id) => projectOf(id)?.name, '').reduce((sum, l) => sum + l.amount, 0);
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
    return formatMoney(m, currency, currencyDigits(currency), formatLocale());
  };
  function money(i: Invoice): string {
    const currency = i.snapshot?.currency ?? settings?.currency ?? 'USD';
    const digits = i.snapshot?.currencyDigits ?? currencyDigits(currency);
    return formatMoney(i.totals.total, currency, digits, formatLocale());
  }
  /** A date in a list: the year is printed only when it is not this one. */
  function showDate(d: string): string {
    const opts: Intl.DateTimeFormatOptions = d.slice(0, 4) === today.slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
    return new Intl.DateTimeFormat(formatLocale(), opts).format(new Date(`${d}T12:00:00`));
  }
  function word(i: Invoice): string {
    const s = displayStatus(i, today);
    if (s === 'draft') return '';
    if (s === 'paid') return i.paidOn ? t('invoices.paidOn', { date: showDate(i.paidOn) }) : t('invoices.paid');
    if (s === 'void') return t('invoices.void');
    return t(s === 'overdue' ? 'invoices.overdueSince' : 'invoices.due', { date: showDate(i.dueDate) });
  }

  async function markPaid(i: Invoice, on: string): Promise<void> {
    const number = i.number ?? '';
    const paid = await run(t('invoices.paidUnsaved', { number }), (r) => r.markPaid(i.id, i.rev, on));
    if (!paid) return;
    toast(t('invoices.markedPaid', { number }), { actionLabel: t('app.undo'), action: () => void markUnpaid(paid) });
  }
  const markUnpaid = (i: Invoice): Promise<unknown> => run(t('invoices.unpaidUnsaved', { number: i.number ?? '' }), (r) => r.unmarkPaid(i.id, i.rev));
</script>

{#if mode === 'new'}
  {#key route.path}<InvoiceBuilder initialClient={route.parts[2] ?? ''} />{/key}
{:else if mode === 'time'}
  {#if draftOf}
    {#key draftOf.id}<InvoiceBuilder draft={draftOf} />{/key}
  {:else if loaded}
    <div class="page">
      <h1 class="vh">{t('invoices.draftMissing')}</h1>
      <p class="none muted">{t('invoices.draftGone')} <a href="#/invoices">{t('nav.invoices')}</a></p>
    </div>
  {/if}
{:else if mode === 'view'}
  {#key sub}<InvoiceView id={sub} />{/key}
{:else}
  <div class="page">
    <h1 class="vh">{t('nav.invoices')}</h1>

    {#if loaded}
      {#if waiting.length}
        <section aria-labelledby="inv-ready">
          <h2 id="inv-ready">{t('invoices.ready')}</h2>
          <ul class="ledger">
            {#each waiting as w (w.clientId)}
              {@const c = clientOf(w.clientId)}
              <li>
                <a class="rowlink ready" href="#/invoices/new/{w.clientId}">
                  <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? t('timer.unknownClient')}</b></span>
                  <span class="facts">
                    <span class="count"><span aria-hidden="true">{t('common.entries', { count: w.count })}</span><span class="vh">{`${t('invoices.notInvoiced', { count: w.count })}, `}</span></span>
                    <span class="len"><Dur seconds={w.seconds} exact={false} /></span>
                    <span class="num amt">{#if w.amount !== null}{liveMoney(w.amount)}{:else}<span class="tag">{t('invoices.noRateYet')}</span>{/if}</span>
                  </span>
                  <span class="btn go">{t('invoices.invoice')}</span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if invoices.length}
        <section aria-labelledby="inv-all">
          <div class="list-head">
            <h2 id="inv-all" class="vh">{t('invoices.all')}</h2>
            <div class="seg" role="group" aria-label={t('common.show')}>
              {#each FILTERS as [value, label] (value)}
                <button type="button" aria-pressed={filter === value} onclick={() => (filter = value)}>{t(label)}</button>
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
                    <span class="num no">{i.number ?? t('invoices.draft')}</span>
                    <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{i.snapshot?.client.name ?? c?.name ?? t('timer.unknownClient')}</b></span>
                    <span class="status" data-s={s}>{word(i)}</span>
                    <span class="num total">{money(i)}</span>
                  </a>
                  {#if i.status === 'issued' || i.status === 'paid'}
                    <span class="row-menu">
                      <Menu label={t('invoices.payment', { number: i.number ?? '' })}>
                        {#if i.status === 'issued'}
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(i, today)}>{t('invoices.paidToday')}</button>
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markPaid(i, addDays(today, -1))}>{t('invoices.paidYesterday')}</button>
                        {:else}
                          <button type="button" role="menuitem" class="menu-item" onclick={() => markUnpaid(i)}>{t('invoices.markUnpaid')}</button>
                        {/if}
                      </Menu>
                    </span>
                  {/if}
                </li>
              {/each}
            </ul>
          {:else}
            <p class="muted none">{t('invoices.none')}</p>
          {/if}
        </section>
      {:else if !waiting.length}
        <p class="muted none">{t('invoices.empty')}</p>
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
    /* Four words in a row: some languages need the room between them. */
    .list-head .seg button {
      padding-inline: 0.5rem;
      white-space: nowrap;
    }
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
