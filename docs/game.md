# The flying game

## What it is

The home page. You fly a small plane around a few islands and pop what floats there; each thing opens a card. The list on the left opens the same cards without playing.

| Gate | In the sky                                 | When popped                                         | Data                                           |
| ---- | ------------------------------------------ | --------------------------------------------------- | ---------------------------------------------- |
| A    | Hot-air balloon in brand colour            | The basket on a striped parachute                   | `[[job]]` in `portfolio.toml`                  |
| B    | The project's model in a bubble            | The model                                           | `src/content/projects/`                        |
| C    | Gold foil star                             | Trophy                                              | `src/lib/hackathon-wins.ts`                    |
| D    | Cap, balloon bunches, heart, blimp, letter | Diploma, toolbox, commit graph, typewriter, mailbox | education, skills, open source, posts, socials |

## How it works

`src/game/items.ts` runs at build time and turns the content into gates (`getBoard()`). `src/pages/index.astro` renders the list and every card as HTML, plus a small JSON list for the game. So the content is in the page with or without the game, for crawlers, screen readers and browsers without WebGL.

In the browser:

- `page.ts` owns the DOM: list, cards, URL hash (`/#shopify-swe` opens that card), labels, radar, buttons, and progress in `localStorage` (`game-popped`). It imports the game on its own chunk. If WebGL fails, the list and cards carry on.
- `game.ts` has the loop, camera, flight and popping. Its modes are `idle` (parked), `takeoff`, `fly` and `focus` (looking at one thing).
- `things.ts` places everything and builds each shell and prize. `scenery.ts` places islands, trees, clouds and boats. `sky.ts` has the sky and sea shaders. `effects.ts` has the confetti, `audio.ts` the synthesized sounds, `logos.ts` the logos wrapped onto balloons, `controls.ts` the input.

The plane cannot crash: it climbs away from the ground and turns back at the edge of the map. `prefers-reduced-motion` cuts camera moves and slow motion. On slow machines `tuneResolution` lowers the resolution, then turns shadows off.

Download, gzipped: about 180 KB of JavaScript (mostly three.js), 470 KB for the world and 600 KB for the projects. The project models load after the game has started.

## How to change it

- **New job:** add it to `portfolio.toml`, then give the company colours and a logo in `liveries` in `items.ts`. Without that it gets a plain blue balloon.
- **New project:** add the content file, then a model with the same name as the slug ([3d-models.md](./3d-models.md)). Without one, its bubble is empty.
- **New kind of thing:** add it to `ItemKind` in `types.ts`, then to `getBoard`, `layout` and `build` (things.ts), and `blips` (page.ts).
- **Social preview:** `src/assets/social.webp` is a screenshot of the game; replace it by hand when the look changes.
- In `pnpm dev`, `window.game` is the running `Game`. `game.step(1 / 60)` in a loop skips ahead, which helps on machines without a GPU.

Company roundels follow the curves `ENVELOPE` and `CANOPY` in `logos.ts`. They must match the shapes in `models/world.py`.

## Configuration

Flight speed, map edge and plane size are constants at the top of `game.ts`.

## Dependencies

`three`. It is listed in `optimizeDeps.include` in `astro.config.ts`.
