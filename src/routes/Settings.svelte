<script lang="ts">
  /*
    Settings is short on purpose. On arrival: the backup, the name and lines that print on invoices, and
    the theme. Everything else sits behind a disclosure that shows its current value while closed.
    Every control saves as you go, so the page can be left at any moment without losing anything.
  */
  import { onDestroy, untrack } from 'svelte';
  import { detectLocale, formatNumber, getChoice, getLocales, localeName, t } from 'whisper-i18n/svelte';
  import type { WhisperKey } from 'whisper-i18n';
  import Icon from '../components/Icon.svelte';
  import Dialog from '../components/Dialog.svelte';
  import RestoreDialog from '../components/RestoreDialog.svelte';
  import { chooseLanguage } from '$lib/area-words';
  import { SOURCE_LANGUAGE } from '$lib/i18n';
  import { app, describe, formatLocale, refresh, repo, run } from '$lib/state/app.svelte';
  import { issueText } from '$lib/ui/issues';
  import { toast } from '$lib/ui/toasts.svelte';
  import { backupSaving, downloadBackup } from '$lib/state/backup.svelte';
  import { currencyDigits, isCurrencyCode } from '$lib/domain/money';
  import { parseMoneyInput, percentText } from '$lib/domain/money-text';
  import { formatInvoiceNumber } from '$lib/domain/invoice';
  import { linesUnderName } from '$lib/ui/sender';
  import { APP_VERSION } from '$lib/version';
  import type { BackupData, BackupPreview, Ms, Settings, SettingsPatch, Tax, WeekStart } from '$lib/domain/types';

  const COMMON_CURRENCIES = [
    'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN',
    'CZK', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'ILS',
  ];

  const locale = $derived(formatLocale());

  // ------------------------------------------------------------ fields that save as you go

  type Key = 'name' | 'under' | 'pay' | 'taxId' | 'notes' | 'prefix' | 'next' | 'due' | 'tax';
  const TEXT_KEYS: Key[] = ['name', 'under', 'pay', 'taxId', 'notes', 'prefix', 'next', 'due'];

  let d = $state({ name: '', under: '', pay: '', taxId: '', notes: '', prefix: '', next: '', due: '', taxOn: false, taxLabel: '', taxRate: '' });
  let errors = $state<Partial<Record<Key, string>>>({});
  let savedKey = $state<Key | null>(null);
  let announce = $state('');
  /** Fields typed in but not yet saved. */
  const dirty = new Set<Key>();
  let savedTimer: ReturnType<typeof setTimeout> | undefined;

  function stored(s: Settings, key: Key): string {
    const b = s.business;
    switch (key) {
      case 'name':
        return b.name;
      case 'under':
        return linesUnderName(b);
      case 'pay':
        return b.paymentInstructions;
      case 'taxId':
        return b.taxId;
      case 'notes':
        return s.defaultNotes;
      case 'prefix':
        return s.invoicePrefix;
      case 'next':
        return String(s.nextSequence);
      case 'due':
        return String(s.dueDays);
      case 'tax':
        return '';
    }
  }

  // Follow the stored settings (another tab may change them), but never overwrite a field that has been typed in.
  $effect(() => {
    const s = app.settings;
    const shownIn = locale;
    if (!s) return;
    untrack(() => {
      for (const key of TEXT_KEYS) {
        if (dirty.has(key)) continue;
        d[key as Exclude<Key, 'tax'>] = stored(s, key);
        delete errors[key];
      }
      if (!dirty.has('tax')) {
        d.taxOn = s.defaultTax !== null;
        d.taxLabel = s.defaultTax?.label ?? '';
        d.taxRate = s.defaultTax ? percentText(s.defaultTax.bps, shownIn) : '';
      }
    });
  });

  /** The change a field wants to store, a message when it cannot be stored, or null when nothing changed. */
  function patchFor(key: Key, s: Settings): SettingsPatch | { problem: string } | 'sequence' | null {
    switch (key) {
      case 'name': {
        const name = d.name.trim();
        return name === s.business.name ? null : { business: { name } };
      }
      case 'under': {
        const under = d.under.replace(/\s+$/, '');
        // The lines once lived in three fields. The first edit gathers them into one, in a single write.
        return under === linesUnderName(s.business) ? null : { business: { address: under, contactName: '', email: '' } };
      }
      case 'pay': {
        const pay = d.pay.replace(/\s+$/, '');
        return pay === s.business.paymentInstructions ? null : { business: { paymentInstructions: pay } };
      }
      case 'taxId': {
        const taxId = d.taxId.trim();
        return taxId === s.business.taxId ? null : { business: { taxId } };
      }
      case 'notes': {
        const notes = d.notes.replace(/\s+$/, '');
        return notes === s.defaultNotes ? null : { defaultNotes: notes };
      }
      case 'prefix': {
        const prefix = d.prefix.trim();
        return prefix === s.invoicePrefix ? null : { invoicePrefix: prefix };
      }
      case 'next': {
        const next = d.next.trim();
        if (!/^\d+$/.test(next) || Number(next) < 1) return { problem: t('settings.badNext') };
        return Number(next) === s.nextSequence ? null : 'sequence';
      }
      case 'due': {
        const due = d.due.trim();
        if (!/^\d+$/.test(due) || Number(due) > 3650) return { problem: t('settings.badDue') };
        return Number(due) === s.dueDays ? null : { dueDays: Number(due) };
      }
      case 'tax': {
        let tax: Tax | null = null;
        if (d.taxOn) {
          const label = d.taxLabel.trim();
          const bps = parseMoneyInput(d.taxRate, 2);
          if (!label) return { problem: t('settings.taxNameMissing') };
          if (bps === null || bps > 10000) return { problem: t('settings.badTaxRate') };
          tax = { label, bps };
        }
        const same = tax === null ? s.defaultTax === null : s.defaultTax?.label === tax.label && s.defaultTax.bps === tax.bps;
        return same ? null : { defaultTax: tax };
      }
    }
  }

  /** Stores a field that was typed in. A field nobody touched is never written back. */
  async function commit(key: Key): Promise<void> {
    if (!dirty.has(key)) return;
    const s = app.settings;
    if (!s) return;
    if (app.mustReload) {
      errors[key] = t('settings.outOfDate');
      return;
    }
    const patch = patchFor(key, s);
    if (patch === null) {
      dirty.delete(key);
      delete errors[key];
      return;
    }
    // A value that cannot be stored stays as typed, with its message, until it is corrected.
    if (typeof patch === 'object' && 'problem' in patch) {
      errors[key] = patch.problem;
      return;
    }
    dirty.delete(key);
    const res = patch === 'sequence' ? await repo().setNextSequence(Number(d.next.trim())) : await repo().saveSettings(patch);
    if (!res.ok) {
      dirty.add(key);
      errors[key] = describe(res.error);
      return;
    }
    delete errors[key];
    await refresh();
    savedKey = key;
    announce = t('settings.saved');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => {
      savedKey = null;
      announce = '';
    }, 1800);
  }

  /*
    A field saves when you leave it, not while you type: every save counts as a change for the backup
    reminder, and a keystroke timer would count one edit several times.
  */
  function soon(key: Key): void {
    dirty.add(key);
  }
  function leave(key: Key): void {
    void commit(key);
  }
  function flush(): void {
    for (const key of [...dirty]) void commit(key);
  }
  // Leaving the page, switching away or closing the tab with the cursor still in a field saves what was typed.
  function onhide(): void {
    if (document.visibilityState === 'hidden') flush();
  }
  document.addEventListener('visibilitychange', onhide);
  window.addEventListener('pagehide', flush);
  onDestroy(() => {
    document.removeEventListener('visibilitychange', onhide);
    window.removeEventListener('pagehide', flush);
    flush();
    clearTimeout(savedTimer);
  });

  function setTax(on: boolean): void {
    d.taxOn = on;
    dirty.add('tax');
    if (on && !d.taxLabel.trim()) d.taxLabel = t('paper.tax');
    // Turning tax on waits for a rate; it is stored when the rate field is left.
    if (!on || parseMoneyInput(d.taxRate, 2) !== null) void commit('tax');
  }

  // ------------------------------------------------------------ choices that save at once

  async function setPref(patch: SettingsPatch, what: string, el?: HTMLInputElement | HTMLSelectElement): Promise<void> {
    const done = await run(what, (r) => r.saveSettings(patch));
    if (!done && el && app.settings) {
      // The change did not save: put the control back to what is stored.
      if (el instanceof HTMLInputElement) el.checked = !el.checked;
      else el.value = el.id === 'i-currency' ? app.settings.currency : String(app.settings.weekStart);
    }
  }

  let invoiceCount = $state<number | null>(null);
  $effect(() => {
    void app.version;
    void repo()
      .listInvoices()
      .then((list) => (invoiceCount = list.length));
  });

  const currencies = $derived.by(() => {
    const current = app.settings?.currency ?? 'USD';
    const codes = COMMON_CURRENCIES.includes(current) ? COMMON_CURRENCIES : [current, ...COMMON_CURRENCIES];
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([locale], { type: 'currency' });
    } catch {
      names = null;
    }
    return codes.map((code) => ({ code, name: names?.of(code) ?? code }));
  });

  // A currency with a different number of decimals rounds every stored rate, and switching back does not undo that.
  let currencyAsk = $state<{ code: string; el: HTMLSelectElement } | null>(null);
  function pickCurrency(el: HTMLSelectElement): void {
    const s = app.settings;
    const code = el.value;
    if (!s || code === s.currency || !isCurrencyCode(code)) return;
    if (currencyDigits(code) !== currencyDigits(s.currency)) currencyAsk = { code, el };
    else void setPref({ currency: code }, t('settings.currencyUnsaved'), el);
  }
  function answerCurrency(change: boolean): void {
    const ask = currencyAsk;
    currencyAsk = null;
    if (!ask || !app.settings) return;
    if (change) void setPref({ currency: ask.code }, t('settings.currencyUnsaved'), ask.el);
    else ask.el.value = app.settings.currency;
  }

  const numberPreview = $derived.by(() => {
    const n = Number(d.next);
    if (!/^\d+$/.test(d.next.trim()) || n < 1) return null;
    return formatInvoiceNumber(d.prefix.trim(), n, app.settings?.invoicePadding ?? 4);
  });

  // ------------------------------------------------------------ language

  /** The app's language is this browser's, like its cached words: it is not in the settings a backup carries. */
  async function pickLanguage(el: HTMLSelectElement): Promise<void> {
    if (await chooseLanguage(el.value || null)) return;
    el.value = getChoice() ?? '';
    toast(t('settings.languageFailed'));
  }

  const THEMES: [Settings['theme'], WhisperKey][] = [
    ['system', 'settings.themeSystem'],
    ['light', 'settings.themeLight'],
    ['dark', 'settings.themeDark'],
  ];
  const WEEK_STARTS: WeekStart[] = [1, 0, 6];
  /** The name of a day of the week, 0 for Sunday. 7 January 2024 was one. */
  const dayName = (day: number): string => new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2024, 0, 7 + day, 12));

  // ------------------------------------------------------------ what a closed disclosure shows

  function firstLine(text: string): string {
    return text.split('\n').find((l) => l.trim())?.trim() ?? '';
  }
  const defaultsSummary = $derived.by(() => {
    const s = app.settings;
    if (!s) return '';
    const due = s.dueDays === 0 ? t('settings.dueOnReceipt') : t('common.days', { count: s.dueDays });
    return [formatInvoiceNumber(s.invoicePrefix, s.nextSequence, s.invoicePadding), s.currency, s.paper, due, s.defaultTax?.label].filter(Boolean).join(' · ');
  });

  // ------------------------------------------------------------ your data

  let asking = $state(false);
  let restoreIssues = $state<string[]>([]);
  let restoreFileName = $state('');
  let reading = $state(false);
  let pending = $state<{ preview: BackupPreview; data: BackupData; exportedAt: Ms; fileName: string } | null>(null);

  function ago(ms: Ms): string {
    const minutes = Math.round((Date.now() - ms) / 60000);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (minutes < 60) return rtf.format(-minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (hours < 24) return rtf.format(-hours, 'hour');
    return rtf.format(-Math.round(hours / 24), 'day');
  }

  const backup = $derived.by(() => {
    const b = app.backup;
    if (!b || b.lastBackupAt === null) return { text: t('settings.never'), detail: t('settings.neverDetail'), due: (b?.changeCount ?? 0) > 0 };
    const n = b.changesSince;
    const days = (Date.now() - b.lastBackupAt) / 86400e3;
    return {
      text: Date.now() - b.lastBackupAt < 30_000 ? t('settings.justNow') : t('settings.backedUp', { when: ago(b.lastBackupAt) }),
      detail: n > 0 ? t('settings.changes', { count: n, n: formatNumber(n) }) : '',
      due: n > 0 && days >= 7,
    };
  });

  const canAsk = typeof navigator !== 'undefined' && !!navigator.storage?.persist;

  async function askToKeep(): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      const granted = await navigator.storage.persist();
      await run(t('settings.keepUnsaved'), (r) => r.setPersisted(granted));
      if (!granted) toast(t('settings.keepRefused'));
    } catch {
      toast(t('settings.keepSilent'));
    } finally {
      asking = false;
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
      const res = await repo().previewRestore(await file.text());
      if (!res.ok) {
        restoreIssues = res.issues.length ? res.issues.map(issueText) : [t('issue.fileNotBackup')];
        return;
      }
      pending = { preview: res.preview, data: res.data, exportedAt: res.exportedAt, fileName: file.name };
    } catch (err) {
      console.error(err);
      restoreIssues = [t('settings.fileUnreadable')];
    } finally {
      reading = false;
    }
  }
</script>

{#snippet saved(key: Key)}
  {#if savedKey === key}<span class="saved" aria-hidden="true"><Icon name="check" size={14} />{t('settings.saved')}</span>{/if}
{/snippet}

<div class="page">
  <h1 class="vh">{t('nav.settings')}</h1>
<div class="settings">
  {#if app.settings}
    {@const s = app.settings}

    <section class="backup" aria-label={t('settings.backup')} data-due={backup.due || undefined}>
      <p class="backup-line">
        <span class="dot" aria-hidden="true"></span>
        <span><strong>{backup.text}</strong>{#if backup.detail}<span class="muted"> · {backup.detail}</span>{/if}</span>
      </p>
      <div class="backup-actions">
        <button type="button" class="btn" class:primary={backup.due} onclick={downloadBackup} disabled={backupSaving()} aria-busy={backupSaving()}>
          <Icon name="download" size={16} />{t('settings.download')}
        </button>
        <label class="btn quiet file" aria-disabled={app.mustReload || reading}>
          {t('settings.restore')}
          <input class="vh" type="file" accept=".json,application/json" aria-label={t('settings.restoreFile')} onchange={pickBackup} disabled={app.mustReload || reading} />
        </label>
      </div>
      {#if app.backup?.persisted !== true && canAsk}
        <p class="hint">
          {t('settings.mayClear')}
          <button type="button" class="link" onclick={askToKeep} disabled={asking}>{t('settings.askKeep')}</button>
        </p>
      {/if}
      {#if restoreIssues.length}
        <div class="banner issues" data-tone="alarm" role="alert">
          <div>
            <p><strong>{t('settings.cannotRestore', { file: restoreFileName })}</strong> {t('settings.nothingChanged')}</p>
            <ul>
              {#each restoreIssues.slice(0, 8) as issue, i (i)}<li>{issue}</li>{/each}
              {#if restoreIssues.length > 8}<li>{t('settings.moreIssues', { count: restoreIssues.length - 8 })}</li>{/if}
            </ul>
          </div>
          <button type="button" class="btn quiet" onclick={() => (restoreIssues = [])}>{t('app.dismiss')}</button>
        </div>
      {/if}
    </section>

    <section aria-labelledby="set-you">
      <div class="group-head">
        <h3 id="set-you">{t('settings.onInvoices')}</h3>
        {@render saved('name')}{@render saved('under')}
      </div>
      <div class="who" class:bad={!!errors.name || !!errors.under}>
        <input
          class="who-name"
          type="text"
          maxlength="120"
          autocomplete="name"
          aria-label={t('settings.yourName')}
          placeholder={t('settings.yourName')}
          bind:value={d.name}
          oninput={() => soon('name')}
          onblur={() => leave('name')}
        />
        <textarea
          class="who-under"
          rows="3"
          maxlength="600"
          aria-label={t('settings.under')}
          placeholder={t('settings.underExample')}
          bind:value={d.under}
          oninput={() => soon('under')}
          onblur={() => leave('under')}
        ></textarea>
      </div>
      {#if errors.name || errors.under}<p class="error-text" role="alert">{errors.name ?? errors.under}</p>{/if}

      <div class="discs">
        <details class="disc">
          <summary>
            <span class="disc-name">{t('invoice.pay')}</span>
            <span class="disc-value">{firstLine(s.business.paymentInstructions) || t('settings.notSet')}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body">
            <textarea
              class="textarea"
              rows="3"
              maxlength="1000"
              aria-label={t('invoice.pay')}
              aria-describedby="pay-hint"
              placeholder={t('invoice.payExample')}
              bind:value={d.pay}
              oninput={() => soon('pay')}
              onblur={() => leave('pay')}
            ></textarea>
            <p class="hint" id="pay-hint">{t('settings.payHint')} {@render saved('pay')}</p>
            {#if errors.pay}<p class="error-text" role="alert">{errors.pay}</p>{/if}
          </div>
        </details>

        <details class="disc">
          <summary>
            <span class="disc-name">{t('settings.taxId')}</span>
            <span class="disc-value">{s.business.taxId || t('settings.notSet')}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body">
            <input
              class="input"
              type="text"
              maxlength="60"
              autocomplete="off"
              aria-label={t('settings.taxId')}
              aria-describedby="taxid-hint"
              bind:value={d.taxId}
              oninput={() => soon('taxId')}
              onblur={() => leave('taxId')}
            />
            <p class="hint" id="taxid-hint">{t('settings.taxIdHint')} {@render saved('taxId')}</p>
            {#if errors.taxId}<p class="error-text" role="alert">{errors.taxId}</p>{/if}
          </div>
        </details>

        <details class="disc" open={!!(errors.prefix || errors.next || errors.due || errors.tax || errors.notes) || undefined}>
          <summary>
            <span class="disc-name">{t('settings.defaults')}</span>
            <span class="disc-value">{defaultsSummary}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body rows">
            <div class="srow">
              <span class="srow-label" id="i-num-l">{t('settings.numbers')}</span>
              <div class="srow-ctl">
                <input
                  class="input prefix"
                  type="text"
                  maxlength="20"
                  autocomplete="off"
                  aria-label={t('settings.prefix')}
                  placeholder={t('settings.noPrefix')}
                  bind:value={d.prefix}
                  oninput={() => soon('prefix')}
                  onblur={() => leave('prefix')}
                />
                <input
                  class="input num seq"
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  aria-label={t('settings.nextNumber')}
                  aria-invalid={errors.next ? 'true' : undefined}
                  aria-describedby="i-next-msg"
                  bind:value={d.next}
                  oninput={() => soon('next')}
                  onblur={() => leave('next')}
                />
              </div>
              <p id="i-next-msg" class="srow-note" class:error-text={!!(errors.next || errors.prefix)} class:hint={!(errors.next || errors.prefix)}>
                {#if errors.next || errors.prefix}{errors.next ?? errors.prefix}
                {:else if numberPreview}<span class="num">{t('settings.next', { number: numberPreview })}</span>{/if}
                {@render saved('prefix')}{@render saved('next')}
              </p>
            </div>

            <div class="srow">
              <label class="srow-label" for="i-due">{t('settings.dueAfter')}</label>
              <div class="srow-ctl">
                <input
                  id="i-due"
                  class="input num days"
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  aria-invalid={errors.due ? 'true' : undefined}
                  aria-describedby={errors.due ? 'i-due-msg' : undefined}
                  bind:value={d.due}
                  oninput={() => soon('due')}
                  onblur={() => leave('due')}
                />
                <span class="unit">{t('settings.dueUnit')}</span>
                {@render saved('due')}
              </div>
              {#if errors.due}<p id="i-due-msg" class="srow-note error-text">{errors.due}</p>{/if}
            </div>

            <div class="srow">
              <span class="srow-label" id="i-tax-l">{t('invoice.tax')}</span>
              <div class="srow-ctl">
                <div class="seg" role="group" aria-labelledby="i-tax-l">
                  <button type="button" aria-pressed={!d.taxOn} onclick={() => setTax(false)}>{t('settings.noTax')}</button>
                  <button type="button" aria-pressed={d.taxOn} onclick={() => setTax(true)}>{t('invoice.addTax')}</button>
                </div>
                {@render saved('tax')}
              </div>
              {#if d.taxOn}
                <div
                  class="srow-ctl tax"
                  oninput={() => soon('tax')}
                  onfocusout={(e) => {
                    // Save when focus leaves both tax fields, not when it moves between them.
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) leave('tax');
                  }}
                >
                  <input class="input" type="text" maxlength="40" autocomplete="off" aria-label={t('invoice.taxName')} placeholder={t('invoice.taxExample')} bind:value={d.taxLabel} aria-invalid={errors.tax ? 'true' : undefined} />
                  <input class="input num rate" type="text" inputmode="decimal" autocomplete="off" aria-label={t('settings.taxRate')} placeholder="20" bind:value={d.taxRate} aria-invalid={errors.tax ? 'true' : undefined} />
                  <span class="unit">%</span>
                </div>
                {#if errors.tax}<p class="srow-note error-text" role="alert">{errors.tax}</p>{/if}
              {/if}
            </div>

            <div class="srow stack">
              <label class="srow-label" for="i-notes">{t('invoice.note')} {@render saved('notes')}</label>
              <textarea
                id="i-notes"
                class="textarea"
                rows="2"
                placeholder={t('invoice.noteExample')}
                bind:value={d.notes}
                oninput={() => soon('notes')}
                onblur={() => leave('notes')}
              ></textarea>
              {#if errors.notes}<p class="error-text" role="alert">{errors.notes}</p>{/if}
            </div>

            <div class="srow">
              <span class="srow-label" id="i-paper-l">{t('settings.paper')}</span>
              <div class="srow-ctl">
                <div class="seg" role="group" aria-labelledby="i-paper-l">
                  {#each ['A4', 'Letter'] as const as size (size)}
                    <button type="button" aria-pressed={s.paper === size} onclick={() => s.paper !== size && setPref({ paper: size }, t('common.paperSizeUnsaved'))}>{size}</button>
                  {/each}
                </div>
              </div>
            </div>

            <div class="srow">
              {#if invoiceCount === 0}
                <label class="srow-label" for="i-currency">{t('settings.currency')}</label>
                <div class="srow-ctl">
                  <select id="i-currency" class="select currency" value={s.currency} onchange={(e) => pickCurrency(e.currentTarget)}>
                    {#each currencies as c (c.code)}<option value={c.code}>{c.code}{c.name !== c.code ? ` · ${c.name}` : ''}</option>{/each}
                  </select>
                </div>
              {:else if invoiceCount !== null}
                <span class="srow-label">{t('settings.currency')}</span>
                <div class="srow-ctl"><span class="fixed"><span class="num">{s.currency}</span> · {t('settings.currencyFixed')}</span></div>
              {/if}
            </div>
          </div>
        </details>
      </div>
    </section>

    <section aria-labelledby="set-look">
      <h3 id="set-look" class="vh">{t('settings.app')}</h3>
      <div class="rows">
        <div class="srow">
          <label class="srow-label" for="p-language">{t('settings.language')}</label>
          <div class="srow-ctl">
            <!-- Each language by its own name, so it can be found from any of the others. -->
            <select id="p-language" class="select language" onchange={(e) => void pickLanguage(e.currentTarget)}>
              <option value="" selected={!getChoice()}>{t('settings.automatic')} · {localeName(detectLocale() || SOURCE_LANGUAGE)}</option>
              <hr />
              {#each getLocales() as id (id)}<option value={id} lang={id} selected={getChoice() === id}>{localeName(id)}</option>{/each}
            </select>
          </div>
        </div>
        <div class="srow">
          <span class="srow-label" id="p-theme-l">{t('settings.theme')}</span>
          <div class="srow-ctl">
            <div class="seg" role="group" aria-labelledby="p-theme-l">
              {#each THEMES as [value, label] (value)}
                <button type="button" aria-pressed={s.theme === value} onclick={() => s.theme !== value && setPref({ theme: value }, t('settings.themeUnsaved'))}>{t(label)}</button>
              {/each}
            </div>
          </div>
        </div>
      </div>
      <div class="discs">
        <details class="disc">
          <summary>
            <span class="disc-name">{t('common.more')}</span>
            <span class="disc-value">{t('settings.moreSummary')}</span>
            <Icon name="chevron" size={16} />
          </summary>
          <div class="disc-body rows">
            <label class="srow">
              <span class="srow-label">{t('settings.seconds')}</span>
              <span class="srow-ctl">
                <input class="switch" type="checkbox" role="switch" checked={s.showSeconds} onchange={(e) => setPref({ showSeconds: e.currentTarget.checked }, t('settings.secondsUnsaved'), e.currentTarget)} />
              </span>
            </label>
            <label class="srow">
              <span class="srow-label">{t('settings.shortcut')}</span>
              <span class="srow-ctl">
                <input class="switch" type="checkbox" role="switch" checked={s.shortcuts} onchange={(e) => setPref({ shortcuts: e.currentTarget.checked }, t('settings.shortcutUnsaved'), e.currentTarget)} />
              </span>
            </label>
            <div class="srow">
              <label class="srow-label" for="p-week">{t('settings.weekStart')}</label>
              <div class="srow-ctl">
                <select
                  id="p-week"
                  class="select week"
                  onchange={(e) => setPref({ weekStart: Number(e.currentTarget.value) as WeekStart }, t('settings.weekStartUnsaved'), e.currentTarget)}
                >
                  {#each WEEK_STARTS as day (day)}<option value={day} selected={s.weekStart === day}>{dayName(day)}</option>{/each}
                </select>
              </div>
            </div>
          </div>
        </details>
      </div>
    </section>

    <p class="version">
      Tocktivity <span class="num">{APP_VERSION}</span> ·
      <a href="https://github.com/Shilo/Shilo/blob/main/TERMS.md" target="_blank" rel="noopener">{t('settings.terms')}</a>
    </p>
    <p class="vh" aria-live="polite">{announce}</p>
  {/if}
</div>
</div>

<Dialog open={!!currencyAsk} label={t('settings.currencyTitle')} onclose={() => answerCurrency(false)}>
  {#if currencyAsk && app.settings}
    <div class="modal-body">
      <h2>{t('settings.currencyAsk', { currency: currencyAsk.code })}</h2>
      <p>{t('settings.currencyText', { currency: currencyAsk.code })}</p>
      <div class="modal-actions">
        <button type="button" class="btn quiet" onclick={() => answerCurrency(false)}>{t('settings.currencyKeep', { currency: app.settings.currency })}</button>
        <button type="button" class="btn primary" onclick={() => answerCurrency(true)}>{t('settings.currencyTitle')}</button>
      </div>
    </div>
  {/if}
</Dialog>

<RestoreDialog {pending} onclose={() => (pending = null)} />

<style>
  .settings {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s6);
    align-content: start;
    max-width: 34rem;
    padding-top: var(--s5);
  }
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s3);
    align-content: start;
    min-width: 0;
  }

  /* ---------- Backup: the safety net, always first ---------- */
  .backup {
    gap: var(--s3);
    padding: var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--r-md);
    background: var(--bg);
  }
  .backup[data-due] {
    border-color: var(--edge);
  }
  .backup-line {
    display: flex;
    align-items: baseline;
    gap: var(--s2);
    font-size: var(--t-sm);
  }
  .backup-line strong {
    font-weight: 600;
  }
  .dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    /* The floats belong to clients; a backup that is in hand uses the accent, one that is due the alarm. */
    background: var(--accent);
    translate: 0 -0.05em;
  }
  .backup[data-due] .dot {
    background: var(--alarm);
  }
  .backup-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .file {
    position: relative;
    cursor: pointer;
  }
  .file:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .issues {
    align-items: flex-start;
  }
  .issues ul {
    margin: var(--s2) 0 0;
    padding-left: 1.125rem;
  }

  /* ---------- Name and the lines under it: one block, shaped like the printed one ---------- */
  .group-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s3);
    min-height: 1.25rem;
  }
  h3 {
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink-2);
  }
  .who {
    display: grid;
    border: 1px solid var(--edge);
    border-radius: var(--r-md);
    background: var(--bg);
    transition: border-color var(--dur) var(--ease);
  }
  .who:hover {
    border-color: var(--ink-2);
  }
  .who:focus-within {
    border-color: var(--accent);
    outline: 2px solid var(--accent);
    outline-offset: 0;
  }
  .who.bad {
    border-color: var(--alarm);
  }
  .who-name,
  .who-under {
    width: 100%;
    border: 0;
    background: none;
    padding-inline: 0.875rem;
    outline: none;
  }
  .who-name {
    padding-block: 0.75rem 0.25rem;
    font-size: var(--t-lg);
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .who-under {
    padding-block: 0 0.75rem;
    color: var(--ink-2);
    font-size: var(--t-sm);
    line-height: 1.5;
    resize: none;
    field-sizing: content;
    min-height: 4.5rem;
  }
  .who-name::placeholder,
  .who-under::placeholder {
    color: var(--ink-3);
    opacity: 1;
  }

  .saved {
    display: inline-flex;
    align-items: center;
    gap: 0.2em;
    color: var(--ink-2);
    font-size: var(--t-xs);
    font-weight: 500;
    animation: rise var(--dur) var(--ease);
  }
  .hint .saved,
  .srow-label .saved {
    margin-left: var(--s2);
  }

  /* ---------- Field widths inside rows ---------- */
  .prefix {
    width: 6.5rem;
  }
  .seq {
    width: 5rem;
  }
  .days,
  .rate {
    width: 4rem;
  }
  .tax .input:first-child {
    width: 8rem;
  }
  .currency {
    width: 13rem;
    max-width: 100%;
  }
  .week {
    width: 9rem;
  }
  .unit,
  .fixed {
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .version {
    color: var(--ink-3);
    font-size: var(--t-xs);
  }
  .version a {
    color: inherit;
  }

  @media (pointer: coarse) {
    .who-name {
      font-size: 1.0625rem;
    }
    .who-under {
      font-size: 1rem;
    }
  }
</style>
