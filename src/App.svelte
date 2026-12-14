<script lang="ts">
  import { tick } from 'svelte';
  import Shell, { type Area, type Layer } from './components/Shell.svelte';
  import Dialog from './components/Dialog.svelte';
  import Icon from './components/Icon.svelte';
  import Toasts from './components/Toasts.svelte';
  import Timers from './routes/Timers.svelte';
  import { route } from '$lib/ui/router.svelte';
  import { layout } from '$lib/ui/layout.svelte';
  import { app, boot, clientOf, isRunning } from '$lib/state/app.svelte';
  import { backupDue } from '$lib/state/backup.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { elapsedMs } from '$lib/domain/time';
  import { hm } from '$lib/ui/format';
  import { applyUpdate, pwa, registerOffline } from '$lib/ui/pwa.svelte';
  import { toast } from '$lib/ui/toasts.svelte';

  // The timer board is always there. The other areas load on first visit.
  const areas = {
    history: () => import('./routes/History.svelte'),
    invoices: () => import('./routes/Invoices.svelte'),
    clients: () => import('./routes/Clients.svelte'),
  };
  const settings = () => import('./routes/Settings.svelte');
  // Demonstration and performance data exist in development and in `vite build --mode demo`, never in the real build.
  const withDemo = import.meta.env.DEV || import.meta.env.MODE === 'demo';
  const demo = withDemo ? () => import('./dev/seed') : null;
  const perf = withDemo ? () => import('./dev/perf') : null;

  // Settings is a sheet over whatever is on screen, so the route underneath is remembered while it is open.
  const first = $derived(route.parts[0] ?? '');
  const settingsOpen = $derived(first === 'settings');
  let under = $state({ path: '/', parts: [] as string[] });
  let cameFromApp = false;
  $effect(() => {
    if (first === 'settings') return;
    under = { path: route.path, parts: [...route.parts] };
    cameFromApp = true;
  });
  function closeSettings(): void {
    // Back closes the sheet when it was opened from inside the app. A cold link to it has nowhere to go back to,
    // so the sheet's own history entry is replaced: Back must never reopen Settings and then leave the app.
    if (cameFromApp && history.length > 1) history.back();
    else location.replace(`${location.pathname}${location.search}#${under.path}`);
  }

  const here = $derived(settingsOpen ? under.parts : route.parts);
  const routed = $derived<Area | null>((here[0] ?? '') in areas ? (here[0] as Area) : null);
  /** An invoice being built or read needs the width of a page beside its controls. */
  const isDocument = $derived(routed === 'invoices' && here.length > 1);
  const layer = $derived<Layer>(layout.wide && (!isDocument || layout.roomy) ? 'side' : routed ? 'full' : 'none');
  // Beside the board there is always an area; with nothing else asked for, it is the record the timers are building.
  const area = $derived<Area | null>(routed ?? (layer === 'side' ? 'history' : null));
  $effect(() => {
    layout.boardVisible = layer !== 'full';
  });

  // Keep the last area on screen until the next one has loaded, so the desk is never blank.
  type AreaModule = Awaited<ReturnType<(typeof areas)[Area]>>;
  let shown = $state.raw<{ area: Area; mod: AreaModule } | null>(null);
  let loadFailed = $state(false);
  $effect(() => {
    const want = area;
    if (!want) return;
    if (shown?.area === want) return;
    let live = true;
    loadFailed = false;
    areas[want]().then(
      (mod) => live && (shown = { area: want, mod }),
      () => live && (loadFailed = true),
    );
    return () => {
      live = false;
    };
  });

  // Covering or uncovering the board on a narrow window removes whatever had focus; put focus somewhere real.
  let lastLayer: Layer | null = null;
  $effect(() => {
    const now = layer;
    const changed = lastLayer !== null && lastLayer !== now && (lastLayer === 'full' || now === 'full');
    lastLayer = now;
    if (changed) void tick().then(() => document.activeElement === document.body && document.getElementById('main')?.focus());
  });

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

{#if app.status === 'failed'}
  <main class="fatal">
    <h1>Tocktivity could not open its data</h1>
    <p>
      The browser refused to open the database on this device. Your records have not been deleted. This usually means private
      browsing, a full disk, or another tab running a newer version. Close other Tocktivity tabs and reload.
    </p>
    <p class="muted">{app.failure}</p>
    <button class="btn primary" onclick={() => location.reload()}>Reload</button>
  </main>
{:else if app.status === 'ready'}
  <Shell {area} {layer} activeCount={app.active.length} updateReady={pwa.updateReady && !app.mustReload} backupDue={!!backupDue(clock.now)} {settingsOpen} onupdate={applyUpdate}>
    {#snippet alerts()}
      <!-- Only what stops the work is shown as a bar: everything else is a mark on its own control. -->
      {#if app.mustReload}
        <div class="bar" role="alert">
          <span>This tab is out of date: your data was restored or the app was updated in another tab.</span>
          <button class="btn" onclick={() => location.reload()}>Reload</button>
        </div>
      {/if}
      {#if app.error}
        <div class="bar" role="alert">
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
      {/if}
    {/snippet}

    {#snippet board()}
      <Timers />
    {/snippet}

    {#snippet desk()}
      {#if loadFailed}
        <div class="page">
          <div class="banner failed" data-tone="alarm" role="alert">
            <span>This screen could not load, probably because the app was updated. Anything you typed elsewhere is safe.</span>
            <button class="btn" onclick={() => location.reload()}>Reload</button>
          </div>
        </div>
      {:else if shown}
        {#key shown.area}
          <shown.mod.default />
        {/key}
      {/if}
    {/snippet}
  </Shell>

  <Dialog open={settingsOpen} kind="panel" label="Settings" onclose={closeSettings}>
    <div class="panel-body">
      <header class="panel-head">
        <h2>Settings</h2>
        <button type="button" class="btn quiet icon" onclick={closeSettings} aria-label="Close"><Icon name="x" /></button>
      </header>
      <div class="panel-main">
        <!-- The page behind a sheet cannot be read or reached, so what stops the work is repeated here. -->
        {#if app.mustReload}
          <div class="banner sheet-alert" data-tone="alarm" role="alert">
            <span>This tab is out of date. Reload before changing anything.</span>
            <button class="btn" onclick={() => location.reload()}>Reload</button>
          </div>
        {:else if app.error}
          <div class="banner sheet-alert" data-tone="alarm" role="alert">
            <span>{app.error.text}</span>
            <button class="btn quiet" onclick={() => (app.error = null)}>Dismiss</button>
          </div>
        {/if}
        {#await settings() then m}
          <m.default />
        {:catch}
          <div class="banner" data-tone="alarm" role="alert">
            <span>Settings could not load, probably because the app was updated.</span>
            <button class="btn" onclick={() => location.reload()}>Reload</button>
          </div>
        {/await}
      </div>
    </div>
    <!-- Inside the sheet, or a confirmation such as "Backup saved" would sit dimmed and silent behind it. -->
    {#if settingsOpen}<Toasts />{/if}
  </Dialog>

  {#if !settingsOpen}<Toasts />{/if}
{/if}

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2) var(--s4);
    padding: var(--s2) var(--s4);
    border-bottom: 1px solid var(--alarm);
    background: var(--alarm-soft);
    font-size: var(--t-sm);
  }
  .bar > span {
    flex: 1 1 16rem;
  }
  .failed {
    margin-top: var(--s4);
  }
  .fatal {
    display: grid;
    gap: var(--s4);
    justify-items: start;
    max-width: 40rem;
    height: 100dvh;
    padding: var(--s8) var(--s5);
    overflow-y: auto;
    align-content: start;
  }
</style>
