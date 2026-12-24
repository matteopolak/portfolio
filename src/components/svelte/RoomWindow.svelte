<script lang="ts">
  import Stage from './Stage.svelte';

  /* The room of a job or project in the cave, with its machine running. */
  const { id }: { id: string } = $props();
  /** How far to the right of the middle the mouse is. */
  let dx = -70;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="window"
  onpointermove={(event) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    dx = ((event.clientX - left) / width - 0.5) * 264;
  }}
>
  <Stage
    w={264}
    h={176}
    load={async () => {
      const room = (await import('../../game/art/room.ts')).makeRoom(id);
      return { draw: (pen, t) => room?.(pen, t, dx) };
    }}
  />
</div>

<style>
  .window {
    width: 100%;
    max-width: 528px;
  }
</style>
