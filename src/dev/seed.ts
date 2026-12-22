/*
  Demonstration data for screenshots and manual testing: `/?db=demo`. Everything here is fictional.
  It goes through the real repository, so the demo database obeys every rule a real one does.
*/
import { openRepo } from '$lib/db/repo';
import { addDays, toLocalDate, wallClockToMs } from '$lib/domain/dates';
import { englishInvoice } from '$lib/domain/labels';
import type { Id, LocalDate, Result } from '$lib/domain/types';

function must<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`seed: ${JSON.stringify(r.error)}`);
  return r.value;
}

/** Small deterministic generator, so the demo looks the same on every machine. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const id = (): Id => crypto.randomUUID();
const at = (date: LocalDate, minutes: number): number => {
  const r = wallClockToMs(date, minutes);
  if (!r.ok) throw new Error('seed: bad time');
  return r.ms;
};

export async function seedIfEmpty(dbName: string): Promise<void> {
  const repo = await openRepo({ name: dbName, channel: null, language: 'en-US', invoiceLanguage: () => englishInvoice('en-US') });
  try {
    if ((await repo.listClients()).length) return;
    const now = Date.now();
    const today = toLocalDate(now);
    const rand = rng(20261214);

    must(
      await repo.saveSettings({
        currency: 'USD',
        locale: 'en-US',
        paper: 'Letter',
        dueDays: 14,
        business: {
          name: 'Mara Lindqvist',
          contactName: 'Design & Development',
          email: 'mara@lindqvist.example',
          address: '48 Harbour Lane\nPortland, OR 97209',
          paymentInstructions: 'Bank transfer to Lindqvist Studio\nRouting 000000000 · Account 000000000\nPlease quote the invoice number.',
          taxId: '',
        },
      }),
    );

    const clientDefs = [
      { name: 'Halden & Co', rate: 9500, color: 0, contact: 'Priya Raman', email: 'accounts@halden.example', address: '200 Mill Street\nSeattle, WA 98101', projects: ['Website redesign', 'Backend API'] },
      { name: 'Otter Labs', rate: 11000, color: 2, contact: 'Jonas Weber', email: 'billing@otterlabs.example', address: '15 Canal Row\nAustin, TX 78701', projects: ['API maintenance', 'Mobile app'] },
      { name: 'Brightwater Clinic', rate: 8500, color: 5, contact: 'Dr. Ana Sousa', email: 'office@brightwater.example', address: '9 Orchard Road\nBoise, ID 83702', projects: ['Booking app', 'Newsletter'] },
      { name: 'Fennel Press', rate: 7000, color: 4, contact: 'Tom Okafor', email: 'tom@fennelpress.example', address: '3 Printers Yard\nProvidence, RI 02903', projects: ['Catalogue layout', 'Author site'] },
    ];
    const notes: Record<string, string[]> = {
      'Website redesign': ['Homepage copy pass', 'Navigation prototype', 'Design review call', 'Responsive fixes'],
      'Backend API': ['Review pull request', 'Auth endpoints', 'Rate-limit bug', 'Deploy and smoke test'],
      'API maintenance': ['Rate-limit bug', 'Log review', 'Dependency updates', 'Incident follow-up'],
      'Mobile app': ['Onboarding screens', 'Push notifications', 'TestFlight build'],
      'Booking app': ['Fix calendar sync', 'Reminder emails', 'Staff rota view'],
      Newsletter: ['December issue', 'Template tidy-up'],
      'Catalogue layout': ['Spring catalogue proofs', 'Cover options', 'Index pages'],
      'Author site': ['Launch page', 'Reading list'],
    };

    const clients: { id: Id; projects: { id: Id; name: string }[] }[] = [];
    for (const def of clientDefs) {
      const c = must(await repo.saveClient({ id: id(), name: def.name, rate: def.rate, color: def.color, contactName: def.contact, email: def.email, address: def.address }, null));
      const projects: { id: Id; name: string }[] = [];
      for (const name of def.projects) projects.push({ id: must(await repo.saveProject({ id: id(), clientId: c.id, name }, null)).id, name });
      clients.push({ id: c.id, projects });
    }

    // Five weeks of weekday work, two to four entries a day, none overlapping the live timers.
    for (let back = 38; back >= 1; back--) {
      const day = addDays(today, -back);
      const dow = new Date(at(day, 720)).getDay();
      if (dow === 0 || dow === 6) continue;
      let cursor = 8 * 60 + 30 + Math.floor(rand() * 4) * 15;
      const count = 2 + Math.floor(rand() * 3);
      for (let i = 0; i < count; i++) {
        const c = clients[Math.floor(rand() * clients.length)]!;
        const p = c.projects[Math.floor(rand() * c.projects.length)]!;
        const list = notes[p.name]!;
        const length = 25 + Math.floor(rand() * 9) * 15 + Math.floor(rand() * 11);
        const start = at(day, cursor) + Math.floor(rand() * 50) * 1000;
        const end = start + length * 60000 + Math.floor(rand() * 59) * 1000;
        must(await repo.createManualEntry({ id: id(), clientId: c.id, projectId: p.id, description: list[Math.floor(rand() * list.length)]!, start, end }));
        cursor += length + 10 + Math.floor(rand() * 4) * 15;
      }
    }
    // One finished entry earlier today, so "Today" is more than the live timers.
    const fennel = clients[3]!;
    must(await repo.createManualEntry({ id: id(), clientId: fennel.id, projectId: fennel.projects[1]!.id, description: 'Reading list', start: now - 5 * 3600e3, end: now - 5 * 3600e3 + 50 * 60e3 }));

    // Invoices in every state.
    const firstOfMonth = `${today.slice(0, 8)}01`;
    const lastMonthEnd = addDays(firstOfMonth, -1);
    const lastMonthStart = `${lastMonthEnd.slice(0, 8)}01`;
    const draftFor = async (clientIndex: number, range?: { from: LocalDate; to: LocalDate }) => {
      const c = clients[clientIndex]!;
      const el = await repo.eligibleEntries(c.id, range);
      const entryIds = (range ? el.inRange : [...el.inRange, ...el.outsideRange]).map((e) => e.id);
      if (!entryIds.length) return null;
      return must(await repo.createDraft({ id: id(), clientId: c.id, entryIds, grouping: 'task' }));
    };

    const paid = await draftFor(0, { from: lastMonthStart, to: lastMonthEnd });
    if (paid) {
      const d = must(await repo.updateDraft(paid.id, paid.rev, { issueDate: firstOfMonth, dueDate: addDays(firstOfMonth, 14) }));
      const issued = must(await repo.issueInvoice(d.id, d.rev));
      must(await repo.markPaid(issued.id, issued.rev, addDays(firstOfMonth, 6)));
    }
    const overdue = await draftFor(1, { from: lastMonthStart, to: lastMonthEnd });
    if (overdue) {
      const d = must(await repo.updateDraft(overdue.id, overdue.rev, { issueDate: addDays(today, -24), dueDate: addDays(today, -10) }));
      must(await repo.issueInvoice(d.id, d.rev));
    }
    const open = await draftFor(3, { from: lastMonthStart, to: lastMonthEnd });
    if (open) {
      const d = must(await repo.updateDraft(open.id, open.rev, { issueDate: addDays(today, -5), dueDate: addDays(today, 9) }));
      must(await repo.issueInvoice(d.id, d.rev));
    }
    await draftFor(2, { from: lastMonthStart, to: lastMonthEnd });

    // Four timers, one of them paused.
    const start = async (clientIndex: number, projectIndex: number, description: string, minutesAgo: number): Promise<Id> => {
      const c = clients[clientIndex]!;
      const e = must(await repo.startTimer({ id: id(), clientId: c.id, projectId: c.projects[projectIndex]!.id, description, at: now - minutesAgo * 60000 - 7000 }));
      return e.id;
    };
    await start(3, 0, 'Spring catalogue proofs', 169);
    const otter = await start(1, 0, 'Rate-limit bug', 126);
    must(await repo.pauseTimer(otter, 1, now - 90 * 60000 + 5000)); // rev 1: just started
    await start(0, 0, 'Homepage copy pass', 102);
    await start(2, 0, '', 23);

    // Count the demonstration data as backed up two days ago, so the backup reminder stays out of screenshots.
    const { changeCount, generation } = await repo.exportBackup();
    must(await repo.markBackedUp(changeCount, generation, now - 2 * 86_400_000));
  } finally {
    repo.close();
  }
}
