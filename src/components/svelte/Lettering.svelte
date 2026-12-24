<script lang="ts">
  import { onMount } from 'svelte';

  /* A name in the letters it has in the game. The text stays for everyone who
   * cannot see those. */
  const { id, text }: { id: string; text: string } = $props();
  let picture = $state.raw<HTMLCanvasElement>();
  let size = $state(2);

  onMount(() => {
    void Promise.all([
      import('../../game/art/lettering.ts'),
      document.fonts.load('20px "Dig Head"'),
    ]).then(([{ lettering }]) => {
      size = innerWidth < 640 ? 1.5 : 2;
      picture = lettering(id, text, '#fff4dc', 2);
    });
  });
  const show = (node: HTMLCanvasElement, from: HTMLCanvasElement) => {
    node.width = from.width;
    node.height = from.height;
    node.getContext('2d')?.drawImage(from, 0, 0);
  };
</script>

<span class={{ drawn: picture }}
  ><span>{text}</span>{#if picture}<canvas
      aria-hidden="true"
      use:show={picture}
      style:width={`${picture.width * size}px`}
      style:margin={`${-14 * size}px ${-16 * size}px ${-15 * size}px`}
    ></canvas>{/if}</span
>

<style>
  .drawn {
    position: relative;
    display: inline-block;
  }
  .drawn > span {
    position: absolute;
    inset: 0;
    overflow: hidden;
    opacity: 0;
  }
  canvas {
    display: block;
    max-width: none;
    image-rendering: pixelated;
  }
</style>
