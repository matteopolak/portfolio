<script lang="ts">
  import { onMount } from 'svelte';
  import type { Brand } from '../../game/art/buttons.ts';
  import { layout, pauseScene, type Panel } from '../../game/art/pause.ts';
  import { direction } from '../../game/engine/menu.ts';
  import { context, Pen } from '../../game/engine/pix.ts';
  import PadKey from './PadKey.svelte';

  const {
    px,
    brand,
    touch,
    choices,
    onclose,
  }: {
    px: number;
    /** Whose controller is in use, if one is. */
    brand?: Brand;
    touch: boolean;
    choices: {
      panel: Panel;
      label: string;
      act: () => void;
      stays?: boolean;
      on?: boolean;
    }[];
    onclose: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let canvas: HTMLCanvasElement;
  let chosen = $state(0);
  let closing = false;
  let view = $state({ w: innerWidth, h: innerHeight });
  /** The same in pixels of the art. */
  const w = $derived(Math.ceil(view.w / px));
  const h = $derived(Math.ceil(view.h / px));
  const places = $derived(layout(w, h, choices.length));

  const LEAVE = 0.3;
  let clock = 0;
  let since = 0;

  /** Pulls the boards up again, then goes on. */
  function leave(then: () => void) {
    if (closing) return;
    closing = true;
    since = clock;
    dialog.classList.add('closing');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(then, still ? 0 : LEAVE * 1000);
  }

  onMount(() => {
    dialog.showModal();
    dialog.querySelector('button')?.focus();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = pauseScene(still);
    const g = context(canvas);
    const pen = new Pen(g);
    let last = 0;
    let frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      // Sixty times a second is enough, however fast the screen is.
      if (last && now - last < 14) return;
      clock += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const fine = Math.max(1, Math.round(px * devicePixelRatio));
      if (canvas.width !== w * fine || canvas.height !== h * fine) {
        canvas.width = w * fine;
        canvas.height = h * fine;
        pen.fine = fine;
      }
      g.setTransform(fine, 0, 0, fine, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, w, h);
      draw(
        pen,
        clock,
        w,
        h,
        choices,
        chosen,
        closing ? Math.min(1, (clock - since) / LEAVE) : 0
      );
    });
    return () => cancelAnimationFrame(frame);
  });

  function key(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (['KeyP', 'KeyQ', 'Escape'].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) leave(onclose);
      return;
    }
    const way = direction(event);
    if (!way) return;
    event.preventDefault();
    // To the nearest board that way, or around to the other end.
    const { spots } = places;
    const middle = (i: number) => [
      spots[i].x + spots[i].w / 2,
      spots[i].y + spots[i].h / 2,
    ];
    const [x, y] = middle(chosen);
    let best = -1;
    let near = Infinity;
    for (let i = 0; i < spots.length; i++) {
      const [mx, my] = middle(i);
      const ahead = (mx - x) * way[0] + (my - y) * way[1];
      if (ahead < 4) continue;
      const far = ahead + Math.abs((mx - x) * way[1] + (my - y) * way[0]) * 0.4;
      if (far < near) [near, best] = [far, i];
    }
    if (best < 0)
      best = (chosen + way[0] + way[1] + spots.length) % spots.length;
    dialog.querySelectorAll('button')[best]?.focus();
  }
</script>

<svelte:window onresize={() => (view = { w: innerWidth, h: innerHeight })} />

<dialog
  bind:this={dialog}
  aria-labelledby="pause-title"
  style:--px={`${px}px`}
  onkeydown={key}
  oncancel={(event) => {
    event.preventDefault();
    leave(onclose);
  }}
>
  <h2 id="pause-title">paused</h2>
  <canvas bind:this={canvas} style:width={`${w * px}px`}></canvas>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="around" onclick={() => leave(onclose)}></div>
  {#each choices as { panel, label, act, stays }, i (panel)}
    {@const spot = places.spots[i]}
    <button
      type="button"
      style:left={`${spot.x * px}px`}
      style:top={`${spot.y * px}px`}
      style:width={`${spot.w * px}px`}
      style:height={`${spot.h * px}px`}
      onfocus={() => (chosen = i)}
      onpointerenter={(event) => event.currentTarget.focus()}
      onclick={() => (stays ? act() : leave(act))}>{label}</button
    >
  {/each}
  <p style:top={`${places.foot * px}px`}>
    {#if brand}<PadKey name="menu" {brand} /> goes on
    {:else if touch}tap beside the boards to go on
    {:else}P or Esc goes on{/if}
  </p>
</dialog>

<style>
  dialog {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    padding: 0;
    margin: 0;
    overflow: hidden;
    font:
      calc(var(--px) * 10) / calc(var(--px) * 13) 'Dig Text',
      monospace;
    font-synthesis: none;
    background: none;
    border: 0;
  }
  dialog::backdrop {
    background: rgb(23 17 31 / 0.66);
    transition: opacity 0.3s;
    animation: fade 0.3s;
  }
  dialog:global(.closing)::backdrop {
    opacity: 0;
  }
  h2 {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
  canvas,
  .around {
    position: absolute;
    inset: 0;
  }
  canvas {
    max-width: none;
    image-rendering: pixelated;
  }
  /* What is painted on the board says it, and shows which one has the focus. */
  button {
    position: absolute;
    padding: 0;
    font: inherit;
    color: transparent;
    cursor: pointer;
    background: none;
    border: 0;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  p {
    position: absolute;
    right: 0;
    left: 0;
    margin: 0;
    color: #fff4dc;
    text-align: center;
    text-shadow:
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      0 var(--px) 0 #17111f,
      0 calc(var(--px) * -1) 0 #17111f;
    pointer-events: none;
    transition: opacity 0.2s;
    animation: fade 0.3s 0.6s backwards;
  }
  dialog:global(.closing) p {
    opacity: 0;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @media (forced-colors: active) {
    button:focus-visible {
      outline: 2px solid Highlight;
    }
  }
</style>
