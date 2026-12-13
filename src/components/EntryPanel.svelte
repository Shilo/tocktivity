<script lang="ts">
  /*
    Edit one entry (a running timer or finished time), or add time by hand.
    Time on an invoice is shown read-only.
  */
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import { app, clientOf, describe, newId, projectOf, repo, refresh } from '$lib/state/app.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { hm } from '$lib/ui/format';
  import { fromLocalInput, toLocalInput } from '$lib/ui/datetime';
  import { elapsedMs, timerState } from '$lib/domain/time';
  import { manualSpan, parseTimeOfDay, toLocalDate } from '$lib/domain/dates';
  import { currencyDigits, decimalString, parseMoneyInput } from '$lib/domain/money';
  import type { EntryPatch, Id, Invoice, Segment, TimeEntry } from '$lib/domain/types';

  interface Props {
    /** An entry id to edit, 'new' to add time by hand, or null when closed. */
    target: Id | 'new' | null;
    onclose: () => void;
  }
  let { target, onclose }: Props = $props();

  interface SegForm {
    start: string;
    end: string;
    start0: number;
    end0: number | null;
  }

  let entry = $state<TimeEntry | null>(null);
  let invoice = $state<Invoice | null>(null);
  let loadedFor = $state<string | null>(null);
  let clientId = $state('');
  let projectId = $state('');
  let description = $state('');
  let billable = $state(true);
  let rateText = $state('');
  let rateText0 = '';
  let segs = $state<SegForm[]>([]);
  let date = $state('');
  let startTime = $state('09:00');
  let endTime = $state('10:00');
  let stopAt = $state('');
  let problem = $state('');
  let saving = $state(false);
  let confirmDelete = $state(false);

  const digits = $derived(currencyDigits(app.settings?.currency ?? 'USD'));
  const isNew = $derived(target === 'new');
  const phase = $derived(entry ? timerState(entry) : 'stopped');
  const active = $derived(!!entry && phase !== 'stopped');
  const locked = $derived(!!entry?.invoiceId);
  const clients = $derived(app.clients.filter((c) => !c.archived || c.id === clientId));
  const projects = $derived(app.projects.filter((p) => p.clientId === clientId && (!p.archived || p.id === projectId)));
  const inherited = $derived(projectOf(projectId || null)?.rate ?? clientOf(clientId)?.rate ?? null);
  const span = $derived.by(() => {
    if (!isNew) return null;
    const s = parseTimeOfDay(startTime);
    const e = parseTimeOfDay(endTime);
    if (!date || s === null || e === null) return null;
    return manualSpan(date, s, { time: e });
  });

  $effect(() => {
    // Load fresh from the database each time the panel opens.
    const t = target;
    if (t === null) {
      loadedFor = null;
      return;
    }
    if (loadedFor === t) return;
    loadedFor = t;
    problem = '';
    confirmDelete = false;
    if (t === 'new') {
      entry = null;
      invoice = null;
      const last = app.recents[0];
      clientId = last?.clientId ?? app.clients.find((c) => !c.archived)?.id ?? '';
      projectId = last?.projectId ?? '';
      description = '';
      billable = true;
      rateText = rateText0 = '';
      date = toLocalDate(Date.now());
      startTime = '09:00';
      endTime = '10:00';
      return;
    }
    void (async () => {
      const e = await repo().getEntry(t);
      if (!e) {
        onclose();
        return;
      }
      entry = e;
      invoice = e.invoiceId ? ((await repo().getInvoice(e.invoiceId)) ?? null) : null;
      clientId = e.clientId;
      projectId = e.projectId ?? '';
      description = e.description;
      billable = e.billable;
      rateText = rateText0 = e.rate === null ? '' : decimalString(e.rate, currencyDigits(app.settings?.currency ?? 'USD'));
      segs = e.segments.map((s) => ({
        start: toLocalInput(s.start),
        end: s.end === null ? '' : toLocalInput(s.end),
        start0: s.start,
        end0: s.end,
      }));
      stopAt = toLocalInput(Date.now());
    })();
  });

  function onClientChange(): void {
    if (!app.projects.some((p) => p.id === projectId && p.clientId === clientId)) projectId = '';
  }

  /** Reads the segment rows back, keeping the exact stored instant wherever the field was not touched. */
  function readSegments(): Segment[] | string {
    const out: Segment[] = [];
    for (let i = 0; i < segs.length; i++) {
      const f = segs[i]!;
      const start = f.start === toLocalInput(f.start0) ? f.start0 : fromLocalInput(f.start);
      if (start === null) return `Stretch ${i + 1}: the start is not a real time on that day.`;
      let end: number | null;
      if (f.end0 === null && f.end === '') end = null;
      else if (f.end0 !== null && f.end === toLocalInput(f.end0)) end = f.end0;
      else {
        end = fromLocalInput(f.end);
        if (end === null) return `Stretch ${i + 1}: the end is not a real time on that day.`;
      }
      out.push({ start, end });
    }
    return out;
  }

  function changedSegments(next: Segment[]): boolean {
    return !entry || next.length !== entry.segments.length || next.some((s, i) => s.start !== entry!.segments[i]!.start || s.end !== entry!.segments[i]!.end);
  }

  async function save(): Promise<void> {
    if (saving) return;
    problem = '';
    if (!clientId) {
      problem = 'Choose a client.';
      return;
    }
    let rate: number | null | undefined;
    if (rateText.trim() !== rateText0.trim()) {
      if (rateText.trim() === '') rate = null;
      else {
        const parsed = parseMoneyInput(rateText, digits);
        if (parsed === null) {
          problem = 'The hourly rate is not a valid amount.';
          return;
        }
        rate = parsed;
      }
    }
    saving = true;
    try {
      if (isNew) {
        if (!span || !span.ok) {
          problem = span && !span.ok ? span.issue : 'Enter a date, a start and an end.';
          return;
        }
        const res = await repo().createManualEntry({
          id: newId(),
          clientId,
          projectId: projectId || null,
          description: description.trim(),
          start: span.start,
          end: span.end,
          billable,
          ...(rate !== undefined ? { rate } : {}),
        });
        if (!res.ok) {
          problem = describe(res.error);
          return;
        }
        toast(`Added ${hm(span.end - span.start)} to History.`);
      } else if (entry) {
        const patch: EntryPatch = {};
        if (description.trim() !== entry.description) patch.description = description.trim();
        if (clientId !== entry.clientId) patch.clientId = clientId;
        if ((projectId || null) !== entry.projectId) patch.projectId = projectId || null;
        if (billable !== entry.billable) patch.billable = billable;
        if (rate !== undefined) patch.rate = rate;
        const next = readSegments();
        if (typeof next === 'string') {
          problem = next;
          return;
        }
        if (changedSegments(next)) patch.segments = next;
        if (Object.keys(patch).length) {
          const res = await repo().updateEntry(entry.id, entry.rev, patch);
          if (!res.ok) {
            problem = describe(res.error);
            return;
          }
        }
      }
      await refresh();
      onclose();
    } finally {
      saving = false;
    }
  }

  async function stopAtTime(): Promise<void> {
    if (!entry) return;
    const at = fromLocalInput(stopAt);
    if (at === null) {
      problem = 'That is not a real time on that day.';
      return;
    }
    const open = entry.segments[entry.segments.length - 1]!;
    if (open.end === null && at < open.start) {
      problem = 'That is before this stretch started.';
      return;
    }
    if (at > Date.now()) {
      problem = 'That time has not happened yet.';
      return;
    }
    const res = await repo().stopTimer(entry.id, entry.rev, at);
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast('Stopped and saved to History.');
    onclose();
  }

  async function remove(): Promise<void> {
    if (!entry) return;
    const res = active ? await repo().discardTimer(entry.id, entry.rev) : await repo().deleteEntry(entry.id, entry.rev);
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast(active ? 'Timer discarded.' : 'Entry deleted.');
    onclose();
  }

  function addStretch(): void {
    const last = segs[segs.length - 1];
    const base = last?.end0 ?? last?.start0 ?? Date.now();
    segs = [...segs, { start: toLocalInput(base), end: toLocalInput(base), start0: NaN, end0: NaN }];
  }
</script>

<Dialog open={target !== null} kind="panel" label={isNew ? 'Add time' : 'Edit time'} {onclose}>
  <form
    class="panel-body"
    onsubmit={(e) => {
      e.preventDefault();
      void save();
    }}
  >
    <header class="panel-head">
      <h2>{isNew ? 'Add time' : active ? 'Edit timer' : locked ? 'Invoiced time' : 'Edit time'}</h2>
      <button type="button" class="btn quiet icon" onclick={onclose} aria-label="Close"><Icon name="x" /></button>
    </header>

    <div class="panel-main form-grid">
      {#if locked && entry}
        <p class="banner">
          <span>
            This time is on {invoice?.number ? `invoice ${invoice.number}` : 'a draft invoice'}, so it cannot be changed.
            {#if invoice}<a href="#/invoices/{invoice.id}" onclick={onclose}>Open the invoice</a>{/if}
          </span>
        </p>
        <dl class="facts">
          <dt>Client</dt>
          <dd>{clientOf(entry.clientId)?.name}{projectOf(entry.projectId) ? ` · ${projectOf(entry.projectId)?.name}` : ''}</dd>
          <dt>Note</dt>
          <dd>{entry.description || '—'}</dd>
          <dt>Duration</dt>
          <dd class="dur">{hm(elapsedMs(entry.segments, Date.now()))}</dd>
        </dl>
      {:else}
        <div class="form-row">
          <div class="field">
            <label for="ep-client">Client</label>
            <select id="ep-client" class="select" bind:value={clientId} onchange={onClientChange} required>
              {#each clients as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
            </select>
          </div>
          <div class="field">
            <label for="ep-project">Project</label>
            <select id="ep-project" class="select" bind:value={projectId}>
              <option value="">No project</option>
              {#each projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="ep-note">Note</label>
          <input id="ep-note" class="input" type="text" maxlength="200" bind:value={description} placeholder="What was the work?" />
        </div>

        {#if isNew}
          <div class="form-row three">
            <div class="field">
              <label for="ep-date">Date</label>
              <input id="ep-date" class="input" type="date" bind:value={date} required />
            </div>
            <div class="field">
              <label for="ep-start">Start</label>
              <input id="ep-start" class="input" type="time" bind:value={startTime} required />
            </div>
            <div class="field">
              <label for="ep-end">End</label>
              <input id="ep-end" class="input" type="time" bind:value={endTime} required />
            </div>
          </div>
          {#if span?.ok}
            <p class="hint">
              <span class="dur">{hm(span.end - span.start)}</span>{span.nextDay ? ' · ends the next day' : ''}
            </p>
          {:else if span}
            <p class="error-text">{span.issue}</p>
          {/if}
        {:else if entry}
          <fieldset class="stretches">
            <legend class="label">{segs.length > 1 ? 'Stretches of work' : 'When'}</legend>
            {#each segs as s, i (i)}
              <div class="stretch">
                <input class="input" type="datetime-local" bind:value={s.start} aria-label="Stretch {i + 1} start" required />
                <span class="faint" aria-hidden="true">to</span>
                {#if s.end0 === null && s.end === ''}
                  <span class="running">running</span>
                {:else}
                  <input class="input" type="datetime-local" bind:value={s.end} aria-label="Stretch {i + 1} end" required />
                {/if}
                {#if !active && segs.length > 1}
                  <button type="button" class="btn quiet icon" aria-label="Remove stretch {i + 1}" onclick={() => (segs = segs.filter((_, j) => j !== i))}>
                    <Icon name="x" size={16} />
                  </button>
                {/if}
              </div>
            {/each}
            {#if !active}
              <button type="button" class="btn quiet add" onclick={addStretch}><Icon name="plus" size={14} />Add a stretch</button>
            {/if}
          </fieldset>
        {/if}

        <div class="form-row">
          <div class="field">
            <label for="ep-rate">Hourly rate ({app.settings?.currency})</label>
            <input
              id="ep-rate"
              class="input num"
              type="text"
              inputmode="decimal"
              bind:value={rateText}
              placeholder={isNew && inherited !== null ? decimalString(inherited, digits) : 'None'}
            />
            <span class="hint">
              {#if isNew}Leave empty to use the project or client rate.
              {:else if entry?.rateSource === 'manual'}Set by hand for this entry.
              {:else if entry?.rateSource === 'none'}No rate yet. You can set one here or when invoicing.
              {:else}From the {entry?.rateSource} when this was tracked.{/if}
            </span>
          </div>
          <label class="check billable"><input type="checkbox" bind:checked={billable} />Billable</label>
        </div>

        {#if active && phase === 'running'}
          <div class="field stop-at">
            <label for="ep-stopat">Forgot to stop it? Stop at a time</label>
            <div class="stretch">
              <input id="ep-stopat" class="input" type="datetime-local" bind:value={stopAt} />
              <button type="button" class="btn" onclick={stopAtTime}>Stop then</button>
            </div>
          </div>
        {/if}
      {/if}

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if entry && !locked}
        {#if confirmDelete}
          <span class="muted">{active ? 'Discard this timer and its time?' : 'Delete this entry?'}</span>
          <button type="button" class="btn danger" onclick={remove}>{active ? 'Discard' : 'Delete'}</button>
          <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>Keep</button>
        {:else}
          <button type="button" class="btn quiet danger" onclick={() => (confirmDelete = true)}>{active ? 'Discard timer' : 'Delete'}</button>
        {/if}
      {/if}
      <span class="spacer"></span>
      {#if locked}
        <button type="button" class="btn primary" onclick={onclose}>Close</button>
      {:else}
        <button type="button" class="btn quiet" onclick={onclose}>Cancel</button>
        <button type="submit" class="btn primary" disabled={saving} aria-busy={saving}>{isNew ? 'Add time' : 'Save'}</button>
      {/if}
    </footer>
  </form>
</Dialog>

<style>
  .form-row.three {
    grid-template-columns: 1.4fr 1fr 1fr;
  }
  .stretches {
    display: grid;
    gap: var(--s2);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .stretches legend {
    padding: 0;
    margin-bottom: var(--s1);
  }
  .stretch {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .stretch .input {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: 0.5rem;
    font-size: var(--t-sm);
  }
  .running {
    flex: 1 1 0;
    font-size: var(--t-sm);
    color: var(--ink-2);
  }
  .add {
    justify-self: start;
    margin-left: -0.5rem;
  }
  .billable {
    align-self: start;
    margin-top: 1.4rem;
  }
  .stop-at {
    padding-top: var(--s4);
    border-top: 1px solid var(--rule);
  }
  .facts {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--s2) var(--s5);
    margin: 0;
  }
  .facts dt {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .facts dd {
    margin: 0;
  }
  .hint .dur {
    font-size: var(--t-md);
    color: var(--ink);
  }
</style>
