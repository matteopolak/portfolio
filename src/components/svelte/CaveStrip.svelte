<script lang="ts">
  import rockPicture from '../../assets/site/rock.png?url';
  import { onMount } from 'svelte';

  /* The cave of the home page as a strip across the top; docs/game.md. */
  let canvas: HTMLCanvasElement;

  onMount(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void Promise.all([
      import('../../game/art/strip.ts'),
      document.fonts.load('10px "Dig Text"'),
      document.fonts.load('20px "Dig Head"'),
    ]).then(([{ runStrip }]) => {
      if (gone) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Two rows of links need more rock above.
      const small = innerWidth < 704;
      const size = innerWidth < 1800 || small ? 1 : 2;
      stop = runStrip(canvas, { roof: (small ? 92 : 58) / size, size, still });
      canvas.classList.add('ready');
    });
    return () => {
      gone = true;
      stop?.();
    };
  });
</script>

<div
  class="cave-strip"
  style={`--pic-rock:url(${rockPicture});`}
  aria-hidden="true"
>
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .cave-strip {
    position: relative;
    z-index: 1;
    /* As high as the picture will be, so that nothing moves. */
    height: 230px;
    overflow: clip;
    pointer-events: none;
    background: var(--pic-rock) 0 0 / 432px 384px;
  }
  .cave-strip:has(:global(.ready)) {
    background: none;
  }
  @media (max-width: 703px) {
    .cave-strip {
      height: 264px;
    }
  }
  @media (min-width: 1800px) {
    .cave-strip {
      height: 402px;
    }
  }
  canvas {
    display: block;
    width: 100%;
    opacity: 0;
    transition: opacity 0.4s;
    image-rendering: pixelated;
  }
  canvas:global(.ready) {
    opacity: 1;
  }
  @media (prefers-reduced-motion: reduce) {
    canvas {
      transition: none;
    }
  }
</style>
