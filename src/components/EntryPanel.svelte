<script lang="ts">
  /*
    Edit one entry (a running timer or finished time), or add time by hand.
    It opens on three things: who, the note, and when. Rate, billable and extra stretches sit behind "More"
    while they hold their defaults; anything that differs from a default is shown without asking.
    Time on an invoice is shown read-only.
  */
  import Dialog from './Dialog.svelte';
  import Dur from './Dur.svelte';
  import Icon from './Icon.svelte';
  import { t } from 'whisper-i18n/svelte';
  import { app, clientOf, describe, formatLocale, isLongRun, nameOf, newId, projectOf, repo, refresh } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { hm, timeOfDay } from '$lib/ui/format';
  import { issueText } from '$lib/ui/issues';
  import { fromLocalInput, toLocalInput } from '$lib/ui/datetime';
  import { elapsedMs, timerState } from '$lib/domain/time';
  import { addDays, manualSpan, parseTimeOfDay, toLocalDate } from '$lib/domain/dates';
  import { currencyDigits } from '$lib/domain/money';
  import { amountText, parseMoneyInput } from '$lib/domain/money-text';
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
  /** False while an entry is being read: its fields are not drawn until they hold its own values. */
  let ready = $state(false);
  let clientId = $state('');
  let projectId = $state('');
  let description = $state('');
  let billable = $state(true);
  let rateText = $state('');
  let rateText0 = '';
  let segs = $state<SegForm[]>([]);
  /** One stretch within one day is edited as a date and two times of day; these hold them (and a new entry's). */
  let date = $state('');
  let startTime = $state('09:00');
  let endTime = $state('10:00');
  /** Every stretch as a pair of exact date-times: more than one stretch, or one that ends on another day. */
  let full = $state(false);
  let stopAt = $state('');
  let problem = $state('');
  let saving = $state(false);
  let confirmDelete = $state(false);
  let more = $state(false);
  /*
    What stands outside "More". Decided once when the panel opens, from the stored entry, so a control
    never jumps out from under the pointer while it is being changed.
  */
  let shown = $state({ rate: false, billable: false, stopAt: false });
  let rateNote = $state('');

  const currency = $derived(app.settings?.currency ?? 'USD');
  const locale = $derived(formatLocale());
  const digits = $derived(currencyDigits(currency));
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
  /** A running timer's only stretch has no end yet. */
  const openEnded = $derived(!isNew && segs.length === 1 && segs[0]!.end0 === null && segs[0]!.end === '');
  const nextDay = $derived(isNew ? !!span?.ok && span.nextDay : !full && !openEnded && endTime !== '' && endTime < startTime);

  $effect(() => {
    // Load fresh from the database each time the panel opens.
    const opened = target;
    if (opened === null) {
      // Closed: forget what was shown, so the next opening starts empty instead of drawing the last entry for a moment.
      loadedFor = null;
      ready = false;
      more = false;
      return;
    }
    if (loadedFor === opened) return;
    loadedFor = opened;
    problem = '';
    confirmDelete = false;
    more = false;
    entry = null;
    invoice = null;
    if (opened === 'new') {
      const last = app.recents[0];
      clientId = last?.clientId ?? app.clients.find((c) => !c.archived)?.id ?? '';
      projectId = last?.projectId ?? '';
      description = '';
      billable = true;
      rateText = rateText0 = '';
      date = toLocalDate(Date.now());
      startTime = '09:00';
      endTime = '10:00';
      full = false;
      shown = { rate: false, billable: false, stopAt: false };
      rateNote = '';
      ready = true;
      return;
    }
    ready = false;
    void (async () => {
      const e = await repo().getEntry(opened);
      const inv = e?.invoiceId ? ((await repo().getInvoice(e.invoiceId)) ?? null) : null;
      if (loadedFor !== opened) return; // Closed, or opened on something else, while this was being read.
      if (!e) {
        onclose();
        return;
      }
      const d = currencyDigits(app.settings?.currency ?? 'USD');
      entry = e;
      invoice = inv;
      clientId = e.clientId;
      projectId = e.projectId ?? '';
      description = e.description;
      billable = e.billable;
      rateText = rateText0 = e.rate === null ? '' : amountText(e.rate, d, locale);
      segs = e.segments.map((s) => ({
        start: toLocalInput(s.start),
        end: s.end === null ? '' : toLocalInput(s.end),
        start0: s.start,
        end0: s.end,
      }));
      const only = e.segments.length === 1 ? e.segments[0]! : null;
      // The short form holds one stretch within one day. On the night the clocks go back, an end can read
      // earlier than its start on the same date; that entry keeps the full form so its end is never moved a day.
      const sameDay = only !== null && only.end !== null && toLocalDate(only.end) === toLocalDate(only.start) && toLocalInput(only.end) >= toLocalInput(only.start);
      full = !(only && (only.end === null || sameDay));
      const first = toLocalInput(e.segments[0]!.start);
      date = first.slice(0, 10);
      startTime = first.slice(11);
      endTime = only && only.end !== null ? toLocalInput(only.end).slice(11) : '';
      stopAt = toLocalInput(Date.now());

      // The rate was copied from the client or project when the time was tracked. Say so only if it has moved since.
      const project = projectOf(e.projectId);
      const today = project?.rate ?? clientOf(e.clientId)?.rate ?? null;
      const moved = (e.rateSource === 'client' || e.rateSource === 'project') && e.rate !== null && today !== null && today !== e.rate;
      rateNote = moved ? t(project?.rate != null ? 'entry.projectRateNow' : 'entry.clientRateNow', { rate: amountText(today, d, locale) }) : '';
      shown = {
        rate: e.rateSource === 'manual' || moved,
        billable: !e.billable,
        stopAt: timerState(e) === 'running' && isLongRun(e, Date.now()),
      };
      ready = true;
    })();
  });

  function onClientChange(): void {
    if (!app.projects.some((p) => p.id === projectId && p.clientId === clientId)) projectId = '';
  }

  /** The stretch rows as typed. The short form (a date and two times) is written back into its one row. */
  function forms(): SegForm[] {
    const f = segs[0];
    if (full || !f) return segs;
    const open = f.end0 === null && f.end === '';
    // An end earlier in the day than the start means the work ran past midnight.
    const endDate = endTime < startTime ? addDays(date, 1) : date;
    return [{ ...f, start: `${date}T${startTime}`, end: open ? '' : `${endDate}T${endTime}` }];
  }

  /** Reads the segment rows back, keeping the exact stored instant wherever the field was not touched. */
  function readSegments(): Segment[] | string {
    const out: Segment[] = [];
    const rows = forms();
    for (let i = 0; i < rows.length; i++) {
      const f = rows[i]!;
      const start = f.start === toLocalInput(f.start0) ? f.start0 : fromLocalInput(f.start);
      if (start === null) return full ? t('entry.badStretchStart', { n: i + 1 }) : t('entry.badStart');
      let end: number | null;
      if (f.end0 === null && f.end === '') end = null;
      else if (f.end0 !== null && f.end === toLocalInput(f.end0)) end = f.end0;
      else {
        end = fromLocalInput(f.end);
        if (end === null) return full ? t('entry.badStretchEnd', { n: i + 1 }) : t('entry.badEnd');
      }
      out.push({ start, end });
    }
    return out;
  }

  function changedSegments(next: Segment[]): boolean {
    return !entry || next.length !== entry.segments.length || next.some((s, i) => s.start !== entry!.segments[i]!.start || s.end !== entry!.segments[i]!.end);
  }

  /** The length of what is in the fields right now, or null while they do not make a length. */
  const shownMs = $derived.by(() => {
    if (isNew) return span?.ok ? span.end - span.start : null;
    if (!entry || locked) return null;
    const next = readSegments();
    if (typeof next === 'string' || next.some((s) => s.end !== null && s.end < s.start)) return null;
    return elapsedMs(next, clock.now);
  });

  /** What "More" is holding, shown on its closed row. */
  const rateSummary = $derived.by(() => {
    if (shown.rate) return '';
    const text = rateText.trim() || (isNew && inherited !== null ? amountText(inherited, digits, locale) : '');
    return text ? t('common.perHour', { amount: `${text} ${currency}` }) : t('common.noRate');
  });
  const canAddStretch = $derived(!isNew && !full && !active);
  const hasMore = $derived(!shown.rate || !shown.billable || canAddStretch || (phase === 'running' && !shown.stopAt));

  const dayFmt = $derived(new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }));
  function lockedWhen(e: TimeEntry): string {
    const first = e.segments[0]!;
    const last = e.segments[e.segments.length - 1]!;
    const end = last.end ?? e.stoppedAt ?? first.start;
    const stretches = e.segments.length > 1 ? ` · ${t('entry.stretchCount', { count: e.segments.length })}` : '';
    return `${dayFmt.format(first.start)}, ${timeOfDay(first.start, locale)} – ${timeOfDay(end, locale)}${stretches}`;
  }

  async function save(): Promise<void> {
    if (saving) return;
    problem = '';
    if (!clientId) {
      problem = t('entry.chooseClient');
      return;
    }
    let rate: number | null | undefined;
    if (rateText.trim() !== rateText0.trim()) {
      if (rateText.trim() === '') rate = null;
      else {
        const parsed = parseMoneyInput(rateText, digits);
        if (parsed === null) {
          problem = t('entry.badRate');
          more = true;
          return;
        }
        rate = parsed;
      }
    }
    saving = true;
    try {
      if (isNew) {
        if (!span || !span.ok) {
          problem = span && !span.ok ? issueText(span.issue) : t('entry.whenMissing');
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
        toast(t('entry.added', { name: nameOf({ clientId, projectId: projectId || null }), time: hm(span.end - span.start) }));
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
      problem = t('entry.badTime');
      return;
    }
    const open = entry.segments[entry.segments.length - 1]!;
    if (open.end === null && at < open.start) {
      problem = t('entry.beforeStretch');
      return;
    }
    if (at > Date.now()) {
      problem = t('entry.notYet');
      return;
    }
    const res = await repo().stopTimer(entry.id, entry.rev, at);
    if (!res.ok) {
      problem = describe(res.error);
      return;
    }
    await refresh();
    toast(t('timer.stopped', { name: nameOf(entry), time: hm(elapsedMs(entry.segments, at)) }));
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
    toast(t(active ? 'entry.discarded' : 'entry.deleted'));
    onclose();
  }

  function addStretch(): void {
    const rows = forms();
    const last = rows[rows.length - 1];
    const typed = last ? fromLocalInput(last.end) : null;
    const base = typed ?? last?.end0 ?? last?.start0 ?? Date.now();
    segs = [...rows, { start: toLocalInput(base), end: toLocalInput(base), start0: NaN, end0: NaN }];
    full = true;
  }
</script>

{#snippet rateRow()}
  <div class="srow">
    <label class="srow-label" for="ep-rate">{t('entry.rate')}</label>
    <div class="srow-ctl">
      <input
        id="ep-rate"
        class="input num rate"
        type="text"
        inputmode="decimal"
        aria-label={t('entry.rateIn', { currency })}
        aria-describedby={rateNote ? 'ep-rate-note' : undefined}
        bind:value={rateText}
        placeholder={isNew && inherited !== null ? amountText(inherited, digits, locale) : t('common.noRate')}
      />
      <span class="unit" aria-hidden="true">{t('common.perHour', { amount: currency })}</span>
    </div>
    {#if rateNote}<p id="ep-rate-note" class="srow-note hint">{rateNote}</p>{/if}
  </div>
{/snippet}

{#snippet billableRow()}
  <label class="srow">
    <span class="srow-label">{t('entry.billable')}</span>
    <span class="srow-ctl"><input class="switch" type="checkbox" role="switch" bind:checked={billable} /></span>
  </label>
{/snippet}

{#snippet stopAtRow()}
  <div class="srow">
    <label class="srow-label" for="ep-stopat">{t('entry.stopAt')}</label>
    <div class="srow-ctl stop">
      <input id="ep-stopat" class="input at" type="datetime-local" bind:value={stopAt} />
      <button type="button" class="btn" onclick={stopAtTime}>{t('entry.stop')}</button>
    </div>
  </div>
{/snippet}

<Dialog open={target !== null} kind="panel" label={t(isNew ? 'entry.add' : 'entry.edit')} {onclose}>
  <form
    class="panel-body"
    onsubmit={(e) => {
      e.preventDefault();
      void save();
    }}
  >
    <header class="panel-head">
      <h2>{t(isNew ? 'entry.add' : active ? 'entry.editTimer' : locked ? 'entry.invoiced' : 'entry.edit')}</h2>
      <button type="button" class="btn quiet icon" onclick={onclose} aria-label={t('common.close')}><Icon name="x" /></button>
    </header>

    <div class="panel-main form-grid">
      {#if !ready}
        <!-- Nothing is drawn until the entry has been read, so a field never shows (or takes typing over) another entry's value. -->
      {:else if locked && entry}
        {@const c = clientOf(entry.clientId)}
        {@const p = projectOf(entry.projectId)}
        <p class="banner">
          <span>{invoice?.number ? t('entry.onInvoice', { number: invoice.number }) : t('entry.onDraft')}</span>
          {#if invoice}<a href="#/invoices/{invoice.id}" onclick={onclose}>{t('entry.openInvoice')}</a>{/if}
        </p>
        <div class="read">
          <p class="who">
            <span class="float" data-c={c?.color ?? 7}></span><b>{c?.name ?? t('timer.unknownClient')}</b>{#if p}<span class="proj">{p.name}</span>{/if}
            <span class="len"><Dur seconds={Math.floor(elapsedMs(entry.segments, Date.now()) / 1000)} /></span>
          </p>
          {#if entry.description}<p>{entry.description}</p>{/if}
          <p class="muted">{lockedWhen(entry)}</p>
        </div>
      {:else}
        <div class="who">
          <span class="float" data-c={clientOf(clientId)?.color ?? 7}></span>
          <select class="select bare client" aria-label={t('common.client')} title={t('common.client')} bind:value={clientId} onchange={onClientChange} required>
            {#each clients as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
          </select>
          {#if projects.length}
            <select class="select bare project" aria-label={t('common.project')} title={t('common.project')} bind:value={projectId}>
              <option value="">{t('common.noProject')}</option>
              {#each projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
            </select>
          {/if}
          {#if shownMs !== null}
            <span class="len"><Dur seconds={Math.floor(shownMs / 1000)} live={phase === 'running'} exact={!isNew} /></span>
          {/if}
        </div>

        <input class="input" type="text" maxlength="200" aria-label={t('entry.note')} placeholder={t('entry.note')} bind:value={description} />

        {#if isNew || (entry && !full)}
          <div class="when-block">
            <div class="when">
              <input class="input" type="date" aria-label={t('entry.date')} title={t('entry.date')} bind:value={date} required />
              <span class="times">
                <input class="input" type="time" aria-label={t('entry.start')} title={t('entry.start')} bind:value={startTime} required />
                <span class="faint" aria-hidden="true">–</span>
                {#if openEnded}
                  <span class="now">{t('entry.now')}</span>
                {:else}
                  <input class="input" type="time" aria-label={t('entry.end')} title={t('entry.end')} bind:value={endTime} required />
                {/if}
              </span>
            </div>
            <!-- Kept: it is what stops an accidental 23-hour entry. -->
            {#if nextDay}<p class="hint">{t('entry.nextDay')}</p>{/if}
            {#if span && !span.ok}<p class="error-text">{issueText(span.issue)}</p>{/if}
          </div>
        {:else if entry}
          <fieldset class="stretches">
            <legend class={segs.length > 1 ? 'label' : 'vh'}>{t(segs.length > 1 ? 'entry.stretches' : 'entry.when')}</legend>
            {#each segs as s, i (i)}
              <div class="stretch">
                <!-- Side by side when both fit; otherwise the end sits under its start. -->
                <span class="pair">
                  <input class="input" type="datetime-local" bind:value={s.start} aria-label={t('entry.stretchStart', { n: i + 1 })} title={t('entry.start')} required />
                  {#if s.end0 === null && s.end === ''}
                    <span class="now">{t('entry.toNow')}</span>
                  {:else}
                    <input class="input" type="datetime-local" bind:value={s.end} aria-label={t('entry.stretchEnd', { n: i + 1 })} title={t('entry.end')} required />
                  {/if}
                </span>
                {#if !active && segs.length > 1}
                  <button type="button" class="btn quiet icon" aria-label={t('entry.removeStretch', { n: i + 1 })} title={t('common.remove')} onclick={() => (segs = segs.filter((_, j) => j !== i))}>
                    <Icon name="x" size={16} />
                  </button>
                {/if}
              </div>
            {/each}
            {#if !active}
              <button type="button" class="btn quiet add" onclick={addStretch}><Icon name="plus" size={14} />{t('entry.addStretch')}</button>
            {/if}
          </fieldset>
        {/if}

        {#if shown.rate || shown.billable || (shown.stopAt && phase === 'running')}
          <div class="rows">
            {#if shown.rate}{@render rateRow()}{/if}
            {#if shown.billable}{@render billableRow()}{/if}
            {#if shown.stopAt && phase === 'running'}{@render stopAtRow()}{/if}
          </div>
        {/if}

        {#if hasMore}
          <div class="discs">
            <details class="disc" bind:open={more}>
              <summary>
                <span class="disc-name">{t('common.more')}</span>
                <span class="disc-value num">{rateSummary}</span>
                <Icon name="chevron" size={16} />
              </summary>
              <div class="disc-body rows">
                {#if !shown.rate}{@render rateRow()}{/if}
                {#if !shown.billable}{@render billableRow()}{/if}
                {#if phase === 'running' && !shown.stopAt}{@render stopAtRow()}{/if}
                {#if canAddStretch}
                  <div class="srow">
                    <button type="button" class="btn quiet add" onclick={addStretch}><Icon name="plus" size={14} />{t('entry.addStretch')}</button>
                  </div>
                {/if}
              </div>
            </details>
          </div>
        {/if}
      {/if}

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if entry && !locked}
        {#if confirmDelete}
          <span class="muted confirm">{t(active ? 'entry.discardAsk' : 'entry.deleteAsk')}</span>
          <button type="button" class="btn danger" onclick={remove}>{t(active ? 'entry.discard' : 'common.delete')}</button>
          <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>{t('common.keep')}</button>
        {:else}
          <button type="button" class="btn quiet danger" onclick={() => (confirmDelete = true)}>{t(active ? 'entry.discardTimer' : 'common.delete')}</button>
        {/if}
      {/if}
      <span class="spacer"></span>
      {#if locked}
        <button type="button" class="btn primary" onclick={onclose}>{t('common.close')}</button>
      {:else}
        <button type="button" class="btn quiet" onclick={onclose}>{t('common.cancel')}</button>
        <button type="submit" class="btn primary" disabled={saving || !ready} aria-busy={saving}>{t(isNew ? 'entry.add' : 'entry.save')}</button>
      {/if}
    </footer>
  </form>
</Dialog>

<style>
  /* ---------- Who: reads like the row it came from, and each name is its own menu ---------- */
  .who {
    display: flex;
    align-items: center;
    gap: var(--s1);
    min-width: 0;
  }
  .who .float {
    margin-right: var(--s1);
  }
  .who .select {
    flex: 0 1 auto;
    min-width: 0;
    field-sizing: content;
  }
  .who .client {
    font-size: var(--t-md);
    font-weight: 600;
  }
  .who .project {
    color: var(--ink-2);
    font-weight: 400;
  }
  .who option {
    color: var(--ink);
    font-weight: 400;
  }
  .len {
    flex: none;
    margin-left: auto;
    padding-left: var(--s2);
    font-size: var(--t-lg);
    font-weight: 500;
  }

  /* ---------- When ---------- */
  .when-block {
    display: grid;
    gap: var(--s1);
  }
  .when {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2);
  }
  .when .input,
  .stretch .input,
  .at {
    min-width: 0;
    padding-inline: 0.5rem;
    font-size: var(--t-sm);
  }
  .when > .input {
    flex: 1 1 8rem;
  }
  .times {
    display: flex;
    flex: 3 1 14.5rem;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .times .input {
    flex: 1 1 0;
  }
  .now {
    flex: none;
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .pair .now {
    flex: 1 1 3rem;
  }
  .pair {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s1) var(--s2);
    min-width: 0;
  }
  .pair .input {
    flex: 1 1 11.75rem; /* a date, a time and the picker, unclipped */
  }
  .stretches {
    display: grid;
    gap: var(--s3);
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
  .add {
    justify-self: start;
    margin-left: -0.5rem;
  }

  /* ---------- The rows behind More (and the ones that stand outside it) ---------- */
  .rate {
    width: 6.5rem;
    text-align: right;
  }
  .unit {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  /* On a phone the date-time gives way before the row overflows. */
  .stop {
    flex: 1 1 auto;
    justify-content: flex-end;
    min-width: 0;
  }
  .stop .at {
    flex: 0 1 12.5rem;
    width: auto;
  }

  /* ---------- Time on an invoice: the same lines, as text ---------- */
  .read {
    display: grid;
    gap: var(--s1);
  }
  .read p {
    margin: 0;
  }
  .read .who {
    gap: var(--s2);
  }
  .read .float {
    margin-right: 0;
  }
  .read b {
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
  .banner a {
    white-space: nowrap;
  }
  .confirm {
    align-self: center;
    font-size: var(--t-sm);
  }

  /* The narrowest sheet: the delete, Cancel and Save stay on one line. */
  @media (max-width: 22rem) {
    .panel-foot .btn {
      padding-inline: 0.625rem;
    }
  }

  /* Touch keyboards: iOS zooms the page when a focused field's text is under 16px. */
  @media (pointer: coarse) {
    .when .input,
    .stretch .input,
    .at {
      font-size: 1rem;
    }
  }
</style>
