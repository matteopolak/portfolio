/*
 * Lays the regions out and fills them with rooms. Pure data in, pure data out,
 * so `node --test` can check that every world can be finished.
 *
 * The map is three regions wide and nine deep; the deeper, the older. A region
 * is 40 by 16 tiles. Jobs keep to the middle column, so going straight down
 * passes all of them.
 */
import { random } from './pix.ts';
import { landmarks, ROOM_H, ROOM_W, rooms } from './rooms.ts';

export const COLS = 3;
export const REGION_W = ROOM_W * 2;
export const REGION_H = ROOM_H;
export const MAP_W = REGION_W * COLS;
/** Rows of open sky above the ground. */
export const SKY = 24;

/**
 * Rows from new to old. The first of a row stays in the middle. A shorter row
 * has solid ground where the others would be.
 */
export const strata: readonly (readonly string[])[] = [
  ['mai-swe', 'minecraft', 'uoplan'],
  ['shopify-swe', 'bronify', 'owl'],
  ['solace-swe', 'wary', 'splat'],
  ['axum-codec', 'grill', 'ira'],
  ['miner', 'basket', 'crave'],
  ['ciena-swe', 'quasi', 'moonqwake'],
  ['noteboard', 'statpixel', 'name-index'],
  ['baerscript', 'jukebox', 'stock-predict'],
  ['core'],
];

export const ROWS = strata.length;
/** The halls of fame lie under the cave: which rows each of them has. */
export const HALL_ROWS = { jobs: [0], projects: [1, 2], wins: [3] } as const;
export type HallKind = keyof typeof HALL_ROWS;
/** Rows of the cave and the halls together. */
export const DEEP = ROWS + 4;
const CAVE_H = SKY + ROWS * REGION_H + 2;
export const MAP_H = SKY + DEEP * REGION_H + 2;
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
export type TileId = (typeof Tile)[keyof typeof Tile];

export type ThingKind =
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

export interface Place {
  id: string;
  /** Top left tile. */
  x: number;
  y: number;
  /** Tile column of the machine's middle. */
  machine: number;
  /** Solid ground that only looks like the region. */
  filler?: boolean;
  hall?: HallKind;
}

export interface World {
  seed: number;
  tiles: Uint8Array;
  places: Place[];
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

export function generate(seed: number): World {
  const rnd = random(seed);
  const tiles = new Uint8Array(MAP_W * MAP_H);
  const places: Place[] = [];
  const things: Thing[] = [];
  const runs: Run[] = [];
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
    return deck.pop() as string;
  };
  // Which half holds the landmark is the same down a column, so the shafts
  // only ever run through the other half.
  const landmarkRight = Array.from({ length: COLS }, () => rnd() < 0.5);

  const stamp = (
    room: readonly string[],
    ox: number,
    oy: number,
    region: string
  ) => {
    room.forEach((row, y) => {
      for (let x = 0; x < ROOM_W; x++) {
        const c = row[x];
        const i = at(ox + x, oy + y);
        if (c === '#') tiles[i] = Tile.rock;
        else if (c === 'o') tiles[i] = Tile.ore;
        else if (c === '=') tiles[i] = Tile.ledge;
        else if (c === 'H') tiles[i] = Tile.ladder;
        else if (c === '^') tiles[i] = Tile.spikes;
        else if (c === '~') tiles[i] = Tile.liquid;
        else if (c === 'X') {
          if (row[x - 1] === 'X') continue;
          let length = 1;
          while (row[x + length] === 'X') length++;
          runs.push({
            x: ox + x,
            y: oy + y,
            length,
            region,
            index: runs.length,
          });
        } else if (letters[c])
          things.push({ kind: letters[c], x: ox + x, y: oy + y, region });
      }
    });
  };

  const carve = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if (isSolid(tiles[at(x, y)])) tiles[at(x, y)] = Tile.air;
  };

  strata.forEach(([middle, a, b], row) => {
    const [left, right] = rnd() < 0.5 ? [a, b] : [b, a];
    const ids = [left, middle, right];
    ids.forEach((id, col) => {
      const x = col * REGION_W;
      const y = SKY + row * REGION_H;
      if (!id) {
        for (let ty = y; ty < y + REGION_H; ty++)
          tiles.fill(Tile.bedrock, at(x, ty), at(x + REGION_W, ty));
        places.push({ id: middle, x, y, machine: x, filler: true });
        return;
      }
      const right = landmarkRight[col];
      const plain = rooms[draw()];
      stamp(landmarks.hall, x + (right ? ROOM_W : 0), y, id);
      if (id === 'core')
        stamp(
          landmarks.hall.map((r) => r.replace('M', '.')),
          x + (right ? 0 : ROOM_W),
          y,
          id
        );
      else
        stamp(
          rnd() < 0.5 ? plain : mirror(plain),
          x + (right ? 0 : ROOM_W),
          y,
          id
        );
      places.push({ id, x, y, machine: x + (right ? ROOM_W : 0) + ROOM_W / 2 });
      // The wall between the two halves.
      carve(x + ROOM_W - 1, x + ROOM_W, y + (id === 'core' ? 2 : 5), y + 13);
      if (col > 0 && ids[col - 1]) carve(x - 1, x, y + 10, y + 13);
    });
  });

  // Shafts, on alternating sides so that nobody falls all the way through.
  let entrance = 0;
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      if (row === 0 && col !== 1) continue;
      if (places[row * COLS + col].filler) continue;
      // The middle one always goes on; the others mostly do.
      if (col !== 1 && rnd() < 0.3) continue;
      const half = landmarkRight[col] ? 0 : ROOM_W;
      const x = col * REGION_W + half + (row % 2 === 0 ? 4 : 14);
      const y = SKY + row * REGION_H;
      if (row === 0) entrance = x;
      // From the open air above, through whatever stands on the floor there.
      let top = row === 0 ? y : y - 2;
      while (
        row > 0 &&
        (isSolid(tiles[at(x, top - 1)]) || isSolid(tiles[at(x + 1, top - 1)]))
      )
        top--;
      carve(x, x + 1, top, y + 1);
      let end = y + 2;
      while (end < y + 14 && tiles[at(x, end)] === Tile.air) end++;
      for (let ly = top; ly < end; ly++) tiles[at(x, ly)] = Tile.ladder;
      // Nothing waits right where people come down.
      for (let i = things.length - 1; i >= 0; i--) {
        const t = things[i];
        if (
          Math.abs(t.x - x) < 3 &&
          t.y >= y - 3 &&
          t.y < y + 14 &&
          (t.kind === 'walk' ||
            t.kind === 'hop' ||
            (t.kind === 'chest' && Math.abs(t.x - x) < 2))
        )
          things.splice(i, 1);
      }
    }

  // The edges of the world.
  for (let y = SKY; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++)
      if (y >= CAVE_H - 4 || ((x === 0 || x === MAP_W - 1) && y >= SKY))
        tiles[at(x, y)] = Tile.bedrock;

  // Below that only the halls are open.
  for (const kind of Object.keys(HALL_ROWS) as HallKind[]) {
    const half = HALL_HALF[kind];
    const middle = MAP_W / 2;
    HALL_ROWS[kind].forEach((row, floor) => {
      const y = SKY + (ROWS + row) * REGION_H;
      for (let ty = y + 2; ty < y + 14; ty++)
        tiles.fill(Tile.air, at(middle - half, ty), at(middle + half, ty));
      if (floor)
        for (const x of [middle - half + 1, middle + half - 3])
          for (let ty = y - 2; ty < y + 14; ty++)
            tiles.fill(Tile.ladder, at(x, ty), at(x + 2, ty));
      for (let col = 0; col < COLS; col++)
        places.push({
          id: `hall-${kind}`,
          x: col * REGION_W,
          y,
          machine: middle,
          filler: true,
          hall: kind,
        });
    });
  }

  return { seed, tiles, places, things, runs, entrance };
}

export function placeAt(world: World, tx: number, ty: number) {
  if (ty < SKY || ty >= SKY + DEEP * REGION_H) return undefined;
  const col = Math.min(COLS - 1, Math.max(0, Math.floor(tx / REGION_W)));
  const place = world.places[Math.floor((ty - SKY) / REGION_H) * COLS + col];
  // A hall is one place, however wide it is.
  if (place.hall) return world.places.find(({ hall }) => hall === place.hall);
  return place.filler ? undefined : place;
}
