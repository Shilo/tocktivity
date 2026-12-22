<script lang="ts">
  import { t } from 'whisper-i18n/svelte';
  import { toasts, dismiss, spoken } from '$lib/ui/toasts.svelte';
</script>

<div class="toasts" role="status" aria-live="polite">
  {#if spoken.text}<span class="vh">{spoken.text}</span>{/if}
  {#each toasts.list as item (item.id)}
    <div class="toast">
      <span>{item.text}</span>
      {#if item.action}
        <button
          type="button"
          class="btn"
          onclick={() => {
            item.action?.();
            dismiss(item.id);
          }}>{item.actionLabel ?? t('app.undo')}</button
        >
      {/if}
    </div>
  {/each}
</div>
