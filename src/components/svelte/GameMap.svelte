<script lang="ts">
  import { onMount } from 'svelte';
  import type { Game } from '../../game/game.ts';

  const {
    map,
    px,
    draw,
    onclose,
    onwarp,
    onhall,
    onrestart,
  }: {
    map: ReturnType<Game['map']>;
    px: number;
    draw: (canvas: HTMLCanvasElement, id: string) => void;
    onclose: () => void;
    /** Without an id: up to the surface. */
    onwarp: (id?: string) => void;
    onhall: (kind: 'jobs' | 'projects' | 'wins') => void;
    onrestart: () => void;
  } = $props();

  const halls = [
    ['jobs', 'Experience'],
    ['projects', 'Projects'],
    ['wins', 'Hackathon wins'],
  ] as const;

  let dialog: HTMLDialogElement;
  let asking = $state(false);
  const found = $derived(map.rooms.filter(({ seen }) => seen).length);
  const left = $derived(map.rooms.length - found);

  onMount(() => {
    dialog.showModal();
    const start =
      dialog.querySelector<HTMLElement>('.room[aria-current]:enabled') ??
      dialog.querySelector<HTMLElement>('.surface');
    start?.focus();
  });

  function key(event: KeyboardEvent) {
    if (event.code === 'KeyM') return onclose();
    const way =
      { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1] }[
        event.code
      ] ?? (event.code === 'ArrowDown' ? [0, 1] : undefined);
    const from = document.activeElement;
    if (!way || !(from instanceof HTMLElement) || !from.dataset.row) return;
    event.preventDefault();
    const [col, row] = [Number(from.dataset.col), Number(from.dataset.row)];
    // On to the nearest teleporter that way; the surface spans all columns.
    const next = [...dialog.querySelectorAll<HTMLElement>('[data-row]')]
      .filter((node) => !node.matches(':disabled') && node !== from)
      .map((node) => ({
        node,
        dx: Number(node.dataset.col) - col,
        dy: Number(node.dataset.row) - row,
      }))
      .filter(({ dx, dy }) =>
        way[0] ? dy === 0 && dx * way[0] > 0 : dy * way[1] > 0
      )
      .sort(
        (a, b) =>
          Math.abs(a.dy) * 3 +
          Math.abs(a.dx) -
          Math.abs(b.dy) * 3 -
          Math.abs(b.dx)
      )[0];
    next?.node.focus();
  }

  const paint = (id: string) => (node: HTMLCanvasElement) => draw(node, id);
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="map-title"
  style:--px={`${px}px`}
  onkeydown={key}
  {onclose}
  onclick={(event) => event.target === dialog && onclose()}
>
  <div class="sheet">
    <header>
      <h2 id="map-title">Map</h2>
      <p>
        {left
          ? `${found} of ${map.rooms.length} rooms found`
          : 'Every room found'}
      </p>
      <button type="button" class="plain" onclick={onclose}>Close</button>
    </header>
    <div class="grid">
      <button
        type="button"
        class="surface"
        data-col="1"
        data-row="-1"
        aria-current={map.y < 0 ? 'location' : undefined}
        onclick={() => onwarp()}>Surface</button
      >
      {#each map.rooms as room (room.id)}
        <button
          type="button"
          class={['room', { seen: room.seen }]}
          style:grid-area={`${room.row + 2} / ${room.col + 1}`}
          data-col={room.col}
          data-row={room.row}
          disabled={!room.seen}
          aria-label={room.seen
            ? `Teleport to ${room.name}`
            : 'Not visited yet'}
          aria-current={room.here ? 'location' : undefined}
          onclick={() => onwarp(room.id)}
        >
          {#if room.seen}
            <canvas {@attach paint(room.id)}></canvas>
            <span>{room.name}</span>
            {#if room.run}<i title="Machine running"></i>{/if}
          {:else}
            <b>?</b>
          {/if}
        </button>
      {/each}
      <div class="cave" hidden={Boolean(map.hall)}>
        <div
          class="me"
          style:left={`${map.x * 100}%`}
          style:top={`${Math.max(-0.03, map.y) * 100}%`}
        ></div>
      </div>
    </div>
    <div class="halls">
      <span>Halls of fame</span>
      {#each halls as [kind, label] (kind)}
        <button
          type="button"
          class={['plain', kind]}
          aria-current={map.hall === kind ? 'location' : undefined}
          onclick={() => onhall(kind)}>{label}</button
        >
      {/each}
    </div>
    <footer>
      {#if asking}
        <p>This clears your map, commits and items.</p>
        <button type="button" class="plain danger" onclick={onrestart}
          >Start over</button
        >
        <button type="button" class="plain" onclick={() => (asking = false)}
          >Keep playing</button
        >
      {:else}
        <p>Pick a room to teleport there.</p>
        <button type="button" class="plain" onclick={() => (asking = true)}
          >Restart</button
        >
      {/if}
    </footer>
  </div>
</dialog>

<style>
  dialog {
    width: min(96vw, calc(var(--px) * 420));
    max-width: none;
    height: min(96dvh, calc(var(--px) * 480));
    max-height: none;
    padding: 0;
    margin: auto;
    font:
      calc(var(--px) * 10) / calc(var(--px) * 12) 'Dig Text',
      monospace;
    font-synthesis: none;
    color: #3a2016;
    background: #dba566;
    border: calc(var(--px) * 1) solid #17111f;
    box-shadow:
      inset 0 var(--px) 0 #f0c890,
      inset 0 calc(var(--px) * -2) 0 #8a5a34;
  }
  dialog::backdrop {
    background: rgb(23 17 31 / 0.7);
  }
  .sheet {
    display: flex;
    flex-direction: column;
    gap: calc(var(--px) * 4);
    box-sizing: border-box;
    height: 100%;
    padding: calc(var(--px) * 6);
  }
  header,
  .halls,
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--px) * 3) calc(var(--px) * 8);
    align-items: center;
  }
  h2,
  p {
    margin: 0;
  }
  h2 {
    font: inherit;
  }
  p {
    flex: 1;
  }
  .grid {
    position: relative;
    display: grid;
    flex: 1;
    grid-template-rows: calc(var(--px) * 18) repeat(9, minmax(0, 1fr));
    grid-template-columns: repeat(3, minmax(0, 1fr));
    min-height: 0;
    background: #17111f;
    border: var(--px) solid #17111f;
    gap: var(--px);
  }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    border: 0;
  }
  .plain {
    padding: calc(var(--px) * 2) calc(var(--px) * 6);
    background: #fff4dc;
    border: var(--px) solid #17111f;
    box-shadow: inset 0 calc(var(--px) * -1) 0 #c8b89a;
  }
  .plain:hover {
    background: #ffe08a;
  }
  .plain.jobs {
    background: #d4ecff;
    box-shadow: inset 0 calc(var(--px) * -1) 0 #6ab0ff;
  }
  .plain.projects {
    background: #d8ffe0;
    box-shadow: inset 0 calc(var(--px) * -1) 0 #62d890;
  }
  .plain.wins {
    background: #fff6cc;
    box-shadow: inset 0 calc(var(--px) * -1) 0 #ffd050;
  }
  .danger {
    color: #fff4dc;
    background: #9e2440;
    box-shadow: none;
  }
  .danger:hover {
    background: #c83048;
  }
  .surface {
    grid-column: 1 / -1;
    padding: 0;
    color: #fff4dc;
    background: linear-gradient(#5a4a8c 40%, #c46c8e 40% 80%, #6fae4a 80%);
  }
  .room {
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    overflow: hidden;
    color: #fff4dc;
    background: #4a4754;
  }
  .room:disabled {
    color: #9a96a6;
    cursor: default;
  }
  .room b {
    font:
      calc(var(--px) * 20) / 1 'Dig Head',
      monospace;
  }
  .room canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    filter: brightness(0.8);
  }
  .surface,
  .room span {
    text-shadow:
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      0 var(--px) 0 #17111f,
      0 calc(var(--px) * -1) 0 #17111f,
      var(--px) var(--px) 0 #17111f,
      calc(var(--px) * -1) var(--px) 0 #17111f,
      var(--px) calc(var(--px) * -1) 0 #17111f,
      calc(var(--px) * -1) calc(var(--px) * -1) 0 #17111f;
  }
  .room span {
    position: relative;
  }
  /* Lit once the machine has been run. */
  .room i {
    position: absolute;
    top: calc(var(--px) * 3);
    right: calc(var(--px) * 3);
    width: calc(var(--px) * 4);
    height: calc(var(--px) * 4);
    background: #ffc93d;
    outline: var(--px) solid #17111f;
  }
  .room.seen:is(:hover, :focus-visible) canvas {
    filter: none;
  }
  .surface:hover,
  .room.seen:hover {
    color: #ffc93d;
  }
  button:focus-visible {
    z-index: 1;
    outline: calc(var(--px) * 2) solid #ffc93d;
    outline-offset: calc(var(--px) * -1);
  }
  /* Covers the rooms only, so the hero can be placed by percentage. */
  .cave {
    position: absolute;
    inset: calc(var(--px) * 19) 0 0;
    z-index: 2;
    pointer-events: none;
  }
  .cave[hidden] {
    display: none;
  }
  .me {
    position: absolute;
    width: calc(var(--px) * 5);
    height: calc(var(--px) * 5);
    margin: calc(var(--px) * -2.5);
    background: #f04a44;
    outline: var(--px) solid #fff4dc;
    animation: blink 1s steps(2) infinite;
  }
  @keyframes blink {
    50% {
      background: #fff4dc;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .me {
      animation: none;
    }
  }
</style>
