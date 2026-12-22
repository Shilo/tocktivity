// CSV export of time history (D4): timestamps in ISO 8601 with offset, the same per-entry seconds as
// History, and cells that a spreadsheet would run as a formula neutralised.

import { isoWithOffset, toLocalDate } from '../domain/dates';
import { hundredthsFromSeconds } from '../domain/money';
import { decimalString } from '../domain/money-text';
import { formatDuration, liveSeconds, timerState } from '../domain/time';
import type { Client, EntryQuery, Invoice, Ms, Project, Settings, TimeEntry } from '../domain/types';
import { currencyDigits } from '../domain/money';

export const CSV_HEADER = [
  'Date',
  'Start',
  'End',
  'Duration',
  'Hours',
  'Client',
  'Project',
  'Description',
  'Billable',
  'Hourly Rate',
  'Currency',
  'Status',
  'Invoice',
] as const;

/**
 * Makes a value safe for a CSV cell. A cell that starts with = + - @ (or a tab or carriage return,
 * which some spreadsheets strip before reading a formula) is prefixed with an apostrophe so it is read
 * as text. Cells with commas, quotes or line breaks are quoted.
 */
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function csvRow(cells: readonly string[]): string {
  return cells.map(csvCell).join(',');
}

export interface CsvContext {
  clients: readonly Client[];
  projects: readonly Project[];
  invoices: readonly Invoice[];
  currency: string;
  /** Running entries are exported with their elapsed time at this instant and no end. */
  now: Ms;
}

/** CSV text (with a UTF-8 byte order mark so spreadsheet apps detect the encoding), CRLF line ends. */
export function entriesToCsv(entries: readonly TimeEntry[], ctx: CsvContext): string {
  const clients = new Map(ctx.clients.map((c) => [c.id, c.name]));
  const projects = new Map(ctx.projects.map((p) => [p.id, p.name]));
  const invoices = new Map(ctx.invoices.map((i) => [i.id, i]));
  const digits = currencyDigits(ctx.currency);
  const rows = [csvRow(CSV_HEADER)];
  for (const e of entries) {
    const seconds = liveSeconds(e, ctx.now);
    const state = timerState(e);
    const end = e.stoppedAt === null ? '' : isoWithOffset(e.stoppedAt);
    const inv = e.invoiceId ? invoices.get(e.invoiceId) : undefined;
    rows.push(
      csvRow([
        toLocalDate(e.startedAt),
        isoWithOffset(e.startedAt),
        end,
        formatDuration(seconds, true),
        decimalString(hundredthsFromSeconds(seconds), 2),
        clients.get(e.clientId) ?? '',
        e.projectId ? (projects.get(e.projectId) ?? '') : '',
        e.description,
        e.billable ? 'yes' : 'no',
        e.rate === null ? '' : decimalString(e.rate, digits),
        ctx.currency,
        state === 'stopped' ? (inv ? (inv.status === 'draft' ? 'on draft' : 'invoiced') : 'uninvoiced') : state,
        inv?.number ?? (inv ? 'draft' : ''),
      ]),
    );
  }
  return `﻿${rows.join('\r\n')}\r\n`;
}

/** Exports the entries a History query returns. */
export async function exportCsv(
  repo: {
    queryEntries(q: EntryQuery): Promise<TimeEntry[]>;
    listClients(): Promise<Client[]>;
    listProjects(): Promise<Project[]>;
    listInvoices(): Promise<Invoice[]>;
    getSettings(): Promise<Settings>;
  },
  q: EntryQuery,
  now: Ms,
): Promise<string> {
  const [entries, clients, projects, invoices, settings] = await Promise.all([
    repo.queryEntries(q),
    repo.listClients(),
    repo.listProjects(),
    repo.listInvoices(),
    repo.getSettings(),
  ]);
  return entriesToCsv([...entries].reverse(), { clients, projects, invoices, currency: settings.currency, now });
}

export function csvFileName(now: Ms): string {
  return `tocktivity-history-${toLocalDate(now)}.csv`;
}
