/**
 * Writing a backup file. It stands apart from reading one (`backup.ts`), so that the button on the timers can
 * save a backup without the first load carrying the checks that only a restore needs.
 */
import type { BackupFile } from '../domain/types';

export const BACKUP_FORMAT = 'tocktivity-backup';
export const BACKUP_VERSION = 1;

export function backupToJson(file: BackupFile): string {
  return JSON.stringify(file);
}

export function backupFileName(exportedAt: number): string {
  const d = new Date(exportedAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return `tocktivity-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}
