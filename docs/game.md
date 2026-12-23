# The flying game

## What it is

The home page. A red aeroplane tows a banner with the name around the home island; "Take off" hands you the yellow one. Fly around and pop what floats there. It leaves a trail across the sky: a road with a ring for each thing there is to say, and every ring bursts into a line of text. At the end there are links, and "Read it all" opens the full card. The strip of icons beside the game opens a list of the same things, for people who would rather not play.

| In the sky                      | When popped                                | Data                                   |
| ------------------------------- | ------------------------------------------ | -------------------------------------- |
| Hot-air balloon in brand colour | The basket on a striped parachute          | `[[job]]` in `portfolio.toml`          |
| The project's model in a bubble | The model                                  | `src/content/projects/`                |
| Gold foil star                  | Trophy                                     | `src/data/hackathon-wins.ts`           |
| Cap, heart, blimp, letter       | Diploma, commit graph, typewriter, mailbox | education, open source, posts, contact |

Only the ids in `inTheSky` (`src/game/items.ts`) float in the sky, plus all jobs. The rest is in the list, and its model appears when it is picked there.

## How it works

`src/game/items.ts` runs at build time and turns the content into sections (`getBoard()`). `src/pages/index.astro` renders the list and every card as HTML, plus a small JSON list for the game. So the content is in the page with or without the game, for crawlers, screen readers and browsers without WebGL. The `h1` is in the page too; the banner is only a picture of it.

In the browser:

- `page.ts` owns the DOM: strip, list, cards, URL hash (`/#shopify-swe` opens that card), labels, dial, buttons, and progress in `localStorage` (`game-popped`). It imports the game as its own chunk. If WebGL fails, the list and cards carry on.
- `ring.ts` lays a card's `data-piece` elements out around the model, or leaves them as a scrolling column when they do not fit (phones).
- `game.ts` has the loop, camera, flight, light and popping. Its modes are `idle` (beside the banner), `takeoff`, `fly`, `focus` (looking at one thing), `held` (the list is open and the arm has the plane) and `crash`.
- `aircraft.ts` has the plane with its moving ailerons, elevator and rudder, the bricks it breaks into, and the arm. `banner.ts` has the banner plane.
- `sky.ts` has the sky and sea shaders. `matte.ts` and `ground.ts` are described below. `scenery.ts` places islands, plants, houses, boats, gulls and clouds. `things.ts` places what can be popped. `effects.ts` has confetti and smoke trails, `audio.ts` the synthesized sounds, `logos.ts` the logos wrapped onto balloons, `controls.ts` the input.

- `trail.ts` plans the road and draws it with its rings. `words.ts` has the letters that burst out of them.

**Trails.** `plan()` tries sixteen bends from where the plane is and keeps the one that stays clear of hills, buildings, other things and the edge of the map. With nothing held the plane drifts along it; steering overrides that. Missed rings are skipped, and flying far off or pressing Escape ends the trail. The popped model flies ahead. The lines are `trail` in `portfolio.toml` (jobs), in a project's frontmatter and in `hackathon-wins.ts`; `items.ts` makes them for the rest. Keep each under about 50 characters, with `*word*` for what should stand out. Something without lines opens its card instead.

**Ground.** `surveyGround` looks straight down on the islands. It keeps their height (for surf, collisions and the camera), their colour, and a map of where anything touches them (`wear`). The land shader turns that map into trodden earth, `soil` lets dirt creep up walls and trunks, and `plant` grows grass along the edges. Something new that stands on the ground needs to go through `raise()` in `scenery.ts` to get all three.

**Keeping it fast.** All scenery uses `matte()`, a Lambert material lit by the sky's colours. `fuse()` bakes the buildings of an island into one mesh. Buildings and plants have a light `_far` copy (made in `models/build.py`), used beyond `FAR` metres. Waves and grain read one noise texture. Later models are compiled and uploaded a piece per frame. Expect about 70 draw calls and 210,000 triangles in flight, shadows and reflections included.

**Flying.** Input moves the stick, the stick moves the fins, the fins bank the plane, and the bank turns it. With nothing held it flies itself to the closest thing left to pop (`guide()`), so nobody gets lost; steering takes over at once and for a moment after. Touching the ground, the sea or something in `solids` breaks it into bricks, which rebuild it in the air.

**Camera.** It moves with its subject and only eases its place beside it, so uneven frames do not turn into judder. `blocked()` checks the line between the camera and its subject against the ground and `solids`, and lifts the camera over whatever is in the way.

**Time of day.** `sun.ts` estimates where the visitor is from their clock's time zone and its daylight saving rules, and works out where the sun is. No location is asked for or sent. The clock button in the strip switches to always day or always night; those two are the site themes, stored under `site-theme`.

**Quality.** `quality.ts` has four levels covering resolution, shadows, reflections, waves, plants, gulls and brick size. The game times a few frames before it appears and picks one. `Pacer` then watches the frame rate: it lowers the resolution first, then the level, and gives everything back if that does not help (a display capped at 30 Hz). Add `?quality=0` to `?quality=3` to the address to force one.

**Shadows.** The shadow camera moves in whole shadow pixels and `game.ts` replaces three's per-pixel random filter with a fixed one, so shadows hold still.

`prefers-reduced-motion` cuts camera moves, slow motion and floating notes.

Download, gzipped: about 190 KB of JavaScript (mostly three.js) and 730 KB of models before the game appears, then 1.1 MB of models while it runs.

## How to change it

- **New job:** add it to `portfolio.toml`, then give the company colours and a logo in `liveries` in `items.ts`. Without that it gets a plain blue balloon.
- **New project:** add the content file, then a model with the same name as the slug ([3d-models.md](./3d-models.md)). Without one, its bubble is empty. Add the slug to `inTheSky` to make it float; positions are in `PROJECT_SPOTS` (`things.ts`).
- **New kind of thing:** add it to `ItemKind` in `types.ts`, then to `getBoard`, `layout` and `build` (things.ts), and `blips` (page.ts).
- **New building:** pass it to `raise()` in `scenery.ts`, with an entry in `solids`, or planes fly through it and it can hide the view.
- **Social preview:** `src/assets/social.webp` is a screenshot of the game; replace it by hand when the look changes.
- In `pnpm dev`, `window.game` is the running `Game`. `game.step(1 / 60)` in a loop skips ahead, which helps on machines without a GPU.

Company roundels follow the curves `ENVELOPE` and `CANOPY` in `logos.ts`, and `HINGES` in `aircraft.ts` the plane's hinge lines. Both must match `models/world.py`.

## Configuration

Flight speed, map edge and ceiling are constants at the top of `game.ts`.

## Dependencies

`three`. It is listed in `optimizeDeps.include` in `astro.config.ts`.
