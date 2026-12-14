<script lang="ts" module>
  export type Area = 'history' | 'invoices' | 'clients';
  /** none: the board alone. side: the board with an area beside it. full: an area covering the board. */
  export type Layer = 'none' | 'side' | 'full';
</script>

<script lang="ts">
  /*
    The frame. One strip across the top, then the timer board as a pane that never leaves the app, and one
    other area beside it when the window is wide or over it when it is not. The window itself never scrolls.
  */
  import type { Snippet } from 'svelte';
  import Icon, { type IconName } from './Icon.svelte';

  interface Props {
    /** The area on the desk, if any. */
    area: Area | null;
    layer: Layer;
    /** Timers that are running or paused; shown on the way back to the board when it is covered. */
    activeCount?: number;
    updateReady?: boolean;
    /** A backup is due: the gear carries a mark. */
    backupDue?: boolean;
    settingsOpen?: boolean;
    onupdate?: () => void;
    alerts?: Snippet;
    board: Snippet;
    desk?: Snippet;
  }
  let { area, layer, activeCount = 0, updateReady = false, backupDue = false, settingsOpen = false, onupdate, alerts, board, desk }: Props = $props();

  const items: { id: Area; href: string; label: string; icon: IconName }[] = [
    { id: 'history', href: '#/history', label: 'History', icon: 'history' },
    { id: 'invoices', href: '#/invoices', label: 'Invoices', icon: 'invoice' },
    { id: 'clients', href: '#/clients', label: 'Clients', icon: 'clients' },
  ];
  const areaName = $derived(items.find((it) => it.id === area)?.label ?? '');
</script>

<div class="app" data-layer={layer}>
  <!-- The address hash is the route, so the skip link moves focus itself instead of navigating to #main. -->
  <a
    class="skip"
    href="#main"
    onclick={(e) => {
      e.preventDefault();
      document.getElementById('main')?.focus();
    }}>Skip to content</a
  >

  <div class="alerts">{@render alerts?.()}</div>

  <header class="strip">
    <div class="slot">
      {#if layer === 'full'}
        <a class="home" href="#/" aria-label="Timers{activeCount ? `, ${activeCount} active` : ''}">
          <span class="back"><Icon name="chevron" size={16} /></span>
          <span class="home-text">Timers</span>
          {#if activeCount > 0}<span class="count" aria-hidden="true">{activeCount}</span>{/if}
        </a>
      {:else}
        <span class="mark">Tocktivity</span>
      {/if}
    </div>

    <nav aria-label="Main">
      {#each items as it (it.id)}
        <a href={it.href} aria-current={area === it.id ? 'page' : undefined} aria-label={it.label} title={it.label}>
          <span class="ico"><Icon name={it.icon} size={18} /></span>
          <span class="lbl" aria-hidden="true">{it.label}</span>
        </a>
      {/each}
    </nav>

    <div class="tools">
      {#if updateReady}
        <button type="button" class="update" onclick={onupdate} title="A new version is ready. Your timers keep running while it reloads.">Update</button>
      {/if}
      <a class="gear" href="#/settings" aria-label={backupDue ? 'Settings. A backup is due.' : 'Settings'} title="Settings" aria-current={settingsOpen ? 'true' : undefined}>
        <Icon name="gear" size={18} />
        {#if backupDue}<span class="dot" aria-hidden="true"></span>{/if}
      </a>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="pane board" aria-label="Timers" hidden={layer === 'full'}>
      {@render board()}
    </section>
    {#if layer !== 'none' && desk}
      <section class="pane desk" aria-label={areaName}>
        {@render desk()}
      </section>
    {/if}
  </main>
</div>

<style>
  .app {
    display: grid;
    grid-template-rows: auto var(--strip) minmax(0, 1fr);
    height: 100dvh;
    container: strip / inline-size;
  }
  .alerts:empty {
    display: none;
  }

  /* ---------- The strip ---------- */
  .strip {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--s2);
    padding-inline: max(var(--s4), env(safe-area-inset-left)) max(var(--s2), env(safe-area-inset-right));
    border-bottom: 1px solid var(--rule);
    background: var(--bg);
    user-select: none;
  }
  /* Beside the board, the name sits over the board and the areas start at the divider. */
  .app[data-layer='side'] .strip {
    grid-template-columns: calc(var(--board) - var(--s4)) minmax(0, 1fr) auto;
    gap: 0;
  }
  .app[data-layer='side'] nav {
    padding-left: var(--s3);
  }
  .slot {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .mark {
    font-size: var(--t-md);
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--ink);
  }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    height: 2rem;
    margin-left: -0.5rem;
    padding-inline: 0.25rem 0.625rem;
    border-radius: var(--r-sm);
    color: var(--ink);
    font-size: var(--t-sm);
    font-weight: 600;
    text-decoration: none;
    transition: background-color var(--dur) var(--ease);
  }
  .home:hover {
    background: var(--sunk);
  }
  .back {
    display: flex;
    rotate: 180deg;
    color: var(--ink-2);
  }
  .count {
    display: inline-grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    margin-left: 0.125rem;
    padding-inline: 0.3rem;
    border-radius: var(--r-full);
    background: var(--fill);
    color: var(--on-ink);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1;
  }

  nav {
    display: flex;
    gap: 2px;
    min-width: 0;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 2rem;
    padding-inline: 0.75rem;
    border-radius: var(--r-sm);
    color: var(--ink-2);
    font-size: var(--t-sm);
    font-weight: 500;
    text-decoration: none;
    transition:
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  nav a:hover {
    color: var(--ink);
    background: var(--sunk);
  }
  nav a[aria-current='page'] {
    color: var(--ink);
    background: var(--sunk);
    font-weight: 600;
  }
  .ico {
    display: none;
  }

  .tools {
    display: flex;
    align-items: center;
    gap: var(--s1);
  }
  .update {
    height: 2rem;
    padding-inline: 0.75rem;
    border: 1px solid var(--accent);
    border-radius: var(--r-sm);
    background: var(--accent-soft);
    color: var(--ink);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .gear {
    position: relative;
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--r-sm);
    color: var(--ink-2);
    transition:
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .gear:hover,
  .gear[aria-current] {
    color: var(--ink);
    background: var(--sunk);
  }
  .dot {
    position: absolute;
    top: 0.4rem;
    right: 0.4rem;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--alarm);
    box-shadow: 0 0 0 2px var(--bg);
  }

  /* A narrow window keeps the same strip; the area names shrink to their icons. */
  @container strip (max-width: 23.5rem) {
    nav a {
      width: 2.5rem;
      padding: 0;
      justify-content: center;
    }
    .ico {
      display: flex;
    }
    .lbl {
      display: none;
    }
  }
  @media (pointer: coarse) {
    nav a,
    .home,
    .update {
      height: 2.5rem;
    }
    .gear {
      width: 2.5rem;
      height: 2.5rem;
    }
  }

  /* ---------- The panes ---------- */
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }
  main:focus {
    outline: none;
  }
  .app[data-layer='side'] main {
    grid-template-columns: var(--board) minmax(0, 1fr);
  }
  .pane {
    min-width: 0;
    min-height: 0;
  }
  .board {
    container: board / inline-size;
    display: flex;
    flex-direction: column;
  }
  .board[hidden] {
    display: none;
  }
  .app[data-layer='side'] .board {
    border-right: 1px solid var(--rule);
  }
  .desk {
    container: desk / inline-size;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }

  /* Very short windows (or a high zoom): nothing is pinned, the whole frame scrolls as one. */
  @media (max-height: 22rem) {
    .app {
      height: auto;
      min-height: 100dvh;
    }
    :global(body) {
      overflow: auto;
    }
    .desk {
      overflow-y: visible;
    }
  }
</style>
