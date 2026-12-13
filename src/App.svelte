<script lang="ts">
  import Shell from './components/Shell.svelte';
  import Toasts from './components/Toasts.svelte';
  import Timers from './routes/Timers.svelte';
  import { route } from '$lib/ui/router.svelte';
  import { app, boot, clientOf, isRunning } from '$lib/state/app.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { elapsedMs } from '$lib/domain/time';
  import { hm } from '$lib/ui/format';
  import { applyUpdate, pwa, registerOffline } from '$lib/ui/pwa.svelte';
  import { toast } from '$lib/ui/toasts.svelte';

  // Screens other than Timers load on first visit. The design gallery exists only in development.
  const lazy = {
    history: () => import('./routes/History.svelte'),
    invoices: () => import('./routes/Invoices.svelte'),
    clients: () => import('./routes/Clients.svelte'),
    settings: () => import('./routes/Settings.svelte'),
  };
  const gallery = import.meta.env.DEV ? () => import('./dev/Gallery.svelte') : null;
  // Demonstration and performance data exist in development and in `vite build --mode demo`, never in the real build.
  const withDemo = import.meta.env.DEV || import.meta.env.MODE === 'demo';
  const demo = withDemo ? () => import('./dev/seed') : null;
  const perf = withDemo ? () => import('./dev/perf') : null;

  type Section = 'timers' | keyof typeof lazy;
  const first = $derived(route.parts[0] ?? '');
  const section = $derived<Section>(first in lazy ? (first as keyof typeof lazy) : 'timers');
  const isGallery = $derived(!!gallery && first === 'design');

  // `?db=name` opens a separate database (used for demonstration data and tests).
  const dbName = new URLSearchParams(location.search).get('db') ?? undefined;
  void (async () => {
    if (demo && dbName?.startsWith('demo')) await (await demo()).seedIfEmpty(dbName);
    if (perf && dbName?.startsWith('perf-')) await (await perf()).seedPerf(dbName);
    await boot(dbName);
  })();
  void registerOffline(() => toast('Tocktivity now works without a connection.'));

  $effect(() => {
    const theme = app.settings?.theme ?? 'system';
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    try {
      localStorage.setItem('tocktivity:theme', theme);
    } catch {
      /* Private mode: the theme simply follows the system until Settings loads. */
    }
  });

  // Data lives only in this browser, so after a week of unsaved changes the app asks for a backup. "Later" rests it for three days.
  const SNOOZE = 'tocktivity:backup-later';
  function readSnooze(): number {
    try {
      return Number(localStorage.getItem(SNOOZE) ?? 0) || 0;
    } catch {
      return 0; // Storage is blocked: the reminder is simply not rested.
    }
  }
  let snoozedUntil = $state(readSnooze());
  const backupDue = $derived.by(() => {
    const b = app.backup;
    if (!b || b.changesSince === 0 || clock.now < snoozedUntil) return null;
    if (b.lastBackupAt === null) return b.changeCount >= 25 ? { days: null, changes: b.changesSince } : null;
    const days = Math.floor((clock.now - b.lastBackupAt) / 86400e3);
    return days >= 7 ? { days, changes: b.changesSince } : null;
  });
  function later(): void {
    snoozedUntil = Date.now() + 3 * 86400e3;
    try {
      localStorage.setItem(SNOOZE, String(snoozedUntil));
    } catch {
      /* Without storage the reminder simply returns next visit. */
    }
  }

  $effect(() => {
    // The tab title carries the live time, so a glance at the tab strip is enough.
    const running = app.active.filter(isRunning);
    if (running.length === 1) {
      const e = running[0]!;
      document.title = `${hm(elapsedMs(e.segments, clock.now))} · ${clientOf(e.clientId)?.name ?? 'Timer'} — Tocktivity`;
    } else if (running.length > 1) {
      document.title = `${running.length} running — Tocktivity`;
    } else {
      document.title = app.active.length ? `${app.active.length} paused — Tocktivity` : 'Tocktivity';
    }
  });
</script>

{#if isGallery && gallery}
  {#await gallery() then m}
    <m.default state={route.parts[1] ?? 'timers-4'} />
  {/await}
{:else if app.status === 'failed'}
  <main class="page fatal">
    <h1>Tocktivity could not open its data</h1>
    <p>
      The browser refused to open the database on this device. Your records have not been deleted. This usually means private
      browsing, a full disk, or another tab running a newer version. Close other Tocktivity tabs and reload.
    </p>
    <p class="muted">{app.failure}</p>
    <button class="btn primary" onclick={() => location.reload()}>Reload</button>
  </main>
{:else if app.status === 'ready'}
  <Shell current={section} activeCount={app.active.length}>
    {#if app.mustReload}
      <div class="notice">
        <div class="banner" data-tone="alarm" role="alert">
          <span>This tab is out of date: your data was restored or the app was updated in another tab. Reload before you continue.</span>
          <button class="btn" onclick={() => location.reload()}>Reload</button>
        </div>
      </div>
    {/if}
    {#if pwa.updateReady && !app.mustReload}
      <div class="notice">
        <div class="banner" role="status">
          <span>A new version of Tocktivity is ready. Your timers keep running while it reloads.</span>
          <button class="btn" onclick={applyUpdate}>Reload to update</button>
        </div>
      </div>
    {/if}
    {#if app.error}
      <div class="notice">
        <div class="banner" data-tone="alarm" role="alert">
          <span>{app.error.text}</span>
          {#if app.error.retry}
            <button
              class="btn"
              onclick={() => {
                const retry = app.error?.retry;
                app.error = null;
                retry?.();
              }}>Try again</button
            >
          {/if}
          <button class="btn quiet" onclick={() => (app.error = null)}>Dismiss</button>
        </div>
      </div>
    {/if}

    {#if backupDue && section !== 'settings'}
      <div class="notice">
        <div class="banner">
          <span>
            {#if backupDue.days === null}
              You have not made a backup yet. Everything you track is stored only in this browser.
            {:else}
              Your last backup was {backupDue.days} days ago, with {backupDue.changes} {backupDue.changes === 1 ? 'change' : 'changes'} since.
            {/if}
          </span>
          <a class="btn" href="#/settings">Back up in Settings</a>
          <button class="btn quiet" onclick={later}>Later</button>
        </div>
      </div>
    {/if}

    {#if section === 'timers'}
      <Timers />
    {:else}
      {#await lazy[section]() then m}
        <m.default />
      {:catch}
        <div class="page">
          <div class="banner" data-tone="alarm" role="alert">
            <span>This screen could not load, probably because the app was updated. Anything you typed elsewhere is safe.</span>
            <button class="btn" onclick={() => location.reload()}>Reload</button>
          </div>
        </div>
      {/await}
    {/if}
  </Shell>
  <Toasts />
{/if}

<style>
  .notice {
    width: min(100% - 2 * var(--s4), 66rem);
    margin: var(--s4) auto 0;
  }
  .fatal {
    display: grid;
    gap: var(--s4);
    justify-items: start;
    padding-top: var(--s8);
  }
</style>
