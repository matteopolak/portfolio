/*
 * Lays the cave out. Pure data in, pure data out, so `node --test` can check
 * that every world can be finished.
 *
 * Rooms stand in uneven rows, the deeper the older, each with one job in it.
 * A room is a hall for the machine, of any width and height, and mostly one or
 * two handmade chambers (rooms.ts) beside it, higher or lower. What is between
 * the rooms is ordinary cave: tunnels, caverns and shafts.
 */
import { noise, random } from '../engine/pix.ts';
import { ROOM_H, den, rooms } from './rooms.ts';

export const MAP_W = 240;
/** The ground is painted, and counted, in strips this many tiles high. */
export const REGION_H = 16;
/** Rows of open sky above the ground. */
export const SKY = 24;
/** Strips of the cave. */
export const ROWS = 18;

/** From new to old. The first of a row is on the way straight down. */
export const strata: readonly (readonly string[])[] = [
  ['mai-swe', 'minecraft', 'uoplan'],
  ['shopify-swe', 'bronify', 'owl', 'wary'],
  ['solace-swe', 'splat', 'grill'],
  ['axum-codec', 'ira', 'miner', 'crave'],
  ['ciena-swe', 'basket', 'quasi', 'moonqwake'],
  ['noteboard', 'statpixel', 'name-index'],
  ['baerscript', 'jukebox', 'stock-predict'],
  ['core'],
];

/**
 * The halls of fame lie under the cave: which strips each of them has. There is
 * rock between them, so that none can be seen from another.
 */
export const HALL_ROWS = { jobs: [1], projects: [4, 5], wins: [8] } as const;
export type HallKind = keyof typeof HALL_ROWS;
/** The lairs of the big ones, side by side in one strip under the halls. */
export const lairs = ['bug', 'leak', 'daemon'] as const;
/** The room beside which the gate to each of them is. */
export const dens: Record<Lair, string> = {
  bug: 'solace-swe',
  leak: 'ciena-swe',
  daemon: 'baerscript',
};
export type Lair = (typeof lairs)[number];
const LAIR_ROW = 11;
/** The bay behind the last door: its strip, and what is open of it. */
const BAY = { row: 1, x: 196, w: 40 };
/** Inside of a lair, in tiles. */
const LAIR_W = 40;
/** Strips of the cave, the halls and the lairs together. */
export const DEEP = ROWS + 13;
export const MAP_H = SKY + DEEP * REGION_H + 2;
/** The last row of tiles a room may use. */
const BOTTOM = SKY + ROWS * REGION_H - 3;
/** How far the halls reach from the middle, in tiles. */
const HALL_HALF = { jobs: 38, projects: 58, wins: 42 };

export const Tile = {
  air: 0,
  rock: 1,
  ledge: 2,
  ladder: 3,
  spikes: 4,
  liquid: 5,
  ore: 6,
  /** Cannot be dug. */
  bedrock: 7,
  /** Put down by the player. */
  plank: 8,
} as const;

type ThingKind =
  | 'walk'
  | 'fly'
  | 'hop'
  | 'commit'
  | 'chest'
  | 'pedestal'
  | 'lamp'
  | 'sign'
  | 'machine';

export interface Thing {
  kind: ThingKind;
  /** Tile position. */
  x: number;
  y: number;
  region: string;
}

/** A run of `X` tiles. */
export interface Run {
  x: number;
  y: number;
  length: number;
  region: string;
  index: number;
}

/** One box of a room. */
export interface Part {
  /** Index of the room. */
  place: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Row of the ground in it. */
  floor: number;
}

export interface Place {
  id: string;
  /** The box around all of it. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Tile column of the machine's middle, and the row of the ground there. */
  machine: number;
  floor: number;
  /** The side with more room beside the machine. */
  wide: -1 | 1;
  hall?: HallKind;
  lair?: Lair;
  /** A small room of its own around the gate to a lair. */
  den?: Lair;
  /** Where the way out starts. */
  bay?: true;
}
/** A room of the cave itself, that can be walked to. */
export const isRoom = ({ hall, lair, den, bay }: Place) =>
  !hall && !lair && !den && !bay;

export interface World {
  seed: number;
  tiles: Uint8Array;
  places: Place[];
  parts: Part[];
  /** For every tile: 0 is plain cave, else one more than the part it is in. */
  owner: Uint8Array;
  things: Thing[];
  runs: Run[];
  /** Tile column of the hole in the surface. */
  entrance: number;
}

export const at = (x: number, y: number) => y * MAP_W + x;

export const isSolid = (tile: number) =>
  tile === Tile.rock ||
  tile === Tile.ore ||
  tile === Tile.bedrock ||
  tile === Tile.plank;

/** Plain cave changes on the way down. */
export const caves = [
  'cave-roots',
  'cave-stone',
  'cave-crystal',
  'cave-slate',
  'cave-ember',
] as const;
/** Which of them is this many tiles under the grass. The soil is thin. */
export const layerAt = (deep: number) => {
  const u = deep / (ROWS * REGION_H);
  return u < 0.13 ? 0 : u < 0.34 ? 1 : u < 0.56 ? 2 : u < 0.78 ? 3 : 4;
};
export const caveAt = (ty: number) => caves[layerAt(ty - SKY)];

const letters: Record<string, ThingKind> = {
  w: 'walk',
  f: 'fly',
  h: 'hop',
  c: 'commit',
  B: 'chest',
  T: 'pedestal',
  L: 'lamp',
  S: 'sign',
  M: 'machine',
};

const mirror = (room: readonly string[]) =>
  room.map((row) => [...row].reverse().join(''));

type Shape = 'flat' | 'dome' | 'slant' | 'steps' | 'peak';

/** What a room is made of, before it has a position. */
interface Plan {
  id: string;
  hall: { w: number; h: number; shape: Shape; flip: boolean };
  /** Chambers from left to right around the hall. */
  sides: { left?: Side; right?: Side };
  w: number;
  /** Rows above and below the hall's ground. */
  up: number;
  down: number;
}
interface Side {
  room: readonly string[];
  /** Whose gate it is for, if it is for one. */
  den?: Lair;
  /** How much lower its ground is; negative is higher. */
  drop: number;
}
/** Columns between a hall and a chamber that is higher or lower. */
const LINK = 4;
const widthOf = (side?: Side) =>
  side ? side.room[0].length + (side.drop ? LINK : 0) : 0;

function attempt(seed: number): World | undefined {
  const rnd = random(seed);
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <Item>(list: readonly Item[]) =>
    list[Math.floor(rnd() * list.length)];
  const tiles = new Uint8Array(MAP_W * MAP_H);
  const owner = new Uint8Array(MAP_W * MAP_H);
  const places: Place[] = [];
  const parts: Part[] = [];
  const things: Thing[] = [];
  const runs: Run[] = [];
  tiles.fill(Tile.rock, at(0, SKY));

  const names = Object.keys(rooms);
  let deck: string[] = [];
  const draw = () => {
    if (!deck.length) {
      deck = [...names];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
    }
    const room = rooms[deck.pop() as string];
    return rnd() < 0.5 ? room : mirror(room);
  };
  const carve = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if (isSolid(tiles[at(x, y)])) tiles[at(x, y)] = Tile.air;
  };
  const drop = () => pick([0, 0, 0, 7, 8, 9, -7, -8]);

  const plan = (id: string, tight: boolean): Plan => {
    if (id === 'core')
      return {
        id,
        hall: { w: 44, h: 17, shape: 'dome', flip: false },
        sides: {},
        w: 44,
        up: 15,
        down: 1,
      };
    const hall = {
      w: int(25, tight ? 28 : 34),
      h: int(15, 21),
      shape: pick(['flat', 'dome', 'slant', 'steps', 'peak'] as const),
      flip: rnd() < 0.5,
    };
    const lair = lairs.find((each) => dens[each] === id);
    const count = lair
      ? tight
        ? 1
        : pick([1, 1, 2])
      : tight
        ? rnd() < 0.25
          ? 0
          : 1
        : pick([0, 1, 1, 1, 2]);
    const sides: Plan['sides'] = {};
    const first = rnd() < 0.5 ? 'left' : 'right';
    if (count)
      sides[first] = lair
        ? { room: den, den: lair, drop: 0 }
        : { room: draw(), drop: drop() };
    if (count > 1)
      sides[first === 'left' ? 'right' : 'left'] = {
        room: draw(),
        drop: drop(),
      };
    const drops = [sides.left, sides.right].map((side) => side?.drop);
    return {
      id,
      hall,
      sides,
      w: hall.w + widthOf(sides.left) + widthOf(sides.right),
      up: Math.max(
        hall.h - 2,
        ...drops.map((d) => (d === undefined ? 0 : 14 - d))
      ),
      down: Math.max(1, ...drops.map((d) => (d === undefined ? 0 : d + 1))),
    };
  };

  const part = (place: number, x: number, y: number, w: number, h: number) => {
    parts.push({ place, x, y, w, h, floor: y + h - 2 });
    for (let ty = y; ty < y + h; ty++)
      owner.fill(parts.length, at(x, ty), at(x + w, ty));
  };

  const chamber = (
    room: readonly string[],
    ox: number,
    oy: number,
    id: string
  ) =>
    room.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        const i = at(ox + x, oy + y);
        if (c === '#') tiles[i] = Tile.rock;
        else if (c === 'o') tiles[i] = Tile.ore;
        else if (c === '=') tiles[i] = Tile.ledge;
        else if (c === 'H') tiles[i] = Tile.ladder;
        else if (c === '^') tiles[i] = Tile.spikes;
        else if (c === '~') tiles[i] = Tile.liquid;
        else {
          tiles[i] = Tile.air;
          if (c === 'X') {
            if (row[x - 1] === 'X') continue;
            let length = 1;
            while (row[x + length] === 'X') length++;
            runs.push({
              x: ox + x,
              y: oy + y,
              length,
              region: id,
              index: runs.length,
            });
          } else if (letters[c])
            things.push({ kind: letters[c], x: ox + x, y: oy + y, region: id });
        }
      }
    });

  /** Digs the hall for a machine: flat ground under a roof of some shape. */
  const dig = (
    { w, h, shape, flip }: Plan['hall'],
    x: number,
    floor: number,
    machine: number
  ) => {
    const top = floor - h + 2;
    for (let i = 1; i < w - 1; i++) {
      const u = (flip ? w - 1 - i : i) / (w - 1);
      const side = Math.abs(u * 2 - 1);
      const low = h - 8;
      let roof = 1;
      if (shape === 'dome') roof += (1 - Math.sqrt(1 - side ** 3)) * low;
      else if (shape === 'slant') roof += u * low * 0.8;
      else if (shape === 'steps')
        roof += u > 0.78 ? low * 0.8 : u > 0.6 ? low * 0.4 : 0;
      else if (shape === 'peak') roof += side * low * 0.7;
      // The machine and its sign need their height whatever the shape is.
      const near = Math.abs(x + i - machine);
      const limit = h - 13 + Math.max(0, near - 7);
      const from = top + Math.round(Math.max(1, Math.min(roof, limit, h - 6)));
      carve(x + i, x + i, from, floor - 1);
    }
  };

  /** Puts a room where the left end is at `x` and the hall's ground at `floor`. */
  const build = (
    { id, hall, sides, w, up, down }: Plan,
    x: number,
    floor: number
  ) => {
    const n = places.length;
    const hx = x + widthOf(sides.left);
    const top = floor - hall.h + 2;
    const left = 11;
    const machine =
      id === 'core' ? hx + hall.w / 2 : hx + int(left, hall.w - left);
    /** The one with a gate counts as a room of its own. */
    let gate: Place | undefined;
    part(n, hx, top, hall.w, hall.h);
    dig(hall, hx, floor, machine);
    for (const way of [-1, 1] as const) {
      const side = way < 0 ? sides.left : sides.right;
      if (!side) continue;
      const low = floor + side.drop;
      const wide = side.room[0].length;
      const edge = way < 0 ? hx - 1 : hx + hall.w;
      const gap = side.drop ? LINK : 0;
      const cx = way < 0 ? edge - gap - wide + 1 : edge + gap;
      part(side.den ? n + 1 : n, cx, low - 14, wide, ROOM_H);
      if (side.den)
        gate = {
          id: `den-${side.den}`,
          x: cx,
          y: low - 14,
          w: wide,
          h: ROOM_H,
          machine: cx + wide / 2,
          floor: low,
          wide: 1,
          den: side.den,
        };
      chamber(side.room, cx, low - 14, id);
      const inner = way < 0 ? cx + wide - 1 : cx;
      const wall = way < 0 ? hx : hx + hall.w - 1;
      carve(inner, inner, low - 4, low - 1);
      carve(wall, wall, floor - 4, floor - 1);
      if (!gap) continue;
      // A shaft with a ladder between the two heights.
      const from = way < 0 ? edge - gap + 1 : edge;
      const roof = Math.min(low, floor) - 5;
      const base = Math.max(low, floor);
      part(n, from, roof, gap, base + 2 - roof);
      carve(from, from + gap - 1, roof + 1, base - 1);
      for (let y = Math.min(low, floor); y < base; y++)
        tiles.fill(Tile.ladder, at(from + 1, y), at(from + 3, y));
      // No gap to fall into on the way from the ladder to the higher floor.
      for (const x of [from, from + 3])
        tiles[at(x, Math.min(low, floor))] = Tile.ledge;
    }
    places.push({
      id,
      x,
      y: floor - up,
      w,
      h: up + down + 1,
      machine,
      floor,
      wide: machine - hx < hall.w / 2 ? 1 : -1,
    });
    if (gate) places.push(gate);
    const doors = {
      left: { x: x - 1, y: floor + (sides.left?.drop ?? 0) },
      right: { x: x + w, y: floor + (sides.right?.drop ?? 0) },
    };
    return doors;
  };

  /** Opens the end wall of a room at its ground. */
  const door = (x: number, y: number) => carve(x, x, y - 3, y - 1);

  /** A tunnel from one spot on the ground to another further right. */
  const tunnel = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const n = b.x - a.x;
    const rise = b.y - a.y;
    const k = int(0, 900);
    // Too steep to walk: two level pieces with a ladder in between.
    const steep = n < Math.abs(rise) * 1.6 + 5;
    const turn = a.x + Math.max(1, Math.min(n - 2, Math.floor(n / 2) - 1));
    let last = a.y;
    for (let i = 0; i <= n; i++) {
      const x = a.x + i;
      const u = n ? i / n : 0;
      let y: number;
      if (steep) y = x <= turn ? a.y : b.y;
      else {
        const bend = Math.sin(u * Math.PI) * noise(x / 7, k, 9) * 2.4;
        const want = Math.round(a.y + rise * u + bend);
        const left = n - i;
        y = Math.max(last - 1, Math.min(last + 1, want));
        // Always still able to get to the other end, a step at a time.
        y = Math.max(b.y - left, Math.min(b.y + left, y));
      }
      // Wide gaps open up into caverns.
      const swell =
        Math.sin(u * Math.PI) * Math.min(7, Math.max(0, n - 8) / 2.4);
      const tall = Math.round(3 + (noise(x / 5, k + 3, 4) + 1) * 0.8 + swell);
      carve(x, x, y - Math.min(10, tall), y - 1);
      if (!steep && n > 12 && i > 3 && i < n - 3) {
        if (rnd() < 0.1)
          things.push({ kind: 'commit', x, y: y - 1, region: caveAt(y) });
        else if (rnd() < 0.05)
          things.push({
            kind: pick(['walk', 'hop', 'fly'] as const),
            x,
            y: y - 1,
            region: caveAt(y),
          });
      }
      last = y;
    }
    if (steep && rise) {
      const y0 = Math.min(a.y, b.y);
      const y1 = Math.max(a.y, b.y);
      carve(turn, turn + 1, y0 - 3, y1 - 1);
      for (let y = y0; y < y1; y++)
        tiles.fill(Tile.ladder, at(turn, y), at(turn + 2, y));
    }
    if (!steep && n > 18) {
      // A ledge across the middle of the cavern, with something on it.
      const mx = a.x + Math.floor(n / 2) - 2;
      let y = Math.round((a.y + b.y) / 2);
      while (y > 2 && isSolid(tiles[at(mx + 2, y - 1)])) y--;
      while (!isSolid(tiles[at(mx + 2, y)]) && y < BOTTOM) y++;
      y -= 4;
      if ([0, 1, 2, 3, 4].every((d) => tiles[at(mx + d, y)] === Tile.air)) {
        tiles.fill(Tile.ledge, at(mx, y), at(mx + 5, y));
        for (const d of [1, 2, 3])
          things.push({
            kind: 'commit',
            x: mx + d,
            y: y - 1,
            region: caveAt(y),
          });
      }
      things.push({
        kind: 'lamp',
        x: a.x + Math.floor(n * 0.3),
        y: y + 1,
        region: caveAt(y),
      });
    }
  };

  // --- Rows ---------------------------------------------------------------

  let y0 = SKY + 2;
  const doorways: { x: number; y: number }[] = [];
  for (const [row, ids] of strata.entries()) {
    const [first, ...others] = ids;
    const order: string[] = [];
    for (const id of others) order.splice(int(0, order.length), 0, id);
    // The job stands somewhere in the middle.
    const spot =
      row === 0
        ? 1
        : Math.min(order.length, int(1, Math.max(1, order.length - 1)));
    order.splice(spot, 0, first);
    const plans = order.map((id) => plan(id, ids.length > 3));
    const total = plans.reduce((sum, { w }) => sum + w, 0);
    let spare = MAP_W - 8 - total - (plans.length - 1) * 5;
    if (spare < 0) return undefined;
    // Shares what is left over unevenly between the gaps and the two ends.
    const weights = Array.from(
      { length: plans.length + 1 },
      () => rnd() + 0.15
    );
    const sum = weights.reduce((a, b) => a + b, 0);
    const gaps = weights.map((weight) => Math.floor((weight / sum) * spare));
    if (row === 0 || ids.length === 1) {
      // Keeps the way in, and the way out, near the middle.
      const mid = plans.slice(0, spot).reduce((s, { w }) => s + w + 5, 4);
      const want = Math.round(MAP_W / 2 - plans[spot].w / 2);
      const before = Math.max(0, Math.min(spare, want - mid));
      const scale = (from: number, to: number, room: number) => {
        const part_ = weights.slice(from, to);
        const all = part_.reduce((a, b) => a + b, 0);
        part_.forEach((weight, i) => {
          gaps[from + i] = Math.floor((weight / all) * room);
        });
      };
      scale(0, spot + 1, before);
      scale(spot + 1, weights.length, spare - before);
    }
    const highest = Math.max(...plans.map(({ up }) => up));
    let x = 4 + gaps[0];
    let end = 0;
    let past: { x: number; y: number } | undefined;
    plans.forEach((p, i) => {
      const floor =
        y0 +
        p.up +
        (row === 0 ? int(0, 3) : int(0, 5)) +
        (rnd() < 0.5 ? Math.floor((highest - p.up) * rnd()) : 0);
      const doors = build(p, x, floor);
      end = Math.max(end, floor + p.down);
      if (past) {
        tunnel(past, doors.left);
        door(past.x - 1, past.y);
        door(doors.left.x + 1, doors.left.y);
      } else if (gaps[0] > 13) {
        // A dead end with a chest.
        const far = {
          x: x - int(9, Math.min(26, gaps[0] - 3)),
          y: doors.left.y - int(0, 2),
        };
        tunnel(far, doors.left);
        door(doors.left.x + 1, doors.left.y);
        things.push({
          kind: 'chest',
          x: far.x + 1,
          y: far.y - 1,
          region: caveAt(far.y),
        });
        carve(far.x, far.x + 2, far.y - 4, far.y - 1);
        for (let d = 0; d < 3; d++) tiles[at(far.x + d, far.y)] = Tile.rock;
      }
      past = doors.right;
      x += p.w + 5 + gaps[i + 1];
    });
    if (past && gaps[plans.length] > 13) {
      const far = {
        x: past.x + int(9, Math.min(26, gaps[plans.length] - 3)),
        y: past.y - int(0, 2),
      };
      tunnel(past, far);
      door(past.x - 1, past.y);
      things.push({
        kind: 'chest',
        x: far.x - 1,
        y: far.y - 1,
        region: caveAt(far.y),
      });
    }
    spare = 0;
    doorways.push({ x, y: end });
    if (end > BOTTOM) return undefined;
    y0 = end + int(3, 7);
  }

  // --- Shafts ---------------------------------------------------------------

  let entrance = 0;
  /** Goes up from a room to whatever is open above it. */
  const shaft = (x: number, top: number) => {
    let y = top;
    while (y >= SKY && isSolid(tiles[at(x, y)]) && isSolid(tiles[at(x + 1, y)]))
      y--;
    const open = (tx: number) => tiles[at(tx, y)] === Tile.air;
    if (!open(x) || !open(x + 1) || top - y > 34) return undefined;
    // Nothing to fall into beside it, and level ground to step off to.
    if (
      y >= SKY &&
      (!isSolid(tiles[at(x - 1, y + 1)]) || !isSolid(tiles[at(x + 2, y + 1)]))
    )
      return undefined;
    if (
      y >= SKY &&
      !(tiles[at(x - 1, y)] === Tile.air || tiles[at(x + 2, y)] === Tile.air)
    )
      return undefined;
    const o = y >= SKY ? owner[at(x, y)] : 0;
    if (o) {
      const { machine, id, den: gated } = places[parts[o - 1].place];
      if (gated) return undefined;
      if (Math.abs(x + 1 - machine) < 10 || id === 'core') return undefined;
    }
    return y + 1;
  };
  strata.forEach((ids, row) => {
    ids.forEach((id, n) => {
      if (row === 0 && n) return;
      if (n && rnd() < 0.25) return;
      const index = places.findIndex((place) => place.id === id);
      const place = places[index];
      const spots: { x: number; y: number }[] = [];
      parts.forEach((p) => {
        if (p.place !== index || p.w === LINK) return;
        const own = place.machine >= p.x && place.machine < p.x + p.w;
        if (!own)
          for (const d of [4, 14]) spots.push({ x: p.x + d, y: p.y + 1 });
        else
          for (let d = 2; d < p.w - 3; d++)
            if (Math.abs(p.x + d + 1 - place.machine) > 10)
              spots.push({ x: p.x + d, y: p.y + 1 });
      });
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      for (const { x, y } of spots) {
        // Starts in the rock over the chamber, wherever its roof is.
        let from = y;
        while (from < place.floor + 12 && isSolid(tiles[at(x, from)])) from++;
        while (isSolid(tiles[at(x + 1, from)])) from++;
        let roof = from;
        while (
          !isSolid(tiles[at(x, roof - 1)]) ||
          !isSolid(tiles[at(x + 1, roof - 1)])
        )
          roof--;
        const top = shaft(x, roof - 1);
        if (top === undefined) continue;
        carve(x, x + 1, top, from);
        let end = roof;
        while (
          tiles[at(x, end)] === Tile.air &&
          tiles[at(x + 1, end)] === Tile.air
        )
          end++;
        for (let ty = top; ty < end; ty++)
          tiles.fill(Tile.ladder, at(x, ty), at(x + 2, ty));
        if (row === 0) entrance = x;
        // Nothing waits right where people come down.
        for (let i = things.length - 1; i >= 0; i--) {
          const t = things[i];
          if (
            Math.abs(t.x - x) < 3 &&
            t.y >= top - 3 &&
            t.y < end + 1 &&
            (t.kind === 'walk' ||
              t.kind === 'hop' ||
              (t.kind === 'chest' && Math.abs(t.x - x) < 2))
          )
            things.splice(i, 1);
        }
        return;
      }
    });
  });
  if (!entrance) return undefined;

  // The edges of the world, and ore in the plain rock.
  for (let y = SKY; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      const i = at(x, y);
      if (y >= SKY + ROWS * REGION_H - 2 || x === 0 || x === MAP_W - 1)
        tiles[i] = Tile.bedrock;
      else if (
        tiles[i] === Tile.rock &&
        !owner[i] &&
        y > SKY + 3 &&
        noise(x / 3, y / 3, seed % 97) > 0.62
      )
        tiles[i] = Tile.ore;
    }

  // Below that only the halls are open.
  for (const kind of Object.keys(HALL_ROWS) as HallKind[]) {
    const half = HALL_HALF[kind];
    const middle = MAP_W / 2;
    const y = SKY + (ROWS + HALL_ROWS[kind][0]) * REGION_H;
    const h = HALL_ROWS[kind].length * REGION_H;
    HALL_ROWS[kind].forEach((_, floor) => {
      const top = y + floor * REGION_H;
      // One part for a strip, as wide as the world.
      parts.push({
        place: places.length,
        x: 0,
        y: top,
        w: MAP_W,
        h: REGION_H,
        floor: top + 14,
      });
      owner.fill(parts.length, at(0, top), at(0, top + REGION_H));
      for (let ty = top + 2; ty < top + 14; ty++)
        tiles.fill(Tile.air, at(middle - half, ty), at(middle + half, ty));
      if (floor)
        for (const x of [middle - half + 1, middle + half - 3])
          for (let ty = top - 2; ty < top + 14; ty++)
            tiles.fill(Tile.ladder, at(x, ty), at(x + 2, ty));
    });
    places.push({
      id: `hall-${kind}`,
      x: 0,
      y,
      w: MAP_W,
      h,
      machine: middle,
      floor: y + 14,
      wide: 1,
      hall: kind,
    });
  }

  lairs.forEach((lair, i) => {
    const wide = MAP_W / lairs.length;
    const y = SKY + (ROWS + LAIR_ROW) * REGION_H;
    const x = wide * i + (wide - LAIR_W) / 2;
    const floor = y + 14;
    for (let ty = y; ty < y + REGION_H; ty++)
      owner.fill(parts.length + 1, at(wide * i, ty), at(wide * (i + 1), ty));
    for (let ty = y + 2; ty < floor; ty++)
      tiles.fill(Tile.air, at(x, ty), at(x + LAIR_W, ty));
    // Ledges on both sides, to get out of the way or up to its head.
    for (const lx of [x + 6, x + LAIR_W - 13])
      tiles.fill(Tile.ledge, at(lx, floor - 3), at(lx + 7, floor - 3));
    parts.push({
      place: places.length,
      x: wide * i,
      y,
      w: wide,
      h: REGION_H,
      floor,
    });
    places.push({
      id: `lair-${lair}`,
      x: x - 3,
      y,
      w: LAIR_W + 6,
      h: REGION_H,
      machine: x + LAIR_W / 2,
      floor,
      wide: 1,
      lair,
    });
  });

  // Beside the hall of the jobs, too far to be seen from there.
  {
    const y = SKY + (ROWS + BAY.row) * REGION_H;
    const floor = y + 14;
    const [x, w] = [BAY.x - 4, MAP_W - BAY.x + 4];
    parts.push({ place: places.length, x, y, w, h: REGION_H, floor });
    for (let ty = y; ty < y + REGION_H; ty++)
      owner.fill(parts.length, at(x, ty), at(x + w, ty));
    for (let ty = y + 2; ty < floor; ty++)
      tiles.fill(Tile.air, at(BAY.x, ty), at(BAY.x + BAY.w, ty));
    const machine = BAY.x + BAY.w / 2 + 3;
    places.push({
      id: 'bay',
      x,
      y,
      w,
      h: REGION_H,
      machine,
      floor,
      wide: 1,
      bay: true,
    });
  }

  // Only what still hangs, stands or flies in the open.
  const kept = things.filter(({ x, y }) => tiles[at(x, y)] === Tile.air);
  return { seed, tiles, places, parts, owner, things: kept, runs, entrance };
}

/** Every tile a hero could stand in: no digging, no items, small jumps. */
export function reachable(world: World) {
  const { tiles } = world;
  const size = MAP_W * MAP_H;
  const platform = new Uint8Array(size + MAP_W);
  for (const run of world.runs)
    platform.fill(1, at(run.x, run.y), at(run.x, run.y) + run.length);
  /** Where he can be, and in which row he ends up when he is let go there. */
  const free = new Uint8Array(size);
  const lands = new Int16Array(size).fill(-1);
  for (let y = MAP_H - 1; y >= 0; y--)
    for (let x = 0; x < MAP_W; x++) {
      const i = at(x, y);
      const tile = tiles[i];
      if (isSolid(tile) || tile === Tile.spikes || tile === Tile.liquid)
        continue;
      free[i] = 1;
      const under = y + 1 < MAP_H ? tiles[i + MAP_W] : Tile.bedrock;
      if (
        tile === Tile.ladder ||
        isSolid(under) ||
        under === Tile.ledge ||
        under === Tile.ladder ||
        platform[i + MAP_W]
      )
        lands[i] = y;
      else if (y + 1 < MAP_H) lands[i] = lands[i + MAP_W];
    }
  const flags = new Uint8Array(size);
  const queue: number[] = [];
  const seen = new Set<number>();
  const land = (x: number, start: number) => {
    const y = lands[at(x, start)];
    if (y < 0 || flags[at(x, y)]) return;
    flags[at(x, y)] = 1;
    seen.add(at(x, y));
    queue.push(at(x, y));
  };
  const open = (x: number, y: number) =>
    x >= 0 && x < MAP_W && y >= 0 && y < MAP_H && free[at(x, y)] === 1;
  land(world.entrance + 3, SKY - 1);
  while (queue.length) {
    const here = queue.pop() as number;
    const x = here % MAP_W;
    const y = (here - x) / MAP_W;
    for (const dy of [-1, 1])
      if (
        tiles[here] === Tile.ladder ||
        tiles[here + dy * MAP_W] === Tile.ladder
      )
        if (open(x, y + dy)) land(x, y + dy);
    // Straight up, then sideways, then down.
    for (let up = 0; up <= 3 && open(x, y - up); up++)
      for (const way of [-1, 1])
        for (let dx = 1; dx <= 3 && open(x + way * dx, y - up); dx++)
          land(x + way * dx, y - up);
  }
  return seen;
}

/** The rooms that can be walked to, there and back up. */
export const missing = (world: World) => {
  const seen = reachable(world);
  return world.places.filter(
    (place) =>
      isRoom(place) &&
      ![-3, -2, -1, 0, 1, 2, 3].some((dx) =>
        seen.has(at(place.machine + dx, place.floor - 1))
      )
  );
};

export function generate(seed: number): World {
  // Not every throw of the dice fits, or can be walked through.
  for (let n = 0; n < 400; n++) {
    const world = attempt(seed * 131 + n * 7919);
    if (world && !missing(world).length) return { ...world, seed };
  }
  throw new Error(`No world for ${seed}`);
}

/** The room a tile is in; none in plain cave. */
export function placeAt(world: World, tx: number, ty: number) {
  if (ty < SKY || ty >= MAP_H || tx < 0 || tx >= MAP_W) return undefined;
  const part = world.parts[world.owner[at(Math.floor(tx), Math.floor(ty))] - 1];
  return part && world.places[part.place];
}
