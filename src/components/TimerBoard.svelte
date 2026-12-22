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
  /*
    The timers, alone. A field to start one, the timers sized to the room they have, and one quiet line at
    the foot. Nothing else is here until it is asked for.
  */
  import { untrack } from 'svelte';
  import { t } from 'whisper-i18n/svelte';
  import StartField from './StartField.svelte';
  import TimerRow, { type TimerView } from './TimerRow.svelte';
  import Icon from './Icon.svelte';
  import { hm } from '$lib/ui/format';
  import { bulkLabels } from '$lib/ui/bulk';
  import { fitTimers, type Fit } from '$lib/ui/fit';
  import type { NamedClient, NamedProject, Pairing, Suggestion } from '$lib/ui/suggest';

  interface Props {
    timers: TimerView[];
    clients: NamedClient[];
    projects: NamedProject[];
    recents: Pairing[];
    /** Recent pairings that have no active timer. Offered only while nothing is running. */
    chips: RecentChip[];
    todayMs: number;
    showSeconds?: boolean;
    /** An area is open beside the timers: they are drawn as a compact list. */
    beside?: boolean;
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
    /** A backup is due: one mark at the foot that downloads it. */
    backupDue?: boolean;
    backupSaving?: boolean;
    onbackup?: () => void;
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
    beside = false,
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
    backupDue = false,
    backupSaving = false,
    onbackup,
    onnotedone,
  }: Props = $props();

  const bulk = $derived(bulkLabels(timers.length, timers.filter((x) => x.running).length));
  const firstRun = $derived(!clients.some((c) => !c.archived));

  // ---------- Sizing the timers to the room ----------
  let room = $state<HTMLElement>();
  let box = $state({ w: 0, h: 0 });
  $effect(() => {
    if (!room) return;
    const el = room;
    const read = (): void => {
      // The pane's own width (scrollbar gutters included) is what the layout's container queries see.
      if (el.offsetWidth !== box.w || el.clientHeight !== box.h) box = { w: el.offsetWidth, h: el.clientHeight };
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  });

  const rem = typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const noted = $derived(timers.filter((x) => x.description || x.longRun).length);
  const want = $derived(fitTimers(timers.length, box.w, box.h, rem, beside, noted));
  let fit = $state.raw<Fit>(fitTimers(1, 0, 0, rem));
  /** Beside an area in a pane of ordinary width: client over project, the note left to the timer's editor. */
  const compact = $derived(beside && !fit.stacked && fit.density === 'full' && box.w < 36 * rem);
  let list = $state<HTMLElement>();
  /** Asked at the moment of deciding, so a list that went away with the pointer on it cannot leave a stale answer. */
  const over = (): boolean => !!list?.matches(':hover');
  let lastCount = -1;
  $effect(() => {
    const next = want;
    const count = untrack(() => timers.length);
    const now = untrack(() => fit);
    // Stopping a timer makes the rest larger. That waits until the pointer has left the list, so the next
    // timer's controls never slide under a hand that is about to click again. Getting smaller is immediate.
    const hold = over() && count < lastCount && next.digits > now.digits;
    if (!hold) {
      lastCount = count;
      if (!same(next, now)) fit = next;
    }
  });
  const same = (a: Fit, b: Fit): boolean => a.digits === b.digits && a.density === b.density && a.stacked === b.stacked;
  function leave(): void {
    lastCount = timers.length;
    if (!same(want, fit)) fit = want;
  }

  let field = $state<{ focus: () => void }>();
  export function focusStart(): void {
    field?.focus();
  }
</script>

<div class="board-in" data-beside={beside || undefined}>
  <h1 class="vh">{t('nav.timers')}</h1>

  <div class="top">
    <div class="col">
      <StartField bind:this={field} {clients} {projects} {recents} busy={starting} {forceOpen} {initialQuery} {onstart} />
    </div>
  </div>

  <div class="scroll" bind:this={room}>
    <div class="col">
      {#if timers.length}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions (only watches where the pointer is) -->
        <ul
          class="lanes"
          data-density={fit.density}
          data-stacked={fit.stacked || undefined}
          data-compact={compact || undefined}
          bind:this={list}
          style:--digits="{fit.digits}px"
          aria-label={t('timer.list')}
          onpointerleave={leave}
        >
          {#each timers as timer (timer.id)}
            <TimerRow
              {timer}
              {showSeconds}
              editNote={noteFor === timer.id}
              onpause={() => onpause(timer.id)}
              onresume={() => onresume(timer.id)}
              onstop={() => onstop(timer.id)}
              onnote={(text) => onnote(timer.id, text)}
              onopen={() => onopen(timer.id)}
              {onnotedone}
            />
          {/each}
        </ul>
      {:else if firstRun}
        <p class="idle">{t('start.first')}</p>
      {:else if chips.length}
        <!-- With nothing running, the jobs you were last on are one click away. Once a timer runs they step aside. -->
        <ul class="again" aria-label={t('start.again')}>
          {#each chips as c (c.clientId + '/' + (c.projectId ?? ''))}
            <li>
              <button
                type="button"
                class="redo"
                disabled={starting}
                onclick={() =>
                  onstart({ kind: 'pair', key: '', clientId: c.clientId, projectId: c.projectId, client: c.client, project: c.project, color: c.color, recent: true })}
                aria-label={t('start.againFor', { name: c.project ? `${c.client}, ${c.project}` : c.client })}
              >
                <span class="float" data-c={c.color}></span>
                <span class="redo-text"><span class="redo-client">{c.client}</span>{#if c.project}<span class="redo-proj">{c.project}</span>{/if}</span>
                <span class="redo-go"><Icon name="play" size={14} /></span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>

  {#if timers.length || todayMs > 0 || backupDue}
    <div class="foot">
      <div class="col">
        {#if timers.length || todayMs > 0}
          <a href="#/history" class="today">{t('timer.today')} <span class="dur">{hm(todayMs)}</span></a>
        {:else}<span></span>{/if}
        <div class="bulk">
          {#if backupDue}
            <button type="button" class="btn quiet backup" onclick={onbackup} disabled={backupSaving} title={t('timer.backUpDue')}>
              <span class="backup-dot" aria-hidden="true"></span>{t('timer.backUp')}
            </button>
          {/if}
          {#if bulk.resume}
            <button type="button" class="btn quiet" onclick={onresumeall}><Icon name="play" size={14} />{bulk.resume}</button>
          {/if}
          {#if bulk.pause}
            <button type="button" class="btn quiet" onclick={onpauseall}><Icon name="pause" size={14} />{bulk.pause}</button>
          {/if}
        </div>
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
    width: min(100% - 2 * var(--s5), var(--column));
    margin-inline: auto;
  }
  /* The field is as wide as a name, not as wide as the window. */
  .top .col > :global(*) {
    max-width: 30rem;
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
    scrollbar-width: thin;
  }
  /* Beside an area the field sits level with the area's own row of tools. */
  .board-in[data-beside] .top {
    display: grid;
    align-items: center;
    height: 3.25rem;
    padding-block: 0;
  }

  .idle {
    padding-block: var(--s4);
    color: var(--ink-3);
    font-size: var(--t-sm);
  }

  /* Start again: the last few jobs, as quiet rows. */
  .again {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .redo {
    display: flex;
    align-items: center;
    gap: var(--s3);
    min-height: 2.75rem;
    padding: 0 var(--s2);
    margin-inline: calc(-1 * var(--s2));
    width: calc(100% + 2 * var(--s2));
    border: 0;
    border-radius: var(--r-sm);
    background: none;
    color: var(--ink-2);
    text-align: left;
    transition:
      color var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .redo:hover {
    background: var(--sunk);
    color: var(--ink);
  }
  .redo:disabled {
    opacity: 0.5;
  }
  .redo-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .redo-proj::before {
    content: '·';
    margin-inline: 0.4em;
    color: var(--ink-3);
  }
  .redo-proj {
    color: var(--ink-3);
  }
  .redo-go {
    display: grid;
    color: var(--ink-3);
    opacity: 0;
    transition: opacity var(--dur) var(--ease);
  }
  .redo:hover .redo-go,
  .redo:focus-visible .redo-go {
    opacity: 1;
  }

  .foot {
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
    color: var(--ink-2);
  }
  .bulk .btn:hover {
    color: var(--ink);
  }
  .backup-dot {
    width: 0.4375rem;
    height: 0.4375rem;
    border-radius: 50%;
    background: var(--alarm);
  }
  .today {
    display: inline-flex;
    align-items: center;
    min-height: 1.5rem; /* the minimum pointer target */
    color: var(--ink-3);
    text-decoration: none;
  }
  .today:hover {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-thickness: 1px;
  }
  .today .dur {
    margin-left: 0.35em;
    font-weight: 500;
    color: var(--ink-2);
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
    .bulk .btn {
      min-height: 2.5rem;
    }
    .redo-go {
      opacity: 1;
    }
  }
</style>
