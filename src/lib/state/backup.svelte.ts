/**
 * The backup reminder and the one action behind it. Data lives only in this browser, so after a week of
 * unsaved changes the app asks for a backup. "Later" rests the reminder for three days.
 */
import { app, repo, run } from './app.svelte';
import { backupFileName, backupToJson } from '$lib/db/backup';
import { download } from '$lib/ui/download';
import { toast } from '$lib/ui/toasts.svelte';

const SNOOZE = 'tocktivity:backup-later';

function readSnooze(): number {
  try {
    return Number(localStorage.getItem(SNOOZE) ?? 0) || 0;
  } catch {
    return 0; // Storage is blocked: the reminder is simply not rested.
  }
}

const state = $state({ snoozedUntil: readSnooze(), saving: false });

export interface BackupDue {
  /** Days since the last backup, or null when there has never been one. */
  days: number | null;
  changes: number;
}

export function backupDue(now: number): BackupDue | null {
  const b = app.backup;
  if (!b || b.changesSince === 0 || now < state.snoozedUntil) return null;
  if (b.lastBackupAt === null) return b.changeCount >= 25 ? { days: null, changes: b.changesSince } : null;
  const days = Math.floor((now - b.lastBackupAt) / 86400e3);
  return days >= 7 ? { days, changes: b.changesSince } : null;
}

export function restBackupReminder(): void {
  state.snoozedUntil = Date.now() + 3 * 86400e3;
  try {
    localStorage.setItem(SNOOZE, String(state.snoozedUntil));
  } catch {
    /* Without storage the reminder simply returns next visit. */
  }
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
    const marked = await run('Recording the backup', (r) => r.markBackedUp(changeCount, generation));
    if (marked) toast('Backup saved. Keep a copy off this device.');
  } catch {
    app.error = { text: 'The backup could not be made: the browser did not let Tocktivity read its data. Nothing was changed.' };
  } finally {
    state.saving = false;
  }
}
