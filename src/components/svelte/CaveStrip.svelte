<script lang="ts">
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
      stop = runStrip(canvas, still);
      canvas.classList.add('ready');
    });
    return () => {
      gone = true;
      stop?.();
    };
  });
</script>

<div class="cave-strip" aria-hidden="true">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .cave-strip {
    position: relative;
    left: 50%;
    width: 100vw;
    /* As high as the picture will be, so that nothing moves. */
    height: 182px;
    margin-top: -1.5rem;
    overflow: clip;
    pointer-events: none;
    transform: translateX(-50%);
  }
  @media (max-width: 54rem) {
    .cave-strip {
      margin-top: -1rem;
    }
  }
  @media (min-width: 1800px) {
    .cave-strip {
      height: 364px;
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
