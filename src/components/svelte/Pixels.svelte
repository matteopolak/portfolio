<script lang="ts">
  import { icons, inks } from './icons.ts';

  const { icon, size }: { icon: keyof typeof icons; size: string } = $props();
  const rows = $derived(icons[icon]);
  /** Runs of one colour, as wide as they go. */
  const runs = $derived(
    rows.flatMap((row, y) =>
      [...row.matchAll(/([^.])\1*/g)].map((run) => ({
        x: run.index,
        y,
        w: run[0].length,
        c: inks[run[1]],
      }))
    )
  );
</script>

<svg
  aria-hidden="true"
  viewBox={`0 0 ${rows[0].length} ${rows.length}`}
  shape-rendering="crispEdges"
  style:width={`calc(${size} * ${rows[0].length})`}
  style:height={`calc(${size} * ${rows.length})`}
>
  {#each runs as { x, y, w, c } (`${x} ${y}`)}
    <rect {x} {y} width={w} height="1" fill={c} />
  {/each}
</svg>

<style>
  svg {
    display: block;
  }
</style>
