<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon, { type IconName } from './Icon.svelte';

  type Section = 'timers' | 'history' | 'invoices' | 'clients' | 'settings';
  interface Props {
    current: Section;
    /** Timers that are running or paused; shown beside "Timers" when you are elsewhere. */
    activeCount?: number;
    children: Snippet;
  }
  let { current, activeCount = 0, children }: Props = $props();

  const items: { id: Section; href: string; label: string; icon: IconName }[] = [
    { id: 'timers', href: '#/', label: 'Timers', icon: 'timers' },
    { id: 'history', href: '#/history', label: 'History', icon: 'history' },
    { id: 'invoices', href: '#/invoices', label: 'Invoices', icon: 'invoice' },
    { id: 'clients', href: '#/clients', label: 'Clients', icon: 'clients' },
  ];
</script>

<!-- The address hash is the route, so the skip link moves focus itself instead of navigating to #main. -->
<a
  class="skip"
  href="#main"
  onclick={(e) => {
    e.preventDefault();
    const main = document.getElementById('main');
    main?.focus();
    main?.scrollIntoView();
  }}>Skip to content</a
>

<header class="bar">
  <a class="mark" href="#/" aria-label="Tocktivity, go to Timers">Tocktivity</a>
  <nav class="top" aria-label="Main">
    {#each items as it (it.id)}
      <a href={it.href} aria-current={current === it.id ? 'page' : undefined}>
        {it.label}{#if it.id === 'timers' && activeCount > 0 && current !== 'timers'}<span class="count" aria-label="{activeCount} active">{activeCount}</span>{/if}
      </a>
    {/each}
  </nav>
  <a class="btn quiet icon gear" href="#/settings" aria-label="Settings" aria-current={current === 'settings' ? 'page' : undefined}>
    <Icon name="gear" />
  </a>
</header>

<main id="main" tabindex="-1">
  {@render children()}
</main>

<nav class="tabs" aria-label="Main">
  {#each items as it (it.id)}
    <a href={it.href} aria-current={current === it.id ? 'page' : undefined}>
      <span class="ico">
        <Icon name={it.icon} size={22} />
        {#if it.id === 'timers' && activeCount > 0 && current !== 'timers'}<span class="count">{activeCount}</span>{/if}
      </span>
      <span>{it.label}</span>
    </a>
  {/each}
</nav>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: var(--s5);
    height: var(--bar);
    padding-inline: max(var(--s5), env(safe-area-inset-left)) max(var(--s4), env(safe-area-inset-right));
    border-bottom: 1px solid var(--rule);
    background: var(--bg);
  }
  .mark {
    font-weight: 700;
    font-size: var(--t-lg);
    letter-spacing: -0.015em;
    color: var(--ink);
    text-decoration: none;
  }
  .top {
    display: flex;
    gap: var(--s1);
    flex: 1;
  }
  .top a {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    height: 2.25rem;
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
  .top a:hover {
    color: var(--ink);
    background: var(--sunk);
  }
  .top a[aria-current='page'] {
    color: var(--ink);
    font-weight: 600;
    box-shadow: inset 0 -2px 0 var(--ink);
    border-radius: var(--r-sm) var(--r-sm) 0 0;
  }
  .count {
    display: inline-grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding-inline: 0.3rem;
    border-radius: var(--r-full);
    background: var(--ink);
    color: var(--on-ink);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1;
  }
  .gear {
    margin-left: auto;
  }
  .gear[aria-current='page'] {
    color: var(--ink);
    background: var(--sunk);
  }

  main {
    min-height: calc(100dvh - var(--bar));
  }

  .tabs {
    display: none;
  }

  @media (max-width: 39.99rem) {
    .bar {
      height: 3rem;
      padding-inline: var(--s4) var(--s2);
    }
    .top {
      display: none;
    }
    main {
      min-height: 0;
      padding-bottom: calc(var(--bar) + env(safe-area-inset-bottom));
    }
    .tabs {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 20;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      height: calc(var(--bar) + env(safe-area-inset-bottom));
      padding-bottom: env(safe-area-inset-bottom);
      border-top: 1px solid var(--rule);
      background: var(--bg);
    }
    .tabs a {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 1px;
      color: var(--ink-2);
      font-size: 0.75rem;
      font-weight: 500;
      text-decoration: none;
    }
    .tabs a[aria-current='page'] {
      color: var(--ink);
      font-weight: 700;
    }
    .ico {
      position: relative;
      display: grid;
    }
    .ico .count {
      position: absolute;
      top: -0.3rem;
      left: 0.9rem;
      min-width: 1.05rem;
      height: 1.05rem;
      font-size: 0.6875rem;
      box-shadow: 0 0 0 2px var(--bg);
    }
  }
</style>
