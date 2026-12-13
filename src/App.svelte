<script lang="ts">
  import { route } from '$lib/ui/router.svelte';

  // The design gallery is a development aid and is not part of the production bundle.
  const galleryLoader = import.meta.env.DEV ? () => import('./dev/Gallery.svelte') : null;
</script>

{#if galleryLoader && route.parts[0] === 'design'}
  {#await galleryLoader() then m}
    <m.default state={route.parts[1] ?? 'timers-4'} />
  {/await}
{:else}
  <p style="padding:2rem">Loading…</p>
{/if}
