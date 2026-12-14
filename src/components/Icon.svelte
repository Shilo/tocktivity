<script lang="ts" module>
  /* One icon family: 20-unit grid, 1.75 stroke, round joins. Transport glyphs are solid. */
  const paths = {
    play: { d: 'M6.5 4.3v11.4a.6.6 0 0 0 .9.5l9.3-5.7a.6.6 0 0 0 0-1L7.4 3.8a.6.6 0 0 0-.9.5Z', solid: true },
    pause: { d: 'M5.5 4h2.6a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5H5.5a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5Zm6.4 0h2.6a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-2.6a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5Z', solid: true },
    stop: { d: 'M5.6 4.5h8.8a1.1 1.1 0 0 1 1.1 1.1v8.8a1.1 1.1 0 0 1-1.1 1.1H5.6a1.1 1.1 0 0 1-1.1-1.1V5.6a1.1 1.1 0 0 1 1.1-1.1Z', solid: true },
    plus: { d: 'M10 4.5v11M4.5 10h11' },
    x: { d: 'm5.5 5.5 9 9m0-9-9 9' },
    check: { d: 'm4.5 10.5 3.5 3.5 7.5-8' },
    chevron: { d: 'm7.5 5 5 5-5 5' },
    down: { d: 'm5 7.5 5 5 5-5' },
    search: { d: 'M9 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Zm4-1.5 3.5 3.5' },
    gear: { d: 'M10 12.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Zm6.2-2.6c0-.5 0-.9-.2-1.3l1.4-1.2-1.5-2.6-1.8.6a6 6 0 0 0-2.2-1.3L11.5 2.5h-3l-.4 1.7a6 6 0 0 0-2.2 1.3l-1.8-.6-1.5 2.6L4 8.7a6 6 0 0 0 0 2.6l-1.4 1.2 1.5 2.6 1.8-.6c.6.6 1.400 1 2.200 1.300l.4 1.700h3l.4-1.700a6 6 0 0 0 2.200-1.300l1.800.6 1.500-2.600-1.400-1.200c.2-.400.2-.8.2-1.300Z' },
    timers: { d: 'M10 17a6.5 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13Zm0-10v3.500l2.200 1.500M8 2h4' },
    history: { d: 'M7.5 5.5H16M7.5 10H16M7.5 14.5h5.5M4 5.5h.01M4 10h.01M4 14.5h.01' },
    more: { d: 'M4.5 11.4a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8Zm5.5 0a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8Zm5.5 0a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8Z', solid: true },
    filter: { d: 'M3.5 5.5h13M6 10h8M8.5 14.5h3' },
    invoice: { d: 'M5.500 2.500h6.500L15.500 6v10.500a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Zm6 0V6.500h4M7.500 10.500h5m-5 3h5' },
    clients: { d: 'M7.500 9.500a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600ZM2.500 16.500c.3-2.800 2.300-4.300 5-4.300s4.700 1.500 5 4.300m.5-7.200a2.500 2.500 0 0 0 0-5m1.500 7.400c1.700.5 2.800 1.800 3 4.800' },
    download: { d: 'M10 3.500v9m-3.500-3.500L10 12.500 13.500 9M4 16.500h12' },
    upload: { d: 'M10 12.500v-9M6.500 7 10 3.500 13.500 7M4 16.500h12' },
    undo: { d: 'M7 4 3.500 7.500 7 11M4 7.500h7.500a4.500 4.500 0 0 1 0 9H9' },
    trash: { d: 'M4 5.500h12M8 5.500v-2h4v2m-6.500 0 .7 11h7.600l.7-11' },
    pencil: { d: 'M12.500 4.500 15.500 7.500 7.500 15.500l-3.500.5.5-3.500 8-8Z' },
    note: { d: 'M4 5.500h12M4 10h12M4 14.500h7' },
    warning: { d: 'M10 3.500 17.500 16.500h-15L10 3.500Zm0 5v3.500m0 2.300v.2' },
    archive: { d: 'M3.500 4.500h13v3h-13v-3Zm1 3v8h11v-8M8 11h4' },
    external: { d: 'M11.500 4h4.500v4.500M16 4l-7 7M14 11.500v4a.500.500 0 0 1-.500.500h-9a.500.500 0 0 1-.500-.500v-9a.500.500 0 0 1 .500-.500h4' },
  } as const;
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name, size = 20 }: { name: IconName; size?: number } = $props();
  const icon = $derived(paths[name] as { d: string; solid?: boolean });
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 20 20"
  fill={icon.solid ? 'currentColor' : 'none'}
  stroke={icon.solid ? 'none' : 'currentColor'}
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
>
  <path d={icon.d} />
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
