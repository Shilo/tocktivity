/** Demonstration data for the design gallery. Fictional freelancer and clients. */
import type { TimerView } from '../components/TimerRow.svelte';
import type { RecentChip } from '../components/TimerBoard.svelte';
import type { NamedClient, NamedProject, Pairing } from '$lib/ui/suggest';

export const NOW = new Date(2026, 11, 14, 11, 54, 7).getTime();
const at = (h: number, m: number): number => new Date(2026, 11, 14, h, m, 0).getTime();
const dur = (h: number, m: number, s: number): number => ((h * 60 + m) * 60 + s) * 1000;

export const clients: NamedClient[] = [
  { id: 'c1', name: 'Halden & Co', color: 0, archived: false },
  { id: 'c2', name: 'Otter Labs', color: 2, archived: false },
  { id: 'c3', name: 'Brightwater Clinic', color: 5, archived: false },
  { id: 'c4', name: 'Fennel Press', color: 4, archived: false },
  { id: 'c5', name: 'Northlight Architecture & Interiors Partnership', color: 6, archived: false },
];
export const projects: NamedProject[] = [
  { id: 'p1', clientId: 'c1', name: 'Website redesign', archived: false },
  { id: 'p2', clientId: 'c1', name: 'Backend API', archived: false },
  { id: 'p3', clientId: 'c2', name: 'API maintenance', archived: false },
  { id: 'p4', clientId: 'c2', name: 'Mobile app', archived: false },
  { id: 'p5', clientId: 'c3', name: 'Booking app', archived: false },
  { id: 'p6', clientId: 'c3', name: 'Newsletter', archived: false },
  { id: 'p7', clientId: 'c4', name: 'Catalogue layout', archived: false },
  { id: 'p8', clientId: 'c4', name: 'Author site', archived: false },
  { id: 'p9', clientId: 'c5', name: 'Competition entry boards', archived: false },
];
export const recents: Pairing[] = [
  { clientId: 'c1', projectId: 'p1' },
  { clientId: 'c2', projectId: 'p3' },
  { clientId: 'c3', projectId: 'p5' },
  { clientId: 'c4', projectId: 'p7' },
  { clientId: 'c1', projectId: 'p2' },
  { clientId: 'c2', projectId: 'p4' },
];

function t(id: string, c: string, p: string | null, description: string, elapsed: number, running: boolean, startedAt: number, longRun = false): TimerView {
  const client = clients.find((x) => x.id === c)!;
  const project = projects.find((x) => x.id === p);
  return { id, clientName: client.name, color: client.color, projectName: project?.name ?? '', description, elapsed, running, startedAt, longRun, busy: false };
}

const all: TimerView[] = [
  t('t1', 'c3', 'p5', '', dur(0, 23, 40), true, at(11, 30)),
  t('t2', 'c1', 'p1', 'Homepage copy pass', dur(1, 42, 7), true, at(10, 12)),
  t('t3', 'c2', 'p3', 'Rate-limit bug', dur(0, 36, 12), false, at(9, 48)),
  t('t4', 'c4', 'p7', 'Spring catalogue proofs', dur(2, 49, 7), true, at(9, 5)),
  t('t5', 'c1', 'p2', 'Review pull request', dur(0, 12, 55), false, at(8, 50)),
  t('t6', 'c2', 'p4', 'Onboarding screens', dur(1, 5, 31), true, at(8, 41)),
  t('t7', 'c3', 'p6', '', dur(0, 8, 2), false, at(8, 30)),
  t('t8', 'c4', 'p8', 'Call with the author about the launch page and reading list', dur(0, 47, 19), true, at(8, 12)),
  t('t9', 'c5', 'p9', 'Board 3 rendering', dur(112, 47, 9), true, new Date(2026, 11, 9, 19, 7).getTime(), true),
  t('t10', 'c1', null, 'Quarterly planning', dur(0, 31, 44), false, at(7, 55)),
  t('t11', 'c2', 'p3', 'Log review', dur(0, 4, 18), true, at(11, 49)),
  t('t12', 'c3', 'p5', 'Fix calendar sync', dur(3, 2, 0), false, at(7, 30)),
];

export function timers(count: number): TimerView[] {
  if (count === 1) return [all[1]!];
  return all.slice(0, count);
}

export function chips(active: TimerView[]): RecentChip[] {
  const busy = new Set(active.map((a) => `${a.clientName}/${a.projectName}`));
  return recents
    .map((r) => {
      const c = clients.find((x) => x.id === r.clientId)!;
      const p = projects.find((x) => x.id === r.projectId);
      return { clientId: c.id, projectId: p?.id ?? null, client: c.name, project: p?.name ?? '', color: c.color };
    })
    .filter((c) => !busy.has(`${c.client}/${c.project}`))
    .slice(0, 4);
}

export function today(active: TimerView[]): number {
  return active.filter((a) => !a.longRun).reduce((sum, a) => sum + a.elapsed, 0) + dur(0, 50, 0);
}
