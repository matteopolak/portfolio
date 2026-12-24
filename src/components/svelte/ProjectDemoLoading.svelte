<script lang="ts">
  import backPicture from '../../assets/site/back.png?url';
  import { onMount } from 'svelte';
  import Stage from './Stage.svelte';

  /* The drill of the game digs for as long as a demo loads. `setDemoLoading`
   * (lib/code-demos.ts) says how far it is, by the attributes in here. */
  let bar: HTMLElement;
  let share = 0;
  onMount(() => {
    const read = () => {
      share = Number(bar.getAttribute('aria-valuenow')) / 100;
    };
    const watch = new MutationObserver(read);
    watch.observe(bar, { attributeFilter: ['aria-valuenow'] });
    read();
    return () => watch.disconnect();
  });
</script>

<div
  class="project-demo-loading"
  style={`--pic-back:url(${backPicture});`}
  data-project-demo-loading
  data-state="loading"
  aria-live="polite"
>
  <div
    bind:this={bar}
    class="drill"
    data-project-demo-loading-progress
    role="progressbar"
    aria-label="Loading demo"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow="0"
  >
    <Stage
      w={132}
      h={42}
      load={async (still) => ({
        draw: (await import('../../game/art/pageside.ts')).digger(
          () => share,
          still
        ),
      })}
    />
  </div>
  <p data-project-demo-loading-label>Loading demo…</p>
</div>

<style>
  .project-demo-loading {
    position: absolute;
    z-index: 3;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.85rem;
    padding: 1.5rem;
    /* Follow the frame it covers (demo panel, playground embed). */
    border-radius: inherit;
    color: var(--ink);
    background: var(--pic-back) 50% 0 / 518px 480px var(--paper);
    font:
      20px / 26px 'Dig Text',
      monospace;
    text-align: center;
    image-rendering: pixelated;
    transition:
      opacity 180ms ease,
      visibility 180ms ease;
  }
  .drill {
    width: 264px;
    max-width: 80vw;
  }
  :global([data-demo-state='error']) .drill {
    display: none;
  }

  :global([data-project-demo][data-demo-state='ready']) .project-demo-loading,
  :global([data-playground-page][data-demo-state='ready'])
    .project-demo-loading,
  :global([data-playground-embed-stage][data-demo-state='ready'])
    .project-demo-loading {
    visibility: hidden;
    opacity: 0;
    pointer-events: none;
  }

  p {
    max-width: 34rem;
    min-height: 26px;
    margin: 0;
  }
  p :global(code) {
    color: var(--accent-2-text);
    font: inherit;
  }

  @media (prefers-reduced-motion: reduce) {
    .project-demo-loading {
      transition: none;
    }
  }
</style>
