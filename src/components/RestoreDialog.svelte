<script lang="ts">
  /*
    The one confirmation for replacing everything with a backup file. It says what the file holds and,
    above all, which invoices made here the file does not know about. Confirming first downloads a copy
    of the current data, so the step can be undone by restoring that copy.
  */
  import Dialog from './Dialog.svelte';
  import { formatNumber, getLocale, t } from 'whisper-i18n/svelte';
  import { intl } from 'whisper-i18n';
  import { app, describe, formatLocale, repo } from '$lib/state/app.svelte';
  import { sentences } from '$lib/i18n';
  import { issueText } from '$lib/ui/issues';
  import { download } from '$lib/ui/download';
  import { BACKUP_FORMAT, BACKUP_VERSION, backupFileName, backupToJson } from '$lib/db/backup';
  import { localDayStart } from '$lib/domain/dates';
  import { formatInvoiceNumber } from '$lib/domain/invoice';
  import type { BackupData, BackupFile, BackupPreview, LocalDate, Ms } from '$lib/domain/types';

  interface Props {
    pending: { preview: BackupPreview; data: BackupData; exportedAt: Ms; fileName: string } | null;
    onclose: () => void;
  }
  let { pending, onclose }: Props = $props();

  type Pending = NonNullable<Props['pending']>;

  let busy = $state(false);
  let problem = $state('');
  let done = $state(false);
  // A restore is bound to the state its preview saw. When the data changes in between, the preview is
  // taken again here and replaces the one passed in.
  let rechecked = $state<Pending | null>(null);
  let outdated = $state(false);
  const cur = $derived(rechecked ?? pending);

  const locale = $derived(formatLocale());
  const stamp = $derived(new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }));
  const day = $derived(new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }));

  $effect(() => {
    if (pending) {
      problem = '';
      done = false;
      rechecked = null;
      outdated = false;
    }
  });

  function onDay(d: LocalDate): string {
    return day.format(localDayStart(d) + 12 * 3600e3);
  }

  const holds = $derived.by(() => {
    if (!cur) return '';
    const c = cur.preview.counts;
    const items = intl('ListFormat', { type: 'conjunction' }, getLocale()).format([
      t('restore.clients', { count: c.clients, n: formatNumber(c.clients) }),
      t('restore.projects', { count: c.projects, n: formatNumber(c.projects) }),
      t('restore.entries', { count: c.entries, n: formatNumber(c.entries) }),
      t('restore.invoices', { count: c.invoices, n: formatNumber(c.invoices) }),
    ]);
    return c.activeTimers
      ? t('restore.holdsTimers', { items, count: c.activeTimers, n: formatNumber(c.activeTimers) })
      : t('restore.holds', { items });
  });

  const nextNumber = $derived(
    cur ? formatInvoiceNumber(cur.data.settings.invoicePrefix, cur.preview.nextSequenceAfterRestore, cur.data.settings.invoicePadding) : '',
  );

  async function checkAgain(): Promise<void> {
    if (!cur || busy) return;
    busy = true;
    try {
      const file: BackupFile = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: cur.exportedAt, app: cur.preview.app, data: cur.data };
      const p = await repo().previewRestore(backupToJson(file));
      if (!p.ok) {
        problem = sentences(t('restore.cannot'), p.issues[0] ? issueText(p.issues[0]) : '');
        return;
      }
      rechecked = { preview: p.preview, data: p.data, exportedAt: p.exportedAt, fileName: cur.fileName };
      outdated = false;
      problem = '';
    } catch {
      problem = t('restore.recheckFailed');
    } finally {
      busy = false;
    }
  }

  async function confirm(): Promise<void> {
    if (!cur || busy || outdated) return;
    const target = cur;
    busy = true;
    problem = '';
    try {
      // A copy of what is here now, saved before anything is replaced.
      const { file } = await repo().exportBackup();
      download(backupFileName(file.exportedAt), backupToJson(file), 'application/json');
      const res = await repo().restoreBackup(target.data, target.exportedAt, target.preview.generation, target.preview.changeCount);
      if (!res.ok) {
        if (res.error.code === 'stale') {
          outdated = true;
          problem = t('restore.outdated');
          return;
        }
        if (res.error.code === 'generation') app.mustReload = true;
        problem = sentences(t('restore.nothing'), describe(res.error));
        return;
      }
      done = true;
      // Give the browser a moment to hand the safety copy to its downloads before the page goes away.
      // The app comes back on the timer board, with the restored record beside it, not behind the Settings sheet.
      setTimeout(() => {
        location.hash = '#/';
        location.reload();
      }, 1200);
    } catch {
      problem = t('restore.copyFailed');
    } finally {
      if (!done) busy = false;
    }
  }
</script>

<Dialog open={pending !== null} kind="modal" label={t('restore.title')} onclose={() => !busy && onclose()}>
  {#if cur}
    {@const p = cur.preview}
    <div class="modal-body">
      <h2>{t('restore.ask')}</h2>

      <div class="facts">
        <p>
          <span class="muted">{cur.fileName}</span><br />
          {p.app ? t('restore.made', { date: stamp.format(p.exportedAt), version: p.app }) : t('restore.madeOnly', { date: stamp.format(p.exportedAt) })}
        </p>
        <p>
          {holds}
          {#if p.lastInvoiceNumber && p.lastInvoiceDate}
            {t('restore.lastInvoice', { number: p.lastInvoiceNumber, date: onDay(p.lastInvoiceDate) })}
          {:else if !p.lastInvoiceNumber}
            {t('restore.noInvoices')}
          {/if}
        </p>
      </div>

      {#if p.laterInvoices.length}
        <div class="banner" data-tone="alarm" role="note">
          <div class="later">
            <p>
              <strong>{t('restore.missing', { count: p.laterInvoices.length })}</strong>
              {t('restore.missingText', { count: p.laterInvoices.length })}
            </p>
            <ul>
              {#each p.laterInvoices as inv (inv.number)}
                <li><span class="num">{inv.number}</span>, {inv.clientName}, {onDay(inv.issueDate)}</li>
              {/each}
            </ul>
            <p>{t('restore.nextNumber', { number: nextNumber })}</p>
          </div>
        </div>
      {/if}

      <p class="muted">
        {t('restore.replaced')}
      </p>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
      {#if done}<p role="status">{t('restore.done')}</p>{/if}

      <div class="modal-actions">
        <button type="button" class="btn quiet" onclick={onclose} disabled={busy}>{t('common.cancel')}</button>
        {#if outdated}
          <button type="button" class="btn primary" onclick={checkAgain} disabled={busy} aria-busy={busy}>{t('restore.checkAgain')}</button>
        {:else}
          <button type="button" class="btn primary" onclick={confirm} disabled={busy} aria-busy={busy}>{t('restore.confirm')}</button>
        {/if}
      </div>
    </div>
  {/if}
</Dialog>

<style>
  .facts {
    display: grid;
    gap: var(--s2);
    font-size: var(--t-sm);
  }
  .facts .muted {
    overflow-wrap: anywhere;
  }
  .later {
    display: grid;
    gap: var(--s2);
  }
  .later ul {
    margin: 0;
    padding-left: 1.125rem;
  }
  .modal-body > .muted {
    font-size: var(--t-sm);
  }
</style>
