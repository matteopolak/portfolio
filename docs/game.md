# The home page game

## What it is

The home page is a platformer: a cave with a region for every job and nearly every project (`logOnly` in the test lists projects that are in the log book only). Rooms differ in size and shape, with plain cave between them, and going down goes back in time. Below are three halls (experience, projects, hackathon wins) with an exhibit for every entry; the shrines on the surface and in every room lead there and back. The log book holds the same portfolio as text.

## How it works

`src/pages/index.astro` builds the log book's pages on the server with `src/lib/log-book.ts` (from `portfolio.toml`, `src/content/projects/` and `src/data/hackathon-wins.ts`) and mounts one island, `DigGame.svelte`. Without JavaScript the log book is a plain page under a sky. With it, the island loads `src/game/`, and the log book becomes a dialog.

`game.ts` only holds the parts together and runs the loop; `load.ts` brings the code in, and `title.ts` shows the surface before there is a game. The rest is in folders:

| Folder      | What is in it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine/`   | Nothing about this game: pixel drawing (`pix.ts`, `parts.ts`, `mould.ts`), models in three dimensions that come out as pixel art (`solid.ts` for round parts, as in `art/owl.ts` and `art/basketball.ts`; `globe.ts` for planets with a map that turns, as in `art/space.ts` and `art/moon.ts`), sound, light, the screen and its pixel sizes (`screen.ts`), work done ahead of time (`ahead.ts`), painting spread over many pictures (`easel.ts`), positions in between two ticks (`between.ts`), controllers (`gamepad.ts`), keys in menus, and small pictures on pages (`stage.ts`) |
| `systems/`  | One class per part of the game: the hero, controls, camera, digging and the cave, tools, creatures, shop, minigames, teleporting, the ride. Each extends `System`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `world/`    | The map (`generate.ts`, `rooms.ts`, `caves.ts`: pure, tested), what every region looks like (`regions.ts`, `scenes.ts`), and painting it in a worker (`painter.ts`, `studio.ts`, `chunks.ts`)                                                                                                                                                                                                                                                                                                                                                                                          |
| `machines/` | The machine of every region, and the halls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `games/`    | The minigames, their songs, and how they open (`shifts.ts`), end (`wreck.ts`) and are won (`party.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `bosses/`   | The big fights, one file each on top of `boss.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `cast/`     | Creatures, animals, shots, items, the shop that comes to him, and the drill (`escape.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `art/`      | Pictures: the hero, the surface, letters, logos, buttons, the log book (`book.ts`), and what the other pages use                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

A system can have `tick` (sixty times a second), `lead` (true if it takes over that tick: a trip, a shop, a boss) and draw methods that `game.ts` calls in order with a `Frame`. Systems reach each other by name (`this.camera`, `this.hero`); the list is in `system.ts`.

Sounds are made from scratch; there are no files. `engine/struck.ts` builds them the way real things behave: what is struck rings in many modes at once (`ring`, `lump`), what is loose is a cloud of tiny knocks (`bits`), and there are noise (`hiss`), slides and throats (`voice`). `engine/takes.ts` lists every sound with how many different ones to make, and `takes-worker.ts` makes them all in about a second, away from the game, once sound is turned on. `even` brings each to the same loudness, so the volumes in `engine/audio.ts`, which says what plays when, compare directly. `engine/speaker.ts` plays them, with the echo of a cave (`cave`, little of it on the surface) and a limiter that keeps the sum below 1. Sounds should be like what one sees; music (`string`, `bar`, `tine`) is only for rare good things and the music games.

- `step`, `land`, `dig` and `drill` take a `Matter` (`grass`, `stone`, `wood`, `metal`, `soft`). A step is played in the tick in which a foot comes down (`planted` in `art/hero.ts`).
- `engine(power)` and `drill(power, matter?)` last for as long as they are called every tick, with `power` from 0 to 1. They fade out and are thrown away when the calls stop (`keep` in `speaker.ts`), and so does `propeller`. Without a matter the drill spins freely.
- A running machine has a line in `machines/noises.ts`, and is heard from close by.
- Everything is off until the button in the corner (or N) turns it on, which is kept in `localStorage` under `dig-sound`. Until then no audio context is made.

Everything is pixel art at about 480 by 270 pixels, scaled up by whole device pixels. Sprites may move and turn smoothly, but are never drawn as vectors: bake them with `art`, `figure` or `spinner` from `parts.ts`. The cave's seed, what has been uncovered, commits, items, animals, beaten bosses and won games are kept in `localStorage` under `dig-save`.

The hero (`art/hero.ts`) and the robot in the shop are puppets (`art/puppet.ts`): a skeleton in three dimensions with a small hand-drawn picture on every bone. The pictures move and turn as finely as the screen can show, and keep their own pixels. Faces slide around the head as it turns (`slide`). `Solid` paints a whole model on the pixel grid, which suits round things, but thin limbs smear and jump from pixel to pixel in it.

The page opens on the surface without the hero. Links to GitHub, LinkedIn and email hang under the name; Play, or any key of the game, puts him together (`begin`). They are page elements that follow the camera (`title`, `Events.drawn`). The corner shows how deep he is, and buttons for the surface (H), the map and the sound.

Controls: arrows or WASD, Shift or a double tap to run, Space to jump and again in the air, the left mouse button to dig towards the pointer (X does it straight ahead), F or the right button to use the tool in his hand, Q to change it, B to call the shop (arrows choose, E buys, Q leaves), Down to roll while running, E to use things and to start a machine and its game, R to read about it, M for the map, L for the log book, N to mute, H to go back to the surface, Q or Escape to leave a game, P or Escape to pause. The pause menu (`PauseMenu.svelte`) is a painted scene (`art/pause.ts`) with real buttons on top of its boards; on a controller the menu button pauses and the view button opens the map. Escape can make a page around the game take the keyboard away, so `refocus` in `DigGame.svelte` takes it back. The map (`GameMap.svelte`) can be dragged and zoomed, shows what has been uncovered and dims the rest, with a `?` on rooms not visited yet; visited rooms can be teleported to. Restart, on the map, clears the save and digs a new cave. Scrolling, or dragging with the middle button (or a finger, before the play button is pressed), moves the camera down past the jobs without playing. Space on the way down a ladder lets go, up catches it again, and running works on ladders. Teleporting flies the camera from one place to the other, blurred by its speed; a long way loses its middle at the fastest point (`tripOf` and `along` in `actors.ts`, `smear`). Terrain that is not painted yet is drawn roughly on the way (`rough`), so it never stops. Tame animals follow the steps the hero took (`Trail` in `pets.ts`), so they climb, jump and pass through wherever the hero did. With nothing else to do, the game paints those rough pictures and every machine's parts ahead of time (`engine/ahead.ts`). Tools and paint fly to the mouse cursor, or straight ahead without a mouse. On touch screens dragging anywhere brings up a stick to walk with, and pushing it all the way runs (`steer`); it rests in the bottom left corner, which in a minigame is the only place for it. Beside it there is a round button to jump, one that rolls on the ground and dashes in the air (`dodge`; a dive until the dash is found), one for what can be used here (`usable`) and one for the tool in his hand (`inHand`), each only while it does something. Holding a finger still digs there, while a short tap on a machine starts it; holding the throw button brings up a stick to aim. Two fingers that land together zoom (`zoom` in `engine/screen.ts`): the picture is remade at every whole pixel size and only stretched in between, hearts, banners and the shop keep their size (`view`), and minigames always run at the normal size. The last of the small buttons fills the screen; where the browser cannot do that it says to add the page to the home screen, which opens without the browser around it (`display` in `manifest.webmanifest`). A controller works everywhere, menus included (`gamepad.ts`), and shakes with the picture. `brandOf` tells Xbox, PlayStation and Nintendo apart; every hint is drawn by `drawKey` or `drawHint` (`PadKey.svelte` on the page) with the shapes and colours of that one, and goes back to keys as soon as a key or the mouse is used. In the log book the shoulders turn to another section and the right stick scrolls. `#<entry id>` in the URL opens the log book there, for example `/#owl`.

### Moving

Down rolls when he runs (`tumble`), dives when he is in the air and moving, and slams straight down when he is not, which breaks the floor. Run in the air is a dash (`dashing`): he flies ahead with one fist in front, a flame at his feet (`drawJet`) and fading silhouettes behind him (`ghosts`). He slides down walls and kicks off them. Rolling and diving hurt creatures, and nothing hurts him in the first half of a roll.

With the rocket boots (`jets`, in the moonqwake room) a tap of jump in the air is still the second jump, but holding it flies (`fly` in `systems/hero.ts`) until the bar behind his back is empty. A press shorter than `TAP` ticks counts as a tap.

### Danger, tools and animals

Creatures in the first rows of rooms only bump into him. From the row `DANGER` on they are tougher, shoot and charge after a "!", and he can die; the corner shows a skull there. Hearts grow back above that row. When he dies he wakes up at the nearest teleporter he has found, or at the camp; in a boss fight, outside of its gate (`rescue` in `systems/trips.ts`). When he can afford something new, the shop says so once (`art/offer.ts`). Tools (`tools` in `items.ts`) are thrown at the pointer: he reaches back first, and what leaves his hand is the same picture that flies (`toss`, `letGo`, `drawThrown`). The pick sends shots back when it hits them in time. The dog, the cat, the rabbit and the duck follow him once they have been stroked, and stay in the save. In space all of them, the helper too, float along in helmets (`floatPet`), and take them off again on the ground.

### Layers

The plain cave between the rooms is earth, stone, crystal, slate and basalt on the way down: `caves` and `layerAt` in `world/generate.ts`, how each looks in `world/caves.ts`, its back wall in `world/walls.ts`. The painter mixes lumps of one into the next. After a change to how caves are dug, count `LAYOUT` in `state.ts` up: older saves keep their items and get a new cave.

### Bosses

The gates of the three smaller ones stand in little rooms of their own. A beaten boss stays where it fell (`bosses/remains.ts`) and can be woken for another fight.

Three rooms have a gate with a skull to a lair (`gates` in `lairs.ts`); the merge conflict waits at the very bottom. Each one beaten is worth a heart, and none is needed to see the portfolio.

An attack is a generator that yields once a tick (`moves` lists them for the stage), so it reads from top to bottom. The rules: `warn` marks where it will hit well before it does, the body winds up with it, and nothing hits without a mark or a wind-up. A stage ends at a mark on the health bar, with an animation (`shift`) in which nothing hurts. After its bigger attacks a boss is dazed and takes double damage. `Conflict` is not hurt by him at all, only by running into itself. `pnpm test:game` plays every boss through all of its stages.

In development `dig.trips.visit('bug')`, `'leak'` and `'daemon'` go to the lairs.

### The way out

Behind the merge conflict a door leads to the bay, a room beside the hall of the jobs (`bay` in `generate.ts`), where the big drill stands. `Ride` in `escape.ts` is all of it, one phase after the other: he climbs in, it starts, digs up wherever it is steered, overheats, steers itself to the surface next to the camp and flies on into space (`up`, `cruise`). There (`flying` and `ending` in `systems/voyage.ts`) the page shows the contact links beside it, until a booster tears off, it tumbles (`spin`) and blows up, and he drifts on in his suit until he is sent back down on a parachute. `bay.ts` paints the towers, tanks and crane of the bay and the arms that let go of the drill (`drawHold`), `ship.ts` draws the drill and its pieces, `space.ts` what it flies past; that has a height in the world, so it stays behind on the way down. Once the merge conflict is beaten another drill stands on a pad on the surface (`camp.pad`), and `begin(from, true)` starts it from there without any digging. The ride takes tiles out of the real map and keeps them in `cut`; `restore` puts them back when he lands, and nothing of it is saved. Whatever stands on a tile in `cut` is not drawn meanwhile. For a look at it in development set `dig.save.merged = true` and use `dig.trips.warp('core')`.

### Minigames

Using a machine, or its display in a hall, starts its game right there (the last room has the merge conflict instead). `Play` in `play.ts` goes through the phases: the machine turns into the game in a way of its own and back again in another (`ways` in `shifts.ts`; games with a chamber have `covers` instead, which hide the picture for a moment), the banner waits for a key, one go (`Match`), its end, and back. A lost game breaks down in a way of its own (`ends` in `wreck.ts`; a new game gets a line there, or it just blows up), and the words for it fall into the scene (`drawFate`). Where the hero starts high up, a lift takes him there and back (`rise`, `jack` and `caught` in `play.ts`); a game with a platform of its own sets `lift: true` and follows `Stage.up`. A game has 240 by 140 pixels to stand in, with the floor at y = 140, and gets directions, one button (Space, Enter, X, a click or a tap) and the pointer. Rules with `chamber` need more room: a hidden door opens next to the machine, and the game paints the whole picture behind it (`View` says how far that goes).

A won game throws a party with a thing of its own (`parties` in `party.ts`); `won` in the `Stage` counts the ticks since, for what the scene itself does then. Ends, parties and ways are all found by the game's `title`, so change it everywhere.

The hero is part of it: `hero` in a `Round` says where he is and what he does; without it he stands at `stand` and works a desk whose stick and button follow the keys (`drawDesk`). Hearts and commits in the corner show the game's lives and score.

The displays in the halls start the game of their room, but hackathon wins have games of their own in `plays-wins.ts` (`gameOf` in `systems/arcade.ts`). `stage.thud` jolts the picture when something heavy lands.

Every game can also play itself (`bot`). That is how `pnpm test:game` checks that all of them can be won and that doing nothing does not win. The songs are public domain; keep it that way.

The page has no `ClientRouter`, so leaving it is a full load and always ends the game.

## How to change it

**Add a job or project.** `pnpm test:game` fails until it has a region:

1. Add its id to a row of `strata` in `generate.ts`; rows go from top to bottom. The id is the job's `id` or the project's file name; if they differ, add it to `regionIds` in `log-book.ts`.
2. Add a `Region` with that id to `regions.ts`. `scene` paints the 640 by 256 back wall once (the floor is at y = 224): one or two things on each side of the machine and no more, or it is hard to see what can be stood on. `machine` is drawn every frame, standing on (0, 0), and may use about 200 by 130 pixels (and gets a line in `machines/noises.ts`); `state.run` is the time since it was last hit. It should loop without a jump, and nothing in it should appear out of nowhere.
3. Add a game for it to `plays` in `plays-b.ts`, and letters for its name to `styles` in `lettering.ts` if you like. Names of projects are lowercase, those of companies are not.

**Add a hackathon win.** Add its trophy to `state.ts`, an emblem to `halls.ts` and a game to `winPlays` in `plays-wins.ts`.

**Add a room.** Add it to `rooms.ts`; the legend and the rules that keep rooms reachable are at the top of the file.

**Change text.** Signs are in `regions.ts` and should stay at two short lines that are true according to `portfolio.toml` or the project's file. Log book text comes from those sources directly.

**Add a boss.** Extend `Boss` in a new file in `bosses/`, add its id to `lairs` in `generate.ts`, a line to `gates` and a scene in `lairs.ts`, and a case to `makeBoss`.

In development the running game is `window.dig`; `dig.trips.warp('owl')` goes to a region.

## Configuration

None.

## Dependencies

No packages. Two pixel fonts are in `src/assets/fonts/`, both under the SIL Open Font License 1.1:

- `dig-text.woff2`: a pixel redraw of Bitcount, sharp at multiples of 10px. It has only Latin letters and the symbols the game uses.
- `dig-head.woff2`: a subset of Jersey 10, sharp at multiples of 18.667px.

## Slow devices and connections

While the first picture is painted (`Title`) there is only the night sky; after a second and a half it says "Loading". A script in the head of `index.astro` sets `waking` on `<html>` for that, which hides the page and its scroll bar, and `DigGame` takes it away when the surface can fade in, all of it at once. The same script takes it away after ten seconds, and so does an error: then the page is the log book as text, under a strip of sky, as it is without JavaScript. Keep that way out, as a loader here once hung for ever on iPhones. The rest of the game loads after the surface; if Play is pressed sooner, the button says so and he starts when it is there.

- `src/lib/preload-islands.ts` adds a `modulepreload` for every module that a `client:load` island needs, its own first imports included, so the page, the island and the game are not fetched one after the other. A new dynamic import at the start of an island has to be added to `NEXT` there.
- `extras.ts` leaves the minigames and the bosses out of the first load. Use them through `extras`: they may not be there yet.
- `Terrain` paints a chunk tile by tile, only the parts that can be seen, and in small steps. `prepare` in `game.ts` paints the first picture like that before anything starts, so that the page still answers.
- `engine/screen.ts` looks at the time between pictures. Under 50 a second it draws as many pixels as should fit in that time; the browser stretches the rest. It keeps at least three for every pixel of the art unless that is far too slow, since with fewer nothing moves smoothly, and goes back up a step after four seconds without trouble. What it found is kept in `localStorage` under `dig-pixels`. Screens faster than 60 Hz only draw when the game has moved.
- Whatever falls to pieces is painted aside first (`aside` in `wreck.ts`). Those sheets only show the stage, at no more than three pixels for one of the art, and are painted again every third tick. Do not cut hundreds of pieces out of a canvas as big as the screen: a browser that paints with the graphics card hands all of it over again and again, and that takes most of a frame.
- `Pen.disc` takes discs from a sheet with all sizes of that color, once the color is asked for often: smoke would be thousands of rectangles in every picture. A sheet is never changed once something was drawn from it, as the browser then copies all of it.
- A teleport puts its streaks together on small canvases with one dot per pixel of the game (`smear` in `trips.ts`), and paints the screen once.
- Do not make new arrays, functions or canvases in what runs for every picture: the browser stops for a moment to clear them away. That is why `Pen.line`, `Pen.poly` and `Solid.blob` look the way they do.
- The font of the other pages is not preloaded here (`textFont` in `Head.astro`), and speculation rules fetch a page as soon as its link is pointed at.

### Measuring it

`pnpm perf` runs through all of it in the dev server and times every picture: the title, the rooms and their machines, teleports, halls, every game from its opening to its end and back, every stage of the bosses, the big drill, the shop, the map, the log book and the change to another page. It needs Playwright, which is not a dependency (`npm i -g playwright`).

```bash
pnpm dev                                   # in another terminal
pnpm perf "game mai-swe"                   # only what has this in its name
pnpm perf --cpu 4 --size 1366x768          # a slow processor
pnpm perf --gpu --ratio 2 --size 1512x900  # the way a graphics card gets it
pnpm perf --shard 1/3 --json a.json        # a third of it, for another machine
pnpm perf "boss bug" --count               # what is drawn, call by call
```

`p95` and `most` are milliseconds for one picture, 16.7 of them are 60 in a second. Without a graphics card `own` is the part that the page itself needs; it is all that counts with `--gpu`. Nothing else should run meanwhile.
