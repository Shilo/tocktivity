<script lang="ts" module>
  export interface TimerView {
    id: string;
    clientName: string;
    color: number;
    projectName: string;
    description: string;
    elapsed: number;
    running: boolean;
    startedAt: number;
    /** An open stretch longer than ten hours. */
    longRun: boolean;
    busy: boolean;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { clockParts, spoken, timeOfDay } from '$lib/ui/format';

  interface Props {
    timer: TimerView;
    showSeconds?: boolean;
    /** Open the note for typing as soon as the row appears. */
    editNote?: boolean;
    onpause: () => void;
    onresume: () => void;
    onstop: () => void;
    onnote: (text: string) => void;
    onopen: () => void;
    onnotedone?: () => void;
  }
  let { timer, showSeconds = true, editNote = false, onpause, onresume, onstop, onnote, onopen, onnotedone }: Props = $props();

  const parts = $derived(clockParts(timer.elapsed));
  const label = $derived(timer.projectName ? `${timer.clientName}, ${timer.projectName}` : timer.clientName);

  let editing = $state(false);
  let draft = $state('');
  let input = $state<HTMLInputElement>();
  let noteButton = $state<HTMLButtonElement>();

  async function startEdit(): Promise<void> {
    draft = timer.description;
    editing = true;
    await tick();
    input?.focus();
    input?.select();
  }
  async function finish(save: boolean, refocus: boolean): Promise<void> {
    if (!editing) return;
    editing = false;
    const text = draft.trim();
    if (save && text !== timer.description) onnote(text);
    onnotedone?.();
    if (refocus) {
      await tick();
      noteButton?.focus();
    }
  }
  function onkey(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault();
      void finish(true, true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      void finish(false, true);
    }
  }

  $effect(() => {
    if (editNote && !editing) void startEdit();
  });
</script>

<li class="lane" data-state={timer.running ? 'running' : 'paused'} data-long={timer.longRun || undefined} aria-busy={timer.busy}>
  <div class="who">
    <h3>
      <button type="button" class="name" onclick={onopen} title="Edit this timer">
        <span class="float" data-c={timer.color}></span>
        <span class="names"
          ><span class="client">{timer.clientName}</span>{#if timer.projectName}<span class="vh">, </span><span class="project">{timer.projectName}</span>{/if}<span class="vh">. Edit this timer</span></span
        >
      </button>
    </h3>
    <div class="sub">
      {#if timer.longRun && !editing}
        <p class="hint-line">
          <span>Running for {Math.floor(timer.elapsed / 3600000)} h.</span>
          <button type="button" class="link" onclick={onopen}>Still working?</button>
        </p>
      {:else if editing}
        <input
          bind:this={input}
          bind:value={draft}
          class="note-input"
          type="text"
          maxlength="200"
          placeholder="What are you working on?"
          aria-label="Note for {label}"
          onkeydown={onkey}
          onblur={() => finish(true, false)}
        />
      {:else if timer.description}
        <button bind:this={noteButton} type="button" class="note" onclick={startEdit} aria-label="Edit note for {label}: {timer.description}">
          <span>{timer.description}</span>
        </button>
      {:else}
        <button bind:this={noteButton} type="button" class="note add" onclick={startEdit} aria-label="Add a note to {label}">
          <Icon name="pencil" size={14} /><span>Add a note</span>
        </button>
      {/if}
    </div>
  </div>

  <div class="time">
    <span class="dur digits" aria-hidden="true"
      ><span class="hm">{parts.hm}</span>{#if showSeconds}<span class="ss">:{parts.ss}</span>{/if}</span
    >
    <span class="state">
      {#if timer.running}since {timeOfDay(timer.startedAt)}{:else}Paused{/if}
    </span>
    <span class="vh">{timer.running ? 'Running' : 'Paused'}, {spoken(timer.elapsed)}</span>
  </div>

  <div class="controls">
    {#if timer.running}
      <button type="button" class="btn" onclick={onpause} disabled={timer.busy} aria-label="Pause {label}" title="Pause">
        <Icon name="pause" size={16} /><span class="lbl">Pause</span>
      </button>
    {:else}
      <button type="button" class="btn" onclick={onresume} disabled={timer.busy} aria-label="Resume {label}" title="Resume">
        <Icon name="play" size={16} /><span class="lbl">Resume</span>
      </button>
    {/if}
    <button type="button" class="btn quiet" onclick={onstop} disabled={timer.busy} aria-label="Stop {label}" title="Stop and save">
      <Icon name="stop" size={16} /><span class="lbl">Stop</span>
    </button>
  </div>
</li>
