// Backup format (D4): export, parse and validate without writing, and the restore preview.
// Every record is rebuilt field by field, so nothing from the file is stored as-is.

import { isLocalDate } from '../domain/dates';
import { buildInvoiceRecord, MAX_SEQUENCE, nextInvoiceSequence, sameIdSet } from '../domain/invoice';
import { copyLabels } from '../domain/labels';
import { amountFor, checkedTotals, currencyDigits, isCurrencyCode, isMoney } from '../domain/money';
import { isValidRate } from '../domain/rates';
import { buildEntryRecord, lastEnd, validateSegments } from '../domain/time';
import type {
  BackupData,
  BackupFile,
  BackupPreview,
  BusinessParty,
  Client,
  Discount,
  Grouping,
  Invoice,
  InvoiceSnapshot,
  InvoiceStatus,
  Issue,
  IssuePlace,
  Line,
  Party,
  Project,
  RateSource,
  Segment,
  Settings,
  Tax,
  TimeEntry,
} from '../domain/types';
import { BACKUP_FORMAT, BACKUP_VERSION } from './backup-file';

export * from './backup-file';

const MAX_ISSUES = 50;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string => isStr(v) && v.length > 0 && v.length <= 200;
/** A dense array of ids: an index loop, because every() skips the holes of a sparse array. */
function isIdArray(v: unknown): v is string[] {
  if (!Array.isArray(v)) return false;
  for (let i = 0; i < v.length; i++) if (!(i in v) || !isId(v[i])) return false;
  return true;
}

class Issues {
  list: Issue[] = [];
  add(issue: Issue): void {
    if (this.list.length < MAX_ISSUES) this.list.push(issue);
    else if (this.list.length === MAX_ISSUES) this.list.push({ code: 'fileMore' });
  }
  /** Fields that are missing or hold something they cannot, by the names they have in the file. */
  field(at: IssuePlace | undefined, fields: string): void {
    this.add({ code: 'fileField', vars: { fields }, at });
  }
  get count(): number {
    return this.list.length;
  }
}

function base(o: Obj, where: IssuePlace, issues: Issues): boolean {
  let good = true;
  if (!isId(o.id)) (issues.field(where, 'id'), (good = false));
  if (!isInt(o.rev) || o.rev < 0) (issues.field(where, 'rev'), (good = false));
  if (!isInt(o.createdAt) || !isInt(o.updatedAt)) (issues.field(where, 'createdAt, updatedAt'), (good = false));
  return good;
}

/** `name` is the field of `where` that holds the party, or '' when it is the record itself. */
function party(o: unknown, where: IssuePlace, name: string, issues: Issues): Party | null {
  const path = name && `${name}.`;
  if (!isObj(o)) {
    issues.field(where, name);
    return null;
  }
  const keys = ['name', 'contactName', 'email', 'address'] as const;
  for (const k of keys)
    if (!isStr(o[k])) {
      issues.field(where, path + k);
      return null;
    }
  return { name: o.name as string, contactName: o.contactName as string, email: o.email as string, address: o.address as string };
}

function business(o: unknown, where: IssuePlace, issues: Issues): BusinessParty | null {
  const p = party(o, where, 'business', issues);
  if (!p || !isObj(o)) return null;
  if (!isStr(o.paymentInstructions) || !isStr(o.taxId)) {
    issues.field(where, 'business.paymentInstructions, business.taxId');
    return null;
  }
  return { ...p, paymentInstructions: o.paymentInstructions, taxId: o.taxId };
}

function tax(o: unknown): Tax | null | undefined {
  if (o === null) return null;
  if (isObj(o) && isStr(o.label) && isInt(o.bps) && o.bps >= 0 && o.bps <= 100000) return { label: o.label, bps: o.bps };
  return undefined;
}

function discount(o: unknown): Discount | null | undefined {
  if (o === null) return null;
  if (!isObj(o)) return undefined;
  if (o.kind === 'percent' && isInt(o.bps) && o.bps >= 0 && o.bps <= 10000) return { kind: 'percent', bps: o.bps };
  if (o.kind === 'fixed' && isMoney(o.amount)) return { kind: 'fixed', amount: o.amount };
  return undefined;
}

const rateOk = (v: unknown): v is number | null => v === null || isValidRate(v);

// ---------------------------------------------------------------------------
// Records

function client(o: unknown, i: number, issues: Issues): Client | null {
  const where: IssuePlace = { kind: 'client', id: i + 1 };
  if (!isObj(o) || !base(o, where, issues)) return null;
  const p = party(o, where, '', issues);
  if (!p) return null;
  if (!isStr(o.name) || !o.name.trim()) return (issues.field(where, 'name'), null);
  if (!isStr(o.notes) || !rateOk(o.rate) || !isInt(o.color) || typeof o.archived !== 'boolean')
    return (issues.field(where, 'notes, rate, color, archived'), null);
  return {
    id: o.id as string,
    rev: o.rev as number,
    createdAt: o.createdAt as number,
    updatedAt: o.updatedAt as number,
    ...p,
    notes: o.notes,
    rate: o.rate,
    color: o.color,
    archived: o.archived,
  };
}

function project(o: unknown, i: number, issues: Issues): Project | null {
  const where: IssuePlace = { kind: 'project', id: i + 1 };
  if (!isObj(o) || !base(o, where, issues)) return null;
  if (!isId(o.clientId) || !isStr(o.name) || !o.name.trim() || !rateOk(o.rate) || typeof o.archived !== 'boolean')
    return (issues.field(where, 'clientId, name, rate, archived'), null);
  return {
    id: o.id as string,
    rev: o.rev as number,
    createdAt: o.createdAt as number,
    updatedAt: o.updatedAt as number,
    clientId: o.clientId,
    name: o.name,
    rate: o.rate,
    archived: o.archived,
  };
}

const RATE_SOURCES: readonly RateSource[] = ['project', 'client', 'manual', 'none'];

function entry(o: unknown, i: number, issues: Issues): TimeEntry | null {
  const where: IssuePlace = { kind: 'entry', id: i + 1 };
  if (!isObj(o) || !base(o, where, issues)) return null;
  if (!isId(o.clientId) || !(o.projectId === null || isId(o.projectId)) || !isStr(o.description))
    return (issues.field(where, 'clientId, projectId, description'), null);
  if (typeof o.billable !== 'boolean' || !rateOk(o.rate) || !RATE_SOURCES.includes(o.rateSource as RateSource))
    return (issues.field(where, 'billable, rate, rateSource'), null);
  if (!(o.stoppedAt === null || isInt(o.stoppedAt))) return (issues.field(where, 'stoppedAt'), null);
  if (o.invoiceId !== undefined && !isId(o.invoiceId)) return (issues.field(where, 'invoiceId'), null);
  if (!Array.isArray(o.segments)) return (issues.field(where, 'segments'), null);
  const segments: Segment[] = [];
  for (let k = 0; k < o.segments.length; k++) {
    const s: unknown = o.segments[k];
    if (!(k in o.segments) || !isObj(s) || !isInt(s.start) || !(s.end === null || isInt(s.end)))
      return (issues.field(where, 'segments'), null);
    segments.push({ start: s.start, end: s.end });
  }
  const u = o.stopUndo;
  if (u !== undefined && !(isObj(u) && isInt(u.rev) && isInt(u.at) && typeof u.wasRunning === 'boolean'))
    return (issues.field(where, 'stopUndo'), null);
  const active = o.stoppedAt === null;
  const segIssues = validateSegments(segments, { active, now: Number.MAX_SAFE_INTEGER });
  if (segIssues.length) return (issues.add({ ...segIssues[0]!, at: where }), null);
  const le = lastEnd(segments);
  if (!active && le !== null && (o.stoppedAt as number) < le) return (issues.add({ code: 'fileStopsEarly', at: where }), null);
  const rec: Omit<TimeEntry, 'startedAt' | 'open'> = {
    id: o.id as string,
    rev: o.rev as number,
    createdAt: o.createdAt as number,
    updatedAt: o.updatedAt as number,
    clientId: o.clientId,
    projectId: o.projectId as string | null,
    description: o.description,
    segments,
    stoppedAt: o.stoppedAt as number | null,
    billable: o.billable,
    rate: o.rate,
    rateSource: o.rateSource as RateSource,
  };
  if (o.invoiceId !== undefined) rec.invoiceId = o.invoiceId;
  if (isObj(u)) rec.stopUndo = { rev: u.rev as number, at: u.at as number, wasRunning: u.wasRunning as boolean };
  return buildEntryRecord(rec); // startedAt and open are recomputed, never trusted
}

function line(o: unknown, where: IssuePlace, issues: Issues): Line | null {
  if (!isObj(o) || !isStr(o.key) || !isStr(o.description)) return (issues.field(where, 'key, description'), null);
  if (o.kind === 'charge') {
    if (!isMoney(o.amount)) return (issues.field(where, 'amount'), null);
    return { kind: 'charge', key: o.key, description: o.description, amount: o.amount };
  }
  if (o.kind !== 'time') return (issues.field(where, 'kind'), null);
  if (!isIdArray(o.entryIds) || o.entryIds.length === 0) return (issues.field(where, 'entryIds'), null);
  const { trackedHundredths: t, hundredths: h, rate, amount, edited } = o;
  if (!isInt(t) || t < 0 || !isInt(h) || h < 0 || !isValidRate(rate) || !isInt(amount) || typeof edited !== 'boolean')
    return (issues.field(where, 'trackedHundredths, hundredths, rate, amount, edited'), null);
  if (amount !== amountFor(h, rate)) return (issues.add({ code: 'fileAmount', at: where }), null);
  return {
    kind: 'time',
    key: o.key,
    description: o.description,
    entryIds: [...(o.entryIds as string[])],
    trackedHundredths: t,
    hundredths: h,
    rate,
    amount,
    edited,
  };
}

const STATUSES: readonly InvoiceStatus[] = ['draft', 'issued', 'paid', 'void'];
const GROUPINGS: readonly Grouping[] = ['task', 'project', 'entry'];

function snapshot(o: unknown, where: IssuePlace, issues: Issues): InvoiceSnapshot | null {
  if (!isObj(o)) return (issues.field(where, 'snapshot'), null);
  const b = business(o.business, where, issues);
  const c = party(o.client, where, 'client', issues);
  if (!b || !c) return null;
  if (!isCurrencyCode(o.currency) || o.currencyDigits !== currencyDigits(o.currency))
    return (issues.field(where, 'currency, currencyDigits'), null);
  if (!isStr(o.locale) || (o.paper !== 'A4' && o.paper !== 'Letter') || !isInt(o.template))
    return (issues.field(where, 'locale, paper, template'), null);
  if (!isIdArray(o.entryIds)) return (issues.field(where, 'entryIds'), null);
  // Optional: an invoice issued before the app had languages carries no words of its own.
  const labels = o.labels === undefined ? undefined : isObj(o.labels) ? copyLabels(o.labels) : null;
  if (labels === null) return (issues.field(where, 'labels'), null);
  return {
    business: b,
    // (entryIds are compared with the lines by the caller)
    client: c,
    currency: o.currency,
    currencyDigits: o.currencyDigits,
    locale: o.locale,
    paper: o.paper,
    template: o.template,
    ...(labels && { labels }),
    entryIds: [...(o.entryIds as string[])],
  };
}

function invoice(o: unknown, i: number, issues: Issues): Invoice | null {
  let where: IssuePlace = { kind: 'invoice', id: i + 1 };
  if (!isObj(o) || !base(o, where, issues)) return null;
  if (isStr(o.number)) where = { kind: 'invoice', id: o.number };
  if (!isId(o.clientId) || !STATUSES.includes(o.status as InvoiceStatus) || !GROUPINGS.includes(o.grouping as Grouping))
    return (issues.field(where, 'clientId, status, grouping'), null);
  const status = o.status as InvoiceStatus;
  if (!isLocalDate(o.issueDate) || !isLocalDate(o.dueDate)) return (issues.field(where, 'issueDate, dueDate'), null);
  if (!(o.periodFrom === null || isLocalDate(o.periodFrom)) || !(o.periodTo === null || isLocalDate(o.periodTo)))
    return (issues.field(where, 'periodFrom, periodTo'), null);
  if (!isStr(o.notes)) return (issues.field(where, 'notes'), null);
  const d = discount(o.discount);
  const t = tax(o.tax);
  if (d === undefined || t === undefined) return (issues.field(where, 'discount, tax'), null);
  if (!Array.isArray(o.lines)) return (issues.field(where, 'lines'), null);
  const lines: Line[] = [];
  for (let k = 0; k < o.lines.length; k++) {
    const l = line(o.lines[k], { ...where, line: k + 1 }, issues);
    if (!l) return null;
    lines.push(l);
  }
  const checked = checkedTotals(lines, d, t);
  if (!checked.ok) return (issues.add({ ...checked.issue, at: where }), null);
  const totals = checked.totals;
  const ft = o.totals;
  if (
    !isObj(ft) ||
    ft.subtotal !== totals.subtotal ||
    ft.discount !== totals.discount ||
    ft.tax !== totals.tax ||
    ft.total !== totals.total
  )
    return (issues.add({ code: 'fileTotals', at: where }), null);
  const rec: Invoice = {
    id: o.id as string,
    rev: o.rev as number,
    createdAt: o.createdAt as number,
    updatedAt: o.updatedAt as number,
    clientId: o.clientId,
    status,
    issueDate: o.issueDate,
    dueDate: o.dueDate,
    periodFrom: o.periodFrom as string | null,
    periodTo: o.periodTo as string | null,
    grouping: o.grouping as Grouping,
    lines,
    discount: d,
    tax: t,
    notes: o.notes,
    totals,
  };
  if (status === 'draft') {
    if (o.number !== undefined || o.sequence !== undefined || o.snapshot !== undefined)
      return (issues.add({ code: 'fileDraftNumber', at: where }), null);
  } else {
    if (!isStr(o.number) || !o.number || !isInt(o.sequence) || o.sequence < 1 || o.sequence > MAX_SEQUENCE)
      return (issues.field(where, 'number, sequence'), null);
    const s = snapshot(o.snapshot, where, issues);
    if (!s) return null;
    const lineIds = lines.flatMap((l) => (l.kind === 'time' ? l.entryIds : []));
    if (!sameIdSet(s.entryIds, lineIds)) return (issues.add({ code: 'fileSnapshotEntries', at: where }), null);
    rec.number = o.number;
    rec.sequence = o.sequence;
    rec.snapshot = s;
  }
  if (status === 'paid') {
    if (!isLocalDate(o.paidOn)) return (issues.field(where, 'paidOn'), null);
    rec.paidOn = o.paidOn;
  } else if (o.paidOn !== undefined) return (issues.add({ code: 'filePaidOn', at: where }), null);
  if (o.voidedAt !== undefined) {
    if (status !== 'void' || !isInt(o.voidedAt)) return (issues.field(where, 'voidedAt'), null);
    rec.voidedAt = o.voidedAt;
  }
  if (o.replacedBy !== undefined) {
    if (!isId(o.replacedBy)) return (issues.field(where, 'replacedBy'), null);
    rec.replacedBy = o.replacedBy;
  }
  if (o.replaces !== undefined) {
    if (!isId(o.replaces)) return (issues.field(where, 'replaces'), null);
    rec.replaces = o.replaces;
  }
  return buildInvoiceRecord(rec);
}

function settings(o: unknown, issues: Issues): Settings | null {
  const where: IssuePlace = { kind: 'settings' };
  if (!isObj(o)) return (issues.add({ code: 'fileRow', at: where }), null);
  const b = business(o.business, where, issues);
  if (!b) return null;
  const dt = tax(o.defaultTax);
  const ok =
    isCurrencyCode(o.currency) &&
    isStr(o.locale) &&
    (o.paper === 'A4' || o.paper === 'Letter') &&
    isStr(o.invoicePrefix) &&
    isInt(o.invoicePadding) &&
    o.invoicePadding >= 0 &&
    o.invoicePadding <= 12 &&
    isInt(o.nextSequence) &&
    o.nextSequence >= 1 &&
    o.nextSequence <= MAX_SEQUENCE + 1 &&
    isInt(o.dueDays) &&
    o.dueDays >= 0 &&
    dt !== undefined &&
    isStr(o.defaultNotes) &&
    (o.weekStart === 0 || o.weekStart === 1 || o.weekStart === 6) &&
    (o.theme === 'system' || o.theme === 'light' || o.theme === 'dark') &&
    typeof o.showSeconds === 'boolean' &&
    typeof o.shortcuts === 'boolean';
  if (!ok) return (issues.add({ code: 'fileRow', at: where }), null);
  return {
    business: b,
    currency: o.currency as string,
    locale: o.locale as string,
    paper: o.paper as Settings['paper'],
    invoicePrefix: o.invoicePrefix as string,
    invoicePadding: o.invoicePadding as number,
    nextSequence: o.nextSequence as number,
    dueDays: o.dueDays as number,
    defaultTax: dt ?? null,
    defaultNotes: o.defaultNotes as string,
    weekStart: o.weekStart as Settings['weekStart'],
    theme: o.theme as Settings['theme'],
    showSeconds: o.showSeconds as boolean,
    shortcuts: o.shortcuts as boolean,
  };
}

/**
 * Every row is either rebuilt or reported with its position; nothing is dropped silently. An index loop,
 * because forEach skips the holes of a sparse array.
 */
function list<T>(
  v: unknown,
  name: string,
  row: 'client' | 'project' | 'entry' | 'invoice',
  issues: Issues,
  f: (o: unknown, i: number, issues: Issues) => T | null,
): T[] {
  if (!Array.isArray(v)) {
    issues.field(undefined, name);
    return [];
  }
  const out: T[] = [];
  for (let i = 0; i < v.length; i++) {
    if (!(i in v)) {
      issues.add({ code: 'fileRow', at: { kind: row, id: i + 1 } });
      continue;
    }
    const before = issues.count;
    const r = f(v[i], i, issues);
    if (r) out.push(r);
    else if (issues.count === before) issues.add({ code: 'fileRow', at: { kind: row, id: i + 1 } });
  }
  return out;
}

function uniqueIds(rows: readonly { id: string }[], issues: Issues): void {
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.id)) issues.add({ code: 'fileSameId', vars: { id: r.id } });
    seen.add(r.id);
  }
}

/**
 * Validates the data part of a backup and rebuilds every record: shapes, references, segments, unique
 * invoice numbers, and the claim invariant in both directions (every invoiceId points to a live invoice
 * that lists the entry; every live invoice's entries point back to it).
 */
export function validateBackupData(data: unknown): { ok: true; data: BackupData } | { ok: false; issues: Issue[] } {
  const issues = new Issues();
  if (!isObj(data)) return { ok: false, issues: [{ code: 'fileEmpty' }] };
  const clients = list(data.clients, 'clients', 'client', issues, client);
  const projects = list(data.projects, 'projects', 'project', issues, project);
  const entries = list(data.entries, 'entries', 'entry', issues, entry);
  const invoices = list(data.invoices, 'invoices', 'invoice', issues, invoice);
  const s = settings(data.settings, issues);
  if (!isInt(data.highestSequence) || data.highestSequence < 0 || data.highestSequence > MAX_SEQUENCE)
    issues.field(undefined, 'highestSequence');
  // Optional (files from before it existed load without it): every number ever issued where the file was made.
  let issuedNumbers: string[] | undefined;
  if (data.issuedNumbers !== undefined) {
    const v = data.issuedNumbers;
    if (!isIdArray(v)) issues.field(undefined, 'issuedNumbers');
    else issuedNumbers = [...new Set(v)];
  }
  if (issues.count || !s) return { ok: false, issues: issues.list };

  uniqueIds(clients, issues);
  uniqueIds(projects, issues);
  uniqueIds(entries, issues);
  uniqueIds(invoices, issues);

  const clientIds = new Set(clients.map((c) => c.id));
  const projectsById = new Map(projects.map((p) => [p.id, p]));
  const invoicesById = new Map(invoices.map((i) => [i.id, i]));
  const entriesById = new Map(entries.map((e) => [e.id, e]));

  for (const p of projects) if (!clientIds.has(p.clientId)) issues.add({ code: 'fileClientGone', at: { kind: 'project', id: p.name } });
  for (const e of entries) {
    const at: IssuePlace = { kind: 'entry', id: e.id };
    if (!clientIds.has(e.clientId)) issues.add({ code: 'fileClientGone', at });
    if (e.projectId !== null) {
      const p = projectsById.get(e.projectId);
      if (!p) issues.add({ code: 'fileProjectGone', at });
      else if (p.clientId !== e.clientId) issues.add({ code: 'fileProjectElsewhere', at });
    }
  }

  const numbers = new Set<string>();
  const sequences = new Set<number>();
  let maxSeq = 0;
  for (const inv of invoices) {
    const at: IssuePlace = { kind: 'invoice', id: inv.number ?? inv.id };
    if (!clientIds.has(inv.clientId)) issues.add({ code: 'fileClientGone', at });
    if (inv.number !== undefined) {
      if (numbers.has(inv.number)) issues.add({ code: 'fileSameNumber', vars: { number: inv.number } });
      numbers.add(inv.number);
    }
    if (inv.sequence !== undefined) {
      if (sequences.has(inv.sequence)) issues.add({ code: 'fileSameSequence', vars: { sequence: inv.sequence } });
      sequences.add(inv.sequence);
      maxSeq = Math.max(maxSeq, inv.sequence);
    }
    // Replacement links are informational: a dangling one is dropped rather than blocking a restore.
    if (inv.replacedBy !== undefined && !invoicesById.has(inv.replacedBy)) delete inv.replacedBy;
    if (inv.replaces !== undefined && !invoicesById.has(inv.replaces)) delete inv.replaces;
    if (inv.status !== 'void') {
      const listed = new Set<string>();
      for (const l of inv.lines) {
        if (l.kind !== 'time') continue;
        for (const id of l.entryIds) {
          if (listed.has(id)) issues.add({ code: 'fileEntryTwice', vars: { id }, at });
          listed.add(id);
          const e = entriesById.get(id);
          if (!e) issues.add({ code: 'fileEntryGone', vars: { id }, at });
          else if (e.invoiceId !== inv.id) issues.add({ code: 'fileEntryUnlinked', vars: { id }, at });
        }
      }
    }
  }
  for (const e of entries) {
    if (e.invoiceId === undefined) continue;
    const at: IssuePlace = { kind: 'entry', id: e.id };
    const inv = invoicesById.get(e.invoiceId);
    if (!inv) issues.add({ code: 'fileInvoiceGone', at });
    else if (inv.status === 'void') issues.add({ code: 'fileInvoiceVoid', at });
    else if (inv.clientId !== e.clientId) issues.add({ code: 'fileInvoiceElsewhere', at });
    else if (e.stoppedAt === null) issues.add({ code: 'fileInvoiceActive', at });
    else if (!inv.lines.some((l) => l.kind === 'time' && l.entryIds.includes(e.id)))
      issues.add({ code: 'fileInvoiceUnlisted', at });
  }
  if (issuedNumbers) {
    const registered = new Set(issuedNumbers);
    for (const n of numbers) if (!registered.has(n)) issues.add({ code: 'fileNumberUnlisted', at: { kind: 'invoice', id: n } });
  }
  if (issues.count) return { ok: false, issues: issues.list };
  const out: BackupData = {
    clients,
    projects,
    entries,
    invoices,
    settings: s,
    highestSequence: Math.max(data.highestSequence as number, maxSeq),
  };
  if (issuedNumbers) out.issuedNumbers = issuedNumbers;
  return { ok: true, data: out };
}

/** Parses a backup file's text and validates it without writing anything. */
export function parseBackup(json: string): { ok: true; file: BackupFile } | { ok: false; issues: Issue[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, issues: [{ code: 'fileNotJson' }] };
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, issues: [{ code: 'fileNotBackup' }] };
  if (raw.version !== BACKUP_VERSION)
    return { ok: false, issues: [{ code: 'fileVersion', vars: { version: String(raw.version) } }] };
  if (!isInt(raw.exportedAt)) return { ok: false, issues: [{ code: 'fileField', vars: { fields: 'exportedAt' } }] };
  const v = validateBackupData(raw.data);
  if (!v.ok) return v;
  return {
    ok: true,
    file: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: raw.exportedAt, app: isStr(raw.app) ? raw.app : '', data: v.data },
  };
}

/** What a restore of `file` over the current data would do. */
export function buildPreview(
  file: BackupFile,
  current: {
    invoices: readonly Invoice[];
    clients: readonly Client[];
    highestSequence: number;
    changeCount: number;
    generation: string;
  },
): BackupPreview {
  const d = file.data;
  let last: Invoice | null = null;
  for (const inv of d.invoices) if (inv.sequence !== undefined && (!last || inv.sequence > (last.sequence ?? 0))) last = inv;
  const fileNumbers = new Set(d.invoices.map((i) => i.number).filter((n): n is string => n !== undefined));
  const clientNames = new Map(current.clients.map((c) => [c.id, c.name]));
  const later = current.invoices
    .filter((i) => i.number !== undefined && !fileNumbers.has(i.number))
    .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    .map((i) => ({
      number: i.number as string,
      issueDate: i.issueDate,
      clientName: i.snapshot?.client.name ?? clientNames.get(i.clientId) ?? '',
    }));
  return {
    exportedAt: file.exportedAt,
    app: file.app,
    counts: {
      clients: d.clients.length,
      projects: d.projects.length,
      entries: d.entries.length,
      invoices: d.invoices.length,
      activeTimers: d.entries.filter((e) => e.stoppedAt === null).length,
    },
    lastInvoiceNumber: last?.number ?? null,
    lastInvoiceDate: last?.issueDate ?? null,
    laterInvoices: later,
    nextSequenceAfterRestore: nextInvoiceSequence(
      d.settings.nextSequence,
      Math.max(current.highestSequence, d.highestSequence),
    ),
    generation: current.generation,
    changeCount: current.changeCount,
  };
}
