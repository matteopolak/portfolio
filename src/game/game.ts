/*
 * The game: one hero, one world, sixty steps a second. Drawing happens at a
 * low resolution and is scaled up by whole pixels. The page around it (log
 * book, links, touch buttons) talks to it through `Events` and `Game`.
 */
import { sound } from './engine/audio.ts';
import { NEAR } from './cast/actors.ts';
import { generate, type Place } from './world/generate.ts';
import { Pen } from './engine/pix.ts';
import { loadSprites, type Sprites } from './art/sprites.ts';
import { Surface } from './art/surface.ts';
import { unpack, type Events, type Save } from './state.ts';
import { Terrain } from './world/terrain.ts';
import { Between } from './engine/between.ts';
import type { Scene, Screen } from './engine/screen.ts';
import type { Title } from './title.ts';
import type { Frame } from './systems/system.ts';
import { Yard } from './systems/yard.ts';
import { Lighting } from './systems/lighting.ts';
import { Cave } from './systems/cave.ts';
import { Litter } from './systems/litter.ts';
import { Builder } from './systems/builder.ts';
import { Controls } from './systems/controls.ts';
import { Logbook } from './systems/logbook.ts';
import { Trips } from './systems/trips.ts';
import { Atlas } from './systems/atlas.ts';
import { Camera } from './systems/camera.ts';
import { Hero, makeBody } from './systems/hero.ts';
import { Combat } from './systems/combat.ts';
import { Friends } from './systems/friends.ts';
import { Stall } from './systems/stall.ts';
import { Arcade } from './systems/arcade.ts';
import { Hands } from './systems/hands.ts';
import { Voyage } from './systems/voyage.ts';
import { Tools } from './systems/tools.ts';
import { Hud } from './systems/hud.ts';

export class Game implements Scene {
  readonly save: Save;
  readonly sound = sound;
  /** Stops the clock, for when the log book is open. */
  paused = false;

  readonly screen: Screen;
  readonly events: Events;
  private readonly name: string;
  readonly calm: boolean;
  /** Of the screen, or of a small picture while he flies past everything. */
  g: CanvasRenderingContext2D;
  readonly pen: Pen;
  readonly art: Sprites;
  readonly surface: Surface;
  w = 0;
  h = 0;
  ticks = 0;
  /** The same in seconds, and in between two ticks while drawing. */
  get t() {
    return (this.ticks + this.ahead) / 60;
  }
  private ahead = 0;
  private readonly between = new Between();

  readonly me = makeBody();
  place?: Place;

  // Each looks after one side of it, see `System`.
  readonly cave = new Cave(this);
  readonly litter = new Litter(this);
  readonly builder = new Builder(this);
  readonly controls = new Controls(this);
  readonly logbook = new Logbook(this);
  readonly trips = new Trips(this);
  readonly atlas = new Atlas(this);
  readonly camera = new Camera(this);
  readonly hero = new Hero(this);
  readonly combat = new Combat(this);
  readonly friends = new Friends(this);
  readonly stall = new Stall(this);
  readonly arcade = new Arcade(this);
  readonly hands = new Hands(this);
  readonly voyage = new Voyage(this);
  readonly tools = new Tools(this);
  readonly hud = new Hud(this);
  readonly yard = new Yard(this);
  readonly lighting = new Lighting(this);

  constructor(
    screen: Screen,
    name: string,
    events: Events,
    save: Save,
    /** What is on the screen already, for this very cave. */
    title?: Title
  ) {
    this.screen = screen;
    this.events = events;
    this.name = name;
    this.save = save;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.g = screen.g;
    this.pen = screen.pen;
    this.art = loadSprites();
    this.atlas.known = unpack(save.known);
    this.ticks = title?.ticks ?? 0;
    this.surface = title?.surface ?? new Surface();
    this.cave.world = title?.world ?? generate(save.seed);
    this.cave.terrain = title?.terrain ?? new Terrain(this.cave.world);
    if (title) this.cave.terrain.complete();
    this.builder.build();
    this.resize();
    this.camera.snap();
  }

  /** Waits until the first picture is painted. */
  async prepare() {
    const { x, y } = this.camera.cam;
    this.cave.terrain.look({ x: x + this.w / 2, y: y + this.h / 2 });
    while (!this.cave.terrain.ready(x, y, this.w, this.h))
      await new Promise((done) => setTimeout(done, 5));
  }

  /** Ends it for good. */
  close() {
    this.sound.close();
  }

  /** Paints and loads what is needed next. */
  rest() {
    // On a trip, what is at the other end; what flies past is only rough.
    const { jump } = this.trips;
    const at = jump
      ? { x: jump.to.x, y: jump.to.y - this.h * 0.2 }
      : {
          x: this.camera.cam.x + this.w / 2,
          // What comes next on the ride is further up.
          y:
            this.camera.cam.y + this.h * (this.voyage.ride.aboard ? -0.4 : 0.5),
        };
    if (jump && !jump.path) {
      const from = this.camera.cam;
      const to = { x: jump.to.x - this.w / 2, y: jump.to.y - this.h * 0.7 };
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      // Only what is seen of the way.
      const u = Math.min(0.5, NEAR / (far || 1));
      const x = (to.x - from.x) * u;
      const y = (to.y - from.y) * u;
      const ends = [
        [from, { x: from.x + x, y: from.y + y }],
        [to, { x: to.x - x, y: to.y - y }],
      ] as const;
      this.cave.terrain.sketch(ends, this.w, this.h);
    }
    // Where he still is stays as sharp as it was.
    const { cam } = this.camera;
    const stay = jump && { x: cam.x + this.w / 2, y: cam.y + this.h / 2 };
    this.cave.terrain.look(at, stay);
    this.builder.chores.go(() => this.trips.jump?.to ?? this.me);
  }

  resize() {
    const { w, h } = this;
    this.w = this.screen.w;
    this.h = this.screen.h;
    // What is in the middle stays there.
    this.camera.cam.x += (w - this.w) / 2;
    this.camera.cam.y += (h - this.h) * (this.h > this.w ? 0.6 : 0.72);
    this.surface.resize(this.w, this.screen.view);
    this.lighting.darkness.resize(this.w, this.h);
  }

  /** Of the picture, in the game's own pixels. */
  get width() {
    return this.w;
  }

  step() {
    this.between.note(
      [this.me, this.camera.cam, this.friends.bot],
      this.combat.foes,
      this.friends.pets,
      this.litter.bits,
      this.combat.shots,
      this.cave.platforms,
      this.combat.fight && [this.combat.fight],
      ...(this.voyage.riding ? this.voyage.ride.movers : [])
    );
    this.ticks++;
    this.cave.tick();
    // Only one of them has a say in what he does.
    const { arcade, voyage, trips, logbook, stall, hero } = this;
    for (const lead of [arcade, voyage, trips, logbook, stall, hero])
      if (lead.lead()) break;
    this.hero.tick();
    this.combat.tick();
    this.litter.tick();
    this.trips.tick();
    this.friends.tick();
    this.voyage.tick();
    this.hands.tick();
    this.arcade.tick();
    this.controls.tick();
    this.yard.tick();
    this.hud.tick();
    this.atlas.tick();
    this.lighting.tick();
    this.camera.tick();
    if (this.ticks % 600 === 0) this.events.save(this.save);
  }

  draw(ahead: number) {
    // From here on the tick under way counts as not over yet.
    this.ahead = ahead - 1;
    this.between.draw(ahead, () => this.picture());
    this.ahead = 0;
    this.events.drawn?.();
  }

  /** From what is furthest away to what is closest. */
  private picture() {
    const { pen, screen, w, h, t } = this;
    if (this.arcade.play?.inside) {
      this.arcade.drawChamber(this.arcade.play);
      return this.hud.drawAbove(0, 0);
    }
    const { x, y } = this.camera.corner();
    const frame: Frame = {
      x,
      y,
      w,
      h,
      t,
      lights: [],
      seen: (px, py, m = 40) =>
        px > x - m && px < x + w + m && py > y - m && py < y + h + m,
      lost: (px, py) => this.voyage.gone(px, py),
    };
    const { fine } = pen;
    const small = this.trips.blurred;
    if (small) {
      this.g = pen.g = small;
      pen.fine = 1;
    }
    const { g } = this;
    g.fillStyle = '#0a070e';
    g.fillRect(0, 0, w, h);
    const still = this.calm ? 0 : t;
    this.surface.draw(pen, x, y, w, h, this.name, this.cave.ex, still);
    this.cave.terrain.draw(g, 'back', x, y, w, h);
    this.voyage.drawSky(frame);
    this.builder.drawWalls(frame);
    this.hands.drawMachines(frame);
    this.yard.drawCamp(frame);
    this.hands.drawExhibits(frame);
    this.arcade.draw(frame);
    this.trips.drawShrines(frame);
    this.cave.drawPools(frame);
    this.trips.drawBehind(frame);
    this.cave.terrain.draw(g, 'front', x, y, w, h);
    this.cave.drawCracks(frame);
    this.cave.drawPlatforms(frame);
    this.hands.drawProps(frame);
    this.combat.drawFoes(frame);
    this.voyage.draw(frame);
    this.friends.draw(frame);
    this.combat.drawFight(frame);
    this.hero.draw(frame);
    this.arcade.drawFront(frame);
    this.friends.drawHelper(frame);
    this.litter.draw(frame);
    this.combat.drawShots(frame);
    this.lighting.draw(frame);
    if (small) {
      this.g = pen.g = screen.g;
      pen.fine = fine;
      this.trips.drawBlur();
    }
    this.combat.fight?.drawMarks(pen, x, y, t);
    if (!this.voyage.riding) {
      this.tools.draw(frame);
      this.hero.drawMark(x, y);
    }
    this.hud.drawAbove(x, y);
  }
}
