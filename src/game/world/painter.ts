/*
 * Paints the cave a chunk at a time: the back wall with its scenery, and the
 * ground in front. Which region a pixel belongs to is looked up with a wobble,
 * so neighbouring regions grow into each other and there is no seam.
 *
 * All of this is slow, so it runs in a worker (`painter-worker.ts`), and on the
 * page in small bits only where there is none. `terrain.ts` is the other end.
 */
import { spikes } from '../art/field.ts';
import { drawLadder, ladderWide } from '../art/ladder.ts';
import {
  at,
  caves,
  DEEP,
  isSolid,
  MAP_H,
  MAP_W,
  layerAt,
  SKY,
  Tile,
  type World,
} from './generate.ts';
import {
  CHUNK_H,
  CHUNK_W,
  keyOf,
  TOP,
  WIDE,
  type Delivery,
  type Order,
  type Paints,
} from './chunks.ts';
import {
  context,
  hash,
  makeCanvas,
  noise,
  Pen,
  T,
  type Rgb,
} from '../engine/pix.ts';
import { texture } from './textures.ts';
import { paintShow, paintWall, SCENE_H, SCENE_W } from './wall.ts';
import { walls } from './walls.ts';

/** How many pixels one of a rough picture stands for. */
const ROUGH = 4;

interface Look extends Paints {
  rockAt: (x: number, y: number) => number;
  backAt: (x: number, y: number) => number;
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

class Painter {
  readonly chunks = new Map<number, Chunk>();
  readonly roughs = new Set<number>();
  readonly scenes = new Map<string, Uint8ClampedArray>();
  /** The same by look, as the painting asks for every pixel. */
  private readonly walls: (Uint8ClampedArray | undefined)[] = [];
  private readonly soil: number;
  private looks: Look[] = [];
  private readonly world: { tiles: Uint8Array; owner: World['owner'] };
  /** The tiles before anybody dug. */
  private readonly built: Uint8Array;

  constructor({ tiles, owner, looks }: Order & { type: 'world' }) {
    this.world = { tiles, owner };
    this.built = tiles.slice();
    this.soil = looks.length - 1;
    this.know(looks);
  }

  know(looks: Paints[]) {
    this.looks = looks.map((look) => ({
      ...look,
      rockAt: texture(look.rockTexture),
      backAt: texture(look.backTexture),
    }));
  }

  /** Whether the last pixel that `lookAt` had is in the soil on top. */
  private topsoil = false;

  /** The region behind a pixel; ragged near borders. */
  private lookAt(px: number, py: number, cave = false) {
    if (cave) this.topsoil = false;
    const part = cave ? 0 : this.partAt(px, py);
    if (part) return part + caves.length - 1;
    // Lumps of one layer lie in the next one, more and more of them.
    return layerAt(
      (py - TOP) / T +
        noise(px / 90, py / 50, 12) * 9 +
        noise(px / 19, py / 13, 15) * 11 +
        (hash(px >> 1, py >> 1, 16) - 0.5) * 0.7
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

  private sceneOf(look: Look) {
    let scene = this.scenes.get(look.id);
    const paint = walls[look.id];
    if (!scene && paint) {
      scene = paintWall(look, paint);
      this.scenes.set(look.id, scene);
    }
    return scene;
  }

  /** The regions in a chunk whose walls are not known here. */
  missing(cx: number, cy: number) {
    const ids = new Set<string>();
    const top = SKY + (cy - 1) * LINES;
    for (
      let y = Math.max(SKY, top - 2);
      y < Math.min(MAP_H, top + LINES + 2);
      y++
    )
      for (
        let x = Math.max(0, cx * COLS - 2);
        x < Math.min(MAP_W, (cx + 1) * COLS + 2);
        x++
      ) {
        const part = this.world.owner[at(x, y)];
        if (!part) continue;
        const { id, known } = this.looks[part + caves.length - 1];
        if (!known || (!walls[id] && !this.scenes.has(id))) ids.add(id);
      }
    return ids;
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

  *build(cx: number, cy: number): Generator<void, Chunk> {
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
    const look = part ? part + caves.length - 1 : layerAt(ty - SKY);
    return this.looks[look].platform;
  }

  /** Where the ladder starts that this tile is a part of, and how wide it is. */
  private rungAt(tx: number, ty: number) {
    // As it was built: with a part of it gone, the rest stays what it is.
    const { built } = this;
    const row = at(0, ty);
    let from = tx;
    while (from > 0 && built[row + from - 1] === Tile.ladder) from--;
    let n = 1;
    while (from + n < MAP_W && built[row + from + n] === Tile.ladder) n++;
    return { from, n };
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
              if (!this.looks[inside].square || inside === this.soil) {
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
          // All of the row at once: half of it may be in the next picture.
          const { from, n } = this.rungAt(tx, ty);
          const [left, right] = [tx === from, tx === from + n - 1];
          g.save();
          g.beginPath();
          // Only this tile of it, and what sticks out at its sides and on top.
          g.rect(
            x - (left ? 4 : 0),
            y - 9,
            T + (left ? 4 : 0) + (right ? 4 : 0),
            T + 9
          );
          g.clip();
          drawLadder(p, from * T - ox, y, n, {
            row: ty,
            first: this.tile(tx, ty - 1) !== Tile.ladder,
            last: this.tile(tx, ty + 1) !== Tile.ladder,
          });
          // Where the rungs broke off.
          for (const [gone, edge] of [
            [!left && this.tile(tx - 1, ty) !== Tile.ladder, x],
            [!right && this.tile(tx + 1, ty) !== Tile.ladder, x + T - 1],
          ] as const)
            if (gone)
              for (const q of [3, 11]) {
                p.rect(edge, y + q - 1, 1, 5, '#17111f');
                g.clearRect(edge === x ? x : x + T - 2, y + q - 1, 2, 2);
              }
          g.restore();
        } else if (t === Tile.spikes)
          spikes[Math.floor(hash(tx, ty, 5) * 3)](p, x, y);
      }
    g.restore();
  }

  /** One pixel in four, for what is only seen flying past. */
  rough(cx: number, cy: number) {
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
        } else if (tile === Tile.ladder) {
          const { from, n } = this.rungAt(tx, ty);
          if (Math.abs(px - (from + n / 2) * T) < ladderWide(n) / 2)
            f.data.set([140, 92, 50, 255], o);
        }
        if (py < TOP || py >= MAP_H * T) continue;
        const look = this.looks[behind];
        let c: ArrayLike<number> =
          look.back[Math.max(0, Math.min(4, Math.round(look.backAt(px, py))))];
        const scene = this.sceneOf(look);
        const sx = (((px - look.ox) % SCENE_W) + SCENE_W) % SCENE_W;
        const sy = look.cave ? (py - look.oy) % SCENE_H : py - look.oy;
        if (scene && sy >= 0 && sy < SCENE_H) {
          const i = (sy * SCENE_W + sx) * 4;
          if (scene[i + 3] > 127) c = scene.subarray(i, i + 3);
        }
        for (let k = 0; k < 3; k++) b.data[o + k] = c[k];
        b.data[o + 3] = 255;
      }
    bg.putImageData(b, 0, 0);
    fg.putImageData(f, 0, 0);
    return { back, front };
  }

  /** Tiles that are something else now. */
  dig(x0: number, y0: number, w: number, h: number, to: Uint8Array) {
    for (let y = 0; y < h; y++)
      this.world.tiles.set(to.subarray(y * w, (y + 1) * w), at(x0, y0 + y));
  }

  put(index: number, tile: number) {
    this.world.tiles[index] = tile;
  }

  private scrap?: ImageData;
  /** Paints what these tiles change in a chunk. Null if that is nothing. */
  mend(chunk: Chunk, tx0: number, ty0: number, tx1: number, ty1: number) {
    const ox = chunk.cx * CHUNK_W;
    const oy = TOP + (chunk.cy - 1) * CHUNK_H;
    const left = Math.max(0, (tx0 - 3) * T - ox);
    const top = Math.max(0, (ty0 - 3) * T - oy);
    const right = Math.min(CHUNK_W, (tx1 + 4) * T - ox);
    const bottom = Math.min(CHUNK_H, (ty1 + 4) * T - oy);
    if (right <= left || bottom <= top) return undefined;
    // What comes to light there.
    const g = context(chunk.back, true);
    let back = false;
    for (let y = top; y < bottom; y += T)
      for (let x = left; x < right; x += T) {
        const image = (this.scrap ??= g.createImageData(T, T));
        if (!this.paintTile(chunk, (y / T) * COLS + x / T, image, false))
          continue;
        g.putImageData(image, x, y);
        back = true;
      }
    this.paintFront(chunk, left, top, right - left, bottom - top);
    return { back };
  }

  /** The displays of the halls, one at a time. */
  *shows() {
    for (const [i, look] of this.looks.entries())
      if (!look.cave && i !== this.soil && walls[look.id])
        yield { id: look.id, picture: paintShow(look, walls[look.id]) };
  }
}

/** Chunks from a point outwards. */
function* around(x: number, y: number): Generator<[number, number]> {
  const cx = Math.floor(x / CHUNK_W);
  const cy = Math.floor((y - TOP) / CHUNK_H) + 1;
  for (let d = 0; d < 3; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++)
        if (
          Math.max(Math.abs(dx), Math.abs(dy)) === d &&
          cx + dx >= 0 &&
          cx + dx < WIDE &&
          cy + dy >= 0 &&
          cy + dy <= DEEP
        )
          yield [cx + dx, cy + dy];
}
/** How many chunks are kept, and how far from the view. */
const KEEP = 48;
const FAR = 3;

/**
 * Paints whatever is the most urgent, in bits of `ms`, and hands it over.
 * Returns where the orders go.
 */
export function startPainter(
  post: (delivery: Delivery) => void,
  /** Calls back when there is time for the next bit. */
  later: (work: () => void) => void,
  ms: number
) {
  let painter: Painter | undefined;
  let view: { x: number; y: number; stay?: { x: number; y: number } } = {
    x: 0,
    y: 0,
  };
  let job: { key: number; steps: Generator<void, Chunk> } | undefined;
  let shows: ReturnType<Painter['shows']> | undefined;
  let wanted: number[] = [];
  /** What the page has a picture of. */
  const there = new Set<number>();
  const asked = new Set<string>();
  /** Boxes of tiles that changed since the last bit of work. */
  let dug: [x0: number, y0: number, x1: number, y1: number][] = [];
  let busy = false;

  const deliver = async (key: number, chunk: Chunk, back: boolean) => {
    const of = painter;
    const [front, wall] = await Promise.all([
      createImageBitmap(chunk.front),
      back ? createImageBitmap(chunk.back) : undefined,
    ]);
    if (of !== painter) return;
    there.add(key);
    post({ type: 'chunk', key, front, back: wall });
  };

  const mend = (on: Painter) => {
    const boxes = dug;
    dug = [];
    for (const [key, chunk] of on.chunks) {
      let changed = false;
      let back = false;
      for (const box of boxes) {
        const did = on.mend(chunk, ...box);
        changed ||= !!did;
        back ||= !!did?.back;
      }
      if (changed) void deliver(key, chunk, back);
    }
  };

  const drop = (on: Painter) => {
    if (there.size <= KEEP) return;
    const spots = [view, view.stay ?? view].map(({ x, y }) => [
      Math.floor(x / CHUNK_W),
      Math.floor((y - TOP) / CHUNK_H) + 1,
    ]);
    for (const key of there)
      if (
        spots.every(
          ([cx, cy]) =>
            Math.abs((key % 64) - cx) > FAR ||
            Math.abs(Math.floor(key / 64) - cy) > FAR
        )
      ) {
        there.delete(key);
        on.chunks.delete(key);
        post({ type: 'drop', key });
      }
  };

  const sketch = (on: Painter, key: number) => {
    const [cx, cy] = [key % 64, Math.floor(key / 64)];
    if (on.roughs.has(key) || on.missing(cx, cy).size) return false;
    on.roughs.add(key);
    post({ type: 'rough', key, ...on.rough(cx, cy) });
    return true;
  };

  /** One small step of the most urgent thing. False if there is none. */
  const step = (on: Painter): boolean => {
    if (dug.length) mend(on);
    while (wanted.length) if (sketch(on, wanted.shift()!)) return true;
    if (!job)
      for (const [cx, cy] of around(view.x, view.y)) {
        const key = keyOf(cx, cy);
        if (on.chunks.has(key)) continue;
        const missing = on.missing(cx, cy);
        for (const id of missing)
          if (!asked.has(id)) {
            asked.add(id);
            post({ type: 'need', id });
          }
        if (missing.size) continue;
        job = { key, steps: on.build(cx, cy) };
        break;
      }
    if (job) {
      const { done, value } = job.steps.next();
      if (done) {
        on.chunks.set(job.key, value);
        void deliver(job.key, value, true);
        job = undefined;
        drop(on);
      }
      return true;
    }
    const show = shows?.next();
    if (show && !show.done) {
      post({ type: 'show', ...show.value });
      return true;
    }
    // With nothing else to do, rough pictures of all the rest.
    for (let key = 0; key < (DEEP + 1) * 64; key++)
      if (key % 64 < WIDE && sketch(on, key)) return true;
    return false;
  };

  const work = () => {
    const end = performance.now() + ms;
    while (painter && performance.now() < end)
      if (!step(painter)) {
        busy = false;
        return;
      }
    later(work);
  };

  /** What was painted of these tiles is wrong now. */
  const forget = (
    on: Painter,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    const row = (ty: number) => Math.floor((ty * T - TOP) / CHUNK_H) + 1;
    const keys: number[] = [];
    for (let cy = row(y0 - 3); cy <= row(y1 + 3); cy++)
      for (
        let cx = Math.floor((x0 - 3) / COLS);
        cx <= Math.floor((x1 + 3) / COLS);
        cx++
      )
        keys.push(keyOf(cx, cy));
    for (const key of keys) {
      on.roughs.delete(key);
      // One that is half painted starts over.
      if (job?.key === key) job = undefined;
    }
    return keys;
  };

  return (order: Order) => {
    if (order.type === 'world') {
      painter = new Painter(order);
      shows = painter.shows();
      job = undefined;
      wanted = [];
      dug = [];
      there.clear();
      asked.clear();
    }
    if (!painter) return;
    if (order.type === 'looks') {
      painter.know(order.looks);
      asked.clear();
    } else if (order.type === 'view') view = order;
    else if (order.type === 'rough') wanted = order.keys;
    else if (order.type === 'scene') painter.scenes.set(order.id, order.data);
    else if (order.type === 'dug') {
      const { x, y, w, h, to } = order;
      painter.dig(x, y, w, h, to);
      const box = [x, y, x + w - 1, y + h - 1] as const;
      forget(painter, ...box);
      dug.push([...box]);
    } else if (order.type === 'reset')
      for (const [i, index] of order.at.entries()) {
        painter.put(index, order.to[i]);
        const [x, y] = [index % MAP_W, Math.floor(index / MAP_W)];
        // The page keeps the old picture until the new one is there.
        for (const key of forget(painter, x, y, x, y))
          painter.chunks.delete(key);
      }
    if (busy) return;
    busy = true;
    later(work);
  };
}
