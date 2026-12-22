/*
  A large fictional data set for performance measurements: `/?db=perf-<entries>-<timers>`, for example
  `perf-10000-50`. Development and `--mode demo` builds only. Clients, projects and timers go through the
  repository; the finished entries are written in one transaction because ten thousand separate durable
  writes would take minutes.
*/
import { openDB } from 'idb';
import { openRepo } from '$lib/db/repo';
import { englishInvoice } from '$lib/domain/labels';
import type { Id, Result, TimeEntry } from '$lib/domain/types';

function must<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`perf seed: ${JSON.stringify(r.error)}`);
  return r.value;
}

export async function seedPerf(dbName: string): Promise<void> {
  const [, entriesText, timersText] = dbName.split('-');
  const entryCount = Number(entriesText) || 10_000;
  const timerCount = Number(timersText) || 0;
  const repo = await openRepo({ name: dbName, channel: null, language: 'en-US', invoiceLanguage: () => englishInvoice('en-US') });
  const pairs: { clientId: Id; projectId: Id; rate: number }[] = [];
  try {
    if ((await repo.listClients()).length) return;
    must(await repo.saveSettings({ business: { name: 'Performance Test', contactName: '', email: '', address: '', paymentInstructions: '', taxId: '' } }));
    for (let c = 0; c < 12; c++) {
      const clientId = crypto.randomUUID();
      const rate = 6000 + c * 500;
      must(await repo.saveClient({ id: clientId, name: `Client ${String(c + 1).padStart(2, '0')}`, color: c % 8, rate }, null));
      for (let p = 0; p < 3; p++) {
        const projectId = crypto.randomUUID();
        must(await repo.saveProject({ id: projectId, clientId, name: `Project ${c + 1}.${p + 1}` }, null));
        pairs.push({ clientId, projectId, rate });
      }
    }
    const now = Date.now();
    for (let t = 0; t < timerCount; t++) {
      const pair = pairs[t % pairs.length]!;
      must(await repo.startTimer({ id: crypto.randomUUID(), clientId: pair.clientId, projectId: pair.projectId, description: `Task ${t + 1}`, at: now - (t + 1) * 61_000 }));
    }
  } finally {
    repo.close();
  }

  // Finished entries: about eight a day going back from yesterday, 20 to 110 minutes each.
  const db = await openDB(dbName);
  try {
    const tx = db.transaction('entries', 'readwrite');
    const dayMs = 86_400_000;
    const base = new Date();
    base.setHours(8, 0, 0, 0);
    for (let i = 0; i < entryCount; i++) {
      const pair = pairs[(i * 7) % pairs.length]!;
      const start = base.getTime() - (Math.floor(i / 8) + 1) * dayMs + (i % 8) * 70 * 60_000;
      const end = start + (20 + ((i * 37) % 90)) * 60_000 + ((i * 13) % 60) * 1000;
      const entry: TimeEntry = {
        id: crypto.randomUUID(),
        rev: 1,
        createdAt: end,
        updatedAt: end,
        clientId: pair.clientId,
        projectId: pair.projectId,
        description: `Work item ${(i % 40) + 1}`,
        segments: [{ start, end }],
        startedAt: start,
        stoppedAt: end,
        billable: true,
        rate: pair.rate,
        rateSource: 'client',
      };
      void tx.store.put(entry);
    }
    await tx.done;
  } finally {
    db.close();
  }
}
