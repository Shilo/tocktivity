// Every record and DTO type of the data layer. See docs/architecture/data-layer-spec.md.

export type Id = string; // crypto.randomUUID()
export type Ms = number; // UTC epoch milliseconds
export type Minor = number; // integer minor currency units
export type LocalDate = string; // 'YYYY-MM-DD', a calendar date with no zone
export type Rev = number;

export interface Base {
  id: Id;
  rev: Rev;
  createdAt: Ms;
  updatedAt: Ms;
}

export interface Client extends Base {
  name: string;
  contactName: string;
  email: string;
  address: string;
  notes: string;
  rate: Minor | null;
  color: number; // index into the client palette
  archived: boolean;
}

export interface Project extends Base {
  clientId: Id;
  name: string;
  rate: Minor | null;
  archived: boolean;
}

export interface Segment {
  start: Ms;
  end: Ms | null;
}

export type RateSource = 'project' | 'client' | 'manual' | 'none';

export interface TimeEntry extends Base {
  clientId: Id;
  projectId: Id | null;
  description: string;
  /** Ordered, non-overlapping, end >= start, only the last may be open. */
  segments: Segment[];
  /** = segments[0].start (indexed copy, repo-maintained). */
  startedAt: Ms;
  /** null = active (running or paused). */
  stoppedAt: Ms | null;
  /** Present only while stoppedAt === null (sparse index, repo-maintained). */
  open?: 1;
  billable: boolean;
  rate: Minor | null;
  rateSource: RateSource;
  /** Present only while claimed by a draft or an issued/paid invoice. */
  invoiceId?: Id;
  /**
   * Written by stopTimer so the stop can be undone: the rev the stop produced, the repository time of
   * the stop, and whether the timer was running. Valid only while rev === stopUndo.rev (any later
   * write drops it).
   */
  stopUndo?: { rev: Rev; at: Ms; wasRunning: boolean };
}

/** task = project + description + rate; project = project + rate; entry = one line per entry. */
export type Grouping = 'task' | 'project' | 'entry';

export interface TimeLine {
  kind: 'time';
  key: string;
  description: string;
  entryIds: Id[];
  /** Hours × 100 from the entries. */
  trackedHundredths: number;
  /** Hours × 100 billed; equals tracked unless edited. */
  hundredths: number;
  rate: Minor;
  amount: Minor;
  /** True when the description or the hours differ from what the entries produce. */
  edited: boolean;
}

export interface ChargeLine {
  kind: 'charge';
  key: string;
  description: string;
  amount: Minor; // >= 0
}

export type Line = TimeLine | ChargeLine;

export type Discount = { kind: 'percent'; bps: number } | { kind: 'fixed'; amount: Minor };

export interface Tax {
  label: string;
  bps: number;
}

export interface Party {
  name: string;
  contactName: string;
  email: string;
  address: string;
}

export type BusinessParty = Party & { paymentInstructions: string; taxId: string };

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'void';

export interface Totals {
  subtotal: Minor;
  discount: Minor;
  tax: Minor;
  total: Minor;
}

export type Paper = 'A4' | 'Letter';

/**
 * Every word printed on an invoice, in the language it was written in. `page` holds the places {page} and
 * {count}. The three column names are always hours, an hourly rate and an amount, never a quantity or a price.
 */
export interface InvoiceLabels {
  title: string;
  number: string;
  issueDate: string;
  dueDate: string;
  period: string;
  from: string;
  billTo: string;
  description: string;
  hours: string;
  rate: string;
  amount: string;
  subtotal: string;
  discount: string;
  /** Used when the tax has no name of its own. */
  tax: string;
  total: string;
  amountDue: string;
  paymentInstructions: string;
  notes: string;
  taxId: string;
  paidOn: string;
  void: string;
  draft: string;
  page: string;
}

/** The language an invoice is written in: its words, its number and date formats, and the text of an unnamed line. */
export interface InvoiceLanguage {
  locale: string;
  labels: InvoiceLabels;
  fallbackDescription: string;
}

export interface InvoiceSnapshot {
  business: BusinessParty;
  client: Party;
  currency: string;
  currencyDigits: number;
  locale: string;
  paper: Paper;
  template: number;
  /** The printed words. Invoices issued before the app had languages have none and print in English. */
  labels?: InvoiceLabels;
  /** Provenance, kept after void. */
  entryIds: Id[];
}

export interface Invoice extends Base {
  clientId: Id;
  status: InvoiceStatus;
  /** Present from issue onwards (drafts omit it: '' would collide in the unique index). */
  number?: string;
  sequence?: number;
  issueDate: LocalDate;
  dueDate: LocalDate;
  paidOn?: LocalDate;
  voidedAt?: Ms;
  /** Derived from the entries' local start days; frozen at issue. */
  periodFrom: LocalDate | null;
  periodTo: LocalDate | null;
  grouping: Grouping;
  lines: Line[];
  discount: Discount | null;
  tax: Tax | null;
  notes: string;
  totals: Totals;
  /** Frozen at issue; drafts have none and are rendered from live settings and client. */
  snapshot?: InvoiceSnapshot;
  replacedBy?: Id;
  replaces?: Id;
}

export type WeekStart = 0 | 1 | 6;

export interface Settings {
  business: BusinessParty;
  currency: string;
  locale: string;
  paper: Paper;
  invoicePrefix: string;
  invoicePadding: number;
  nextSequence: number;
  dueDays: number;
  defaultTax: Tax | null;
  defaultNotes: string;
  weekStart: WeekStart;
  theme: 'system' | 'light' | 'dark';
  showSeconds: boolean;
  shortcuts: boolean;
}

// ---------------------------------------------------------------------------
// Results and errors

/**
 * What is wrong, by name and values. The data layer has no words of its own: the interface says each one in the
 * language shown (locale key `issue.<code>`), and the type keeps the two in step.
 */
export type IssueCode =
  // Something only a fault in the app can cause; `detail` says it in English, for a bug report.
  | 'internal'
  | 'tooLarge'
  // Clients, projects and rates
  | 'clientGone'
  | 'projectGone'
  | 'projectElsewhere'
  | 'clientName'
  | 'projectName'
  | 'rate'
  | 'clientInUse'
  | 'projectInUse'
  // Timers and entries
  | 'resumeStopped'
  | 'undoOnlyStop'
  | 'undoTooOld'
  | 'discardStopped'
  | 'spanNone'
  | 'spanInvalid'
  | 'spanOpenEarlier'
  | 'spanOpenStopped'
  | 'spanBackwards'
  | 'spanEndsLater'
  | 'spanStartsLater'
  | 'spanOverlap'
  | 'spanKeepOpen'
  | 'spanNoOpen'
  | 'timeInvalid'
  | 'startSkipped'
  | 'endSkipped'
  // Settings
  | 'prefix'
  | 'terms'
  | 'tax'
  | 'currency'
  | 'currencyLocked'
  | 'clientRateTooLarge'
  | 'projectRateTooLarge'
  | 'entryRateTooLarge'
  | 'nextNumberWhole'
  | 'nextNumberMax'
  | 'nextNumberUsed'
  // Invoices
  | 'unrated'
  | 'draftOnly'
  | 'invoiceTooLarge'
  | 'notOnDraft'
  | 'invoiceDate'
  | 'dueDate'
  | 'dueBeforeIssue'
  | 'discount'
  | 'lineDescription'
  | 'lineHours'
  | 'chargeDescription'
  | 'chargeAmount'
  | 'chargeTooLarge'
  | 'businessName'
  | 'noLines'
  | 'draftMismatch'
  | 'draftNotBillable'
  | 'numbersUsedUp'
  | 'numberTaken'
  | 'payIssuedOnly'
  | 'payDate'
  | 'notPaid'
  | 'voidPaid'
  | 'voidIssuedOnly'
  // Backups
  | 'backupOutdated'
  | 'fileNotJson'
  | 'fileNotBackup'
  | 'fileVersion'
  | 'fileEmpty'
  | 'fileField'
  | 'fileRow'
  | 'fileStopsEarly'
  | 'fileAmount'
  | 'fileTotals'
  | 'fileDraftNumber'
  | 'fileSnapshotEntries'
  | 'filePaidOn'
  | 'fileClientGone'
  | 'fileProjectGone'
  | 'fileProjectElsewhere'
  | 'fileSameId'
  | 'fileSameNumber'
  | 'fileSameSequence'
  | 'fileEntryTwice'
  | 'fileEntryGone'
  | 'fileEntryUnlinked'
  | 'fileInvoiceGone'
  | 'fileInvoiceVoid'
  | 'fileInvoiceElsewhere'
  | 'fileInvoiceActive'
  | 'fileInvoiceUnlisted'
  | 'fileNumberUnlisted'
  | 'fileMore';

/** The record of a backup file an issue is about: by position while it is read, by name or id once it is known. */
export interface IssuePlace {
  kind: 'client' | 'project' | 'entry' | 'invoice' | 'settings';
  id?: string | number;
  /** The invoice line, from 1. */
  line?: number;
}

export interface Issue {
  code: IssueCode;
  vars?: Record<string, string | number>;
  at?: IssuePlace;
}

/** Why an entry cannot go on an invoice. */
export type IneligibleReason = 'otherClient' | 'invoiced' | 'active' | 'notBillable' | 'noTime' | 'gone';

export type Err =
  | { code: 'stale'; current: unknown } // rev or state mismatch: the form keeps its input
  | { code: 'locked'; invoiceId: Id } // claimed entry
  /** `reasons` counts the refused entries by why each was refused. */
  | { code: 'ineligible'; entryIds: Id[]; reasons: Partial<Record<IneligibleReason, number>> }
  | { code: 'invalid'; issues: Issue[] }
  | { code: 'not-found' }
  | { code: 'generation' } // a restore happened in another tab: reload
  | { code: 'storage'; cause: unknown };

export type Result<T> = { ok: true; value: T } | { ok: false; error: Err };
export type R<T> = Promise<Result<T>>;

// ---------------------------------------------------------------------------
// Inputs

export interface StartTimerInput {
  id: Id;
  clientId: Id;
  projectId: Id | null;
  description?: string;
  at: Ms;
}

export interface ManualEntryInput {
  id: Id;
  clientId: Id;
  projectId: Id | null;
  description?: string;
  start: Ms;
  end: Ms;
  billable?: boolean;
  /** undefined = resolve from project/client; a number or null = set by hand. */
  rate?: Minor | null;
}

export interface EntryPatch {
  description?: string;
  clientId?: Id;
  projectId?: Id | null;
  billable?: boolean;
  /** Setting it (even to null) makes rateSource 'manual'. */
  rate?: Minor | null;
  segments?: Segment[];
}

export interface EntryQuery {
  /** Local start day range, inclusive on both ends (D11). */
  from?: LocalDate;
  to?: LocalDate;
  clientId?: Id;
  projectId?: Id;
  /** Case-insensitive substring of the description. */
  text?: string;
  invoiced?: boolean;
  billable?: boolean;
}

export interface ClientInput {
  id: Id;
  name: string;
  contactName?: string;
  email?: string;
  address?: string;
  notes?: string;
  rate?: Minor | null;
  color?: number;
}

export interface ProjectInput {
  id: Id;
  clientId: Id;
  name: string;
  rate?: Minor | null;
}

export interface DateRange {
  from: LocalDate;
  to: LocalDate; // inclusive
}

export interface CreateDraftInput {
  id: Id;
  clientId: Id;
  entryIds: Id[];
  grouping: Grouping;
  /** Used for entries with no rate when neither project nor client has a default. */
  fallbackRate?: Minor;
}

export interface LineEdit {
  key: string;
  /** New description; ignored when reset is true. */
  description?: string;
  /** New billed hours × 100; null resets to the tracked figure. */
  hundredths?: number | null;
  /** Drop every edit of this line. */
  reset?: boolean;
}

export interface ChargeInput {
  key?: string;
  description: string;
  amount: Minor;
}

export interface DraftPatch {
  issueDate?: LocalDate;
  dueDate?: LocalDate;
  tax?: Tax | null;
  discount?: Discount | null;
  notes?: string;
  /** Changing the grouping regenerates the time lines and drops their edits. */
  grouping?: Grouping;
  lineEdits?: LineEdit[];
  /** Replaces every charge line. */
  charges?: ChargeInput[];
}

export type VoidMode = 'release' | 'write-off' | { replacementDraftId: Id };

export type SettingsPatch = Partial<Omit<Settings, 'nextSequence' | 'business'>> & {
  business?: Partial<BusinessParty>;
};

export interface Pairing {
  clientId: Id;
  projectId: Id | null;
  lastStartedAt: Ms;
}

export interface BackupStatus {
  lastBackupAt: Ms | null;
  changesSince: number;
  changeCount: number;
  persisted: boolean | null;
}

// ---------------------------------------------------------------------------
// Invoice document: every label and number already formatted; renderers do no arithmetic.

export interface DocParty {
  name: string;
  contactName: string;
  email: string;
  addressLines: string[];
}

export interface DocLine {
  kind: 'time' | 'charge';
  description: string;
  /** Two decimals, e.g. "0.57"; "—" for a charge line. */
  hours: string;
  /** Currency per hour; "—" for a charge line. */
  rate: string;
  amount: string;
  /** Drafts only, when the billed hours were edited: the tracked hours. */
  trackedHours: string | null;
}

export interface InvoiceDocument {
  template: number;
  paper: Paper;
  locale: string;
  currency: string;
  status: InvoiceStatus;
  isDraft: boolean;
  /** null for drafts. */
  number: string | null;
  labels: InvoiceLabels;
  issueDate: string;
  dueDate: string;
  period: string | null;
  paidOn: string | null;
  from: DocParty & { taxId: string };
  billTo: DocParty;
  lines: DocLine[];
  subtotal: string;
  discount: { label: string; amount: string } | null;
  tax: { label: string; amount: string } | null;
  total: string;
  paymentInstructions: string[];
  notes: string[];
}

export interface LiveInvoiceContext {
  settings: Settings;
  client: Party;
  language: InvoiceLanguage;
}

// ---------------------------------------------------------------------------
// Backup

export interface BackupData {
  clients: Client[];
  projects: Project[];
  entries: TimeEntry[];
  invoices: Invoice[];
  settings: Settings;
  highestSequence: number;
  /** Every invoice number ever issued here, kept across restores. Optional: older files lack it. */
  issuedNumbers?: string[];
}

export interface BackupFile {
  format: 'tocktivity-backup';
  version: 1;
  exportedAt: Ms;
  app: string;
  data: BackupData;
}

export interface BackupPreview {
  exportedAt: Ms;
  app: string;
  counts: { clients: number; projects: number; entries: number; invoices: number; activeTimers: number };
  /** Number of the invoice with the highest sequence in the file, or null. */
  lastInvoiceNumber: string | null;
  lastInvoiceDate: LocalDate | null;
  /** Invoices in the current data whose numbers the file does not contain. */
  laterInvoices: { number: string; issueDate: LocalDate; clientName: string }[];
  /** The counter after restore: max(file, highest ever issued here + 1). */
  nextSequenceAfterRestore: number;
  /** The state the preview was taken against; restoreBackup refuses if either has moved since. */
  generation: string;
  changeCount: number;
}

/** What exportBackup saw, to be handed back to markBackedUp once the file is saved. */
export interface BackupExport {
  file: BackupFile;
  changeCount: number;
  generation: string;
}
