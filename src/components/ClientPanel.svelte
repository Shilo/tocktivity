<script lang="ts">
  /*
    Add or edit a client: who they are, where invoices go, and the rate their time is billed at.
    Archive hides a client from the start field; delete is refused by the repository while anything refers to it.
  */
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import { app, describe, newId, nextColor, PALETTE_SIZE, refresh, repo } from '$lib/state/app.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { currencyDigits, decimalString, parseMoneyInput } from '$lib/domain/money';
  import type { Client, Err, Id } from '$lib/domain/types';

  interface Props {
    /** A client id to edit, 'new' to add one, or null when closed. */
    target: Id | 'new' | null;
    onclose: () => void;
  }
  let { target, onclose }: Props = $props();

  /** Names for the floats, so a screen reader can tell the swatches apart. */
  const COLOR_NAMES = ['Blue', 'Teal', 'Green', 'Olive', 'Amber', 'Pink', 'Violet', 'Slate'];

  let base = $state<Client | null>(null);
  let loadedFor = $state<string | null>(null);
  let name = $state('');
  let color = $state(0);
  let contactName = $state('');
  let email = $state('');
  let address = $state('');
  let notes = $state('');
  let rateText = $state('');
  let nameError = $state('');
  let rateError = $state('');
  let problem = $state('');
  let saving = $state(false);
  let confirmDelete = $state(false);

  const currency = $derived(app.settings?.currency ?? 'USD');
  const digits = $derived(currencyDigits(currency));
  const isNew = $derived(target === 'new');
  const projectCount = $derived(base ? app.projects.filter((p) => p.clientId === base!.id).length : 0);


  $effect(() => {
    // Fill the form each time the panel opens, from the record as it is now.
    const t = target;
    if (t === null) {
      loadedFor = null;
      return;
    }
    if (loadedFor === t) return;
    loadedFor = t;
    problem = nameError = rateError = '';
    confirmDelete = false;
    if (t === 'new') {
      base = null;
      name = contactName = email = address = notes = rateText = '';
      color = nextColor();
      return;
    }
    const c = app.clients.find((x) => x.id === t);
    if (!c) {
      onclose();
      return;
    }
    base = c;
    name = c.name;
    color = c.color;
    contactName = c.contactName;
    email = c.email;
    address = c.address;
    notes = c.notes;
    rateText = c.rate === null ? '' : decimalString(c.rate, digits);
  });

  /** Shows a write's failure in the panel; on a stale write the next save uses the newer revision. */
  function report(error: Err): void {
    if (error.code === 'stale' && error.current) base = error.current as Client;
    problem = describe(error);
  }

  async function save(): Promise<void> {
    if (saving) return;
    problem = nameError = rateError = '';
    if (!name.trim()) nameError = 'Give the client a name.';
    let rate: number | null = null;
    if (rateText.trim()) {
      rate = parseMoneyInput(rateText, digits);
      if (rate === null) rateError = `Enter an amount, for example ${digits ? '95.50' : '9500'}.`;
    }
    if (nameError || rateError) return;
    saving = true;
    try {
      const input = {
        id: base?.id ?? newId(),
        name: name.trim(),
        color,
        contactName,
        email,
        address,
        notes,
        rate,
      };
      const res = await repo().saveClient(input, base?.rev ?? null);
      if (!res.ok) {
        report(res.error);
        return;
      }
      await refresh();
      if (!base) toast(`Added ${res.value.name}.`);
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
      const res = await repo().setArchived('client', base.id, base.rev, archived);
      if (!res.ok) {
        report(res.error);
        return;
      }
      await refresh();
      const done = res.value;
      onclose();
      if (archived)
        toast(`Archived ${done.name}. It no longer appears when you start a timer.`, {
          actionLabel: 'Undo',
          action: () => {
            void (async () => {
              const back = await repo().setArchived('client', done.id, done.rev, false);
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
      const res = await repo().deleteClient(base.id, base.rev);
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

<Dialog open={target !== null} kind="panel" label={isNew ? 'New client' : 'Edit client'} {onclose}>
  <form
    class="panel-body"
    novalidate
    onsubmit={(e) => {
      e.preventDefault();
      void save();
    }}
  >
    <header class="panel-head">
      <h2>{isNew ? 'New client' : base?.archived ? 'Archived client' : 'Edit client'}</h2>
      <button type="button" class="btn quiet icon" onclick={onclose} aria-label="Close"><Icon name="x" /></button>
    </header>

    <div class="panel-main form-grid stack">
      {#if base?.archived}
        <p class="banner"><span>This client is archived, so it does not appear when you start a timer. Its time and invoices are unchanged.</span></p>
      {/if}

      <div class="field">
        <label for="cp-name">Name</label>
        <input
          id="cp-name"
          class="input"
          type="text"
          maxlength="120"
          autocomplete="off"
          bind:value={name}
          aria-invalid={nameError ? 'true' : undefined}
          aria-describedby={nameError ? 'cp-name-error' : undefined}
        />
        {#if nameError}<span id="cp-name-error" class="error-text">{nameError}</span>{/if}
      </div>

      <fieldset class="colors">
        <legend class="label">Colour</legend>
        <div class="swatches">
          {#each { length: PALETTE_SIZE } as _, i (i)}
            <label class="swatch" title={COLOR_NAMES[i]}>
              <input class="vh" type="radio" name="cp-color" value={i} bind:group={color} />
              <span class="float" data-c={i}></span>
              <span class="vh">{COLOR_NAMES[i]}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <div class="field">
        <label for="cp-contact">Contact name</label>
        <input id="cp-contact" class="input" type="text" maxlength="120" autocomplete="off" bind:value={contactName} />
      </div>

      <div class="field">
        <label for="cp-email">Email</label>
        <input id="cp-email" class="input" type="email" maxlength="200" autocomplete="off" bind:value={email} />
      </div>

      <div class="field">
        <label for="cp-address">Billing address</label>
        <textarea id="cp-address" class="textarea" rows="3" bind:value={address}></textarea>
        <span class="hint">Printed under “Bill to” on invoices.</span>
      </div>

      <div class="field">
        <label for="cp-rate">Default hourly rate ({currency})</label>
        <input
          id="cp-rate"
          class="input num rate"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          bind:value={rateText}
          placeholder="None"
          aria-invalid={rateError ? 'true' : undefined}
          aria-describedby="cp-rate-hint{rateError ? ' cp-rate-error' : ''}"
        />
        {#if rateError}<span id="cp-rate-error" class="error-text">{rateError}</span>{/if}
        <span id="cp-rate-hint" class="hint">Projects without their own rate use this one. Changing a rate never changes time already tracked.</span>
      </div>

      <div class="field">
        <label for="cp-notes">Notes</label>
        <textarea id="cp-notes" class="textarea" rows="3" bind:value={notes}></textarea>
        <span class="hint">Only for you. Notes never print.</span>
      </div>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if base}
        {#if confirmDelete}
          <span class="muted confirm">Delete {base.name}{projectCount ? ` and its ${projectCount === 1 ? 'project' : `${projectCount} projects`}` : ''}?</span>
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
      <button type="submit" class="btn primary" disabled={saving} aria-busy={saving}>{isNew ? 'Add client' : 'Save'}</button>
    </footer>
  </form>
</Dialog>

<style>
  .stack {
    align-content: start;
  }
  .colors {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .colors legend {
    padding: 0;
    margin-bottom: var(--s1);
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, var(--hit)));
    gap: var(--s1);
    margin-left: calc(-1 * var(--s1));
  }
  .swatch {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    border: 2px solid transparent;
    border-radius: var(--r-full);
    cursor: pointer;
    transition: border-color var(--dur) var(--ease);
  }
  .swatch:hover {
    border-color: var(--rule);
  }
  .swatch:has(input:checked) {
    border-color: var(--ink);
  }
  .swatch:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .swatch .float {
    width: 1.125rem;
    height: 1.125rem;
  }
  .rate {
    max-width: 12rem;
  }
  .confirm {
    align-self: center;
  }
</style>
