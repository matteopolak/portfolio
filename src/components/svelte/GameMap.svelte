<script lang="ts">
  import { onMount } from 'svelte';
  import type { Game } from '../../game/game.ts';
  import { drawParchment } from '../../game/world/chart.ts';
  import { direction } from '../../game/engine/menu.ts';
  import type { Brand } from '../../game/art/buttons.ts';
  import PadKey from './PadKey.svelte';
  import Pixels from './Pixels.svelte';

  const {
    map,
    px,
    brand,
    draw,
    onclose,
    onwarp,
    onhall,
    onrestart,
  }: {
    map: ReturnType<Game['atlas']['map']>;
    px: number;
    /** Whose controller is in use, if one is. */
    brand?: Brand;
    draw: (canvas: HTMLCanvasElement) => void;
    onclose: () => void;
    /** Without an id: up to the surface. */
    onwarp: (id?: string) => void;
    onhall: (kind: 'jobs' | 'projects' | 'wins') => void;
    onrestart: () => void;
  } = $props();

  const halls = [
    ['jobs', 'Experience', 'briefcase'],
    ['projects', 'Projects', 'gear'],
    ['wins', 'Hackathon wins', 'cup'],
  ] as const;

  let dialog: HTMLDialogElement;
  let frame: HTMLElement;
  let sheet: HTMLCanvasElement;
  let asking = $state(false);
  let closing = $state(false);
  let mask = $state('');

  /** Rolls it up, then goes on. */
  function leave(then: () => void) {
    if (closing) return;
    closing = true;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(then, still ? 0 : 300);
  }
  const found = $derived(map.rooms.filter(({ seen }) => seen).length);
  const left = $derived(map.rooms.length - found);

  // --- Looking around ------------------------------------------------------

  let view = $state({ w: 1, h: 1 });
  const narrow = $derived(view.w < px * 300);
  /** Free paper around the drawing: for the torn edge, title and places. */
  const side = $derived(px * 14);
  const over = $derived(px * (narrow ? 60 : 36));
  const under = $derived(px * (narrow ? 74 : 50));
  /** Middle of the view, as a share of the map, and how wide the map is. */
  let look = $state({ x: 0.5, y: 0.5, zoom: 1 });
  /** Width of the map in CSS pixels when all of it just fits. */
  const fit = $derived(
    Math.max(
      1,
      Math.min(view.w - side * 2, (view.h - over - under) * map.ratio)
    )
  );
  const wide = $derived(fit * look.zoom);
  const high = $derived(wide / map.ratio);

  const clamp = (v: number, a: number, b: number) =>
    a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));

  function go(x: number, y: number, zoom = look.zoom) {
    const next = clamp(zoom, 1, 8);
    const w = fit * next;
    const h = w / map.ratio;
    look = {
      x: clamp(x, (view.w / 2 - side) / w, 1 - (view.w / 2 - side) / w),
      y: clamp(y, (view.h / 2 - over) / h, 1 - (view.h / 2 - under) / h),
      zoom: next,
    };
  }

  /** Zooms, and keeps what is under (px, py) of the frame where it is. */
  export function zoom(by: number, mx = view.w / 2, my = view.h / 2) {
    const next = clamp(look.zoom * by, 1, 8);
    const x = look.x + (mx - view.w / 2) / wide;
    const y = look.y + (my - view.h / 2) / high;
    const w = fit * next;
    go(
      x - (mx - view.w / 2) / w,
      y - (my - view.h / 2) / (w / map.ratio),
      next
    );
  }

  /** Only as far as needed to have all of it in view. */
  function show(x: number, y: number, w = 0, h = 0) {
    const mw = (view.w / 2 - side) / wide - w / 2;
    const mh = (view.h / 2 - under) / high - h / 2;
    go(
      clamp(look.x, x - Math.max(0, mw), x + Math.max(0, mw)),
      clamp(look.y, y - Math.max(0, mh), y + Math.max(0, mh))
    );
  }

  const fingers: Record<number, { x: number; y: number }> = {};
  let moved = false;
  function down(event: PointerEvent) {
    if (!Object.keys(fingers).length) moved = false;
    fingers[event.pointerId] = { x: event.clientX, y: event.clientY };
  }
  function drag(event: PointerEvent) {
    const last = fingers[event.pointerId];
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) {
      moved = true;
      frame.setPointerCapture(event.pointerId);
    }
    const other = Object.entries(fingers).find(
      ([id]) => Number(id) !== event.pointerId
    )?.[1];
    fingers[event.pointerId] = { x: event.clientX, y: event.clientY };
    if (!other) return go(look.x - dx / wide, look.y - dy / high);
    const box = frame.getBoundingClientRect();
    const before = Math.hypot(last.x - other.x, last.y - other.y);
    const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
    go(look.x - dx / 2 / wide, look.y - dy / 2 / high);
    zoom(
      after / Math.max(1, before),
      (event.clientX + other.x) / 2 - box.left,
      (event.clientY + other.y) / 2 - box.top
    );
  }
  function up(event: PointerEvent) {
    delete fingers[event.pointerId];
  }
  const wheel = (node: HTMLElement) => {
    const turn = (event: WheelEvent) => {
      event.preventDefault();
      const box = node.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : 1;
      // A pinch on a trackpad sends small steps.
      const rate = event.ctrlKey ? 0.01 : 0.0022;
      zoom(
        Math.exp(-event.deltaY * unit * rate),
        event.clientX - box.left,
        event.clientY - box.top
      );
    };
    node.addEventListener('wheel', turn, { passive: false });
    return () => node.removeEventListener('wheel', turn);
  };

  onMount(() => {
    dialog.showModal();
    const size = () => {
      view = { w: frame.clientWidth, h: frame.clientHeight };
      go(look.x, look.y);
      const cover = document.createElement('canvas');
      const [w, h] = [view.w / px, view.h / px].map(Math.round);
      if (w < 1 || h < 1) return;
      drawParchment(sheet, cover, w, h);
      mask = `url(${cover.toDataURL()})`;
    };
    size();
    // Starts around the hero, wide enough to see the rooms next door.
    const zoomed = clamp((view.w / fit) * 1.25, 1, 8);
    go(map.hall ? 0.5 : map.x, map.hall ? 0.4 : map.y, zoomed);
    const watch = new ResizeObserver(size);
    watch.observe(frame);
    const start =
      dialog.querySelector<HTMLElement>('.room[aria-current]:enabled') ??
      dialog.querySelector<HTMLElement>('.surface');
    start?.focus();
    return () => watch.disconnect();
  });

  function key(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'KeyM' || event.key === 'Escape') {
      event.preventDefault();
      return leave(onclose);
    }
    if (event.key === '+' || event.key === '=') return zoom(1.4);
    if (event.key === '-') return zoom(1 / 1.4);
    if (event.key === '0') return go(0.5, 0.5, 1);
    const way = direction(event);
    if (!way) return;
    event.preventDefault();
    const from = document.activeElement;
    if (!(from instanceof HTMLElement)) return;
    const spots = [...dialog.querySelectorAll<HTMLElement>('[data-x]')].filter(
      (node) => !node.matches(':disabled')
    );
    if (spots.includes(from)) {
      const [x, y] = [Number(from.dataset.x), Number(from.dataset.y)];
      // On to the nearest teleporter that way.
      const next = spots
        .filter((node) => node !== from)
        .map((node) => {
          const dx = (Number(node.dataset.x) - x) * map.ratio;
          const dy = Number(node.dataset.y) - y;
          const along = dx * way[0] + dy * way[1];
          const aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
          return { node, along, aside };
        })
        .filter(({ along, aside }) => along > 0.012 && along > aside * 0.3)
        .sort((a, b) => a.along + a.aside * 2 - b.along - b.aside * 2)[0];
      if (next) return next.node.focus();
      if (way[1] < 1) return;
      return dialog.querySelector<HTMLElement>('.places button')?.focus();
    }
    // Everything else is a plain list.
    const list = [...dialog.querySelectorAll<HTMLElement>('button')].filter(
      (node) => !node.matches(':disabled, .zoom *')
    );
    const at = list.indexOf(from) + way[0] + way[1];
    list[Math.max(0, Math.min(list.length - 1, at))]?.focus();
  }

  const paint = (node: HTMLCanvasElement) => draw(node);
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="map-title"
  class:closing
  style:--px={`${px}px`}
  onkeydown={key}
  oncancel={(event) => {
    event.preventDefault();
    leave(onclose);
  }}
  onclick={(event) => event.target === dialog && leave(onclose)}
>
  <div class={['sheet', { narrow }]}>
    <canvas class="paper" bind:this={sheet}></canvas>
    <div
      class="frame"
      bind:this={frame}
      role="presentation"
      style:mask-image={mask}
      onpointerdown={down}
      onpointermove={drag}
      onpointerup={up}
      onpointercancel={up}
      onclickcapture={(event) => {
        // The end of a drag is not a click.
        if (moved) event.stopPropagation();
      }}
      {@attach wheel}
    >
      <div
        class="world"
        style:width={`${wide}px`}
        style:height={`${high}px`}
        style:translate={`${view.w / 2 - look.x * wide}px ${view.h / 2 - look.y * high}px`}
      >
        <canvas {@attach paint}></canvas>
        <button
          type="button"
          class="surface"
          style:left={`${map.home * 100}%`}
          style:bottom={`${(1 - map.ground) * 100}%`}
          data-x={map.home}
          data-y="0"
          aria-current={map.y < map.ground ? 'location' : undefined}
          onfocus={() => show(map.home, 0.02)}
          onclick={() => leave(() => onwarp())}
          ><Pixels icon="camp" size="var(--px)" />Surface</button
        >
        {#each map.rooms as room (room.id)}
          <button
            type="button"
            class={[
              'room',
              { seen: room.seen, small: room.w * wide < px * 60 },
            ]}
            style:left={`${room.x * 100}%`}
            style:top={`${room.y * 100}%`}
            style:width={`${room.w * 100}%`}
            style:height={`${room.h * 100}%`}
            data-x={room.x + room.w / 2}
            data-y={room.y + room.h / 2}
            disabled={!room.seen}
            aria-label={room.seen
              ? `Teleport to ${room.name}`
              : 'Not visited yet'}
            aria-current={room.here ? 'location' : undefined}
            onfocus={() =>
              show(room.x + room.w / 2, room.y + room.h / 2, room.w, room.h)}
            onclick={() => leave(() => onwarp(room.id))}
          >
            {#if room.seen}
              <span
                ><i><Pixels icon="pin" size="var(--px)" /></i>{room.name}</span
              >
            {:else}
              <b>?</b>
            {/if}
          </button>
        {/each}
        {#if !map.hall}
          <div
            class="me"
            style:left={`${map.x * 100}%`}
            style:top={`${Math.max(0.005, map.y) * 100}%`}
          >
            <Pixels icon="miner" size="var(--px)" />
          </div>
        {/if}
      </div>
    </div>
    <header>
      <h2 id="map-title">Map of the cave</h2>
      <p>
        {left
          ? `${found} of ${map.rooms.length} rooms found`
          : 'Every room found'}
      </p>
    </header>
    <button
      type="button"
      class="mark close"
      aria-label="Close the map"
      onclick={() => leave(onclose)}
      >{#if brand}<PadKey name="B" {brand} />{/if}<Pixels
        icon="cross"
        size="var(--px)"
      /></button
    >
    <div class="zoom">
      <button
        type="button"
        class="mark"
        onclick={() => zoom(1.5)}
        aria-label="Zoom in"><Pixels icon="plus" size="var(--px)" /></button
      >
      <button
        type="button"
        class="mark"
        onclick={() => zoom(1 / 1.5)}
        aria-label="Zoom out"><Pixels icon="minus" size="var(--px)" /></button
      >
    </div>
    <footer>
      {#if asking}
        <p>Start over? This clears your map, commits and items.</p>
        <button type="button" class="word" onclick={() => leave(onrestart)}
          >Yes, start over</button
        >
        <button type="button" class="word" onclick={() => (asking = false)}
          >Keep playing</button
        >
      {:else}
        <div class="places">
          {#each halls as [kind, label, icon] (kind)}
            <button
              type="button"
              class="mark"
              aria-current={map.hall === kind ? 'location' : undefined}
              onclick={() => leave(() => onhall(kind))}
              ><Pixels {icon} size="var(--px)" />{label}</button
            >
          {/each}
        </div>
        <button type="button" class="word" onclick={() => (asking = true)}
          >Start over</button
        >
      {/if}
    </footer>
  </div>
  <div class="rod top"></div>
  <div class="rod low"></div>
</dialog>

<style>
  dialog {
    --ink: #4a2a1c;
    --paper: #eed6a0;
    --halo:
      var(--px) 0 0 var(--paper), calc(var(--px) * -1) 0 0 var(--paper),
      0 var(--px) 0 var(--paper), 0 calc(var(--px) * -1) 0 var(--paper),
      var(--px) var(--px) 0 var(--paper),
      calc(var(--px) * -1) var(--px) 0 var(--paper),
      var(--px) calc(var(--px) * -1) 0 var(--paper),
      calc(var(--px) * -1) calc(var(--px) * -1) 0 var(--paper);
    box-sizing: border-box;
    width: min(96vw, calc(var(--px) * 560));
    max-width: none;
    height: min(96dvh, calc(var(--px) * 440));
    max-height: none;
    padding: calc(var(--px) * 8) calc(var(--px) * 8);
    margin: auto;
    overflow: visible;
    font:
      calc(var(--px) * 10) / calc(var(--px) * 12) 'Dig Text',
      monospace;
    font-synthesis: none;
    color: var(--ink);
    background: none;
    border: 0;
  }
  dialog::backdrop {
    background: rgb(23 17 31 / 0.7);
    animation: fade 0.3s;
  }
  .closing::backdrop {
    opacity: 0;
    transition: opacity 0.3s;
  }
  .sheet {
    position: relative;
    width: 100%;
    height: 100%;
    animation: unroll 0.5s cubic-bezier(0.3, 0.7, 0.3, 1) both;
  }
  .closing .sheet {
    animation: rollup 0.3s ease-in both;
  }
  .paper {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  .frame {
    position: absolute;
    inset: 0;
    overflow: clip;
    cursor: grab;
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    mask-size: 100% 100%;
    image-rendering: pixelated;
  }
  .frame:active {
    cursor: grabbing;
  }
  /* Two rods of turned wood that the sheet comes off. */
  .rod {
    position: absolute;
    right: 0;
    left: 0;
    height: calc(var(--px) * 12);
    background: linear-gradient(
      #17111f 0 8.4%,
      #e8b878 0 16.7%,
      #c08a50 0 41.7%,
      #a06a3a 0 66.7%,
      #6e4128 0 91.6%,
      #17111f 0
    );
  }
  .rod::before,
  .rod::after {
    position: absolute;
    top: calc(var(--px) * -2);
    width: calc(var(--px) * 8);
    height: calc(var(--px) * 16);
    content: '';
    background: linear-gradient(
      #17111f 0 6.3%,
      #fff0a8 0 18.8%,
      #ffc93d 0 56.3%,
      #c8862c 0 93.7%,
      #17111f 0
    );
    border: solid #17111f;
    border-width: 0 var(--px);
    box-sizing: border-box;
  }
  .rod::before {
    left: calc(var(--px) * -4);
  }
  .rod::after {
    right: calc(var(--px) * -4);
  }
  .top {
    top: calc(var(--px) * 3);
    animation: part-top 0.5s cubic-bezier(0.3, 0.7, 0.3, 1) both;
  }
  .low {
    bottom: calc(var(--px) * 3);
    animation: part-low 0.5s cubic-bezier(0.3, 0.7, 0.3, 1) both;
  }
  .closing .top {
    animation: meet-top 0.3s ease-in both;
  }
  .closing .low {
    animation: meet-low 0.3s ease-in both;
  }
  header {
    position: absolute;
    top: calc(var(--px) * 13);
    left: calc(var(--px) * 18);
    text-shadow: var(--halo);
    pointer-events: none;
  }
  h2,
  p {
    margin: 0;
  }
  h2 {
    font:
      calc(var(--px) * 18.667) / calc(var(--px) * 20) 'Dig Head',
      monospace;
  }
  footer {
    position: absolute;
    right: calc(var(--px) * 18);
    bottom: calc(var(--px) * 13);
    left: calc(var(--px) * 18);
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--px) * 4) calc(var(--px) * 14);
    align-items: end;
    text-shadow: var(--halo);
    pointer-events: none;
  }
  .places {
    display: flex;
    flex: 1;
    gap: calc(var(--px) * 12);
    align-items: end;
  }
  button {
    padding: 0;
    font: inherit;
    color: inherit;
    text-shadow: inherit;
    pointer-events: auto;
    cursor: pointer;
    background: none;
    border: 0;
  }
  /* Everything to press is drawn on the paper, and hops a little. */
  .mark {
    display: grid;
    gap: calc(var(--px) * 1);
    justify-items: center;
    padding: calc(var(--px) * 2);
    transition: translate 0.12s;
  }
  .mark:is(:hover, :focus-visible) {
    color: #a8322a;
    translate: 0 calc(var(--px) * -2);
  }
  .word {
    text-decoration: underline;
    text-decoration-thickness: var(--px);
    text-underline-offset: calc(var(--px) * 2);
    padding: calc(var(--px) * 2);
  }
  .word:is(:hover, :focus-visible) {
    color: #a8322a;
  }
  .mark :global(svg),
  .surface :global(svg),
  .me :global(svg) {
    /* A halo of paper, so that the drawings under it do not run into it. */
    filter: drop-shadow(var(--px) 0 0 var(--paper))
      drop-shadow(calc(var(--px) * -1) 0 0 var(--paper))
      drop-shadow(0 var(--px) 0 var(--paper))
      drop-shadow(0 calc(var(--px) * -1) 0 var(--paper));
  }
  .close {
    position: absolute;
    top: calc(var(--px) * 82);
    right: calc(var(--px) * 36);
  }
  .zoom {
    position: absolute;
    right: calc(var(--px) * 36);
    top: calc(var(--px) * 104);
    display: grid;
    gap: calc(var(--px) * 4);
  }
  /* In a row beside the title, off the drawing. */
  .narrow :is(.close, .zoom) {
    top: calc(var(--px) * 12);
    right: calc(var(--px) * 16);
  }
  .narrow .zoom {
    right: calc(var(--px) * 36);
    grid-auto-flow: column;
  }
  .world {
    position: absolute;
    top: 0;
    left: 0;
  }
  .world canvas {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  .surface {
    position: absolute;
    display: grid;
    justify-items: center;
    translate: -50% 0;
    text-shadow: var(--halo);
  }
  .surface :global(svg) {
    order: 1;
  }
  .room {
    position: absolute;
    display: grid;
    place-items: center;
    text-shadow: var(--halo);
  }
  .room:disabled {
    color: #a8814f;
    cursor: inherit;
  }
  .room b {
    font:
      calc(var(--px) * 18.667) / 1 'Dig Head',
      monospace;
  }
  .room span {
    position: relative;
  }
  /* A pin drops onto the room that is chosen. */
  .room i {
    position: absolute;
    bottom: 100%;
    left: 50%;
    visibility: hidden;
    translate: -50% 0;
  }
  .room:is(:hover, :focus-visible) i {
    visibility: visible;
    animation: drop 0.35s cubic-bezier(0.4, 0, 0.6, 1);
  }
  .surface:is(:hover, :focus-visible),
  .room.seen:is(:hover, :focus-visible) {
    z-index: 3;
    color: #a8322a;
  }
  /* Zoomed out there is only room for one name at a time. */
  .small span {
    visibility: hidden;
    white-space: nowrap;
  }
  .small:is(:hover, :focus-visible) span {
    visibility: visible;
  }
  .small b {
    font-size: calc(var(--px) * 9.333);
  }
  button:focus-visible {
    outline: none;
  }
  .mark:focus-visible,
  .word:focus-visible {
    outline: var(--px) dashed #a8322a;
  }
  .me {
    position: absolute;
    z-index: 2;
    pointer-events: none;
    translate: -50% -70%;
    animation: bob 0.9s ease-in-out infinite;
  }
  @keyframes unroll {
    from {
      clip-path: inset(50% -2% 50% -2%);
    }
    to {
      clip-path: inset(0 -2% 0 -2%);
    }
  }
  @keyframes rollup {
    from {
      clip-path: inset(0 -2% 0 -2%);
    }
    to {
      clip-path: inset(50% -2% 50% -2%);
    }
  }
  @keyframes part-top {
    from {
      top: calc(50% - var(--px) * 12);
    }
  }
  @keyframes part-low {
    from {
      bottom: calc(50% - var(--px) * 12);
    }
  }
  @keyframes meet-top {
    to {
      top: calc(50% - var(--px) * 12);
      opacity: 0;
    }
  }
  @keyframes meet-low {
    to {
      bottom: calc(50% - var(--px) * 12);
      opacity: 0;
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes drop {
    from {
      translate: -50% calc(var(--px) * -16);
    }
    70% {
      translate: -50% calc(var(--px) * 1);
    }
  }
  @keyframes bob {
    50% {
      translate: -50% calc(-70% - var(--px) * 2);
    }
  }
  /* Fingers need more to hit, and the screen may have round corners. */
  @media (pointer: coarse) {
    dialog {
      width: min(100vw - var(--px) * 30, var(--px) * 560);
      height: min(100dvh - var(--px) * 36, var(--px) * 440);
    }
    .close::before {
      position: absolute;
      inset: calc(var(--px) * -8);
      content: '';
    }
  }
  @media (prefers-reduced-motion: reduce) {
    dialog *,
    dialog::backdrop {
      animation: none !important;
    }
  }
</style>
