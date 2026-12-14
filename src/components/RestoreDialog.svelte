<script lang="ts">
  /*
    The one confirmation for replacing everything with a backup file. It says what the file holds and,
    above all, which invoices made here the file does not know about. Confirming first downloads a copy
    of the current data, so the step can be undone by restoring that copy.
  */
  import Dialog from './Dialog.svelte';
  import { app, describe, repo } from '$lib/state/app.svelte';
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

  const locale = $derived(app.settings?.locale);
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

  function plural(n: number, one: string, many: string): string {
    return `${n.toLocaleString(locale)} ${n === 1 ? one : many}`;
  }

  const counts = $derived.by(() => {
    if (!cur) return '';
    const c = cur.preview.counts;
    const parts = [
      plural(c.clients, 'client', 'clients'),
      plural(c.projects, 'project', 'projects'),
      plural(c.entries, 'time entry', 'time entries'),
      plural(c.invoices, 'invoice', 'invoices'),
    ];
    return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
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
        problem = `This backup cannot be restored. ${p.issues[0] ?? ''}`;
        return;
      }
      rechecked = { preview: p.preview, data: p.data, exportedAt: p.exportedAt, fileName: cur.fileName };
      outdated = false;
      problem = '';
    } catch {
      problem = 'The browser could not read the current data to check the preview again.';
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
          problem = 'Nothing was restored. Your data changed since the preview. Check the preview again.';
          return;
        }
        if (res.error.code === 'generation') app.mustReload = true;
        problem = `Nothing was restored. ${describe(res.error)}`;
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
      problem = 'Nothing was restored. The browser could not read the current data to make a safety copy.';
    } finally {
      if (!done) busy = false;
    }
  }
</script>

<Dialog open={pending !== null} kind="modal" label="Restore from a backup" onclose={() => !busy && onclose()}>
  {#if cur}
    {@const p = cur.preview}
    <div class="modal-body">
      <h2>Replace everything with this backup?</h2>

      <div class="facts">
        <p>
          <span class="muted">{cur.fileName}</span><br />
          Made {stamp.format(p.exportedAt)}{p.app ? ` by Tocktivity ${p.app}` : ''}.
        </p>
        <p>
          It holds {counts}{#if p.counts.activeTimers}, including {plural(p.counts.activeTimers, 'timer', 'timers')} still going{/if}.
          {#if p.lastInvoiceNumber}
            Its last invoice is {p.lastInvoiceNumber}{p.lastInvoiceDate ? `, dated ${onDay(p.lastInvoiceDate)}` : ''}.
          {:else}
            It has no issued invoices.
          {/if}
        </p>
      </div>

      {#if p.laterInvoices.length}
        <div class="banner" data-tone="alarm" role="note">
          <div class="later">
            <p>
              <strong>{p.laterInvoices.length === 1 ? 'One invoice you have here is' : `${p.laterInvoices.length} invoices you have here are`} not in this file.</strong>
              After restoring, the time on {p.laterInvoices.length === 1 ? 'it' : 'them'} will look uninvoiced again, so it could be billed twice.
            </p>
            <ul>
              {#each p.laterInvoices as inv (inv.number)}
                <li><span class="num">{inv.number}</span>, {inv.clientName}, {onDay(inv.issueDate)}</li>
              {/each}
            </ul>
            <p>Those numbers stay used. The next invoice will be <span class="num">{nextNumber}</span>.</p>
          </div>
        </div>
      {/if}

      <p class="muted">
        Everything in this browser is replaced, including settings. A copy of your current data downloads first, so you can restore it if
        this was a mistake.
      </p>

      {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
      {#if done}<p role="status">Restored. Reloading.</p>{/if}

      <div class="modal-actions">
        <button type="button" class="btn quiet" onclick={onclose} disabled={busy}>Cancel</button>
        {#if outdated}
          <button type="button" class="btn primary" onclick={checkAgain} disabled={busy} aria-busy={busy}>Check the preview again</button>
        {:else}
          <button type="button" class="btn primary" onclick={confirm} disabled={busy} aria-busy={busy}>Save a copy and restore</button>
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
