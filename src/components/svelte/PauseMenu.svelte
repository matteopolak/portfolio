<script lang="ts">
  import { onMount } from 'svelte';
  import type { Brand } from '../../game/art/buttons.ts';
  import { direction } from '../../game/engine/menu.ts';
  import board from '../../assets/site/board.png';
  import rope from '../../assets/site/rope.png';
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
    choices: { label: string; act: () => void; stays?: boolean }[];
    onclose: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let closing = $state(false);

  /** Pulls the boards up again, then goes on. */
  function leave(then: () => void) {
    if (closing) return;
    closing = true;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(then, still ? 0 : 260);
  }

  onMount(() => {
    dialog.showModal();
    dialog.querySelector('button')?.focus();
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
    const list = [...dialog.querySelectorAll('button')];
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    list[(at + way[0] + way[1] + list.length) % list.length]?.focus();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="pause-title"
  class:closing
  style:--px={`${px}px`}
  style:--board={`url(${board.src})`}
  style:--rope={`url(${rope.src})`}
  onkeydown={key}
  oncancel={(event) => {
    event.preventDefault();
    leave(onclose);
  }}
  onclick={(event) => event.target === dialog && leave(onclose)}
>
  <div class="boards">
    <h2 id="pause-title">paused</h2>
    {#each choices as { label, act, stays }, i (i)}
      <button
        type="button"
        style:--i={i}
        onclick={() => (stays ? act() : leave(act))}>{label}</button
      >
    {/each}
    <p>
      {#if brand}<PadKey name="menu" {brand} /> goes on
      {:else if touch}tap beside it to go on
      {:else}P or Esc goes on{/if}
    </p>
  </div>
</dialog>

<style>
  dialog {
    max-width: none;
    max-height: none;
    padding: 0;
    margin: 0 auto;
    overflow: visible;
    font:
      calc(var(--px) * 10) / calc(var(--px) * 13) 'Dig Text',
      monospace;
    font-synthesis: none;
    color: #33202f;
    background: none;
    border: 0;
  }
  dialog::backdrop {
    background: rgb(23 17 31 / 0.6);
    animation: fade 0.3s;
  }
  .closing::backdrop {
    opacity: 0;
    transition: opacity 0.26s;
  }
  .boards {
    display: grid;
    justify-items: center;
    gap: calc(var(--px) * 7);
    padding-top: max(calc(var(--px) * 22), calc(50dvh - var(--px) * 112));
    transform-origin: 50% 0;
    animation: fall 0.7s cubic-bezier(0.3, 0.6, 0.4, 1) both;
  }
  .closing .boards {
    animation: lift 0.26s ease-in both;
  }
  h2,
  button {
    position: relative;
    box-sizing: border-box;
    width: calc(var(--px) * 142);
    margin: 0;
    font: inherit;
    color: inherit;
    text-align: center;
    background: none;
    border: solid transparent;
    border-width: calc(var(--px) * 5) calc(var(--px) * 6);
    border-image: var(--board) 10 12 fill / calc(var(--px) * 5)
      calc(var(--px) * 6) round;
    image-rendering: pixelated;
  }
  h2 {
    width: calc(var(--px) * 168);
    font:
      calc(var(--px) * 18.6667) / calc(var(--px) * 18) 'Dig Head',
      monospace;
  }
  /* Everything hangs on the two ropes of what is above it. */
  h2::before,
  h2::after,
  button::before,
  button::after {
    position: absolute;
    z-index: -1;
    bottom: calc(100% + var(--px) * 3);
    left: calc(var(--px) * 18);
    width: calc(var(--px) * 2);
    height: calc(var(--px) * 13);
    content: '';
    background: var(--rope) 0 0 / calc(var(--px) * 2) calc(var(--px) * 3);
  }
  h2::before,
  h2::after {
    left: calc(var(--px) * 31);
    height: 100dvh;
  }
  h2::after,
  button::after {
    right: calc(var(--px) * 18);
    left: auto;
  }
  h2::after {
    right: calc(var(--px) * 31);
  }
  button {
    padding: 0;
    cursor: pointer;
    transform-origin: 50% calc(var(--px) * -8);
    transition:
      rotate 0.4s cubic-bezier(0.3, 2.4, 0.5, 0.8),
      color 0.1s;
  }
  button:is(:hover, :focus-visible) {
    color: #9e2440;
    outline: none;
    rotate: 0.9deg;
  }
  button:nth-child(even):is(:hover, :focus-visible) {
    rotate: -0.9deg;
  }
  /* Two arrows point at the one that is chosen. */
  button:focus-visible {
    text-decoration: underline;
    text-decoration-thickness: var(--px);
    text-underline-offset: calc(var(--px) * 2);
  }
  button:active {
    translate: 0 var(--px);
  }
  p {
    margin: 0;
    color: #fff4dc;
    text-shadow:
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      0 var(--px) 0 #17111f,
      0 calc(var(--px) * -1) 0 #17111f;
  }
  @keyframes fall {
    0% {
      transform: translateY(-110dvh);
    }
    55% {
      transform: translateY(calc(var(--px) * 7)) rotate(0.7deg);
    }
    78% {
      transform: translateY(calc(var(--px) * -3)) rotate(-0.4deg);
    }
  }
  @keyframes lift {
    to {
      transform: translateY(-110dvh);
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .boards,
    .closing .boards {
      animation: none;
    }
    button {
      transition: none;
    }
  }
</style>
