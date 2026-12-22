<script lang="ts" module>
  export interface TimerView {
    id: string;
    clientName: string;
    color: number;
    projectName: string;
    description: string;
    elapsed: number;
    running: boolean;
    /** An open stretch longer than ten hours. */
    longRun: boolean;
    busy: boolean;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { t } from 'whisper-i18n/svelte';
  import Icon from './Icon.svelte';
  import { clockParts, spoken } from '$lib/ui/format';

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
    <div class="title">
    <h3>
      <button type="button" class="name" onclick={onopen} title={t('timer.edit')}>
        <span class="float" data-c={timer.color}></span>
        <span class="names"
          ><span class="client">{timer.clientName}</span>{#if timer.projectName}<span class="vh">, </span><span class="project">{timer.projectName}</span>{/if}<span class="vh">. {t('timer.edit')}</span></span
        >
      </button>
    </h3>
    {#if !timer.description && !editing && !timer.longRun}
      <button bind:this={noteButton} type="button" class="add" onclick={startEdit} aria-label={t('timer.addNoteFor', { name: label })} title={t('timer.addNote')}>
        <Icon name="pencil" size={14} />
      </button>
    {/if}
    </div>
    {#if timer.longRun || editing || timer.description}
    <div class="sub">
      {#if timer.longRun && !editing}
        <p class="hint-line">
          <span>{t('timer.longRun', { hours: Math.floor(timer.elapsed / 3600000) })}</span>
          <button type="button" class="link" onclick={onopen}>{t('timer.stillWorking')}</button>
        </p>
      {:else if editing}
        <input
          bind:this={input}
          bind:value={draft}
          class="note-input"
          type="text"
          maxlength="200"
          placeholder={t('timer.notePlaceholder')}
          aria-label={t('timer.noteFor', { name: label })}
          onkeydown={onkey}
          onblur={() => finish(true, false)}
        />
      {:else if timer.description}
        <button bind:this={noteButton} type="button" class="note" onclick={startEdit} aria-label={t('timer.editNoteFor', { name: label, note: timer.description })}>
          <span>{timer.description}</span>
        </button>
      {/if}
    </div>
    {/if}
  </div>

  <div class="time">
    <span class="dur digits" aria-hidden="true"
      ><span class="hm">{parts.hm}</span>{#if showSeconds}<span class="ss">:{parts.ss}</span>{/if}</span
    >
    {#if !timer.running}<span class="state">{t('timer.paused')}</span>{/if}
    <span class="vh">{t(timer.running ? 'timer.runningFor' : 'timer.pausedAt', { time: spoken(timer.elapsed) })}</span>
  </div>

  <div class="controls">
    {#if timer.running}
      <button type="button" class="btn" onclick={onpause} disabled={timer.busy} aria-label={t('timer.pauseNamed', { name: label })} title={t('timer.pause')}>
        <Icon name="pause" size={16} />
      </button>
    {:else}
      <button type="button" class="btn" onclick={onresume} disabled={timer.busy} aria-label={t('timer.resumeNamed', { name: label })} title={t('timer.resume')}>
        <Icon name="play" size={16} />
      </button>
    {/if}
    <button type="button" class="btn quiet" onclick={onstop} disabled={timer.busy} aria-label={t('timer.stopNamed', { name: label })} title={t('timer.stop')}>
      <Icon name="stop" size={16} />
    </button>
  </div>
</li>
