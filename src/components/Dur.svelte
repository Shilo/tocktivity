<script lang="ts">
  /*
    A finished duration: hours and minutes at full weight, seconds small and quiet beside them. Showing
    the seconds is what lets every total on a page equal the sum of the rows above it.
  */
  import { clockParts, spoken, spokenExact } from '$lib/ui/format';

  let { seconds, live = false }: { seconds: number; live?: boolean } = $props();
  const parts = $derived(clockParts(seconds * 1000));
</script>

<span class="dur"
  ><span aria-hidden="true">{parts.hm}<span class="qs">:{parts.ss}</span></span><span class="vh"
    >{live ? `${spoken(seconds * 1000)} so far` : spokenExact(seconds)}</span
  ></span
>
