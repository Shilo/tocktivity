/** What the start field offers for a typed query. Pure, so it can be tested without a browser. */
import { compareNames } from '$lib/i18n';

export interface NamedClient {
  id: string;
  name: string;
  color: number;
  archived: boolean;
}
export interface NamedProject {
  id: string;
  clientId: string;
  name: string;
  archived: boolean;
}
export interface Pairing {
  clientId: string;
  projectId: string | null;
}

export type Suggestion =
  | { kind: 'pair'; key: string; clientId: string; projectId: string | null; client: string; project: string; color: number; recent: boolean }
  | { kind: 'new-project'; key: string; clientId: string; client: string; color: number; name: string }
  | { kind: 'new-client'; key: string; name: string };

/** Lower-case, strip accents, collapse spaces. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function pairKey(p: Pairing): string {
  return `${p.clientId}/${p.projectId ?? ''}`;
}

/** 0 = no match; higher is better. Every token must appear; a match at the start of a word scores more. */
function score(haystack: string, tokens: string[]): number {
  let total = 0;
  for (const t of tokens) {
    const i = haystack.indexOf(t);
    if (i < 0) return 0;
    total += i === 0 ? 3 : haystack[i - 1] === ' ' ? 2 : 1;
  }
  return total;
}

export function suggest(
  query: string,
  clients: NamedClient[],
  projects: NamedProject[],
  recents: Pairing[],
  limit = 8,
): Suggestion[] {
  const liveClients = clients.filter((c) => !c.archived);
  const byId = new Map(liveClients.map((c) => [c.id, c]));
  const liveProjects = projects.filter((p) => !p.archived && byId.has(p.clientId));
  const recentRank = new Map(recents.map((r, i) => [pairKey(r), i]));

  const pairs: Extract<Suggestion, { kind: 'pair' }>[] = [];
  for (const c of liveClients) {
    const key = pairKey({ clientId: c.id, projectId: null });
    pairs.push({ kind: 'pair', key, clientId: c.id, projectId: null, client: c.name, project: '', color: c.color, recent: recentRank.has(key) });
  }
  for (const p of liveProjects) {
    const c = byId.get(p.clientId)!;
    const key = pairKey({ clientId: c.id, projectId: p.id });
    pairs.push({ kind: 'pair', key, clientId: c.id, projectId: p.id, client: c.name, project: p.name, color: c.color, recent: recentRank.has(key) });
  }

  const q = fold(query);
  const byRecency = (a: { key: string }, b: { key: string }): number =>
    (recentRank.get(a.key) ?? Infinity) - (recentRank.get(b.key) ?? Infinity);
  const byName = (a: { client: string; project: string }, b: { client: string; project: string }): number =>
    compareNames(a.client, b.client) || compareNames(a.project, b.project);

  if (!q) {
    const recent = pairs.filter((p) => p.recent).sort(byRecency);
    const rest = pairs.filter((p) => !p.recent).sort(byName);
    return [...recent, ...rest].slice(0, limit);
  }

  const tokens = q.split(' ');
  const scored = pairs
    .map((p) => ({ p, s: score(fold(`${p.client} ${p.project}`), tokens) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || byRecency(a.p, b.p) || byName(a.p, b.p))
    .map((x) => x.p);

  const out: Suggestion[] = scored.slice(0, limit);
  const typed = query.replace(/\s+/g, ' ').trim();

  // "hal new thing": the first words name a client, the rest names a project it does not have yet.
  const words = typed.split(' ');
  for (let n = words.length - 1; n >= 1; n--) {
    const head = fold(words.slice(0, n).join(' '));
    const tail = words.slice(n).join(' ');
    const owners = liveClients.filter((c) => score(fold(c.name), head.split(' ')) > 0);
    if (owners.length !== 1) continue;
    const owner = owners[0]!;
    const exists = liveProjects.some((p) => p.clientId === owner.id && fold(p.name) === fold(tail));
    if (!exists) {
      out.push({ kind: 'new-project', key: `new-project/${owner.id}/${fold(tail)}`, clientId: owner.id, client: owner.name, color: owner.color, name: tail });
    }
    break;
  }

  if (!liveClients.some((c) => fold(c.name) === q)) {
    out.push({ kind: 'new-client', key: `new-client/${q}`, name: typed });
  }
  return out;
}
