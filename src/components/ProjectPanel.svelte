<script lang="ts">
  /*
    A project, opened from its row: its name and, only when it differs from the client's, its own rate.
    Each field is kept as soon as you leave it. New projects are added in the list, not here.
  */
  import { onDestroy } from 'svelte';
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import { t } from 'whisper-i18n/svelte';
  import { perHour, rateHint } from './ClientPanel.svelte';
  import { sentences } from '$lib/i18n';
  import { app, clientOf, describe, formatLocale, refresh, repo } from '$lib/state/app.svelte';
  import { announce, toast } from '$lib/ui/toasts.svelte';
  import { currencyDigits } from '$lib/domain/money';
  import { amountText, parseMoneyInput } from '$lib/domain/money-text';
  import type { Id, Minor, Project, Result } from '$lib/domain/types';

  interface Props {
    /** The project to show, or null when closed. */
    target: Id | null;
    onclose: () => void;
  }
  let { target, onclose }: Props = $props();

  let base = $state<Project | null>(null);
  let loadedFor = $state<string | null>(null);
  let name = $state('');
  let rateText = $state('');
  let nameError = $state('');
  let rateError = $state('');
  let problem = $state('');
  let busy = $state(false);
  let confirmDelete = $state(false);

  const currency = $derived(app.settings?.currency ?? 'USD');
  const digits = $derived(currencyDigits(currency));
  const locale = $derived(formatLocale());
  const client = $derived(base ? clientOf(base.clientId) : undefined);
  const clientRate = $derived(client?.rate ?? null);

  $effect(() => {
    const opened = target;
    if (opened === null) {
      loadedFor = null;
      return;
    }
    if (loadedFor === opened) return;
    loadedFor = opened;
    problem = nameError = rateError = '';
    confirmDelete = false;
    const p = app.projects.find((x) => x.id === opened);
    if (!p) {
      onclose();
      return;
    }
    base = p;
    name = p.name;
    rateText = p.rate === null ? '' : amountText(p.rate, digits, locale);
  });

  /** Writes only name and rate; a stale revision is retried once on the newer record. */
  async function patch(p: Project, fields: { name?: string; rate?: Minor | null }): Promise<Result<Project>> {
    let res = await repo().saveProject({ id: p.id, clientId: p.clientId, name: fields.name ?? p.name, rate: fields.rate }, p.rev);
    if (!res.ok && res.error.code === 'stale' && res.error.current) {
      const now = res.error.current as Project;
      res = await repo().saveProject({ id: now.id, clientId: now.clientId, name: fields.name ?? now.name, rate: fields.rate }, now.rev);
    }
    if (res.ok) await refresh();
    return res;
  }

  let chain: Promise<boolean> = Promise.resolve(true);
  function commit(): Promise<boolean> {
    chain = chain.then(write, write);
    return chain;
  }

  async function write(): Promise<boolean> {
    const p = base;
    if (!p) return true;
    problem = nameError = rateError = '';
    const fields: { name?: string; rate?: Minor | null } = {};
    const n = name.trim();
    if (!n) nameError = t('issue.projectName');
    else if (n !== p.name) fields.name = n;
    let rate: Minor | null = null;
    if (rateText.trim()) {
      rate = parseMoneyInput(rateText, digits);
      if (rate === null) rateError = rateHint(digits);
    }
    if (!rateError && rate !== p.rate) fields.rate = rate;
    if (fields.name === undefined && fields.rate === undefined) return !nameError && !rateError;
    const res = await patch(p, fields);
    if (!res.ok) {
      problem = describe(res.error);
      return false;
    }
    // A field nobody typed in follows the stored record, so another tab's change is never written back over.
    const v = res.value;
    base = v;
    if (name.trim() === p.name) name = v.name;
    const typed = rateText.trim() ? parseMoneyInput(rateText, digits) : null;
    if (!rateError && typed === p.rate) rateText = v.rate === null ? '' : amountText(v.rate, digits, locale);
    if (fields.rate !== undefined) rateChanged(v, p.rate);
    return !nameError && !rateError;
  }

  /** Said once, when it is true: the rate applies to time from now on. */
  function rateChanged(after: Project, before: Minor | null): void {
    const { name } = after;
    const owner = clientOf(after.clientId)?.name ?? t('timer.unknownClient');
    const text = after.rate === null ? t('project.clientRateNewTime', { name, client: owner }) : t('client.rateNewTime', { name, rate: perHour(after.rate) });
    toast(text, {
      actionLabel: t('app.undo'),
      action: () => {
        void (async () => {
          const now = app.projects.find((x) => x.id === after.id);
          // Undo takes back this change only: if the rate has been changed again since, it is left alone.
          if (!now || now.rate !== after.rate) return;
          const back = await patch(now, { rate: before });
          if (!back.ok) toast(describe(back.error));
        })();
      },
    });
  }

  async function close(): Promise<void> {
    const ok = await commit();
    if (base) {
      if (!ok && problem) toast(sentences(t('common.unsaved', { name: base.name }), problem));
      else if (nameError) toast(t('project.nameKept', { name: base.name }));
      else if (rateError) toast(t('client.rateKept', { text: rateText.trim(), name: base.name }));
    }
    onclose();
  }

  // Leaving by Back, another area or closing the tab keeps what was typed, as closing the panel does.
  function flush(): void {
    if (target !== null && base) void commit();
  }
  function onhide(): void {
    if (document.visibilityState === 'hidden') flush();
  }
  document.addEventListener('visibilitychange', onhide);
  window.addEventListener('pagehide', flush);
  onDestroy(() => {
    document.removeEventListener('visibilitychange', onhide);
    window.removeEventListener('pagehide', flush);
    flush();
  });

  async function setArchived(archived: boolean): Promise<void> {
    if (!base || busy) return;
    await commit();
    const p = base;
    problem = '';
    busy = true;
    try {
      const res = await repo().setArchived('project', p.id, p.rev, archived);
      if (!res.ok) {
        problem = describe(res.error);
        return;
      }
      await refresh();
      const done = res.value;
      base = done;
      if (!archived) {
        announce(t('common.restored', { name: done.name }));
        return;
      }
      onclose();
      toast(t('project.archived', { name: done.name }), {
        actionLabel: t('app.undo'),
        action: () => {
          void (async () => {
            const back = await repo().setArchived('project', done.id, done.rev, false);
            if (back.ok) await refresh();
            else toast(describe(back.error));
          })();
        },
      });
    } finally {
      busy = false;
    }
  }

  async function remove(): Promise<void> {
    if (!base || busy) return;
    const p = base;
    problem = '';
    busy = true;
    try {
      const res = await repo().deleteProject(p.id, p.rev);
      if (!res.ok) {
        confirmDelete = false;
        if (res.error.code === 'stale' && res.error.current) base = res.error.current as Project;
        problem = describe(res.error);
        return;
      }
      await refresh();
      toast(t('common.deleted', { name: p.name }));
      onclose();
    } finally {
      busy = false;
    }
  }
</script>

<Dialog open={target !== null} kind="panel" label={base?.name || t('common.project')} onclose={() => void close()}>
  <form
    class="panel-body"
    novalidate
    onsubmit={(e) => {
      e.preventDefault();
      void commit();
    }}
  >
    <header class="panel-head head">
      <div class="titles">
        <input
          class="title"
          type="text"
          maxlength="120"
          autocomplete="off"
          aria-label={t('common.name')}
          bind:value={name}
          onblur={() => void commit()}
          aria-invalid={nameError ? 'true' : undefined}
          aria-describedby={nameError ? 'pp-name-error' : undefined}
        />
        {#if client}<p class="for"><span class="float" data-c={client.color}></span>{client.name}{#if base?.archived}<span class="tag">{t('common.archived')}</span>{/if}</p>{/if}
      </div>
      <button type="button" class="btn quiet icon" onclick={() => void close()} aria-label={t('common.close')}><Icon name="x" /></button>
    </header>

    <div class="panel-main stack">
      {#if nameError}<p id="pp-name-error" class="error-text">{nameError}</p>{/if}

      <div class="srow">
        <label class="srow-label" for="pp-rate">{t('common.rate')}</label>
        <div class="srow-ctl">
          <input
            id="pp-rate"
            class="input num rate"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder={clientRate !== null ? amountText(clientRate, digits, locale) : t('client.noOwnRate')}
            bind:value={rateText}
            onblur={() => void commit()}
            aria-invalid={rateError ? 'true' : undefined}
            aria-describedby="pp-rate-from{rateError ? ' pp-rate-error' : ''}"
          />
          <span class="unit">{currency}</span>
        </div>
        <!-- Only when the field is empty does the client's rate apply; say so for a screen reader, which cannot see the placeholder's grey. -->
        <span id="pp-rate-from" class="vh">{rateText.trim() ? '' : t('project.emptyRate', { client: client?.name ?? t('timer.unknownClient') })}</span>
        {#if rateError}<p id="pp-rate-error" class="srow-note error-text">{rateError}</p>{/if}
      </div>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if base}
        {#if confirmDelete}
          <span class="muted confirm">{t('client.deleteAsk', { name: base.name })}</span>
          <button type="button" class="btn danger" onclick={remove} disabled={busy}>{t('common.delete')}</button>
          <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>{t('common.keep')}</button>
        {:else}
          <button type="button" class="btn quiet" onclick={() => setArchived(!base!.archived)} disabled={busy}>
            {#if base.archived}<Icon name="undo" size={16} />{t('common.restore')}{:else}<Icon name="archive" size={16} />{t('common.archive')}{/if}
          </button>
          <button type="button" class="btn quiet danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} />{t('common.delete')}</button>
        {/if}
      {/if}
      <span class="spacer"></span>
      {#if !confirmDelete}<button type="button" class="btn" onclick={() => void close()}>{t('common.done')}</button>{/if}
    </footer>
  </form>
</Dialog>

<style>
  .stack {
    display: grid;
    gap: var(--s4);
    align-content: start;
  }
  .head {
    align-items: flex-start;
  }
  .titles {
    display: grid;
    gap: 0.125rem;
    flex: 1;
    min-width: 0;
  }
  .title {
    width: 100%;
    min-height: var(--hit);
    margin-left: calc(-1 * var(--s1));
    padding: 0 var(--s1);
    border: 1px solid transparent;
    border-radius: var(--r-sm);
    background: none;
    font-size: var(--t-lg);
    font-weight: 600;
    letter-spacing: -0.01em;
    transition: border-color var(--dur) var(--ease);
  }
  .title:hover {
    border-color: var(--edge);
  }
  .title:focus-visible {
    border-color: var(--accent);
    outline-offset: 0;
  }
  .title[aria-invalid='true'] {
    border-color: var(--alarm);
  }
  .for {
    display: flex;
    align-items: center;
    gap: var(--s2);
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .tag {
    color: var(--ink-3);
    font-size: var(--t-xs);
  }
  .srow {
    padding-block: 0;
  }
  .rate {
    width: 7rem;
    text-align: right;
  }
  .unit {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .confirm {
    align-self: center;
  }
  @media (pointer: coarse) {
    .title {
      font-size: 1.0625rem;
    }
  }
</style>
