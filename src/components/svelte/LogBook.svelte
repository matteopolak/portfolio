<script lang="ts" module>
  export interface LogEntry {
    id: string;
    title: string;
    /** Small print under the title: job title, dates, tags. */
    notes: string[];
    /** Trusted HTML: one bullet or paragraph each. */
    text: string[];
    links: { label: string; url: string }[];
    /** Has a region of its own in the game. */
    region: boolean;
  }
  export interface LogSection {
    id: string;
    label: string;
    entries: LogEntry[];
  }
</script>

<script lang="ts">
  import { direction } from '../../game/menu.ts';
  import { tick } from 'svelte';

  interface Props {
    sections: LogSection[];
    /** False until the game runs: everything is laid out as a plain page. */
    ready: boolean;
    open: boolean;
    entry: string;
    seen: string[];
    run: string[];
    trophies: string[];
    /** Real size of one drawn pixel. */
    px: number;
    /** Where it comes out of and goes back into, on the page. */
    from?: { x: number; y: number };
    onclose: () => void;
    onpick: (id: string) => void;
    onwarp: (id: string) => void;
    sketch?: (
      canvas: HTMLCanvasElement,
      id: string,
      seen: boolean,
      t: number
    ) => boolean;
  }
  const {
    sections,
    ready,
    open,
    entry,
    seen,
    run,
    trophies,
    px,
    from,
    onclose,
    onpick,
    onwarp,
    sketch,
  }: Props = $props();

  let book: HTMLElement;
  /** Still on its way back into the hero's hands. */
  let closing = $state(false);
  let was = false;
  $effect.pre(() => {
    if (was && !open && from) closing = true;
    else if (open) closing = false;
    was = open;
  });
  /** How far away that is from the middle, where the book is. */
  const way = $derived(
    from
      ? `--fx:${Math.round(from.x - innerWidth / 2)}px;--fy:${Math.round(from.y - innerHeight / 2)}px;`
      : ''
  );
  let page = $state<HTMLElement>();
  const section = $derived(
    sections.find(
      ({ id, entries }) => id === entry || entries.some((e) => e.id === entry)
    ) ?? sections[0]
  );
  const current = $derived(
    section.entries.find(({ id }) => id === entry) ?? section.entries[0]
  );
  /** On phones the list and the entry take turns. */
  const picked = $derived(
    section.entries.length === 1 ||
      section.entries.some(({ id }) => id === entry)
  );
  const known = (id: string) => seen.includes(id) || trophies.includes(id);

  $effect(() => {
    if (!open) return;
    const before = document.activeElement;
    void tick().then(() => book.focus());
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  });
  $effect(() => {
    void current;
    if (page) page.scrollTop = 0;
  });

  /** Paints the region; it moves once it has been found. */
  function picture(
    canvas: HTMLCanvasElement,
    options: { id: string; found: boolean; show: boolean }
  ) {
    let timer = 0;
    const update = ({ id, found, show }: typeof options) => {
      clearInterval(timer);
      if (!sketch || !show) return;
      const start = performance.now();
      sketch(canvas, id, found, 4);
      if (found && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        timer = window.setInterval(
          () =>
            sketch(canvas, id, true, 4 + (performance.now() - start) / 1000),
          90
        );
    };
    update(options);
    return { update, destroy: () => clearInterval(timer) };
  }

  function keydown(event: KeyboardEvent) {
    if (!ready || !open) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      onclose();
    } else if (event.key === 'Tab') {
      const stops = [...book.querySelectorAll<HTMLElement>('a, button')].filter(
        (el) => el.offsetParent !== null
      );
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      if (event.shiftKey && (at === first || at === book)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        first.focus();
      }
    } else if (event.key === 'Enter') {
      // On the entry that is open already: on to its buttons and links.
      if (document.activeElement?.getAttribute('aria-current') !== 'true')
        return;
      const next = book.querySelector<HTMLElement>(
        'article.shown .links :is(a, button)'
      );
      if (!next) return;
      event.preventDefault();
      next.focus();
    } else {
      const way = direction(event);
      if (!way) return;
      event.preventDefault();
      void turn(way[0] + way[1]);
    }
  }

  /** To the next or last entry, on into the next section. */
  async function turn(by: number) {
    const list = sections.flatMap((s) => s.entries.map(({ id }) => id));
    const id = list[list.indexOf(current.id) + by];
    if (!id) return;
    onpick(id);
    await tick();
    const link = [
      ...book.querySelectorAll<HTMLElement>('a[aria-current="true"]'),
    ].find((el) => el.offsetParent !== null && el.closest('li, .ribbons'));
    (
      book.querySelector<HTMLElement>('.chapter.shown li a[aria-current]') ??
      link
    )?.focus();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<section
  id="log"
  class={['log', { game: ready, open, closing, held: !!from }]}
  style={`${way}--px:${px}px`}
  aria-label="Log book"
  role={ready ? 'dialog' : undefined}
  aria-modal={ready ? 'true' : undefined}
  inert={ready && !open}
  onkeydown={keydown}
  onclick={(event) =>
    event.target === event.currentTarget && ready && onclose()}
>
  <div
    class="book"
    bind:this={book}
    tabindex="-1"
    onanimationend={(event) => {
      if (event.target === book) closing = false;
    }}
  >
    <nav class="ribbons" aria-label="Log book sections">
      {#each sections as { id, label }, i (id)}
        <a
          href={`#${id}`}
          class={`ribbon ribbon-${i}`}
          aria-current={ready && section.id === id ? 'true' : undefined}
          onclick={(event) => {
            if (!ready) return;
            event.preventDefault();
            onpick(id);
          }}>{label}</a
        >
      {/each}
      <button
        class="close"
        type="button"
        onclick={onclose}
        aria-label="Close the log book">×</button
      >
    </nav>
    <div class="spread">
      {#each sections as { id, label, entries } (id)}
        <div
          class={[
            'chapter',
            { shown: section.id === id, picked, single: entries.length === 1 },
          ]}
          {id}
        >
          <div class="page left">
            <h2>{label}</h2>
            {#if entries.length > 1}
              <ol>
                {#each entries as item (item.id)}
                  <li>
                    <a
                      href={`#${item.id}`}
                      aria-current={ready && current.id === item.id
                        ? 'true'
                        : undefined}
                      onclick={(event) => {
                        if (!ready) return;
                        event.preventDefault();
                        onpick(item.id);
                      }}
                      ><span>{item.title}</span><i
                        class={{
                          known: known(item.id),
                          run: run.includes(item.id),
                        }}
                      ></i></a
                    >
                  </li>
                {/each}
              </ol>
              {#if id !== 'wins'}
                <p class="tally">
                  {entries.filter((e) => known(e.id)).length} of {entries.length}
                  found
                </p>
              {/if}
            {/if}
          </div>
          <div
            class="page right"
            bind:this={
              () => page,
              (el) => {
                if (el && section.id === id) page = el;
              }
            }
          >
            {#each entries as item (item.id)}
              {@const on = section.id === id && current.id === item.id}
              <article id={item.id} class={{ shown: on }}>
                {#if entries.length > 1}
                  <button class="back" type="button" onclick={() => onpick(id)}
                    >← {label}</button
                  >
                {/if}
                {#if item.region}
                  <div class="picture">
                    <canvas
                      width="208"
                      height="136"
                      aria-hidden="true"
                      use:picture={{
                        id: item.id,
                        found: seen.includes(item.id),
                        show: ready && open && on,
                      }}
                    ></canvas>
                  </div>
                {/if}
                <h3>{item.title}</h3>
                {#each item.notes as note (note)}<p class="note">
                    {note}
                  </p>{/each}
                <ul>
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {#each item.text as line (line)}<li>{@html line}</li>{/each}
                </ul>
                <p class="links">
                  {#if item.region}
                    <button
                      type="button"
                      class="warp"
                      onclick={() => onwarp(item.id)}>Dig there</button
                    >
                  {/if}
                  {#each item.links as link (link.url)}<a href={link.url}
                      >{link.label}</a
                    >{/each}
                </p>
              </article>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .log {
    --ink: #4a3042;
    --line: calc(var(--px) * 13);
    font:
      calc(var(--px) * 10) / var(--line) 'Dig Text',
      monospace;
    color: var(--ink);
    font-synthesis: none;
    -webkit-font-smoothing: none;
  }

  /* A plain page until the game takes over. */
  .book {
    position: relative;
    max-width: calc(var(--px) * 440);
    margin: 0 auto;
    padding: calc(var(--px) * 8);
    outline: none;
  }
  .close,
  .back,
  .warp,
  .picture {
    display: none;
  }

  .spread {
    background: #f3e4c4;
  }
  .page {
    padding: var(--line) calc(var(--px) * 14);
  }

  h2,
  h3 {
    margin: 0;
    font:
      calc(var(--px) * 56 / 3) / calc(var(--line) * 1) 'Dig Head',
      'Dig Text',
      monospace;
    color: #33202f;
  }
  h2 {
    margin-bottom: var(--line);
    color: #9e2440;
  }
  h3 {
    padding-top: calc(var(--px) * 2);
    margin-bottom: calc(var(--px) * -2);
    line-height: calc(var(--line) * 1);
  }
  p,
  ul,
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .note {
    color: #76505f;
  }
  article ul {
    margin-top: var(--line);
  }
  article li {
    position: relative;
    padding-left: calc(var(--px) * 9);
  }
  article li::before {
    position: absolute;
    top: calc(var(--px) * 5);
    left: 0;
    width: calc(var(--px) * 3);
    height: calc(var(--px) * 3);
    background: #9e2440;
    content: '';
  }
  article li :global(strong) {
    color: #9e2440;
    font-weight: 400;
  }
  article li :global(a),
  .links a {
    color: #24458f;
    text-decoration: none;
  }
  article li :global(a),
  .links a {
    background: linear-gradient(currentcolor, currentcolor) 0
      calc(100% - var(--px) * 1) / 100% var(--px) no-repeat;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 calc(var(--px) * 10);
    margin: var(--line) 0;
  }
  a:hover {
    color: #9e2440;
  }
  a:focus-visible,
  button:focus-visible {
    outline: calc(var(--px) * 1) solid #e23d3d;
    outline-offset: var(--px);
  }
  .left a {
    display: flex;
    justify-content: space-between;
    color: inherit;
    text-decoration: none;
  }

  .ribbons {
    display: flex;
    gap: calc(var(--px) * 3);
    padding-left: calc(var(--px) * 12);
  }
  .ribbon {
    padding: calc(var(--px) * 3) calc(var(--px) * 7) calc(var(--px) * 2);
    color: #fff4dc;
    text-decoration: none;
    background: var(--cloth);
    box-shadow:
      0 calc(var(--px) * -1) 0 #17111f,
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f;
  }
  .ribbon:hover {
    color: #ffc93d;
  }
  .ribbon-0 {
    --cloth: #9e2440;
  }
  .ribbon-1 {
    --cloth: #2e7d4f;
  }
  .ribbon-2 {
    --cloth: #a8641c;
  }
  .ribbon-3 {
    --cloth: #24458f;
  }
  .ribbon-4 {
    --cloth: #64409a;
  }

  /* The open book, over the game. */
  .game {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    visibility: hidden;
    background: rgb(10 7 14 / 0.55);
  }
  .game.open {
    visibility: visible;
  }
  .game .book {
    width: calc(100% - var(--px) * 12);
    max-width: calc(var(--px) * 452);
    padding: 0;
  }
  .game.open .book {
    animation: lift 0.24s steps(5);
  }
  .game.closing {
    visibility: visible;
    pointer-events: none;
    background: none;
  }
  /* Out of the hero's hands: it opens from its spine while it gets bigger. */
  .game.open.held .book {
    animation: unfold 0.42s cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  .game.closing .book {
    animation: fold 0.3s cubic-bezier(0.6, 0, 0.8, 0.4) forwards;
  }
  @keyframes unfold {
    from {
      transform: translate(var(--fx), var(--fy)) scale(0.03);
      clip-path: inset(0 32%);
    }
    45% {
      clip-path: inset(0 36%);
    }
    to {
      transform: none;
      clip-path: inset(0);
    }
  }
  @keyframes fold {
    from {
      clip-path: inset(0);
    }
    40% {
      clip-path: inset(0 30%);
    }
    to {
      transform: translate(var(--fx), var(--fy)) scale(0.03);
      clip-path: inset(0 32%);
    }
  }
  @keyframes lift {
    from {
      transform: translateY(calc(var(--px) * 40));
    }
  }
  .game .spread {
    --page: #f3e4c4;
    position: relative;
    height: min(calc(var(--px) * 270), calc(100dvh - var(--px) * 44));
    background: var(--page);
    /* Page edges, then the leather. */
    border: calc(var(--px) * 1) solid #17111f;
    box-shadow:
      0 0 0 calc(var(--px) * 1) #cdb48a,
      0 0 0 calc(var(--px) * 2) #fff4dc,
      0 0 0 calc(var(--px) * 3) #cdb48a,
      0 0 0 calc(var(--px) * 4) #17111f,
      0 0 0 calc(var(--px) * 8) #6e3a2c,
      0 0 0 calc(var(--px) * 9) #17111f;
  }
  .game .ribbons {
    position: relative;
    padding-bottom: calc(var(--px) * 9);
  }
  .game .ribbon {
    transform: translateY(calc(var(--px) * 3));
  }
  .game .ribbon[aria-current] {
    padding-bottom: calc(var(--px) * 5);
    transform: none;
  }
  .game .close {
    display: block;
    width: calc(var(--px) * 17);
    height: calc(var(--px) * 17);
    margin-left: auto;
    font: inherit;
    color: #fff4dc;
    cursor: pointer;
    background: #6e3a2c;
    border: var(--px) solid #17111f;
  }
  .game .chapter {
    display: none;
    height: 100%;
  }
  .game .chapter.shown {
    display: grid;
    grid-template-columns: 37% 1fr;
  }
  .game .chapter.shown.single {
    grid-template-columns: 1fr;
  }
  .game .single .left {
    display: none;
  }
  .game .page {
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #b89a78 transparent;
    /* Ruled paper: the text sits on the lines. */
    background: linear-gradient(
        transparent calc(var(--line) - var(--px)),
        #e6d1a8 0
      )
      0 calc(var(--px) * -2) / 100% var(--line) local;
  }
  .game .left {
    box-shadow:
      inset calc(var(--px) * -1) 0 0 #b89a78,
      inset calc(var(--px) * -4) 0 0 #e0c99c,
      inset calc(var(--px) * -10) 0 0 #ead6ae;
  }
  .game article {
    display: none;
  }
  .game article.shown {
    display: block;
  }
  .game .left a[aria-current] {
    color: #9e2440;
  }
  .game .left a[aria-current] span::before {
    content: '→ ';
  }
  .left a span {
    overflow: hidden;
    white-space: nowrap;
  }
  /* A stamp per entry: empty, found, machine running. */
  .game .left i {
    flex: none;
    width: calc(var(--px) * 6);
    height: calc(var(--px) * 6);
    margin: calc(var(--px) * 4) calc(var(--px) * 4) 0 0;
    border: var(--px) solid #c8a884;
  }
  .game .left i.known {
    background: #5ec26a;
    border-color: #2e7d4f;
  }
  .game .left i.run {
    background: #ffc93d;
    border-color: #a8641c;
  }
  .tally {
    display: none;
  }
  .game .tally {
    display: block;
    margin-top: var(--line);
    color: #76505f;
  }
  /* The picture is taped onto the page, tall in whole lines. */
  .game .picture {
    position: relative;
    display: block;
    width: calc(var(--px) * 208);
    max-width: 100%;
    height: calc(var(--line) * 11);
  }
  .game .picture canvas {
    display: block;
    width: 100%;
    height: calc(var(--px) * 136);
    object-fit: cover;
    image-rendering: pixelated;
  }
  .game .picture::before,
  .game .picture::after {
    position: absolute;
    top: calc(var(--px) * -4);
    left: calc(var(--px) * 12);
    width: calc(var(--px) * 26);
    height: calc(var(--px) * 8);
    background: #e0b86a;
    opacity: 0.85;
    content: '';
  }
  .game .picture::after {
    right: calc(var(--px) * 12);
    left: auto;
  }
  .game .warp,
  .game .back {
    display: inline;
    padding: 0;
    font: inherit;
    color: #9e2440;
    cursor: pointer;
    background: linear-gradient(currentcolor, currentcolor) 0
      calc(100% - var(--px) * 1) / 100% var(--px) no-repeat;
    border: 0;
  }
  .game .back {
    display: none;
  }

  @media (max-width: 700px) {
    .game .chapter.shown,
    .game .chapter.shown.single {
      display: block;
    }
    .game .spread {
      height: calc(100dvh - var(--px) * 48);
    }
    .game .page {
      height: 100%;
      box-shadow: none;
    }
    .game .chapter:not(.picked) .right,
    .game .chapter.picked .left {
      display: none;
    }
    .game .back {
      display: block;
      margin-bottom: var(--line);
    }
    .game .ribbons {
      gap: calc(var(--px) * 2);
      padding-left: calc(var(--px) * 2);
    }
    .game .ribbon {
      padding-right: calc(var(--px) * 4);
      padding-left: calc(var(--px) * 4);
    }
    .game .page {
      padding-right: calc(var(--px) * 10);
      padding-left: calc(var(--px) * 10);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .game.open .book {
      animation: none;
    }
  }
</style>
