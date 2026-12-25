<script lang="ts" module>
  import bookPicture from '../../assets/site/book.png?url';
  import leatherPicture from '../../assets/site/leather.png?url';
  import paperPicture from '../../assets/site/paper.png?url';
  import stampsPicture from '../../assets/site/stamps.png?url';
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
  import { direction } from '../../game/engine/menu.ts';
  import { tick } from 'svelte';
  import type { Brand } from '../../game/art/buttons.ts';
  import PadKey from './PadKey.svelte';
  import Pixels from './Pixels.svelte';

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
    /** Whose controller is in use, if one is. */
    brand?: Brand;
    /** The pictures, once they are there. */
    art?: typeof import('../../game/art/book.ts');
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
    brand,
    art,
  }: Props = $props();

  let book: HTMLElement;
  /** Still on its way back into the hero's hands. */
  let closing = $state(false);
  let was = false;
  let moves: Animation[] = [];
  $effect.pre(() => {
    if (was && !open) closing = !still();
    else if (open) closing = false;
    if (was !== open) {
      const back = was;
      void tick().then(() => flip(back));
    }
    was = open;
  });
  const still = () =>
    !ready || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * The closed book comes out of the hero's hands, the cover turns over to the
   * left, and the left page with it. `back` is the same thing backwards.
   */
  function flip(back: boolean) {
    for (const move of moves) move.cancel();
    moves = [];
    if (still()) return;
    const small = matchMedia('(max-width: 700px)').matches;
    const go = (at: string, frames: Keyframe[], pseudoElement?: string) => {
      const el = at ? book.querySelector(at) : book;
      if (!el) return;
      const move = el.animate(frames, {
        duration: back ? 560 : 820,
        direction: back ? 'reverse' : 'normal',
        fill: 'both',
        pseudoElement,
      });
      moves.push(move);
      return move;
    };
    const turn = (angle: number) =>
      `perspective(${px * 1200}px) rotateY(${angle}deg)`;
    // Closed it is only the right half, which is then in the middle.
    const middle = small ? 0 : -18.5;
    const away = from
      ? `translate(${from.x - innerWidth / 2}px, ${from.y - innerHeight / 2}px) scale(0.03)`
      : `translateY(${innerHeight}px)`;
    const whole = go('', [
      { transform: `${away} translateX(${middle}%)`, easing: 'ease-out' },
      { transform: `translateX(${middle}%)`, offset: 0.42 },
      {
        transform: `translateX(${middle}%)`,
        offset: 0.5,
        easing: 'ease-in-out',
      },
      { transform: 'none' },
    ]);
    go('.cover', [
      { transform: turn(0) },
      { transform: turn(0), offset: 0.45, easing: 'ease-in' },
      { transform: turn(-90), offset: 0.7 },
      { transform: turn(-90) },
    ]);
    const flap: Keyframe[] = [
      { transform: turn(90) },
      { transform: turn(90), offset: 0.7, easing: 'ease-out' },
      { transform: turn(0) },
    ];
    go('.spread', flap, '::before');
    if (!small) {
      go('.chapter.shown .left', flap);
    }
    const behind = `translateY(${px * 26}px)`;
    go('.ribbons', [
      { transform: behind, opacity: 0 },
      { transform: behind, opacity: 0, offset: 0.78 },
      { transform: behind, opacity: 1, offset: 0.78, easing: 'ease-out' },
      { transform: 'none', opacity: 1 },
    ]);
    go('.close', [
      { opacity: 0 },
      { opacity: 0, offset: 0.78 },
      { opacity: 1 },
    ]);
    whole?.finished.then(
      () => {
        closing = false;
        for (const move of moves) move.cancel();
        moves = [];
      },
      // Another one took over.
      () => {}
    );
  }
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

  /** To the section beside this one. */
  export function leafTo(way: -1 | 1) {
    const at = sections.indexOf(section) + way;
    if (sections[at]) onpick(sections[at].id);
  }
  export const scroll = (by: number) => page?.scrollBy(0, by * 14);

  type Art = NonNullable<Props['art']>;
  /** Keeps something running on a canvas for as long as it is there. */
  function runs(canvas: HTMLCanvasElement, start: Start) {
    const stop = start(canvas);
    return { destroy: () => stop?.() };
  }
  type Start = (canvas: HTMLCanvasElement) => (() => void) | undefined;
  const picture =
    (from: Art, id: string): Start =>
    (canvas) =>
      from.openPicture(canvas, id, px);
  const pets = ['dog', 'cat', 'rabbit', 'duck'] as const;
  const ground =
    (from: Art, n: number): Start =>
    (canvas) =>
      from.openGround(canvas, pets[n % pets.length], px);
  /** A name in its own letters, or a logo. */
  const copy =
    (made: HTMLCanvasElement): Start =>
    (canvas) => {
      canvas.width = made.width;
      canvas.height = made.height;
      canvas.getContext('2d')?.drawImage(made, 0, 0);
      return undefined;
    };
  /** As big as there is room for. */
  const heading = (from: Art, id: string, text: string) => {
    const big = from.lettering(id, text, from.inkOn(id, '#9e2440'), 2);
    return big.width < 270
      ? { made: big, size: 2 }
      : {
          made: from.lettering(id, text, from.inkOn(id, '#9e2440'), 1),
          size: 1,
        };
  };
  const tabs = ['briefcase', 'gear', 'cup', 'miner', 'email'] as const;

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

{#snippet name(made: HTMLCanvasElement, size: number, text: string)}
  {#key made}
    <span class="letters" style={`--s:${size}; --w:${made.width / size}`}
      ><span>{text}</span><canvas aria-hidden="true" use:runs={copy(made)}
      ></canvas></span
    >
  {/key}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<section
  id="log"
  class={['log', { game: ready, open, closing }]}
  style={`--px:${px}px; --pic-book:url(${bookPicture}); --pic-leather:url(${leatherPicture}); --pic-paper:url(${paperPicture}); --pic-stamps:url(${stampsPicture});`}
  aria-label="Log book"
  role={ready ? 'dialog' : undefined}
  aria-modal={ready ? 'true' : undefined}
  inert={ready && !open}
  onkeydown={keydown}
  onclick={(event) =>
    event.target === event.currentTarget && ready && onclose()}
>
  <div class="book" bind:this={book} tabindex="-1">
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
          }}
          ><span class="mark"><Pixels icon={tabs[i]} size="var(--px)" /></span
          >{label}</a
        >
      {/each}
      {#if brand}
        <span class="pads turn">
          <PadKey name="LB" {brand} />
          <PadKey name="RB" {brand} />
        </span>
      {/if}
    </nav>
    <div class="spread">
      {#each sections as { id, label, entries }, n (id)}
        {@const here = section.id === id && (open || closing)}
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
                    >
                      {#if art && here}
                        {@const logo = art.logos[item.id]?.()}
                        <b class="name">
                          {#if logo}<canvas
                              class="logo"
                              aria-hidden="true"
                              use:runs={copy(logo)}
                              style={`--w:${logo.width}`}
                            ></canvas>{/if}
                          {@render name(
                            art.lettering(
                              item.id,
                              item.title,
                              art.inkOn(item.id, '#4a3042'),
                              1
                            ),
                            1,
                            item.title
                          )}
                        </b>
                      {:else}<b>{item.title}</b>{/if}
                      <i
                        class={{
                          known: known(item.id),
                          run:
                            run.includes(item.id) || trophies.includes(item.id),
                        }}
                      ></i>
                    </a>
                  </li>
                {/each}
              </ol>
              <p class="tally">
                {entries.filter((e) => known(e.id)).length} of {entries.length} found
              </p>
            {:else if art && here}
              <div class="photo">
                <canvas
                  aria-hidden="true"
                  use:runs={picture(art, entries[0].id)}
                ></canvas>
              </div>
            {/if}
            {#if art && here}
              <div class="ground">
                <canvas aria-hidden="true" use:runs={ground(art, n)}></canvas>
              </div>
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
            {#each entries as item, i (item.id)}
              {@const on = section.id === id && current.id === item.id}
              <article id={item.id} class={{ shown: on }}>
                {#if entries.length > 1}
                  <button class="back" type="button" onclick={() => onpick(id)}
                    >← {label}</button
                  >
                {/if}
                <h3>
                  {#if art && here && on}
                    {@const { made, size } = heading(art, item.id, item.title)}
                    {@render name(made, size, item.title)}
                  {:else}{item.title}{/if}
                </h3>
                {#each item.notes as note (note)}<p class="note">
                    {note}
                  </p>{/each}
                {#if art && here && on && entries.length > 1 && (item.region || id === 'wins')}
                  <div class={['picture', { stage: !item.region }]}>
                    <canvas aria-hidden="true" use:runs={picture(art, item.id)}
                    ></canvas>
                  </div>
                {/if}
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
                {#if art && here && on}
                  <div class="ground">
                    <canvas aria-hidden="true" use:runs={ground(art, n + i + 1)}
                    ></canvas>
                  </div>
                {/if}
              </article>
            {/each}
          </div>
        </div>
      {/each}
      <div class="cover" aria-hidden="true">
        <svg viewBox="0 0 15 15" shape-rendering="crispEdges">
          <path
            fill="#17111f"
            d="M4 0h7v1h1v1h1v1h1v1h1v3h-1v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H6v-1H5v-1H4v-1H3v-1H2v-1H1V9H0V4h1V3h1V2h1V1h1z"
          />
          <path
            fill="#5ec26a"
            d="M4 1h7v1h1v1h1v1h1v3h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H6v-1H5v-1H4v-1H3V9H2V8H1V4h1V3h1V2h1z"
          />
          <path fill="#b8f0b0" d="M4 2h4v1H7v1H3V3h1zM3 5h3v3H5V7H4V6H3z" />
          <path fill="#2e7d4f" d="M9 5h4v1h-1v1h-1v1h-1v1H9v2H8V7h1z" />
        </svg>
        <b>log book</b>
      </div>
    </div>
    <button
      class="close"
      type="button"
      onclick={onclose}
      aria-label="Close the log book"
      >{#if brand}<span class="pads"><PadKey name="B" {brand} /></span
        >{/if}<Pixels icon="shut" size="var(--cross, var(--px))" /></button
    >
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
  .picture,
  .mark {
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
  /* As a page on a phone: all of them side by side. */
  @media (max-width: 34rem) {
    .log:not(.game) .ribbons {
      gap: calc(var(--px) * 2);
      padding-left: 0;
    }
    .log:not(.game) .ribbon {
      flex: 1 1 auto;
      padding-inline: 0;
      text-align: center;
    }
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
    background: rgb(10 7 14 / 0);
    transition: background 0.4s;
  }
  .game.open {
    visibility: visible;
    background: rgb(10 7 14 / 0.55);
  }
  .game .book {
    width: calc(100% - var(--px) * 32);
    max-width: calc(var(--px) * 480);
    padding: 0;
  }
  .game.closing {
    visibility: visible;
    pointer-events: none;
  }
  .game .spread {
    --page: #f3e4c4;
    --spine: 37%;
    /* How far the leather sticks out. */
    --out: calc(var(--px) * -14);
    position: relative;
    height: min(calc(var(--px) * 306), calc(100dvh - var(--px) * 60));
    background: none;
  }
  /* A board for each half, so that the left one can turn over. */
  .game .spread::before,
  .game .spread::after {
    position: absolute;
    top: 0;
    bottom: 0;
    background: var(--page);
    border: 0 solid;
    border-image: var(--pic-book) 22 / calc(var(--px) * 22) /
      calc(var(--px) * 14) round;
    image-rendering: pixelated;
    content: '';
  }
  .game .spread::before {
    left: 0;
    width: calc(var(--spine) + var(--px) * 24);
    transform-origin: calc(100% - var(--px) * 24);
    clip-path: inset(var(--out) calc(var(--px) * 24) var(--out) var(--out));
  }
  .game .spread::after {
    right: 0;
    left: calc(var(--spine) - var(--px) * 24);
    clip-path: inset(var(--out) var(--out) var(--out) calc(var(--px) * 24));
  }
  .game .chapter {
    position: relative;
    z-index: 1;
  }
  .game .left {
    transform-origin: right;
  }
  /* Only there while it turns: afterwards it stands on its edge. */
  .cover {
    display: none;
  }
  .game .cover {
    position: absolute;
    inset: var(--out) var(--out) var(--out) var(--spine);
    z-index: 2;
    display: grid;
    gap: calc(var(--px) * 12);
    place-content: center;
    justify-items: center;
    pointer-events: none;
    background: var(--pic-leather) 0 0 / calc(var(--px) * 64);
    border: var(--px) solid #17111f;
    box-shadow:
      inset calc(var(--px) * -1) var(--px) 0 #9c5e44,
      inset calc(var(--px) * 9) 0 0 #562a20,
      inset calc(var(--px) * 10) 0 0 #17111f;
    image-rendering: pixelated;
    transform: perspective(1000px) rotateY(-90deg);
    transform-origin: left;
  }
  .cover::after {
    position: absolute;
    inset: calc(var(--px) * 8);
    left: calc(var(--px) * 18);
    border: var(--px) solid #c8862c;
    outline: var(--px) solid #ffc93d;
    outline-offset: calc(var(--px) * -4);
    content: '';
  }
  .cover svg {
    width: calc(var(--px) * 45);
    margin-left: calc(var(--px) * 10);
  }
  .cover b {
    margin-left: calc(var(--px) * 10);
    font:
      calc(var(--px) * 112 / 3) / 1 'Dig Head',
      'Dig Text',
      monospace;
    color: #ffc93d;
  }
  .game .ribbons {
    position: relative;
    padding-bottom: calc(var(--px) * 13);
  }
  .game .ribbon {
    display: flex;
    align-items: center;
    transform: translateY(calc(var(--px) * 3));
    box-shadow:
      0 calc(var(--px) * -1) 0 #17111f,
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      inset 0 var(--px) 0 rgb(255 255 255 / 0.35),
      inset calc(var(--px) * -1) 0 0 rgb(23 17 31 / 0.3);
  }
  .game .ribbon[aria-current] {
    padding-bottom: calc(var(--px) * 5);
    transform: none;
  }
  .game .close {
    position: absolute;
    top: 0;
    right: 0;
    display: grid;
    width: calc(var(--px) * 19);
    height: calc(var(--px) * 19);
    padding: 0;
    font: inherit;
    color: #fff4dc;
    cursor: pointer;
    background: #6e3a2c;
    border: var(--px) solid #17111f;
    box-shadow: inset 0 var(--px) 0 #9c5e44;
    place-items: center;
  }
  .pads {
    display: flex;
    gap: calc(var(--px) * 2);
    align-self: center;
  }
  .close .pads {
    position: absolute;
    right: calc(100% + var(--px) * 4);
  }
  .game .close:hover {
    background: #9e2440;
  }
  .game .chapter {
    display: none;
    height: 100%;
  }
  .game .chapter.shown {
    display: grid;
    grid-template-columns: 37% 1fr;
  }
  .game .page {
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #b89a78 transparent;
    /* Ruled paper: the text sits on the lines. */
    background: var(--pic-paper) 0 calc(var(--px) * -2) / calc(var(--px) * 128)
      local;
    image-rendering: pixelated;
  }
  /* The pages bend down into the spine. */
  .game .left {
    box-shadow:
      inset calc(var(--px) * -1) 0 0 #a88a68,
      inset calc(var(--px) * -3) 0 0 #d2b888,
      inset calc(var(--px) * -7) 0 0 rgb(200 168 118 / 0.55),
      inset calc(var(--px) * -13) 0 0 rgb(200 168 118 / 0.3);
  }
  .game .right {
    box-shadow:
      inset calc(var(--px) * 3) 0 0 rgb(200 168 118 / 0.45),
      inset calc(var(--px) * 8) 0 0 rgb(200 168 118 / 0.25);
  }
  .game article {
    display: none;
  }
  /* What lives at the bottom of a page stays there, however short that is. */
  .game .left,
  .game article.shown {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    box-sizing: border-box;
  }
  .game .page {
    padding-bottom: 0;
  }
  .game .right {
    display: flex;
    flex-direction: column;
  }
  .game article.shown {
    flex: 1 0 auto;
  }
  .ground {
    flex: none;
    margin: auto calc(var(--px) * -14) 0;
    overflow: hidden;
    image-rendering: pixelated;
  }
  .ground canvas {
    display: block;
    cursor: pointer;
  }
  .left a b {
    overflow: hidden;
    font-weight: 400;
    white-space: nowrap;
  }
  .game .left a {
    align-items: center;
    height: calc(var(--px) * 19.5);
    padding: 0 calc(var(--px) * 4);
    margin: 0 calc(var(--px) * -4);
  }
  .game .left a:hover {
    background: rgb(200 134 44 / 0.18);
  }
  /* Marked with a pen. */
  .game .left a[aria-current] {
    background: #ffd968;
    box-shadow:
      inset 0 calc(var(--px) * 1) 0 #ffe9a0,
      inset 0 calc(var(--px) * -2) 0 #eab23c;
  }
  .name {
    display: flex;
    gap: calc(var(--px) * 5);
    align-items: center;
    height: 100%;
  }
  .logo {
    width: calc(var(--px) * var(--w));
  }
  /* The picture of a name is much taller than the name is. */
  .letters {
    position: relative;
    display: block;
    flex: none;
    width: calc(var(--px) * var(--s) * (var(--w) - 16));
    height: calc(var(--px) * var(--s) * 13);
  }
  .letters > span {
    position: absolute;
    inset: 0;
    overflow: hidden;
    opacity: 0;
  }
  .letters canvas {
    position: absolute;
    top: calc(var(--px) * var(--s) * -6);
    left: calc(var(--px) * var(--s) * -8);
    width: calc(var(--px) * var(--s) * var(--w));
    max-width: none;
  }
  .game h3 {
    margin: 0 0 calc(var(--px) * 4);
    line-height: calc(var(--px) * 26);
  }
  .game canvas {
    image-rendering: pixelated;
  }
  .photo {
    margin: 0 0 var(--line);
    overflow: hidden;
    border: calc(var(--px) * 4) solid #fff8e8;
    box-shadow:
      0 0 0 var(--px) #17111f,
      calc(var(--px) * 2) calc(var(--px) * 3) 0 var(--px) rgb(74 48 66 / 0.35);
    rotate: -1deg;
  }
  .photo canvas {
    display: block;
  }
  /* A stamp per entry: found, or its machine running. */
  .game .left i {
    flex: none;
    width: calc(var(--px) * 9);
    height: calc(var(--px) * 9);
    margin: 0 calc(var(--px) * 3);
  }
  .game .left i:is(.known, .run) {
    background: var(--pic-stamps) 0 0 / calc(var(--px) * 18);
  }
  .game .left i.run {
    background-position-x: calc(var(--px) * -9);
  }
  .tally {
    display: none;
  }
  .game .tally {
    display: block;
    margin: var(--line) 0;
    color: #76505f;
  }
  .game .picture {
    display: grid;
    justify-items: center;
    margin: calc(var(--px) * 6) calc(var(--px) * -8) 0;
  }
  .game .stage canvas {
    border: var(--px) solid #17111f;
    box-shadow:
      0 0 0 calc(var(--px) * 2) #ffc93d,
      0 0 0 calc(var(--px) * 3) #17111f;
  }
  .game .stage {
    padding: calc(var(--px) * 4) 0;
  }
  .game .mark {
    display: block;
    margin: 0 calc(var(--px) * 4) 0 0;
  }
  /* Tags with a string through them. */
  .game .links {
    gap: calc(var(--px) * 7);
  }
  .game .links a,
  .game .warp {
    display: inline-block;
    padding: 0 calc(var(--px) * 7) calc(var(--px) * 2);
    margin: var(--px);
    font: inherit;
    color: #33202f;
    cursor: pointer;
    background: #dba566;
    border: 0;
    box-shadow:
      0 calc(var(--px) * -1) 0 #17111f,
      0 var(--px) 0 #17111f,
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      inset 0 var(--px) 0 #f0c98a,
      inset 0 calc(var(--px) * -2) 0 #b98048;
  }
  .game .links a:hover {
    background-color: #f0c98a;
  }
  .game .warp {
    color: #fff4dc;
    background: #2e8a4e;
    box-shadow:
      0 calc(var(--px) * -1) 0 #17111f,
      0 var(--px) 0 #17111f,
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      inset 0 var(--px) 0 #6fdc84,
      inset 0 calc(var(--px) * -2) 0 #1d5a38;
  }
  .game .warp:hover {
    background: #3aa862;
  }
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
    .game .chapter.shown {
      display: block;
    }
    .game .spread {
      --spine: 0%;
      height: calc(100dvh - var(--px) * 48);
    }
    .game .spread::after {
      left: 0;
      clip-path: none;
    }
    .game .spread::before {
      display: none;
    }
    .game .page {
      height: 100%;
      box-shadow: none;
    }
    .game .mark {
      display: none;
    }
    .game .chapter:not(.picked) .right,
    .game .chapter.picked .left {
      display: none;
    }
    .game .back {
      display: block;
      align-self: start;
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
  /*
   * Fingers get a big round button, where the thumb is or beside the book, and
   * the book stays out of the round corners of the screen.
   */
  @media (pointer: coarse) {
    .game .close {
      top: calc(var(--px) * 22);
      right: auto;
      left: calc(100% + var(--px) * 18);
      width: calc(var(--px) * 32);
      height: calc(var(--px) * 32);
      --cross: calc(var(--px) * 2);

      background: #9e2440;
      border-color: #fff4dc;
      border-radius: 50%;
    }
    .game .book {
      width: calc(100% - var(--px) * 116);
    }
    .game .spread {
      height: min(calc(var(--px) * 306), calc(100dvh - var(--px) * 72));
    }
  }
  @media (pointer: coarse) and (max-width: 700px) {
    .game .book {
      width: calc(100% - var(--px) * 44);
      padding-bottom: calc(var(--px) * 50);
    }
    .game .spread {
      height: calc(100dvh - var(--px) * 112);
    }
    .game .close {
      top: auto;
      bottom: 0;
      left: calc(50% - var(--px) * 16);
    }
  }
</style>
