/**
 * The backup reminder and the one action behind it. Data lives only in this browser, so after a week of
 * unsaved changes the app asks for a backup, and goes on asking until one is made.
 */
import { t } from 'whisper-i18n/svelte';
import { app, repo, run } from './app.svelte';
import { backupFileName, backupToJson } from '$lib/db/backup-file';
import { download } from '$lib/ui/download';
import { toast } from '$lib/ui/toasts.svelte';

const state = $state({ saving: false });

export interface BackupDue {
  /** Days since the last backup, or null when there has never been one. */
  days: number | null;
  changes: number;
}

export function backupDue(now: number): BackupDue | null {
  const b = app.backup;
  if (!b || b.changesSince === 0) return null;
  if (b.lastBackupAt === null) return b.changeCount >= 25 ? { days: null, changes: b.changesSince } : null;
  const days = Math.floor((now - b.lastBackupAt) / 86400e3);
  return days >= 7 ? { days, changes: b.changesSince } : null;
}

export function backupSaving(): boolean {
  return state.saving;
}

export async function downloadBackup(): Promise<void> {
  if (state.saving) return;
  state.saving = true;
  try {
    const { file, changeCount, generation } = await repo().exportBackup();
    download(backupFileName(file.exportedAt), backupToJson(file), 'application/json');
    const marked = await run(t('unsaved.backup'), (r) => r.markBackedUp(changeCount, generation));
    if (marked) toast(t('backup.saved'));
  } catch {
    app.error = { text: t('backup.failed') };
  } finally {
    state.saving = false;
  }
}
