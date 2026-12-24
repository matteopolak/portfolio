<script lang="ts">
  import Stage from './Stage.svelte';
</script>

<Stage
  h={96}
  load={async () => (await import('../../game/art/pageside.ts')).campfire()}
/>
