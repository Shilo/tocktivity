<script lang="ts">
  import TimerBoard, { type RecentChip } from '../components/TimerBoard.svelte';
  import type { TimerView } from '../components/TimerRow.svelte';
  import { app, clientOf, isLongRun, isRunning, pause, pauseAll, projectOf, resume, resumeAll, setNote, startFrom, stop, todaySeconds } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { backupDue, backupSaving, downloadBackup, restBackupReminder } from '$lib/state/backup.svelte';
  import { layout } from '$lib/ui/layout.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { tick } from 'svelte';
  import { elapsedMs } from '$lib/domain/time';
  import type { Id } from '$lib/domain/types';

  let editing = $state<Id | null>(null);

  /*
    The timer editor is not needed to show or run timers, so it is not part of the first load. It is fetched
    when the browser is idle and stays mounted from then on, so opening and closing it behaves as before.
  */
  type PanelModule = typeof import('../components/EntryPanel.svelte');
  let Panel = $state.raw<PanelModule['default'] | null>(null);
  const loadPanel = (): Promise<void> =>
    import('../components/EntryPanel.svelte').then(
      (m) => void (Panel = m.default),
      () => undefined, // offline before the first full load: opening a timer tries again
    );
  if ('requestIdleCallback' in window) requestIdleCallback(() => void loadPanel(), { timeout: 3000 });
  else setTimeout(() => void loadPanel(), 1500);
  $effect(() => {
    if (editing && !Panel) void loadPanel();
  });
  let board = $state<{ focusStart: () => void }>();

  const timers = $derived<TimerView[]>(
    app.active.map((e) => {
      const c = clientOf(e.clientId);
      return {
        id: e.id,
        clientName: c?.name ?? 'Unknown client',
        color: c?.color ?? 7,
        projectName: projectOf(e.projectId)?.name ?? '',
        description: e.description,
        elapsed: elapsedMs(e.segments, clock.now),
        running: isRunning(e),
        startedAt: e.startedAt,
        longRun: isLongRun(e, clock.now),
        busy: !!app.busy[e.id],
      };
    }),
  );

  const chips = $derived.by<RecentChip[]>(() => {
    const busy = new Set(app.active.map((e) => `${e.clientId}/${e.projectId ?? ''}`));
    const out: RecentChip[] = [];
    for (const r of app.recents) {
      if (busy.has(`${r.clientId}/${r.projectId ?? ''}`)) continue;
      const c = clientOf(r.clientId);
      if (!c) continue;
      out.push({ clientId: r.clientId, projectId: r.projectId, client: c.name, project: projectOf(r.projectId)?.name ?? '', color: c.color });
      if (out.length === 4) break;
    }
    return out;
  });

  function onkey(e: KeyboardEvent): void {
    // "N" focuses the start field, unless you are typing somewhere or have switched shortcuts off.
    if (!app.settings?.shortcuts || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      // From an area that covers the board, come back to it first.
      if (!layout.boardVisible) {
        go('/');
        window.addEventListener('hashchange', () => void tick().then(() => board?.focusStart()), { once: true });
      } else board?.focusStart();
    }
  }
</script>

<svelte:window onkeydown={onkey} />

<TimerBoard
  bind:this={board}
  {timers}
  clients={app.clients}
  projects={app.projects}
  recents={app.recents}
  {chips}
  todayMs={todaySeconds(clock.now) * 1000}
  showSeconds={app.settings?.showSeconds ?? true}
  starting={app.starting}
  noteFor={app.noteFor}
  onstart={startFrom}
  onpause={pause}
  onresume={resume}
  onstop={stop}
  onnote={setNote}
  onopen={(id) => (editing = id)}
  onpauseall={pauseAll}
  onresumeall={resumeAll}
  onnotedone={() => (app.noteFor = null)}
  backupDue={backupDue(clock.now)}
  backupSaving={backupSaving()}
  onbackup={downloadBackup}
  onbackuplater={restBackupReminder}
/>

{#if Panel}<Panel target={editing} onclose={() => (editing = null)} />{/if}
