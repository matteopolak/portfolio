# The home page game

## What it is

The home page is a platformer: a cave with a region for every job and nearly every project (`logOnly` in the test lists projects that are in the log book only). Rooms differ in size and shape, with plain cave between them, and going down goes back in time. Below are three halls (experience, projects, hackathon wins) with an exhibit for every entry; the shrines on the surface and in every room lead there and back. The log book holds the same portfolio as text.

## How it works

`src/pages/index.astro` builds the log book's pages on the server with `src/lib/log-book.ts` (from `portfolio.toml`, `src/content/projects/` and `src/data/hackathon-wins.ts`) and mounts one island, `DigGame.svelte`. Without JavaScript the log book is a plain page under a sky. With it, the island loads `src/game/`, and the log book becomes a dialog.

| File                                                                      | What it does                                                                             |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `game.ts`                                                                 | The loop, the hero, items, machines, banner, camera, drawing order                       |
| `generate.ts`, `rooms.ts`, `caves.ts`                                     | Map layout: rooms, tunnels, handmade chambers and halls; pure, tested                    |
| `regions.ts`, `types.ts`                                                  | Every region: colours, signs, scenery, machine                                           |
| `terrain.ts`, `textures.ts`                                               | Paints walls and ground per chunk; region borders are looked up with noise so they blend |
| `light.ts`                                                                | Dithered darkness, multiplied over the picture                                           |
| `hero.ts`                                                                 | The robot, put together from pixel parts, in every pose                                  |
| `machines.ts`, `machines-projects.ts`, `machines-more.ts`, `parts.ts`     | The machine of every region, and the shared pieces they are made of                      |
| `play.ts`, `plays-a.ts`, `plays-b.ts`, `songs.ts`                         | The minigames' frame, the minigames, and tunes for the jukebox                           |
| `halls.ts`                                                                | Shrines, exhibits and nameplates                                                         |
| `menu.ts`                                                                 | Arrows, WASD and hjkl for menus                                                          |
| `platforms.ts`                                                            | What the `X` tiles do in each region (`Gimmick`)                                         |
| `foes.ts`                                                                 | Enemies and the merge conflict at the bottom                                             |
| `surface.ts`, `signs.ts`, `sprites.ts`, `sketch.ts`, `audio.ts`, `pix.ts` | Camp and shop, signs, sprites, log book pictures, sounds, pixel drawing                  |

Everything is pixel art at about 480 by 270 pixels, scaled up by whole device pixels. Sprites may move and turn smoothly, but are never drawn as vectors: bake them with `art`, `figure` or `spinner` from `parts.ts`. The cave's seed, what has been uncovered, commits, items and won games are kept in `localStorage` under `dig-save`.

Controls: arrows or WASD, Shift or a double tap to run, Space to jump and again in the air, X to dig or to start a machine, C to use, M for the map, L for the log book, N to mute. The map (`GameMap.svelte`) can be dragged and zoomed, shows what has been uncovered and dims the rest, with a `?` on rooms not visited yet; visited rooms can be teleported to. Restart, on the map, clears the save and digs a new cave. Scrolling or dragging moves the camera down past the jobs without playing. Paint flies to the mouse cursor, or straight ahead without a mouse. Touch screens get buttons; with paint, holding the use button brings up a stick to aim. `#<entry id>` in the URL opens the log book there, for example `/#owl`.

### Minigames

Hitting a machine opens its game on a 240 by 140 screen over the cave (the last room has the merge conflict instead). `Play` in `play.ts` does the title card, countdown, score and ending, and `Match` is one go without any of that. The cave stands still meanwhile. A game gets directions, one button (Space, Enter, X or a tap) and the pointer.

Every game can also play itself (`bot`). That is the demo behind the title card, and how `pnpm test:game` checks that all of them can be won and that doing nothing does not win. The songs are public domain; keep it that way.

The page has no `ClientRouter`, so leaving it is a full load and always ends the game.

## How to change it

**Add a job or project.** `pnpm test:game` fails until it has a region:

1. Add its id to a row of `strata` in `generate.ts`; rows go from top to bottom. The id is the job's `id` or the project's file name; if they differ, add it to `regionIds` in `log-book.ts`.
2. Add a `Region` with that id to `regions.ts`. `scene` paints the 640 by 256 back wall once (the floor is at y = 224). `machine` is drawn every frame, standing on (0, 0), and may use about 200 by 130 pixels; `state.run` is the time since it was last hit. It should loop without a jump, and nothing in it should appear out of nowhere.
3. Add a game for it to `plays` in `plays-b.ts`.

**Add a room.** Add it to `rooms.ts`; the legend and the rules that keep rooms reachable are at the top of the file.

**Change text.** Signs are in `regions.ts` and should stay at two short lines that are true according to `portfolio.toml` or the project's file. Log book text comes from those sources directly.

In development the running game is `window.dig`; `dig.warp('owl')` goes to a region.

## Configuration

None.

## Dependencies

No packages. Two pixel fonts are in `src/assets/fonts/`, both under the SIL Open Font License 1.1:

- `dig-text.woff2`: a pixel redraw of Bitcount, sharp at multiples of 10px. It has only Latin letters and the symbols the game uses.
- `dig-head.woff2`: a subset of Jersey 10, sharp at multiples of 18.667px.
