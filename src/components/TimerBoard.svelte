<script lang="ts" module>
  export interface RecentChip {
    clientId: string;
    projectId: string | null;
    client: string;
    project: string;
    color: number;
  }
</script>

<script lang="ts">
  import StartField from './StartField.svelte';
  import TimerRow, { type TimerView } from './TimerRow.svelte';
  import Icon from './Icon.svelte';
  import { hm } from '$lib/ui/format';
  import { bulkLabels } from '$lib/ui/bulk';
  import type { NamedClient, NamedProject, Pairing, Suggestion } from '$lib/ui/suggest';

  interface Props {
    timers: TimerView[];
    clients: NamedClient[];
    projects: NamedProject[];
    recents: Pairing[];
    /** Recent pairings that have no active timer. */
    chips: RecentChip[];
    todayMs: number;
    showSeconds?: boolean;
    starting?: boolean;
    /** The timer whose note should open for typing (the one just started). */
    noteFor?: string | null;
    forceOpen?: boolean;
    initialQuery?: string;
    onstart: (choice: Suggestion) => void;
    onpause: (id: string) => void;
    onresume: (id: string) => void;
    onstop: (id: string) => void;
    onnote: (id: string, text: string) => void;
    onopen: (id: string) => void;
    onpauseall: () => void;
    onresumeall: () => void;
    onnotedone?: () => void;
  }
  let {
    timers,
    clients,
    projects,
    recents,
    chips,
    todayMs,
    showSeconds = true,
    starting = false,
    noteFor = null,
    forceOpen = false,
    initialQuery = '',
    onstart,
    onpause,
    onresume,
    onstop,
    onnote,
    onopen,
    onpauseall,
    onresumeall,
    onnotedone,
  }: Props = $props();

  const density = $derived(timers.length <= 1 ? 'solo' : timers.length <= 4 ? 'few' : timers.length <= 8 ? 'some' : 'many');
  const bulk = $derived(bulkLabels(timers.length, timers.filter((t) => t.running).length));
  const firstRun = $derived(!clients.some((c) => !c.archived));

  let field = $state<{ focus: () => void }>();
  export function focusStart(): void {
    field?.focus();
  }
</script>

<div class="page board">
  <h1 class="vh">Timers</h1>

  <StartField bind:this={field} {clients} {projects} {recents} busy={starting} {forceOpen} {initialQuery} {onstart} />

  {#if chips.length}
    <div class="again" aria-label="Start again">
      {#each chips as c (c.clientId + '/' + (c.projectId ?? ''))}
        <button
          type="button"
          class="chip"
          disabled={starting}
          onclick={() =>
            onstart({ kind: 'pair', key: '', clientId: c.clientId, projectId: c.projectId, client: c.client, project: c.project, color: c.color, recent: true })}
          aria-label="Start a timer for {c.client}{c.project ? `, ${c.project}` : ''}"
        >
          <span class="float" data-c={c.color}></span>
          <span class="chip-text">{c.client}{#if c.project}<span class="chip-proj">{c.project}</span>{/if}</span>
        </button>
      {/each}
    </div>
  {/if}

  {#if timers.length}
    <ul class="lanes" data-density={density} aria-label="Active timers">
      {#each timers as t (t.id)}
        <TimerRow
          timer={t}
          {showSeconds}
          editNote={noteFor === t.id}
          onpause={() => onpause(t.id)}
          onresume={() => onresume(t.id)}
          onstop={() => onstop(t.id)}
          onnote={(text) => onnote(t.id, text)}
          onopen={() => onopen(t.id)}
          {onnotedone}
        />
      {/each}
    </ul>

    <div class="foot">
      <a href="#/history" class="today">Today <span class="dur">{hm(todayMs)}</span></a>
      {#if bulk.resume || bulk.pause}
        <div class="bulk">
          {#if bulk.resume}
            <button type="button" class="btn quiet" onclick={onresumeall}><Icon name="play" size={14} />{bulk.resume}</button>
          {/if}
          {#if bulk.pause}
            <button type="button" class="btn quiet" onclick={onpauseall}><Icon name="pause" size={14} />{bulk.pause}</button>
          {/if}
        </div>
      {/if}
    </div>
  {:else if firstRun}
    <div class="empty">
      <h2>Start your first timer</h2>
      <p>
        Type a client’s name above and press Enter. That is all it takes. You can run as many timers at once as you need, and add
        projects, rates and invoices when you get to them.
      </p>
    </div>
  {:else}
    <div class="empty">
      <h2>Nothing is running</h2>
      <p>
        Pick a recent job above, or type a client or project to start a timer.
        {#if todayMs > 0}You have tracked <span class="dur">{hm(todayMs)}</span> today; it is in <a href="#/history">History</a>.{/if}
      </p>
    </div>
  {/if}
</div>

<style>
  .board {
    padding-top: var(--s7);
  }
  /*
    One row that scrolls sideways and fades out where it continues. (Wrapping and clipping the second row
    would leave chips that the keyboard can reach but nobody can see.)
  */
  .again {
    display: flex;
    gap: var(--s2);
    margin-top: var(--s3);
    overflow-x: auto;
    scrollbar-width: none;
    /* Room for focus rings inside the scroller, and for the last chip to scroll clear of the fade. */
    padding: 3px 2rem 3px 3px;
    margin-inline: -3px 0;
    mask-image: linear-gradient(90deg, #000 calc(100% - 2rem), transparent);
  }
  /* A chip that has keyboard focus must never sit inside the fade. */
  .again:focus-within {
    mask-image: none;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--s2);
    flex: none;
    max-width: 18rem;
    min-height: 2rem;
    padding: 0 0.75rem 0 0.625rem;
    border: 1px solid var(--rule);
    border-radius: var(--r-full);
    background: transparent;
    color: var(--ink-2);
    font-size: var(--t-sm);
    transition:
      border-color var(--dur) var(--ease),
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .chip:hover {
    border-color: var(--edge);
    background: var(--surface);
    color: var(--ink);
  }
  .chip:disabled {
    opacity: 0.5;
  }
  .chip-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip-proj::before {
    content: '·';
    margin-inline: 0.35em;
    color: var(--ink-3);
  }
  .lanes {
    margin-top: var(--s6);
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    min-height: 2.75rem;
    margin-top: var(--s2);
    font-size: var(--t-sm);
  }
  .bulk {
    display: flex;
    gap: var(--s1);
  }
  .today {
    display: inline-block;
    padding-block: 0.0625rem; /* 24px tall: the minimum pointer target */
    color: var(--ink-2);
    text-decoration: none;
  }
  .today:hover {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-thickness: 1px;
  }
  .today .dur {
    margin-left: 0.35em;
    font-size: var(--t-md);
    font-weight: 500;
    color: var(--ink);
  }
  .empty {
    margin-top: var(--s5);
  }
  .empty .dur {
    color: var(--ink);
    font-weight: 500;
  }

  @media (max-width: 39.99rem) {
    .board {
      padding-top: var(--s5);
    }
    .lanes {
      margin-top: var(--s5);
    }
    .chip {
      min-height: 2.25rem;
    }
  }
</style>
