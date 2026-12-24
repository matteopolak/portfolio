# The home page game

## What it is

The home page is a platformer: a cave with a region for every job and nearly every project (`logOnly` in the test lists projects that are in the log book only). Rooms differ in size and shape, with plain cave between them, and going down goes back in time. Below are three halls (experience, projects, hackathon wins) with an exhibit for every entry; the shrines on the surface and in every room lead there and back. The log book holds the same portfolio as text.

## How it works

`src/pages/index.astro` builds the log book's pages on the server with `src/lib/log-book.ts` (from `portfolio.toml`, `src/content/projects/` and `src/data/hackathon-wins.ts`) and mounts one island, `DigGame.svelte`. Without JavaScript the log book is a plain page under a sky. With it, the island loads `src/game/`, and the log book becomes a dialog.

| File                                                                  | What it does                                                                                      |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `game.ts`                                                             | The loop, the hero, digging, items, machines, camera, drawing order                               |
| `state.ts`, `actors.ts`                                               | The save and the kinds of things in the cave; the drone, his book, how he comes apart to teleport |
| `banner.ts`, `hud.ts`, `chart.ts`                                     | The banner of a room; pain, health bars and speech; the parchment map                             |
| `generate.ts`, `rooms.ts`, `caves.ts`                                 | Map layout: rooms, tunnels, handmade chambers and halls; pure, tested                             |
| `regions.ts`, `types.ts`                                              | Every region: colours, signs, scenery, machine                                                    |
| `scenes.ts`, `scenery.ts`                                             | The back wall of every room, and the pieces they share                                            |
| `terrain.ts`, `textures.ts`                                           | Paints walls and ground per chunk; region borders are looked up with noise so they blend          |
| `extras.ts`                                                           | Loads the minigames and the bosses once the cave runs                                             |
| `light.ts`                                                            | Dithered darkness, multiplied over the picture                                                    |
| `hero.ts`                                                             | The robot, put together from pixel parts, in every pose                                           |
| `machines.ts`, `machines-projects.ts`, `machines-more.ts`, `parts.ts` | The machine of every region, and the shared pieces they are made of                               |
| `play.ts`, `plays-a.ts`, `plays-b.ts`, `plays-wins.ts`, `songs.ts`    | The minigames' frame, those of the rooms, those of the hackathon wins, and tunes for the jukebox  |
| `wreck.ts`                                                            | How every lost game breaks down, with sheets to paint a scene aside                               |
| `shifts.ts`                                                           | How every machine turns into its game and back                                                    |
| `party.ts`                                                            | What goes off when a game is won, one for every game                                              |
| `escape.ts`                                                           | The way out: the hangar, the big drill and the ride into space (`ship.ts`, `space.ts`)            |
| `props.ts`, `buttons.ts`                                              | What minigames stand on; mouse and controller in hints                                            |
| `halls.ts`, `lettering.ts`                                            | Shrines and exhibits; every name in letters of its own                                            |
| `strip.ts`                                                            | The walk through the cave on top of the other pages (`CaveStrip.svelte`)                          |
| `gamepad.ts`                                                          | Reads a controller, and lets it stand in for keys in menus                                        |
| `menu.ts`                                                             | Arrows, WASD and hjkl for menus                                                                   |
| `logos.ts`                                                            | The companies' logos, for signs, banners and displays                                             |
| `platforms.ts`                                                        | What the `X` tiles do in each region (`Gimmick`)                                                  |
| `foes.ts`, `pets.ts`, `shots.ts`                                      | Creatures, animals that can be tamed, and everything that flies through the air                   |
| `bosses/`, `lairs.ts`                                                 | The big fights, one file each on top of `boss.ts`, and where they happen                          |
| `items.ts`, `goods.ts`, `market.ts`                                   | What the shop sells, how that looks up close, and the shop that comes to him                      |
| `surface.ts`, `camp.ts`, `sky.ts`                                     | The surface: camp, shop and mailbox, and what goes on in the sky                                  |
| `signs.ts`, `sprites.ts`, `sketch.ts`, `audio.ts`, `pix.ts`           | Signs, sprites, log book pictures, sounds, pixel drawing                                          |

Everything is pixel art at about 480 by 270 pixels, scaled up by whole device pixels. Sprites may move and turn smoothly, but are never drawn as vectors: bake them with `art`, `figure` or `spinner` from `parts.ts`. The cave's seed, what has been uncovered, commits, items, animals, beaten bosses and won games are kept in `localStorage` under `dig-save`.

The page opens on the surface without the hero. Links to GitHub, LinkedIn and email hang under the name; Play, or any key of the game, puts him together (`begin`). They are page elements that follow the camera (`title`, `Events.drawn`). The corner shows how deep he is, and buttons for the surface (H), the map and the sound.

Controls: arrows or WASD, Shift or a double tap to run, Space to jump and again in the air, the left mouse button to dig towards the pointer (X does it straight ahead), F or the right button to use the tool in his hand, Q to change it, B to call the shop (arrows choose, E buys, Q leaves), Down to roll while running, E to use things and to start a machine and its game, R to read about it, M for the map, L for the log book, N to mute, H to go back to the surface, Q or Escape to leave a game. Escape can make a page around the game take the keyboard away, so `refocus` in `DigGame.svelte` takes it back. The map (`GameMap.svelte`) can be dragged and zoomed, shows what has been uncovered and dims the rest, with a `?` on rooms not visited yet; visited rooms can be teleported to. Restart, on the map, clears the save and digs a new cave. Scrolling, or dragging with the middle button (or a finger, before the play button is pressed), moves the camera down past the jobs without playing. Space on the way down a ladder lets go, up catches it again, and running works on ladders. Teleporting flies the camera from one place to the other, blurred by its speed; a long way loses its middle at the fastest point (`tripOf` and `along` in `actors.ts`, `smear` in `game.ts`). Terrain that is not painted yet is drawn roughly on the way (`rough`), so it never stops. Tame animals follow the steps the hero took (`Trail` in `pets.ts`), so they climb, jump and pass through wherever the hero did. With nothing else to do, the game paints those rough pictures and every machine's parts ahead of time (`warm`). Tools and paint fly to the mouse cursor, or straight ahead without a mouse. On touch screens dragging anywhere brings up a stick to walk with, and pushing it all the way runs (`steer`); it rests in the bottom left corner, which in a minigame is the only place for it. Beside it there is a round button to jump, one for what can be used here (`usable`) and one for the tool in his hand (`inHand`), each only while it does something. Holding a finger still digs there, while a short tap on a machine starts it; holding the throw button brings up a stick to aim. Two fingers that land together zoom (`zoom` and `refocus` in `game.ts`): the picture is remade at every whole pixel size and only stretched in between, hearts, banners and the shop keep their size (`view`), and minigames always run at the normal size. The last of the small buttons fills the screen; where the browser cannot do that it says to add the page to the home screen, which opens without the browser around it (`display` in `manifest.webmanifest`). A controller works everywhere, menus included (`gamepad.ts`); hints switch to its buttons once it is used. `#<entry id>` in the URL opens the log book there, for example `/#owl`.

### Moving

Down rolls when he runs (`tumble`), dives when he is in the air and moving, and slams straight down when he is not, which breaks the floor. Run in the air is a dash (`dashing`): he flies ahead with one fist in front, a flame at his feet (`drawJet`) and fading silhouettes behind him (`ghosts`). He slides down walls and kicks off them. Rolling and diving hurt creatures, and nothing hurts him in the first half of a roll.

### Danger, tools and animals

Creatures in the first rows of rooms only bump into him. From the row `DANGER` on they are tougher, shoot and charge after a "!", and he can die; the corner shows a skull there. Hearts grow back above that row. Tools (`tools` in `items.ts`) are thrown at the pointer: he reaches back first, and what leaves his hand is the same picture that flies (`toss`, `letGo`, `drawThrown`). The pick sends shots back when it hits them in time. The dog, the cat, the rabbit and the duck follow him once they have been stroked, and stay in the save.

### Bosses

Three rooms have a gate with a skull to a lair (`gates` in `lairs.ts`); the merge conflict waits at the very bottom. Each one beaten is worth a heart, and none is needed to see the portfolio.

An attack is a generator that yields once a tick (`moves` lists them for the stage), so it reads from top to bottom. The rules: `warn` marks where it will hit well before it does, the body winds up with it, and nothing hits without a mark or a wind-up. A stage ends at a mark on the health bar, with an animation (`shift`) in which nothing hurts. After its bigger attacks a boss is dazed and takes double damage. `Conflict` is not hurt by him at all, only by running into itself. `pnpm test:game` plays every boss through all of its stages.

In development `dig.visit('bug')`, `'leak'` and `'daemon'` go to the lairs.

### The way out

Behind the merge conflict a door leads to the bay, a room beside the hall of the jobs (`bay` in `generate.ts`), where the big drill stands. `Ride` in `escape.ts` is all of it, one phase after the other: he climbs in, it starts, digs up wherever it is steered, overheats, steers itself to the surface next to the camp and flies on into space (`up`, `cruise`). There (`flying` and `ending` in `game.ts`) the page shows the contact links beside it, until a booster tears off, it tumbles (`spin`) and blows up, and he drifts on in his suit until he is sent back down on a parachute. `ship.ts` draws the drill and its pieces, `space.ts` what it flies past; that has a height in the world, so it stays behind on the way down. Once the merge conflict is beaten another drill stands on a pad on the surface (`camp.pad`), and `begin(from, true)` starts it from there without any digging. The ride takes tiles out of the real map and keeps them in `cut`; `restore` puts them back when he lands, and nothing of it is saved. Whatever stands on a tile in `cut` is not drawn meanwhile. For a look at it in development set `dig.save.merged = true` and use `dig.warp('core')`.

### Minigames

Using a machine, or its display in a hall, starts its game right there (the last room has the merge conflict instead). `Play` in `play.ts` goes through the phases: the machine turns into the game in a way of its own and back again in another (`ways` in `shifts.ts`; games with a chamber have `covers` instead, which hide the picture for a moment), the banner waits for a key, one go (`Match`), its end, and back. A lost game breaks down in a way of its own (`ends` in `wreck.ts`; a new game gets a line there, or it just blows up), and the words for it fall into the scene (`drawFate`). A game has 240 by 140 pixels to stand in, with the floor at y = 140, and gets directions, one button (Space, Enter, X, a click or a tap) and the pointer. Rules with `chamber` need more room: a hidden door opens next to the machine, and the game paints the whole picture behind it (`View` says how far that goes).

A won game throws a party with a thing of its own (`parties` in `party.ts`); `won` in the `Stage` counts the ticks since, for what the scene itself does then. Ends, parties and ways are all found by the game's `title`, so change it everywhere.

The hero is part of it: `hero` in a `Round` says where he is and what he does; without it he stands at `stand` and works a desk whose stick and button follow the keys (`drawDesk`). Hearts and commits in the corner show the game's lives and score.

The displays in the halls start the game of their room, but hackathon wins have games of their own in `plays-wins.ts` (`gameOf` in `game.ts`). `stage.thud` jolts the picture when something heavy lands.

Every game can also play itself (`bot`). That is how `pnpm test:game` checks that all of them can be won and that doing nothing does not win. The songs are public domain; keep it that way.

The page has no `ClientRouter`, so leaving it is a full load and always ends the game.

## How to change it

**Add a job or project.** `pnpm test:game` fails until it has a region:

1. Add its id to a row of `strata` in `generate.ts`; rows go from top to bottom. The id is the job's `id` or the project's file name; if they differ, add it to `regionIds` in `log-book.ts`.
2. Add a `Region` with that id to `regions.ts`. `scene` paints the 640 by 256 back wall once (the floor is at y = 224): one or two things on each side of the machine and no more, or it is hard to see what can be stood on. `machine` is drawn every frame, standing on (0, 0), and may use about 200 by 130 pixels; `state.run` is the time since it was last hit. It should loop without a jump, and nothing in it should appear out of nowhere.
3. Add a game for it to `plays` in `plays-b.ts`, and letters for its name to `styles` in `lettering.ts` if you like. Names of projects are lowercase, those of companies are not.

**Add a hackathon win.** Add its trophy to `state.ts`, an emblem to `halls.ts` and a game to `winPlays` in `plays-wins.ts`.

**Add a room.** Add it to `rooms.ts`; the legend and the rules that keep rooms reachable are at the top of the file.

**Change text.** Signs are in `regions.ts` and should stay at two short lines that are true according to `portfolio.toml` or the project's file. Log book text comes from those sources directly.

**Add a boss.** Extend `Boss` in a new file in `bosses/`, add its id to `lairs` in `generate.ts`, a line to `gates` and a scene in `lairs.ts`, and a case to `makeBoss`.

In development the running game is `window.dig`; `dig.warp('owl')` goes to a region.

## Configuration

None.

## Dependencies

No packages. Two pixel fonts are in `src/assets/fonts/`, both under the SIL Open Font License 1.1:

- `dig-text.woff2`: a pixel redraw of Bitcount, sharp at multiples of 10px. It has only Latin letters and the symbols the game uses.
- `dig-head.woff2`: a subset of Jersey 10, sharp at multiples of 18.667px.

## Slow devices and connections

- `src/lib/preload-islands.ts` adds a `modulepreload` for every module that a `client:load` island needs, its own first imports included, so the page, the island and the game are not fetched one after the other. A new dynamic import at the start of an island has to be added to `NEXT` there.
- `extras.ts` leaves the minigames and the bosses out of the first load. Use them through `extras`: they may not be there yet.
- `Terrain` paints a chunk tile by tile, only the parts that can be seen, and in small steps. `Game.prepare` paints the first picture like that before anything starts, so that the page still answers.
- `Game.watch` looks at the time between pictures. Under 28 a second it draws at two pixels per art pixel, then at one; the browser stretches the rest. Screens faster than 60 Hz only draw when the game has moved.
- The font of the other pages is not preloaded here (`textFont` in `Head.astro`), and speculation rules fetch a page as soon as its link is pointed at.
