<script lang="ts">
  /* A native <dialog>: focus is trapped and returned by the browser, Escape closes it. */
  import type { Snippet } from 'svelte';

  interface Props {
    open: boolean;
    kind?: 'panel' | 'modal';
    label: string;
    onclose: () => void;
    children: Snippet;
  }
  let { open, kind = 'modal', label, onclose, children }: Props = $props();
  let el = $state<HTMLDialogElement>();

  $effect(() => {
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  });
</script>

<dialog
  bind:this={el}
  class={kind}
  aria-label={label}
  onclose={() => open && onclose()}
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
  onclick={(e) => {
    // A click on the backdrop lands on the dialog element itself.
    if (e.target === el) onclose();
  }}
>
  {#if open}{@render children()}{/if}
</dialog>
