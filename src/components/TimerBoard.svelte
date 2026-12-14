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
    /** A backup is due: one quiet line above the foot. */
    backupDue?: { days: number | null; changes: number } | null;
    backupSaving?: boolean;
    onbackup?: () => void;
    onbackuplater?: () => void;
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
    backupDue = null,
    backupSaving = false,
    onbackup,
    onbackuplater,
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

<div class="board-in">
  <h1 class="vh">Timers</h1>

  <div class="top">
    <div class="col">
      <StartField bind:this={field} {clients} {projects} {recents} busy={starting} {forceOpen} {initialQuery} {onstart} />

      {#if chips.length}
        <div class="again" role="group" aria-label="Start again">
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
    </div>
  </div>

  <div class="scroll">
    <div class="col">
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
      {:else if firstRun}
        <div class="empty">
          <h2>Start your first timer</h2>
          <p>Type a client’s name and press Enter.</p>
        </div>
      {:else}
        <p class="idle">Nothing running.</p>
      {/if}
    </div>
  </div>

  {#if backupDue}
    <div class="nudge">
      <div class="col">
        <span class="nudge-text">
          <span class="nudge-dot" aria-hidden="true"></span>
          {#if backupDue.days === null}Not backed up yet{:else}Last backup {backupDue.days} days ago{/if}
        </span>
        <button type="button" class="link" onclick={onbackup} disabled={backupSaving}>Download backup</button>
        <button type="button" class="later" onclick={onbackuplater}>Later</button>
      </div>
    </div>
  {/if}

  {#if timers.length || todayMs > 0}
    <div class="foot">
      <div class="col">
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
    </div>
  {/if}
</div>

<style>
  /* Three parts: the start field stays at the top, the foot at the bottom, and only the timers scroll. */
  .board-in {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .col {
    width: min(100% - 2 * var(--s4), var(--column));
    margin-inline: auto;
  }
  .top {
    position: relative;
    z-index: 2;
    padding-block: var(--s4) var(--s3);
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable both-edges;
  }
  /*
    One row that scrolls sideways and fades out where it continues. (Wrapping and clipping the second row
    would leave chips that the keyboard can reach but nobody can see.)
  */
  .again {
    display: flex;
    gap: var(--s2);
    margin-top: var(--s2);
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
    max-width: 16rem;
    min-height: 1.75rem;
    padding: 0 0.625rem 0 0.5rem;
    border: 1px solid var(--rule);
    border-radius: var(--r-full);
    background: transparent;
    color: var(--ink-2);
    font-size: var(--t-xs);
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

  .empty {
    padding-block: var(--s5);
  }
  .idle {
    padding-block: var(--s4);
    color: var(--ink-3);
    font-size: var(--t-sm);
  }

  /* The backup reminder: one line, in the board, never pushing the timers down. */
  .nudge {
    border-top: 1px solid var(--rule);
    font-size: var(--t-xs);
  }
  .nudge .col {
    display: flex;
    align-items: center;
    gap: var(--s3);
    min-height: 2rem;
  }
  .nudge-text {
    display: inline-flex;
    align-items: center;
    gap: var(--s2);
    margin-right: auto;
    color: var(--ink-2);
  }
  .nudge-dot {
    width: 0.4375rem;
    height: 0.4375rem;
    border-radius: 50%;
    background: var(--alarm);
  }
  .later {
    padding: 0.125rem 0;
    border: 0;
    background: none;
    color: var(--ink-2);
  }
  .later:hover {
    color: var(--ink);
  }

  .foot {
    border-top: 1px solid var(--rule);
    padding-bottom: env(safe-area-inset-bottom);
    font-size: var(--t-sm);
    user-select: none;
  }
  .foot .col {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    min-height: 2.75rem;
  }
  .bulk {
    display: flex;
    gap: var(--s1);
    margin-right: calc(-1 * var(--s2));
  }
  .bulk .btn {
    min-height: 2rem;
    padding-inline: 0.625rem;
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

  @container board (max-width: 39.99rem) {
    .top {
      padding-block: var(--s3) var(--s2);
    }
    .col {
      width: calc(100% - 2 * var(--s3));
    }
  }
  @media (pointer: coarse) {
    .chip {
      min-height: 2.25rem;
      font-size: var(--t-sm);
    }
    .bulk .btn {
      min-height: 2.5rem;
    }
  }
  /* A short window gives its height to the timers: recent jobs are in the start field's list anyway. */
  @media (max-height: 26rem) {
    .again {
      display: none;
    }
  }
</style>
