/*
 * What the ground and the back walls are made of. A texture gives every world
 * pixel a step on a colour ramp, from 0 (the dark gap) to 4 (lit).
 */
import { dots } from '../engine/mould.ts';
import { context, hash, makeCanvas, noise, Pen } from '../engine/pix.ts';
import type { Region } from './types.ts';

export type TextureName =
  | 'cobble'
  | 'moon'
  | 'brick'
  | 'blocks'
  | 'planks'
  | 'panels'
  | 'crates'
  | 'concrete'
  | 'wicker'
  | 'tiles'
  | 'marble'
  | 'cake'
  | 'paper'
  | 'wire'
  | 'velvet'
  | 'drawers'
  | 'paint'
  | 'circuit'
  | 'sand'
  | 'soil'
  | 'crystal'
  | 'slate'
  | 'basalt';

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Where the stones around lie, so that it is worked out once for each. */
const SLOTS = 64;
/** Stones lit from the top left. */
function stones(cell: number, stretch: number, seed: number) {
  const size = SLOTS * SLOTS;
  const xs = new Float64Array(size);
  const ys = new Float64Array(size);
  const tones = new Float64Array(size);
  const whose = new Float64Array(size).fill(-1e9);
  const slot = (cx: number, cy: number) => {
    const i = (cy & (SLOTS - 1)) * SLOTS + (cx & (SLOTS - 1));
    const id = cy * 65536 + cx;
    if (whose[i] !== id) {
      whose[i] = id;
      xs[i] = cx + 0.15 + hash(cx, cy, seed) * 0.7;
      ys[i] = cy + 0.15 + hash(cx, cy, seed + 1) * 0.7;
      tones[i] = hash(cx, cy, seed + 2) - 0.5;
    }
    return i;
  };
  return (x: number, y: number) => {
    const gx = x / (cell * stretch);
    const gy = y / cell;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);
    let best = 81;
    let next = 81;
    let at = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const k = slot(cx + i, cy + j);
        const dx = gx - xs[k];
        const dy = gy - ys[k];
        const d = dx * dx + dy * dy;
        if (d < best) {
          next = best;
          best = d;
          at = k;
        } else if (d < next) next = d;
      }
    if (Math.sqrt(next) - Math.sqrt(best) < 1.1 / cell) return 0;
    return 1.95 + tones[at] * 1.1 + (xs[at] - gx + (ys[at] - gy) * 1.3) * 1.5;
  };
}

function bricks(x: number, y: number, w: number, h: number, seed: number) {
  const row = Math.floor(y / h);
  const gx = x + (row & 1 ? w / 2 : 0) + Math.floor(hash(row, 3, seed) * 4);
  const col = Math.floor(gx / w);
  const u = mod(gx, w);
  const v = mod(y, h);
  if (u < 1 || v < 1) return 0;
  return (
    1.6 + hash(col, row, seed) * 1.2 + (v < 2 ? 0.9 : 0) - (v > h - 2 ? 0.6 : 0)
  );
}

/** Rectangles with a bevel, used for crates, panels, drawers and tiles. */
function bevel(x: number, y: number, w: number, h: number) {
  const u = mod(x, w);
  const v = mod(y, h);
  if (u === 0 || v === 0) return 0;
  if (v === 1 || u === 1) return 3.4;
  if (v === h - 1 || u === w - 1) return 1.2;
  return 2.2;
}

const lumps = stones(17, 1.1, 41);
const gems = stones(15, 0.8, 23);

const makers: Record<TextureName, (x: number, y: number) => number> = {
  cobble: stones(11, 1.35, 2),
  moon: stones(16, 1.3, 14),
  brick: (x, y) => bricks(x, y, 18, 8, 5),
  blocks: (x, y) =>
    1.2 +
    Math.floor(hash(Math.floor(x / 2), Math.floor(y / 2), 8) * 3) * 0.8 +
    (mod(y, 16) === 0 || mod(x, 16) === 0 ? -0.5 : 0),
  planks: (x, y) => {
    const row = Math.floor(y / 8);
    if (mod(y, 8) === 7) return 0.4;
    if (mod(x + Math.floor(hash(row, 1, 4) * 40), 40) === 0) return 0.4;
    return (
      2 +
      (hash(row, Math.floor(x / 40), 3) - 0.5) +
      (hash(Math.floor(x / 9), y, 6) > 0.78 ? -0.8 : 0) +
      (mod(y, 8) === 0 ? 0.9 : 0)
    );
  },
  panels: (x, y) => {
    const b = bevel(x, y, 32, 16);
    const u = mod(x, 32);
    const v = mod(y, 16);
    return (u === 3 || u === 28) && (v === 3 || v === 12) ? 0.6 : b;
  },
  crates: (x, y) => {
    const u = mod(x, 16);
    const v = mod(y, 16);
    if (u === 0 || v === 0) return 0;
    if (u < 3 || v < 3 || u > 13 || v > 13) return v < 2 ? 3.6 : 2.6;
    if (Math.abs(u - v) < 2) return 2.7;
    return mod(v, 4) === 3 ? 1.1 : 1.8;
  },
  concrete: (x, y) =>
    mod(x, 48) === 0 || mod(y, 32) === 0
      ? 0.8
      : 2.1 + noise(x / 13, y / 13, 4) * 0.8 + (hash(x, y, 9) > 0.96 ? -1 : 0),
  wicker: (x, y) => {
    const a = Math.floor(x / 6) + Math.floor(y / 4);
    const u = mod(x, 6);
    const v = mod(y, 4);
    if (v === 3) return 0.6;
    return a & 1 ? 2 + (v === 0 ? 1.2 : 0) - (u === 0 ? 1 : 0) : 1.3 + u * 0.2;
  },
  tiles: (x, y) => bevel(x, y, 16, 16) + (((x >> 4) + (y >> 4)) & 1 ? 0.7 : 0),
  marble: (x, y) => {
    if (mod(y, 24) === 0) return 0.7;
    const n = noise(x / 19 + noise(x / 9, y / 9, 3), y / 11, 7);
    return Math.abs(n) < 0.07 ? 1.2 : 2.7 + n * 0.8;
  },
  cake: (x, y) => {
    const v = mod(y + Math.round(noise(x / 12, 1, 5) * 2), 20);
    if (v < 5) return v === 0 ? 4 : 3.4;
    return hash(x, y, 12) > 0.9 ? 0.8 : 1.6 + (v < 7 ? -0.7 : 0);
  },
  paper: (x, y) => {
    const v = mod(y, 6);
    if (v === 0) return 1.1;
    return 2.6 + (hash(Math.floor(x / 30), Math.floor(y / 6), 2) - 0.5) * 1.3;
  },
  wire: (x, y) =>
    mod(x, 16) === 0 || mod(y, 16) === 0 || mod(x + y, 16) === 0 ? 3.2 : 0.9,
  velvet: (x, y) =>
    1.8 + Math.sin(x / 5 + Math.sin(y / 40) * 1.5) * 1.3 + (y & 1 ? 0.1 : 0),
  drawers: (x, y) => {
    const b = bevel(x, y, 20, 12);
    const u = mod(x, 20);
    const v = mod(y, 12);
    if (v === 5 && u > 7 && u < 13) return 4;
    if (v === 6 && u > 7 && u < 13) return 0.4;
    return b;
  },
  paint: (x, y) => {
    let v = 2;
    for (let i = 0; i < 3; i++) {
      const s = 26 - i * 7;
      const cx = Math.floor(x / s);
      const cy = Math.floor(y / (s * 0.7));
      const px = (cx + 0.3 + hash(cx, cy, i) * 0.4) * s;
      const py = (cy + 0.3 + hash(cx, cy, i + 9) * 0.4) * s * 0.7;
      const d = Math.hypot((x - px) / 1.5, y - py) / (s * 0.38);
      if (d < 1) v = Math.floor(hash(cx, cy, i + 20) * 5);
    }
    return v;
  },
  circuit: (x, y) => {
    const cx = Math.floor(x / 8);
    const cy = Math.floor(y / 8);
    const u = mod(x, 8);
    const v = mod(y, 8);
    const k = hash(cx, cy, 3);
    if (k > 0.86 && Math.hypot(u - 3.5, v - 3.5) < 2.6)
      return Math.hypot(u - 3.5, v - 3.5) < 1.2 ? 0.4 : 3.8;
    if (k < 0.4 && v === 3) return 3.3;
    if (k >= 0.4 && k < 0.7 && u === 3) return 3.3;
    return 1.5;
  },
  sand: (x, y) =>
    2 +
    Math.sin(y / 3 + noise(x / 24, y / 10, 6) * 4) * 0.8 +
    (hash(x, y, 4) > 0.93 ? 1 : 0),
  // Crumbs of earth, with a pebble here and there.
  soil: (x, y) => {
    const cx = Math.floor(x / 15);
    y += Math.floor(hash(cx, 1, 50) * 12);
    const cy = Math.floor(y / 12);
    const k = hash(cx, cy, 51);
    if (k > 0.55) {
      const u = (x - cx * 15 - 5 - k * 5) / (2.4 + hash(cx, cy, 52) * 2.2);
      const v = (y - cy * 12 - 6) / (1.8 + hash(cx, cy, 53) * 1.6);
      const d = u * u + v * v;
      if (d < 1) return d > 0.62 && v > 0 ? 1 : 3 - (u + v) * 0.8;
      if (d < 1.7 && v > 0) return 0.3;
    }
    const clump = lumps(x, y);
    return (
      1.3 +
      (clump ? (clump - 1.95) * 0.55 : -0.5) +
      noise(x / 6, y / 5, 9) * 0.7 +
      (hash(x >> 1, y, 54) > 0.9 ? 0.9 : 0)
    );
  },
  // Broken into facets that catch the light.
  crystal: (x, y) => {
    const v = gems(x, y);
    if (!v) return 0;
    const cut = mod(x * 1.1 + y * 0.6 + Math.floor(v * 3) * 9, 17);
    return Math.round(v * 1.3 - 0.5) + (cut < 1.3 ? 1.4 : cut < 7 ? 0.5 : -0.3);
  },
  // Thin beds on top of each other, a little bent.
  slate: (x, y) => {
    const bent = y + noise(x / 46, 3, 8) * 9 + noise(x / 11, 5, 8) * 1.5;
    const row = Math.floor(bent / 7);
    const v = Math.floor(bent - row * 7);
    const run = 26 + hash(row, 1, 61) * 24;
    const at = x + hash(row, 2, 61) * 60;
    const block = Math.floor(at / run);
    if (v === 0 && hash(Math.floor(x / 9), row, 62) > 0.12) return 0.2;
    if (at - block * run < 1) return 0.5;
    return (
      1.5 +
      hash(row, block, 63) * 1.3 +
      (v === 1 ? 0.9 : v === 6 ? -0.4 : 0) +
      (hash(x >> 2, y, 64) > 0.86 ? -0.7 : 0)
    );
  },
  // Columns; between a few of them it still glows, the last step.
  basalt: (x, y) => {
    const gx = x + Math.round(noise(y / 40, 2, 7) * 3);
    const col = Math.floor(gx / 13);
    const u = gx - col * 13;
    const from = y + hash(col, 1, 71) * 34;
    const part = Math.floor(from / 34);
    const v = from - part * 34 - Math.abs(u - 6) * 0.45;
    if (u === 0 || (v >= 0 && v < 1.2)) {
      const hot = noise(x / 37, y / 29, 72);
      return hot > 0.22 && hash(x >> 2, y >> 2, 73) > 0.2 ? 4 : 0;
    }
    const face = u < 4 ? 1.2 : u < 9 ? 0.3 : -0.6;
    return Math.min(
      3,
      1.5 + face + hash(col, part, 74) * 0.7 + (v < 0 && v > -1.4 ? 0.7 : 0)
    );
  },
};

export const texture = (name: TextureName) => makers[name];

const SLAB = 160;
/** A piece of the rock of a region, for what is not made of tiles. */
export const rockOf = (() => {
  const made = new Map<string, HTMLCanvasElement>();
  return (region: Pick<Region, 'id' | 'rock' | 'rockTexture'>) => {
    const known = made.get(region.id);
    if (known) return known;
    const canvas = makeCanvas(SLAB, SLAB);
    const at = texture(region.rockTexture);
    dots(new Pen(context(canvas)), 0, 0, SLAB, SLAB, (x, y) => {
      const step = Math.round(at(x, y));
      return region.rock[Math.max(0, Math.min(region.rock.length - 1, step))];
    });
    made.set(region.id, canvas);
    return canvas;
  };
})();
