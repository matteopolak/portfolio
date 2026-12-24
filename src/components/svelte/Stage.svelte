<script lang="ts">
  import { onMount } from 'svelte';
  import type { Stage } from '../../game/engine/stage.ts';

  /*
   * A small moving picture from the game. What draws it is loaded when the
   * picture is about to be seen, and its room is kept until then.
   */
  interface Props {
    /** Of the picture in pixels of the art; without a width it fills its box. */
    w?: number;
    h: number;
    size?: number;
    load: (still: boolean) => Promise<{
      draw: Stage['draw'];
      touch?: (x: number, w: number) => void;
    }>;
  }
  const { w, h, size = 2, load }: Props = $props();
  let canvas: HTMLCanvasElement;
  let touch: ((x: number, w: number) => void) | undefined;

  onMount(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    void Promise.all([
      load(still),
      import('../../game/engine/stage.ts'),
      document.fonts.load('10px "Dig Text"'),
      document.fonts.load('20px "Dig Head"'),
    ]).then(([made, { runStage }]) => {
      if (gone) return;
      touch = made.touch;
      stop = runStage(canvas, { w, h, size, still, draw: made.draw });
      canvas.classList.add('ready');
    });
    return () => {
      gone = true;
      stop?.();
    };
  });
</script>

<div
  aria-hidden="true"
  style:--w={w ? `${w * size}px` : '100%'}
  style:--h={`${h * size}px`}
  style:--shape={w ? `${w} / ${h}` : undefined}
>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <canvas
    bind:this={canvas}
    onclick={(event) =>
      touch?.(event.offsetX / size, canvas.clientWidth / size)}
  ></canvas>
</div>

<style>
  div {
    display: grid;
    justify-items: center;
    width: var(--w);
    max-width: 100%;
    min-height: min(var(--h), 1000px);
    aspect-ratio: var(--shape);
  }
  div[style*='--shape'] {
    min-height: 0;
  }
  canvas {
    display: block;
    opacity: 0;
    transition: opacity 0.4s;
    image-rendering: pixelated;
  }
  canvas:global(.ready) {
    opacity: 1;
  }
</style>
