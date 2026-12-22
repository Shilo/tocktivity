<script lang="ts">
  /*
    A value you change where it stands. At rest it is a button showing the value; a click (or Enter) turns it
    into a field in the same place. Enter saves, Escape puts the old value back, leaving the field saves if the
    value is valid. `onsave` returns a message when the value cannot be stored; the field then stays open.
  */
  import { tick, type Snippet } from 'svelte';
  import { t } from 'whisper-i18n/svelte';

  interface Props {
    value: string;
    /** What this is, for the accessible name: "Hourly rate for Otter Labs". */
    label: string;
    /** Shown when there is no value yet. A verb, so an empty value still says what a click does. */
    empty?: string;
    align?: 'start' | 'end';
    inputmode?: 'text' | 'decimal' | 'numeric';
    maxlength?: number;
    placeholder?: string;
    /** Width of the field while editing, in ch. */
    size?: number;
    disabled?: boolean;
    onsave: (text: string) => Promise<string | null | void> | string | null | void;
    /** How the value looks at rest, when it is more than the text itself. */
    children?: Snippet;
  }
  let { value, label, empty = t('edit.set'), align = 'start', inputmode = 'text', maxlength = 120, placeholder = '', size, disabled = false, onsave, children }: Props = $props();

  let editing = $state(false);
  let draft = $state('');
  let problem = $state('');
  let busy = $state(false);
  let input = $state<HTMLInputElement>();
  let button = $state<HTMLButtonElement>();

  export async function edit(): Promise<void> {
    if (disabled || editing) return;
    draft = value;
    problem = '';
    editing = true;
    await tick();
    input?.focus();
    input?.select();
  }
  async function finish(save: boolean, refocus: boolean): Promise<void> {
    if (!editing || busy) return;
    const text = draft.trim();
    if (save && text !== value.trim()) {
      busy = true;
      try {
        const message = await onsave(text);
        if (message) {
          problem = message;
          // Only keep the cursor here if it has not been taken elsewhere in the meantime.
          if (refocus && (document.activeElement === input || document.activeElement === document.body)) input?.focus();
          return;
        }
      } catch {
        problem = t('edit.failed');
        return;
      } finally {
        busy = false;
      }
    }
    editing = false;
    problem = '';
    if (refocus) {
      await tick();
      button?.focus();
    }
  }
  function onkey(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault();
      void finish(true, true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      void finish(false, true);
    }
  }
</script>

{#if editing}
  <span class="ie-edit" data-align={align}>
    <input
      bind:this={input}
      bind:value={draft}
      class="ie-input"
      type="text"
      {inputmode}
      {maxlength}
      {placeholder}
      size={size ?? Math.max(4, Math.min(28, draft.length + 2))}
      autocomplete="off"
      aria-label={label}
      aria-invalid={problem ? 'true' : undefined}
      aria-busy={busy}
      onkeydown={onkey}
      onblur={() => finish(true, false)}
    />
    {#if problem}<span class="ie-problem" role="alert">{problem}</span>{/if}
  </span>
{:else}
  <button bind:this={button} type="button" class="ie" class:is-empty={!value} data-align={align} {disabled} aria-label={t('edit.button', { label, value: value || empty })} onclick={edit}>
    {#if children && value}{@render children()}{:else}{value || empty}{/if}
  </button>
{/if}

<style>
  .ie {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    min-height: 1.75rem;
    margin-inline: -0.375rem;
    padding: 0 0.375rem;
    border: 0;
    border-radius: var(--r-sm);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: text;
    transition: background-color var(--dur) var(--ease);
  }
  .ie[data-align='end'] {
    justify-content: flex-end;
    text-align: right;
  }
  .ie:hover:not(:disabled) {
    background: var(--sunk);
  }
  .ie:disabled {
    cursor: default;
  }
  /* An empty value shows its verb, so it can be found without hovering. */
  .ie.is-empty {
    color: var(--ink-3);
    cursor: pointer;
  }
  .ie-edit {
    position: relative;
    display: inline-flex;
    max-width: 100%;
    margin-inline: -0.375rem;
  }
  .ie-input {
    max-width: 100%;
    min-height: 1.75rem;
    padding: 0 0.3125rem;
    border: 1px solid var(--accent);
    border-radius: var(--r-sm);
    background: var(--surface);
    font: inherit;
  }
  .ie-edit[data-align='end'] .ie-input {
    text-align: right;
  }
  .ie-input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 0;
  }
  .ie-input[aria-invalid='true'] {
    border-color: var(--alarm);
  }
  .ie-problem {
    position: absolute;
    z-index: 6;
    top: calc(100% + 2px);
    right: 0;
    width: max-content;
    max-width: 18rem;
    padding: 0.125rem 0.5rem;
    border: 1px solid var(--alarm);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--alarm);
    font-size: var(--t-xs);
    font-weight: 400;
    text-align: left;
    white-space: normal;
  }
  .ie-edit[data-align='start'] .ie-problem {
    right: auto;
    left: 0;
  }
  @media (pointer: coarse) {
    .ie,
    .ie-input {
      min-height: 2.25rem;
    }
    .ie-input {
      font-size: 1rem;
    }
  }
</style>
