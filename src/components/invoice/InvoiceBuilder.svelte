<script lang="ts">
  /*
    Choose the time for an invoice. The page itself is the object: it lies on its tray and redraws with every
    tick. Client and period are in the tool row, the checklist of entries is beside the page (under it in a
    narrow pane), and what only reshapes the page (how lines are grouped, the paper size) sits under it.
    Used both to start a draft and to change which entries an existing draft holds.
  */
  import PaperTray from './PaperTray.svelte';
  import Dur from '../Dur.svelte';
  import Icon from '../Icon.svelte';
  import { app, clientOf, describe, newId, projectOf, readFailed, refresh, repo, run } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { hm } from '$lib/ui/format';
  import { entrySeconds } from '$lib/domain/time';
  import { addDays, addMonths, monthStartOf, toLocalDate } from '$lib/domain/dates';
  import { buildTimeLines, carryEdits, clientParty, invoicePeriod, overlapSeconds, toInvoiceDocument } from '$lib/domain/invoice';
  import { computeTotals, currencyDigits, formatHours, formatMoney, hundredthsFromSeconds, parseMoneyInput } from '$lib/domain/money';
  import { resolveRate } from '$lib/domain/rates';
  import type { DateRange, Grouping, Id, Invoice, Paper, TimeEntry } from '$lib/domain/types';

  let { draft = null, initialClient = '' }: { draft?: Invoice | null; initialClient?: string } = $props();

  type Period = 'all' | 'last-month' | 'this-month' | 'custom';

  // svelte-ignore state_referenced_locally
  let clientId = $state(draft?.clientId ?? initialClient);
  let period = $state<Period>('all');
  let from = $state('');
  let to = $state('');
  // svelte-ignore state_referenced_locally
  let grouping = $state<Grouping>(draft?.grouping ?? 'task');
  let fallbackText = $state('');
  let includeOlder = $state(false);

  let inRange = $state.raw<TimeEntry[]>([]);
  let outside = $state.raw<TimeEntry[]>([]);
  let mine = $state.raw<TimeEntry[]>([]);
  let activeCount = $state(0);
  let checked = $state<Record<Id, boolean>>({});
  let uninvoiced = $state.raw<Map<Id, number>>(new Map());
  let totalsLoaded = $state(false);
  let loaded = $state(false);
  let problem = $state('');
  let saving = $state(false);
  let seq = 0;
  let totalsSeq = 0;
  /** Which client and period the list on screen belongs to; saving waits until it matches the menus. */
  let loadedKey = $state('');
  /** Project groups the person has opened or closed by hand. */
  let opened = $state<Record<string, boolean>>({});

  const settings = $derived(app.settings!);
  const digits = $derived(currencyDigits(settings.currency));
  const today = $derived(toLocalDate(clock.now));
  const money = (m: number): string => formatMoney(m, settings.currency, digits, settings.locale);

  const range = $derived.by<DateRange | undefined>(() => {
    if (period === 'last-month') {
      const start = addMonths(monthStartOf(today), -1);
      return { from: start, to: addDays(monthStartOf(today), -1) };
    }
    if (period === 'this-month') return { from: monthStartOf(today), to: today };
    if (period === 'custom' && from && to && from <= to) return { from, to };
    return undefined;
  });

  // Uninvoiced totals per client, for the client menu.
  $effect(() => {
    void app.version;
    const token = ++totalsSeq;
    repo()
      .queryEntries({ invoiced: false, billable: true })
      .then((all) => {
        if (token !== totalsSeq) return;
        const map = new Map<Id, number>();
        for (const e of all) if (e.stoppedAt !== null) map.set(e.clientId, (map.get(e.clientId) ?? 0) + entrySeconds(e));
        uninvoiced = map;
        totalsLoaded = true;
        if (!clientId && !draft) {
          const best = [...map.entries()].sort((a, b) => b[1] - a[1])[0];
          if (best) clientId = best[0];
        }
      }, readFailed);
  });

  const incompleteRange = $derived(period === 'custom' && !range);
  const wantedKey = $derived(`${clientId}|${period}|${range?.from ?? ''}|${range?.to ?? ''}`);
  const ready = $derived(loaded && loadedKey === wantedKey && !incompleteRange);
  let tickedClient = '';

  $effect(() => {
    void app.version;
    const id = clientId;
    const r = range;
    const key = wantedKey;
    const token = ++seq; // Every change of client or period outdates whatever is still being read.
    if (!id || incompleteRange) {
      inRange = outside = mine = [];
      activeCount = 0;
      loadedKey = key;
      loaded = true;
      return;
    }
    const claimed = draft ? repo().queryEntries({ clientId: id, invoiced: true }) : Promise.resolve([]);
    Promise.all([repo().eligibleEntries(id, r), claimed]).then(([el, cl]) => {
      if (token !== seq) return;
      inRange = el.inRange;
      outside = el.outsideRange;
      activeCount = el.activeCount;
      mine = draft ? cl.filter((e) => e.invoiceId === draft.id).sort((a, b) => a.startedAt - b.startedAt) : [];
      // A tick the person has set or cleared is kept when the period changes; only entries not seen
      // before take the default (on for a new invoice, off when adding to an existing draft).
      const next: Record<Id, boolean> = id === tickedClient ? { ...checked } : {};
      tickedClient = id;
      for (const e of mine) next[e.id] ??= true;
      for (const e of el.inRange) next[e.id] ??= !draft;
      for (const e of el.outsideRange) next[e.id] ??= false;
      checked = next;
      if (key !== loadedKey) includeOlder = false;
      loadedKey = key;
      loaded = true;
    }, readFailed);
  });

  const candidates = $derived([...mine, ...inRange, ...(includeOlder ? outside : [])].sort((a, b) => a.startedAt - b.startedAt));
  const selected = $derived(candidates.filter((e) => checked[e.id]));

  interface ProjectGroup {
    id: string;
    name: string;
    entries: TimeEntry[];
  }
  const groups = $derived.by<ProjectGroup[]>(() => {
    const map = new Map<string, ProjectGroup>();
    for (const e of candidates) {
      const id = e.projectId ?? '';
      let g = map.get(id);
      if (!g) {
        g = { id, name: projectOf(e.projectId)?.name ?? 'No project', entries: [] };
        map.set(id, g);
      }
      g.entries.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  });

  const fallback = $derived(fallbackText.trim() ? parseMoneyInput(fallbackText, digits) : null);
  /** Selected entries with the rate they will be billed at; unrated ones take today's default or the typed rate. */
  const rated = $derived.by(() => {
    const client = clientOf(clientId);
    const ready: TimeEntry[] = [];
    let missing = 0;
    /** Entries that have no rate of their own and no default to fall back on, whatever has been typed. */
    let unrated = 0;
    for (const e of selected) {
      if (e.rate !== null) {
        ready.push(e);
        continue;
      }
      const def = client ? resolveRate(projectOf(e.projectId) ?? { rate: null }, client) : { rate: null };
      if (def.rate === null) unrated++;
      const rate = def.rate ?? fallback;
      if (rate === null || rate === undefined) missing++;
      else ready.push({ ...e, rate });
    }
    return { ready, missing, unrated };
  });

  /**
   * A project's entries are folded away until they are wanted: the page beside the list already shows every
   * line. A group opens by itself when it is short work to read, when the task is choosing entries for an
   * existing draft, or when it holds time that needs a rate.
   */
  function isOpen(g: ProjectGroup): boolean {
    return opened[g.id] ?? (!!draft || candidates.length <= 6 || g.entries.some((e) => e.rate === null));
  }

  // The preview keeps the wording and hours already edited on the draft, exactly as saving will.
  const lines = $derived.by(() => {
    const fresh = buildTimeLines(rated.ready, grouping, (id) => projectOf(id)?.name);
    return draft && grouping === draft.grouping ? carryEdits(fresh, draft.lines) : fresh;
  });
  const keptCharges = $derived(draft ? draft.lines.filter((l) => l.kind === 'charge') : []);
  const overlap = $derived(overlapSeconds(selected));
  const selectedSeconds = $derived(selected.reduce((s, e) => s + entrySeconds(e), 0));
  const editedLines = $derived(draft ? draft.lines.filter((l) => l.kind === 'time' && l.edited).length : 0);

  const doc = $derived.by(() => {
    const client = clientOf(clientId);
    if (!client) return null;
    const all = [...lines, ...keptCharges];
    const tax = draft ? draft.tax : settings.defaultTax;
    const discount = draft ? draft.discount : null;
    const preview: Invoice = {
      id: 'preview',
      rev: 0,
      createdAt: 0,
      updatedAt: 0,
      clientId,
      status: 'draft',
      issueDate: draft?.issueDate ?? today,
      dueDate: draft?.dueDate ?? addDays(today, settings.dueDays),
      ...invoicePeriod(selected),
      grouping,
      lines: all,
      discount,
      tax,
      notes: draft?.notes ?? settings.defaultNotes,
      totals: computeTotals(all, discount, tax),
    };
    return { preview, document: toInvoiceDocument(preview, { settings, client: clientParty(client) }) };
  });

  function setGroup(g: ProjectGroup, on: boolean): void {
    for (const e of g.entries) checked[e.id] = on;
  }
  function groupState(g: ProjectGroup): 'all' | 'none' | 'some' {
    const n = g.entries.filter((e) => checked[e.id]).length;
    return n === 0 ? 'none' : n === g.entries.length ? 'all' : 'some';
  }
  const dateFmt = $derived(new Intl.DateTimeFormat(settings.locale, { month: 'short', day: 'numeric' }));

  /** The paper size belongs to the sender, not to one invoice, so choosing it here is choosing it for good. */
  function setPaper(size: Paper): void {
    if (settings.paper !== size) void run('The paper size', (r) => r.saveSettings({ paper: size }));
  }

  async function submit(): Promise<void> {
    if (saving || !ready) return;
    problem = '';
    if (!selected.length) {
      problem = 'Tick at least one entry.';
      return;
    }
    if (rated.missing > 0) {
      problem = 'Some of this time has no hourly rate. Enter one under the list.';
      return;
    }
    saving = true;
    try {
      // What is saved is what was on screen at the moment of pressing the button.
      const ids = selected.map((e) => e.id);
      const rate = fallback ?? undefined;
      const wantedGrouping = grouping;
      if (draft) {
        const before = new Set(mine.map((e) => e.id));
        const now = new Set(ids);
        const add = ids.filter((x) => !before.has(x));
        const remove = [...before].filter((x) => !now.has(x));
        let current = draft;
        if (add.length || remove.length) {
          const res = await repo().setDraftEntries(draft.id, draft.rev, add, remove, rate);
          if (!res.ok) {
            problem = describe(res.error);
            return;
          }
          current = res.value;
        }
        if (wantedGrouping !== current.grouping) {
          const res = await repo().updateDraft(current.id, current.rev, { grouping: wantedGrouping });
          if (!res.ok) {
            await refresh();
            problem = `${add.length || remove.length ? 'The time on the draft was saved, but the way lines are grouped was not. ' : ''}${describe(res.error)}`;
            return;
          }
        }
        await refresh();
        go(`/invoices/${draft.id}`);
      } else {
        const id = newId();
        const res = await repo().createDraft({ id, clientId, entryIds: ids, grouping: wantedGrouping, ...(rate !== undefined ? { fallbackRate: rate } : {}) });
        if (!res.ok) {
          problem = describe(res.error);
          await refresh();
          return;
        }
        await refresh();
        go(`/invoices/${id}`);
      }
    } finally {
      saving = false;
    }
  }
</script>

{#snippet commit(where: string)}
  <div class="commit {where}">
    <p class="sum">
      <span class="num">{formatHours(hundredthsFromSeconds(selectedSeconds), settings.locale)} h</span>
      {#if doc}<span aria-hidden="true">·</span> <b class="num">{money(doc.preview.totals.total)}</b>{/if}
    </p>
    <button type="submit" form="ib-form" class="btn primary" disabled={saving || !ready || !selected.length} aria-busy={saving}>
      {draft ? 'Save selection' : 'Create draft'}
    </button>
  </div>
{/snippet}

<div class="page wide">
  <div class="toolrow">
    <a class="btn quiet icon back" href={draft ? `#/invoices/${draft.id}` : '#/invoices'} aria-label={draft ? 'Back to the draft' : 'Back to invoices'} title="Back">
      <Icon name="chevron" size={18} />
    </a>
    <h1 class="vh">{draft ? 'Change the time on this draft' : 'New invoice'}</h1>
    <div class="picks">
      {#if draft}
        {@const c = clientOf(clientId)}
        <span class="who"><span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? 'Unknown client'}</b></span>
      {:else}
        <select class="select bare" aria-label="Client" bind:value={clientId}>
          {#if !clientId}<option value="">Choose a client</option>{/if}
          {#each app.clients.filter((c) => !c.archived || c.id === clientId) as c (c.id)}
            <option value={c.id}>{c.name}{uninvoiced.get(c.id) ? ` (${hm(uninvoiced.get(c.id)! * 1000)})` : ''}</option>
          {/each}
        </select>
      {/if}
      <select class="select bare" aria-label="Time from" bind:value={period}>
        <option value="all">All uninvoiced time</option>
        <option value="last-month">Last month</option>
        <option value="this-month">This month</option>
        <option value="custom">Custom dates</option>
      </select>
    </div>
    {#if candidates.length}{@render commit('top')}{/if}
    {#if period === 'custom'}
      <div class="dates">
        <input class="input" type="date" aria-label="From" bind:value={from} max={to || undefined} />
        <span aria-hidden="true">–</span>
        <input class="input" type="date" aria-label="To" bind:value={to} min={from || undefined} />
      </div>
    {/if}
  </div>

  {#if !clientId}
    {#if totalsLoaded}
      <p class="lone muted">{uninvoiced.size ? 'Choose a client.' : 'Nothing to invoice yet.'}</p>
    {/if}
  {:else}
    <div class="split" data-empty={ready && !candidates.length ? '' : undefined}>
      {#if candidates.length}
        <div class="sheet">
          <PaperTray doc={doc?.document ?? null}>
            {#snippet foot()}
              <select class="select bare" aria-label="Lines on the invoice" bind:value={grouping}>
                <option value="task">One line per task</option>
                <option value="project">One line per project</option>
                <option value="entry">One line per entry</option>
              </select>
              <div class="seg" role="group" aria-label="Paper size">
                {#each ['A4', 'Letter'] as const as size (size)}
                  <button type="button" aria-pressed={settings.paper === size} onclick={() => setPaper(size)}>{size}</button>
                {/each}
              </div>
              {#if draft && grouping !== draft.grouping && editedLines > 0}
                <p class="regroup" role="status">
                  Regrouping resets {editedLines === 1 ? 'the line you edited' : `the ${editedLines} lines you edited`}.
                </p>
              {/if}
            {/snippet}
          </PaperTray>
        </div>
      {/if}

      <form
        id="ib-form"
        class="choose"
        inert={saving}
        aria-busy={saving}
        aria-label="Time on this invoice"
        onsubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {#if activeCount > 0}
          <p class="banner">
            <span>{activeCount === 1 ? '1 timer is' : `${activeCount} timers are`} still going for {clientOf(clientId)?.name}, so that time is not included.</span>
          </p>
        {/if}

        {#if incompleteRange}
          <p class="lone muted">Pick both dates.</p>
        {:else if loaded && !ready}
          <p class="lone muted" role="status">Loading…</p>
        {:else if loaded}
          {#if candidates.length}
            <div class="picker">
              {#each groups as g (g.id)}
                {@const gs = groupState(g)}
                {@const open = isOpen(g)}
                {@const n = g.entries.filter((e) => checked[e.id]).length}
                <fieldset>
                  <legend class="vh">{g.name}</legend>
                  <div class="group">
                    <label class="check">
                      <input
                        type="checkbox"
                        checked={gs === 'all'}
                        indeterminate={gs === 'some'}
                        onchange={(e) => setGroup(g, e.currentTarget.checked)}
                        aria-label="All time for {g.name}"
                      />
                      <b>{g.name}</b>
                    </label>
                    <span class="count">{n === g.entries.length ? `${n} ${n === 1 ? 'entry' : 'entries'}` : `${n} of ${g.entries.length}`}</span>
                    <Dur seconds={g.entries.filter((e) => checked[e.id]).reduce((s, e) => s + entrySeconds(e), 0)} />
                    <button
                      type="button"
                      class="btn quiet icon fold"
                      aria-expanded={open}
                      aria-label="Entries for {g.name}"
                      title={open ? 'Hide entries' : 'Show entries'}
                      onclick={() => (opened[g.id] = !open)}
                    >
                      <Icon name="chevron" size={16} />
                    </button>
                  </div>
                  {#if open}
                    <ul>
                      {#each g.entries as e (e.id)}
                        <li>
                          <label class="check row">
                            <input type="checkbox" bind:checked={checked[e.id]} />
                            <span class="date num">{dateFmt.format(e.startedAt)}</span>
                            <span class="desc">{e.description || 'No note'}</span>
                            {#if e.rate === null}<span class="tag">No rate</span>{/if}
                            <Dur seconds={entrySeconds(e)} />
                          </label>
                        </li>
                      {/each}
                    </ul>
                  {/if}
                </fieldset>
              {/each}
            </div>

            {#if outside.length && !includeOlder}
              <button type="button" class="add" onclick={() => (includeOlder = true)}>
                <Icon name="plus" size={14} />{outside.length} more outside this period
              </button>
            {/if}

            {#if rated.unrated > 0 || fallbackText}
              <div class="field rate">
                <label for="ib-rate">Hourly rate for the {rated.unrated === 1 ? 'entry' : `${rated.unrated} entries`} with none ({settings.currency})</label>
                <input id="ib-rate" class="input num" type="text" inputmode="decimal" bind:value={fallbackText} placeholder="0.00" />
              </div>
            {/if}

            {#if overlap > 0}
              <p class="banner">
                <span><Dur seconds={overlap} /> of this time overlaps: more than one of these entries was going at once.</span>
              </p>
            {/if}
          {:else}
            <p class="lone muted">
              {#if outside.length}
                Nothing in this period.
                <button type="button" class="link" onclick={() => (period = 'all')}>Show all uninvoiced time</button>
              {:else}
                Everything for {clientOf(clientId)?.name ?? 'this client'} is invoiced.
              {/if}
            </p>
          {/if}
        {/if}

        {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
      </form>
    </div>
  {/if}

  {#if clientId && candidates.length}{@render commit('foot')}{/if}
</div>

<style>
  .back :global(svg) {
    rotate: 180deg;
  }
  .who {
    display: inline-flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
    padding-inline: var(--s2);
    font-size: var(--t-sm);
  }
  .who b {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Client and period stay on one line: in a narrow pane they shorten instead of wrapping. */
  .picks {
    display: flex;
    flex: 1 1 12rem;
    align-items: center;
    gap: var(--s1);
    min-width: 0;
  }
  .picks .select {
    flex: 0 1 auto;
    min-width: 4rem;
  }
  .dates {
    display: flex;
    flex-basis: 100%;
    align-items: center;
    gap: var(--s2);
    color: var(--ink-3);
  }
  .dates .input {
    flex: 0 1 10rem;
    min-width: 0;
    font-size: var(--t-sm);
  }

  /* The sum and the one filled button: in the tool row when there is room, pinned to the foot when not. */
  .commit {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }
  .commit.foot {
    display: none;
  }
  .sum {
    font-size: var(--t-sm);
    color: var(--ink-2);
    white-space: nowrap;
  }
  .sum b {
    color: var(--ink);
    font-weight: 700;
  }

  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 23rem);
    gap: var(--s5);
    align-items: start;
  }
  .split[data-empty] {
    grid-template-columns: minmax(0, 1fr);
  }
  .sheet {
    position: sticky;
    top: calc(3.25rem + var(--s3));
    min-width: 0;
  }
  .regroup {
    flex-basis: 100%;
    font-size: var(--t-xs);
    color: var(--ink-2);
    text-align: center;
  }

  .choose {
    display: grid;
    gap: var(--s4);
    min-width: 0;
  }
  .picker {
    display: grid;
    border-top: 1px solid var(--rule);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    border-bottom: 1px solid var(--rule);
    min-width: 0;
  }
  .group {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    align-items: center;
    gap: var(--s3);
    min-height: 2.75rem;
  }
  .group .check {
    min-width: 0;
  }
  .group b {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count {
    font-size: var(--t-xs);
    color: var(--ink-3);
    white-space: nowrap;
  }
  .group :global(.dur) {
    font-size: var(--t-md);
    font-weight: 600;
  }
  .fold {
    margin-right: calc(-1 * var(--s2));
    color: var(--ink-3);
  }
  .fold :global(svg) {
    transition: rotate var(--dur) var(--ease);
  }
  .fold[aria-expanded='true'] :global(svg) {
    rotate: 90deg;
  }
  ul {
    list-style: none;
    padding: 0 0 var(--s1);
  }
  .row {
    display: grid;
    grid-template-columns: auto 3.25rem minmax(0, 1fr) auto auto;
    gap: var(--s2);
    width: 100%;
    cursor: pointer;
  }
  .date {
    color: var(--ink-2);
  }
  .desc {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tag {
    font-size: var(--t-xs);
    color: var(--ink-3);
  }
  .row :global(.dur) {
    justify-self: end;
    font-size: var(--t-sm);
  }
  /* A quiet "add" line: older entries that the period left out. */
  .add {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    gap: var(--s1);
    min-height: var(--hit);
    padding: 0 0.75rem 0 0.5rem;
    border: 1px solid var(--rule);
    border-radius: var(--r-full);
    background: none;
    color: var(--ink-2);
    font-size: var(--t-sm);
    transition:
      border-color var(--dur) var(--ease),
      color var(--dur) var(--ease);
  }
  .add:hover {
    border-color: var(--edge);
    color: var(--ink);
  }
  .rate .input {
    max-width: 9rem;
  }
  .lone {
    padding-block: var(--s4);
    font-size: var(--t-sm);
  }
  .banner :global(.dur) {
    font-weight: 600;
  }

  @container desk (max-width: 47.99rem) {
    .split {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--s4);
    }
    .sheet {
      position: static;
    }
    .commit.top {
      display: none;
    }
    .commit.foot {
      position: sticky;
      bottom: 0;
      z-index: 4;
      display: flex;
      justify-content: space-between;
      max-width: none;
      margin: var(--s4) calc(-1 * var(--s5)) calc(-1 * var(--s7));
      padding: var(--s2) var(--s5);
      border-top: 1px solid var(--rule);
      background: var(--bg);
    }
  }
  @container desk (max-width: 39.99rem) {
    .commit.foot {
      margin-inline: calc(-1 * var(--s4));
      padding-inline: var(--s4);
    }
  }
</style>
