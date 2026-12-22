<script lang="ts" module>
  import { t } from 'whisper-i18n/svelte';
  import type { WhisperKey } from 'whisper-i18n';
  import { app, describe, formatLocale, refresh, repo } from '$lib/state/app.svelte';
  import { sentences } from '$lib/i18n';
  import { announce, toast } from '$lib/ui/toasts.svelte';
  import { currencyDigits } from '$lib/domain/money';
  import { amountText, formatMoney, parseMoneyInput } from '$lib/domain/money-text';
  import type { Client, Id, Minor, Result } from '$lib/domain/types';

  export type ClientPatch = Partial<Pick<Client, 'name' | 'color' | 'contactName' | 'email' | 'address' | 'notes' | 'rate'>>;

  /** "$85.00/h" in the app's currency. */
  export function perHour(minor: Minor): string {
    const currency = app.settings?.currency ?? 'USD';
    return t('common.perHour', { amount: formatMoney(minor, currency, currencyDigits(currency), formatLocale()) });
  }

  /** The message for a rate that does not parse, with an example in the currency's own precision. */
  export function rateHint(digits: number): string {
    return t('client.rateHint', { example: amountText(9550, digits, formatLocale()) });
  }

  /**
   * Writes only the given fields. A stale revision is retried once on the newer record: that is safe because
   * nothing but these fields is written, so a change made elsewhere to another field survives.
   */
  export async function patchClient(c: Client, patch: ClientPatch): Promise<Result<Client>> {
    let res = await repo().saveClient({ id: c.id, name: c.name, ...patch }, c.rev);
    if (!res.ok && res.error.code === 'stale' && res.error.current) {
      const now = res.error.current as Client;
      res = await repo().saveClient({ id: now.id, name: now.name, ...patch }, now.rev);
    }
    if (res.ok) await refresh();
    return res;
  }

  /** Said once, when it is true: a new rate applies to time from now on. Undo puts the old one back. */
  export function rateChanged(after: Client, before: Minor | null): void {
    const text = after.rate === null ? t('client.rateNoneNewTime', { name: after.name }) : t('client.rateNewTime', { name: after.name, rate: perHour(after.rate) });
    toast(text, {
      actionLabel: t('app.undo'),
      action: () => {
        void (async () => {
          const now = app.clients.find((x) => x.id === after.id);
          // Undo takes back this change only: if the rate has been changed again since, it is left alone.
          if (!now || now.rate !== after.rate) return;
          const back = await patchClient(now, { rate: before });
          if (!back.ok) toast(describe(back.error));
        })();
      },
    });
  }
</script>

<script lang="ts">
  /*
    A client, opened from its row. Name, colour and rate are in view; the billing block and the private note fold
    away and show their first line while closed. Each field is kept as soon as you leave it.
    Archive hides a client from the start field; delete is refused by the repository while anything refers to it.
  */
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import { onDestroy } from 'svelte';
  import { PALETTE_SIZE } from '$lib/state/app.svelte';

  interface Props {
    /** The client to show, or null when closed. */
    target: Id | null;
    onclose: () => void;
  }
  let { target, onclose }: Props = $props();

  /** Names for the floats, so a screen reader can tell the swatches apart. */
  const COLOR_NAMES: WhisperKey[] = [
    'client.blue',
    'client.teal',
    'client.green',
    'client.olive',
    'client.amber',
    'client.pink',
    'client.violet',
    'client.slate',
  ];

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
  let busy = $state(false);
  let confirmDelete = $state(false);

  const currency = $derived(app.settings?.currency ?? 'USD');
  const digits = $derived(currencyDigits(currency));
  const locale = $derived(formatLocale());
  const projectCount = $derived(base ? app.projects.filter((p) => p.clientId === base!.id).length : 0);

  function firstLine(text: string): string {
    return text.split('\n').find((l) => l.trim())?.trim() ?? '';
  }
  /** What a closed "Bill to" shows: the first thing that would print. */
  const billTo = $derived(firstLine(contactName) || firstLine(address) || email.trim());

  $effect(() => {
    // Fill the fields each time the panel opens, from the record as it is now.
    const opened = target;
    if (opened === null) {
      loadedFor = null;
      return;
    }
    if (loadedFor === opened) return;
    loadedFor = opened;
    problem = nameError = rateError = '';
    confirmDelete = false;
    const c = app.clients.find((x) => x.id === opened);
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
    rateText = c.rate === null ? '' : amountText(c.rate, digits, locale);
  });

  // Writes run one after another, so leaving a field and closing the panel never race.
  let chain: Promise<boolean> = Promise.resolve(true);
  function commit(): Promise<boolean> {
    chain = chain.then(write, write);
    return chain;
  }

  /** Saves every field that differs from the record. An invalid field is left out and says why. */
  async function write(): Promise<boolean> {
    const c = base;
    if (!c) return true;
    problem = nameError = rateError = '';
    const patch: ClientPatch = {};
    const n = name.trim();
    if (!n) nameError = t('issue.clientName');
    else if (n !== c.name) patch.name = n;
    if (color !== c.color) patch.color = color;
    if (contactName.trim() !== c.contactName) patch.contactName = contactName;
    if (email.trim() !== c.email) patch.email = email;
    if (address.trim() !== c.address) patch.address = address;
    if (notes.trim() !== c.notes) patch.notes = notes;
    let rate: Minor | null = null;
    if (rateText.trim()) {
      rate = parseMoneyInput(rateText, digits);
      if (rate === null) rateError = rateHint(digits);
    }
    if (!rateError && rate !== c.rate) patch.rate = rate;
    if (!Object.keys(patch).length) return !nameError && !rateError;
    const res = await patchClient(c, patch);
    if (!res.ok) {
      problem = describe(res.error);
      return false;
    }
    adopt(res.value, c);
    if ('rate' in patch) rateChanged(res.value, c.rate);
    return !nameError && !rateError;
  }

  /**
   * Takes the stored record as the new starting point. A field nobody typed in follows it, so a change made in
   * another tab is shown here and is never written back over by this panel's older text.
   */
  function adopt(v: Client, old: Client): void {
    base = v;
    if (name.trim() === old.name) name = v.name;
    if (color === old.color) color = v.color;
    if (contactName.trim() === old.contactName) contactName = v.contactName;
    if (email.trim() === old.email) email = v.email;
    if (address.trim() === old.address) address = v.address;
    if (notes.trim() === old.notes) notes = v.notes;
    const typed = rateText.trim() ? parseMoneyInput(rateText, digits) : null;
    if (!rateError && typed === old.rate) rateText = v.rate === null ? '' : amountText(v.rate, digits, locale);
  }

  /** Keeps what is valid and closes. A write the browser refused is said in a toast, since the panel is going. */
  async function close(): Promise<void> {
    const ok = await commit();
    if (base) {
      // Nothing typed is dropped without a word: say what could not be kept, since the panel is going.
      if (!ok && problem) toast(sentences(t('common.unsaved', { name: base.name }), problem));
      else if (nameError) toast(t('client.nameKept', { name: base.name }));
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
    const c = base;
    problem = '';
    busy = true;
    try {
      const res = await repo().setArchived('client', c.id, c.rev, archived);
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
      toast(t('client.archived', { name: done.name }), {
        actionLabel: t('app.undo'),
        action: () => {
          void (async () => {
            const back = await repo().setArchived('client', done.id, done.rev, false);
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
    const c = base;
    problem = '';
    busy = true;
    try {
      const res = await repo().deleteClient(c.id, c.rev);
      if (!res.ok) {
        confirmDelete = false;
        if (res.error.code === 'stale' && res.error.current) base = res.error.current as Client;
        problem = describe(res.error);
        return;
      }
      await refresh();
      toast(t('common.deleted', { name: c.name }));
      onclose();
    } finally {
      busy = false;
    }
  }
</script>

<Dialog open={target !== null} kind="panel" label={base?.name || t('common.client')} onclose={() => void close()}>
  <form
    class="panel-body"
    novalidate
    onsubmit={(e) => {
      e.preventDefault();
      void commit();
    }}
  >
    <header class="panel-head head">
      <span class="float" data-c={color}></span>
      <input
        class="title"
        type="text"
        maxlength="120"
        autocomplete="off"
        aria-label={t('common.name')}
        bind:value={name}
        onblur={() => void commit()}
        aria-invalid={nameError ? 'true' : undefined}
        aria-describedby={nameError ? 'cp-name-error' : undefined}
      />
      {#if base?.archived}<span class="tag">{t('common.archived')}</span>{/if}
      <button type="button" class="btn quiet icon" onclick={() => void close()} aria-label={t('common.close')}><Icon name="x" /></button>
    </header>

    <div class="panel-main stack">
      {#if nameError}<p id="cp-name-error" class="error-text">{nameError}</p>{/if}

      <fieldset class="colors">
        <legend class="vh">{t('client.color')}</legend>
        <div class="swatches">
          {#each { length: PALETTE_SIZE } as _, i (i)}
            <label class="swatch" title={t(COLOR_NAMES[i]!)}>
              <input class="vh" type="radio" name="cp-color" value={i} bind:group={color} onchange={() => void commit()} />
              <span class="float" data-c={i}></span>
              <span class="vh">{t(COLOR_NAMES[i]!)}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <div class="srow">
        <label class="srow-label" for="cp-rate">{t('common.rate')}</label>
        <div class="srow-ctl">
          <input
            id="cp-rate"
            class="input num rate"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder={t('client.noOwnRate')}
            bind:value={rateText}
            onblur={() => void commit()}
            aria-invalid={rateError ? 'true' : undefined}
            aria-describedby={rateError ? 'cp-rate-error' : undefined}
          />
          <span class="unit">{currency}</span>
        </div>
        {#if rateError}<p id="cp-rate-error" class="srow-note error-text">{rateError}</p>{/if}
      </div>

      <div class="discs">
        <details class="disc">
          <summary>
            <span class="disc-name">{t('client.billTo')}</span>
            <span class="disc-value">{billTo}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body">
            <!-- Shaped like the block that prints under "Bill to"; the email stays a field of its own. -->
            <div class="bill">
              <input class="bill-name" type="text" maxlength="120" autocomplete="off" aria-label={t('client.contact')} placeholder={t('client.contact')} bind:value={contactName} onblur={() => void commit()} />
              <textarea class="bill-address" rows="3" aria-label={t('client.address')} placeholder={t('client.address')} bind:value={address} onblur={() => void commit()}></textarea>
            </div>
            <input class="input" type="email" maxlength="200" autocomplete="off" aria-label={t('client.email')} placeholder={t('client.email')} bind:value={email} onblur={() => void commit()} />
          </div>
        </details>

        <details class="disc">
          <summary>
            <span class="disc-name">{t('client.note')}</span>
            <span class="disc-value">{firstLine(notes)}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body">
            <textarea class="textarea" rows="3" aria-label={t('client.note')} bind:value={notes} onblur={() => void commit()}></textarea>
          </div>
        </details>
      </div>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
    </div>

    <footer class="panel-foot">
      {#if base}
        {#if confirmDelete}
          <span class="muted confirm">{projectCount ? t('client.deleteWithProjects', { name: base.name, count: projectCount }) : t('client.deleteAsk', { name: base.name })}</span>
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
    justify-content: flex-start;
    gap: var(--s2);
  }
  .head .float {
    flex: none;
  }
  /* The name is the panel's title, and also its field. */
  .title {
    flex: 1;
    min-width: 0;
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
  .tag {
    flex: none;
    color: var(--ink-3);
    font-size: var(--t-xs);
  }
  .colors {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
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

  /* ---------- Bill to: one block, shaped like the printed one ---------- */
  .bill {
    display: grid;
    border: 1px solid var(--edge);
    border-radius: var(--r-sm);
    background: var(--surface);
    transition: border-color var(--dur) var(--ease);
  }
  .bill:hover {
    border-color: var(--ink-2);
  }
  .bill:focus-within {
    border-color: var(--accent);
    outline: 2px solid var(--accent);
    outline-offset: 0;
  }
  .bill-name,
  .bill-address {
    width: 100%;
    border: 0;
    background: none;
    padding-inline: 0.625rem;
    outline: none;
  }
  .bill-name {
    min-height: var(--hit);
    padding-top: 0.25rem;
    font-weight: 600;
  }
  .bill-address {
    padding-block: 0 0.5rem;
    color: var(--ink-2);
    line-height: 1.45;
    resize: none;
    field-sizing: content;
    min-height: 4.5rem;
  }
  .bill-name::placeholder,
  .bill-address::placeholder {
    color: var(--ink-3);
    opacity: 1;
    font-weight: 400;
  }
  .confirm {
    align-self: center;
  }
  @media (pointer: coarse) {
    .title,
    .bill-name,
    .bill-address {
      font-size: 1rem;
    }
    .title {
      font-size: 1.0625rem;
    }
  }
</style>
