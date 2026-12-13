<script lang="ts">
  /*
    Everything that is set once and then forgotten: what prints on invoices, how they are numbered,
    a few preferences, and the backup that keeps the data safe. Business and invoice details save with
    one button per section; preferences save as you change them.
  */
  import { untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import RestoreDialog from '../components/RestoreDialog.svelte';
  import { app, describe, refresh, repo, run } from '$lib/state/app.svelte';
  import { toast } from '$lib/ui/toasts.svelte';
  import { download } from '$lib/ui/download';
  import { backupFileName, backupToJson } from '$lib/db/backup';
  import { decimalString, isCurrencyCode, parseMoneyInput } from '$lib/domain/money';
  import { formatInvoiceNumber } from '$lib/domain/invoice';
  import { APP_VERSION } from '$lib/version';
  import type { BackupData, BackupPreview, BusinessParty, Ms, Paper, Settings, SettingsPatch, Tax, WeekStart } from '$lib/domain/types';

  const COMMON_CURRENCIES = [
    'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN',
    'CZK', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'ILS',
  ];

  const locale = $derived(app.settings?.locale);

  // ------------------------------------------------------------ your business

  type Biz = Pick<BusinessParty, 'name' | 'contactName' | 'email' | 'address' | 'taxId' | 'paymentInstructions'>;
  function bizFrom(s: Settings): Biz {
    const b = s.business;
    return { name: b.name, contactName: b.contactName, email: b.email, address: b.address, taxId: b.taxId, paymentInstructions: b.paymentInstructions };
  }
  const emptyBiz: Biz = { name: '', contactName: '', email: '', address: '', taxId: '', paymentInstructions: '' };
  let biz = $state<Biz>({ ...emptyBiz });
  let bizBase = $state<Biz>({ ...emptyBiz });
  let bizProblem = $state('');
  let bizSaving = $state(false);
  const bizDirty = $derived(JSON.stringify(biz) !== JSON.stringify(bizBase));

  async function saveBiz(): Promise<void> {
    if (bizSaving || !bizDirty) return;
    bizProblem = '';
    bizSaving = true;
    try {
      const res = await repo().saveSettings({ business: { ...biz } });
      if (!res.ok) {
        bizProblem = describe(res.error);
        return;
      }
      biz = bizFrom(res.value);
      bizBase = bizFrom(res.value);
      await refresh();
      toast('Business details saved.');
    } finally {
      bizSaving = false;
    }
  }

  // ------------------------------------------------------------ invoices

  interface Inv {
    currency: string;
    prefix: string;
    next: string;
    dueDays: string;
    taxOn: boolean;
    taxLabel: string;
    taxRate: string;
    notes: string;
    paper: Paper;
  }
  function percentText(bps: number): string {
    return decimalString(bps, 2).replace(/\.?0+$/, '');
  }
  function invFrom(s: Settings): Inv {
    return {
      currency: s.currency,
      prefix: s.invoicePrefix,
      next: String(s.nextSequence),
      dueDays: String(s.dueDays),
      taxOn: s.defaultTax !== null,
      taxLabel: s.defaultTax?.label ?? '',
      taxRate: s.defaultTax ? percentText(s.defaultTax.bps) : '',
      notes: s.defaultNotes,
      paper: s.paper,
    };
  }
  const emptyInv: Inv = { currency: 'USD', prefix: '', next: '1', dueDays: '14', taxOn: false, taxLabel: '', taxRate: '', notes: '', paper: 'A4' };
  let inv = $state<Inv>({ ...emptyInv });
  let invBase = $state<Inv>({ ...emptyInv });
  let invErrors = $state<Partial<Record<'next' | 'dueDays' | 'taxLabel' | 'taxRate', string>>>({});
  let invProblem = $state('');
  let invSaving = $state(false);
  let invoiceCount = $state<number | null>(null);
  const invDirty = $derived(JSON.stringify(inv) !== JSON.stringify(invBase));

  const currencies = $derived.by(() => {
    const codes = COMMON_CURRENCIES.includes(inv.currency) ? COMMON_CURRENCIES : [inv.currency, ...COMMON_CURRENCIES];
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames(locale ? [locale] : undefined, { type: 'currency' });
    } catch {
      names = null;
    }
    return codes.map((code) => ({ code, name: names?.of(code) ?? code }));
  });

  const numberPreview = $derived.by(() => {
    const n = Number(inv.next);
    if (!/^\d+$/.test(inv.next.trim()) || n < 1) return null;
    return formatInvoiceNumber(inv.prefix.trim(), n, app.settings?.invoicePadding ?? 4);
  });

  $effect(() => {
    void app.version;
    void repo()
      .listInvoices()
      .then((list) => (invoiceCount = list.length));
  });

  async function saveInv(): Promise<void> {
    if (invSaving || !invDirty || !app.settings) return;
    invProblem = '';
    const errors: typeof invErrors = {};
    const next = inv.next.trim();
    if (!/^\d+$/.test(next) || Number(next) < 1) errors.next = 'Enter a whole number, 1 or more.';
    const due = inv.dueDays.trim();
    if (!/^\d+$/.test(due) || Number(due) > 3650) errors.dueDays = 'Enter a number of days, from 0 to 3650.';
    let tax: Tax | null = null;
    if (inv.taxOn) {
      if (!inv.taxLabel.trim()) errors.taxLabel = 'Name the tax, for example VAT.';
      const bps = parseMoneyInput(inv.taxRate, 2);
      if (bps === null || bps > 10000) errors.taxRate = 'Enter a percentage from 0 to 100.';
      else tax = { label: inv.taxLabel.trim(), bps };
    }
    invErrors = errors;
    if (Object.keys(errors).length) return;

    invSaving = true;
    try {
      const s = app.settings;
      if (Number(next) !== s.nextSequence) {
        const res = await repo().setNextSequence(Number(next));
        if (!res.ok) {
          invErrors = { next: describe(res.error) };
          return;
        }
      }
      const patch: SettingsPatch = {
        invoicePrefix: inv.prefix.trim(),
        dueDays: Number(due),
        defaultTax: tax,
        defaultNotes: inv.notes,
        paper: inv.paper,
      };
      if (inv.currency !== s.currency && isCurrencyCode(inv.currency)) patch.currency = inv.currency;
      const res = await repo().saveSettings(patch);
      if (!res.ok) {
        invProblem = describe(res.error);
        await refresh();
        return;
      }
      inv = invFrom(res.value);
      invBase = invFrom(res.value);
      await refresh();
      toast('Invoice settings saved.');
    } finally {
      invSaving = false;
    }
  }

  function onTaxToggle(): void {
    if (inv.taxOn && !inv.taxLabel.trim()) inv.taxLabel = 'Tax';
  }

  // Fill both forms from the stored settings, and follow later changes unless you are mid-edit.
  $effect(() => {
    const s = app.settings;
    if (!s) return;
    untrack(() => {
      if (!bizDirty) {
        biz = bizFrom(s);
        bizBase = bizFrom(s);
      }
      if (!invDirty) {
        inv = invFrom(s);
        invBase = invFrom(s);
      }
    });
  });

  // ------------------------------------------------------------ preferences

  async function setPref(patch: SettingsPatch, what: string, el?: HTMLInputElement | HTMLSelectElement): Promise<void> {
    const done = await run(what, (r) => r.saveSettings(patch));
    if (!done && el && app.settings) {
      // The change did not save: put the control back to what is stored.
      if (el instanceof HTMLInputElement) el.checked = !el.checked;
      else el.value = String(app.settings.weekStart);
    }
  }

  // ------------------------------------------------------------ your data

  let backingUp = $state(false);
  let asking = $state(false);
  let restoreIssues = $state<string[]>([]);
  let restoreFileName = $state('');
  let reading = $state(false);
  let pending = $state<{ preview: BackupPreview; data: BackupData; exportedAt: Ms; fileName: string } | null>(null);

  function ago(ms: Ms): string {
    const minutes = Math.round((Date.now() - ms) / 60000);
    if (minutes < 1) return 'just now';
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (minutes < 60) return rtf.format(-minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (hours < 24) return rtf.format(-hours, 'hour');
    return rtf.format(-Math.round(hours / 24), 'day');
  }

  const backupLine = $derived.by(() => {
    const b = app.backup;
    if (!b || b.lastBackupAt === null) return 'No backup yet.';
    const n = b.changesSince;
    const since = n <= 0 ? 'nothing changed since' : `${n.toLocaleString(locale)} ${n === 1 ? 'change' : 'changes'} since`;
    return `Last backup: ${ago(b.lastBackupAt)}, ${since}.`;
  });

  const canAsk = typeof navigator !== 'undefined' && !!navigator.storage?.persist;

  async function askToKeep(): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      const granted = await navigator.storage.persist();
      await run('The storage answer', (r) => r.setPersisted(granted));
      if (!granted) toast('The browser did not agree this time. Keep downloading backups.');
    } catch {
      toast('The browser would not answer. Keep downloading backups.');
    } finally {
      asking = false;
    }
  }

  async function downloadBackup(): Promise<void> {
    if (backingUp) return;
    backingUp = true;
    try {
      const { file, changeCount, generation } = await repo().exportBackup();
      download(backupFileName(file.exportedAt), backupToJson(file), 'application/json');
      const marked = await run('Recording the backup', (r) => r.markBackedUp(changeCount, generation));
      if (marked) toast('Backup downloaded. Keep the file somewhere other than this device.');
    } catch {
      app.error = { text: 'The backup could not be made: the browser did not let Tocktivity read its data. Nothing was changed.' };
    } finally {
      backingUp = false;
    }
  }

  async function pickBackup(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    restoreIssues = [];
    restoreFileName = file.name;
    reading = true;
    try {
      let text: string;
      try {
        text = await file.text();
      } catch {
        restoreIssues = ['The file could not be read.'];
        return;
      }
      const res = await repo().previewRestore(text);
      if (!res.ok) {
        restoreIssues = res.issues.length ? res.issues : ['This is not a Tocktivity backup.'];
        return;
      }
      pending = { preview: res.preview, data: res.data, exportedAt: res.exportedAt, fileName: file.name };
    } finally {
      reading = false;
    }
  }
</script>

<div class="page">
  <div class="page-head">
    <h1>Settings</h1>
  </div>

  {#if app.settings}
    {@const s = app.settings}

    <section aria-labelledby="set-biz">
      <h2 id="set-biz">Your business</h2>
      <p class="lede">These print on every invoice. Invoices already issued keep the details they had.</p>
      <form
        class="form-grid"
        novalidate
        onsubmit={(e) => {
          e.preventDefault();
          void saveBiz();
        }}
      >
        <div class="form-row pair">
          <div class="field">
            <label for="b-name">Business name</label>
            <input id="b-name" class="input" type="text" maxlength="120" autocomplete="organization" bind:value={biz.name} />
          </div>
          <div class="field">
            <label for="b-contact">Line under your name</label>
            <input id="b-contact" class="input" type="text" maxlength="120" autocomplete="name" bind:value={biz.contactName} placeholder="e.g. your own name, or what you do" />
          </div>
        </div>
        <div class="form-row pair">
          <div class="field">
            <label for="b-email">Email</label>
            <input id="b-email" class="input" type="email" maxlength="200" autocomplete="email" bind:value={biz.email} />
          </div>
          <div class="field">
            <label for="b-tax">Tax ID</label>
            <input id="b-tax" class="input" type="text" maxlength="60" autocomplete="off" bind:value={biz.taxId} />
          </div>
        </div>
        <div class="form-row pair">
          <div class="field">
            <label for="b-address">Address</label>
            <textarea id="b-address" class="textarea" rows="4" autocomplete="street-address" bind:value={biz.address}></textarea>
          </div>
          <div class="field">
            <label for="b-pay">Payment instructions</label>
            <textarea id="b-pay" class="textarea" rows="4" bind:value={biz.paymentInstructions} aria-describedby="b-pay-hint"></textarea>
            <span id="b-pay-hint" class="hint">Bank details or how you like to be paid.</span>
          </div>
        </div>
        {#if bizProblem}<p class="error-text" role="alert">{bizProblem}</p>{/if}
        <div class="save">
          <button type="submit" class="btn primary" disabled={!bizDirty || bizSaving} aria-busy={bizSaving}>Save</button>
          {#if bizDirty}
            <button type="button" class="btn quiet" onclick={() => ((biz = { ...bizBase }), (bizProblem = ''))}>Discard changes</button>
          {/if}
        </div>
      </form>
    </section>

    <section aria-labelledby="set-inv">
      <h2 id="set-inv">Invoices</h2>
      <p class="lede">Defaults for new invoices. You can still change the terms, tax and notes on each one.</p>
      <form
        class="form-grid"
        novalidate
        onsubmit={(e) => {
          e.preventDefault();
          void saveInv();
        }}
      >
        <div class="form-row">
          <div class="field">
            {#if invoiceCount === 0 || inv.currency !== s.currency}
              <label for="i-currency">Currency</label>
              <select id="i-currency" class="select" bind:value={inv.currency} aria-describedby="i-currency-hint">
                {#each currencies as c (c.code)}<option value={c.code}>{c.code}{c.name !== c.code ? ` (${c.name})` : ''}</option>{/each}
              </select>
              <span id="i-currency-hint" class="hint">Rates keep their numbers; nothing is converted.</span>
            {:else if invoiceCount !== null}
              <span class="label">Currency</span>
              <p class="fixed"><span class="num">{s.currency}</span></p>
              <span class="hint">It can no longer change, because you have invoices in {s.currency}.</span>
            {/if}
          </div>
          <div class="field">
            <span class="label" id="i-paper-l">Paper size</span>
            <div class="seg" role="group" aria-labelledby="i-paper-l">
              {#each ['A4', 'Letter'] as const as size (size)}
                <button type="button" aria-pressed={inv.paper === size} onclick={() => (inv.paper = size)}>{size}</button>
              {/each}
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label for="i-prefix">Number prefix</label>
            <input id="i-prefix" class="input" type="text" maxlength="20" autocomplete="off" bind:value={inv.prefix} placeholder="None" />
          </div>
          <div class="field">
            <label for="i-next">Next number</label>
            <input
              id="i-next"
              class="input num"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              bind:value={inv.next}
              aria-invalid={invErrors.next ? 'true' : undefined}
              aria-describedby="i-next-msg"
            />
          </div>
          <div class="field">
            <label for="i-due">Payment due after (days)</label>
            <input
              id="i-due"
              class="input num"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              bind:value={inv.dueDays}
              aria-invalid={invErrors.dueDays ? 'true' : undefined}
              aria-describedby={invErrors.dueDays ? 'i-due-error' : undefined}
            />
            {#if invErrors.dueDays}<span id="i-due-error" class="error-text">{invErrors.dueDays}</span>{/if}
          </div>
        </div>
        <p id="i-next-msg" class:error-text={!!invErrors.next} class:hint={!invErrors.next} class="under">
          {#if invErrors.next}{invErrors.next}
          {:else if numberPreview}The next invoice you issue will be <span class="num">{numberPreview}</span>.
          {/if}
        </p>

        <fieldset class="tax">
          <legend class="vh">Default tax</legend>
          <label class="check"><input type="checkbox" bind:checked={inv.taxOn} onchange={onTaxToggle} />Add tax to new invoices</label>
          {#if inv.taxOn}
            <div class="form-row narrow">
              <div class="field">
                <label for="i-tax-label">Tax name</label>
                <input
                  id="i-tax-label"
                  class="input"
                  type="text"
                  maxlength="40"
                  autocomplete="off"
                  bind:value={inv.taxLabel}
                  placeholder="e.g. VAT"
                  aria-invalid={invErrors.taxLabel ? 'true' : undefined}
                  aria-describedby={invErrors.taxLabel ? 'i-tax-label-error' : undefined}
                />
                {#if invErrors.taxLabel}<span id="i-tax-label-error" class="error-text">{invErrors.taxLabel}</span>{/if}
              </div>
              <div class="field">
                <label for="i-tax-rate">Rate (%)</label>
                <input
                  id="i-tax-rate"
                  class="input num"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                  bind:value={inv.taxRate}
                  placeholder="e.g. 20"
                  aria-invalid={invErrors.taxRate ? 'true' : undefined}
                  aria-describedby={invErrors.taxRate ? 'i-tax-rate-error' : undefined}
                />
                {#if invErrors.taxRate}<span id="i-tax-rate-error" class="error-text">{invErrors.taxRate}</span>{/if}
              </div>
            </div>
          {:else}
            <p class="hint">No tax. You can still add it to a single invoice.</p>
          {/if}
        </fieldset>

        <div class="field">
          <label for="i-notes">Default notes</label>
          <textarea id="i-notes" class="textarea" rows="3" bind:value={inv.notes} placeholder="e.g. Thank you for your business." aria-describedby="i-notes-hint"></textarea>
          <span id="i-notes-hint" class="hint">Printed at the end of each new invoice.</span>
        </div>

        {#if invProblem}<p class="error-text" role="alert">{invProblem}</p>{/if}
        <div class="save">
          <button type="submit" class="btn primary" disabled={!invDirty || invSaving} aria-busy={invSaving}>Save</button>
          {#if invDirty}
            <button type="button" class="btn quiet" onclick={() => ((inv = { ...invBase }), (invErrors = {}), (invProblem = ''))}>Discard changes</button>
          {/if}
        </div>
      </form>
    </section>

    <section aria-labelledby="set-pref">
      <h2 id="set-pref">Preferences</h2>
      <p class="lede">These save as soon as you change them.</p>
      <div class="form-grid">
        <div class="field">
          <span class="label" id="p-theme-l">Theme</span>
          <div class="seg" role="group" aria-labelledby="p-theme-l">
            {#each [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const as [value, label] (value)}
              <button type="button" aria-pressed={s.theme === value} onclick={() => s.theme !== value && setPref({ theme: value }, 'The theme')}>{label}</button>
            {/each}
          </div>
        </div>
        <div class="checks">
          <label class="check">
            <input type="checkbox" checked={s.showSeconds} onchange={(e) => setPref({ showSeconds: e.currentTarget.checked }, 'Showing seconds', e.currentTarget)} />
            Show seconds on running timers
          </label>
          <label class="check">
            <input type="checkbox" checked={s.shortcuts} onchange={(e) => setPref({ shortcuts: e.currentTarget.checked }, 'The keyboard shortcut', e.currentTarget)} />
            Press N on the Timers screen to start a new timer
          </label>
        </div>
        <div class="field week">
          <label for="p-week">Weeks start on</label>
          <select
            id="p-week"
            class="select"
            onchange={(e) => setPref({ weekStart: Number(e.currentTarget.value) as WeekStart }, 'The first day of the week', e.currentTarget)}
          >
            <option value="1" selected={s.weekStart === 1}>Monday</option>
            <option value="0" selected={s.weekStart === 0}>Sunday</option>
            <option value="6" selected={s.weekStart === 6}>Saturday</option>
          </select>
        </div>
      </div>
    </section>

    <section aria-labelledby="set-data">
      <h2 id="set-data">Your data</h2>
      <div class="prose">
        <p>
          Everything you track lives in this browser on this device. Nothing is sent anywhere, so a backup file is the only copy that
          survives if this browser's data is cleared or the device is lost.
        </p>
        <p>
          {#if app.backup?.persisted === true}
            This browser has agreed to keep your data.
          {:else if app.backup?.persisted === false}
            This browser may clear data if the device runs low on space. Keep backups.
          {:else}
            This browser has not yet been asked to keep your data. Tocktivity asks the first time you start a timer.
          {/if}
          {#if app.backup?.persisted !== true && canAsk}
            <button type="button" class="link" onclick={askToKeep} disabled={asking}>Ask the browser now</button>
          {/if}
        </p>
        <p class="status-line">{backupLine}</p>
      </div>

      <div class="data-actions">
        <button type="button" class="btn primary" onclick={downloadBackup} disabled={backingUp} aria-busy={backingUp}>
          <Icon name="download" size={16} />Download backup
        </button>
        <label class="btn file" aria-disabled={app.mustReload || reading}>
          <Icon name="upload" size={16} />Restore from a backup…
          <input class="vh" type="file" accept=".json,application/json" onchange={pickBackup} disabled={app.mustReload || reading} />
        </label>
      </div>

      {#if restoreIssues.length}
        <div class="banner issues" data-tone="alarm" role="alert">
          <div>
            <p><strong>{restoreFileName || 'This file'} cannot be restored.</strong> Nothing was changed.</p>
            <ul>
              {#each restoreIssues.slice(0, 8) as issue, i (i)}<li>{issue}</li>{/each}
              {#if restoreIssues.length > 8}<li>and {restoreIssues.length - 8} more</li>{/if}
            </ul>
          </div>
          <button type="button" class="btn quiet" onclick={() => (restoreIssues = [])}>Dismiss</button>
        </div>
      {/if}
    </section>

    <section aria-labelledby="set-about">
      <h2 id="set-about">About</h2>
      <p class="muted">Tocktivity version <span class="num">{APP_VERSION}</span></p>
    </section>
  {/if}
</div>

<RestoreDialog {pending} onclose={() => (pending = null)} />

<style>
  section {
    display: grid;
    gap: var(--s4);
    align-content: start;
  }
  section + section {
    margin-top: var(--s7);
    padding-top: var(--s6);
    border-top: 1px solid var(--rule);
  }
  .lede,
  .prose {
    max-width: 38rem;
    margin-top: calc(-1 * var(--s2));
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .prose {
    display: grid;
    gap: var(--s2);
  }
  .prose .link {
    margin-left: 0.25em;
  }
  .status-line {
    color: var(--ink);
  }
  .form-row > .field {
    align-content: start;
  }
  @media (max-width: 39.99rem) {
    .pair {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .field > .seg {
    justify-self: start;
  }
  .save {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .fixed {
    display: flex;
    align-items: center;
    min-height: var(--hit);
  }
  .under {
    margin-top: calc(-1 * var(--s3));
  }
  .under:empty {
    display: none;
  }
  .tax {
    display: grid;
    gap: var(--s2);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .tax .check {
    justify-self: start;
  }
  .narrow {
    max-width: 24rem;
  }
  .checks {
    display: grid;
    justify-items: start;
  }
  .week {
    max-width: 14rem;
  }
  .data-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .file {
    position: relative;
  }
  .file:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .issues ul {
    margin: var(--s2) 0 0;
    padding-left: 1.125rem;
  }
  .issues {
    align-items: flex-start;
  }
</style>
