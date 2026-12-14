<script lang="ts">
  /*
    A button with a small list of actions anchored under it: the home of an area's rare actions.
    Put <button role="menuitem" class="menu-item"> (or role="menuitemradio" with aria-checked) inside.
    Arrow keys move, Escape closes and returns focus, choosing an item closes the menu.
  */
  import { tick, type Snippet } from 'svelte';
  import Icon, { type IconName } from './Icon.svelte';

  interface Props {
    /** The accessible name, and the tooltip when the button shows only an icon. */
    label: string;
    icon?: IconName;
    /** Visible text on the button. Without it the button is the icon alone. */
    text?: string;
    /** Which edge of the button the list lines up with. */
    align?: 'start' | 'end';
    /** Extra classes for the button, e.g. "btn" for an outlined one. */
    variant?: string;
    disabled?: boolean;
    children: Snippet;
  }
  let { label, icon = 'more', text, align = 'end', variant = 'btn quiet', disabled = false, children }: Props = $props();

  let open = $state(false);
  let root = $state<HTMLElement>();
  let button = $state<HTMLButtonElement>();
  let list = $state<HTMLElement>();

  function items(): HTMLElement[] {
    return [...(list?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])') ?? [])];
  }
  async function show(focusLast = false): Promise<void> {
    open = true;
    await tick();
    const all = items();
    (focusLast ? all.at(-1) : (all.find((el) => el.getAttribute('aria-checked') === 'true') ?? all[0]))?.focus();
  }
  function hide(refocus: boolean): void {
    if (!open) return;
    open = false;
    if (refocus) button?.focus();
  }
  function onkey(e: KeyboardEvent): void {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      all[(at + 1) % all.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      all[(at - 1 + all.length) % all.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      all[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      all.at(-1)?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      hide(true);
    } else if (e.key === 'Tab') {
      hide(false);
    }
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && root && !root.contains(e.target as Node)) hide(false);
  }}
/>

<span class="menu" bind:this={root}>
  <button
    bind:this={button}
    type="button"
    class="{variant} {text ? '' : 'icon'}"
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label={text ? undefined : label}
    title={text ? undefined : label}
    {disabled}
    onclick={() => (open ? hide(false) : void show())}
    onkeydown={(e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        void show(e.key === 'ArrowUp');
      }
    }}
  >
    {#if text}{text}<Icon name="down" size={14} />{:else}<Icon name={icon} size={18} />{/if}
  </button>
  {#if open}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div
      bind:this={list}
      class="menu-pop"
      data-align={align}
      role="menu"
      aria-label={label}
      tabindex="-1"
      onkeydown={onkey}
      onclick={(e) => {
        const item = (e.target as HTMLElement).closest('[role^="menuitem"]');
        // A plain item closes the menu; a choice (radio) stays open so the tick is seen to move.
        if (item && item.getAttribute('role') === 'menuitem') hide(true);
      }}
    >
      {@render children()}
    </div>
  {/if}
</span>

<style>
  .menu {
    position: relative;
    display: inline-flex;
  }
  .menu-pop {
    position: absolute;
    z-index: 30;
    top: calc(100% + var(--s1));
    min-width: 12rem;
    max-width: min(20rem, 90vw);
    max-height: min(24rem, 70dvh);
    overflow-y: auto;
    padding: var(--s1);
    border: 1px solid var(--rule);
    border-radius: var(--r-md);
    background: var(--surface);
    box-shadow: var(--shadow-pop);
    animation: rise var(--dur) var(--ease);
  }
  .menu-pop[data-align='end'] {
    right: 0;
  }
  .menu-pop[data-align='start'] {
    left: 0;
  }
</style>
