<script lang="ts">
  import { onMount } from 'svelte';
  import type { Game } from '../../game/game.ts';
  import { direction } from '../../game/menu.ts';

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
    draw: (canvas: HTMLCanvasElement) => void;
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
  let frame: HTMLElement;
  let asking = $state(false);
  const found = $derived(map.rooms.filter(({ seen }) => seen).length);
  const left = $derived(map.rooms.length - found);

  // --- Looking around ------------------------------------------------------

  let view = $state({ w: 1, h: 1 });
  /** Middle of the view, as a share of the map, and how wide the map is. */
  let look = $state({ x: 0.5, y: 0.5, zoom: 1 });
  /** Width of the map in CSS pixels when all of it just fits. */
  const fit = $derived(Math.min(view.w, view.h * map.ratio));
  const wide = $derived(fit * look.zoom);
  const high = $derived(wide / map.ratio);

  const clamp = (v: number, a: number, b: number) =>
    a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));

  function go(x: number, y: number, zoom = look.zoom) {
    const next = clamp(zoom, 1, 8);
    const w = fit * next;
    const h = w / map.ratio;
    look = {
      x: clamp(x, view.w / 2 / w, 1 - view.w / 2 / w),
      y: clamp(y, view.h / 2 / h, 1 - view.h / 2 / h),
      zoom: next,
    };
  }

  /** Zooms, and keeps what is under (px, py) of the frame where it is. */
  function zoom(by: number, mx = view.w / 2, my = view.h / 2) {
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
    const mw = view.w / 2 / wide - w / 2 - 0.02;
    const mh = view.h / 2 / high - h / 2 - 0.02;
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
    if (event.code === 'KeyM' || event.key === 'Escape') return onclose();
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
      return dialog.querySelector<HTMLElement>('.halls button')?.focus();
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
    <div
      class="frame"
      bind:this={frame}
      role="presentation"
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
          data-x={map.home}
          data-y="0"
          aria-current={map.y < map.ground ? 'location' : undefined}
          onfocus={() => show(map.home, 0.02)}
          onclick={() => onwarp()}>Surface</button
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
            onclick={() => onwarp(room.id)}
          >
            {#if room.seen}
              <span>{room.name}</span>
              {#if room.run}<i title="Machine running"></i>{/if}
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
          ></div>
        {/if}
      </div>
      <div class="zoom">
        <button type="button" onclick={() => zoom(1.5)} aria-label="Zoom in"
          >+</button
        >
        <button
          type="button"
          onclick={() => zoom(1 / 1.5)}
          aria-label="Zoom out">-</button
        >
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
        <p>Pick a room to teleport there. Drag to look around.</p>
        <button type="button" class="plain" onclick={() => (asking = true)}
          >Restart</button
        >
      {/if}
    </footer>
  </div>
</dialog>

<style>
  dialog {
    width: min(96vw, calc(var(--px) * 560));
    max-width: none;
    height: min(96dvh, calc(var(--px) * 520));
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
  .frame {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: clip;
    cursor: grab;
    touch-action: none;
    user-select: none;
    background: #17131f;
    border: var(--px) solid #17111f;
  }
  .frame:active {
    cursor: grabbing;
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
  .zoom {
    position: absolute;
    right: calc(var(--px) * 4);
    bottom: calc(var(--px) * 4);
    z-index: 3;
    display: grid;
    gap: var(--px);
  }
  .zoom button {
    width: calc(var(--px) * 16);
    height: calc(var(--px) * 16);
    padding: 0;
    background: #fff4dc;
    border: var(--px) solid #17111f;
    box-shadow: inset 0 calc(var(--px) * -1) 0 #c8b89a;
  }
  .zoom button:hover {
    background: #ffe08a;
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
    position: absolute;
    top: 0;
    padding: 0 calc(var(--px) * 4);
    color: #fff4dc;
    background: none;
    translate: -50% 0;
  }
  .room {
    position: absolute;
    display: grid;
    place-items: center;
    padding: 0;
    color: #fff4dc;
    background: none;
  }
  .room:disabled {
    color: #9a96a6;
    cursor: inherit;
  }
  .room b {
    font:
      calc(var(--px) * 20) / 1 'Dig Head',
      monospace;
  }
  .room.seen:is(:hover, :focus-visible) {
    background: rgb(255 244 220 / 0.16);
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
  /* Zoomed out there is only room for one name at a time. */
  .small span {
    visibility: hidden;
  }
  .small:is(:hover, :focus-visible) {
    z-index: 2;
  }
  .small:is(:hover, :focus-visible) span {
    visibility: visible;
  }
  .small b {
    font-size: calc(var(--px) * 10);
  }
  .small i {
    display: none;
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
  .surface:hover,
  .room.seen:hover {
    color: #ffc93d;
  }
  button:focus-visible {
    z-index: 1;
    outline: calc(var(--px) * 2) solid #ffc93d;
    outline-offset: calc(var(--px) * -1);
  }
  .me {
    position: absolute;
    width: calc(var(--px) * 5);
    height: calc(var(--px) * 5);
    margin: calc(var(--px) * -2.5);
    background: #f04a44;
    z-index: 2;
    pointer-events: none;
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
