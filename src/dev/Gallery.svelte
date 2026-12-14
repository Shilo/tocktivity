<script lang="ts">
  /* Renders real components with fixed demonstration data, one state per URL: #/design/<state>. */
  import Shell from '../components/Shell.svelte';
  import TimerBoard from '../components/TimerBoard.svelte';
  import * as fx from './fixtures';

  let { state: name }: { state: string } = $props();

  const count = $derived(name.startsWith('timers-') ? Number(name.slice(7)) || 0 : 4);
  const active = $derived(name === 'timers-first' ? [] : fx.timers(count));
  const first = $derived(name === 'timers-first');
  const noop = (): void => {};
</script>

<Shell current="timers" activeCount={active.length}>
  <TimerBoard
    timers={active}
    clients={first ? [] : fx.clients}
    projects={first ? [] : fx.projects}
    recents={first ? [] : fx.recents}
    chips={first ? [] : fx.chips(active)}
    todayMs={first ? 0 : fx.today(active)}
    forceOpen={name.startsWith('start')}
    initialQuery={name === 'start-typed' ? 'otter Mobile' : name === 'start-new' ? 'Greyfriars Bakery' : ''}
    onstart={noop}
    onpause={noop}
    onresume={noop}
    onstop={noop}
    onnote={noop}
    onopen={noop}
    onpauseall={noop}
    onresumeall={noop}
  />
</Shell>
