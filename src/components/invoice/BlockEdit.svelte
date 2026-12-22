<script lang="ts">
  /*
    A few lines of text changed where they stand (a note, how you get paid). At rest it is a button showing
    the text; a click turns it into a text area in the same place. Leaving the area saves, Escape puts the old
    text back. `onsave` returns a message when the text cannot be stored; the area then stays open.
  */
  import { tick } from 'svelte';
  import { t } from 'whisper-i18n/svelte';

  interface Props {
    value: string;
    /** What this is, for the accessible name. */
    label: string;
    placeholder?: string;
    maxlength?: number;
    /** Open for typing as soon as it appears: for something that was just added. */
    start?: boolean;
    onsave: (text: string) => Promise<string | null | void> | string | null | void;
    /** Editing has ended, with the text as it now stands. */
    ondone?: (text: string) => void;
  }
  let { value, label, placeholder = '', maxlength = 1000, start = false, onsave, ondone }: Props = $props();

  // svelte-ignore state_referenced_locally
  let editing = $state(start);
  // svelte-ignore state_referenced_locally
  let draft = $state(value);
  let problem = $state('');
  let busy = $state(false);
  let area = $state<HTMLTextAreaElement>();
  let button = $state<HTMLButtonElement>();

  $effect(() => {
    if (start) area?.focus();
  });

  async function edit(): Promise<void> {
    draft = value;
    problem = '';
    editing = true;
    await tick();
    area?.focus();
  }
  async function finish(save: boolean, refocus: boolean): Promise<void> {
    if (!editing || busy) return;
    const text = draft.replace(/\s+$/, '');
    let now = value;
    if (save && text !== value) {
      busy = true;
      try {
        const message = await onsave(text);
        if (message) {
          problem = message;
          return;
        }
        now = text;
      } finally {
        busy = false;
      }
    }
    editing = false;
    problem = '';
    ondone?.(now);
    if (refocus) {
      await tick();
      button?.focus();
    }
  }
</script>

{#if editing}
  <div class="be-edit">
    <textarea
      bind:this={area}
      bind:value={draft}
      class="textarea"
      rows="3"
      {maxlength}
      {placeholder}
      aria-label={label}
      aria-invalid={problem ? 'true' : undefined}
      aria-busy={busy}
      onblur={() => finish(true, false)}
      onkeydown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          void finish(false, true);
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          void finish(true, true);
        }
      }}
    ></textarea>
    {#if problem}<p class="error-text" role="alert">{problem}</p>{/if}
  </div>
{:else}
  <button bind:this={button} type="button" class="be" aria-label={t('edit.button', { label, value })} onclick={edit}>{value}</button>
{/if}

<style>
  .be {
    display: -webkit-box;
    width: calc(100% + 0.75rem);
    min-height: var(--hit);
    margin-inline: -0.375rem;
    padding: 0.375rem;
    overflow: hidden;
    border: 0;
    border-radius: var(--r-sm);
    background: none;
    color: var(--ink-2);
    font-size: var(--t-sm);
    line-height: 1.45;
    text-align: left;
    white-space: pre-line;
    overflow-wrap: anywhere;
    cursor: text;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    transition: background-color var(--dur) var(--ease);
  }
  .be:hover {
    background: var(--sunk);
    color: var(--ink);
  }
  .be-edit {
    display: grid;
    gap: var(--s1);
  }
  .be-edit .textarea {
    min-height: 4.5rem;
    font-size: var(--t-sm);
  }
  @media (pointer: coarse) {
    .be-edit .textarea {
      font-size: 1rem;
    }
  }
</style>
