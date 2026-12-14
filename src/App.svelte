<script lang="ts">
  import { tick } from 'svelte';
  import Shell, { type Area, type Layer } from './components/Shell.svelte';
  import Toasts from './components/Toasts.svelte';
  import Timers from './routes/Timers.svelte';
  import { go, route } from '$lib/ui/router.svelte';
  import { layout } from '$lib/ui/layout.svelte';
  import { app, boot, clientOf, isRunning } from '$lib/state/app.svelte';
  import { backupDue } from '$lib/state/backup.svelte';
  import { clock } from '$lib/state/clock.svelte';
  import { elapsedMs } from '$lib/domain/time';
  import { hm } from '$lib/ui/format';
  import { applyUpdate, pwa, registerOffline } from '$lib/ui/pwa.svelte';
  import { toast } from '$lib/ui/toasts.svelte';

  // The timers are the app. Every other area loads when it is first asked for, and is shown only then.
  const areas = {
    history: () => import('./routes/History.svelte'),
    invoices: () => import('./routes/Invoices.svelte'),
    clients: () => import('./routes/Clients.svelte'),
    settings: () => import('./routes/Settings.svelte'),
  };
  // Demonstration and performance data exist in development and in `vite build --mode demo`, never in the real build.
  const withDemo = import.meta.env.DEV || import.meta.env.MODE === 'demo';
  const demo = withDemo ? () => import('./dev/seed') : null;
  const perf = withDemo ? () => import('./dev/perf') : null;

  /** The area that was asked for. Home (`#/`) is the timers alone, at every window size. */
  const area = $derived<Area | null>((route.parts[0] ?? '') in areas ? (route.parts[0] as Area) : null);
  /** An invoice being built or read is a page and its outline: it takes the window, and the timers wait behind it. */
  const isDocument = $derived(area === 'invoices' && route.parts.length > 1);
  const layer = $derived<Layer>(!area ? 'none' : layout.wide && !isDocument ? 'side' : 'full');
  $effect(() => {
    layout.boardVisible = layer !== 'full';
    layout.beside = layer === 'side';
  });

  /** Escape puts the open area away, unless something smaller is open or being typed in: that gets Escape first. */
  function onkey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || !area || isDocument) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('dialog[open], [role="menu"], [role="listbox"]')) return;
    go('/');
  }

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

<svelte:window onkeydown={onkey} />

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
  <Shell {area} {layer} activeCount={app.active.length} updateReady={pwa.updateReady && !app.mustReload} backupDue={!!backupDue(clock.now)} onupdate={applyUpdate}>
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

  <Toasts />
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
