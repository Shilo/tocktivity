<script lang="ts">
  /*
    A finished duration: hours and minutes at full weight, seconds small and quiet beside them. Showing
    the seconds is what lets every total on a page equal the sum of the rows above it. A figure that
    stands alone, with no rows beside it to add up, passes `exact={false}` and shows hours and minutes.
  */
  import { t } from 'whisper-i18n/svelte';
  import { clockParts, spoken, spokenExact } from '$lib/ui/format';

  let { seconds, live = false, exact = true }: { seconds: number; live?: boolean; exact?: boolean } = $props();
  const parts = $derived(clockParts(seconds * 1000));
</script>

<span class="dur"
  ><span aria-hidden="true">{parts.hm}{#if exact}<span class="qs">:{parts.ss}</span>{/if}</span><span class="vh"
    >{live ? t('duration.soFar', { time: spoken(seconds * 1000) }) : exact ? spokenExact(seconds) : spoken(seconds * 1000)}</span
  ></span
>
