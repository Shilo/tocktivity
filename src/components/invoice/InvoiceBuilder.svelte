<script lang="ts">
  /*
    Choose the time for an invoice: client, period, then tick entries, with the page itself beside it.
    Used both to start a draft and to change which entries an existing draft holds.
  */
  import InvoicePaper from '../InvoicePaper.svelte';
  import Dur from '../Dur.svelte';
  import { app, clientOf, describe, newId, projectOf, readFailed, refresh, repo } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { hm } from '$lib/ui/format';
  import { entrySeconds } from '$lib/domain/time';
  import { addDays, addMonths, monthStartOf, toLocalDate } from '$lib/domain/dates';
  import { buildTimeLines, carryEdits, clientParty, invoicePeriod, overlapSeconds, toInvoiceDocument } from '$lib/domain/invoice';
  import { computeTotals, currencyDigits, decimalString, formatHours, formatMoney, hundredthsFromSeconds, parseMoneyInput } from '$lib/domain/money';
  import { resolveRate } from '$lib/domain/rates';
  import type { DateRange, Grouping, Id, Invoice, TimeEntry } from '$lib/domain/types';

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
  let loaded = $state(false);
  let problem = $state('');
  let saving = $state(false);
  let seq = 0;
  let totalsSeq = 0;
  /** Which client and period the list on screen belongs to; saving waits until it matches the menus. */
  let loadedKey = $state('');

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
    for (const e of selected) {
      if (e.rate !== null) {
        ready.push(e);
        continue;
      }
      const def = client ? resolveRate(projectOf(e.projectId) ?? { rate: null }, client) : { rate: null };
      const rate = def.rate ?? fallback;
      if (rate === null || rate === undefined) missing++;
      else ready.push({ ...e, rate });
    }
    return { ready, missing };
  });

  // The preview keeps the wording and hours already edited on the draft, exactly as saving will.
  const lines = $derived.by(() => {
    const fresh = buildTimeLines(rated.ready, grouping, (id) => projectOf(id)?.name);
    return draft && grouping === draft.grouping ? carryEdits(fresh, draft.lines) : fresh;
  });
  const keptCharges = $derived(draft ? draft.lines.filter((l) => l.kind === 'charge') : []);
  const overlap = $derived(overlapSeconds(selected));
  const selectedSeconds = $derived(selected.reduce((s, e) => s + entrySeconds(e), 0));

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

  async function submit(): Promise<void> {
    if (saving || !ready) return;
    problem = '';
    if (!selected.length) {
      problem = 'Tick at least one entry.';
      return;
    }
    if (rated.missing > 0) {
      problem = 'Some of this time has no hourly rate. Enter one below the list.';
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

<div class="page wide">
  <div class="page-head">
    <h1>{draft ? 'Change the time on this draft' : 'New invoice'}</h1>
    <a class="btn quiet" href={draft ? `#/invoices/${draft.id}` : '#/invoices'}>Cancel</a>
  </div>

  {#if !app.clients.length}
    <div class="empty">
      <h2>No time to invoice yet</h2>
      <p>Invoices are made from tracked time. Start a timer, stop it when the work is done, then come back here.</p>
      <a class="btn" href="#/">Go to Timers</a>
    </div>
  {:else}
    <div class="split">
      <form
        class="choose form-grid"
        inert={saving}
        aria-busy={saving}
        onsubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div class="form-row">
          <div class="field">
            <label for="ib-client">Client</label>
            <select id="ib-client" class="select" bind:value={clientId} disabled={!!draft}>
              {#if !clientId}<option value="">Choose a client</option>{/if}
              {#each app.clients.filter((c) => !c.archived || c.id === clientId) as c (c.id)}
                <option value={c.id}>{c.name}{uninvoiced.get(c.id) ? ` (${hm(uninvoiced.get(c.id)! * 1000)})` : ''}</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="ib-period">Time from</label>
            <select id="ib-period" class="select" bind:value={period}>
              <option value="all">All uninvoiced time</option>
              <option value="last-month">Last month</option>
              <option value="this-month">This month</option>
              <option value="custom">Custom dates</option>
            </select>
          </div>
        </div>
        {#if period === 'custom'}
          <div class="form-row">
            <div class="field">
              <label for="ib-from">From</label>
              <input id="ib-from" class="input" type="date" bind:value={from} max={to || undefined} />
            </div>
            <div class="field">
              <label for="ib-to">To</label>
              <input id="ib-to" class="input" type="date" bind:value={to} min={from || undefined} />
            </div>
          </div>
        {/if}
        <!-- Up here because it reshapes the whole preview; below the list it sat under the commit bar. -->
        {#if clientId}
          <div class="form-row">
            <div class="field">
              <label for="ib-group">Lines on the invoice</label>
              <select id="ib-group" class="select" bind:value={grouping}>
                <option value="task">One line per task</option>
                <option value="project">One line per project</option>
                <option value="entry">One line per entry</option>
              </select>
              {#if draft && grouping !== draft.grouping}
                <span class="hint">Changing this resets any line wording or hours you edited on the draft.</span>
              {/if}
            </div>
          </div>
        {/if}

        {#if clientId && activeCount > 0}
          <p class="banner">
            <span>
              {activeCount === 1 ? 'One timer' : `${activeCount} timers`} for {clientOf(clientId)?.name}
              {activeCount === 1 ? 'is' : 'are'} still going, so {activeCount === 1 ? 'its' : 'their'} time is not listed. Stop
              {activeCount === 1 ? 'it' : 'them'} on <a href="#/">Timers</a> to include it.
            </span>
          </p>
        {/if}

        {#if incompleteRange}
          <p class="hint">Choose both dates to list the time between them.</p>
        {:else if loaded && clientId && !ready}
          <p class="hint" role="status">Loading time…</p>
        {:else if loaded && clientId}
          {#if candidates.length}
            <div class="picker">
              {#each groups as g (g.id)}
                {@const gs = groupState(g)}
                <fieldset>
                  <legend>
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
                    <Dur seconds={g.entries.filter((e) => checked[e.id]).reduce((s, e) => s + entrySeconds(e), 0)} />
                  </legend>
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
                </fieldset>
              {/each}
            </div>

            {#if outside.length && !includeOlder}
              <p class="hint older">
                {outside.length} more uninvoiced {outside.length === 1 ? 'entry is' : 'entries are'} outside this period.
                <button type="button" class="link" onclick={() => (includeOlder = true)}>Show them too</button>
              </p>
            {/if}

            {#if rated.missing > 0 || fallbackText}
              <div class="field narrow">
                <label for="ib-rate">Hourly rate for time that has none ({settings.currency})</label>
                <input id="ib-rate" class="input num" type="text" inputmode="decimal" bind:value={fallbackText} placeholder="0.00" />
                <span class="hint">It is saved on those entries when the draft is created.</span>
              </div>
            {/if}

            {#if overlap > 0}
              <p class="banner">
                <span>
                  Some of this time overlaps: <Dur seconds={overlap} /> was tracked by more than one of these entries at
                  once. That is fine if it is what you agreed; otherwise untick or edit an entry in History.
                </span>
              </p>
            {/if}

          {:else}
            <div class="empty">
              <h2>Nothing to invoice for {clientOf(clientId)?.name}</h2>
              <p>
                {#if outside.length}
                  There is uninvoiced time outside this period.
                  <button type="button" class="link" onclick={() => (period = 'all')}>Show all uninvoiced time</button>
                {:else}
                  Every finished, billable entry for this client is already on an invoice.
                {/if}
              </p>
            </div>
          {/if}
        {/if}

        {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}

        {#if candidates.length}
          <div class="commit">
            <p class="sum">
              <span class="num">{formatHours(hundredthsFromSeconds(selectedSeconds), settings.locale)} h</span> selected
              {#if doc}· <b class="num">{money(doc.preview.totals.total)}</b>{/if}
            </p>
            <button type="submit" class="btn primary lg" disabled={saving || !ready || !selected.length} aria-busy={saving}>
              {draft ? 'Save selection' : 'Create draft'}
            </button>
          </div>
          {#if !draft}<p class="hint">A draft reserves this time so it cannot land on another invoice. Nothing is final until you issue it.</p>{/if}
        {/if}
      </form>

      <div class="preview" aria-label="Invoice preview">
        {#if doc}<InvoicePaper doc={doc.document} />{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .split {
    display: grid;
    grid-template-columns: minmax(0, 27rem) minmax(0, 1fr);
    gap: var(--s7);
    align-items: start;
  }
  .preview {
    position: sticky;
    top: calc(var(--bar) + var(--s5));
    max-width: 40rem;
    justify-self: center;
    width: 100%;
  }
  .picker {
    display: grid;
    gap: var(--s4);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 0 0 var(--s1);
    border-bottom: 1px solid var(--rule);
  }
  legend b {
    font-weight: 600;
  }
  legend :global(.dur) {
    font-size: var(--t-md);
    font-weight: 600;
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    border-bottom: 1px solid var(--rule);
  }
  .row {
    display: grid;
    grid-template-columns: auto 3.5rem minmax(0, 1fr) auto auto;
    gap: var(--s3);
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
    font-size: var(--t-md);
  }
  .narrow {
    max-width: 18rem;
  }
  .commit {
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    padding-block: var(--s3);
    border-top: 1px solid var(--rule);
    background: var(--bg);
  }
  .sum b {
    font-weight: 700;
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
  @media (max-width: 39.99rem) {
    /* Client names with their uninvoiced time need the full width on a phone. */
    .choose > .form-row:first-child {
      grid-template-columns: minmax(0, 1fr);
    }
    .commit {
      bottom: calc(var(--bar) + env(safe-area-inset-bottom));
    }
  }
</style>
