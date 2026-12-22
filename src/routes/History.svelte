<script lang="ts">
  /*
    Everything tracked, newest first. An entry belongs to the day it started on, and every total is the
    sum of the rows under it, so the page always adds up.
  */
  import EntryPanel from '../components/EntryPanel.svelte';
  import Icon from '../components/Icon.svelte';
  import Dur from '../components/Dur.svelte';
  import Menu from '../components/Menu.svelte';
  import { t } from 'whisper-i18n/svelte';
  import type { WhisperKey } from 'whisper-i18n';
  import { app, clientOf, formatLocale, projectOf, readFailed, repo } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { layout } from '$lib/ui/layout.svelte';
  import { timeOfDay } from '$lib/ui/format';
  import { download } from '$lib/ui/download';
  import { entrySeconds, liveSeconds, timerState } from '$lib/domain/time';
  import { addDays, addMonths, localDayStart, monthStartOf, periodStart, toLocalDate, weekStartOf, type Period } from '$lib/domain/dates';
  import { csvFileName, entriesToCsv } from '$lib/db/csv';
  import type { EntryQuery, Id, Invoice, LocalDate, TimeEntry } from '$lib/domain/types';

  type Preset = 'week' | 'last-week' | 'month' | 'last-month' | 'all' | 'custom';
  type Billing = 'all' | 'uninvoiced' | 'invoiced';

  let preset = $state<Preset>('month');
  let from = $state<LocalDate>('');
  let to = $state<LocalDate>('');
  let clientId = $state('');
  let projectId = $state('');
  let billing = $state<Billing>('all');
  let text = $state('');
  let groupBy = $state<Period>('day');
  let limit = $state(150);
  let editing = $state<Id | 'new' | null>(null);
  let searchField = $state<HTMLInputElement>();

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
  const projects = $derived(app.projects.filter((p) => p.clientId === clientId));
  /*
    While the timer board is on screen, running and paused timers are not repeated here as rows: the board
    is where they are controlled. Each day shows them as one quiet line instead.
  */
  const fold = $derived(layout.boardVisible);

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
      if (e.billable && !e.invoiceId) open += s;
      byGroup.set(key, (byGroup.get(key) ?? 0) + s);
    }
    return { all, open, byGroup, live };
  });

  const totals = $derived.by(() => {
    let { all, open } = settled;
    for (const { entry } of settled.live) {
      const s = liveSeconds(entry, clock.now);
      all += s;
      if (entry.billable && !entry.invoiceId) open += s;
    }
    return { all, open };
  });

  interface Live {
    count: number;
    running: number;
    seconds: number;
  }
  interface Group {
    key: LocalDate;
    seconds: number;
    rows: TimeEntry[];
    /** The timers folded into one line, when the board is showing them. */
    live: Live | null;
  }
  const groups = $derived.by<Group[]>(() => {
    const out: Group[] = [];
    let current: Group | undefined;
    for (const e of rows.slice(0, limit)) {
      const key = periodStart(toLocalDate(e.startedAt), groupBy, weekStart);
      if (!current || current.key !== key) {
        current = { key, seconds: 0, rows: [], live: null };
        out.push(current);
      }
      if (fold && e.stoppedAt === null) continue;
      current.rows.push(e);
    }
    // Totals come from every matching row, not only the ones drawn.
    const live = new Map<LocalDate, Live>();
    for (const { entry, key } of settled.live) {
      const l = live.get(key) ?? { count: 0, running: 0, seconds: 0 };
      l.count++;
      if (timerState(entry) === 'running') l.running++;
      l.seconds += liveSeconds(entry, clock.now);
      live.set(key, l);
    }
    for (const g of out) {
      const l = live.get(g.key);
      g.seconds = (settled.byGroup.get(g.key) ?? 0) + (l?.seconds ?? 0);
      g.live = fold ? (l ?? null) : null;
    }
    return out;
  });
  /** Entries drawn as rows. Folded timers are counted on their own line. */
  const count = $derived(rows.length - (fold ? settled.live.length : 0));

  function liveLabel(l: Live): string {
    if (l.running === l.count) return t('history.timersRunning', { count: l.count });
    if (l.running === 0) return t('history.timersPaused', { count: l.count });
    return t('history.timersMixed', { running: l.running, paused: l.count - l.running });
  }

  const locale = $derived(formatLocale());
  const dayFmt = $derived(new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }));
  const shortDay = $derived(new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }));
  const monthFmt = $derived(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }));
  const dateFmt = $derived(new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }));

  function heading(key: LocalDate): string {
    const ms = localDayStart(key) + 12 * 3600e3;
    if (groupBy === 'month') return monthFmt.format(ms);
    if (groupBy === 'week') return t('history.weekOf', { date: dateFmt.format(ms) });
    if (key === today) return t('history.today', { date: dateFmt.format(ms) });
    if (key === addDays(today, -1)) return t('history.yesterday', { date: dateFmt.format(ms) });
    return dayFmt.format(ms);
  }

  function when(e: TimeEntry): string {
    const first = e.segments[0]!;
    const last = e.segments[e.segments.length - 1]!;
    const start = timeOfDay(first.start, locale);
    const prefix = groupBy === 'day' ? '' : `${shortDay.format(first.start)} · `;
    if (e.stoppedAt === null) return prefix + t(last.end === null ? 'history.spanNow' : 'history.spanPaused', { start });
    const at = last.end ?? e.stoppedAt;
    const end = timeOfDay(at, locale);
    const endDay = toLocalDate(at);
    const startDay = toLocalDate(first.start);
    if (endDay === startDay) return prefix + t('history.span', { start, end });
    if (endDay === addDays(startDay, 1)) return prefix + t('history.spanNextDay', { start, end });
    return prefix + t('history.spanOtherDay', { start, end, date: dateFmt.format(at) });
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

  const statuses: [Billing, WhisperKey][] = [
    ['all', 'history.everything'],
    ['uninvoiced', 'history.notInvoiced'],
    ['invoiced', 'history.invoiced'],
  ];
  const totalBy: [Period, WhisperKey][] = [
    ['day', 'history.day'],
    ['week', 'history.week'],
    ['month', 'history.month'],
  ];
  const billingLabel = $derived(t(statuses.find(([value]) => value === billing)![1]));
  /** Something other than the period is narrowing the list. */
  const narrowed = $derived(!!clientId || !!projectId || billing !== 'all' || !!text.trim());

  function clearFilters(): void {
    clientId = '';
    projectId = '';
    billing = 'all';
    text = '';
  }
</script>

<div class="page">
  <h1 class="vh">{t('nav.history')}</h1>

  <div class="toolrow">
    <form class="filters" role="search" aria-label={t('history.filter')} onsubmit={(e) => e.preventDefault()}>
      <select class="select bare" aria-label={t('history.period')} title={t('history.period')} bind:value={preset}>
        <option value="week">{t('history.thisWeek')}</option>
        <option value="last-week">{t('history.lastWeek')}</option>
        <option value="month">{t('common.thisMonth')}</option>
        <option value="last-month">{t('common.lastMonth')}</option>
        <option value="all">{t('history.allTime')}</option>
        <option value="custom">{t('common.customDates')}</option>
      </select>
      <span class="break" aria-hidden="true"></span>
      {#if preset === 'custom'}
        <input class="input date" type="date" aria-label={t('common.from')} title={t('common.from')} bind:value={from} max={to || undefined} data-on={from ? '' : undefined} />
        <input class="input date" type="date" aria-label={t('common.to')} title={t('common.to')} bind:value={to} min={from || undefined} data-on={to ? '' : undefined} />
      {/if}
      <!-- In a narrow pane the client menu is its icon until a client is chosen; then it shows the name like any set filter. -->
      <span class="pick" data-set={clientId ? '' : undefined}>
        <Icon name="clients" size={18} />
        <select class="select bare" aria-label={t('common.client')} title={t('common.client')} bind:value={clientId} onchange={() => (projectId = '')} data-on={clientId ? '' : undefined}>
          <option value="">{t('history.allClients')}</option>
          {#each app.clients as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
        </select>
      </span>
      {#if clientId && projects.length}
        <select class="select bare" aria-label={t('common.project')} title={t('common.project')} bind:value={projectId} data-on={projectId ? '' : undefined}>
          <option value="">{t('history.allProjects')}</option>
          {#each projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
        </select>
      {/if}
      <!-- A filter that is narrowing the list is never hidden: the status is chosen in the menu, its effect shows here. -->
      {#if billing !== 'all'}
        <button type="button" class="chip" aria-label={t('history.clearFilter', { name: billingLabel })} title={t('history.clearThis')} onclick={() => (billing = 'all')}>
          {billingLabel}<Icon name="x" size={14} />
        </button>
      {/if}
      <span class="search" data-on={text.trim() ? '' : undefined}>
        <Icon name="search" size={16} />
        <input type="search" aria-label={t('history.search')} title={t('history.search')} placeholder={t('history.search')} autocomplete="off" bind:this={searchField} bind:value={text} />
        {#if text}
          <button
            type="button"
            class="clear"
            aria-label={t('history.clearSearch')}
            onclick={() => {
              text = '';
              searchField?.focus();
            }}><Icon name="x" size={14} /></button
          >
        {/if}
      </span>
    </form>

    <div class="acts">
      <button type="button" class="btn add" title={t('entry.add')} onclick={() => (editing = 'new')} disabled={!app.clients.length}>
        <Icon name="plus" size={16} /><span class="add-text">{t('entry.add')}</span>
      </button>
      <Menu label={t('common.more')}>
        <div role="group" aria-label={t('common.show')}>
          <div class="menu-label" aria-hidden="true">{t('common.show')}</div>
          {#each statuses as [value, label] (value)}
            <button type="button" role="menuitemradio" class="menu-item" aria-checked={billing === value} onclick={() => (billing = value)}>{t(label)}</button>
          {/each}
        </div>
        <div class="menu-sep" role="separator"></div>
        <div role="group" aria-label={t('history.totalBy')}>
          <div class="menu-label" aria-hidden="true">{t('history.totalBy')}</div>
          {#each totalBy as [value, label] (value)}
            <button type="button" role="menuitemradio" class="menu-item" aria-checked={groupBy === value} onclick={() => (groupBy = value)}>{t(label)}</button>
          {/each}
        </div>
        <div class="menu-sep" role="separator"></div>
        <button type="button" role="menuitem" class="menu-item" onclick={exportCsv} disabled={!rows.length || pending}><Icon name="download" size={16} />{t('history.export')}</button>
      </Menu>
    </div>
  </div>

  <!-- A slow read (years of entries) keeps the old list on screen, dimmed, until the new one is ready. -->
  <div class="results" aria-busy={pending}>
    {#if loaded && rows.length}
      <p class="sum">
        <Dur seconds={totals.all} />
        {#if count > 0}<span class="sep" aria-hidden="true">·</span> {t('common.entries', { count })}{/if}
        <!-- With no figure of its own, "not invoiced" speaks for the whole total. -->
        {#if totals.open > 0}
          <!-- The raw message, cut at its placeholder: the duration is a component, not a string. -->
          {@const [before, after] = t('history.openTime').split('{time}')}
          <span class="sep" aria-hidden="true">·</span>
          {#if totals.open !== totals.all}{before}<Dur seconds={totals.open} />{after}{:else}{t('history.allOpen')}{/if}
        {/if}
      </p>

      {#each groups as g (g.key)}
        <section class="group" aria-label={heading(g.key)}>
          <header>
            <h2>{heading(g.key)}</h2>
            <span class="total"><Dur seconds={g.seconds} /></span>
          </header>
          <ul class="ledger">
            {#if g.live}
              <li class="fold">
                <span>{liveLabel(g.live)}</span>
                <span class="len"><Dur seconds={g.live.seconds} live /></span>
              </li>
            {/if}
            {#each g.rows as e (e.id)}
              {@const c = clientOf(e.clientId)}
              {@const p = projectOf(e.projectId)}
              {@const inv = e.invoiceId ? invoices.get(e.invoiceId) : undefined}
              {@const phase = timerState(e)}
              <li>
                <button type="button" class="rowlink entry" onclick={() => (editing = e.id)}>
                  <span class="when num">{when(e)}</span>
                  <span class="what">
                    <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? t('timer.unknownClient')}</b>{#if p}<span class="proj">{p.name}</span>{/if}</span>
                    {#if e.description}<span class="desc">{e.description}</span>{/if}
                  </span>
                  <span class="tags">
                    {#if phase === 'running'}<span>{t('timer.running')}</span>
                    {:else if phase === 'paused'}<span>{t('timer.paused')}</span>
                    {:else if inv}<span>{inv.number ?? t('history.onDraft')}</span>
                    {:else if !e.billable}<span>{t('common.notBillable')}</span>{/if}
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
          {t('history.shownOf', { shown: limit, total: rows.length })} <span class="sep" aria-hidden="true">·</span> <button type="button" class="link" onclick={() => (limit += 300)}>{t('history.showMore')}</button>
        </p>
      {/if}
    {:else if loaded}
      <div class="empty">
        {#if narrowed}
          <p>{t('history.noMatch')}</p>
          <button type="button" class="btn" onclick={clearFilters}>{t('history.clearFilters')}</button>
        {:else if preset !== 'all' && app.clients.length}
          <p>{t('history.nonePeriod')}</p>
          <button type="button" class="btn" onclick={() => (preset = 'all')}>{t('history.showAll')}</button>
        {:else}
          <p>{t('history.none')}</p>
          {#if !layout.boardVisible}<a class="btn" href="#/">{t('start.title')}</a>{/if}
        {/if}
      </div>
    {/if}
  </div>
</div>

<EntryPanel target={editing} onclose={() => (editing = null)} />

<style>
  /* ---------- The tool row: what is listed on the left, the two actions on the right ---------- */
  .page > .toolrow {
    flex-wrap: nowrap;
    align-items: flex-start;
  }
  .filters {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s1);
    min-width: 0;
    margin-left: -0.5rem; /* the first menu's text, not its padding, sits on the page edge */
  }
  .filters > .select,
  .pick,
  .pick > .select {
    flex: 0 1 auto;
    min-width: 0;
  }
  /* A menu as wide as what it says, not as its longest option, where the browser can do that. */
  .filters .select {
    field-sizing: content;
  }
  .acts {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--s1);
  }

  .pick {
    position: relative;
    display: inline-flex;
    max-width: min(100%, 14rem);
  }
  /* A line break inside the filters, used only in the narrowest pane. */
  .break {
    display: none;
  }
  .pick > :global(svg) {
    position: absolute;
    inset: 0;
    display: none;
    margin: auto;
    color: var(--ink-2);
    pointer-events: none;
  }
  .pick option {
    color: var(--ink);
  }

  .date {
    flex: none;
    width: 8.5rem; /* two fit on one line of the narrowest pane */
    padding-inline: 0.5rem;
    border-color: transparent;
    background: var(--sunk);
    font-size: var(--t-sm);
  }
  .date[data-on] {
    background: var(--accent-soft);
  }

  /* A set filter and its way out, in one target. The same ground as a menu that is narrowing the list. */
  .chip {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--s1);
    min-height: var(--hit);
    padding: 0 0.5rem 0 0.625rem;
    border: 0;
    border-radius: var(--r-sm);
    background: var(--accent-soft);
    color: var(--ink);
    font-size: var(--t-sm);
    font-weight: 500;
    white-space: nowrap;
  }
  .chip :global(svg) {
    color: var(--ink-2);
  }
  .chip:hover :global(svg) {
    color: var(--ink);
  }

  .search {
    position: relative;
    display: inline-flex;
    flex: 0 1 11rem;
    align-items: center;
    min-width: var(--hit);
    height: var(--hit);
  }
  .search > :global(svg) {
    position: absolute;
    left: 0.5625rem;
    color: var(--ink-2);
    pointer-events: none;
  }
  .search input {
    width: 100%;
    height: 100%;
    min-width: 0;
    padding: 0 0.5rem 0 2rem;
    border: 1px solid transparent;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--ink);
    font-size: var(--t-sm);
    transition: background-color var(--dur) var(--ease);
  }
  .search input::placeholder {
    color: var(--ink-2);
    opacity: 1;
  }
  .search input::-webkit-search-cancel-button {
    display: none;
  }
  .search input:hover {
    background: var(--sunk);
  }
  .search input:focus-visible {
    outline-offset: 0;
    border-color: var(--accent);
    background: var(--surface);
  }
  .search[data-on] input {
    padding-right: var(--hit);
    background: var(--accent-soft);
  }
  .clear {
    position: absolute;
    right: 0;
    display: grid;
    place-items: center;
    width: var(--hit);
    height: 100%;
    border: 0;
    border-radius: var(--r-sm);
    background: none;
    color: var(--ink-2);
  }
  .clear:hover {
    color: var(--ink);
  }

  /* Less room: search is its icon until it is used. */
  @container desk (max-width: 43.99rem) {
    .search {
      flex: 0 0 var(--hit);
    }
    .search input::placeholder {
      color: transparent;
    }
    .search:focus-within,
    .search[data-on] {
      flex: 1 1 9rem;
    }
    .search:focus-within input::placeholder {
      color: var(--ink-3);
    }
  }
  /*
    Least room: the period, then icons, on one line. The two actions leave the flow so that whatever is
    narrowing the list can drop to full lines of its own under them.
  */
  @container desk (max-width: 32.99rem) {
    .acts {
      position: absolute;
      top: var(--s2);
      right: var(--s4);
    }
    /* The period always leaves room for two icons and the actions beside it, so an idle row is one line. */
    .filters > .select:first-child {
      max-width: calc(100% - 4 * var(--hit) - 3 * var(--s1) - var(--s2));
      padding-right: 1.5rem;
      background-position: right 0.375rem center;
    }
    .break {
      order: 1;
      flex-basis: 100%;
      height: 0;
    }
    .filters:has([data-on], [data-set], .chip, .date, .search:focus-within) .break {
      display: block;
    }
    .pick[data-set],
    .filters > .select:not(:first-child),
    .chip,
    .date,
    .search:focus-within,
    .search[data-on] {
      order: 2;
    }
    .pick:not([data-set]) {
      flex: none;
    }
    .pick:not([data-set]) > :global(svg) {
      display: block;
    }
    .pick:not([data-set]) > .select {
      width: var(--hit);
      padding-inline: var(--hit) 0;
      background-image: none;
      color: transparent;
    }
    .add {
      width: var(--hit);
      padding: 0;
    }
    .add-text {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  /* ---------- The list ---------- */
  .results[aria-busy='true'] {
    opacity: 0.55;
    transition: opacity 150ms 200ms; /* a read that takes under a fifth of a second never flickers */
  }
  .sum {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .sum :global(.dur) {
    color: var(--ink);
    font-size: var(--t-md);
    font-weight: 500;
  }
  .sep {
    margin-inline: 0.2em;
    color: var(--ink-3);
  }
  .group {
    margin-top: var(--s5);
  }
  .group header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s3);
    padding-bottom: var(--s2);
  }
  .group h2 {
    font-size: var(--t-md);
  }
  .total {
    font-size: var(--t-lg);
    font-weight: 600;
  }
  /* The timers the board is showing, as one line: counted in the day, controlled over there. */
  .fold {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s3);
    padding-block: var(--s2);
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .fold .len {
    font-size: var(--t-md);
  }
  .entry {
    grid-template-columns: 10.5rem minmax(0, 1fr) auto 4.75rem;
    align-items: baseline;
    column-gap: var(--s4);
  }
  .when {
    color: var(--ink-2);
    font-size: var(--t-sm);
    white-space: normal; /* "(next day)" drops under the times instead of running into the client */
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
  .empty {
    padding-block: var(--s4);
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
