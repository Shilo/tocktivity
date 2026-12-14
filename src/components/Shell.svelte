<script lang="ts" module>
  export type Area = 'history' | 'invoices' | 'clients' | 'settings';
  /** none: the timers alone. side: the timers with an area beside them. full: an area covering the timers. */
  export type Layer = 'none' | 'side' | 'full';
</script>

<script lang="ts">
  /*
    The frame. The timers are the app and have the window to themselves. A rail of icons opens one other
    area, beside the timers when the window is wide and over them when it is not; a divider between the two
    can be dragged. Closing the area gives the window back to the timers. The window itself never scrolls.
  */
  import type { Snippet } from 'svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { go } from '$lib/ui/router.svelte';
  import { clampSplit, rail, restSplit, setRail, setSplit, split, SPLIT_MIN_REM, SPLIT_REST_REM } from '$lib/ui/split.svelte';

  interface Props {
    /** The area that is open, if any. */
    area: Area | null;
    layer: Layer;
    /** Timers that are running or paused; shown on the way back to them when they are covered. */
    activeCount?: number;
    updateReady?: boolean;
    /** A backup is due: Settings carries a mark. */
    backupDue?: boolean;
    onupdate?: () => void;
    alerts?: Snippet;
    board: Snippet;
    desk?: Snippet;
  }
  let { area, layer, activeCount = 0, updateReady = false, backupDue = false, onupdate, alerts, board, desk }: Props = $props();

  const items: { id: Area; href: string; label: string; icon: IconName }[] = [
    { id: 'history', href: '#/history', label: 'History', icon: 'history' },
    { id: 'invoices', href: '#/invoices', label: 'Invoices', icon: 'invoice' },
    { id: 'clients', href: '#/clients', label: 'Clients', icon: 'clients' },
  ];
  const names: Record<Area, string> = { history: 'History', invoices: 'Invoices', clients: 'Clients', settings: 'Settings' };

  /**
   * The icon of the area that is open closes it: the same control opens and puts away. From inside an area
   * (an invoice, say) the icon first goes back to the area's own front page, as any link would.
   */
  function toggle(e: MouseEvent, id: Area): void {
    if (area !== id || location.hash !== `#/${id}` || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go('/');
  }

  $effect(() => {
    // On the page itself, so the tokens that depend on the rail's width (the divider's limits, toasts) follow.
    if (rail.open) document.documentElement.dataset.rail = 'open';
    else delete document.documentElement.dataset.rail;
  });

  // ---------- The divider ----------
  let main = $state<HTMLElement>();
  let boardEl = $state<HTMLElement>();
  let dragging = $state(false);
  let range = $state({ min: 0, max: 0, now: 0 });

  const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const total = (): number => main?.clientWidth ?? 0;
  const current = (): number => boardEl?.getBoundingClientRect().width ?? 0;

  $effect(() => {
    // The chosen width is a property of the page, so toasts and tokens can place themselves by it.
    const root = document.documentElement;
    if (split.width === null) root.style.removeProperty('--split');
    else root.style.setProperty('--split', `${split.width}px`);
  });

  function measure(): void {
    const r = rem();
    const t = total();
    if (!t) return;
    range = { min: SPLIT_MIN_REM * r, max: Math.max(SPLIT_MIN_REM * r, t - SPLIT_REST_REM * r), now: current() };
  }
  $effect(() => {
    if (layer !== 'side' || !main) return;
    void split.width;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(main);
    return () => ro.disconnect();
  });
  const percent = (px: number): number => (total() ? Math.round((px / total()) * 100) : 0);

  function move(to: number, keep = true): void {
    setSplit(clampSplit(to, total(), rem()), keep);
  }
  /** A click or Enter steps through three widths, so the divider never needs a drag. */
  function step(): void {
    const r = rem();
    const stops = [SPLIT_MIN_REM * r, restSplit(window.innerWidth, r), total() / 2].map((w) => clampSplit(w, total(), r)).sort((a, b) => a - b);
    const now = current();
    move(stops.find((w) => w > now + 8) ?? stops[0]!);
  }

  let from = { x: 0, width: 0, moved: false };
  function down(e: PointerEvent): void {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    from = { x: e.clientX, width: current(), moved: false };
    dragging = true;
  }
  function drag(e: PointerEvent): void {
    if (!dragging) return;
    // The button was let go somewhere the divider could not see: the drag is over.
    if (!(e.buttons & 1)) return cancel();
    const dx = e.clientX - from.x;
    if (!from.moved && Math.abs(dx) < 4) return;
    from.moved = true;
    move(from.width + dx, false);
  }
  function up(): void {
    if (!dragging) return;
    dragging = false;
    if (from.moved) setSplit(split.width);
    else step();
  }
  /** A drag that was interrupted (Escape, a lost pointer, the area closing) ends where it has got to. */
  function cancel(): void {
    if (!dragging) return;
    dragging = false;
    if (from.moved) setSplit(split.width);
  }
  $effect(() => {
    if (layer !== 'side') dragging = false;
  });
  function key(e: KeyboardEvent): void {
    if (e.key === 'Escape' && dragging) {
      // Escape gives up the drag and puts the divider back; it must not also close the area.
      e.preventDefault();
      e.stopPropagation();
      dragging = false;
      setSplit(clampSplit(from.width, total(), rem()), false);
      return;
    }
    const by = e.shiftKey ? 64 : 16;
    if (e.key === 'ArrowLeft') move(current() - by);
    else if (e.key === 'ArrowRight') move(current() + by);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(Infinity);
    else if (e.key === 'Enter' || e.key === ' ') step();
    else return;
    e.preventDefault();
  }
</script>

<div class="app" data-layer={layer} data-dragging={dragging || undefined}>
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

  <nav class="rail" aria-label="Main">
    <button type="button" class="brand" aria-expanded={rail.open} aria-label={rail.open ? 'Hide the names' : 'Show the names'} onclick={() => setRail(!rail.open)}>
      <svg class="mark" viewBox="0 0 64 64" width="26" height="26">
        <rect class="mark-tile" width="64" height="64" rx="16" />
        <path class="mark-lines" d="M14 22h36M14 32h24M14 42h30" fill="none" stroke-width="5" stroke-linecap="round" />
        <circle class="mark-dot" cx="50" cy="32" r="4" />
      </svg>
      <span class="brand-name" aria-hidden="true">Tocktivity</span>
      <span class="lbl" aria-hidden="true">Show names</span>
    </button>
    <a class="item" href="#/" aria-current={area ? undefined : 'page'} aria-label="Timers{activeCount && layer === 'full' ? `, ${activeCount} active` : ''}">
      <span class="ico">
        <Icon name="timers" size={20} />
        {#if activeCount > 0 && layer === 'full'}<span class="count" aria-hidden="true">{activeCount}</span>{/if}
      </span>
      <span class="lbl" aria-hidden="true">Timers</span>
    </a>
    {#each items as it (it.id)}
      <a class="item" href={it.href} aria-current={area === it.id ? 'page' : undefined} aria-label={it.label} onclick={(e) => toggle(e, it.id)}>
        <span class="ico"><Icon name={it.icon} size={20} /></span>
        <span class="lbl" aria-hidden="true">{it.label}</span>
      </a>
    {/each}

    <span class="grow"></span>

    {#if updateReady}
      <button type="button" class="item update" onclick={onupdate} aria-label="Update. A new version is ready; your timers keep running while it reloads.">
        <span class="ico"><Icon name="download" size={20} /><span class="dot accent" aria-hidden="true"></span></span>
        <span class="lbl" aria-hidden="true">Update</span>
      </button>
    {/if}
    <a
      class="item"
      href="#/settings"
      aria-current={area === 'settings' ? 'page' : undefined}
      aria-label={backupDue ? 'Settings. A backup is due.' : 'Settings'}
      onclick={(e) => toggle(e, 'settings')}
    >
      <!-- With the timers on screen the reminder is the control at their foot; the dot is for when they are covered. -->
      <span class="ico"><Icon name="gear" size={20} />{#if backupDue && layer === 'full'}<span class="dot" aria-hidden="true"></span>{/if}</span>
      <span class="lbl" aria-hidden="true">Settings</span>
    </a>
  </nav>

  <main id="main" tabindex="-1" bind:this={main}>
    <section class="pane board" id="timers" aria-label="Timers" hidden={layer === 'full'} bind:this={boardEl}>
      {@render board()}
    </section>
    {#if layer === 'side'}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (a focusable separator is a widget) -->
      <div
        class="divider"
        role="separator"
        tabindex="0"
        aria-orientation="vertical"
        aria-label="Width of the timers"
        aria-controls="timers"
        aria-valuemin={percent(range.min)}
        aria-valuemax={percent(range.max)}
        aria-valuenow={percent(range.now)}
        title="Drag to resize"
        onpointerdown={down}
        onpointermove={drag}
        onpointerup={up}
        onpointercancel={cancel}
        onlostpointercapture={cancel}
        onkeydown={key}
      ><span class="grip" aria-hidden="true"></span></div>
    {/if}
    {#if layer !== 'none' && desk && area}
      <section class="pane desk" aria-label={names[area]}>
        <a class="close" href="#/" aria-label="Close {names[area]}" title="Close (Esc)"><Icon name="x" size={18} /></a>
        <div class="desk-in">
          {@render desk()}
        </div>
      </section>
    {/if}
  </main>
</div>

<style>
  .app {
    display: grid;
    grid-template-columns: var(--rail) minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    height: 100dvh;
  }
  .app[data-dragging] {
    cursor: col-resize;
    user-select: none;
  }
  .alerts {
    grid-column: 1 / -1;
  }
  .alerts:empty {
    display: none;
  }

  /* ---------- The rail ---------- */
  .rail {
    grid-area: 2 / 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s1);
    padding: var(--s3) 0 max(var(--s3), env(safe-area-inset-bottom)) env(safe-area-inset-left);
    user-select: none;
  }
  .grow {
    flex: 1;
  }
  /* The app's mark. It opens the rail out to show every name, with the name of the app beside the mark. */
  .brand {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    width: 2.5rem;
    height: 2.5rem;
    margin-bottom: var(--s2);
    padding: 0;
    border: 0;
    border-radius: var(--r-md);
    background: none;
    color: var(--ink);
  }
  .brand:hover .mark-tile {
    fill: var(--rule);
  }
  .brand:hover .lbl,
  .brand:focus-visible .lbl {
    opacity: 1;
    translate: 0 -50%;
  }
  .mark {
    flex: none;
  }
  .mark-tile {
    fill: var(--sunk);
  }
  .mark-lines {
    stroke: var(--ink);
  }
  .mark-dot {
    fill: var(--accent);
  }
  .brand-name {
    display: none;
    font-size: var(--t-md);
    font-weight: 700;
    letter-spacing: -0.015em;
  }
  .item {
    position: relative;
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border: 0;
    border-radius: var(--r-md);
    background: none;
    color: var(--ink-3);
    text-decoration: none;
    transition:
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .item:hover {
    color: var(--ink);
    background: var(--sunk);
  }
  .item[aria-current='page'] {
    color: var(--ink);
    background: var(--sunk);
  }
  .ico {
    position: relative;
    display: grid;
  }
  /* The name of each icon appears at once beside it, for the pointer and for the keyboard alike. */
  .lbl {
    position: absolute;
    left: calc(100% + 0.5rem);
    top: 50%;
    z-index: 60;
    translate: -0.25rem -50%;
    padding: 0.3125rem 0.5rem;
    border-radius: var(--r-sm);
    background: var(--ink);
    color: var(--bg);
    font-size: var(--t-xs);
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition:
      opacity 90ms var(--ease),
      translate 90ms var(--ease);
  }
  .item:hover .lbl,
  .item:focus-visible .lbl {
    opacity: 1;
    translate: 0 -50%;
  }
  .count {
    position: absolute;
    top: -0.5rem;
    right: -0.625rem;
    display: grid;
    place-items: center;
    min-width: 1rem;
    height: 1rem;
    padding-inline: 0.25rem;
    border-radius: var(--r-full);
    background: var(--fill);
    color: var(--on-ink);
    font-size: 0.6875rem;
    font-weight: 700;
    line-height: 1;
    box-shadow: 0 0 0 2px var(--bg);
  }
  .dot {
    position: absolute;
    top: -0.1875rem;
    right: -0.25rem;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--alarm);
    box-shadow: 0 0 0 2px var(--bg);
  }
  .dot.accent {
    background: var(--accent);
  }

  /* ---------- The panes ---------- */
  main {
    grid-area: 2 / 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
  }
  main:focus {
    outline: none;
  }
  .app[data-layer='side'] main {
    grid-template-columns: var(--board) 0 minmax(0, 1fr);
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
  .desk {
    position: relative;
    display: grid;
  }
  .app[data-layer='side'] .desk {
    border-left: 1px solid var(--rule);
  }
  .desk-in {
    container: desk / inline-size;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }
  .close {
    position: absolute;
    top: 0.5rem;
    right: 1rem;
    z-index: 6;
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--r-sm);
    color: var(--ink-3);
    transition:
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .close:hover {
    color: var(--ink);
    background: var(--sunk);
  }

  /* The divider: no width of its own, a generous zone to grab, and a line that shows when it is in use. */
  .divider {
    position: relative;
    z-index: 7;
    width: 0;
    cursor: col-resize;
    touch-action: none;
  }
  /* The zone to grab lies on the area's side, clear of the timers' own scrollbar. */
  .divider::before {
    content: '';
    position: absolute;
    inset: 0 -0.625rem 0 -0.125rem;
  }
  /* A small grip, always there, says the line can be moved. */
  .grip {
    position: absolute;
    top: 50%;
    left: -2px;
    width: 5px;
    height: 2.25rem;
    translate: 0 -50%;
    border-radius: var(--r-full);
    background: var(--edge);
    opacity: 0.55;
    pointer-events: none;
    transition: opacity var(--dur) var(--ease);
  }
  .divider:hover .grip,
  .divider:focus-visible .grip,
  .app[data-dragging] .grip {
    opacity: 0;
  }
  .divider::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: -1px;
    width: 3px;
    background: var(--accent);
    opacity: 0;
    transition: opacity var(--dur) var(--ease);
  }
  .divider:hover::after,
  .divider:focus-visible::after,
  .app[data-dragging] .divider::after {
    opacity: 1;
  }
  .divider:focus-visible {
    outline: none;
  }
  @media (pointer: coarse) {
    .divider::before {
      inset: 0 -1.25rem 0 -0.25rem;
    }
  }

  /* Opened out: each icon with its name beside it, and the app's name at the top. */
  @media (min-width: 40rem) {
    :global(:root[data-rail='open']) .rail {
      align-items: stretch;
      padding-inline: var(--s2);
    }
    :global(:root[data-rail='open']) .brand {
      justify-content: flex-start;
      width: auto;
      padding-inline: 0.4375rem;
    }
    :global(:root[data-rail='open']) .brand .lbl {
      display: none;
    }
    :global(:root[data-rail='open']) .brand-name {
      display: block;
    }
    :global(:root[data-rail='open']) .item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      width: auto;
      padding-inline: 0.625rem;
      font-size: var(--t-sm);
      font-weight: 500;
    }
    :global(:root[data-rail='open']) .item[aria-current='page'] {
      font-weight: 600;
    }
    :global(:root[data-rail='open']) .lbl {
      position: static;
      translate: none;
      padding: 0;
      background: none;
      color: inherit;
      font-size: inherit;
      font-weight: inherit;
      opacity: 1;
      transition: none;
    }
  }

  /* A narrow window: the rail lies down along the bottom, under the thumb, with its names showing. */
  @media (max-width: 39.99rem) {
    .app {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
    }
    .rail {
      grid-area: 3 / 1;
      flex-direction: row;
      align-items: stretch;
      gap: 0;
      padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
      border-top: 1px solid var(--rule);
    }
    .grow,
    .brand {
      display: none;
    }
    .item {
      flex: 1 1 0;
      width: auto;
      min-width: 0;
      height: 3.25rem;
      align-content: center;
      gap: 0.25rem;
      border-radius: 0;
    }
    .item:hover,
    .item[aria-current='page'] {
      background: none;
    }
    .lbl {
      position: static;
      translate: none;
      padding: 0;
      background: none;
      color: inherit;
      font-size: 0.6875rem;
      font-weight: 500;
      opacity: 1;
      transition: none;
    }
    .item:hover .lbl,
    .item:focus-visible .lbl {
      translate: none;
    }
    .item[aria-current='page'] .lbl {
      font-weight: 700;
    }
    main {
      grid-area: 2 / 1;
    }
    /* The bar already says "Timers"; a second way out in the corner would only be one more thing. */
    .close {
      display: none;
    }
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
    .desk-in {
      overflow-y: visible;
    }
  }
</style>
