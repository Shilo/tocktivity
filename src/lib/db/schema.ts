// IndexedDB schema (D4): stores, indexes, version upgrades and the initial meta records.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Client, Invoice, Project, Settings, TimeEntry, WeekStart } from '../domain/types';

export const DB_NAME = 'tocktivity';
export const DB_VERSION = 1;

export type MetaKey =
  | 'settings'
  | 'generation'
  | 'highestSequence'
  | 'changeCount'
  | 'lastBackupAt'
  | 'changesAtBackup'
  | 'persisted'
  /** Every invoice number ever issued here (string[]), kept across restores so none is reused. */
  | 'issuedNumbers';

export interface TocktivityDB extends DBSchema {
  clients: { key: string; value: Client };
  projects: { key: string; value: Project; indexes: { clientId: string } };
  entries: {
    key: string;
    value: TimeEntry;
    indexes: {
      startedAt: number;
      clientId_startedAt: [string, number];
      open: number;
      invoiceId: string;
    };
  };
  invoices: { key: string; value: Invoice; indexes: { number: string; clientId: string } };
  meta: { key: MetaKey; value: unknown };
}

export type StoreName = 'clients' | 'projects' | 'entries' | 'invoices' | 'meta';
export const DATA_STORES = ['clients', 'projects', 'entries', 'invoices'] as const;
export const ALL_STORES: StoreName[] = ['clients', 'projects', 'entries', 'invoices', 'meta'];

export type DB = IDBPDatabase<TocktivityDB>;

// ---------------------------------------------------------------------------
// Default settings

const EUROZONE = new Set([
  'AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES',
  'AD', 'MC', 'SM', 'VA', 'ME', 'XK',
]);
const REGION_CURRENCY: Record<string, string> = { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD' };

function regionOf(language: string): string | undefined {
  try {
    return new Intl.Locale(language).maximize().region;
  } catch {
    return undefined;
  }
}

export function guessCurrency(language: string): string {
  const r = regionOf(language);
  if (!r) return 'USD';
  if (REGION_CURRENCY[r]) return REGION_CURRENCY[r];
  return EUROZONE.has(r) ? 'EUR' : 'USD';
}

interface WeekInfo {
  firstDay: number; // 1 = Monday … 7 = Sunday
}

export function guessWeekStart(language: string): WeekStart {
  try {
    const loc = new Intl.Locale(language) as Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    const first = info?.firstDay;
    if (first === 7) return 0;
    if (first === 6) return 6;
    return 1;
  } catch {
    return 1;
  }
}

function canonicalLocale(language: string): string {
  try {
    return Intl.getCanonicalLocales(language)[0] ?? 'en-US';
  } catch {
    return 'en-US';
  }
}

export function defaultSettings(language: string): Settings {
  const region = regionOf(language);
  return {
    business: { name: '', contactName: '', email: '', address: '', paymentInstructions: '', taxId: '' },
    currency: guessCurrency(language),
    locale: canonicalLocale(language),
    paper: region === 'US' || region === 'CA' ? 'Letter' : 'A4',
    invoicePrefix: 'INV-',
    invoicePadding: 4,
    nextSequence: 1,
    dueDays: 14,
    defaultTax: null,
    defaultNotes: '',
    weekStart: guessWeekStart(language),
    theme: 'system',
    showSeconds: true,
    shortcuts: true,
  };
}

export function newGeneration(): string {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Open and upgrade

export interface OpenOptions {
  name?: string;
  language?: string;
  /** Another tab opened a newer version: this connection has been closed and the page should reload. */
  onVersionChange?: () => void;
}

export function openDatabase(opts: OpenOptions = {}): Promise<DB> {
  const language = opts.language ?? globalThis.navigator?.language ?? 'en-US';
  let db: DB | undefined;
  return openDB<TocktivityDB>(opts.name ?? DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        database.createObjectStore('clients', { keyPath: 'id' });
        const projects = database.createObjectStore('projects', { keyPath: 'id' });
        projects.createIndex('clientId', 'clientId');
        const entries = database.createObjectStore('entries', { keyPath: 'id' });
        entries.createIndex('startedAt', 'startedAt');
        entries.createIndex('clientId_startedAt', ['clientId', 'startedAt']);
        // Sparse: only rows that carry the property are indexed (no booleans or nulls as keys).
        entries.createIndex('open', 'open');
        entries.createIndex('invoiceId', 'invoiceId');
        const invoices = database.createObjectStore('invoices', { keyPath: 'id' });
        invoices.createIndex('number', 'number', { unique: true });
        invoices.createIndex('clientId', 'clientId');
        const meta = database.createObjectStore('meta');
        void meta.put(defaultSettings(language), 'settings');
        void meta.put(newGeneration(), 'generation');
        void meta.put(0, 'highestSequence');
        void meta.put(0, 'changeCount');
        void meta.put(null, 'lastBackupAt');
        void meta.put(0, 'changesAtBackup');
        void meta.put(null, 'persisted');
        void meta.put([], 'issuedNumbers');
      }
      void tx;
    },
    blocking() {
      // A newer version wants to open: step aside rather than block it.
      db?.close();
      opts.onVersionChange?.();
    },
  }).then((d) => {
    db = d;
    return d;
  });
}
