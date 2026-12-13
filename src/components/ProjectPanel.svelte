<script lang="ts">
  /* Add or edit a project. A project without its own rate bills at its client's rate. */
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import { app, clientOf, describe, newId, refresh, repo } from '$lib/state/app.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { currencyDigits, decimalString, parseMoneyInput } from '$lib/domain/money';
  import type { Err, Id, Project } from '$lib/domain/types';

  interface Props {
    /** The project to edit (id) or the client to add one to (id null); null when closed. */
    target: { id: Id | null; clientId: Id } | null;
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
  let saving = $state(false);
  let confirmDelete = $state(false);

  const currency = $derived(app.settings?.currency ?? 'USD');
  const digits = $derived(currencyDigits(currency));
  const isNew = $derived(!!target && target.id === null);
  const client = $derived(target ? clientOf(target.clientId) : undefined);
  const clientRate = $derived(client?.rate ?? null);

  $effect(() => {
    const t = target;
    if (t === null) {
      loadedFor = null;
      return;
    }
    const key = t.id ?? `new:${t.clientId}`;
    if (loadedFor === key) return;
    loadedFor = key;
    problem = nameError = rateError = '';
    confirmDelete = false;
    if (t.id === null) {
      base = null;
      name = rateText = '';
      return;
    }
    const p = app.projects.find((x) => x.id === t.id);
    if (!p) {
      onclose();
      return;
    }
    base = p;
    name = p.name;
    rateText = p.rate === null ? '' : decimalString(p.rate, digits);
  });

  function report(error: Err): void {
    if (error.code === 'stale' && error.current) base = error.current as Project;
    problem = describe(error);
  }

  async function save(): Promise<void> {
    if (saving || !target) return;
    problem = nameError = rateError = '';
    if (!name.trim()) nameError = 'Give the project a name.';
    let rate: number | null = null;
    if (rateText.trim()) {
      rate = parseMoneyInput(rateText, digits);
      if (rate === null) rateError = `Enter an amount, for example ${digits ? '95.50' : '9500'}.`;
    }
    if (nameError || rateError) return;
    saving = true;
    try {
      const res = await repo().saveProject({ id: base?.id ?? newId(), clientId: target.clientId, name: name.trim(), rate }, base?.rev ?? null);
      if (!res.ok) {
        report(res.error);
        return;
      }
      await refresh();
      if (!base) toast(`Added ${res.value.name} to ${client?.name ?? 'the client'}.`);
      onclose();
    } finally {
      saving = false;
    }
  }

  async function setArchived(archived: boolean): Promise<void> {
    if (!base || saving) return;
    problem = '';
    saving = true;
    try {
      const res = await repo().setArchived('project', base.id, base.rev, archived);
      if (!res.ok) {
        report(res.error);
        return;
      }
      await refresh();
      const done = res.value;
      onclose();
      if (archived)
        toast(`Archived ${done.name}.`, {
          actionLabel: 'Undo',
          action: () => {
            void (async () => {
              const back = await repo().setArchived('project', done.id, done.rev, false);
              if (back.ok) await refresh();
              else toast(describe(back.error));
            })();
          },
        });
      else toast(`Restored ${done.name}.`);
    } finally {
      saving = false;
    }
  }

  async function remove(): Promise<void> {
    if (!base || saving) return;
    problem = '';
    saving = true;
    try {
      const res = await repo().deleteProject(base.id, base.rev);
      if (!res.ok) {
        confirmDelete = false;
        report(res.error);
        return;
      }
      await refresh();
      toast(`Deleted ${base.name}.`);
      onclose();
    } finally {
      saving = false;
    }
  }
</script>

<Dialog open={target !== null} kind="panel" label={isNew ? 'New project' : 'Edit project'} {onclose}>
  <form
    class="panel-body"
    novalidate
    onsubmit={(e) => {
      e.preventDefault();
      void save();
    }}
  >
    <header class="panel-head">
      <div class="title">
        <h2>{isNew ? 'New project' : base?.archived ? 'Archived project' : 'Edit project'}</h2>
        {#if client}<p class="for"><span class="float" data-c={client.color}></span>{client.name}</p>{/if}
      </div>
      <button type="button" class="btn quiet icon" onclick={onclose} aria-label="Close"><Icon name="x" /></button>
    </header>

    <div class="panel-main form-grid stack">
      {#if base?.archived}
        <p class="banner"><span>This project is archived, so it does not appear when you start a timer. Its time is unchanged.</span></p>
      {/if}

      <div class="field">
        <label for="pp-name">Name</label>
        <input
          id="pp-name"
          class="input"
          type="text"
          maxlength="120"
          autocomplete="off"
          bind:value={name}
          aria-invalid={nameError ? 'true' : undefined}
          aria-describedby={nameError ? 'pp-name-error' : undefined}
        />
        {#if nameError}<span id="pp-name-error" class="error-text">{nameError}</span>{/if}
      </div>

      <div class="field">
        <label for="pp-rate">Hourly rate ({currency})</label>
        <input
          id="pp-rate"
          class="input num rate"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          bind:value={rateText}
          placeholder={clientRate !== null ? decimalString(clientRate, digits) : 'None'}
          aria-invalid={rateError ? 'true' : undefined}
          aria-describedby="pp-rate-hint{rateError ? ' pp-rate-error' : ''}"
        />
        {#if rateError}<span id="pp-rate-error" class="error-text">{rateError}</span>{/if}
        <span id="pp-rate-hint" class="hint">
          Leave it empty to use {client?.name ?? 'the client'}’s rate{clientRate === null ? ' (none set yet)' : ''}. Changing a rate never changes time already tracked.
        </span>
      </div>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if base}
        {#if confirmDelete}
          <span class="muted confirm">Delete {base.name}?</span>
          <button type="button" class="btn danger" onclick={remove} disabled={saving}>Delete</button>
          <button type="button" class="btn quiet" onclick={() => (confirmDelete = false)}>Keep</button>
        {:else}
          <button type="button" class="btn quiet danger" onclick={() => (confirmDelete = true)}>Delete</button>
          <button type="button" class="btn quiet" onclick={() => setArchived(!base!.archived)} disabled={saving}>
            {#if base.archived}<Icon name="undo" size={16} />Restore{:else}<Icon name="archive" size={16} />Archive{/if}
          </button>
        {/if}
      {/if}
      <span class="spacer"></span>
      <button type="button" class="btn quiet" onclick={onclose}>Cancel</button>
      <button type="submit" class="btn primary" disabled={saving} aria-busy={saving}>{isNew ? 'Add project' : 'Save'}</button>
    </footer>
  </form>
</Dialog>

<style>
  .stack {
    align-content: start;
  }
  .title {
    display: grid;
    gap: 0.125rem;
    min-width: 0;
  }
  .for {
    display: flex;
    align-items: center;
    gap: var(--s2);
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .rate {
    max-width: 12rem;
  }
  .confirm {
    align-self: center;
  }
</style>
