<script lang="ts">
  /*
    Everything tracked, newest first. An entry belongs to the day it started on, and every total is the
    sum of the rows under it, so the page always adds up.
  */
  import EntryPanel from '../components/EntryPanel.svelte';
  import Icon from '../components/Icon.svelte';
  import Dur from '../components/Dur.svelte';
  import { app, clientOf, projectOf, readFailed, repo } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { timeOfDay } from '$lib/ui/format';
  import { download } from '$lib/ui/download';
  import { entrySeconds, liveSeconds, timerState } from '$lib/domain/time';
  import { addDays, addMonths, localDayStart, monthStartOf, periodStart, toLocalDate, weekStartOf, type Period } from '$lib/domain/dates';
  import { csvFileName, entriesToCsv } from '$lib/db/csv';
  import type { EntryQuery, Id, Invoice, LocalDate, TimeEntry } from '$lib/domain/types';

  type Preset = 'week' | 'last-week' | 'month' | 'last-month' | 'all' | 'custom';

  let preset = $state<Preset>('month');
  let from = $state<LocalDate>('');
  let to = $state<LocalDate>('');
  let clientId = $state('');
  let projectId = $state('');
  let billing = $state<'all' | 'uninvoiced' | 'invoiced'>('all');
  let text = $state('');
  let groupBy = $state<Period>('day');
  let limit = $state(150);
  let moreFilters = $state(false);
  let editing = $state<Id | 'new' | null>(null);

  /** What the database returned for the period, client and project. Search and the invoicing filter narrow it in memory. */
  let fetched = $state.raw<TimeEntry[]>([]);
  let invoices = $state.raw<Map<Id, Invoice>>(new Map());
  let loaded = $state(false);
  /** True while the list on screen belongs to an earlier choice of filters. */
  let pending = $state(false);
  let seq = 0;

  const weekStart = $derived(app.settings?.weekStart ?? 1);
  const today = $derived(toLocalDate(clock.now));
  const range = $derived.by<{ from?: LocalDate; to?: LocalDate }>(() => {
    switch (preset) {
      case 'week':
        return { from: weekStartOf(today, weekStart), to: today };
      case 'last-week': {
        const start = addDays(weekStartOf(today, weekStart), -7);
        return { from: start, to: addDays(start, 6) };
      }
      case 'month':
        return { from: monthStartOf(today), to: today };
      case 'last-month': {
        const start = addMonths(monthStartOf(today), -1);
        return { from: start, to: addDays(monthStartOf(today), -1) };
      }
      case 'custom':
        return { from: from || undefined, to: to || undefined };
      default:
        return {};
    }
  });
  /** A filter that is narrowing the list is never hidden. */
  const extraSet = $derived(!!clientId || billing !== 'all' || !!text.trim());
  const projects = $derived(app.projects.filter((p) => p.clientId === clientId));

  $effect(() => {
    void app.version;
    const q: EntryQuery = { ...range };
    if (clientId) q.clientId = clientId;
    if (projectId) q.projectId = projectId;
    const mine = ++seq;
    pending = true;
    Promise.all([repo().queryEntries(q), repo().listInvoices()]).then(([found, inv]) => {
      if (mine !== seq) return; // A newer query has started; drop this answer.
      fetched = found; // newest first already
      invoices = new Map(inv.map((i) => [i.id, i]));
      loaded = true;
      pending = false;
    }, readFailed);
  });

  /*
    Typing in the search field must never wait for the database: with years of entries a read takes a few
    hundred milliseconds, and one read per keystroke would leave the list seconds behind the typing.
  */
  const rows = $derived.by(() => {
    const needle = text.trim().toLowerCase();
    if (!needle && billing === 'all') return fetched;
    const invoiced = billing === 'invoiced';
    return fetched.filter(
      (e) => (billing === 'all' || (e.invoiceId !== undefined) === invoiced) && (!needle || e.description.toLowerCase().includes(needle)),
    );
  });

  /*
    Finished entries never change with the clock, so their sums are worked out once per query. Each tick
    only adds the few entries still running, which keeps ten thousand rows cheap while a timer runs.
  */
  const settled = $derived.by(() => {
    let all = 0;
    let billable = 0;
    let open = 0;
    const byGroup = new Map<LocalDate, number>();
    const live: { entry: TimeEntry; key: LocalDate }[] = [];
    for (const e of rows) {
      const key = periodStart(toLocalDate(e.startedAt), groupBy, weekStart);
      if (e.stoppedAt === null) {
        live.push({ entry: e, key });
        continue;
      }
      const s = entrySeconds(e);
      all += s;
      if (e.billable) billable += s;
      if (e.billable && !e.invoiceId) open += s;
      byGroup.set(key, (byGroup.get(key) ?? 0) + s);
    }
    return { all, billable, open, byGroup, live };
  });

  const totals = $derived.by(() => {
    let { all, billable, open } = settled;
    for (const { entry } of settled.live) {
      const s = liveSeconds(entry, clock.now);
      all += s;
      if (entry.billable) billable += s;
      if (entry.billable && !entry.invoiceId) open += s;
    }
    return { all, billable, open };
  });

  interface Group {
    key: LocalDate;
    seconds: number;
    rows: TimeEntry[];
  }
  const groups = $derived.by<Group[]>(() => {
    const out: Group[] = [];
    let current: Group | undefined;
    for (const e of rows.slice(0, limit)) {
      const key = periodStart(toLocalDate(e.startedAt), groupBy, weekStart);
      if (!current || current.key !== key) {
        current = { key, seconds: 0, rows: [] };
        out.push(current);
      }
      current.rows.push(e);
    }
    // Totals come from every matching row, not only the ones drawn.
    const running = new Map<LocalDate, number>();
    for (const { entry, key } of settled.live) running.set(key, (running.get(key) ?? 0) + liveSeconds(entry, clock.now));
    for (const g of out) g.seconds = (settled.byGroup.get(g.key) ?? 0) + (running.get(g.key) ?? 0);
    return out;
  });

  const locale = $derived(app.settings?.locale);
  const dayFmt = $derived(new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }));
  const shortDay = $derived(new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }));
  const monthFmt = $derived(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }));
  const dateFmt = $derived(new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }));

  function heading(key: LocalDate): string {
    const ms = localDayStart(key) + 12 * 3600e3;
    if (groupBy === 'month') return monthFmt.format(ms);
    if (groupBy === 'week') return `Week of ${dateFmt.format(ms)}`;
    if (key === today) return `Today, ${dateFmt.format(ms)}`;
    if (key === addDays(today, -1)) return `Yesterday, ${dateFmt.format(ms)}`;
    return dayFmt.format(ms);
  }

  function when(e: TimeEntry): string {
    const first = e.segments[0]!;
    const last = e.segments[e.segments.length - 1]!;
    const start = timeOfDay(first.start, locale);
    const prefix = groupBy === 'day' ? '' : `${shortDay.format(first.start)} · `;
    if (e.stoppedAt === null) return `${prefix}${start} – ${last.end === null ? 'now' : 'paused'}`;
    const end = last.end ?? e.stoppedAt;
    const endDay = toLocalDate(end);
    const startDay = toLocalDate(first.start);
    const plus = endDay === startDay ? '' : endDay === addDays(startDay, 1) ? ' (next day)' : ` (${dateFmt.format(end)})`;
    return `${prefix}${start} – ${timeOfDay(end, locale)}${plus}`;
  }

  function exportCsv(): void {
    const now = Date.now();
    const csv = entriesToCsv([...rows].reverse(), {
      clients: app.clients,
      projects: app.projects,
      invoices: [...invoices.values()],
      currency: app.settings?.currency ?? 'USD',
      now,
    });
    download(csvFileName(now), csv, 'text/csv;charset=utf-8');
  }

  const filtered = $derived(!!clientId || !!projectId || billing !== 'all' || !!text.trim() || preset !== 'all');
</script>

<div class="page">
  <div class="page-head">
    <h1>History</h1>
    <div class="actions">
      <button type="button" class="btn quiet" onclick={exportCsv} disabled={!rows.length || pending}><Icon name="download" size={16} />Export CSV</button>
      <button type="button" class="btn" onclick={() => (editing = 'new')} disabled={!app.clients.length}><Icon name="plus" size={16} />Add time</button>
    </div>
  </div>

  <form class="filters" role="search" aria-label="Filter history" onsubmit={(e) => e.preventDefault()}>
    <div class="field">
      <label for="h-range">Period</label>
      <select id="h-range" class="select" bind:value={preset}>
        <option value="week">This week</option>
        <option value="last-week">Last week</option>
        <option value="month">This month</option>
        <option value="last-month">Last month</option>
        <option value="all">All time</option>
        <option value="custom">Custom dates</option>
      </select>
    </div>
    {#if preset === 'custom'}
      <div class="field">
        <label for="h-from">From</label>
        <input id="h-from" class="input" type="date" bind:value={from} max={to || undefined} />
      </div>
      <div class="field">
        <label for="h-to">To</label>
        <input id="h-to" class="input" type="date" bind:value={to} min={from || undefined} />
      </div>
    {/if}
    <!-- On a phone the other filters stay folded away until asked for, so entries show on the first screen. -->
    {#if !extraSet}
      <button type="button" class="btn more-filters" aria-expanded={moreFilters} aria-controls="h-extra" onclick={() => (moreFilters = !moreFilters)}>
        {moreFilters ? 'Fewer filters' : 'More filters'}
      </button>
    {/if}
    <div class="extra" id="h-extra" data-open={moreFilters || extraSet}>
    <div class="field">
      <label for="h-client">Client</label>
      <select id="h-client" class="select" bind:value={clientId} onchange={() => (projectId = '')}>
        <option value="">All clients</option>
        {#each app.clients as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
      </select>
    </div>
    {#if clientId && projects.length}
      <div class="field">
        <label for="h-project">Project</label>
        <select id="h-project" class="select" bind:value={projectId}>
          <option value="">All projects</option>
          {#each projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
        </select>
      </div>
    {/if}
    <div class="field">
      <label for="h-billing">Invoicing</label>
      <select id="h-billing" class="select" bind:value={billing}>
        <option value="all">All time entries</option>
        <option value="uninvoiced">Not yet invoiced</option>
        <option value="invoiced">Invoiced</option>
      </select>
    </div>
    <div class="field search">
      <label for="h-text">Search notes</label>
      <input id="h-text" class="input" type="search" bind:value={text} placeholder="e.g. homepage" />
    </div>
    </div>
  </form>

  <!-- A slow read (years of entries) keeps the old list on screen, dimmed, until the new one is ready. -->
  <div class="results" aria-busy={pending}>
  {#if loaded && rows.length}
    <div class="summary">
      <p>
        <span class="big"><Dur seconds={totals.all} /></span> tracked in {rows.length}
        {rows.length === 1 ? 'entry' : 'entries'}{#if totals.open > 0}, <Dur seconds={totals.open} /> not yet invoiced{/if}{#if totals.billable !== totals.all}, <Dur seconds={totals.all - totals.billable} /> not billable{/if}.
      </p>
      <div class="seg" role="group" aria-label="Total by">
        {#each [['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as [value, label] (value)}
          <button type="button" aria-pressed={groupBy === value} onclick={() => (groupBy = value as Period)}>{label}</button>
        {/each}
      </div>
    </div>

    {#each groups as g (g.key)}
      <section class="group" aria-label={heading(g.key)}>
        <header>
          <h2>{heading(g.key)}</h2>
          <span class="total"><Dur seconds={g.seconds} /></span>
        </header>
        <ul class="ledger">
          {#each g.rows as e (e.id)}
            {@const c = clientOf(e.clientId)}
            {@const p = projectOf(e.projectId)}
            {@const inv = e.invoiceId ? invoices.get(e.invoiceId) : undefined}
            {@const phase = timerState(e)}
            <li>
              <button type="button" class="rowlink entry" onclick={() => (editing = e.id)}>
                <span class="when num">{when(e)}</span>
                <span class="what">
                  <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? 'Unknown client'}</b>{#if p}<span class="proj">{p.name}</span>{/if}</span>
                  {#if e.description}<span class="desc">{e.description}</span>{/if}
                </span>
                <span class="tags">
                  {#if phase === 'running'}<span>Running</span>
                  {:else if phase === 'paused'}<span>Paused</span>
                  {:else if inv}<span>{inv.number ?? 'On a draft'}</span>
                  {:else if !e.billable}<span>Not billable</span>{/if}
                </span>
                <span class="len"><Dur seconds={liveSeconds(e, clock.now)} live={phase !== 'stopped'} /></span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}

    {#if rows.length > limit}
      <p class="more">
        Showing the newest {limit} of {rows.length}.
        <button type="button" class="link" onclick={() => (limit += 300)}>Show more</button>
      </p>
    {/if}
  {:else if loaded}
    <div class="empty">
      {#if !app.clients.length}
        <h2>No time tracked yet</h2>
        <p>When you stop a timer it lands here, grouped by day, ready to check, correct and invoice. <a href="#/">Start a timer</a></p>
      {:else if filtered}
        <h2>Nothing matches these filters</h2>
        <p>Try a longer period or clear the search.</p>
        <button type="button" class="btn" onclick={() => ((preset = 'all'), (clientId = ''), (projectId = ''), (billing = 'all'), (text = ''))}>Show everything</button>
      {:else}
        <h2>No time tracked yet</h2>
        <p>Stopped timers land here. You can also add time by hand.</p>
      {/if}
    </div>
  {/if}
  </div>
</div>

<EntryPanel target={editing} onclose={() => (editing = null)} />

<style>
  .actions {
    display: flex;
    gap: var(--s2);
  }
  .filters {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
    gap: var(--s3);
    align-items: end;
  }
  .extra {
    display: contents;
  }
  .more-filters {
    display: none;
  }
  @container desk (max-width: 39.99rem) {
    .extra[data-open='false'] {
      display: none;
    }
    .more-filters {
      display: inline-flex;
    }
  }
  .results[aria-busy='true'] {
    opacity: 0.55;
    transition: opacity 150ms 200ms; /* a read that takes under a fifth of a second never flickers */
  }

  .summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s3);
    margin-top: var(--s5);
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .summary :global(.dur) {
    color: var(--ink);
    font-size: var(--t-md);
    font-weight: 500;
  }
  .summary .big {
    margin-right: 0.15em;
  }
  .group {
    margin-top: var(--s6);
  }
  .group header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: var(--s2);
  }
  .group h2 {
    font-size: var(--t-md);
  }
  .total {
    font-size: var(--t-lg);
    font-weight: 600;
  }
  .entry {
    grid-template-columns: 10.5rem minmax(0, 1fr) auto 4.75rem;
    align-items: baseline;
    column-gap: var(--s4);
  }
  .when {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .what {
    display: grid;
    min-width: 0;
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
  .proj {
    color: var(--ink-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .proj::before {
    content: '·';
    margin-right: 0.4em;
    color: var(--ink-3);
  }
  .desc {
    padding-left: 1.125rem;
    color: var(--ink-2);
    font-size: var(--t-sm);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tags {
    color: var(--ink-3);
    font-size: var(--t-xs);
    white-space: nowrap;
  }
  .len {
    justify-self: end;
    font-size: var(--t-lg);
    font-weight: 500;
  }
  .more {
    margin-top: var(--s5);
    color: var(--ink-2);
    font-size: var(--t-sm);
  }

  @container desk (max-width: 39.99rem) {
    .entry {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas:
        'what len'
        'when tags';
      row-gap: 0.125rem;
    }
    .what {
      grid-area: what;
    }
    .when {
      grid-area: when;
      padding-left: 1.125rem;
      font-size: var(--t-xs);
    }
    .tags {
      grid-area: tags;
      justify-self: end;
    }
    .len {
      grid-area: len;
    }
  }
</style>
