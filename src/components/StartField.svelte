<script lang="ts">
  import Icon from './Icon.svelte';
  import { suggest, type NamedClient, type NamedProject, type Pairing, type Suggestion } from '$lib/ui/suggest';

  interface Props {
    clients: NamedClient[];
    projects: NamedProject[];
    /** Most recent first. Used to order the list. */
    recents: Pairing[];
    busy?: boolean;
    /** Show the list as if the field were focused (design gallery only). */
    forceOpen?: boolean;
    initialQuery?: string;
    onstart: (choice: Suggestion) => void;
  }
  let { clients, projects, recents, busy = false, forceOpen = false, initialQuery = '', onstart }: Props = $props();

  // Both props only seed the field; they are for the design gallery.
  // svelte-ignore state_referenced_locally
  let query = $state(initialQuery);
  // svelte-ignore state_referenced_locally
  let open = $state(forceOpen);
  let active = $state(0);
  let input = $state<HTMLInputElement>();
  let list = $state<HTMLUListElement>();

  const options = $derived(suggest(query, clients, projects, recents));
  const hasClients = $derived(clients.some((c) => !c.archived));
  const shown = $derived(open && options.length > 0);

  $effect(() => {
    // Keep the highlight inside the list as it changes.
    if (active >= options.length) active = Math.max(0, options.length - 1);
  });

  export function focus(): void {
    input?.focus();
  }

  function choose(s: Suggestion | undefined): void {
    if (!s || busy) return;
    onstart(s);
    query = '';
    active = 0;
    open = false;
  }

  function onkey(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) open = true;
      else active = (active + 1) % Math.max(1, options.length);
      scrollActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) active = (active - 1 + options.length) % Math.max(1, options.length);
      scrollActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!open) open = true;
      else choose(options[active]);
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        open = false;
      } else if (query) {
        query = '';
      }
    }
  }

  function scrollActive(): void {
    queueMicrotask(() => list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }));
  }

  function oninput(): void {
    open = true;
    active = 0;
  }

  function onfocusout(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    if (!forceOpen && !(e.currentTarget as HTMLElement).contains(next)) open = false;
  }
</script>

<form
  class="start"
  role="search"
  aria-label="Start a timer"
  onsubmit={(e) => {
    e.preventDefault();
    if (open) choose(options[active]);
    else {
      open = true;
      input?.focus();
    }
  }}
  {onfocusout}
>
  <div class="box" data-open={shown}>
    <span class="lead"><Icon name="play" size={18} /></span>
    <input
      bind:this={input}
      bind:value={query}
      id="start-input"
      type="text"
      role="combobox"
      autocomplete="off"
      autocapitalize="words"
      spellcheck="false"
      aria-label="Start a timer: client or project"
      aria-expanded={shown}
      aria-controls="start-list"
      aria-autocomplete="list"
      aria-activedescendant={shown ? `start-opt-${active}` : undefined}
      placeholder={hasClients ? 'Start a timer: client or project' : 'Type a client’s name to start a timer'}
      {oninput}
      onkeydown={onkey}
      onfocus={() => (open = true)}
      onclick={() => (open = true)}
    />
    <button type="submit" class="btn primary" disabled={busy} aria-busy={busy}>Start</button>
  </div>

  {#if shown}
    <ul bind:this={list} id="start-list" class="pop" role="listbox" aria-label="Clients and projects">
      {#each options as s, i (s.key)}
        <!-- Keys are handled on the input, as the combobox pattern requires. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <li
          id="start-opt-{i}"
          role="option"
          aria-selected={i === active}
          onpointerdown={(e) => e.preventDefault()}
          onpointermove={() => (active = i)}
          onclick={() => choose(s)}
        >
          {#if s.kind === 'pair'}
            <span class="float" data-c={s.color}></span>
            <span class="text"><b>{s.client}</b>{#if s.project}<span class="proj">{s.project}</span>{/if}</span>
            {#if s.recent}<span class="tag">Recent</span>{/if}
          {:else if s.kind === 'new-project'}
            <span class="plus"><Icon name="plus" size={14} /></span>
            <span class="text">New project <b>{s.name}</b> for {s.client}</span>
          {:else}
            <span class="plus"><Icon name="plus" size={14} /></span>
            <span class="text">New client <b>{s.name}</b></span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</form>

<style>
  .start {
    position: relative;
  }
  .box {
    display: flex;
    align-items: center;
    gap: var(--s2);
    height: 3.25rem;
    padding: 0 0.4375rem 0 var(--s4);
    border: 1px solid var(--edge);
    border-radius: var(--r-md);
    background: var(--surface);
    transition: border-color var(--dur) var(--ease);
  }
  .box:hover {
    border-color: var(--ink-2);
  }
  .box:focus-within {
    border-color: var(--accent);
    outline: 2px solid var(--accent);
    outline-offset: -1px;
  }
  .lead {
    display: flex;
    color: var(--ink-3);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0 var(--s1);
    border: 0;
    background: none;
    font-size: var(--t-lg);
  }
  input::placeholder {
    color: var(--ink-3);
    opacity: 1;
  }
  input:focus-visible {
    outline: none;
  }
  .box .btn {
    min-height: 2.375rem;
    padding-inline: 1.125rem;
    font-size: var(--t-md);
  }

  .pop {
    position: absolute;
    z-index: 30;
    top: calc(100% + var(--s2));
    left: 0;
    right: 0;
    max-height: min(22rem, 60dvh);
    margin: 0;
    padding: var(--s1);
    overflow-y: auto;
    list-style: none;
    border: 1px solid var(--rule);
    border-radius: var(--r-md);
    background: var(--surface);
    box-shadow: var(--shadow-pop);
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--s3);
    min-height: 2.5rem;
    padding: 0 var(--s3);
    border-radius: var(--r-sm);
    cursor: pointer;
  }
  li[aria-selected='true'] {
    background: var(--accent-soft);
  }
  .text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b {
    font-weight: 600;
  }
  .proj {
    color: var(--ink-2);
  }
  .proj::before {
    content: '·';
    margin-inline: 0.4em;
    color: var(--ink-3);
  }
  .tag {
    font-size: var(--t-xs);
    color: var(--ink-3);
  }
  li[aria-selected='true'] .tag {
    color: var(--ink-2); /* --ink-3 on the selected row's tint falls just under 4.5:1 */
  }
  .plus {
    display: grid;
    place-items: center;
    width: 0.625rem;
    color: var(--ink-2);
  }

  @container board (max-width: 39.99rem) {
    input {
      font-size: 1rem; /* 16px: smaller and iOS zooms the page on focus */
    }
    li {
      min-height: 2.75rem;
    }
  }
</style>
