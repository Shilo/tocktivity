<script lang="ts">
  /*
    The desk the invoice page lies on. The sheet is fitted to the pane (its whole height stays in view where the
    window allows), and it rests on a sunk tray, so in the dark theme the white page is a sheet on a desk and
    not a bright wall. The builder and the invoice view share it, so the page never moves between them.
    Controls that reshape the page and nothing else (paper size, grouping) go in the foot, under the sheet.
  */
  import type { Snippet } from 'svelte';
  import { t } from 'whisper-i18n/svelte';
  import InvoicePaper from '../InvoicePaper.svelte';
  import type { InvoiceDocument } from '$lib/domain/types';

  let { doc, label, foot }: { doc: InvoiceDocument | null; label?: string; foot?: Snippet } = $props();
</script>

<div class="tray" data-paper={doc?.paper ?? 'A4'} role="group" aria-label={label ?? t('invoice.preview')}>
  <div class="fit">
    {#if doc}<InvoicePaper {doc} />{/if}
  </div>
  {#if foot}<div class="tray-foot">{@render foot()}</div>{/if}
</div>

<style>
  .tray {
    --ratio: 1.4142;
    display: grid;
    gap: var(--s3);
    padding: var(--s4);
    border-radius: var(--r-md);
    background: var(--sunk);
  }
  .tray[data-paper='Letter'] {
    --ratio: 1.2941;
  }
  /* As wide as the pane allows, but no wider than lets the whole sheet stand in the window. */
  .fit {
    width: min(100%, clamp(22rem, calc((100dvh - 11rem) / var(--ratio)), 40rem));
    margin-inline: auto;
  }
  .fit:empty {
    aspect-ratio: 1 / var(--ratio);
  }
  .tray-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--s1) var(--s3);
  }
  .tray-foot:empty {
    display: none;
  }
  /* A phone: the tray reaches the edges of the pane so the sheet is as large as it can be. */
  @container desk (max-width: 39.99rem) {
    .tray {
      margin-inline: calc(-1 * var(--s4));
      padding: var(--s3) var(--s2);
      border-radius: 0;
    }
  }
</style>
