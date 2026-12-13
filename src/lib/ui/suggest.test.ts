import { describe, expect, it } from 'vitest';
import { fold, suggest, type NamedClient, type NamedProject } from './suggest';

const clients: NamedClient[] = [
  { id: 'c1', name: 'Halden & Co', color: 0, archived: false },
  { id: 'c2', name: 'Otter Labs', color: 1, archived: false },
  { id: 'c3', name: 'Old Client', color: 2, archived: true },
  { id: 'c4', name: 'Café Åsa', color: 3, archived: false },
];
const projects: NamedProject[] = [
  { id: 'p1', clientId: 'c1', name: 'Website redesign', archived: false },
  { id: 'p2', clientId: 'c1', name: 'Backend API', archived: false },
  { id: 'p3', clientId: 'c2', name: 'API maintenance', archived: false },
  { id: 'p4', clientId: 'c2', name: 'Retired', archived: true },
  { id: 'p5', clientId: 'c3', name: 'Anything', archived: false },
];

describe('suggest', () => {
  it('lists recents first when the field is empty, then the rest by name', () => {
    const out = suggest('', clients, projects, [{ clientId: 'c2', projectId: 'p3' }, { clientId: 'c1', projectId: null }]);
    expect(out[0]).toMatchObject({ kind: 'pair', clientId: 'c2', projectId: 'p3', recent: true });
    expect(out[1]).toMatchObject({ kind: 'pair', clientId: 'c1', projectId: null, recent: true });
    expect(out.slice(2).every((s) => s.kind === 'pair' && !s.recent)).toBe(true);
  });

  it('never offers archived clients or projects', () => {
    const out = suggest('', clients, projects, [], 50);
    expect(out.some((s) => s.kind === 'pair' && (s.clientId === 'c3' || s.projectId === 'p4'))).toBe(false);
  });

  it('matches every token across client and project names', () => {
    const out = suggest('hal web', clients, projects, []);
    expect(out[0]).toMatchObject({ kind: 'pair', clientId: 'c1', projectId: 'p1' });
  });

  it('matches a project name alone', () => {
    const out = suggest('api', clients, projects, []).filter((s) => s.kind === 'pair');
    expect(out.map((s) => (s.kind === 'pair' ? s.projectId : ''))).toEqual(expect.arrayContaining(['p2', 'p3']));
  });

  it('ignores accents and case', () => {
    expect(fold('Café  Åsa')).toBe('cafe asa');
    expect(suggest('cafe', clients, projects, [])[0]).toMatchObject({ kind: 'pair', clientId: 'c4' });
  });

  it('offers a new project for the one client the first words name', () => {
    const out = suggest('otter Mobile app', clients, projects, []);
    expect(out).toContainEqual(expect.objectContaining({ kind: 'new-project', clientId: 'c2', name: 'Mobile app' }));
  });

  it('does not offer a project the client already has', () => {
    const out = suggest('otter api maintenance', clients, projects, []);
    expect(out.some((s) => s.kind === 'new-project')).toBe(false);
  });

  it('offers a new client unless one already has exactly that name', () => {
    expect(suggest('Brightwater', clients, projects, []).at(-1)).toEqual({ kind: 'new-client', key: 'new-client/brightwater', name: 'Brightwater' });
    expect(suggest('otter labs', clients, projects, []).some((s) => s.kind === 'new-client')).toBe(false);
  });

  it('with no clients at all, offers only to add the typed name', () => {
    expect(suggest('Acme', [], [], [])).toEqual([{ kind: 'new-client', key: 'new-client/acme', name: 'Acme' }]);
    expect(suggest('', [], [], [])).toEqual([]);
  });
});
