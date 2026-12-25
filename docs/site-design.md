# Site Design

## What it is

The pages around the game (blog, articles, projects, playground index, 404) look like the inside of its cave: a shaft with rock on both sides, a roof of rock with the links at the top and a camp at the bottom. On the way down the rock turns from earth into stone, crystal and slate. The home page is the game itself (see [game.md](./game.md)). The code workspace keeps a look of its own (see [code-workspace.md](./code-workspace.md)).

## How it works

- `src/styles/global.css` holds the tokens on `:root` and everything that pages share: `.big-title`, `.pixel-text`, `.button` (with `--play`, `--plain`, `--icon`), `.entries`, the article and `.prose`. There is one set of colours. `tests/palette-contrast.test.ts` reads them from there and wants 7:1 for text.
- One pixel of the art is `--px`, two pixels of the page. Boxes have no round corners: `--frame` is a black line that leaves the corners out.
- `scripts/draw-walls.ts` paints what the pages are made of (rock, roof, banks, ladder, lantern, the leather and paper of the log book) into `src/assets/site/`. Run it by hand with `node scripts/draw-walls.ts` after a change; the pictures are committed.
- `Roof.astro` is the rock at the top, with a bat and crystals that only CSS moves. `Nav.astro` is carved into it. Its corners, the sides and the banks at the bottom (`Footer.astro`) share their stones, so that they fit together; `--up` in `global.css` moves all of them.
- `.shaft--stone`, `--crystal` and `--slate` in `global.css` cover the sides further down. Each starts at a share of the height of the page, rounded to the 512 pixels in which the pictures repeat, and its first tile has a mask (`seam-left.png`) that lets single stones through. Browsers without `round()` see earth all the way.
- `Layout` with `bare` leaves out the layers, the bat and the footer; the 404 page does.
- The living things are islands on a `Stage.svelte`, which runs `runStage` (`engine/stage.ts`): sharp at every pixel ratio, 30 pictures a second, asleep while nobody sees it, and still with reduced motion.

| Island    | Where                                     |
| --------- | ----------------------------------------- |
| `Camp`    | the footer                                |
| `BlogToc` | the robot that climbs down while you read |

The rooms (`RoomWindow.astro`) and names (`Lettering.astro`) of the projects are not drawn live: twenty machines at once were too much for a page. `node scripts/draw-rooms.ts` films them with the game's own code, in Chrome, into `src/assets/rooms/` and `src/assets/names/`; `pnpm dev` has to run meanwhile. The films are looping WebP pictures at one pixel per pixel of the art, cut where the end fits the start. **Run it after a change to a project's machine, wall, lettering or title** (with the ids of rooms to film only those) and commit the pictures. The build stops if one is missing, but cannot tell that one is old.

### Without JavaScript

Everything to read is in the HTML. `Head.astro` has a `<noscript>` that hides buttons only scripts can answer, the home page is the log book under a strip of sky (`.dig:not(.ready)` in `DigGame.svelte`), and `PlaygroundFallback.astro` says what a playground is instead of loading for ever. A new button that needs a script belongs on the list in `Head.astro`. Pictures that say something have an `alt`, so pages also read without images.

### Play from any page

The Play button in `Nav.astro` calls `playHere` in `src/game/anywhere.ts`. Pointing at it already loads the game and `/game.json` (`src/pages/game.json.ts`, the same props as on the home page, from `src/lib/game-page.ts`). Rock falls over the page (`art/curtain.ts`), `DigGame` is mounted beside `<body>`, and a hole opens around it. The page behind it is `inert` and keeps its place; "back to the page" and any link in the game lead back. With `onleave` set, `DigGame` leaves the address alone.

## How to change it

- Colours and sizes: the tokens in `global.css`.
- Body text of articles is Noto Sans, because the pixel font tires over long texts. The pixel fonts are sharp only at multiples of 10px (`--font-text`) and 18.667px (`--font-head`).
- Titles, posts and projects are text right on the wall: no ledge under them, no boards or signs behind them.
- Keep animated things few, small and away from the text.
- Keep `data-astro-history="push"` on links between site pages, or Astro may not add an entry to the history.
- The radius tokens in `global.css` are only for the code workspace.

## Configuration

None.

## Dependencies

- Tailwind CSS v4 for its reset and the odd utility. Everything else is plain CSS.
- `sharp`, for `scripts/draw-walls.ts`.
