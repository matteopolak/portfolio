/*
 * The game: one hero, one world, sixty steps a second. Drawing happens at a
 * low resolution and is scaled up by whole pixels. The page around it (log
 * book, links, touch buttons) talks to it through `Events` and `Game`.
 */
import {
  type Actor,
  DARK,
  DOOR,
  AGAIN,
  OPEN,
  PH,
  Play,
  PW,
  type Key,
  type Match,
  type View,
} from './play.ts';
import {
  aside,
  drawFate,
  drawWreck,
  fallOf,
  lossOf,
  stands,
  tidy,
  WRECKED,
} from './wreck.ts';
import { drawCover, drawShift } from './shifts.ts';
import { drawChart } from './chart.ts';
import { texture } from './textures.ts';
import { Sound } from './audio.ts';
import {
  APART,
  BOOK,
  drawBook,
  drawBot,
  drawJump,
  along,
  away,
  NEAR,
  tripOf,
  type Book,
  type Jump,
} from './actors.ts';
import type { Arena, Boss } from './bosses/index.ts';
import { extras, loadExtras } from './extras.ts';
import { bangs, drawParty } from './party.ts';
import { BANNER, drawBanner, type Banner } from './banner.ts';
import { drawBossBar, redEdge, skull } from './hud.ts';
import { isTool, items, pause, tools, wares, type Tool } from './items.ts';
import { backDoor, Ride } from './escape.ts';
import { drawGate, gates, wayBack } from './lairs.ts';
import { Market } from './market.ts';
import {
  drawPet,
  makePet,
  petHomes,
  petKinds,
  stepPet,
  stroke,
  type Pet,
  type PetKind,
  Trail,
} from './pets.ts';
import {
  drawShot,
  makeShot,
  stepShot,
  type Shot,
  drawBlob,
  drawThrown,
} from './shots.ts';
import { drawFoe, makeFoe, stepFoe, type Foe, type Ground } from './foes.ts';
import {
  at,
  caveAt,
  generate,
  isSolid,
  isRoom,
  lairs,
  MAP_H,
  MAP_W,
  placeAt,
  REGION_H,
  ROWS,
  SKY,
  strata,
  Tile,
  type HallKind,
  type Lair,
  type Place,
  type World,
} from './generate.ts';
import { Darkness, type Light } from './light.ts';
import {
  context,
  hash,
  makeCanvas,
  noise,
  Pen,
  rgb,
  T,
  type Rgb,
} from './pix.ts';
import {
  BEAT,
  drawPlatform,
  hot,
  makePlatforms,
  stepPlatform,
  type Platform,
} from './platforms.ts';
import { drawButton } from './buttons.ts';
import { ease, inside, makeOne } from './parts.ts';
import { regionById } from './regions.ts';
import { logos } from './logos.ts';
import { paintSign } from './signs.ts';
import { inks, loadSprites, type Sprites } from './sprites.ts';
import { camp, Surface } from './surface.ts';
import { drawDesk } from './props.ts';
import {
  fossils,
  MH,
  MW,
  newSave,
  pack,
  trophyNames,
  unpack,
  type Action,
  type Bit,
  type Events,
  type Machine,
  type Prop,
  type Room,
  type Save,
  type Shrine,
  type Wall,
} from './state.ts';
import { Terrain } from './terrain.ts';
import { Doll, drawJet, ROOM, type Pose } from './hero.ts';
import {
  drawExhibit,
  drawShrine,
  exhibits,
  hallColors,
  hallNames,
  hallOf,
  wayOut,
  type Exhibit,
} from './halls.ts';
import type { Fixture, Region } from './types.ts';

/** What comes off a shot where it hits. */
const SPARKS: Partial<Record<Shot['look'], string[]>> = {
  drop: ['#4ac8e8', '#a8f0ff'],
  egg: ['#b8d86a', '#e8f8a8'],
  beam: ['#8fffe0', '#ffffff'],
  chevron: ['#5ec26a', '#e23d3d'],
  letter: ['#fff4dc'],
};
/** What each animal is good for, as a thank you. */
const friends: Record<PetKind, string> = {
  dog: 'A friend! It digs up commits for you',
  cat: 'A friend! It pounces on creatures',
  rabbit: 'A friend! It hops along',
  duck: 'A friend! It listens to your bugs',
};

const playKey = (action: Action): Key | undefined =>
  ['run', 'read', 'throw', 'switch'].includes(action)
    ? undefined
    : action === 'jump' || action === 'dig' || action === 'use'
      ? 'go'
      : (action as Key);

/** Where the board starts in the picture of a sign, below its hooks. */
const boardTop = {
  wood: 9,
  screen: 8,
  neon: 6,
  paper: 2,
  stone: 4,
  stencil: 8,
};

/** On his feet again. */
/** Ticks to walk into a door, and for the view to close or open. */
const INTO = 26;
const SHUT = 18;
/** How long he reaches back before a throw, in ticks. */
const WIND = 7;
const still = {
  roll: 0,
  spin: 0,
  dive: '' as const,
  hang: 0,
  wall: 0,
  kick: 0,
  land: 0,
  duck: false,
};
const HALF = 4;
/** Ticks for which a picture of him in a dash stays. */
const GHOST = 18;
const TALL = 14;
/** The row of rooms from which on creatures are dangerous. */
const DANGER = 4;
const isLair = (kind: string): kind is Lair =>
  lairs.some((lair) => lair === kind);
const GROUND = SKY * T;
const CAN_JUMP = 6;

/** Where else a sign could go, the closest first. */
const NEARBY = Array.from({ length: 89 * 81 }, (_, i) => {
  const dx = (i % 81) * 4 - 160;
  const dy = Math.floor(i / 81) * 2 - 48;
  return [dx, dy, Math.abs(dx) * 1.2 + Math.abs(dy)] as const;
}).sort((a, b) => a[2] - b[2]);

export class Game {
  readonly save: Save;
  readonly sound = new Sound();
  touch = false;
  /** A controller is what was used last. */
  pad = false;
  /** A button or a finger is down at `cursor`, or was just now. */
  private digging = false;
  private poked = false;
  /** The tile, or just the direction, of the swing under way. */
  private mark?: { tx: number; ty: number } | 'air';
  /** The mouse, as a share of the picture, once it has moved. */
  cursor?: { x: number; y: number };
  /** The touch stick, up to 1 long, while it is held. */
  aim?: { x: number; y: number };
  /** Stops the clock, for when the log book is open. */
  paused = false;

  private readonly canvas: HTMLCanvasElement;
  private readonly events: Events;
  private readonly name: string;
  private readonly calm: boolean;
  private readonly g: CanvasRenderingContext2D;
  private readonly pen: Pen;
  private readonly art: Sprites;
  private readonly surface = new Surface();
  private readonly darkness = new Darkness();
  private world!: World;
  private terrain!: Terrain;
  private foes: Foe[] = [];
  private props: Prop[] = [];
  private walls: Wall[] = [];
  private machines: Machine[] = [];
  private shrines: Shrine[] = [];
  /** Where the hero was before he went to a hall. */
  private origin?: { x: number; y: number; facing: number };
  private platforms: Platform[] = [];
  private bits: Bit[] = [];
  private pools: { x: number; y: number; region: Region }[] = [];
  private cracks = new Map<number, number>();
  /** The big one he is up against. */
  private fight?: Boss;
  private shots: Shot[] = [];
  private pets: Pet[] = [];
  /** Where he went: his friends go the same way. */
  private readonly track = new Trail();
  /** Where the dangerous part starts, in pixels. */
  private brink = 0;
  private market?: Market;
  private core!: Place;
  private known = new Uint8Array(0);
  /** The last room there was a banner for, and when it was left. */
  private left?: { place: Place; at: number };
  private w = 0;
  private h = 0;

  private held = new Set<Action>();
  private pressed = new Set<Action>();
  private ticks = 0;
  private clock = 0;
  private last = 0;
  private frame = 0;

  private me = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    air: 0,
    wish: 0,
    climbing: false,
    /** Has let go of a ladder and is falling. */
    free: false,
    drop: 0,
    swing: 0,
    dir: [1, 0] as [number, number],
    hurt: 0,
    hp: 4,
    step: 0,
    dead: 0,
    shield: 0,
    /** Jumps left in the air, fuel for the jets, ticks of a dash. */
    jumps: 1,
    fuel: 0,
    dash: 0,
    dashed: false,
    /** Jumps that were left when he did. */
    kept: 0,
    /** Ticks after a jump off a ladder in which it is not grabbed again. */
    off: 0,
    /** Runs until the key is let go, after a double tap. */
    run: false,
    on: undefined as Platform | undefined,
    /** Ticks left of a roll. */
    roll: 0,
    /** How far he has turned over, in radians; 0 is upright. */
    spin: 0,
    /** Throws himself forward, or straight down once `hang` is over. */
    dive: '' as '' | 'dive' | 'slam',
    hang: 0,
    /** The side of a wall he slides down, and ticks he was thrown off one. */
    wall: 0,
    kick: 0,
    /** Ticks in which his knees give after a landing. */
    land: 0,
    duck: false,
    /** Ticks until he can roll again, and his tool is ready again. */
    tired: 0,
    wait: 0,
    /** Ticks for which the tool is in his hand, and where it points. */
    show: 0,
    point: 0,
    /** Ticks until what he throws leaves his hand, and since it did. */
    wind: 0,
    threw: 99,
    /** Ticks since it came back into his hand. */
    caught: 99,
    /** Ticks without a scratch. */
    well: 0,
  };
  private spawn = { x: 0, y: 0 };
  private blocks = 0;
  private place?: Place;
  /** The big drill behind the last door. */
  private ride!: Ride;
  /** What it has run into, and since when. */
  private readonly smashed = new Map<Machine, number>();
  /** On the way through a door. */
  private door?: {
    t: number;
    from: number;
    /** The middle of the door. */
    x: number;
    to: { x: number; y: number };
  };
  private banner?: Banner;
  private note?: { text: string; t: number };
  private hint = '';
  /** The machine here can be played again. */
  private game = false;
  private cam = { x: 0, y: 0 };
  /** What the camera follows: trails a few pixels behind the hero. */
  private focus = { x: 0, y: 0 };
  /** Where the camera has been scrolled to, if it left the hero. */
  private tour?: { x: number; y: number };
  private led = false;
  private ambient: [number, number, number] = [1, 1, 1];
  private shake = 0;
  private readonly flag = { up: 0, v: 0 };
  /** Where he was in a dash, fading. */
  private ghosts: {
    x: number;
    y: number;
    left: number;
    art: HTMLCanvasElement;
  }[] = [];
  /** Fading tint over the picture after a hit. */
  private tint = { left: 0, color: '' };
  private edge?: HTMLCanvasElement;
  /** The helper; `turn` goes from -1, looking left, to 1. */
  private bot = { x: 0, y: 0, vx: 0, vy: 0, turn: 1 };
  private readonly doll = new Doll();
  /** On the way through a teleporter, taken apart into pixels. */
  private jump?: Jump;

  constructor(
    canvas: HTMLCanvasElement,
    name: string,
    events: Events,
    save?: Partial<Save>,
    seed?: number
  ) {
    this.canvas = canvas;
    this.events = events;
    this.name = name;
    this.save = { ...newSave(), ...save };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.g = context(canvas, false, false);
    this.pen = new Pen(this.g);
    this.art = loadSprites();
    if (seed !== undefined) this.save.seed = seed;
    this.known = unpack(this.save.known);
    this.build(this.save.seed);
    this.resize();
    this.snap();
  }

  private build(seed: number) {
    this.world = generate(seed);
    this.terrain = new Terrain(this.world);
    const { world } = this;
    this.brink =
      Math.min(
        ...world.places
          .filter(({ id }) => strata.slice(DANGER).flat().includes(id))
          .map(({ y }) => y)
      ) * T;
    const pedestals = new Map<string, { x: number; y: number }[]>();
    for (const thing of world.things) {
      const region = this.region(thing.region);
      const x = thing.x * T + T / 2;
      const y = (thing.y + 1) * T;
      if (
        thing.kind === 'walk' ||
        thing.kind === 'fly' ||
        thing.kind === 'hop'
      ) {
        const kind = region[thing.kind]
          ? thing.kind
          : (['walk', 'hop', 'fly'] as const).find((k) => region[k]);
        const look = kind && region[kind];
        if (kind && look)
          this.foes.push(makeFoe(kind, look, x, y, y > this.brink));
      } else if (thing.kind === 'pedestal') {
        const list = pedestals.get(region.id) ?? [];
        list.push({ x, y });
        pedestals.set(region.id, list);
      } else if (thing.kind === 'sign') {
        const sign = region.signs[1];
        if (sign) this.hang(sign, region, x, y - 22, true);
      } else if (
        thing.kind === 'commit' ||
        thing.kind === 'chest' ||
        thing.kind === 'lamp'
      )
        this.props.push({ kind: thing.kind, x, y, region, done: false });
    }
    world.places.forEach((place, n) => {
      if (!isRoom(place)) return;
      const region = this.region(place.id);
      const x = place.machine * T;
      const y = place.floor * T;
      this.machines.push({
        place,
        region,
        x,
        y,
        since: 1e6,
        count: region.id === 'core' && this.save.merged ? 1 : 0,
        cooldown: 0,
        // On the side of the room's other half, past anything on show.
        pad: x + place.wide * 144,
      });
      this.hang(region.signs[0], region, x, (place.floor - 12) * T + 22);
      const spots = pedestals.get(region.id) ?? [];
      const things = [
        ...(region.item
          ? [{ kind: 'item' as const, what: region.item as string }]
          : []),
        ...(region.trophy
          ? [{ kind: 'trophy' as const, what: region.trophy }]
          : []),
      ];
      if (things.length > spots.length) spots.push({ x: x + 118, y });
      if (things.length > spots.length) spots.push({ x: x - 122, y });
      spots.forEach((spot, i) => {
        const { kind, what } = things[i] ?? {
          kind: 'fossil' as const,
          what: fossils[n % fossils.length],
        };
        const done =
          kind === 'item'
            ? this.save.items.includes(what as Fixture)
            : kind === 'trophy' && this.save.trophies.includes(what);
        this.props.push({ kind, what, region, x: spot.x, y: spot.y, done });
      });
    });
    for (const run of world.runs)
      this.platforms.push(...makePlatforms(run, this.region(run.region)));
    for (let y = 0; y < MAP_H; y++)
      for (let x = 0; x < MAP_W; x++)
        if (world.tiles[at(x, y)] === Tile.liquid) {
          const place = placeAt(world, x, y);
          const region = place && this.region(place.id);
          if (region?.liquid) this.pools.push({ x, y, region });
        }
    for (const kind of Object.keys(camp.shrines) as HallKind[])
      this.shrines.push(
        {
          kind,
          x: this.ex + camp.shrines[kind],
          y: GROUND,
          out: false,
          near: 0,
          turn: 0,
        },
        { kind, ...wayOut(kind), out: true, near: 0, turn: 0 }
      );
    for (const machine of this.machines) {
      const kind = hallOf(machine.region);
      if (!kind) continue;
      const kinds: HallKind[] =
        machine.region.trophy && kind !== 'wins' ? [kind, 'wins'] : [kind];
      for (const each of kinds) this.enshrine(each, machine);
    }
    this.core = world.places.find(({ id }) => id === 'core') as Place;
    const bay = world.places.find((place) => place.bay) as Place;
    this.ride = new Ride(bay.machine * T, bay.floor * T, this.ex + camp.pad);
    this.behind = { x: (bay.x + 8) * T, y: bay.floor * T };
    for (const lair of lairs) {
      const home = world.places.find((p) => p.lair === lair) as Place;
      this.shrines.push({
        kind: lair,
        ...wayBack(home),
        out: true,
        near: 0,
        turn: 0,
      });
      const machine = this.machines.find(
        ({ region }) => region.id === gates[lair].room
      );
      if (machine) this.enshrine(lair, machine);
    }
    for (const kind of petKinds) {
      const home = this.machines.find((m) => m.region.id === petHomes[kind]);
      const tame = this.save.pets.includes(kind);
      const side = home && Math.sign(home.pad - home.x);
      this.pets.push(
        makePet(
          kind,
          home
            ? home.pad + (side as number) * 30
            : this.ex + camp.pets[kind as 'dog'],
          home ? home.y : GROUND,
          tame
        )
      );
    }
    this.spawn = { x: this.ex + camp.start, y: GROUND };
    Object.assign(this.me, this.spawn, { hp: this.hearts });
    this.gather();
  }

  /** His friends are around him at once, next to each other on his floor. */
  private gather() {
    const { me } = this;
    this.track.clear();
    let n = 0;
    for (const pet of this.pets) {
      if (!pet.tame) continue;
      const off = [-20, 20, -38, 38][n++ % 4];
      const all = [0.25, 0.5, 0.75, 1].every(
        (u) => this.below(me.x + off * u, me.y) === me.y
      );
      Object.assign(pet, {
        x: me.x + (all ? off : off / 5),
        y: me.y,
        facing: -Math.sign(off),
        light: 0,
        next: -1,
        climb: false,
        air: false,
      });
    }
  }

  /** How much of his friends is there: they go along when he teleports. */
  private get company() {
    const { jump } = this;
    if (!jump || jump.stays) return 1;
    return ease(Math.abs(jump.t - APART) / (APART * 0.7));
  }

  /** Finds a shrine a free bit of floor near the teleporter. */
  private enshrine(kind: HallKind | Lair, machine: Machine) {
    const side = Math.sign(machine.pad - machine.x);
    const { y } = machine;
    const wide = isLair(kind) ? 14 : 8;
    const spots = [
      170, -134, -150, -170, 196, -196, 222, 248, -222, 274, 300, 326, -250,
    ].map((off) => ({ off, room: 1 }));
    // A gate must be somewhere: look everywhere, and then closer to things.
    if (isLair(kind))
      for (const room of [1, 0.6, 0])
        for (let off = 150; off < 460; off += 6)
          spots.push({ off, room }, { off: -off, room });
    for (const { off, room } of spots) {
      const x = machine.x + side * off;
      const free = [-wide, wide].every(
        (dx) =>
          isSolid(this.tile(x + dx, y + 4)) &&
          [6, 22, 38].every((up) => this.tile(x + dx, y - up) === Tile.air)
      );
      const near = (other: { x: number; y: number }, gap: number) =>
        Math.abs(other.x - x) < gap && Math.abs(other.y - y) < 24;
      if (
        !free ||
        this.props.some((prop) => near(prop, 20 * room)) ||
        this.shrines.some((shrine) => near(shrine, (wide + 16) * (room || 0.6)))
      )
        continue;
      this.shrines.push({ kind, x, y, out: false, near: 0, turn: 0 });
      return;
    }
  }

  /** The door on the other side of the last one. */
  private behind = { x: 0, y: 0 };

  private region(id: string) {
    return regionById.get(id) as Region;
  }

  /** The room at a tile, or the plain cave there. */
  private regionAt(tx: number, ty: number) {
    return this.region(placeAt(this.world, tx, ty)?.id ?? caveAt(ty));
  }

  /** Middle of the hole in the ground. */
  private get ex() {
    return (this.world.entrance + 1) * T;
  }

  /** Below this are only the halls. */
  private readonly under = (SKY + ROWS * REGION_H + 1) * T;

  private get hearts() {
    const { items: owned, beaten } = this.save;
    return (owned.includes('heart') ? 5 : 4) + beaten.length;
  }

  private has(item: Fixture) {
    return this.save.items.includes(item);
  }

  private hang(
    sign: Region['signs'][number],
    region: Region,
    x: number,
    y: number,
    /** Stays out of the way of the machine, unless it is the machine's own. */
    aside = false
  ) {
    const sprite = paintSign(
      sign,
      region.glow,
      aside ? undefined : logos[region.id]?.()
    );
    const { width, height } = sprite;
    const board = boardTop[sign.medium];
    const wantX = Math.round(x - width / 2);
    const wantY = Math.round(y - height / 2);
    // The edge of the rock is ragged, so stay well off the roof, and clear of
    // walls, ladders and platforms: take the nearest spot where it all fits.
    let spot: { x: number; y: number } | undefined;
    for (const [roof, side] of [
      [12, 6],
      [6, 1],
    ]) {
      // From near to far, so the first that fits is it.
      for (const [dx, dy] of NEARBY) {
        const l = wantX + dx;
        const t = wantY + dy;
        const box = [
          l - side,
          t + board - roof,
          l + width + side,
          t + height + 2,
        ] as const;
        if (
          !this.clear(...box, region.gimmick) ||
          (aside && this.taken(...box))
        )
          continue;
        spot = { x: l, y: t };
        break;
      }
      if (spot) break;
    }
    // A cramped room goes without rather than with half a sign.
    if (!spot) return;
    const { x: left, y: top } = spot;
    const ropes: Wall['ropes'] = [];
    if (sign.medium === 'wood' || sign.medium === 'screen')
      for (const rx of sign.medium === 'wood'
        ? [12, width - 13]
        : [width / 2 - 14, width / 2 + 11]) {
        let up = top + 2;
        while (up > top - 72 && this.tile(left + rx, up) === Tile.air) up -= 4;
        if (this.tile(left + rx, up) !== Tile.air)
          ropes.push({ x: Math.round(left + rx), y: up, h: top + 2 - up });
      }
    this.walls.push({ sprite, x: left, y: top, ropes, medium: sign.medium });
  }

  /** In front of a machine or its sign, or out of the region it belongs to. */
  private taken(x0: number, y0: number, x1: number, y1: number) {
    const place = placeAt(
      this.world,
      Math.floor((x0 + x1) / 2 / T),
      Math.floor((y0 + y1) / 2 / T)
    );
    return (
      !place ||
      x0 < place.x * T ||
      x1 > (place.x + place.w) * T ||
      y1 > (place.y + place.h - 2) * T ||
      (x1 > place.machine * T - 118 && x0 < place.machine * T + 118)
    );
  }

  /** Nothing but air, and no platform, in this box. */
  private clear(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gimmick?: Region['gimmick']
  ) {
    // Some platforms wander, and some hang far down.
    const [aside, over, under] =
      gimmick === 'columns'
        ? [4, 16, 64]
        : gimmick === 'carrier'
          ? [38, 8, 24]
          : [0, 0, 10];
    for (let y = y0; y < y1 + T; y += T)
      for (let x = x0; x < x1 + T; x += T)
        if (this.tile(Math.min(x, x1), Math.min(y, y1)) !== Tile.air)
          return false;
    return !this.world.runs.some(
      (run) =>
        run.x * T - aside < x1 &&
        (run.x + run.length) * T + aside > x0 &&
        run.y * T - over < y1 &&
        run.y * T + under > y0
    );
  }

  // --- The page's side ---------------------------------------------------

  /** Waits until the first picture is painted. */
  async prepare() {
    this.snap();
    const { x, y } = this.cam;
    this.terrain.look(x + this.w / 2, y + this.h / 2);
    while (!this.terrain.ready(x, y, this.w, this.h))
      await new Promise((done) => setTimeout(done, 5));
  }

  start() {
    this.last = performance.now();
    // One picture right away: a link to the log book pauses the game at once.
    this.step();
    this.draw();
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      const gap = (now - this.last) / 1000;
      const dt = Math.min(0.1, gap);
      this.last = now;
      if (this.paused) return;
      this.watch(gap);
      this.clock += dt;
      let steps = 0;
      while (this.clock >= 1 / 60 && steps++ < 6) {
        this.step();
        this.clock -= 1 / 60;
      }
      if (steps >= 6) this.clock = 0;
      // Fast screens ask more often than anything changes.
      if (!steps) return;
      this.refocus();
      this.draw();
      // On a trip, what is at the other end; what flies past is only rough.
      const { jump } = this;
      const at = jump
        ? { x: jump.to.x, y: jump.to.y - this.h * 0.2 }
        : {
            x: this.cam.x + this.w / 2,
            // What comes next on the ride is further up.
            y: this.cam.y + this.h * (this.ride.aboard ? -0.4 : 0.5),
          };
      if (jump && !jump.path) {
        const from = this.cam;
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
        this.terrain.sketch(ends, this.w, this.h);
      }
      this.terrain.look(at.x, at.y);
      this.prepareArt();
    };
    this.frame = requestAnimationFrame(loop);
    // The first pictures come first.
    setTimeout(() => void loadExtras(), 400);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.sound.close();
  }

  /** How near everything is: 1 is normal. `now` is on its way to `want`. */
  /** The picture without the zoom, in pixels of its own. */
  private readonly view = { w: 1, h: 1 };
  private readonly near = { want: 1, now: 1, size: 0, rest: 1 };

  /** How much of the screen's pixels are really drawn, from 0 to 1. */
  private sharp = 1;
  /**
   * How fast this device is: pictures drawn since the last look, the time that
   * took, and how many pixels a pixel of the art may be wide at the most.
   */
  private readonly pace = { n: 0, time: 0, slow: 0, finest: 99 };

  /** Draws fewer pixels where they take too long. Never goes back up. */
  private watch(dt: number) {
    const { pace } = this;
    // A single long one is something else: another tab, or a new room,
    // so it does not count for more than this.
    pace.time += Math.min(0.2, dt);
    pace.n++;
    if (pace.n < 40 && (pace.time < 1.2 || pace.n < 6)) return;
    // Under 28 pictures in a second, twice in a row. Phones that save power
    // only ask for 30, and are not slow.
    pace.slow = pace.time / pace.n > 1 / 28 ? pace.slow + 1 : 0;
    pace.n = pace.time = 0;
    if (pace.slow < 2 || pace.finest === 1) return;
    pace.slow = 0;
    pace.finest = this.pen.fine > 2 ? 2 : 1;
    this.resize();
  }

  /** Of the canvas on the page. Asking the page every time makes it lay out. */
  readonly box = { w: 1, h: 1 };

  /** How many screen pixels wide the art is without any zoom. */
  private get size() {
    const { w, h } = this.box;
    const ratio = window.devicePixelRatio || 1;
    return Math.max(
      1,
      Math.round(Math.sqrt((w * h * ratio * ratio) / (470 * 270)))
    );
  }

  get zoom() {
    return this.near.want;
  }
  /** A pinch. Once it is `over` the pixels of the art get whole again. */
  set zoom(by: number) {
    this.near.want = Math.max(0.6, Math.min(1.7, by));
  }
  settle() {
    this.near.want =
      Math.max(1, Math.round(this.near.want * this.size)) / this.size;
  }

  /** The picture gets a new size at every whole step, and is stretched between. */
  private refocus() {
    const { near, size } = this;
    // Games need the room they were made for.
    const want = this.play || this.soon ? 1 : near.want;
    const gap = want - near.now;
    if (!gap) return;
    near.now = Math.abs(gap) < 0.004 ? want : near.now + gap * 0.3;
    const scale = Math.max(1, Math.floor(near.now * size + 0.001));
    if (scale !== near.size) {
      const { w, h } = this;
      this.resize();
      this.cam.x += (w - this.w) / 2;
      this.cam.y += (h - this.h) * (this.h > this.w ? 0.6 : 0.72);
    }
    const rest = (near.now * size) / scale;
    near.rest = rest;
    this.canvas.style.transform = rest > 1.001 ? `scale(${rest})` : '';
    this.events.zoomed?.((scale * rest) / (window.devicePixelRatio || 1));
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const { box, canvas } = this;
    [box.w, box.h] = [canvas.clientWidth, canvas.clientHeight];
    const w = Math.max(1, Math.round(box.w * ratio));
    const h = Math.max(1, Math.round(box.h * ratio));
    const scale = Math.max(1, Math.floor(this.near.now * this.size + 0.001));
    // Zoomed, the text over it would not be readable with only one.
    const least = scale === this.size ? 1 : 2;
    const fine = Math.min(scale, Math.max(least, this.pace.finest));
    this.near.size = scale;
    this.sharp = fine / scale;
    this.w = Math.ceil(w / scale);
    this.h = Math.ceil(h / scale);
    // As many screen pixels as there are; the art is `scale` of them wide.
    // Slow devices draw fewer, and the page stretches them.
    this.canvas.width = this.w * fine;
    this.canvas.height = this.h * fine;
    this.g.setTransform(fine, 0, 0, fine, 0, 0);
    this.g.imageSmoothingEnabled = false;
    this.pen.fine = fine;
    // Hearts, signs and the shop stay as they are: `view` is their picture.
    this.view.w = Math.ceil(w / this.size);
    this.view.h = Math.ceil(h / this.size);
    this.surface.resize(this.w, this.view);
    this.darkness.resize(this.w, this.h);
    return this.size / ratio;
  }

  /** Of the picture, in the game's own pixels. */
  get width() {
    return this.w;
  }

  private tap = { action: '', at: -99 };

  /** What is really held down, also while a game or a trip takes the keys. */
  private readonly down = new Set<Action>();

  press(action: Action) {
    this.sound.wake();
    this.down.add(action);
    if (this.waiting) return this.begin();
    if (this.market) return this.trade(action);
    if (this.play) {
      const key = playKey(action);
      if (!key) return;
      this.keys.add(key);
      this.keysHit.add(key);
      return;
    }
    if (action === 'left' || action === 'right') {
      // Twice in a row runs, or dashes in the air.
      if (this.tap.action === action && this.ticks - this.tap.at < 18) {
        this.me.run = true;
        this.pressed.add('run');
      }
      this.tap = { action, at: this.ticks };
    }
    this.held.add(action);
    this.pressed.add(action);
    this.tour = undefined;
  }

  release(action: Action) {
    this.down.delete(action);
    const key = playKey(action);
    if (key) this.keys.delete(key);
    this.held.delete(action);
    if (action === 'left' || action === 'right') this.me.run = false;
  }

  /** Where the walking stick on a touch screen is, up to 1 long. */
  steer(x: number, y: number) {
    const ways = [
      ['left', -x, 0.35],
      ['right', x, 0.35],
      // Clearer pushes, or walking would grab every ladder.
      ['up', -y, 0.6],
      ['down', y, 0.6],
    ] as const;
    // Lets go a little later than it takes hold, so that it does not flutter.
    for (const [action, by, from] of ways)
      if (this.down.has(action) && by < from - 0.14) this.release(action);
    for (const [action, by, from] of ways)
      if (!this.down.has(action) && by > from) this.press(action);
    this.me.run = Math.hypot(x, y) > 0.92;
  }

  /** Digs at a place on the picture, in shares of it, until let go. */
  digAt(x: number, y: number, down: boolean) {
    this.sound.wake();
    this.cursor = { x, y };
    if (this.waiting) return;
    if (this.market) {
      if (down) this.browse(x, y);
      return;
    }
    this.digging = down;
    if (!down) return;
    this.poked = true;
    this.tour = undefined;
  }

  /** A short tap with a finger: starts what it points at, or digs once. */
  tapAt(x: number, y: number) {
    if (this.market) return this.browse(x, y);
    this.digAt(x, y, true);
    const at = {
      x: this.cam.x + x * this.w,
      y: this.cam.y + y * this.h,
    };
    const meant = (it?: { x: number; y: number }) =>
      it && Math.abs(at.x - it.x) < 126 && at.y < it.y + 6 && at.y > it.y - 160;
    const shown = this.exhibit();
    const machine = this.machines.find(
      (m) => Math.abs(this.me.x - m.x) < 112 && Math.abs(this.me.y - m.y) < 60
    );
    if (shown && meant(shown) && this.gameOf(shown.id)) this.show(shown);
    else if (machine && meant(machine)) this.crank(machine);
    else return;
    this.poked = false;
  }

  /** The first rock on the way to the pointer, if it is near enough. */
  private aimed() {
    const { cursor, me, cam } = this;
    if (!cursor) return;
    const from = { x: me.x, y: me.y - 9 };
    const to = { x: cam.x + cursor.x * this.w, y: cam.y + cursor.y * this.h };
    const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const way = { x: (to.x - from.x) / far, y: (to.y - from.y) / far };
    const reach = this.has('drill') ? 52 : 38;
    let rock: { tx: number; ty: number } | undefined;
    for (let d = 4; d <= Math.min(far, reach) && !rock; d += 2) {
      const [x, y] = [from.x + way.x * d, from.y + way.y * d];
      if (isSolid(this.tile(x, y)))
        rock = { tx: Math.floor(x / T), ty: Math.floor(y / T) };
    }
    return { to, way, rock };
  }

  /** The log book in his hands, and how far it is open, in ticks. */
  private book?: { id: string; t: number; way: number };

  /** Takes out the log book, which then opens on the page, at an entry. */
  read(id = '') {
    if (this.waiting) return this.events.log(id);
    if (this.riding) return this.events.log(id);
    if (this.book || this.jump || this.play || this.me.dead || this.market)
      return;
    const { me } = this;
    if (this.calm || me.climbing || me.air > 3) return this.events.log(id);
    this.releaseAll();
    this.tour = undefined;
    me.vx = me.vy = 0;
    Object.assign(me, still);
    this.book = { id, t: 0, way: 1 };
    this.sound.swing();
  }

  /** The page's book was closed: he closes his, and puts it away. */
  shut() {
    if (this.book) Object.assign(this.book, { t: BOOK + 4, way: -1.5 });
  }

  private stepBook(book: Book) {
    const { me } = this;
    me.vx = me.vy = 0;
    if (me.swing > 0) me.swing--;
    if (book.way > 0 && book.t >= BOOK) return;
    book.t += book.way;
    if (book.way > 0 && book.t >= BOOK) this.events.log(book.id);
    else if (book.t <= 0) this.book = undefined;
  }

  /** Where the book is on the picture, in shares of it. */
  get bookAt() {
    const { me, cam } = this;
    if (!this.book) return;
    return {
      x: (me.x + me.facing * 9 - cam.x) / this.w,
      y: (me.y - 13 - cam.y) / this.h,
    };
  }

  releaseAll() {
    this.digging = false;
    this.keys.clear();
    this.finger = false;
    this.held.clear();
  }

  /** A controller was plugged in, or used again. */
  welcome() {
    this.pad = true;
    this.say('Controller ready');
  }

  /** Scrolls the camera away from the hero, in game pixels. */
  scroll(dx: number, dy: number, guided: boolean) {
    if (this.jump || this.riding) return;
    // Only from the camp does it lead past the jobs; else it looks around.
    if (!this.tour) {
      this.tour = { x: this.cam.x + this.w / 2, y: this.cam.y + this.h / 2 };
      this.led = this.me.y <= GROUND;
    }
    const { tour } = this;
    tour.x += dx;
    tour.y = Math.max(
      GROUND - this.h * 0.2,
      Math.min((SKY + ROWS * REGION_H) * T - this.h * 0.4, tour.y + dy)
    );
    if (guided && this.led) {
      // Passes every job's machine on the way down.
      const stops = [
        { x: this.ex + 40, y: GROUND - 60 },
        ...strata.map(([id]) => {
          const { x, y } = this.machines.find(
            ({ region }) => region.id === id
          ) as Machine;
          return { x, y: y - 70 };
        }),
      ];
      const next = stops.findIndex(({ y }) => y > tour.y);
      const b = stops[next < 0 ? stops.length - 1 : next];
      const a = stops[Math.max(0, next < 0 ? stops.length - 1 : next - 1)];
      const u = b === a ? 0 : (tour.y - a.y) / (b.y - a.y);
      const v = Math.max(0, Math.min(1, (u - 0.25) * 2));
      tour.x = a.x + (b.x - a.x) * v * v * (3 - 2 * v);
    }
  }

  /** Puts the hero in front of a region's machine. */
  warp(id: string) {
    const machine = this.machines.find(({ region }) => region.id === id);
    if (!machine) return;
    const side = Math.sign(machine.pad - machine.x);
    this.spawn = { x: machine.pad, y: machine.y };
    this.arrive(-side);
  }

  /** Off to one of the halls of fame. */
  visit(kind: HallKind | Lair) {
    if (this.jump || this.riding) return;
    const { me } = this;
    this.market = undefined;
    if (!this.place?.hall && !this.place?.lair)
      this.origin = { x: me.x, y: me.y, facing: me.facing };
    const lair = this.world.places.find((p) => p.lair === kind);
    const { x, y } = lair ? wayBack(lair) : wayOut(kind as HallKind);
    this.spawn = { x: x + 24, y };
    this.arrive(1);
  }

  /** From a hall to where the hero came from. */
  private leave() {
    const { origin } = this;
    if (!origin) return this.home();
    this.spawn = { x: origin.x, y: origin.y };
    this.arrive(origin.facing);
  }

  /** Until the play button is pressed there is only the surface. */
  waiting = true;

  /** Puts the hero together, right where he starts. */
  begin() {
    if (!this.waiting) return;
    this.waiting = false;
    this.tour = undefined;
    this.releaseAll();
    const { x, y, facing } = this.me;
    this.jump = {
      t: APART,
      to: { x, y },
      facing,
      dots: this.apart(),
      trip: 0,
      gone: 0,
      vx: 0,
      vy: 0,
      stays: true,
    };
    this.sound.find();
  }

  /** Where the name in the sky ends, as shares of the picture. */
  get title() {
    const { surface, pen, w, h, cam } = this;
    return {
      x: (this.ex + camp.start - pen.snap(cam.x)) / w,
      y: (GROUND - pen.snap(cam.y) - surface.name().end) / h,
    };
  }

  /** The room he is in, and how many metres down; a tile is one. */
  get where() {
    const { place, me } = this;
    return {
      name: place ? this.region(place.id).name : '',
      deep: Math.max(0, Math.round((me.y - GROUND) / T)),
    };
  }

  /** Back to the camp. */
  home() {
    if (this.riding) return;
    const { me, ex } = this;
    if (this.waiting) return this.begin();
    if (this.play || (me.y <= GROUND && Math.abs(me.x - ex - camp.start) < 60))
      return;
    this.spawn = { x: this.ex + camp.start, y: GROUND };
    this.arrive(-1);
  }

  /** All of the hero's pixels, and when each of them goes. */
  private apart() {
    const canvas = makeCanvas(40, 40);
    const g = context(canvas);
    this.doll.draw(new Pen(g), 20, 34, {
      flip: this.me.facing < 0,
      spaced: this.place?.id === 'moonqwake',
    });
    const { data } = g.getImageData(0, 0, 40, 40);
    const dots: Jump['dots'] = [];
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++) {
        const i = (y * 40 + x) * 4;
        if (data[i + 3] > 100)
          dots.push({
            x: x - 20,
            y: y - 34,
            color: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
            // From the head down, a little unevenly.
            wait: ((y - 8) / 28) * 0.35 + hash(x, y) * 0.15,
            spin: (hash(x, y, 2) - 0.5) * 5,
          });
      }
    return dots;
  }

  /** Takes the hero apart here, to put him together again at `spawn`. */
  private arrive(facing: number) {
    if (this.jump || this.riding) return;
    this.tour = undefined;
    this.market = undefined;
    this.sound.find();
    this.jump = {
      // Nobody is there yet to be taken apart.
      t: this.waiting ? APART - 1 : 0,
      to: { ...this.spawn },
      facing,
      dots: this.apart(),
      trip: 0,
      gone: 0,
      vx: 0,
      vy: 0,
    };
    this.waiting = false;
  }

  private stepJump(jump: Jump) {
    const { me, cam } = this;
    me.vx = me.vy = 0;
    if (jump.path && jump.gone < jump.trip) {
      // The view follows the light that he is now, all the way there.
      jump.gone++;
      const { from, to, x, y } = jump.path;
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      const before = along(far, (jump.gone - 1) / jump.trip);
      const u = along(far, jump.gone / jump.trip);
      cam.x = from.x + (to.x - from.x) * u;
      cam.y = from.y + (to.y - from.y) * u;
      // Where the middle is left out, it looks no faster than just before.
      const v = Math.min(u - before, (NEAR * 0.075) / (far || 1));
      jump.vx = (to.x - from.x) * v;
      jump.vy = (to.y - from.y) * v;
      jump.light = {
        x: x + (me.x - x) * u,
        y: y + (me.y - 11 - y) * u - Math.sin(u * Math.PI) * 26,
      };
      if (this.ticks % 2)
        this.burst(jump.light.x, jump.light.y, 1, ['#8fffe0', '#fff4dc'], 1);
      return;
    }
    jump.light = undefined;
    if (++jump.t === APART) {
      this.burst(me.x, me.y - 10, 10, ['#8fffe0', '#fff4dc'], 2);
      const from = { ...cam };
      const { x, y } = me;
      Object.assign(me, jump.to, {
        facing: jump.facing,
        dead: 0,
        hp: Math.max(1, me.hp),
        hurt: 0,
        swing: 0,
        climbing: false,
        on: undefined,
        ...still,
      });
      this.place = undefined;
      this.fight = undefined;
      this.shots = [];
      this.snap();
      this.gather();
      if (!this.calm) {
        const to = { ...cam };
        const far = Math.hypot(to.x - from.x, to.y - from.y);
        jump.path = { from, to, x, y: y - 11 };
        jump.trip = tripOf(far);
        Object.assign(cam, from);
      }
    }
    if (jump.t < APART * 2) return;
    this.jump = undefined;
    this.sound.land();
    this.burst(me.x, me.y - 8, 14, ['#8fffe0', '#fff4dc'], 2);
  }

  /**
   * Draws every machine and display once where nobody sees it, one at a time:
   * some of what they need is made the first time they are drawn.
   */
  private readonly warming = this.warm();
  private *warm() {
    const pen = new Pen(context(makeCanvas(1, 1)));
    for (const { region } of this.machines)
      yield region.machine(pen, {
        t: 0,
        run: 1e6,
        count: 1,
        beat: 0,
        dx: 0,
        dy: 0,
      });
    for (const kind of Object.keys(exhibits) as HallKind[])
      for (const e of exhibits[kind])
        yield drawExhibit(pen, kind, e, 0, 0, 0, false, 0);
  }

  /** Art is made when it is first drawn. This makes some of it ahead of time. */
  private prepareArt() {
    const until = performance.now() + 2;
    while (performance.now() < until)
      if (!makeOne()) {
        if (this.ticks % 8 === 0 && !this.play) this.warming.next();
        return;
      }
  }

  private get away() {
    return away(this.jump);
  }

  /** How many rows of tiles the map shows: down to just under the last room. */
  private get mapRows() {
    return this.core.y + this.core.h + 4 - (SKY - 6);
  }

  /** Every room, and where the hero is, as shares of the map. */
  map() {
    const high = this.mapRows * T;
    const top = GROUND - 6 * T;
    const wide = MAP_W * T;
    return {
      ratio: wide / high,
      rooms: this.world.places.filter(isRoom).map((place): Room => ({
        id: place.id,
        name: this.region(place.id).name,
        x: (place.x * T) / wide,
        y: (place.y * T - top) / high,
        w: (place.w * T) / wide,
        h: (place.h * T) / high,
        seen: this.save.seen.includes(place.id),
        run:
          place.id === 'core'
            ? this.save.merged
            : this.save.run.includes(place.id),
        here: this.place === place,
      })),
      hall: this.place?.hall,
      home: this.ex / wide,
      ground: (GROUND - top) / high,
      x: this.me.x / wide,
      y: (this.me.y - 8 - top) / high,
    };
  }

  /** Paints the whole cave: what is known in colour, the rest dimmed. */
  drawMap(canvas: HTMLCanvasElement) {
    drawChart(canvas, {
      world: this.world,
      rows: this.mapRows,
      known: (x, y) => {
        const i = (y >> 1) * MW + (x >> 1);
        return ((this.known[i >> 3] >> (i & 7)) & 1) === 1;
      },
      seen: (id) => this.save.seen.includes(id),
      region: (id) => this.region(id),
      machines: this.machines,
      tile: T,
    });
  }

  /** Uncovers the cave around the hero. */
  private look() {
    const cx = Math.floor(this.me.x / T / 2);
    const cy = Math.floor((this.me.y - 8) / T / 2);
    let fresh = false;
    const [wide, high] = this.has('lamp') ? [11, 8] : [6, 4];
    for (let dy = -high; dy <= high; dy++)
      for (let dx = -wide; dx <= wide; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if ((dx / wide) ** 2 + (dy / high) ** 2 > 1.1) continue;
        if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        const i = y * MW + x;
        if ((this.known[i >> 3] >> (i & 7)) & 1) continue;
        this.known[i >> 3] |= 1 << (i & 7);
        fresh = true;
      }
    if (fresh) this.save.known = pack(this.known);
  }

  private snap() {
    this.focus = { x: this.me.x, y: this.me.y };
    const target = this.target();
    this.cam.x = target.x;
    this.cam.y = target.y;
    // The helper comes in from the side.
    const side = this.me.facing < 0 ? 1 : -1;
    this.bot = {
      x: this.me.x + side * (this.w / 2 + 20),
      y: this.me.y - 60,
      vx: -side * 2,
      vy: 0,
      turn: -side,
    };
  }

  // --- The world's side --------------------------------------------------

  private tile(px: number, py: number): number {
    const x = Math.floor(px / T);
    const y = Math.floor(py / T);
    if (y < 0) return Tile.air;
    if (x < 0 || x >= MAP_W || y >= MAP_H) return Tile.bedrock;
    return this.world.tiles[at(x, y)];
  }

  private readonly ground: Ground = {
    solid: (x, y) => isSolid(this.tile(x, y)),
    floor: (x, y) =>
      isSolid(this.tile(x, y)) ||
      (this.tile(x, y) === Tile.ledge && ((y % T) + T) % T < 6),
  };

  private setTile(x: number, y: number, tile: number) {
    this.world.tiles[at(x, y)] = tile;
    this.terrain.touch(x, y);
  }

  private burst(
    x: number,
    y: number,
    count: number,
    colors: readonly string[],
    speed = 1.6
  ) {
    for (let i = 0; i < count; i++)
      this.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * speed * 2,
        vy: -Math.random() * speed * 1.6,
        life: 24 + Math.random() * 20,
        color: colors[i % colors.length],
        size: 1 + Math.floor(Math.random() * 2.5),
        value: 0,
        ghost: true,
      });
  }

  private drop(
    x: number,
    y: number,
    count: number,
    look?: { glyphs: readonly string[]; color: string }
  ) {
    for (let i = 0; i < count; i++)
      this.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.6,
        vy: -2.4 - Math.random() * 2.4,
        life: 1500,
        color: look?.color ?? '#5ec26a',
        size: 5,
        value: 1,
        ghost: false,
        text: look?.glyphs[i % look.glyphs.length],
      });
  }

  private earn(count: number) {
    this.save.commits += count;
    this.events.save(this.save);
  }

  say(text: string) {
    this.note = { text, t: 0 };
  }

  private dig(tx: number, ty: number, power = 1): boolean {
    if (tx < 0 || tx >= MAP_W || ty < SKY || ty >= MAP_H) return false;
    const tile = this.world.tiles[at(tx, ty)];
    if (!isSolid(tile)) return false;
    const cx = tx * T + T / 2;
    const cy = ty * T + T / 2;
    const region = this.regionAt(tx, ty);
    if (tile === Tile.bedrock) {
      this.sound.clink();
      this.burst(cx, cy, 3, ['#fff4dc']);
      return true;
    }
    const key = at(tx, ty);
    const hits =
      (this.cracks.get(key) ?? 0) + power + (this.has('drill') ? 1 : 0);
    this.burst(cx, cy, 5, region.rock.slice(1));
    this.sound.dig();
    if (hits < (tile === Tile.plank ? 1 : 2)) {
      this.cracks.set(key, hits);
      return true;
    }
    this.cracks.delete(key);
    this.setTile(tx, ty, Tile.air);
    this.burst(cx, cy, 9, region.rock.slice(1), 2.2);
    if (tile === Tile.ore) this.drop(cx, cy, 3);
    if (tile === Tile.plank || region.build)
      this.blocks = Math.min(20, this.blocks + 1);
    return true;
  }

  private explode(x: number, y: number) {
    this.sound.boom();
    if (!this.calm) this.shake = 14;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (dx * dx + dy * dy < 6)
          this.dig(Math.floor(x / T) + dx, Math.floor((y - 6) / T) + dy, 2);
    this.burst(x, y - 8, 30, ['#fff4dc', '#ffc93d', '#f07f2e', '#8d93a6'], 3.4);
    if (Math.hypot(this.me.x - x, this.me.y - y) < 42) this.hurt(x);
  }

  private hurt(from: number) {
    const { me } = this;
    if (me.hurt > 0 || me.dead || this.jump || this.play || this.book) return;
    if (this.market || this.riding || this.door) return;
    me.well = 0;
    me.hurt = 80;
    me.vx = me.x < from ? -2.6 : 2.6;
    me.vy = -2.8;
    me.climbing = false;
    Object.assign(me, still);
    if (this.has('shield') && me.shield <= 0) {
      me.shield = 600;
      this.sound.clink();
      this.tint = { left: 24, color: '#5a9af0' };
      this.burst(me.x, me.y - 8, 10, ['#3568c8', '#ffc93d', '#fff4dc']);
      return;
    }
    this.sound.hurt();
    this.tint = { left: 32, color: '#e0202c' };
    if (!this.calm) this.shake = 6;
    // Up here nothing can take the last one.
    if (!this.danger && me.hp <= 1) return;
    if (--me.hp > 0) return;
    me.dead = 1;
    const lost = Math.min(12, Math.floor(this.save.commits / 5));
    this.earn(-lost);
    this.burst(me.x, me.y - 8, lost + 6, ['#5ec26a', '#2e7d4f'], 3);
  }

  /** Where creatures bite. */
  private get danger() {
    return (
      this.me.y > this.brink &&
      !this.place?.hall &&
      !this.place?.bay &&
      !this.riding
    );
  }

  private blocked(x: number, y: number) {
    for (const px of [x - HALF, x + HALF - 0.01])
      for (const py of [y - 0.01, y - TALL / 2, y - TALL])
        if (isSolid(this.tile(px, py))) return true;
    return false;
  }

  private onLadder(y = this.me.y - 5) {
    return this.tile(this.me.x, y) === Tile.ladder;
  }

  private step() {
    this.ticks++;
    const t = this.ticks / 60;
    const { me } = this;
    for (const p of this.platforms)
      stepPlatform(p, this.platforms, {
        t,
        x: me.x,
        y: me.y,
        facing: me.facing,
      });
    if (!this.riding) this.ride.land();
    if (this.play) this.stepPlay(this.play);
    else if (this.riding) this.stepRide(this.ride);
    else if (this.door) this.stepDoor(this.door);
    else if (this.jump) this.stepJump(this.jump);
    else if (this.book) this.stepBook(this.book);
    else if (this.market) this.stepMarket(this.market);
    else if (!this.waiting) this.stepHero(t);
    const { acting, book } = this;
    this.doll.step(
      this.riding
        ? this.ride.pose
        : acting
          ? acting.pose
          : book
            ? 'stand'
            : this.pose(),
      acting ? acting.step : me.climbing || this.riding ? me.y : me.step,
      t,
      this.riding
        ? this.ride.reach
        : book
          ? 1.2
          : me.swing > 2
            ? 2.6 - this.swinging
            : this.throwing !== undefined
              ? this.throwing
              : this.desk &&
                  acting?.pose === 'stand' &&
                  (this.play?.shown ?? 0) > 0.9
                ? 1.05 + this.desk.y * 0.12 - this.desk.go * 0.3
                : undefined
    );
    if (!this.market) {
      this.stepFoes();
      this.stepShots();
      this.stepFight();
    }
    this.stepBits();
    this.stepShrines();
    this.stepPets();
    for (const machine of this.machines) {
      machine.since += 1 / 60;
      if (machine.cooldown > 0) machine.cooldown--;
    }
    if (this.soon && --this.soon.left <= 0) {
      const { id, at } = this.soon;
      this.soon = undefined;
      if (!me.dead && !this.jump) this.openPlay(id, at);
    }
    this.pressed.clear();
    // The flag of the mailbox flicks up for him, and swings a little.
    const { flag, me: who } = this;
    const by =
      Math.abs(who.x - this.ex - camp.mail) < 16 &&
      Math.abs(who.y - GROUND) < 40 &&
      !this.waiting;
    if (by) flag.v = (flag.v + (1 - flag.up) * 0.09) * 0.84;
    // Then tips over, falls faster and faster, and bounces on its stop.
    else if (flag.up > 0 || flag.v > 0)
      flag.v -= 0.003 + 0.011 * Math.max(0, Math.min(1, 1.1 - flag.up));
    flag.up += flag.v;
    if (flag.up < 0) {
      const again = flag.v < -0.035;
      Object.assign(flag, { up: 0, v: again ? -flag.v * 0.52 : 0 });
    }
    for (const ghost of this.ghosts) ghost.left--;
    this.ghosts = this.ghosts.filter(({ left }) => left > 0);
    if (this.shake > 0) this.shake--;
    if (this.tint.left > 0) this.tint.left--;
    if (this.banner && ++this.banner.t > BANNER) this.banner = undefined;
    // The rules hang there until the first key.
    if (this.banner && this.play?.phase === 'ready')
      this.banner.t = Math.min(60, this.banner.t);
    if (this.note && ++this.note.t > 170) this.note = undefined;

    const place = placeAt(this.world, me.x / T, me.y / T - 0.5);
    if (place !== this.place && !this.away && !this.riding) this.enter(place);
    if (this.ticks % 12 === 0 && !this.riding) this.look();
    if (this.ticks % 600 === 0) this.events.save(this.save);
    const region = this.region(this.place?.id ?? 'mai-swe');
    if (this.place && region.quakes) {
      const u = this.ticks % 900;
      if (u < 80) {
        if (!this.calm) this.shake = 3;
        if (u % 9 === 0) this.quake();
      }
    }
    const eye = this.tour ?? { x: me.x, y: me.y - 8 };
    const dark: Rgb =
      eye.y < GROUND
        ? [0.8, 0.75, 0.8]
        : this.regionAt(eye.x / T, eye.y / T).dark;
    for (let i = 0; i < 3; i++)
      this.ambient[i] += (dark[i] - this.ambient[i]) * 0.04;

    if (this.away) return;
    if (this.riding) {
      const { x, y, down, aside } = this.ride.focus;
      // Room for the text: beside it, or over it on a phone held upright.
      const wide = this.w > this.h * 1.15;
      const part = aside && wide ? 0.25 : 0.5;
      const at = aside && !wide ? 0.68 : down;
      // Starts to move aside as softly as it stops.
      this.leaning += ((part - this.lean) * 0.03 - this.leaning) * 0.08;
      this.lean += this.leaning;
      const left = Math.max(
        0,
        Math.min(MAP_W * T - this.w, x - this.w * this.lean)
      );
      this.cam.y += this.ride.pace;
      const u = this.ride.grip;
      this.cam.x += (left - this.cam.x) * (0.06 + 0.1 * u);
      this.cam.y += (y - this.h * at - this.cam.y) * (0.05 + 0.15 * u);
      return;
    }
    const target = this.target();
    const slow = this.play ? 0.1 : 1;
    // Tight sideways, or it would still drift one way after turning around.
    this.cam.x +=
      (target.x - this.cam.x) *
      (this.tour ? 0.18 : this.fight ? 0.07 : 0.25 * Math.max(slow, 0.4));
    this.cam.y += (target.y - this.cam.y) * (this.tour ? 0.18 : 0.12);
  }

  /** Where across the picture the ride is, and how fast that changes. */
  private lean = 0.5;
  private leaning = 0;
  private target() {
    const { me, focus, tour, w, h } = this;
    // Only follows once the hero has walked or jumped a little way, and never
    // looks ahead: the picture must not move before the hero does.
    focus.x = Math.max(me.x - 10, Math.min(me.x + 10, focus.x));
    // Riding up and down in place should not rock the whole picture.
    const slack = me.on?.kind === 'columns' ? 28 : 8;
    focus.y = Math.max(me.y - slack, Math.min(me.y + slack, focus.y));
    const { play, fight } = this;
    let mid = play ? play.at.x : tour ? tour.x : focus.x;
    if (fight && !play && !tour) {
      // Both of them in the picture, and only the big one while it shows off.
      const alone = fight.state !== 'fight';
      const far = fight.x - me.x;
      const most = w * 0.3;
      mid =
        me.x + (alone ? far * 0.8 : Math.max(-most, Math.min(most, far * 0.5)));
    }
    const x = mid - w / 2;
    // On phones the buttons take the bottom, so look a little lower there. The
    // view shifts bit by bit on the way down from the surface.
    const deep = Math.max(0, Math.min(1, (focus.y - GROUND) / 160));
    const share = h > w ? 0.62 : 0.76;
    const high =
      this.place?.hall || this.fight || this.place?.lair || this.place?.bay
        ? h > w
          ? 0.6
          : 0.8
        : 0.56;
    const y = play
      ? play.at.y - h * this.low
      : tour
        ? tour.y - h / 2
        : focus.y - h * (share + (high - share) * deep);
    const left = Math.max(0, Math.min(MAP_W * T - w, x));
    // A hall is all there is while in it.
    const place =
      me.y > this.under
        ? placeAt(this.world, me.x / T, me.y / T - 0.5)
        : undefined;
    if (place) {
      const top = place.y * T;
      const spare = place.h * T - h;
      const room = place.w * T - w;
      return {
        x:
          room < 0
            ? place.x * T + room / 2
            : Math.max(place.x * T, Math.min(place.x * T + room, x)),
        y:
          top + (spare < 0 ? spare / 2 : Math.max(0, Math.min(spare, y - top))),
      };
    }
    return {
      x: left,
      y: Math.min((SKY + ROWS * REGION_H) * T - h * 0.9, y),
    };
  }

  private enter(place?: Place) {
    const guarded =
      place && (place.lair || (place.id === 'core' && !this.save.merged));
    // Whoever lives there is not here yet: asks again with the next tick.
    if (guarded && !extras.bosses) return void loadExtras();
    if (this.place) this.left = { place: this.place, at: this.ticks };
    this.place = place;
    this.fight = undefined;
    if (!place) return;
    const ring = {
      left: (place.x + (place.lair ? 3 : 1)) * T,
      right: (place.x + place.w - (place.lair ? 3 : 1)) * T,
      top: (place.floor - 12) * T,
      floor: place.floor * T,
    };
    if (guarded)
      this.fight = extras.bosses?.makeBoss(place.lair ?? 'core', ring);
    if (this.fight) {
      // It brings its name along itself.
      this.fight.wake();
      this.banner = undefined;
      this.sound.roar();
      if (place.lair) return;
    }
    // Only stepped out for a moment.
    if (this.left?.place === place && this.ticks - this.left.at < 900) return;
    const region = this.region(place.id);
    if (!this.fight)
      this.banner = {
        id: place.hall ? undefined : region.id,
        title: region.name,
        line: region.line,
        cloth: region.cloth,
        t: 0,
      };
    if (!this.fight) this.sound.banner();
    if (place.hall || place.bay) return;
    if (!this.save.seen.includes(region.id)) {
      this.save.seen.push(region.id);
      this.earn(2);
    }
  }

  private quake() {
    const { me } = this;
    const x = me.x + (Math.random() - 0.5) * 180;
    let y = me.y - 20;
    while (y > me.y - 200 && !isSolid(this.tile(x, y))) y -= 8;
    this.bits.push({
      x,
      y: y + 12,
      vx: 0,
      vy: 0.4,
      life: 400,
      color: '#8c91ab',
      size: 6,
      value: 0,
      ghost: false,
      hurts: true,
    });
  }

  private stepHero(t: number) {
    const { me, held, pressed } = this;
    if (me.dead) {
      if (++me.dead > 70) {
        Object.assign(me, this.spawn, {
          dead: 0,
          hp: this.hearts,
          vx: 0,
          vy: 0,
          hurt: 60,
          climbing: false,
          on: undefined,
          ...still,
        });
        this.shots = [];
        this.fight?.sleep();
        this.fight?.wake();
        this.snap();
      }
      return;
    }
    if (me.hurt > 0) me.hurt--;
    if (me.shield > 0) me.shield--;
    if (me.drop > 0) me.drop--;
    if (me.off > 0) me.off--;
    if (me.tired > 0) me.tired--;
    if (me.wait > 0) me.wait--;
    if (me.show > 0) me.show--;
    me.threw++;
    me.caught++;
    if (me.wind > 0 && --me.wind === 0) this.letGo();
    // Hearts grow back where it is safe.
    if (++me.well > 420 && me.hp < this.hearts && !this.danger) {
      me.well = 180;
      me.hp++;
      this.sound.commit();
      this.burst(me.x, me.y - 16, 6, ['#ff6a88', '#fff4dc'], 1.2);
    }
    me.wish = pressed.has('jump') ? CAN_JUMP : me.wish - 1;
    const region = this.place ? this.region(this.place.id) : undefined;
    const pull = region?.gravity ?? 1;
    const swimming =
      this.tile(me.x, me.y - 6) === Tile.liquid && region?.liquid === 'water';
    const gravity = 0.27 * pull * (swimming ? 0.35 : 1);
    const stunned = me.hurt > 62;

    // Carried along.
    if (me.on) {
      const { dx, dy, belt } = me.on;
      if (!me.on.on) me.on = undefined;
      else {
        if (!this.blocked(me.x + dx + belt, me.y)) me.x += dx + belt;
        if (!this.blocked(me.x, me.y + dy)) me.y += dy;
      }
    }

    const way = stunned
      ? 0
      : me.kick > 0
        ? Math.sign(me.vx)
        : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    // With the mouse he can walk one way and dig the other way.
    const aside = me.swing > 0 && me.dash === 0 && this.mark ? me.dir[0] : 0;
    if (aside || way) me.facing = aside || way;
    const run = held.has('run') || me.run;
    const top = swimming ? 1.1 : run && !me.climbing ? 2.9 : 1.85;
    this.tumble(way, swimming, stunned);
    // Going faster than he runs, he keeps most of it.
    const fastest = way * me.vx > top;
    if (!me.roll && !me.dive)
      me.vx +=
        (way * top - me.vx) *
        (stunned
          ? 0.03
          : fastest
            ? me.air
              ? 0.02
              : 0.09
            : me.air > 0 && !me.climbing
              ? 0.15
              : 0.24);
    if (me.air === 0 && way * me.vx < -1.2 && this.ticks % 3 === 0)
      this.burst(me.x + way * 4, me.y, 1, ['#d7dbe6', '#a8a2b4'], 0.7);
    if (Math.abs(me.vx) < 0.04) me.vx = 0;

    if (
      pressed.has('run') &&
      this.has('dash') &&
      me.air > 2 &&
      !me.dashed &&
      !me.climbing &&
      !stunned
    ) {
      me.dashed = true;
      me.dash = 10;
      me.kept = me.jumps;
      me.spin = me.roll = 0;
      me.dive = '';
      if (way) me.facing = way;
      this.sound.swing();
      this.burst(me.x, me.y - 8, 8, ['#8fffe0', '#fff4dc'], 1.4);
    }
    if (me.dash > 0) {
      // Leaves pictures of himself behind.
      if (me.dash % 3 === 1 && !this.calm)
        this.ghosts.push({
          x: me.x,
          y: me.y,
          left: GHOST,
          art: this.doll.silhouette(this.pen.fine, me.facing < 0, '#5ce0d0'),
        });
      me.dash--;
      me.vx = me.facing * 5.2;
      me.vy = 0;
      if (me.dash === 0) me.vx = me.facing * 2.4;
      else if (me.dash % 2)
        this.burst(me.x - me.facing * 6, me.y - 9, 1, ['#8fffe0'], 0.4);
    }

    const upDown = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    if (
      !me.climbing &&
      !stunned &&
      me.off === 0 &&
      // After letting go only `up` catches a rung again.
      (me.free ? upDown < 0 : upDown) &&
      (this.onLadder() || (upDown > 0 && this.onLadder(me.y + 3)))
    ) {
      me.climbing = true;
      Object.assign(me, { roll: 0, spin: 0, dive: '', on: undefined });
      if (me.free) this.sound.clink();
      me.free = false;
    }
    if (me.air === 0) me.free = false;
    if (me.climbing) {
      if (!this.onLadder() && !this.onLadder(me.y + 3)) me.climbing = false;
      else {
        me.vy = upDown * (run ? 2.6 : 1.45);
        me.vx = 0;
        // Holds on to the middle; left and right only step off.
        me.x += (Math.floor(me.x / T) * T + T / 2 - me.x) * 0.35;
        const aside =
          (pressed.has('left') || pressed.has('right') || !upDown) && way;
        if (aside && !this.blocked(me.x + way * 9, me.y - 4)) {
          me.climbing = false;
          me.off = 16;
          me.vx = way * 2.2;
          me.vy = -2.6;
          me.air = CAN_JUMP;
        } else if (
          upDown < 0 &&
          !this.onLadder(me.y - 4) &&
          !this.blocked(me.x, Math.floor((me.y - 1) / T) * T)
        ) {
          // Up the last rung, and onto the floor there.
          me.y = Math.floor((me.y - 1) / T) * T;
          me.climbing = false;
          me.vy = 0;
        }
      }
    }
    if (me.climbing && me.wish > 0 && upDown > 0) {
      // Lets go, and drops down the shaft.
      Object.assign(me, { climbing: false, free: true, wish: 0, vy: 1.6 });
      me.air = CAN_JUMP;
    } else if (me.wish > 0 && (me.air < CAN_JUMP || me.climbing || swimming)) {
      if (
        held.has('down') &&
        me.air === 0 &&
        (me.on || this.tile(me.x, me.y + 2) === Tile.ledge)
      )
        me.drop = 12;
      else {
        // Off a ladder it is a hop to the side, not a flight up the shaft.
        const hop = me.climbing ? 0.72 : 1;
        if (me.climbing) {
          me.off = 20;
          me.vx = way * 2;
        }
        me.vy = -5.4 * hop * (pull < 1 ? 0.8 : 1) * (swimming ? 0.6 : 1);
        // Out of a roll it is a long one.
        if (me.roll) me.vx = me.facing * 3.9;
        me.roll = me.land = 0;
        this.sound.jump();
        this.burst(me.x, me.y, 3, ['#d7dbe6'], 0.8);
      }
      me.wish = 0;
      me.air = CAN_JUMP;
      me.climbing = false;
      me.on = undefined;
    } else if (pressed.has('jump') && me.wall && !stunned) {
      // Kicks himself off the wall.
      me.vy = -5.1 * (pull < 1 ? 0.8 : 1);
      me.vx = -me.wall * 3.3;
      me.facing = -me.wall;
      me.kick = 9;
      this.burst(me.x + me.wall * 5, me.y - 6, 6, ['#d7dbe6', '#a8a2b4'], 1.2);
      Object.assign(me, { wall: 0, wish: 0, jumps: 1, dashed: false });
      this.sound.jump();
    } else if (
      pressed.has('jump') &&
      me.jumps > 0 &&
      !stunned &&
      me.dive !== 'slam'
    ) {
      me.spin = 0.01;
      me.dive = '';
      me.jumps--;
      me.wish = 0;
      me.vy = -4.9 * (pull < 1 ? 0.8 : 1);
      me.dash = 0;
      this.sound.jump();
      this.burst(me.x, me.y, 7, ['#8fffe0', '#fff4dc'], 1.4);
    }
    if (me.air === 0 || me.climbing || swimming)
      Object.assign(me, { jumps: 1, fuel: 70, dashed: false });
    const hover =
      this.has('jets') &&
      held.has('jump') &&
      me.vy > 0.2 &&
      me.fuel > 0 &&
      !me.climbing &&
      !swimming;
    if (hover) {
      me.fuel--;
      me.vy = Math.min(me.vy, 0.35);
      if (me.fuel % 2)
        this.burst(me.x - me.facing * 4, me.y, 1, ['#ffc93d', '#f07f2e'], 0.7);
    }
    if (!me.climbing && !me.dash && !hover && !me.hang) {
      me.vy = Math.min(
        swimming ? 1.4 : me.dive === 'slam' ? 9 : me.wall ? 1.1 : 6,
        me.vy + gravity
      );
      if (
        me.vy < -1.6 &&
        !held.has('jump') &&
        me.hurt < 60 &&
        !me.dive &&
        !me.kick
      )
        me.vy += 0.35 * pull;
    }

    // Sideways.
    if (!this.blocked(me.x + me.vx, me.y)) me.x += me.vx;
    else {
      // Walk up a lip of a few pixels, such as a column that is a bit higher.
      while (!this.blocked(me.x + Math.sign(me.vx), me.y))
        me.x += Math.sign(me.vx);
      me.vx = 0;
      me.roll = 0;
    }
    me.x = Math.max(T + HALF, Math.min((MAP_W - 1) * T - HALF, me.x));

    // Up and down.
    const before = me.y;
    const fast = me.vy;
    let landed: Platform | undefined;
    let down = false;
    let y = me.y + me.vy;
    if (me.vy < 0) {
      if (this.blocked(me.x, y)) {
        y = Math.ceil((y - TALL) / T) * T + TALL;
        if (this.blocked(me.x, y)) y = before;
        me.vy = 0;
      }
    } else {
      const feet = Math.floor(y / T);
      const edge = feet * T;
      if (before <= edge + 0.01 && y >= edge) {
        const under = [me.x - HALF, me.x + HALF - 0.01].map((px) =>
          this.tile(px, edge + 1)
        );
        const ladder =
          this.tile(me.x, edge + 1) === Tile.ladder &&
          this.tile(me.x, edge - 2) !== Tile.ladder;
        const soft = under.includes(Tile.ledge) || (ladder && !me.climbing);
        if (
          under.some(isSolid) ||
          (soft && me.drop === 0 && !(ladder && upDown > 0))
        ) {
          y = edge;
          down = true;
        }
      }
      if (me.drop === 0 && !me.climbing)
        for (const p of this.platforms) {
          if (!p.on || me.x + HALF <= p.x || me.x - HALF >= p.x + p.w) continue;
          const reach = p === me.on ? 6 : 3;
          if (before <= p.y + reach && y >= p.y && p.y <= (down ? y : 1e9)) {
            y = p.y;
            down = true;
            landed = p;
          }
        }
    }
    me.y = y;
    me.on = landed;
    if (landed) landed.ridden = true;
    if (down) {
      if (fast > 3 && me.air > 8) {
        this.sound.land();
        this.burst(me.x, me.y, 4, ['#d7dbe6'], 1);
        me.land = Math.min(12, Math.round(fast * 2));
      }
      if (me.dive === 'slam') this.slam();
      else if (me.dive) this.tuck();
      me.dive = '';
      if (landed?.kind === 'bounce') {
        me.vy = held.has('jump') ? -7 : -4.6;
        landed.timer = 9;
        me.on = undefined;
        me.air = CAN_JUMP;
        this.sound.bounce();
      } else {
        me.vy = 0;
        me.air = 0;
        if (landed?.kind === 'beat' && me.on && fast > 1)
          this.sound.note(landed.index + Math.floor(t / BEAT));
      }
      me.climbing = me.climbing && !isSolid(this.tile(me.x, me.y + 1));
      if (
        !landed &&
        region &&
        me.hurt === 0 &&
        this.place &&
        !this.place.lair &&
        Math.abs(me.y % T) < 2 &&
        this.tile(me.x, me.y - 2) === Tile.air
      )
        this.spawn = { x: me.x, y: me.y };
    } else me.air++;
    if (down && way)
      // Backwards if he looks the other way.
      me.step +=
        0.16 *
        Math.max(1, Math.abs(me.vx) / 1.85) ** 0.7 *
        (me.vx * me.facing < 0 ? -1 : 1);

    // Things that hurt.
    const inside = this.tile(me.x, me.y - 3);
    if (inside === Tile.spikes && me.vy >= 0 && me.y % T > 5)
      this.hurt(me.x + me.facing);
    if (inside === Tile.liquid && region?.liquid && region.liquid !== 'water')
      this.hurt(me.x + me.facing);
    for (const p of this.platforms) {
      if (
        (p.kind !== 'laser' && p.kind !== 'flame') ||
        me.y > p.y + 2 ||
        me.y < p.y - 60 ||
        !hot(p, t)
      )
        continue;
      if (
        p.kind === 'laser'
          ? Math.abs(me.x - p.x - p.w / 2) < 6
          : me.y > p.y - 26 &&
            me.x > p.x + 12 &&
            me.x < p.x + p.w &&
            Math.abs(((me.x - p.x - 24 + 18) % 36) - 18) < 7
      )
        this.hurt(me.x + me.facing);
    }

    if (me.swing > 0) {
      me.swing--;
      if (me.swing === 9) this.strike();
    }
    if ((this.digging || this.poked) && me.swing === 0 && !stunned) {
      const aimed = this.aimed();
      if (aimed) {
        const { way, rock } = aimed;
        me.swing = 15;
        me.dir =
          Math.abs(way.y) > Math.abs(way.x) * 1.2
            ? [0, Math.sign(way.y)]
            : [Math.sign(way.x) || 1, 0];
        if (
          !me.climbing &&
          me.dash === 0 &&
          (me.dir[0] || (!held.has('left') && !held.has('right'))) &&
          Math.abs(aimed.to.x - me.x) > 3
        )
          me.facing = Math.sign(way.x);
        this.mark = rock ?? 'air';
        this.sound.swing();
      }
    }
    this.poked = false;
    if (pressed.has('switch')) this.next();
    if (
      (held.has('throw') || pressed.has('throw')) &&
      me.wait === 0 &&
      !stunned &&
      !me.dive
    )
      this.toss();
    // A quick tap can be over before this tick.
    if (
      (held.has('dig') || this.pressed.has('dig')) &&
      me.swing === 0 &&
      !stunned
    ) {
      this.mark = undefined;
      me.swing = 15;
      me.dir = held.has('down')
        ? [0, 1]
        : held.has('up') && !me.climbing
          ? [0, -1]
          : [me.facing, 0];
      this.sound.swing();
    }
    this.reach();
  }

  /** Rolls, dives, and what walls are good for. */
  private tumble(way: number, swimming: boolean, stunned: boolean) {
    const { me, held, pressed } = this;
    const down = pressed.has('down') && !stunned && !me.climbing && !swimming;
    if (me.land > 0) me.land--;
    if (me.kick > 0) me.kick--;
    if (me.hang > 0 && --me.hang === 0) me.vy = 7;
    if (me.spin > 0) {
      me.spin += me.dive === 'slam' ? 0.42 : me.roll ? 0.27 : 0.32;
      if (me.spin >= Math.PI * 2) me.spin = 0;
    }
    const below = this.onLadder(me.y + 3) || this.onLadder();
    me.duck = held.has('down') && me.air === 0 && !way && !below;
    if (me.roll > 0) {
      me.roll--;
      if (me.air === 0) {
        me.vx = me.facing * (2 + (me.roll / 26) * 1.9);
        if (me.roll % 5 === 0)
          this.burst(me.x - me.facing * 5, me.y, 1, ['#d7dbe6'], 0.6);
      }
      if (stunned) me.roll = 0;
      if (me.roll === 0) me.tired = 14;
    } else if (down && me.air === 0 && !below && way && !me.tired) this.tuck();
    else if (down && me.air > 4 && !below && !me.dive && !me.free) {
      me.roll = me.dash = 0;
      if (way) {
        me.dive = 'dive';
        me.facing = way;
        me.vx = way * 4.3;
        me.vy = Math.min(me.vy, -1.7);
        me.spin = 0;
      } else {
        // Turns over once on the spot, then comes down like a hammer.
        me.dive = 'slam';
        me.hang = 14;
        me.vx = me.vy = 0;
        me.spin = 0.01;
      }
      this.sound.swing();
      this.burst(me.x, me.y - 8, 5, ['#fff4dc', '#ffc93d'], 1.2);
    }
    if (stunned) me.dive = '';
    if (me.dive === 'slam') me.vx = 0;
    else if (me.dive && this.ticks % 3 === 0)
      this.burst(me.x - me.facing * 8, me.y - 7, 1, ['#fff4dc'], 0.4);

    const side = me.kick || me.dive || stunned || swimming ? 0 : way;
    const holds = (up: number) =>
      isSolid(this.tile(me.x + side * 6, me.y - up));
    me.wall =
      side && me.air > 3 && me.vy > 0 && !me.climbing && holds(2) && holds(12)
        ? side
        : 0;
    if (!me.wall) return;
    me.facing = side;
    me.spin = 0;
    if (this.ticks % 6 === 0)
      this.burst(me.x + side * 5, me.y - 10, 1, ['#d7dbe6', '#a8a2b4'], 0.5);
  }

  /** Into a roll, the way he is going. */
  private tuck() {
    const { me } = this;
    if (Math.abs(me.vx) > 0.4) me.facing = Math.sign(me.vx);
    me.roll = 26;
    me.spin = 0.01;
    me.land = 0;
    this.sound.swing();
    this.burst(me.x, me.y, 4, ['#d7dbe6'], 1);
  }

  /** What is right under him breaks, and what is near gets thrown back. */
  private slam() {
    const { me } = this;
    this.sound.boom();
    if (!this.calm) this.shake = 9;
    me.land = 16;
    me.spin = 0;
    for (const way of [-1, 1])
      for (let i = 0; i < 6; i++)
        this.burst(
          me.x + way * (4 + i * 4),
          me.y - 1,
          1,
          ['#d7dbe6', '#fff4dc'],
          1.4
        );
    this.dig(Math.floor(me.x / T), Math.floor((me.y + 4) / T), 2);
    for (const f of this.foes)
      if (Math.abs(f.x - me.x) < 34 && Math.abs(f.y - me.y) < 22)
        this.beat(f, Math.sign(f.x - me.x) || 1);
  }

  private strike() {
    const { me } = this;
    const [dx, dy] = me.dir;
    const hx = me.x + dx * 13;
    const hy = me.y - 8 + dy * 15;
    let hit = false;
    for (const f of this.foes)
      if (
        !f.dead &&
        Math.abs(f.x - hx) < 9 + f.w / 2 &&
        Math.abs(f.y - f.h / 2 - hy) < 9 + f.h / 2
      ) {
        this.beat(f, Math.sign(f.x - me.x) || 1);
        hit = true;
      }
    if (this.wound(hx, hy, 8, 1)) hit = true;
    for (const shot of this.shots)
      if (!shot.mine && Math.hypot(shot.x - hx, shot.y - hy) < 13 + shot.r) {
        this.parry(shot);
        hit = true;
      }
    if (hit) return;
    const { mark } = this;
    if (mark && mark !== 'air') {
      this.dig(mark.tx, mark.ty);
      if (this.has('drill')) this.dig(mark.tx + dx, mark.ty + dy);
      return;
    }
    if (mark) return;
    if (dy) {
      const x = Math.floor(me.x / T);
      const y = Math.floor((dy > 0 ? me.y + 4 : me.y - TALL - 6) / T);
      if (this.dig(x, y) && this.has('drill')) this.dig(x, y + dy);
    } else {
      const x = Math.floor((me.x + dx * 11) / T);
      const row = Math.floor((me.y - 6) / T);
      if (this.has('drill')) {
        // A way through for all of it, two tiles deep.
        const head = Math.floor((me.y - TALL) / T);
        for (const tx of [x, x + dx])
          for (const ty of new Set([row, head])) this.dig(tx, ty);
      } else if (!this.dig(x, row) && Math.floor((me.y - TALL) / T) !== row)
        this.dig(x, row - 1);
    }
  }

  /** Hits the big one, if it is there. True if something was hit at all. */
  private wound(x: number, y: number, r: number, power: number) {
    const { fight } = this;
    if (!fight) return false;
    const hit = fight.hit(x, y, r, power, this.arena);
    if (hit === true) this.sound.stomp();
    else if (hit) this.sound.clink();
    if (hit)
      this.burst(
        x,
        y,
        hit === true ? 7 : 3,
        hit === true ? ['#fff4dc', '#ffc93d'] : ['#d7dbe6'],
        2
      );
    return !!hit;
  }

  /** Knocks a shot back where it came from. */
  private parry(shot: Shot) {
    const { me, fight } = this;
    const speed = Math.hypot(shot.vx, shot.vy) * 1.7 + 1.5;
    const to = fight
      ? { x: fight.x, y: fight.y - 24 }
      : { x: shot.x + me.dir[0] * 50, y: shot.y + me.dir[1] * 50 };
    const far = Math.hypot(to.x - shot.x, to.y - shot.y) || 1;
    Object.assign(shot, {
      mine: true,
      vx: ((to.x - shot.x) / far) * speed,
      vy: ((to.y - shot.y) / far) * speed,
      pull: 0,
      seek: 0,
      life: 90,
      then: undefined,
    });
    this.sound.clink();
    this.burst(shot.x, shot.y, 8, ['#ffffff', '#8fffe0'], 2);
  }

  /** What a boss gets to work with. */
  private readonly arena: Arena = ((game: Game): Arena => ({
    get me() {
      return game.me;
    },
    get crowd() {
      return game.foes.filter((f) => Math.abs(f.y - game.me.y) < 300).length;
    },
    shoot: (shot) => void game.shots.push(shot),
    spawn: (kind, look, x, y) => {
      const foe = makeFoe(kind, look, x, y, true);
      foe.hp = 1;
      game.foes.push(foe);
    },
    burst: (x, y, n, colors, speed) => game.burst(x, y, n, colors, speed),
    shake: (ticks) => {
      if (!game.calm) game.shake = Math.max(game.shake, ticks);
    },
    heart: (x, y) =>
      void game.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2,
        vy: -3,
        life: 1500,
        color: '#e23d3d',
        size: 5,
        value: 0,
        ghost: false,
        heals: true,
      }),
    sound: game.sound,
  }))(this);

  private stepFight() {
    const { fight, me } = this;
    if (!fight || this.jump) return;
    const { x } = fight;
    if (fight.step(this.arena) === 'beaten') return this.triumph(fight, x);
    if (me.dead) return;
    // From above, or right through it.
    if (fight.state === 'fight' && (me.vy > 0.6 || me.dive === 'dive')) {
      const { dive } = me;
      const hit = fight.hit(me.x, me.y - 4, 5, dive ? 2 : 1, this.arena);
      if (hit) {
        this.sound.stomp();
        this.burst(me.x, me.y, 8, ['#fff4dc', '#ffc93d'], 2);
        Object.assign(me, { ...still, vy: -4.9, jumps: 1, spin: 0.01 });
        if (dive === 'dive') me.vx = -me.facing * 1.8;
        me.hurt = Math.max(me.hurt, 14);
        me.air = CAN_JUMP;
        return;
      }
    }
    if (me.roll > 4) return;
    const from = fight.touches(me.x, me.y);
    if (from !== undefined) this.hurt(from);
  }

  private triumph(fight: Boss, x: number) {
    const { me, save } = this;
    this.shots = [];
    for (const f of this.foes) if (Math.abs(f.y - me.y) < 300) f.dead = true;
    this.sound.find();
    if (extras.bosses && fight instanceof extras.bosses.Conflict) {
      save.merged = true;
      const machine = this.machines.find(
        (m) => m.region.id === 'core'
      ) as Machine;
      machine.count = 1;
      machine.since = 0;
      save.run.push('core');
      this.drop(x, fight.y - 20, 30, machine.region.output);
      this.banner = {
        title: 'Merged',
        line: 'The door to main is open',
        cloth: ['#2e7d4f', '#fff4dc'],
        t: 0,
      };
    } else {
      const lair = this.place?.lair as string;
      const first = !save.beaten.includes(lair);
      if (first) save.beaten.push(lair);
      this.drop(x, fight.y - 24, first ? 40 : 15);
      this.banner = {
        title: 'Fixed',
        line: first
          ? `One more heart, for beating ${fight.name}`
          : `${fight.name} is gone again`,
        cloth: ['#2e7d4f', '#fff4dc'],
        t: 0,
      };
    }
    me.hp = this.hearts;
    this.fight = undefined;
    this.events.save(save);
  }

  /** Everything in the air. */
  private stepShots() {
    const { me } = this;
    const at = { x: me.x, y: me.y - 8 };
    for (const s of this.shots) {
      stepShot(s, at);
      const wall = isSolid(this.tile(s.x, s.y));
      const floor =
        !wall && s.pull > 0 && s.vy > 0 && this.ground.floor(s.x, s.y + 4);
      if (s.look === 'bomb') {
        if (wall || floor) {
          s.x -= s.vx;
          s.y -= s.vy;
          if (isSolid(this.tile(s.x + s.vx, s.y))) s.vx *= -0.5;
          else s.vy *= -0.45;
          s.vx *= 0.8;
        }
        if (s.life <= 0) {
          this.explode(s.x, s.y + 6);
          this.wound(s.x, s.y, 34, 4);
          for (const f of this.foes)
            if (Math.hypot(f.x - s.x, f.y - s.y) < 46)
              for (let i = 0; i < 3 && !f.dead; i++)
                this.beat(f, Math.sign(f.x - s.x) || 1);
        }
        continue;
      }
      if (s.look === 'boomerang') {
        if (s.t > 20 && Math.hypot(s.x - at.x, s.y - at.y) < 12) {
          s.life = 0;
          me.caught = 0;
          this.sound.clink();
        }
        // Off the wall, and straight back.
        if (wall && s.t < 17) {
          Object.assign(s, { t: 17, vx: -s.vx * 0.6, vy: -s.vy * 0.6 });
          s.hits.clear();
          this.sound.clink();
        }
      } else if (wall || floor) {
        s.life = 0;
        s.then?.(s.x, s.y);
        this.burst(s.x, s.y, 4, SPARKS[s.look] ?? ['#ffd890', '#e2503a'], 1.4);
      }
      if (s.mine) {
        for (const f of this.foes) {
          if (f.dead || s.hits.has(f)) continue;
          if (
            Math.abs(f.x - s.x) > f.w / 2 + s.r + 2 ||
            Math.abs(f.y - f.h / 2 - s.y) > f.h / 2 + s.r + 2
          )
            continue;
          s.hits.add(f);
          this.beat(f, Math.sign(s.vx) || 1);
          if (s.look !== 'boomerang') s.life = 0;
        }
        const { fight } = this;
        if (fight && !s.hits.has(fight) && this.wound(s.x, s.y, s.r, s.power)) {
          s.hits.add(fight);
          if (s.look !== 'boomerang') s.life = 0;
        }
      } else if (
        !me.dead &&
        me.roll <= 4 &&
        Math.abs(s.x - me.x) < s.r + HALF - 1 &&
        s.y > me.y - TALL - s.r + 2 &&
        s.y < me.y + s.r - 2
      ) {
        s.life = 0;
        this.hurt(s.x);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /** The floor right below, if it is near and nothing on it hurts. */
  private below(x: number, y: number) {
    const top = Math.ceil(y / T) * T;
    for (let at = top; at < top + 8 * T; at += T) {
      const on = this.tile(x, at - T / 2);
      if (on === Tile.spikes || on === Tile.liquid) return;
      if (this.ground.floor(x, at + 1)) return at;
    }
  }

  private stepPets() {
    const { me } = this;
    if (this.jump || this.play?.inside) return;
    if (!this.play && !me.dead) {
      const how = me.climbing
        ? 'climb'
        : me.on || me.air === 0
          ? 'walk'
          : 'air';
      this.track.add(me.x, me.y, how, me.on, this.below(me.x, me.y));
    }
    let n = 0;
    for (const pet of this.pets) {
      if (!pet.tame && Math.abs(pet.x - me.x) + Math.abs(pet.y - me.y) > 600)
        continue;
      // The cat goes for whatever is small and near.
      const prey =
        pet.kind === 'cat' && pet.tame && pet.work === 0
          ? this.foes.find(
              (f) =>
                !f.dead &&
                f.kind !== 'fly' &&
                Math.abs(f.x - me.x) < 110 &&
                Math.abs(f.y - pet.y) < 20
            )
          : undefined;
      if (prey && Math.abs(prey.x - pet.x) < 12) {
        this.beat(prey, pet.facing);
        Object.assign(pet, { work: 150, vy: -3, joy: 40 });
      }
      stepPet(pet, {
        me,
        trail: this.track,
        n: pet.tame ? n++ : 0,
        gravity: this.regionAt(pet.x / T, pet.y / T - 0.5).gravity ?? 1,
        solid: this.ground.solid,
        floor: this.ground.floor,
        prey,
      });
      // The dog digs something up now and then.
      if (pet.kind !== 'dog' || !pet.tame || pet.work || pet.idle < 60)
        continue;
      Object.assign(pet, { work: 1500, joy: 60, idle: 0 });
      this.burst(pet.x, pet.y, 10, ['#8a5a34', '#5c3823'], 2);
      this.drop(pet.x, pet.y - 6, 2);
      this.sound.dig();
    }
  }

  // --- The shop ------------------------------------------------------------

  /** Calls the shop, or sends it away. */
  shop() {
    if (this.riding || this.door) return;
    const { me, market } = this;
    if (this.waiting) return;
    if (market) return this.trade('read');
    if (this.jump || this.play || this.book || me.dead) return;
    if (this.fight) return this.say('Not in a fight');
    this.releaseAll();
    this.tour = undefined;
    Object.assign(me, still, { vx: 0 });
    // Starts at the first thing he can pay for and does not have.
    const pick = wares.findIndex(({ item }) => !this.has(item));
    this.market = new Market(Math.max(0, pick));
    this.sound.bounce();
  }

  get shopping() {
    return !!this.market;
  }

  private stepMarket(market: Market) {
    const { me } = this;
    if (!me.climbing) {
      // Comes down first, if he was in the air.
      me.vy = Math.min(4, me.vy + 0.27);
      const y = me.y + me.vy;
      if (this.ground.floor(me.x, y) || me.on || this.blocked(me.x, y)) {
        me.vy = me.air = 0;
        me.y = me.on ? me.on.y : Math.floor((y + 0.01) / T) * T;
      } else me.y = y;
    }
    if (market.step()) this.market = undefined;
  }

  /** A key while the shop is there. */
  private trade(action: Action) {
    const { market, save } = this;
    if (!market || market.leaving) return;
    if (
      action === 'left' ||
      action === 'right' ||
      action === 'up' ||
      action === 'down'
    ) {
      market.move(action);
      this.sound.clink();
      return;
    }
    if (action === 'run') return;
    if (action === 'read') {
      market.leaving = true;
      this.sound.swing();
      return;
    }
    if (!market.ready) return;
    const { item, price } = wares[market.pick];
    if (this.has(item)) {
      if (isTool(item)) save.tool = item;
      this.sound.commit();
      market.answer(true);
    } else if (save.commits < price) {
      this.sound.clink();
      market.answer(false);
    } else {
      save.commits -= price;
      this.take(item);
      market.answer(true);
    }
  }

  /** A click or a tap while the shop is there. */
  private browse(x: number, y: number) {
    const { market } = this;
    if (!market?.ready) return;
    const at = market.under(
      x * this.view.w,
      y * this.view.h,
      this.view.w,
      this.view.h
    );
    if (at === undefined) return;
    if (at === 'leave') this.trade('read');
    else if (at === 'buy' || at === market.pick) this.trade('jump');
    else {
      market.pick = at;
      this.sound.clink();
    }
  }

  // --- Minigames -----------------------------------------------------------

  /** The minigame that is on, if there is one. */
  play?: Play;
  /** Ticks until the machine just started makes way for its game. */
  private soon?: { id: string; at: { x: number; y: number }; left: number };
  private readonly keys = new Set<Key>();
  private readonly keysHit = new Set<Key>();
  private finger = false;
  private tapped = false;
  /** Where the hero was when it began, and what the game has him do. */
  private entry = { x: 0, y: 0, facing: 1 };
  private acting?: { pose: Pose; step: number };
  private actor?: Actor;
  /** How far the stick is pushed, and the button. */
  private desk?: { x: number; y: number; go: number };
  private prize?: { first: boolean };

  /** How far down the picture a game's floor is; phones need their buttons. */
  private get low() {
    return this.h > this.w ? 0.62 : 0.8;
  }

  /** The top left corner of a game on the picture. */
  private corner(play: Play) {
    if (play.inside)
      return {
        x: this.pen.snap((this.w - PW) / 2),
        y: this.pen.snap(this.h * this.low - PH),
      };
    return {
      x: play.at.x - PW / 2 - this.cam.x,
      y: play.at.y - PH - this.cam.y,
    };
  }

  /** Where he was when another go began. */
  private redo?: { x: number; y: number };

  private spot() {
    const { cursor, play } = this;
    if (!cursor || !play) return;
    const { x, y } = this.corner(play);
    return { x: cursor.x * this.w - x, y: cursor.y * this.h - y };
  }

  /** A click or a finger, in shares of the picture. True if a game took it. */
  point(x: number, y: number, down: boolean) {
    if (!this.play) return false;
    this.sound.wake();
    this.cursor = { x, y };
    this.finger = down;
    if (down) this.tapped = true;
    return true;
  }

  /** Ends the minigame, as if walking away. */
  quit() {
    this.play?.leave();
  }

  /** The game of a region or of a win, by the id in the log book. */
  private gameOf(entry: string) {
    // This win is a project as well, with a room and a game.
    const id = entry === 'moonqwake-space-apps' ? 'moonqwake' : entry;
    const { plays, winPlays } = extras;
    const own = winPlays[id];
    if (own) return { id, look: 'hall-wins', rules: own };
    const rules = plays[id];
    return rules && { id, look: id, rules };
  }

  private openPlay(id: string, at: { x: number; y: number }) {
    const game = this.gameOf(id);
    if (!game) return;
    const { me } = this;
    const { rules } = game;
    this.releaseAll();
    this.tour = undefined;
    this.note = undefined;
    this.entry = { x: me.x, y: at.y, facing: me.facing };
    // On whichever side there is floor to walk on.
    const side = me.x < at.x ? -1 : 1;
    const door =
      [at.x + side * 100, at.x - side * 100].find(
        (x) => !this.blocked(x, at.y)
      ) ?? me.x;
    this.events.play?.(true);
    this.play = new Play(game.look, rules, at, door, this.sound, (won) => {
      if (!won) {
        this.play?.match.stage.thud(26);
        return this.sound.boom();
      }
      this.sound.find();
      const first = !this.save.won.includes(game.id);
      if (first) this.save.won.push(game.id);
      this.prize = { first: first || !!this.prize?.first };
      this.events.save(this.save);
    });
    // Walks there, however far it is, rather than rush.
    const { match } = this.play;
    const goal = match.round.hero?.().x ?? rules.stand ?? 12;
    this.play.walk = Math.max(
      OPEN,
      Math.round(Math.abs(at.x - PW / 2 + goal - me.x) / 1.7)
    );
  }

  private rulesOf(play: Play) {
    const text = play.rules.how.join(' ');
    return this.touch
      ? text
          .replace('↑ ↓ or the pointer aims', 'Drag to aim')
          .replace('Hold space', 'Hold')
          .replace(/\bspace\b/, 'a tap')
      : this.pad
        ? text.replace(/\bspace\b/, 'A')
        : text;
  }

  private stepPlay(play: Play) {
    const { me, entry } = this;
    Object.assign(me, still);
    const was = play.phase;
    const hit = this.keysHit.size > 0 || this.tapped;
    play.step({
      held: this.finger ? new Set<Key>([...this.keys, 'go']) : this.keys,
      hit: this.keysHit,
      mouse: this.spot(),
      click: this.tapped,
    });
    this.keysHit.clear();
    this.tapped = false;
    // Stays where he is afterwards, if he can stand there.
    if (
      play.phase === 'close' &&
      was !== 'close' &&
      was !== 'open' &&
      !play.rules.chamber &&
      !this.blocked(me.x, play.at.y)
    )
      this.entry = { x: me.x, y: me.y, facing: me.facing };
    if (play.phase !== was) {
      if (play.phase === 'ready')
        this.banner = {
          title: play.rules.title.toLowerCase(),
          line: this.rulesOf(play),
          cloth: this.region(play.id).cloth,
          t: 0,
        };
      else if (this.banner)
        this.banner.t = Math.max(this.banner.t, BANNER - 40);
    }
    me.vx = me.vy = me.hurt = 0;
    me.climbing = false;
    if (me.swing > 0) me.swing--;

    const { round } = play.match;
    const stand = play.rules.stand ?? 12;
    const own = round.hero?.();
    const actor: Actor = own ?? { x: stand, y: PH, flip: stand > PW / 2 };
    const drop = own && !this.calm ? fallOf(play.rules.title, play.broken) : 0;
    if (drop && actor.y < PH) {
      // What he stood on is gone.
      const y = Math.min(PH, actor.y + drop);
      Object.assign(actor, { y, pose: y < PH ? 'fall' : 'crouch' });
    }
    this.actor = actor;
    // Without a part in it, he works the thing from a desk.
    if (own) this.desk = undefined;
    else {
      const desk = (this.desk ??= { x: 0, y: 0, go: 0 });
      const on = play.phase === 'on';
      const way = (a: Key, b: Key) =>
        on ? Number(this.keys.has(b)) - Number(this.keys.has(a)) : 0;
      desk.x += (way('left', 'right') - desk.x) * 0.35;
      desk.y += (way('up', 'down') - desk.y) * 0.35;
      desk.go = on && (hit || this.finger) ? 1 : Math.max(0, desk.go - 0.1);
    }
    const u = play.shown;
    let to = { x: play.door, y: entry.y };
    let go = Math.max(0, Math.min(1, (u * DOOR - 18) / 24));
    if (!play.rules.chamber) {
      to = {
        x: play.at.x - PW / 2 + actor.x,
        y: play.at.y - PH + actor.y,
      };
      go = u;
    }
    // From where the last go left him to where the next one starts.
    if (play.phase !== 'again') this.redo = undefined;
    else {
      this.redo ??= { x: me.x, y: me.y };
      const v = Math.min(1, play.t / AGAIN);
      to.x = this.redo.x + (to.x - this.redo.x) * v;
      to.y = this.redo.y + (to.y - this.redo.y) * v;
    }
    const x = entry.x + (to.x - entry.x) * go;
    const moving =
      Math.abs(x - me.x) > 0.3 && (u < 1 || play.phase === 'again');
    if (moving) {
      me.facing = Math.sign(x - me.x);
      me.step += Math.abs(x - me.x) * 0.09;
    }
    me.x = x;
    me.y = entry.y + (to.y - entry.y) * go;
    const there = u >= 1 || play.inside;
    if (there) me.facing = actor.flip ? -1 : 1;
    this.acting = {
      pose: moving ? 'run' : there ? (actor.pose ?? 'stand') : 'stand',
      step: there ? (actor.step ?? me.step) : me.step,
    };
    if (play.phase === 'end' && !own) {
      // Jumps for joy, or gets knocked back.
      const won = play.match.over === 'won';
      if (won && bangs(play.rules.title, play.cheer) && !this.calm)
        this.sound.bounce();
      if (won && play.t < 130) {
        const hop = Math.abs(Math.sin(play.t / 11));
        me.y -= hop * 13;
        if (hop > 0.15) this.acting.pose = 'jump';
      } else if (!won && play.t < 80)
        this.acting.pose = play.t < 34 ? 'hurt' : 'crouch';
    }
    if (there && actor.pose === 'climb') me.climbing = true;
    if (!play.done) return;

    Object.assign(me, { x: entry.x, y: entry.y, climbing: false });
    me.facing = entry.facing;
    this.focus = { x: me.x, y: me.y };
    this.play = this.acting = this.actor = this.desk = undefined;
    this.redo = undefined;
    tidy();
    this.releaseAll();
    this.pressed.clear();
    // Whoever is holding a direction already walks on.
    for (const action of this.down)
      if (/^(left|right|up|down|run)$/.test(action)) this.held.add(action);
    this.events.play?.(false);
    const { prize } = this;
    this.prize = undefined;
    if (!prize) return;
    this.drop(
      play.at.x,
      play.at.y - 60,
      prize.first ? 14 : 4,
      this.region(play.id).output
    );
    if (prize.first)
      this.say(
        `${this.save.won.length} of ${Object.keys({ ...extras.plays, ...extras.winPlays }).length} games won`
      );
  }

  /** Whether what is in front of him is still there. */
  private fronted({ match, rules }: Play) {
    return match.over !== 'lost' || stands(rules.title);
  }

  /** How far what stands here has made way for a game, from 0 to 1. */
  private gone(x: number, y: number, half: number) {
    const { play } = this;
    if (!play || play.rules.chamber) return 0;
    if (Math.abs(y - play.at.y) > 20) return 0;
    if (Math.abs(x - play.at.x) > PW / 2 + half) return 0;
    return play.shown;
  }

  /** What stood here, on its way to become a game or back. */
  private before?: HTMLCanvasElement;
  /** Draws something that makes way for a game, piece by piece. */
  private yielding(gone: number, draw: () => void) {
    if (gone === 1) return;
    if (gone) this.before = aside(this.pen, 'before', draw);
    else draw();
  }

  /** The game as it is, or what is left of it. */
  private drawMatch(play: Play, view: View, match = play.match) {
    const { pen } = this;
    const { broken, rules } = play;
    const { chamber, title } = rules;
    // What is in front of him comes later, unless all of it moves or breaks.
    const all =
      !this.fronted(play) || (!chamber && (play.shown < 1 || !!play.old));
    const whole = () => {
      match.draw(pen, view);
      if (all) match.round.front?.(pen);
    };
    const paint = () =>
      chamber
        ? whole()
        : // Belts end in housings 22 wide, and nothing is seen beyond them.
          inside(pen, -23, -80, PW + 46, PH + 80, whole);
    if (match.over !== 'lost' || !broken || this.calm) return paint();
    drawWreck(
      pen,
      title,
      aside(pen, 'game', paint),
      broken,
      chamber
        ? { l: view.l, r: view.r, top: view.t, bottom: view.b }
        : { l: -24, r: PW + 24, top: -80 },
      this.region(play.id).rock
    );
  }

  /**
   * A door that nobody has seen: light comes through its seams, and the two
   * halves of the wall slide apart.
   */
  private drawDoor(play: Play, at: { x: number; y: number }, lights: Light[]) {
    const { pen, g } = this;
    const [wide, high] = [34, 44];
    const now = play.shown * DOOR;
    if (!now) return;
    const mid = play.door - this.cam.x;
    const left = pen.snap(mid - wide / 2);
    const floor = pen.snap(at.y);
    const region = this.region(play.id);
    const { glow } = region;
    const seam = Math.min(1, now / 13);
    const open = ease((now - 11) / 24);
    const top = floor - high;
    g.save();
    g.beginPath();
    g.rect(left, top, wide, high);
    g.clip();
    if (open > 0) {
      pen.rect(left, top, wide, high, inks.k);
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = 0.14;
        pen.rect(left + i * 3, top + i * 3, wide - i * 6, high - i * 3, glow);
      }
      g.globalAlpha = 1;
      const slab = this.rock(region);
      const off = open * (wide / 2 - 2);
      for (const side of [0, 1]) {
        const x = left + side * (wide / 2) + (side ? off : -off);
        g.drawImage(slab, side * 17, 20, 17, high, x, top, 17, high);
        pen.rect(side ? x : x + 16, top, 1, high, inks.k);
        pen.rect(side ? x + 1 : x + 15, top, 1, high, region.rock[3]);
        // A handle that nobody had noticed either.
        pen.box(side ? x + 3 : x + 10, floor - 24, 4, 7, '#8d93a6', inks.k);
      }
    }
    g.restore();
    // The seams, up from the floor and over the top.
    const up = Math.min(1, seam * 1.5) * high;
    const over = Math.max(0, seam * 3 - 2) * (wide / 2);
    for (const side of [-1, 1]) {
      const x = side < 0 ? left - 2 : left + wide;
      pen.rect(x, floor - up, 2, up, now < 30 ? glow : '#8d93a6');
      pen.rect(
        side < 0 ? left - 2 : left + wide + 2 - over,
        top - 2,
        over,
        2,
        now < 30 ? glow : '#8d93a6'
      );
    }
    if (open < 0.1) pen.rect(mid - 0.5, floor - up, 1, up, glow);
    for (let i = 0; i < 9; i++) {
      // Dust that it has gathered.
      const age = (now - 12 - (i % 4) * 3) / 26;
      if (age <= 0 || age >= 1) continue;
      pen.rect(
        mid + (hash(i, 1) - 0.5) * (wide + 6),
        top + age * age * high,
        2,
        2,
        region.rock[2 + (i % 2)]
      );
    }
    lights.push({
      x: play.door,
      y: play.at.y - 20,
      r: 80,
      color: rgb(glow),
      power: 0.3 * seam + 0.6 * open,
    });
  }

  /** The game's things in the room, or the door to its chamber. */
  private drawPlay(play: Play, x: number, y: number, lights: Light[]) {
    const { pen } = this;
    const at = { x: play.at.x - x, y: play.at.y - y };
    if (play.rules.chamber) {
      this.drawDoor(play, at, lights);
      return;
    }
    const view = { l: 0, t: 0, r: PW, b: PH };
    const desk = () => {
      const { desk: it, actor } = this;
      if (it && actor)
        drawDesk(pen, at.x - PW / 2 + actor.x, at.y, !!actor.flip, it);
    };
    const game = (match?: Match) =>
      pen.at(at.x - PW / 2, at.y - PH, () => this.drawMatch(play, view, match));
    const shift = (
      before: HTMLCanvasElement,
      after: HTMLCanvasElement,
      u: number,
      out = false
    ) =>
      pen.at(at.x, at.y, () =>
        drawShift(pen, before, after, u, {
          title: play.rules.title,
          out,
          glow: this.region(play.id).glow,
          calm: this.calm,
        })
      );
    if (play.old) {
      const { old } = play;
      const before = aside(pen, 'before', () => game(old));
      const after = aside(pen, 'after', () => game());
      shift(before, after, play.t / AGAIN);
      desk();
    } else if (play.shown === 1) {
      game();
      desk();
    } else if (play.shown > 0) {
      const after = aside(pen, 'after', () => {
        game();
        desk();
      });
      const cave = this.before ?? after;
      if (play.phase === 'close' && !play.early)
        shift(after, cave, 1 - play.shown, true);
      else shift(cave, after, play.shown);
      this.before = undefined;
    }
    for (const [dx, r] of [
      [0, 200],
      [-90, 130],
      [90, 130],
    ])
      lights.push({
        x: play.at.x + dx,
        y: play.at.y - 70,
        r,
        color: [255, 248, 236],
        power: play.shown,
      });
  }

  private rocks = new Map<string, HTMLCanvasElement>();
  private rock(region: Region) {
    let made = this.rocks.get(region.id);
    if (made) return made;
    const size = 160;
    made = makeCanvas(size, size);
    const g = context(made);
    const at = texture(region.rockTexture);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const step = Math.round(at(x, y));
        g.fillStyle =
          region.rock[Math.max(0, Math.min(region.rock.length - 1, step))];
        g.fillRect(x, y, 1, 1);
      }
    this.rocks.set(region.id, made);
    return made;
  }

  /** The place behind the hidden door; it fills the picture. */
  private drawChamber(play: Play) {
    const { pen, g, w, h, doll } = this;
    const { x, y } = this.corner(play);
    const { match, rules } = play;
    const region = this.region(play.id);
    const shown = play.old && play.t < AGAIN / 2 ? play.old : match;
    pen.at(x, y, () =>
      this.drawMatch(play, { l: -x, t: -y, r: w - x, b: h - y }, shown)
    );
    if (!rules.floor) {
      const rock = this.rock(region);
      const floor = Math.round(y + PH);
      for (let i = 0; i < w; i += 2) {
        const high = 10 + noise(i / 19, 3) * 22 + noise(i / 5, 8) * 5;
        g.drawImage(rock, i % 160, 0, 2, high, i, 0, 2, high);
        pen.rect(i, high, 2, 2, inks.k);
        for (let k = floor; k < h; k += 80)
          g.drawImage(rock, i % 160, (k - floor) % 160, 2, 80, i, k, 2, 80);
      }
      pen.rect(0, floor, w, 1, inks.k);
      pen.rect(0, floor + 1, w, 2, region.edge[0]);
      pen.rect(0, floor + 3, w, 1, region.edge[1]);
      const spare = (w - PW) / 2 - 62;
      if (spare > 4)
        for (let i = 0; i < floor; i += 2) {
          const wide = spare + (noise(i / 17, 5) - 0.5) * 22;
          g.drawImage(rock, 0, i % 160, wide, 2, 0, i, wide, 2);
          pen.rect(wide, i, 2, 2, inks.k);
          const other = spare + (noise(i / 17, 9) - 0.5) * 22;
          g.drawImage(rock, 0, i % 160, other, 2, w - other, i, other, 2);
          pen.rect(w - other - 2, i, 2, 2, inks.k);
        }
    }
    const { actor } = this;
    if (this.desk && actor)
      drawDesk(pen, x + actor.x, y + actor.y, !!actor.flip, this.desk);
    if (actor && !actor.hide)
      doll.draw(pen, x + actor.x, y + actor.y, {
        flip: actor.flip,
        back: actor.pose === 'climb',
        spaced: play.id === 'moonqwake',
        blink: this.ticks % 210 < 8,
      });
    if (this.fronted(play)) pen.at(x, y, () => shown.round.front?.(pen));
  }

  /** Hides the picture while he goes through the hidden door, or back. */
  private hide(play: Play) {
    if (!play.rules.chamber) return;
    const now = play.shown * DOOR;
    const off = play.old ? play.t - AGAIN / 2 : now - DARK;
    const far = Math.abs(off) / (play.old ? 21 : 26);
    if (far >= 1) return;
    const { me, w, h, pen } = this;
    if (this.calm) {
      pen.g.globalAlpha = 1 - far;
      pen.rect(0, 0, w, h, '#0a070e');
      pen.g.globalAlpha = 1;
      return;
    }
    const at = play.inside
      ? { x: w / 2, y: this.corner(play).y + PH - 40 }
      : { x: me.x - this.cam.x, y: me.y - this.cam.y - 14 };
    const out = play.phase === 'close' ? off < 0 : off > 0;
    // A little longer than the change itself.
    drawCover(
      pen,
      play.rules.title,
      w,
      h,
      Math.min(1, (1 - far) * 1.12),
      out,
      at
    );
  }

  /** Dark all around (x, y), with a round hole; none at 0, all open at 1. */
  private pinhole(far: number, x: number, y: number) {
    const { pen, w, h } = this;
    const r = far ** 1.5 * Math.hypot(w, h) * 0.8;
    for (let i = 0; i < h; i += 2) {
      const d = i - y;
      const half = Math.abs(d) < r ? Math.sqrt(r * r - d * d) : 0;
      pen.rect(0, i, Math.max(0, x - half), 2, '#0a070e');
      pen.rect(x + half, i, Math.max(0, w - x - half), 2, '#0a070e');
    }
  }

  /** Words that belong to a game, over everything. */
  private drawWords(play: Play) {
    const { pen, w, touch } = this;
    const { x, y } = this.corner(play);
    const { match, phase } = play;
    // What is left of the party fades when it goes on.
    const leaves = phase === 'close' || phase === 'again';
    const fade = leaves ? 1 - play.t / 18 : 1;
    if (phase === 'open' || fade <= 0) return;
    const { cheer } = play;
    if (cheer && !this.calm) {
      const { round } = play.old ?? match;
      const view = { l: -x, t: -y, r: w - x, b: this.h - y };
      pen.g.save();
      pen.g.globalAlpha = fade;
      pen.at(x, y, () =>
        drawParty(pen, play.rules.title, cheer, view, round.mark?.())
      );
      pen.g.restore();
    }
    if (leaves) return;
    pen.at(x, y, () => match.drawPops(pen));
    const over = phase === 'end';
    if (over) {
      // What a lost game does comes first.
      const won = match.over === 'won';
      const t = play.t - (won ? 6 : 40);
      if (t > 0)
        drawFate(
          pen,
          won,
          won ? '' : lossOf(play.rules.title),
          w / 2,
          y + 66,
          t,
          this.calm
        );
    }
    if (phase !== 'ready' && (!over || play.t < 70)) return;
    const line = over
      ? touch
        ? 'tap to go again, or walk off'
        : this.pad
          ? 'A to go again, or walk off'
          : 'space to go again, or walk off'
      : touch
        ? 'tap to start'
        : this.pad
          ? 'A starts, B leaves'
          : 'any key starts, Q leaves';
    const wide = pen.width(line) + 14;
    pen.box(w / 2 - wide / 2, y + PH + 8, wide, 15, '#241a30', inks.k);
    pen.text(
      line,
      w / 2,
      y + PH + 10,
      this.ticks % 60 < 44 ? '#8fffe0' : '#4fa898',
      { align: 'center' }
    );
  }

  /** One stroke with the pick at a machine, which digs nothing. */
  private knock() {
    const { me } = this;
    if (me.swing > 0) return;
    me.swing = 15;
    me.dir = [me.facing, 0];
    this.mark = 'air';
    this.sound.swing();
  }

  /** Starts the game of a display in a hall. */
  private show({ id, x, y }: Exhibit) {
    if (this.soon) return;
    this.knock();
    this.sound.clink();
    this.soon = { id, at: { x, y }, left: 14 };
  }

  /** Starts a machine, and then its game. */
  private crank(machine: Machine) {
    const { me } = this;
    const { region } = machine;
    const shut = region.id === 'core' && !this.save.merged;
    if (this.soon || shut) return;
    this.knock();
    this.sound.clink();
    // Lets go of the lever, then the game comes up.
    if (extras.plays[region.id])
      this.soon = {
        id: region.id,
        at: { x: machine.x, y: machine.y },
        left: machine.cooldown > 0 ? 14 : 48,
      };
    if (machine.cooldown > 0) return;
    machine.since = 0;
    machine.count++;
    // As long as it runs faster, see `moved`.
    machine.cooldown = 360;
    const first = !this.save.run.includes(region.id);
    if (first) {
      this.save.run.push(region.id);
      this.say(
        `${this.save.run.length} of ${this.machines.length} machines running`
      );
    }
    this.sound.find();
    this.drop(
      machine.x + 60 * Math.sign(me.x - machine.x || 1) * 0.4,
      machine.y - 60,
      first ? 10 : 3,
      region.output
    );
    this.burst(machine.x, machine.y - 60, 14, [region.glow, '#fff4dc'], 2.6);
    if (region.quakes) for (let i = 0; i < 5; i++) this.quake();
    if (region.quakes && !this.calm) this.shake = 40;
    this.events.save(this.save);
  }

  private beat(f: Foe, way: number) {
    f.flash = 8;
    f.vx = way * 2.4;
    f.vy = -2;
    f.fuse = 0;
    this.sound.stomp();
    if (--f.hp > 0) return;
    f.dead = true;
    this.burst(f.x, f.y - 5, 12, ['#fff4dc', '#ffc93d', '#8d93a6'], 2);
    this.drop(f.x, f.y - 5, 1);
  }

  /** The display the hero stands in front of, in a hall. */
  private exhibit(): Exhibit | undefined {
    const hall = this.place?.hall;
    return (
      hall &&
      exhibits[hall].find(
        ({ x, y, w }) =>
          Math.abs(this.me.x - x) < w / 2 && Math.abs(this.me.y - y) < 40
      )
    );
  }

  /** For the touch buttons: whether `use` does anything here. */
  get usable() {
    return (
      !this.play &&
      !this.jump &&
      !this.me.dead &&
      (this.game ||
        this.blocks > 0 ||
        (!!this.hint && !this.hint.startsWith('fossil')))
    );
  }

  /** What there is to throw right now. */
  get inHand() {
    const { tool } = this;
    return tool && this.aims ? this.art[items[tool].art] : undefined;
  }

  /** Works out what `use` would do here, and does it. */
  private reach() {
    const { me, pressed } = this;
    this.hint = '';
    this.game = false;
    const use = pressed.has('use');
    const read = pressed.has('read');
    const near = (tame: boolean) =>
      this.pets.find(
        (pet) =>
          pet.tame === tame &&
          !pet.light &&
          Math.abs(pet.x - me.x) < 14 &&
          Math.abs(pet.y - me.y) < 10
      );
    const wild = near(false);
    if (wild) {
      this.hint = `pet the ${wild.kind}`;
      if (use) this.pet(wild);
      return;
    }
    if (Math.abs(me.y - GROUND) < 4) {
      const at = me.x - this.ex;
      if (at > camp.shop && at < camp.shop + 116) {
        this.hint = 'shop';
        if (use) this.shop();
        return;
      }
      if (this.save.merged && Math.abs(at - camp.pad) < 66) {
        this.hint = 'climb aboard';
        if (use) this.board(true);
        return;
      }
      if (Math.abs(at - camp.mail) < 16 || Math.abs(at - camp.trophies) < 34) {
        const mail = at > 0;
        this.hint = mail ? 'write to me' : 'hackathon wins';
        if (use) this.read(mail ? 'contact' : 'wins');
        return;
      }
    }
    if (
      this.machines.some(
        (m) => Math.abs(me.x - m.pad) < 10 && Math.abs(me.y - m.y) < 6
      )
    ) {
      this.hint = 'teleport';
      if (use) this.events.map();
      if (use || this.blocks === 0) return;
    }
    const shrine = this.shrines.find(
      ({ x, y }) => Math.abs(me.x - x) < 10 && Math.abs(me.y - y) < 6
    );
    if (shrine) {
      const { kind } = shrine;
      this.hint = shrine.out
        ? 'go back'
        : isLair(kind)
          ? gates[kind].hint
          : hallNames[kind];
      if (use && shrine.out) this.leave();
      else if (use) this.visit(shrine.kind);
      if (use || this.blocks === 0) return;
    }
    if (this.place?.bay) {
      const { ride, behind } = this;
      if (Math.abs(me.x - behind.x) < 24) {
        this.hint = 'go back';
        const { x, y } = this.machines.find(
          ({ region }) => region.id === 'core'
        ) as Machine;
        if (use) this.pass(behind.x, { x, y });
      } else if (Math.abs(me.x - ride.x) < 70 && me.y > behind.y - 6) {
        this.hint = 'climb aboard';
        if (use) this.board();
      }
      return;
    }
    const shown = this.exhibit();
    if (shown) {
      this.hint = 'read more';
      this.game = !!this.gameOf(shown.id);
      if (read || (use && (this.touch || !this.game))) this.read(shown.id);
      else if (use) this.show(shown);
      return;
    }
    const machine = this.machines.find(
      (m) => Math.abs(me.x - m.x) < 66 && Math.abs(me.y - m.y) < 40
    );
    if (machine) {
      const { id } = machine.region;
      if (id === 'core') {
        if (this.save.merged) this.hint = 'go through';
        if (this.hint && use) return this.pass(machine.x, this.behind);
      } else {
        this.game = true;
        if (this.save.run.includes(id)) this.hint = 'read more';
        // On a touch screen a tap plays, and the button reads.
        if (this.hint && (read || (use && this.touch))) return this.read(id);
        if (use) return this.crank(machine);
      }
      if ((this.hint || this.game) && this.blocks === 0) return;
    }
    const friend = near(true);
    if (friend && this.blocks === 0 && friend.idle > 30) {
      this.hint = `pet the ${friend.kind}`;
      if (use) this.pet(friend);
      return;
    }
    if (use && this.blocks > 0) this.lay();
  }

  /** Walks into a door at `x`, and comes out of another one. */
  private pass(x: number, to: { x: number; y: number }) {
    const { me } = this;
    if (this.door) return;
    me.facing = Math.sign(x - me.x) || me.facing;
    me.vx = me.vy = 0;
    Object.assign(me, still);
    this.sound.swing();
    this.hint = '';
    this.door = { t: 0, from: me.x, x, to };
  }

  private stepDoor(door: NonNullable<Game['door']>) {
    const { me } = this;
    door.t++;
    if (door.t <= INTO) {
      me.x = door.from + (door.x - door.from) * ease(door.t / INTO);
      if (Math.abs(door.x - door.from) > 6) me.step += 0.22;
    }
    if (door.t === INTO + SHUT) {
      Object.assign(me, door.to, { facing: 1 });
      this.spawn = { ...door.to };
      this.gather();
      this.enter(placeAt(this.world, me.x / T, me.y / T - 0.5));
      this.snap();
    }
    if (door.t >= INTO + SHUT * 2) this.door = undefined;
  }

  /** On his way out, or flying: nothing else goes on then. */
  get riding() {
    return this.ride.on;
  }
  /** Up in the sky, where the contact details are shown. */
  get ending() {
    return this.flying || this.ride.phase === 'drift';
  }

  private board(launch = false) {
    this.releaseAll();
    this.banner = undefined;
    this.hint = '';
    this.game = false;
    this.aim = undefined;
    this.smashed.clear();
    this.ride.begin(this.me, launch);
  }

  /** On the way through space, still in the drill. */
  get flying() {
    return this.ride.phase === 'cruise' && this.ride.t > 40;
  }

  /** Down again from up there. */
  descend() {
    if (this.ending) this.pressed.add('jump');
  }

  private stepRide(ride: Ride) {
    const { me, held, pressed, cursor } = this;
    const way = (a: Action, b: Action) =>
      (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    // The button held down points the way too.
    const by =
      this.digging && cursor ? Math.sign(Math.round((cursor.x - 0.5) * 6)) : 0;
    ride.step({
      tiles: this.world.tiles,
      sound: this.sound,
      calm: this.calm,
      steer: { x: way('right', 'left') || by, y: way('down', 'up') },
      go: pressed.has('jump') || pressed.has('use'),
      opened: (x0, y0, x1, y1) => this.terrain.touch(x0, y0, x1, y1),
      shake: (n) => (this.shake = this.calm ? 0 : Math.max(this.shake, n)),
      camp: this.ex,
    });
    const { x, y } = ride.aboard ? ride : ride.hero;
    Object.assign(me, { x, y, vx: 0, vy: 0, hurt: 0, on: undefined });
    for (const [machine, t] of this.smashed) this.smashed.set(machine, t + 1);
    if (ride.phase === 'dig' || ride.phase === 'mad') {
      for (const m of this.machines)
        if (
          !this.smashed.has(m) &&
          Math.abs(m.y - 60 - y) < 150 &&
          [-60, 0, 60].some((dx) => ride.gone(m.x + dx, m.y - 40))
        ) {
          this.smashed.set(m, 1);
          this.sound.boom();
        }
      for (const f of this.foes) if (ride.gone(f.x, f.y - 6)) f.dead = true;
    }
    if (ride.phase !== 'over') return;
    const { launch } = ride;
    // All of it back where it was.
    const cut = [...ride.cut.keys()];
    ride.restore(this.world.tiles);
    this.terrain.forget(cut);
    this.smashed.clear();
    tidy();
    this.releaseAll();
    this.poked = false;
    this.spawn = { x, y: GROUND };
    Object.assign(me, this.spawn, { hp: this.hearts, facing: -1, land: 14 });
    this.focus = { ...this.spawn };
    this.bot = { ...this.bot, x: x + 120, y: y - 60 };
    this.gather();
    this.place = undefined;
    this.burst(x, GROUND, 14, ['#fff4dc', '#c8b89a'], 1.6);
    this.banner = {
      title: launch ? 'Back on earth' : 'Reverted',
      line: launch
        ? 'And here comes another one'
        : 'The cave is back to how it was',
      cloth: ['#2e7d4f', '#fff4dc'],
      t: 0,
    };
    this.sound.banner();
  }

  private pet(pet: Pet) {
    const { me, save } = this;
    if (pet.x !== me.x) me.facing = Math.sign(pet.x - me.x);
    this.sound.bounce();
    if (!stroke(pet)) return;
    save.pets.push(pet.kind);
    this.say(friends[pet.kind]);
    this.sound.find();
    this.events.save(save);
  }

  /** The tool in his hand: the last one he took, or any he has. */
  get tool(): Tool | undefined {
    const { tool, items: owned } = this.save;
    return (
      tools.find((t) => t === tool && owned.includes(t)) ??
      tools.find((t) => owned.includes(t))
    );
  }

  /** Takes out the next tool. */
  private next() {
    const mine = tools.filter((tool) => this.has(tool));
    if (!mine.length) return this.say('No tools yet: the shop has some');
    const now = mine[(mine.indexOf(this.tool as Tool) + 1) % mine.length];
    this.save.tool = now;
    this.me.show = 40;
    this.say(items[now].name);
    this.sound.clink();
  }

  /** Whether there is something to aim with. */
  get aims() {
    return !!this.tool && !this.me.dead && !this.play && !this.market;
  }

  /** Which way he aims, as a step of length one. */
  private heading({ x, y }: { x: number; y: number }) {
    const { me, aim, cursor, held } = this;
    let to = { x: me.facing, y: 0 };
    if (aim) to = { ...aim };
    else if (cursor && !this.pad)
      to = {
        x: this.cam.x + cursor.x * this.w - x,
        y: this.cam.y + cursor.y * this.h - y,
      };
    else if (held.has('up'))
      to = { x: held.has('left') || held.has('right') ? me.facing : 0, y: -1 };
    const far = Math.hypot(to.x, to.y) || 1;
    return { x: to.x / far, y: to.y / far };
  }

  /** Where an arc goes, from the hero: the stick, the cursor, or straight on. */
  private throwTo() {
    const { me, aim, cursor } = this;
    let to = { x: me.facing * 90, y: this.held.has('up') ? -70 : 0 };
    if (aim) to = { x: aim.x * 170, y: aim.y * 170 };
    else if (cursor)
      to = {
        x: this.cam.x + cursor.x * this.w - me.x,
        y: this.cam.y + cursor.y * this.h - me.y + 9,
      };
    // The arc that gets there: a steady pace, and as much lift as gravity takes.
    const ticks = Math.max(8, Math.min(70, Math.hypot(to.x, to.y) / 4.6));
    const vx = to.x / ticks;
    const vy = to.y / ticks - 0.075 * (ticks + 1);
    const slow = Math.min(1, 8 / Math.hypot(vx, vy));
    return { x: me.x, y: me.y - 9, vx: vx * slow, vy: vy * slow };
  }

  /** Uses the tool: throws, fires or drops it. */
  toss() {
    const { me, tool } = this;
    if (!tool) return this.next();
    if (me.wait > 0 || me.wind > 0) return;
    if (tool === 'boomerang' && this.shots.some((s) => s.look === tool)) return;
    me.wait = pause[tool];
    const from = this.throwTo();
    const to = this.heading(from);
    if (to.x) me.facing = Math.sign(to.x);
    me.point = Math.atan2(to.y, to.x);
    if (tool !== 'blaster') {
      // Reaches back first, see `letGo`.
      me.show = 0;
      me.wind = WIND;
      // The stick is let go before that, so this is where it goes.
      this.toward = this.aim ? { from, to } : undefined;
      return;
    }
    me.show = 16;
    this.sound.swing();
    this.shots.push(
      makeShot({
        look: 'beam',
        x: from.x + to.x * 10,
        y: from.y + to.y * 8,
        vx: to.x * 7.5,
        vy: to.y * 7.5,
        mine: true,
        r: 4,
        power: 0.5,
        life: 46,
      })
    );
  }

  /** Where the stick pointed when he reached back. */
  private toward?: {
    from: { x: number; y: number; vx: number; vy: number };
    to: { x: number; y: number };
  };

  /** His arm while he throws or catches, forward from hanging straight down. */
  private get throwing() {
    const { me } = this;
    if (me.wind > 0) {
      const u = ease((WIND - me.wind + 1) / WIND);
      return 0.4 - u * 2.7;
    }
    // Over his head and down in front, then back to his side.
    if (me.threw < 5) return -2.3 - 1.4 * ((me.threw + 1) / 5) + Math.PI * 2;
    if (me.threw < 14) return 2.58 - ease((me.threw - 4) / 10) * 1.9;
    if (me.caught < 14) return 1.9 - ease(me.caught / 14) * 1.5;
    return undefined;
  }

  /** Where the hand of that arm is, from his feet. */
  private handAt(arm: number) {
    return {
      x: this.me.facing * (1 + Math.sin(arm) * 9),
      y: -12 + Math.cos(arm) * 8,
    };
  }

  /** Lets go of it, right where his hand is. */
  private letGo() {
    const { me, tool } = this;
    if (!tool || tool === 'blaster') return;
    const { from, to } = this.toward ?? {
      from: this.throwTo(),
      to: this.heading({ x: me.x, y: me.y - 9 }),
    };
    this.toward = undefined;
    me.threw = 0;
    this.sound.swing();
    const hand = this.handAt(-2.3);
    // Not from inside the rock that he leans against.
    const free = !isSolid(this.tile(me.x + hand.x, me.y + hand.y));
    const x = free ? me.x + hand.x : me.x;
    const y = free ? me.y + hand.y : me.y - 9;
    if (tool === 'paint') {
      this.bits.push({
        ...from,
        x,
        y,
        life: 120,
        color: '#e0508a',
        size: 5,
        value: 0,
        ghost: false,
        text: 'paint',
      });
      this.sound.bounce();
    } else if (tool === 'boomerang')
      this.shots.push(
        makeShot({
          look: 'boomerang',
          x,
          y,
          vx: to.x * 6.4,
          vy: to.y * 6.4,
          mine: true,
          r: 7,
          life: 300,
          turn: me.facing * -0.8,
          tone: me.facing,
        })
      );
    else
      this.shots.push(
        makeShot({
          look: 'bomb',
          ...from,
          x,
          y,
          pull: 0.17,
          mine: true,
          life: 75,
        })
      );
  }

  /** The dotted arc while the stick is held. */
  private drawAim(x: number, y: number) {
    const dot = this.throwTo();
    const flat = this.tool === 'boomerang' || this.tool === 'blaster';
    const way = this.heading(dot);
    if (flat) Object.assign(dot, { vx: way.x * 5, vy: way.y * 5 });
    for (let i = 1; i < (flat ? 26 : 60); i++) {
      if (!flat) dot.vy = Math.min(5, dot.vy + 0.15);
      dot.x += dot.vx;
      dot.y += dot.vy;
      if (isSolid(this.tile(dot.x, dot.y))) break;
      if (i % 4 === 0)
        this.pen.box(dot.x - x - 1, dot.y - y - 1, 3, 3, '#ff9ac0', inks.k);
    }
  }

  /** Puts a block down in front of the hero, or below in mid-air. */
  private lay() {
    const { me } = this;
    const x = Math.floor(me.x / T);
    const y = Math.floor((me.y - 6) / T);
    const spots: [number, number][] =
      me.air > 2
        ? [[x, Math.floor((me.y + 4) / T)]]
        : [
            [x + me.facing, y],
            [x + me.facing, y - 1],
          ];
    for (const [tx, ty] of spots) {
      if (ty < SKY || tx < 1 || tx >= MAP_W - 1) continue;
      const tile = this.world.tiles[at(tx, ty)];
      if (tile !== Tile.air && tile !== Tile.liquid) continue;
      if (
        tx * T < me.x + HALF &&
        (tx + 1) * T > me.x - HALF &&
        ty * T < me.y - 0.5 &&
        (ty + 1) * T > me.y - TALL
      )
        continue;
      this.blocks--;
      this.pools = this.pools.filter((pool) => pool.x !== tx || pool.y !== ty);
      this.setTile(tx, ty, Tile.plank);
      this.sound.dig();
      return;
    }
  }

  private take(item: Fixture) {
    this.save.items.push(item);
    if (item === 'heart') this.me.hp = this.hearts;
    if (isTool(item)) this.save.tool = item;
    const { name, does } = items[item];
    if (!this.market) this.say(`${name}: ${does.toLowerCase()}`);
    this.sound.find();
    this.burst(this.me.x, this.me.y - 16, 16, ['#ffc93d', '#fff4dc'], 2.4);
    this.events.save(this.save);
  }

  private stepFoes() {
    const { me } = this;
    const slow = this.has('limiter');
    for (const f of this.foes) {
      const far = Math.abs(f.x - me.x) + Math.abs(f.y - me.y);
      if (f.dead || far > 700) continue;
      if (slow && far < 190 && this.ticks % 3) continue;
      if (
        f.look === 'ghost' &&
        Math.sign(f.x - me.x) === me.facing &&
        f.flash === 0
      )
        f.t++;
      else {
        const { gravity: pull = 1 } = this.regionAt(f.x / T, f.y / T - 0.5);
        const gravity = 0.25 * pull;
        const act = stepFoe(f, this.ground, me.x, me.y, gravity);
        if (act === 'burnt') {
          f.dead = true;
          this.explode(f.x, f.y);
          continue;
        }
        if (act) this.spit(f);
      }
      if (
        me.dead ||
        Math.abs(f.x - me.x) > f.w / 2 + HALF ||
        f.y - f.h > me.y ||
        f.y < me.y - TALL
      )
        continue;
      if (me.roll > 0 || me.dive === 'dive') {
        if (f.flash) continue;
        this.beat(f, me.facing);
        if (me.dive) {
          Object.assign(me, { dive: '', vy: -4.2, jumps: 1, spin: 0.01 });
          me.vx = me.facing * 2;
        }
      } else if (me.vy > 0.3 && me.y < f.y - f.h * 0.35) {
        me.vy = this.held.has('jump') ? -5 : -3.4;
        me.air = CAN_JUMP;
        this.beat(f, 0);
      } else if (f.look === 'fuse') continue;
      else if (f.tough) this.hurt(f.x);
      else if (f.rest === 0) {
        // The ones up here only bump into him.
        f.rest = 40;
        f.facing = Math.sign(f.x - me.x) || 1;
        me.vx = -f.facing * 2.4;
        me.vy = Math.min(me.vy, -1.6);
        this.sound.bounce();
      }
    }
    this.foes = this.foes.filter((f) => !f.dead);
  }

  /** What a creature from the deep throws. */
  private spit(f: Foe) {
    const y = f.y - f.h / 2;
    const far = Math.hypot(this.me.x - f.x, this.me.y - 8 - y) || 1;
    this.shots.push(
      makeShot({
        look: f.look === 'spam' ? 'letter' : 'ball',
        x: f.x,
        y,
        vx: ((this.me.x - f.x) / far) * 2.3,
        vy: ((this.me.y - 8 - y) / far) * 2.3,
        life: 170,
      })
    );
    this.sound.swing();
  }

  /** Shrines wake up, and spin faster, while the hero is in front of them. */
  private stepShrines() {
    for (const shrine of this.shrines) {
      const { x, y } = shrine;
      const here = Math.abs(this.me.x - x) < 10 && Math.abs(this.me.y - y) < 6;
      shrine.near += ((here ? 1 : 0) - shrine.near) * 0.08;
      shrine.turn += (1.5 + shrine.near * 2.2) / 60;
    }
  }

  private stepBits() {
    const { me, bot } = this;
    const helped = this.has('bot');
    if (helped) {
      const foe =
        this.ticks % 100 === 0 &&
        this.foes.find(
          (f) => !f.dead && Math.hypot(f.x - bot.x, f.y - 6 - bot.y) < 84
        );
      if (foe) {
        const far = Math.hypot(foe.x - bot.x, foe.y - 6 - bot.y);
        for (let d = 6; d < far; d += 5)
          this.burst(
            bot.x + ((foe.x - bot.x) * d) / far,
            bot.y + ((foe.y - 6 - bot.y) * d) / far,
            1,
            ['#8fffe0'],
            0.2
          );
        this.beat(foe, Math.sign(foe.x - bot.x) || 1);
      }
      // Flies by itself: drifts about somewhere over his shoulder, and only
      // sets off once he is some way away.
      const t = this.ticks / 60;
      const side = bot.x < me.x ? -1 : 1;
      const dx = me.x + side * 24 + Math.sin(t * 0.7) * 15 - bot.x;
      const dy = me.y - 34 + Math.sin(t * 1.1 + 1) * 7 - bot.y;
      const far = Math.hypot(dx, dy) || 1;
      const push = Math.max(0, Math.min(0.2, (far - 7) * 0.0032));
      bot.vx = (bot.vx + (dx / far) * push) * 0.955;
      bot.vy = (bot.vy + (dy / far) * push) * 0.955;
      bot.x += bot.vx;
      bot.y += bot.vy + Math.sin(t * 5) * 0.12;
      // Looks where it flies, and at him when it has nowhere to go.
      const look = Math.abs(bot.vx) > 0.35 ? bot.vx : me.x - bot.x;
      if (Math.abs(look) > (Math.abs(bot.vx) > 0.35 ? 0 : 12))
        bot.turn += (Math.sign(look) - bot.turn) * 0.16;
    }
    for (const b of this.bits) {
      b.life--;
      if (b.value) {
        const d = Math.hypot(me.x - b.x, me.y - 8 - b.y);
        const reach = helped ? 90 : 26;
        if (b.life < 1470 && d < reach) {
          b.vx += ((me.x - b.x) / d) * 0.5;
          b.vy += ((me.y - 8 - b.y) / d) * 0.5 - 0.15;
        }
        if (b.life < 1475 && d < 11 && !me.dead) {
          b.life = 0;
          this.earn(b.value);
          this.sound.commit();
          continue;
        }
      }
      if (
        b.heals &&
        b.life < 1470 &&
        Math.hypot(me.x - b.x, me.y - 8 - b.y) < 14 &&
        !me.dead
      ) {
        b.life = 0;
        me.hp = Math.min(this.hearts, me.hp + 1);
        this.sound.find();
        this.burst(b.x, b.y, 8, ['#ff6a88', '#fff4dc']);
        continue;
      }
      b.vy = Math.min(5, b.vy + (b.hurts ? 0.07 : 0.15));
      if (b.ghost) {
        b.x += b.vx;
        b.y += b.vy;
        continue;
      }
      const wall = isSolid(this.tile(b.x + b.vx, b.y));
      const floor = b.vy > 0 && this.ground.floor(b.x, b.y + b.vy + 3);
      if (
        b.text === 'paint' &&
        (wall || floor || isSolid(this.tile(b.x, b.y + b.vy)))
      ) {
        b.life = 0;
        this.splat(b.x, floor ? b.y - 8 : b.y);
        continue;
      }
      if (b.hurts) {
        if (Math.abs(b.x - me.x) < 8 && Math.abs(b.y - me.y + 7) < 10)
          this.hurt(b.x);
        if (floor) {
          b.life = 0;
          this.burst(b.x, b.y, 6, ['#8c91ab', '#dfe2ea']);
        }
      }
      if (wall) b.vx *= -0.5;
      else b.x += b.vx;
      if (floor) {
        b.vy *= b.vy > 1 ? -0.4 : 0;
        b.vx *= 0.8;
      } else if (b.vy < 0 && isSolid(this.tile(b.x, b.y + b.vy))) b.vy = 0;
      else b.y += b.vy;
    }
    this.bits = this.bits.filter((b) => b.life > 0);

    for (const prop of this.props) {
      if (prop.done || prop.kind === 'lamp') continue;
      if (
        Math.abs(prop.x - me.x) > 11 ||
        prop.y < me.y - 16 ||
        prop.y > me.y + 18
      )
        continue;
      if (prop.kind === 'fossil') {
        this.hint = `fossil: ${prop.what}`;
        continue;
      }
      prop.done = true;
      if (prop.kind === 'commit') {
        this.earn(1);
        this.sound.commit();
        this.burst(prop.x, prop.y - 7, 4, ['#5ec26a']);
      } else if (prop.kind === 'chest') {
        this.sound.find();
        this.drop(prop.x, prop.y - 8, 6);
        if (me.hp < this.hearts) me.hp++;
      } else if (prop.kind === 'item') this.take(prop.what as Fixture);
      else {
        this.save.trophies.push(prop.what as string);
        this.say(trophyNames[prop.what as string]);
        this.sound.find();
        this.burst(prop.x, prop.y - 16, 18, ['#ffc93d', '#fff4dc'], 2.6);
        this.earn(5);
      }
    }
  }

  private splat(x: number, y: number) {
    const region = this.region('splat');
    const mine = this.platforms.filter((p) => p.group === -1);
    if (mine.length >= 3)
      this.platforms.splice(this.platforms.indexOf(mine[0]), 1);
    this.platforms.push({
      kind: 'ledge',
      region,
      x: x - 14,
      y: Math.round(y),
      w: 28,
      dx: 0,
      dy: 0,
      on: true,
      shown: 1,
      belt: 0,
      home: x,
      homeY: y,
      range: 0,
      index: 0,
      group: -1,
      timer: 0,
      ridden: false,
    });
    this.burst(x, y, 14, ['#e0508a', '#ff9ac0', '#f0b040'], 2);
  }

  // --- Drawing -----------------------------------------------------------

  private draw() {
    const { g, pen, w, h, me, art, world } = this;
    const t = this.ticks / 60;
    if (this.play?.inside) {
      this.drawChamber(this.play);
      this.drawAbove(0, 0);
      this.events.drawn?.();
      return;
    }
    const wobble = this.shake > 0 ? this.shake : 0;
    const x = pen.snap(
      this.cam.x + (wobble ? (Math.random() - 0.5) * Math.min(5, wobble) : 0)
    );
    const y = pen.snap(
      this.cam.y + (wobble ? (Math.random() - 0.5) * Math.min(4, wobble) : 0)
    );
    const seen = (px: number, py: number, m = 40) =>
      px > x - m && px < x + w + m && py > y - m && py < y + h + m;
    g.fillStyle = '#0a070e';
    g.fillRect(0, 0, w, h);
    this.surface.draw(pen, x, y, w, h, this.name, this.ex, this.calm ? 0 : t);
    this.terrain.draw(g, 'back', x, y, w, h);
    const lights: Light[] = [];
    if (this.riding) this.ride.drawSky(pen, x, y, w, h, t);
    /** The big drill has been here. */
    const lost = (px: number, py: number) =>
      this.riding && this.ride.gone(px, py - 6);

    for (const wall of this.walls)
      if (
        !this.inPlay(wall.x + wall.sprite.width / 2, wall.y + 90) &&
        seen(wall.x + wall.sprite.width / 2, wall.y, 120) &&
        !lost(wall.x + wall.sprite.width / 2, wall.y + 12)
      ) {
        const wood = wall.medium === 'wood';
        for (const rope of wall.ropes)
          pen.rect(
            rope.x - x,
            rope.y - y,
            wood ? 1 : 3,
            rope.h,
            wood ? '#6b4128' : '#2b2436'
          );
        g.drawImage(wall.sprite, wall.x - x, wall.y - y);
      }
    for (const m of this.machines) {
      if (seen(m.pad, m.y) && !lost(m.pad, m.y))
        this.drawPad(m, x, y, t, lights);
      if (!seen(m.x, m.y - 60, 130)) continue;
      const broken = this.smashed.get(m);
      if (broken) {
        this.drawSmashed(m, broken, x, y, t);
        continue;
      }
      const jolt = m.since < 0.4 && !this.calm ? Math.sin(m.since * 60) : 0;
      this.yielding(this.gone(m.x, m.y, 0), () =>
        pen.at(m.x - x + jolt, m.y - y, () =>
          m.region.machine(pen, {
            t,
            run: m.since,
            count: m.count,
            beat: t / BEAT,
            dx: me.x - m.x,
            dy: me.y - m.y + 60,
          })
        )
      );
      lights.push({
        x: m.x,
        y: m.y - 62,
        r: 150,
        color: rgb(m.region.glow),
        power: m.since < 8 ? 0.85 : 0.6,
      });
    }
    if (y < GROUND)
      pen.at(this.ex - x, GROUND - y, () =>
        this.surface.camp(pen, art, t, {
          goods: wares.map(({ item }) => !this.has(item)),
          mail: this.flag.up,
          touch: this.touch,
          pad: this.pad,
        })
      );
    for (const kind of Object.keys(exhibits) as HallKind[])
      for (const e of exhibits[kind]) {
        if (!seen(e.x, e.y - 60, 140) || lost(e.x, e.y - 40)) continue;
        const near =
          Math.abs(me.x - e.x) < e.w / 2 && Math.abs(me.y - e.y) < 40;
        this.yielding(this.gone(e.x, e.y, e.w / 2), () =>
          drawExhibit(pen, kind, e, e.x - x, e.y - y, t, near, me.x - e.x)
        );
        lights.push({
          x: e.x,
          y: e.y - 62,
          r: e.w * 0.62 + (near ? 26 : 0),
          color: rgb(hallColors[kind][2]),
          power: near ? 0.7 : 0.5,
        });
      }
    if (this.play) this.drawPlay(this.play, x, y, lights);
    const { light } = this.jump ?? {};
    if (light)
      lights.push(
        { ...light, r: 110, color: [143, 255, 224], power: 0.9 },
        { ...light, r: 26, color: [255, 255, 255], power: 1 }
      );
    for (const { kind, x: sx, y: sy, out, near, turn } of this.shrines) {
      // Sinks into the ground while there is a game in front of it.
      const down = ease(this.gone(sx, sy, 30));
      if (down === 1) continue;
      if (!seen(sx, sy) || lost(sx, sy)) continue;
      const draw = () => {
        const sunk = sy - y + down * 60;
        if (isLair(kind))
          drawGate(pen, kind, sx - x, sunk, t, near, {
            out,
            beaten: !out && this.save.beaten.includes(kind),
          });
        else drawShrine(pen, kind, sx - x, sunk, t, near, turn, out);
      };
      if (down) inside(pen, sx - x - 40, sy - y - 100, 80, 100, draw);
      else draw();
      lights.push({
        x: sx,
        y: sy - 32,
        r: 58,
        color: rgb(isLair(kind) ? gates[kind].hue : hallColors[kind][1]),
        power: 0.6 * (1 - down),
      });
    }
    for (const pool of this.pools) {
      const px = pool.x * T;
      const py = pool.y * T;
      if (!seen(px, py) || lost(px + 8, py + 12)) continue;
      const [top, body, spark] = {
        lava: ['#ffe08a', '#f0662e', '#ffb04a'],
        water: ['#a0e0f0', '#2c7098', '#5aa0c0'],
        oil: ['#ffe08a', '#c8842c', '#f0c860'],
      }[pool.region.liquid as 'lava'];
      const open = world.tiles[at(pool.x, pool.y - 1)] !== Tile.liquid;
      pen.rect(px - x, py - y + (open ? 3 : 0), T, open ? 13 : T, body);
      if (open)
        for (let i = 0; i < T; i += 2)
          pen.rect(
            px - x + i,
            py - y + 3 + Math.sin(t * 2 + (px + i) / 7),
            2,
            2,
            top
          );
      const bubble = (t * 0.6 + hash(pool.x, pool.y)) % 1;
      pen.rect(
        px - x + hash(pool.x, 2) * 14,
        py - y + 14 - bubble * 10,
        2,
        1,
        spark
      );
      if (pool.region.liquid !== 'water' && pool.x % 2)
        lights.push({ x: px, y: py, r: 60, color: [255, 150, 70], power: 0.5 });
    }
    if (seen(this.behind.x, this.behind.y)) {
      const { behind } = this;
      backDoor(pen, behind.x - x, behind.y - y);
      lights.push({
        x: behind.x,
        y: behind.y - 30,
        r: 90,
        color: [255, 226, 160],
        power: 0.8,
      });
    }
    this.terrain.draw(g, 'front', x, y, w, h);
    for (const [key, hits] of this.cracks) {
      const px = (key % MAP_W) * T - x;
      const py = Math.floor(key / MAP_W) * T - y;
      if (hits > 0) {
        pen.line(px + 3, py + 2, px + 8, py + 8, '#17111f');
        pen.line(px + 8, py + 8, px + 5, py + 14, '#17111f');
        pen.line(px + 8, py + 8, px + 14, py + 6, '#17111f');
      }
    }
    for (const p of this.platforms)
      if (
        seen(p.x + p.w / 2, p.y, 90) &&
        !this.inPlay(p.x + p.w / 2, p.y) &&
        !lost(p.x + p.w / 2, p.y)
      )
        drawPlatform(pen, p, x, y, t);
    for (const prop of this.props)
      if (
        seen(prop.x, prop.y) &&
        !this.inPlay(prop.x, prop.y) &&
        !lost(prop.x, prop.y)
      )
        this.drawProp(prop, x, y, t, lights);
    for (const f of this.foes)
      if (seen(f.x, f.y) && !this.inPlay(f.x, f.y)) drawFoe(pen, art, f, x, y);
    for (const pet of this.pets)
      if (
        seen(pet.x, pet.y) &&
        !this.inPlay(pet.x, pet.y) &&
        !lost(pet.x, pet.y)
      ) {
        const size = pet.tame ? this.company : 1;
        if (size === 1) drawPet(pen, pet, pet.x - x, pet.y - y);
        else if (size > 0.03)
          pen.at(pet.x - x, pet.y - y, () => {
            pen.g.scale(size, size);
            drawPet(pen, pet, 0, 0);
          });
      }
    if (this.save.merged && seen(this.ex + camp.pad, GROUND - 80, 200))
      this.ride.drawPad(pen, x, y, t);
    if (this.riding || seen(this.ride.x, this.ride.y, 120)) {
      this.ride.draw(pen, x, y, t, this.doll);
      lights.push(...this.ride.lights());
    }
    if (this.fight) {
      this.fight.draw(pen, x, y, t);
      for (const light of this.fight.lights())
        lights.push({ ...light, color: rgb(light.color), power: 0.7 });
    }
    if (this.jump)
      drawJump(pen, this.jump, me, this.doll, x, y, {
        ticks: this.ticks,
        calm: this.calm,
      });
    else if (!this.riding) this.drawHero(x, y);
    if (
      this.play &&
      !this.play.rules.chamber &&
      this.play.shown === 1 &&
      this.fronted(this.play) &&
      !this.play.old
    )
      pen.at(this.play.at.x - PW / 2 - x, this.play.at.y - PH - y, () =>
        this.play?.match.round.front?.(pen)
      );
    if (
      this.has('bot') &&
      !this.waiting &&
      !this.riding &&
      seen(this.bot.x, this.bot.y)
    )
      drawBot(pen, art, this.bot, this.bot.x - x, this.bot.y - y, t);
    for (const b of this.bits) this.drawBit(b, x, y);
    for (const s of this.shots) {
      drawShot(pen, s, s.x - x, s.y - y);
      lights.push({
        x: s.x,
        y: s.y,
        r: 34,
        color: s.mine ? [160, 255, 230] : [255, 190, 130],
        power: 0.7,
      });
    }

    const lamp = this.has('lamp');
    lights.push({
      x: me.x,
      y: me.y - 10,
      r: lamp ? 215 : 105,
      color: [255, 226, 176],
      power: lamp ? 0.95 : 0.7,
    });
    if (this.tour)
      lights.push({
        x: x + w / 2,
        y: y + h / 2,
        r: Math.max(w, h) * 0.7,
        color: [255, 240, 220],
        power: 0.5,
      });
    if (y + h > GROUND) this.darkness.draw(g, x, y, this.ambient, lights);
    if (this.jump && this.away) this.smear(this.jump);
    this.fight?.drawMarks(pen, x, y, t);
    if (!this.riding) {
      if (this.aim && this.aims) this.drawAim(x, y);
      this.drawMark(x, y);
    }
    this.drawAbove(x, y);
    this.events.drawn?.();
  }

  /** A machine that the big drill went through. */
  private drawSmashed(
    m: Machine,
    since: number,
    x: number,
    y: number,
    t: number
  ) {
    const { pen } = this;
    if (since > WRECKED || this.calm) return;
    pen.at(m.x - PW / 2 - x, m.y - PH - y, () =>
      drawWreck(
        pen,
        'the drill',
        aside(pen, 'game', () =>
          pen.at(PW / 2, PH, () =>
            m.region.machine(pen, {
              t,
              run: m.since,
              count: m.count,
              beat: t / BEAT,
              dx: 0,
              dy: 0,
            })
          )
        ),
        since + 12,
        { l: -24, r: PW + 24, top: -80 },
        m.region.rock
      )
    );
  }

  /** The last picture of a trip, and what was seen before the middle. */
  private readonly trail = [makeCanvas(1, 1), makeCanvas(1, 1)];

  /** Streaks along the way of a trip, which also hide the part left out. */
  private smear(jump: Jump) {
    const { g, canvas, trail } = this;
    const { fine } = this.pen;
    const { vx, vy, path } = jump;
    const speed = Math.hypot(vx, vy);
    if (!path || speed < 5) return;
    const [now, old] = trail;
    for (const each of trail)
      if (each.width !== canvas.width || each.height !== canvas.height)
        Object.assign(each, { width: canvas.width, height: canvas.height });
    const past = jump.gone - Math.ceil(jump.trip / 2);
    // What was drawn last on the near side stays for a moment.
    if (past < 0) {
      context(old).clearRect(0, 0, old.width, old.height);
      context(old).drawImage(canvas, 0, 0);
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (past >= 0 && past < 8) {
      g.globalAlpha = 1 - (past + 1) / 9;
      g.drawImage(old, -vx * fine * (past + 1), -vy * fine * (past + 1));
    }
    context(now).clearRect(0, 0, now.width, now.height);
    context(now).drawImage(canvas, 0, 0);
    // Each copy a little further back, by whole pixels.
    const step = Math.min(7, speed / 6) / speed;
    for (let i = 1; i < 6; i++)
      for (const way of [-1, 1]) {
        g.globalAlpha = 0.6 / (i + 1);
        g.drawImage(
          now,
          Math.round(vx * step * i * way) * fine,
          Math.round(vy * step * i * way) * fine
        );
      }
    g.restore();
  }

  private drawPad(
    m: Machine,
    x: number,
    y: number,
    t: number,
    lights: Light[]
  ) {
    const { pen } = this;
    const px = m.pad - x;
    const py = m.y - y;
    const lit = this.save.seen.includes(m.region.id);
    pen.box(px - 13, py - 4, 26, 4, '#5a5468', inks.k, '#8d93a6');
    pen.rect(px - 9, py - 5, 18, 2, lit ? '#8fffe0' : '#2b4a4e');
    if (!lit) return;
    pen.g.save();
    for (let i = 0; i < 3; i++) {
      const v = (t * 0.5 + i / 3) % 1;
      pen.g.globalAlpha = Math.sin(v * Math.PI) * 0.7;
      pen.rect(px - 8 + v * 2, py - 7 - v * 22, 16 - v * 4, 1, '#8fffe0');
    }
    pen.g.globalAlpha = 0.12;
    pen.rect(px - 8, py - 30, 16, 25, '#8fffe0');
    pen.g.restore();
    lights.push({
      x: m.pad,
      y: m.y - 12,
      r: 46,
      color: [143, 255, 224],
      power: 0.5,
    });
  }

  private drawProp(
    prop: Prop,
    x: number,
    y: number,
    t: number,
    lights: Light[]
  ) {
    const { pen, art } = this;
    const px = prop.x - x;
    const py = prop.y - y;
    const bob = Math.sin(t * 2.4 + prop.x) * 1.5;
    if (prop.kind === 'lamp') {
      // Hangs from whatever is above it.
      let top = prop.y - T;
      while (top > prop.y - 90 && !isSolid(this.tile(prop.x, top))) top -= T;
      pen.rect(
        px,
        Math.floor(top / T) * T + T - y,
        1,
        py - 8 - (Math.floor(top / T) * T + T - y),
        '#17111f'
      );
      pen.sprite(art.lantern, px, py);
      lights.push({
        x: prop.x,
        y: prop.y - 5,
        r: 95,
        color: rgb(prop.region.glow),
        power: 0.75,
      });
    } else if (prop.kind === 'commit') {
      if (!prop.done) pen.sprite(art.commit, px, py - 4 + bob);
    } else if (prop.kind === 'chest')
      pen.sprite(prop.done ? art.chestOpen : art.chest, px, py);
    else if (prop.kind === 'fossil')
      pen.sprite(art.fossil, px, py - 2, { alpha: 0.75 });
    else {
      const [light, mid, dark] = prop.region.platform;
      pen.box(px - 9, py - 5, 18, 5, mid, inks.k, light, dark);
      pen.box(px - 6, py - 9, 12, 4, mid, inks.k, light, dark);
      if (prop.done) return;
      pen.sprite(
        prop.kind === 'trophy'
          ? art.trophy
          : art[items[prop.what as Fixture].art],
        px,
        py - 12 + bob
      );
      lights.push({
        x: prop.x,
        y: prop.y - 14,
        r: 56,
        color: [255, 220, 140],
        power: 0.7,
      });
      if (Math.floor(t * 4) % 3 === 0)
        pen.rect(
          px + 8 * Math.sin(t * 9),
          py - 18 + 6 * Math.cos(t * 7),
          1,
          1,
          '#ffffff'
        );
    }
  }

  private drawBit(b: Bit, x: number, y: number) {
    const { pen } = this;
    const px = b.x - x;
    const py = b.y - y;
    if (b.value && b.life < 200 && b.life % 8 < 4) return;
    if (b.hurts) pen.sprite(this.art.rockfall, px, py + 4);
    else if (b.heals)
      pen.sprite(this.art.heart, px, py + 3 + Math.sin(this.ticks / 8));
    else if (b.text === 'paint') drawBlob(pen, px, py, b.life);
    else if (b.text)
      pen.text(b.text, px, py - 7, b.color, {
        align: 'center',
        outline: '#17111f',
      });
    else if (b.value) pen.sprite(this.art.commit, px, py + 3);
    else pen.rect(px, py, b.size, b.size, b.color);
  }

  /** In a dash, or still flying on from it. */
  private get dashing() {
    const { me } = this;
    return (
      me.dash > 0 ||
      (me.dashed &&
        me.air > 0 &&
        !me.wall &&
        me.jumps === me.kept &&
        me.vx * me.facing > 1.7 &&
        me.vy > -0.1 &&
        me.vy < 2)
    );
  }

  private pose(): Pose {
    const { me } = this;
    if (me.hurt >= 62) return 'hurt';
    if (me.climbing) return 'climb';
    if (me.dive === 'dive') return 'dive';
    if (this.dashing) return 'dash';
    if (me.spin > 0) return 'roll';
    if (me.dive) return 'slam';
    if (me.wall) return 'wall';
    if (me.air === 0 && Math.abs(me.vx) < 0.6 && (me.duck || me.land > 0))
      return 'crouch';
    if (me.air > 3) return me.vy < 0.4 ? 'jump' : 'fall';
    return Math.abs(me.vx) > 0.35 ? 'run' : 'stand';
  }

  /** Corners around the rock that the mouse would dig. */
  private drawMark(x: number, y: number) {
    const { me, pen } = this;
    if (this.touch || this.pad || this.play || this.jump || me.dead) return;
    const rock = this.aimed()?.rock;
    if (!rock) return;
    const left = rock.tx * T - x;
    const top = rock.ty * T - y;
    for (const [cx, cy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      for (const [grow, color] of [
        [1, inks.k],
        [0, '#fff4dc'],
      ] as const) {
        const px = left + cx * (T - 4);
        const py = top + cy * (T - 4);
        pen.rect(
          px - grow,
          top + cy * (T - 1) - grow,
          4 + grow * 2,
          1 + grow * 2,
          color
        );
        pen.rect(
          left + cx * (T - 1) - grow,
          py - grow,
          1 + grow * 2,
          4 + grow * 2,
          color
        );
      }
  }

  /** Where the pick is on its way down, from straight up. */
  private get swinging() {
    const { me } = this;
    const u = 1 - (me.swing - 2) / 13;
    const base = me.dir[1] > 0 ? 2.2 : me.dir[1] < 0 ? -0.9 : 0.55;
    return base - 2.2 + Math.min(1, u * 1.8) * 2.2;
  }

  /** In the way of a game that takes place in the room. */
  private inPlay(x: number, y: number) {
    const { play } = this;
    return (
      !!play &&
      !play.rules.chamber &&
      play.shown > 0.4 &&
      Math.abs(x - play.at.x) < PW / 2 + 12 &&
      y > play.at.y - PH - 10 &&
      y < play.at.y + 4
    );
  }

  private drawHero(x: number, y: number) {
    const { me, pen, art, g, play } = this;
    if (me.dead > 1 || this.jump || this.waiting) return;
    if (play && play.shown === 1 && this.actor?.hide) return;
    // Walks into the dark of the door.
    const gone = play?.rules.chamber
      ? Math.max(0, Math.min(1, (play.shown * DOOR - 42) / 16))
      : this.door
        ? Math.max(0, 1 - Math.abs(this.door.t - INTO - SHUT) / 14)
        : 0;
    if (gone === 1) return;
    if (gone) {
      const { doll } = this;
      g.save();
      g.globalAlpha = 1 - gone;
      doll.draw(pen, me.x - x, me.y - y, { back: true });
      g.restore();
      return;
    }
    if (me.hurt > 0 && me.hurt < 62 && me.hurt % 8 < 4) return;
    const px = me.x - x;
    const py = me.y - y;
    const flip = me.facing < 0;
    for (const { x: gx, y: gy, left, art: was } of this.ghosts) {
      g.save();
      g.globalAlpha = (left / GHOST) ** 1.6 * 0.6;
      g.drawImage(was, gx - x - ROOM, gy - y - ROOM - 8, ROOM * 2, ROOM * 2);
      g.restore();
    }
    if (this.dashing)
      drawJet(
        pen,
        px,
        py,
        flip,
        this.ticks,
        me.dash > 0 ? 1 : Math.max(0, 1 - me.vy / 1.2)
      );
    if (me.swing > 2) {
      g.save();
      g.translate(px, py - 10);
      if (flip) g.scale(-1, 1);
      g.rotate(this.swinging);
      g.drawImage(art.pick, 2, -10);
      g.restore();
    }
    const { tool } = this;
    const arm = this.throwing;
    const thrown = tool && tool !== 'blaster' ? tool : undefined;
    // Behind him while he reaches back.
    if (thrown && arm !== undefined && me.wind > 0) {
      const hand = this.handAt(arm);
      drawThrown(
        pen,
        thrown,
        px + hand.x,
        py + hand.y,
        me.facing * (arm * 0.35)
      );
    }
    if (me.show > 0 && tool && me.swing <= 2)
      pen.at(px + me.facing * 6, py - 8, () => {
        // Kicks back a little when it goes off.
        const kick = Math.max(0, me.show - 10);
        if (flip) g.scale(1, -1);
        g.rotate(flip ? -me.point : me.point);
        const it = art[items[tool].art];
        g.drawImage(it, 1 - kick, -it.height / 2);
      });
    this.doll.draw(pen, px, py, {
      flip,
      back: me.climbing,
      spaced: this.place?.id === 'moonqwake',
      blink: this.ticks % 210 < 8,
      spin: me.spin,
    });
    // Caught, and put away on his back.
    if (thrown === 'boomerang' && arm !== undefined && me.caught < 14) {
      const hand = this.handAt(arm);
      const u = ease(Math.max(0, me.caught - 5) / 8);
      drawThrown(
        pen,
        thrown,
        px + hand.x * (1 - u) - me.facing * 4 * u,
        py + hand.y * (1 - u) - 11 * u,
        me.facing * (1 - u) * 1.2
      );
    }
    if (this.book) drawBook(this.pen, this.book, me.facing, px, py);
    else if (this.has('shield') && me.shield <= 0)
      pen.sprite(art.shield, px + me.facing * 5, py - 2, { flip });
  }

  /** Red over everything after a hit, and around the edges on the last heart. */
  private drawPain() {
    const { g, w, h, me, tint } = this;
    g.save();
    if (tint.left > 0) {
      g.globalAlpha = (tint.left / 32) * (this.calm ? 0.2 : 0.32);
      g.fillStyle = tint.color;
      g.fillRect(0, 0, w, h);
    }
    if (me.hp <= 1) {
      if (this.edge?.width !== w || this.edge.height !== h)
        this.edge = redEdge(w, h);
      // Beats like a heart, about once a second.
      g.globalAlpha = this.calm
        ? 0.8
        : 0.7 + 0.3 * Math.sin((this.ticks / 60) * Math.PI * 2);
      g.drawImage(this.edge, 0, 0);
    }
    g.restore();
  }

  /** Banner, hearts and speech: not touched by the dark. */
  private drawAbove(x: number, y: number) {
    const { g, pen, canvas, near, view, size: whole } = this;
    const size = whole * this.sharp;
    const world = { w: this.w, h: this.h, fine: pen.fine };
    // Goes by the page, however near the world is.
    const by = size / near.rest;
    const aside = (1 - 1 / near.rest) / 2;
    g.save();
    g.setTransform(by, 0, 0, by, canvas.width * aside, canvas.height * aside);
    pen.fine = size;
    Object.assign(this, view);
    this.drawOver(
      (this.me.x - x) * (world.fine / by) - (canvas.width * aside) / by,
      (this.me.y - y) * (world.fine / by) - (canvas.height * aside) / by
    );
    g.restore();
    pen.fine = world.fine;
    this.w = world.w;
    this.h = world.h;
    if (this.door && this.door.t > INTO)
      this.pinhole(
        Math.abs(this.door.t - INTO - SHUT) / SHUT,
        this.me.x - this.cam.x,
        this.me.y - this.cam.y - 14
      );
    if (this.play) {
      this.hide(this.play);
      this.drawWords(this.play);
    }
  }

  /** `px` and `feet` are where the hero is. */
  private drawOver(px: number, feet: number) {
    const { pen, art, w, me } = this;
    if (this.jump && this.calm) {
      // Without a journey: dark for the moment it changes places.
      const near = 1 - Math.abs(this.jump.t - APART) / 11;
      if (near > 0) {
        pen.g.save();
        pen.g.globalAlpha = near;
        pen.rect(0, 0, w, this.h, '#0a070e');
        pen.g.restore();
      }
    }
    this.drawPain();
    if (this.waiting) return;
    if (this.riding)
      return this.ride.drawOver(pen, w, this.h, this.touch, this.pad);
    // Hearts and commits, straight on the picture.
    // Phones have round corners.
    const m = this.touch ? 13 : 8;
    const { play } = this;
    const stage =
      play && (play.phase === 'on' || play.phase === 'end')
        ? play.match.stage
        : undefined;
    // In a game the hearts and the count are the game's own.
    const all = stage ? (play?.rules.lives ?? 0) : this.hearts;
    const left = stage ? stage.lives : me.hp;
    for (let i = 0; i < all; i++)
      pen.sprite(i < left ? art.heart : art.heartEmpty, m + 5 + i * 10, m + 8);
    pen.sprite(art.commit, m + 5, m + 21);
    const score = stage
      ? `${stage.score} of ${stage.goal}`
      : String(this.save.commits);
    pen.text(score, m + 12, m + 12, '#fff4dc', { outline: '#17111f' });
    if (this.blocks > 0 && !stage) {
      const bx = m + 20 + pen.width(score);
      pen.box(bx, m + 14, 7, 7, '#b98a52', inks.k, '#dcb47c');
      pen.text(String(this.blocks), bx + 11, m + 12, '#fff4dc', {
        outline: '#17111f',
      });
    }
    if (!play && !this.jump && !this.fight) {
      const { name, deep } = this.where;
      const down = deep ? `${deep} m down` : 'surface';
      const { danger } = this;
      pen.poly(
        [
          [m + 1, m + 30],
          [m + 9, m + 30],
          [m + 5, m + 36],
        ],
        inks.k
      );
      for (let i = 0; i < 3; i++)
        pen.rect(m + 2 + i, m + 30 + i, 7 - i * 2, 1, '#7ad3e8');
      pen.text(down, m + 12, m + 26, danger ? '#ff8a6a' : '#fff4dc', {
        outline: '#17111f',
      });
      if (danger) skull(pen, m + 6, m + 48, Math.sin(this.ticks / 40) * 0.1);
      // The banner says it too.
      if (name && !this.banner && !this.place?.hall)
        pen.text(name, m + 18 + pen.width(down), m + 26, '#ffc93d', {
          outline: '#17111f',
        });
    }

    const { tool } = this;
    if (tool && !play && !this.jump) {
      // What is in his hand, and how soon it is ready again.
      const tx = m + (this.danger && !this.fight ? 27 : 7);
      pen.sprite(art[items[tool].art], tx, m + 53);
      const left = me.wait / pause[tool];
      if (left > 0) {
        pen.rect(tx - 6, m + 56, 13, 3, inks.k);
        pen.rect(tx - 5, m + 57, 11 * (1 - left), 1, '#8fffe0');
      }
    }
    // In the halls the hint goes on the floor, clear of the displays.
    // Over a shrine beside him too: its picture would be behind the words.
    const shrine = this.shrines.some(
      (s) => Math.abs(me.x - s.x) < 34 && Math.abs(me.y - s.y) < 6
    );
    // At the camp it goes over the cups, and to where "contact" is.
    const lift =
      this.hint === 'hackathon wins' && me.y <= GROUND
        ? -50
        : this.hint === 'write to me'
          ? -24
          : shrine
            ? -18
            : this.place?.hall && this.exhibit()
              ? 46
              : 0;
    const py = feet + lift;
    const talk = this.note?.text ?? this.hint;
    const plays = this.game && !this.note;
    if (
      !me.dead &&
      !this.play &&
      !this.market &&
      !this.jump &&
      (talk || plays)
    ) {
      const { touch } = this;
      const plain = this.note || this.hint.startsWith('fossil');
      const parts: [key: string, label: string][] = [];
      if (plays) parts.push(touch ? ['', 'tap it to play'] : ['E', 'play']);
      if (talk && !(plays && touch))
        parts.push([touch || plain ? '' : plays ? 'R' : 'E', talk]);
      if (this.pad)
        for (const part of parts)
          part[0] = { E: 'B', R: 'Y' }[part[0]] ?? part[0];
      const wide = parts.map(
        ([key, label]) => (key ? 13 : 0) + pen.width(label) + 2
      );
      const all = wide.reduce((a, b) => a + b, (parts.length - 1) * 9);
      let left = Math.max(4, Math.min(w - all - 6, px - all / 2));
      const press = Math.floor(this.ticks / 24) % 2;
      parts.forEach(([key, label], i) => {
        if (key && this.pad) drawButton(pen, left, py - 40 + press, key);
        else if (key) {
          pen.box(
            left,
            py - 40 + press,
            11,
            13 - press,
            '#fff4dc',
            inks.k,
            '#ffffff',
            '#c8b89a'
          );
          pen.text(key, left + 5.5, py - 39 + press, inks.k, {
            align: 'center',
          });
        }
        pen.text(label, left + (key ? 15 : 2), py - 38, '#fff4dc', {
          outline: '#17111f',
        });
        left += wide[i] + 9;
      });
    }

    if (this.fight && !this.jump)
      drawBossBar(pen, this.fight, w, this.h > w ? 74 : 26);
    if (this.market) this.drawMarket(this.market);
    if (this.banner) drawBanner(pen, this.banner, w, this.h, this.calm);
  }

  private drawMarket(market: Market) {
    market.draw(this.pen, this.w, this.h, {
      owned: (item) => this.has(item),
      inHand: this.tool,
      commits: this.save.commits,
      keys: this.pad ? 'pad' : this.touch ? undefined : 'keys',
    });
  }
}
