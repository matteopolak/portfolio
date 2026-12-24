/*
 * Paints the world one room at a time: the back wall with its scenery, and the
 * ground in front. Which region a pixel belongs to is looked up with a wobble,
 * so neighbouring regions grow into each other and there is no seam.
 */
import {
  at,
  caves,
  isSolid,
  MAP_H,
  MAP_W,
  REGION_H,
  ROWS,
  SKY,
  Tile,
  DEEP,
  type World,
} from './generate.ts';
import {
  context,
  hash,
  makeCanvas,
  noise,
  Pen,
  random,
  rgb,
  T,
  type Rgb,
} from './pix.ts';
import './caves.ts';
import './halls.ts';
import { regionById } from './regions.ts';
import { texture } from './textures.ts';
import type { Region } from './types.ts';

const CHUNK_W = 320;
const CHUNK_H = 256;
const TOP = SKY * T;
/** How much of the back wall's colour is lost in the air before it. */
const FADE = 0.26;
/** A scene is this big, and repeats sideways. Its ground is at 224. */
const SCENE_W = 640;
const SCENE_H = 256;
const MIDDLE = 304;
/** How many pixels one of a rough picture stands for. */
const ROUGH = 4;
/** Chunks next to each other. */
const WIDE = MAP_W / (CHUNK_W / T);

interface Look {
  region: Region;
  rock: Rgb[];
  back: Rgb[];
  edge: [Rgb, Rgb];
  grass?: Rgb;
  rockAt: (x: number, y: number) => number;
  backAt: (x: number, y: number) => number;
  ox: number;
  oy: number;
}

interface Chunk {
  cx: number;
  cy: number;
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  /** Rock colours before shading, and the look of every pixel. */
  rock: Uint8Array;
  looks: Uint8Array;
  /** What each of its tiles has already: `BACK`, `ROCK`. */
  done: Uint8Array;
}
/** Tiles of a chunk. */
const COLS = CHUNK_W / T;
const LINES = CHUNK_H / T;
const BACK = 1;
const ROCK = 2;
/** What is around a tile. */
const MIXED = 0;
const OPEN = 1;
const SOLID = 2;

const grassy: Pick<Region, 'rock' | 'edge' | 'grass'> = {
  rock: ['#3a2230', '#6b3f3c', '#8f5846', '#b37652', '#d19a66'],
  edge: ['#b6d458', '#6fae4a'],
  grass: '#8fc04c',
};

/** Lumps of ore in the rock: round ones and split ones, never set the same. */
const lumps = [
  ['.kkk.', 'kwwgk', 'kwggd', 'kggdk', '.kkk.'],
  ['..kkk..', '.kwwgk.', 'kwwgggk', 'kwgggdk', 'kggdddk', '.kkkkk.'],
  ['.kkkk.', 'kwwggk', 'kggddk', '.kkkk.'],
  ['..kk.', '.kwgk', 'kwggk', 'kggdk', 'kgdk.', '.kk..'],
  ['.kk.', 'kwgk', 'kgdk', '.kk.'],
  ['kkk', 'kgk', 'kkk'],
  ['.kkk..kk.', 'kwwgkkwgk', 'kwgggkgdk', 'kggddkkk.', '.kkkk....'],
];
const ores: Record<string, string> = {
  k: '#1c3a2a',
  w: '#c8ffce',
  g: '#5ec26a',
  d: '#2e8a50',
};
/** Which lumps go where; the seed also moves and mirrors them. */
const beds = [
  [1, 1, 1, 4, 10, 2, 5, 3, 10],
  [6, 1, 3, 3, 9, 9, 5, 2, 11],
  [3, 2, 1, 2, 7, 9, 5, 11, 3],
  [0, 1, 2, 0, 9, 7, 4, 10, 1],
  [1, 6, 7, 4, 2, 1, 5, 11, 2],
  [6, 4, 8, 4, 1, 2, 4, 9, 1],
] as const;
function drawOre(p: Pen, x: number, y: number, seed: number) {
  const bed = beds[Math.floor(seed * beds.length)];
  const flip = (seed * 97) % 1 > 0.5;
  for (let i = 0; i < 9; i += 3) {
    const rows = lumps[bed[i]];
    const wide = rows[0].length;
    const nudge = Math.floor(((seed * (31 + i * 7)) % 1) * 3) - 1;
    const at = flip ? T - bed[i + 1] - wide : bed[i + 1];
    const left = Math.max(0, Math.min(T - wide, at + nudge));
    const top = Math.max(0, Math.min(T - rows.length, bed[i + 2] - nudge));
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < wide; dx++)
        if (row[dx] !== '.')
          p.rect(x + left + dx, y + top + dy, 1, 1, ores[row[dx]]);
    });
  }
}

export class Terrain {
  private readonly world: World;
  private readonly looks: Look[];
  private readonly scenes = new Map<string, Uint8ClampedArray>();
  /** The same by look, as the painting asks for every pixel. */
  private readonly walls: (Uint8ClampedArray | undefined)[] = [];
  private readonly soil: number;
  private readonly chunks = new Map<number, Chunk>();
  private readonly roughs = new Map<
    number,
    Record<'back' | 'front', HTMLCanvasElement>
  >();
  private sketched = 0;
  private scrap?: ImageData;
  private job?: { key: number; steps: Generator<void, Chunk> };

  constructor(world: World) {
    this.world = world;
    // The caves first, then one for every part of a room.
    this.looks = caves.map((id) => this.look(regionById.get(id)!, 0, TOP));
    for (const part of world.parts) {
      const place = world.places[part.place];
      const region = regionById.get(place.id);
      if (!region) throw new Error(`No region ${place.id}`);
      this.looks.push(
        this.look(region, place.machine * T - MIDDLE, part.floor * T - 224)
      );
    }
    this.soil = this.looks.length;
    const first = regionById.get('mai-swe')!;
    this.looks.push({
      ...this.look(
        { ...first, ...grassy, rockTexture: 'cobble', square: false },
        0,
        0
      ),
    });
  }

  private look(region: Region, ox: number, oy: number): Look {
    return {
      region,
      rock: region.rock.map(rgb),
      back: region.back.map(rgb),
      edge: [rgb(region.edge[0]), rgb(region.edge[1])],
      grass: region.grass ? rgb(region.grass) : undefined,
      rockAt: texture(region.rockTexture),
      backAt: texture(region.backTexture),
      ox,
      oy,
    };
  }

  /** Whether the last pixel that `lookAt` had is in the soil on top. */
  private topsoil = false;

  /** The region behind a pixel; ragged near borders. */
  private lookAt(px: number, py: number, cave = false) {
    if (cave) this.topsoil = false;
    const part = cave ? 0 : this.partAt(px, py);
    if (part) return part + caves.length - 1;
    const deep = (py - TOP) / T + noise(px / 90, py / 50, 12) * 7;
    return Math.max(
      0,
      Math.min(2, Math.floor(deep / ((ROWS * REGION_H) / caves.length)))
    );
  }

  private partAt(px: number, py: number) {
    const wx =
      px + noise(px / 21, py / 17, 31) * 26 + (hash(px, py, 5) - 0.5) * 9;
    const wy =
      py + noise(px / 23, py / 15, 47) * 17 + (hash(px, py, 6) - 0.5) * 7;
    this.topsoil = wy < TOP + 22;
    const tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(wx / T)));
    const ty = Math.max(SKY, Math.min(MAP_H - 1, Math.floor(wy / T)));
    return this.world.owner[at(tx, ty)];
  }

  private sceneOf({ region }: Look) {
    if (!region.scene) return undefined;
    let scene = this.scenes.get(region.id);
    if (scene) return scene;
    const canvas = makeCanvas(SCENE_W, SCENE_H);
    const g = context(canvas, true);
    let seed = 7;
    for (const c of region.id) seed = seed * 31 + c.charCodeAt(0);
    region.scene(new Pen(g), random(seed), MIDDLE);
    scene = g.getImageData(0, 0, SCENE_W, SCENE_H).data;
    // The back wall stands further away than what one can jump on, so all of it
    // fades a little towards the wall's own colour.
    if (region.kind !== 'cave') {
      const air = rgb(region.back[1]);
      for (let i = 0; i < scene.length; i += 4)
        for (let k = 0; k < 3; k++)
          scene[i + k] += (air[k] - scene[i + k]) * FADE;
    }
    this.scenes.set(region.id, scene);
    return scene;
  }

  /** Whether all nine tiles around are rock, or all of them open. */
  private around(tx: number, ty: number) {
    let solid = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (isSolid(this.tile(tx + dx, ty + dy))) solid++;
    return solid === 9 ? SOLID : solid ? MIXED : OPEN;
  }

  /**
   * The part that owns a tile and all that its ragged border could reach.
   * -1 where there are several, or the soil on top is near.
   */
  private owned(tx: number, ty: number) {
    if (ty < SKY + 3) return -1;
    const { owner } = this.world;
    const part = owner[at(tx, ty)];
    for (let y = ty - 2; y <= ty + 2; y++)
      for (let x = tx - 2; x <= tx + 2; x++)
        if (
          owner[
            at(
              Math.max(0, Math.min(MAP_W - 1, x)),
              Math.max(SKY, Math.min(MAP_H - 1, y))
            )
          ] !== part
        )
          return -1;
    return part;
  }

  /**
   * The wall behind a tile and the rock it could be made of. Nobody sees the
   * wall inside of solid rock, nor the rock in the open: those have to wait
   * until something is dug there.
   */
  private paintTile(chunk: Chunk, n: number, wall: ImageData, first: boolean) {
    const col = n % COLS;
    const line = Math.floor(n / COLS);
    const tx = chunk.cx * COLS + col;
    const ty = SKY + (chunk.cy - 1) * LINES + line;
    const { data } = wall;
    const around = this.around(tx, ty);
    let todo = 0;
    if (around !== SOLID && ty >= SKY) todo |= BACK;
    if (around !== OPEN) todo |= ROCK;
    todo &= ~chunk.done[n];
    if (!first && !todo) return false;
    chunk.done[n] |= todo;
    const part = this.owned(tx, ty);
    const { rock, looks } = chunk;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const px = tx * T + x;
        const py = ty * T + y;
        if (py < TOP - 24) continue;
        let behind = part + caves.length - 1;
        if (part > 0) this.topsoil = false;
        else behind = this.lookAt(px, py, part === 0);
        const f = this.topsoil ? this.soil : behind;
        const i = (line * T + y) * CHUNK_W + col * T + x;
        looks[i] = f;
        if (todo & ROCK) {
          const look = this.looks[f];
          const step = Math.round(look.rockAt(px, py));
          const c = look.rock[step < 0 ? 0 : step > 4 ? 4 : step];
          rock[i * 3] = c[0];
          rock[i * 3 + 1] = c[1];
          rock[i * 3 + 2] = c[2];
        }
        if (!(todo & BACK)) continue;
        const b = this.looks[behind];
        const step = Math.round(b.backAt(px, py));
        const c = b.back[step < 0 ? 0 : step > 4 ? 4 : step];
        let cr = c[0];
        let cg = c[1];
        let cb = c[2];
        const scene = (this.walls[behind] ??= this.sceneOf(b));
        if (scene) {
          const sx = (((px - b.ox) % SCENE_W) + SCENE_W) % SCENE_W;
          // The caves have no ground of their own: theirs repeats downwards.
          const sy = behind < caves.length ? (py - b.oy) % SCENE_H : py - b.oy;
          const j = (sy * SCENE_W + sx) * 4;
          if (sy >= 0 && sy < SCENE_H && scene[j + 3]) {
            const a = scene[j + 3] / 255;
            cr = cr * (1 - a) + scene[j] * a;
            cg = cg * (1 - a) + scene[j + 1] * a;
            cb = cb * (1 - a) + scene[j + 2] * a;
          }
        }
        const o = first ? i * 4 : (y * T + x) * 4;
        data[o] = cr;
        data[o + 1] = cg;
        data[o + 2] = cb;
        data[o + 3] = 255;
      }
    return (todo & BACK) > 0;
  }

  private *build(cx: number, cy: number): Generator<void, Chunk> {
    const chunk: Chunk = {
      cx,
      cy,
      back: makeCanvas(CHUNK_W, CHUNK_H),
      front: makeCanvas(CHUNK_W, CHUNK_H),
      rock: new Uint8Array(CHUNK_W * CHUNK_H * 3),
      looks: new Uint8Array(CHUNK_W * CHUNK_H),
      done: new Uint8Array(COLS * LINES),
    };
    const g = context(chunk.back, true);
    const image = g.createImageData(CHUNK_W, CHUNK_H);
    // The sky has nothing but the top of the grass.
    const from = cy ? 0 : LINES - 2;
    for (let n = from * COLS; n < COLS * LINES; n++) {
      if (n % 5 === 0) yield;
      this.paintTile(chunk, n, image, true);
    }
    g.putImageData(image, 0, 0);
    for (let row = 0; row < LINES; row += 2) {
      yield;
      this.paintFront(chunk, 0, row * T, CHUNK_W, T * 2);
    }
    return chunk;
  }

  private platformAt(tx: number, ty: number) {
    const i = Math.max(0, Math.min(MAP_H - 1, ty)) * MAP_W;
    const part = this.world.owner[i + Math.max(0, Math.min(MAP_W - 1, tx))];
    const look = part
      ? part + caves.length - 1
      : Math.max(0, Math.min(2, Math.floor((ty - SKY) / ((ROWS * 16) / 3))));
    return this.looks[look].region.platform;
  }

  private tile(tx: number, ty: number): number {
    if (ty < 0) return Tile.air;
    if (ty >= MAP_H) return Tile.bedrock;
    if (tx < 0 || tx >= MAP_W) return ty >= SKY ? Tile.bedrock : Tile.air;
    return this.world.tiles[at(tx, ty)];
  }

  /** How much light reaches into the ground, by tile. */
  private depth(tx: number, ty: number) {
    let near = 3;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (!isSolid(this.tile(tx + dx, ty + dy)))
          near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dy)));
    return near <= 1 ? 1 : near === 2 ? 0.7 : 0.48;
  }

  /** Repaints part of the ground; the size is in pixels inside the chunk. */
  private paintFront(
    chunk: Chunk,
    x0: number,
    y0: number,
    w: number,
    h: number
  ) {
    const ox = chunk.cx * CHUNK_W;
    const oy = TOP + (chunk.cy - 1) * CHUNK_H;
    const g = context(chunk.front, true);
    const image = g.createImageData(w, h);
    const { data } = image;
    const pad = 4;
    const mw = w + pad * 2;
    const mh = h + pad * 2;
    const mask = new Uint8Array(mw * mh);
    // The box starts and ends between tiles, wherever it is.
    const left = (ox + x0) / T;
    const up = (oy + y0) / T;
    const cols = w / T;
    const lines = h / T;
    const kinds = new Uint8Array((cols + 2) * (lines + 2));
    for (let j = -1; j <= lines; j++)
      for (let i = -1; i <= cols; i++) {
        const [tx, ty] = [left + i, up + j];
        const kind = this.around(tx, ty);
        kinds[(j + 1) * (cols + 2) + i + 1] = kind;
        const xa = Math.max(0, i * T + pad);
        const xb = Math.min(mw, (i + 1) * T + pad);
        const ya = Math.max(0, j * T + pad);
        const yb = Math.min(mh, (j + 1) * T + pad);
        if (kind !== MIXED) {
          if (kind === SOLID)
            for (let y = ya; y < yb; y++)
              mask.fill(1, y * mw + xa, y * mw + xb);
          continue;
        }
        const solid = isSolid(this.tile(tx, ty)) ? 1 : 0;
        for (let y = ya; y < yb; y++)
          for (let x = xa; x < xb; x++) {
            // Its edges are ragged, but not by more than this.
            const u = (x - pad) & (T - 1);
            const v = (y - pad) & (T - 1);
            let on = solid;
            if (u < 3 || u > 12 || v < 2 || v > 13) {
              const inside =
                chunk.looks[
                  Math.max(0, Math.min(CHUNK_H - 1, y0 + y - pad)) * CHUNK_W +
                    Math.max(0, Math.min(CHUNK_W - 1, x0 + x - pad))
                ];
              if (!this.looks[inside].region.square || inside === this.soil) {
                const px = ox + x0 + x - pad;
                const py = oy + y0 + y - pad;
                const dx = noise(px / 5, py / 6, 3) * 2.4;
                const dy = noise(px / 7, py / 5, 4) * 1.1;
                on = isSolid(
                  this.tile(
                    Math.floor((px + dx) / T),
                    Math.floor((py + dy) / T)
                  )
                )
                  ? 1
                  : 0;
              }
            }
            mask[y * mw + x] = on;
          }
      }
    // How deep in the rock, at the middle of every tile.
    const depths = new Float64Array((cols + 2) * (lines + 2));
    for (let j = 0; j < lines + 2; j++)
      for (let i = 0; i < cols + 2; i++)
        if (kinds[j * (cols + 2) + i] !== OPEN)
          depths[j * (cols + 2) + i] = this.depth(left + i - 1, up + j - 1);
        else depths[j * (cols + 2) + i] = 1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const kind = kinds[((y >> 4) + 1) * (cols + 2) + (x >> 4) + 1];
        if (kind === OPEN) {
          x |= T - 1;
          continue;
        }
        const m = (y + pad) * mw + x + pad;
        const o = (y * w + x) * 4;
        const i = (y0 + y) * CHUNK_W + x0 + x;
        const look = this.looks[chunk.looks[i]];
        const px = ox + x0 + x;
        const py = oy + y0 + y;
        if (!mask[m]) {
          if (look.grass) {
            const blade = Math.floor(hash(px, 1, 5) * 4);
            for (let k = 1; k <= Math.min(3, blade); k++)
              if (mask[m + mw * k] && !mask[m + mw * (k - 1)]) {
                data.set(look.edge[0], o);
                data[o + 3] = 255;
              }
          }
          continue;
        }
        let c: Rgb | undefined;
        let s = 1;
        if (kind === MIXED) {
          if (!mask[m - mw]) c = look.edge[0];
          else if (
            !mask[m - mw * 2] ||
            (!mask[m - mw * 3] && hash(px, 2, 8) > 0.4)
          )
            c = look.edge[1];
          else if (!mask[m - 1] || !mask[m + 1] || !mask[m + mw]) {
            c = look.rock[0];
            s = 0.7;
          }
        }
        data[o + 3] = 255;
        if (c) {
          data[o] = c[0] * s;
          data[o + 1] = c[1] * s;
          data[o + 2] = c[2] * s;
          continue;
        }
        const fx = x / T + 0.5;
        const fy = y / T + 0.5;
        const u = fx % 1;
        const v = fy % 1;
        const k = (fy | 0) * (cols + 2) + (fx | 0);
        const d =
          (depths[k] * (1 - u) + depths[k + 1] * u) * (1 - v) +
          (depths[k + cols + 2] * (1 - u) + depths[k + cols + 3] * u) * v;
        // A few flat steps with a ragged edge, like the rest of the art.
        s = Math.round((d + (hash(px, py, 2) - 0.5) * 0.05) * 9) / 9;
        data[o] = chunk.rock[i * 3] * s;
        data[o + 1] = chunk.rock[i * 3 + 1] * s;
        data[o + 2] = chunk.rock[i * 3 + 2] * s;
      }
    g.putImageData(image, x0, y0);

    // Single tiles on top: ore, planks, ledges, ladders and spikes.
    const p = new Pen(g);
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    for (let ty = Math.floor((oy + y0) / T) - 1; ty <= (oy + y0 + h) / T; ty++)
      for (let tx = Math.floor((ox + x0) / T); tx < (ox + x0 + w) / T; tx++) {
        const t = this.tile(tx, ty);
        if (t === Tile.air || t === Tile.rock || t === Tile.bedrock) continue;
        const x = tx * T - ox;
        const y = ty * T - oy;
        const [light, mid, dark] = this.platformAt(tx, ty);
        if (t === Tile.ore) drawOre(p, x, y, hash(tx, ty, 17));
        else if (t === Tile.plank) {
          p.rect(x, y, T, T, '#b98a52');
          for (let i = 0; i < 4; i++) {
            p.rect(x, y + i * 4, T, 1, '#dcb47c');
            p.rect(x, y + i * 4 + 3, T, 1, '#7d5830');
            p.rect(x + [5, 11, 3, 9][i], y + i * 4, 1, 4, '#7d5830');
          }
        } else if (t === Tile.ledge) {
          p.rect(x, y, T, 5, dark);
          p.rect(x, y, T, 3, mid);
          p.rect(x, y, T, 1, light);
          p.rect(x + 7, y + 1, 1, 3, dark);
          if (this.tile(tx - 1, ty) !== Tile.ledge)
            p.rect(x + 2, y + 5, 3, 4, dark);
          if (this.tile(tx + 1, ty) !== Tile.ledge)
            p.rect(x + 11, y + 5, 3, 4, dark);
        } else if (t === Tile.ladder) {
          for (const q of [2, 11]) {
            p.rect(x + q, y, 3, T, '#6b4128');
            p.rect(x + q, y, 1, T, '#a9713f');
          }
          for (const q of [2, 7, 12]) {
            p.rect(x + 3, y + q, 10, 2, '#a9713f');
            p.rect(x + 3, y + q + 1, 10, 1, '#6b4128');
          }
        } else if (t === Tile.spikes)
          for (let i = 0; i < 3; i++) {
            const q = x + i * 5 + 1;
            p.poly(
              [
                [q, y + T],
                [q + 2.5, y + 5],
                [q + 5, y + T],
              ],
              '#8d93a6'
            );
            p.line(q + 1, y + T - 1, q + 2, y + 6, '#e8ecf4');
          }
      }
    g.restore();
  }

  private key = (cx: number, cy: number) => cy * 64 + cx;

  /** A finished chunk; paints it on the spot if it was not ready. */
  private get(cx: number, cy: number): Chunk {
    const key = this.key(cx, cy);
    const ready = this.chunks.get(key);
    if (ready) return ready;
    const steps = this.job?.key === key ? this.job.steps : this.build(cx, cy);
    if (this.job?.key === key) this.job = undefined;
    let step = steps.next();
    while (!step.done) step = steps.next();
    this.chunks.set(key, step.value);
    return step.value;
  }

  private *near(x: number, y: number): Generator<[number, number]> {
    const cx = Math.floor(x / CHUNK_W);
    const cy = Math.floor((y - TOP) / CHUNK_H) + 1;
    for (let d = 0; d < 3; d++)
      for (let dy = -d; dy <= d; dy++)
        for (let dx = -d; dx <= d; dx++)
          if (
            Math.max(Math.abs(dx), Math.abs(dy)) === d &&
            cx + dx >= 0 &&
            cx + dx < MAP_W / 20 &&
            cy + dy >= 0 &&
            cy + dy <= DEEP
          )
            yield [cx + dx, cy + dy];
  }

  /**
   * Spends up to `ms` on the closest rooms that are not painted yet. True once
   * there is nothing left to paint.
   */
  prepare(x: number, y: number, ms: number) {
    // Forgets what is far away.
    if (this.chunks.size > 48) {
      const cx = Math.floor(x / CHUNK_W);
      const cy = Math.floor((y - TOP) / CHUNK_H) + 1;
      for (const [key, chunk] of this.chunks)
        if (Math.abs(chunk.cx - cx) > 3 || Math.abs(chunk.cy - cy) > 3)
          this.chunks.delete(key);
    }
    const end = performance.now() + ms;
    while (performance.now() < end) {
      if (!this.job) {
        for (const [cx, cy] of this.near(x, y))
          if (!this.chunks.has(this.key(cx, cy))) {
            this.job = { key: this.key(cx, cy), steps: this.build(cx, cy) };
            break;
          }
        // With nothing else to do, the rough pictures of all the rest.
        if (!this.job) {
          if (this.sketched >= WIDE * (DEEP + 1)) return true;
          const n = this.sketched++;
          this.rough(n % WIDE, Math.floor(n / WIDE));
          continue;
        }
      }
      const step = this.job.steps.next();
      if (step.done) {
        this.chunks.set(this.job.key, step.value);
        this.job = undefined;
      }
    }
    return false;
  }

  /** Whether all that this view needs is painted; if not, does a bit of it. */
  ready(x: number, y: number, w: number, h: number, ms: number) {
    const end = performance.now() + ms;
    for (const [cx, cy] of this.inView(x, y, w, h)) {
      const key = this.key(cx, cy);
      while (!this.chunks.has(key)) {
        if (performance.now() > end) return false;
        if (this.job?.key !== key)
          this.job = { key, steps: this.build(cx, cy) };
        const step = this.job.steps.next();
        if (!step.done) continue;
        this.chunks.set(key, step.value);
        this.job = undefined;
      }
    }
    return true;
  }

  private *inView(
    x: number,
    y: number,
    w: number,
    h: number
  ): Generator<[number, number]> {
    const last = Math.min(DEEP, Math.floor((y + h - TOP) / CHUNK_H) + 1);
    const right = Math.min(WIDE - 1, Math.floor((x + w) / CHUNK_W));
    for (
      let cy = Math.max(0, Math.floor((y - TOP) / CHUNK_H) + 1);
      cy <= last;
      cy++
    )
      for (let cx = Math.max(0, Math.floor(x / CHUNK_W)); cx <= right; cx++)
        yield [cx, cy];
  }

  /** Rough pictures of all that a view of w by h flies past, until `end`. */
  sketch(
    from: { x: number; y: number },
    to: { x: number; y: number },
    w: number,
    h: number,
    ms: number
  ) {
    const end = performance.now() + ms;
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 80) || 1;
    for (let i = 0; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      for (const px of [x, x + w])
        for (const py of [y, y + h]) {
          const cx = Math.floor(px / CHUNK_W);
          const cy = Math.floor((py - TOP) / CHUNK_H) + 1;
          if (cx < 0 || cy < 0 || cx >= WIDE || cy > DEEP) continue;
          const key = this.key(cx, cy);
          if (this.roughs.has(key) || this.chunks.has(key)) continue;
          if (performance.now() > end) return;
          this.rough(cx, cy);
        }
    }
  }

  /** One pixel in four, for what is only seen flying past. */
  private rough(cx: number, cy: number) {
    const key = this.key(cx, cy);
    const known = this.roughs.get(key);
    if (known) return known;
    const [w, h] = [CHUNK_W / ROUGH, CHUNK_H / ROUGH];
    const back = makeCanvas(w, h);
    const front = makeCanvas(w, h);
    const [bg, fg] = [context(back, true), context(front, true)];
    const [b, f] = [bg.createImageData(w, h), fg.createImageData(w, h)];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const px = cx * CHUNK_W + x * ROUGH + ROUGH / 2;
        const py = TOP + (cy - 1) * CHUNK_H + y * ROUGH + ROUGH / 2;
        const o = (y * w + x) * 4;
        const [tx, ty] = [Math.floor(px / T), Math.floor(py / T)];
        const tile = this.tile(tx, ty);
        const behind = this.lookAt(px, py);
        if (isSolid(tile)) {
          const look = this.looks[this.topsoil ? this.soil : behind];
          const open = !isSolid(this.tile(tx, ty - 1)) && py % T < ROUGH;
          const near = this.depth(tx, ty);
          const c = open
            ? look.edge[0]
            : look.rock[
                Math.max(0, Math.min(4, Math.round(look.rockAt(px, py))))
              ];
          for (let k = 0; k < 3; k++) f.data[o + k] = c[k] * (open ? 1 : near);
          f.data[o + 3] = 255;
        } else if (tile === Tile.ladder && px % T > 2 && px % T < 14) {
          f.data.set([140, 92, 50, 255], o);
        }
        if (py < TOP || py >= MAP_H * T) continue;
        const look = this.looks[behind];
        let c: ArrayLike<number> =
          look.back[Math.max(0, Math.min(4, Math.round(look.backAt(px, py))))];
        const scene = this.sceneOf(look);
        const sx = (((px - look.ox) % SCENE_W) + SCENE_W) % SCENE_W;
        const sy =
          look.region.kind === 'cave' ? (py - look.oy) % SCENE_H : py - look.oy;
        if (scene && sy >= 0 && sy < SCENE_H) {
          const i = (sy * SCENE_W + sx) * 4;
          if (scene[i + 3] > 127) c = scene.subarray(i, i + 3);
        }
        for (let k = 0; k < 3; k++) b.data[o + k] = c[k];
        b.data[o + 3] = 255;
      }
    bg.putImageData(b, 0, 0);
    fg.putImageData(f, 0, 0);
    const made = { back, front };
    this.roughs.set(key, made);
    return made;
  }

  draw(
    g: CanvasRenderingContext2D,
    layer: 'back' | 'front',
    x: number,
    y: number,
    w: number,
    h: number,
    /** On the way past: what is not painted yet stays rough. */
    fast = false
  ) {
    for (const [cx, cy] of this.inView(x, y, w, h))
      g.drawImage(
        (fast && !this.chunks.has(this.key(cx, cy))
          ? this.rough(cx, cy)
          : this.get(cx, cy))[layer],
        cx * CHUNK_W - x,
        TOP + (cy - 1) * CHUNK_H - y,
        CHUNK_W,
        CHUNK_H
      );
  }

  /** The chunks that a box of tiles is in. */
  private *over(tx0: number, ty0: number, tx1: number, ty1: number) {
    const row = (ty: number) => Math.floor((ty * T - TOP) / CHUNK_H) + 1;
    for (let cy = row(ty0); cy <= row(ty1); cy++)
      for (let cx = Math.floor(tx0 / 20); cx <= Math.floor(tx1 / 20); cx++)
        yield this.key(cx, cy);
  }

  /** Paints everything around these tiles anew, once it is seen again. */
  forget(tiles: Iterable<number>) {
    for (const i of tiles) {
      const [x, y] = [i % MAP_W, Math.floor(i / MAP_W)];
      for (const key of this.over(x - 3, y - 3, x + 3, y + 3)) {
        this.chunks.delete(key);
        this.roughs.delete(key);
      }
    }
    this.job = undefined;
  }

  /** Call after changing a tile, or all of those in a box. */
  touch(tx: number, ty: number, tx1 = tx, ty1 = ty) {
    for (const key of this.over(tx, ty, tx1, ty1)) this.roughs.delete(key);
    const x0 = (tx - 3) * T;
    const y0 = (ty - 3) * T;
    for (const chunk of this.chunks.values()) {
      const ox = chunk.cx * CHUNK_W;
      const oy = TOP + (chunk.cy - 1) * CHUNK_H;
      const left = Math.max(0, x0 - ox);
      const top = Math.max(0, y0 - oy);
      const right = Math.min(CHUNK_W, (tx1 + 4) * T - ox);
      const bottom = Math.min(CHUNK_H, (ty1 + 4) * T - oy);
      if (right <= left || bottom <= top) continue;
      // What comes to light there.
      const g = context(chunk.back, true);
      for (let y = top; y < bottom; y += T)
        for (let x = left; x < right; x += T) {
          const image = (this.scrap ??= g.createImageData(T, T));
          if (this.paintTile(chunk, (y / T) * COLS + x / T, image, false))
            g.putImageData(image, x, y);
        }
      this.paintFront(chunk, left, top, right - left, bottom - top);
    }
    // One that is half painted starts over, if this is in it.
    for (const key of this.over(tx - 3, ty - 3, tx1 + 3, ty1 + 3))
      if (this.job?.key === key) this.job = undefined;
  }
}
