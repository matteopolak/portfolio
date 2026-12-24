<script lang="ts">
  import type { PetKind } from '../../game/cast/pets.ts';
  import Stage from './Stage.svelte';

  /* An animal on the ledge under a heading. */
  const { kind, start = 0.6 }: { kind: PetKind; start?: number } = $props();
</script>

<Stage
  h={30}
  load={async () =>
    (await import('../../game/art/pageside.ts')).walker(kind, start)}
/>
