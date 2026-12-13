<script lang="ts">
  import { toasts, dismiss } from '$lib/ui/toasts.svelte';
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toasts.list as t (t.id)}
    <div class="toast">
      <span>{t.text}</span>
      {#if t.action}
        <button
          type="button"
          class="btn"
          onclick={() => {
            t.action?.();
            dismiss(t.id);
          }}>{t.actionLabel ?? 'Undo'}</button
        >
      {/if}
    </div>
  {/each}
</div>
