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
}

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
  private readonly soil: number;
  private readonly chunks = new Map<number, Chunk>();
  private readonly roughs = new Map<
    number,
    Record<'back' | 'front', HTMLCanvasElement>
  >();
  private sketched = 0;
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
  private lookAt(px: number, py: number) {
    const wx =
      px + noise(px / 21, py / 17, 31) * 26 + (hash(px, py, 5) - 0.5) * 9;
    const wy =
      py + noise(px / 23, py / 15, 47) * 17 + (hash(px, py, 6) - 0.5) * 7;
    this.topsoil = wy < TOP + 22;
    const tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(wx / T)));
    const ty = Math.max(SKY, Math.min(MAP_H - 1, Math.floor(wy / T)));
    const part = this.world.owner[at(tx, ty)];
    if (part) return part + caves.length - 1;
    const deep = (py - TOP) / T + noise(px / 90, py / 50, 12) * 7;
    return Math.max(
      0,
      Math.min(2, Math.floor(deep / ((ROWS * REGION_H) / caves.length)))
    );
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

  private *build(cx: number, cy: number): Generator<void, Chunk> {
    const back = makeCanvas(CHUNK_W, CHUNK_H);
    const front = makeCanvas(CHUNK_W, CHUNK_H);
    const rock = new Uint8Array(CHUNK_W * CHUNK_H * 3);
    const looks = new Uint8Array(CHUNK_W * CHUNK_H);
    const g = context(back, true);
    const image = g.createImageData(CHUNK_W, CHUNK_H);
    const { data } = image;
    const x0 = cx * CHUNK_W;
    const y0 = TOP + (cy - 1) * CHUNK_H;
    for (let y = 0; y < CHUNK_H; y++) {
      if (y % 6 === 0) yield;
      const py = y0 + y;
      if (py < TOP - 24 || py >= MAP_H * T) continue;
      for (let x = 0; x < CHUNK_W; x++) {
        const px = x0 + x;
        const i = y * CHUNK_W + x;
        const behind = this.lookAt(px, py);
        const f = this.topsoil ? this.soil : behind;
        const front = this.looks[f];
        looks[i] = f;
        const step = Math.max(0, Math.min(4, Math.round(front.rockAt(px, py))));
        rock.set(front.rock[step], i * 3);
        if (py < TOP) continue;
        const b = this.looks[behind];
        const c =
          b.back[Math.max(0, Math.min(4, Math.round(b.backAt(px, py))))];
        let [cr, cg, cb] = c;
        const sx = (((px - b.ox) % SCENE_W) + SCENE_W) % SCENE_W;
        // The caves have no ground of their own, so theirs repeats downwards.
        const sy = b.region.kind === 'cave' ? (py - b.oy) % SCENE_H : py - b.oy;
        const scene = this.sceneOf(b);
        if (scene && sy >= 0 && sy < SCENE_H) {
          const j = (sy * SCENE_W + sx) * 4;
          const a = scene[j + 3] / 255;
          if (a > 0) {
            cr = cr * (1 - a) + scene[j] * a;
            cg = cg * (1 - a) + scene[j + 1] * a;
            cb = cb * (1 - a) + scene[j + 2] * a;
          }
        }
        data[i * 4] = cr;
        data[i * 4 + 1] = cg;
        data[i * 4 + 2] = cb;
        data[i * 4 + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
    const chunk: Chunk = { cx, cy, back, front, rock, looks };
    for (let row = 0; row < 4; row++) {
      yield;
      this.paintFront(chunk, 0, row * 64, CHUNK_W, 64);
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
    for (let y = 0; y < mh; y++)
      for (let x = 0; x < mw; x++) {
        const px = ox + x0 + x - pad;
        const py = oy + y0 + y - pad;
        const inside =
          chunk.looks[
            Math.max(0, Math.min(CHUNK_H - 1, y0 + y - pad)) * CHUNK_W +
              Math.max(0, Math.min(CHUNK_W - 1, x0 + x - pad))
          ];
        let dx = 0;
        let dy = 0;
        if (!this.looks[inside].region.square || inside === this.soil) {
          dx = noise(px / 5, py / 6, 3) * 2.4;
          dy = noise(px / 7, py / 5, 4) * 1.1;
        }
        const t = this.tile(
          Math.floor((px + dx) / T),
          Math.floor((py + dy) / T)
        );
        mask[y * mw + x] = isSolid(t) ? 1 : 0;
      }
    const depths = new Map<number, number>();
    const depthAt = (tx: number, ty: number) => {
      const key = ty * 4096 + tx;
      let d = depths.get(key);
      if (d === undefined) depths.set(key, (d = this.depth(tx, ty)));
      return d;
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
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
        let r: number;
        let gr: number;
        let b: number;
        if (!mask[m - mw]) [r, gr, b] = look.edge[0];
        else if (
          !mask[m - mw * 2] ||
          (!mask[m - mw * 3] && hash(px, 2, 8) > 0.4)
        )
          [r, gr, b] = look.edge[1];
        else if (!mask[m - 1] || !mask[m + 1] || !mask[m + mw]) {
          [r, gr, b] = look.rock[0];
          r *= 0.7;
          gr *= 0.7;
          b *= 0.7;
        } else {
          const fx = px / T - 0.5;
          const fy = py / T - 0.5;
          const tx = Math.floor(fx);
          const ty = Math.floor(fy);
          const u = fx - tx;
          const v = fy - ty;
          const d =
            (depthAt(tx, ty) * (1 - u) + depthAt(tx + 1, ty) * u) * (1 - v) +
            (depthAt(tx, ty + 1) * (1 - u) + depthAt(tx + 1, ty + 1) * u) * v;
          // A few flat steps with a ragged edge, like the rest of the art.
          const s = Math.round((d + (hash(px, py, 2) - 0.5) * 0.05) * 9) / 9;
          r = chunk.rock[i * 3] * s;
          gr = chunk.rock[i * 3 + 1] * s;
          b = chunk.rock[i * 3 + 2] * s;
        }
        data[o] = r;
        data[o + 1] = gr;
        data[o + 2] = b;
        data[o + 3] = 255;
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
    const last = Math.floor((y + h - TOP) / CHUNK_H) + 1;
    for (
      let cy = Math.max(0, Math.floor((y - TOP) / CHUNK_H) + 1);
      cy <= Math.min(DEEP, last);
      cy++
    )
      for (
        let cx = Math.max(0, Math.floor(x / CHUNK_W));
        cx <= Math.min(MAP_W / 20 - 1, Math.floor((x + w) / CHUNK_W));
        cx++
      )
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
      if (right > left && bottom > top)
        this.paintFront(chunk, left, top, right - left, bottom - top);
    }
    // One that is half painted starts over, if this is in it.
    for (const key of this.over(tx - 3, ty - 3, tx1 + 3, ty1 + 3))
      if (this.job?.key === key) this.job = undefined;
  }
}
