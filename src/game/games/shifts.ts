/*
 * How a machine turns into its game, and back again. Every game has its own
 * way in and its own way out. The two pictures are painted aside first; all
 * of a way follows from `u`, which goes from 0, all old, to 1, all new.
 */
import { art, ease, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';
import type { Sheet } from './wreck.ts';

interface Put {
  /** Moved by that much. */
  x?: number;
  y?: number;
  turn?: number;
  /** Stretched around its middle. */
  wide?: number;
  high?: number;
}
type Cut = (x: number, y: number, w: number, h: number, put?: Put) => void;
interface Scene {
  p: Pen;
  /** What was there and what comes, in pieces. */
  old: Cut;
  young: Cut;
  u: number;
  glow: string;
}
type Way = (scene: Scene) => void;

/** All of it: (0, 0) is the middle of the floor. */
const [L, T, W, H] = [-176, -240, 352, 240];
/** The part of a sheet that all of it is on, around the middle of the floor. */
export const STAGE = { l: L, t: T, w: W, h: H };
/** Where most of a game is. */
const HEART = -72;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** How far `u` is on its way from `a` to `b`. */
const part = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
/** 0 at both ends and 1 in the middle. */
const hump = (u: number) => Math.sin(clamp(u) * Math.PI);
/** Lands, and jumps up a little twice. */
const drop = (u: number) => {
  const v = clamp(u);
  if (v < 0.6) return (v / 0.6) ** 2;
  if (v < 0.86) return 1 - hump((v - 0.6) / 0.26) * 0.09;
  return 1 - hump((v - 0.86) / 0.14) * 0.025;
};
/** Goes past it and comes back. */
const back = (u: number) => {
  const v = clamp(u) - 1;
  return 1 + 2.4 * v ** 3 + 1.4 * v ** 2;
};

/** The sheet is only painted if any of it is shown. */
function cutter(p: Pen, sheet: () => Sheet): Cut {
  const { g } = p;
  let made: Sheet | undefined;
  return (x, y, w, h, put) => {
    const { by, l, t, g: from } = (made ??= sheet());
    const { canvas } = from;
    const sx = Math.round(by * (x - l));
    const sy = Math.round(by * (y - t));
    const sw = Math.round(by * (x + w - l)) - sx;
    const sh = Math.round(by * (y + h - t)) - sy;
    if (sw <= 0 || sh <= 0) return;
    const { x: dx = 0, y: dy = 0, turn = 0, wide = 1, high = 1 } = put ?? {};
    if (Math.abs(wide) < 0.01 || Math.abs(high) < 0.01) return;
    const [dw, dh] = [sw / by, sh / by];
    if (!turn && wide === 1 && high === 1) {
      g.drawImage(
        canvas,
        sx,
        sy,
        sw,
        sh,
        sx / by + l + dx,
        sy / by + t + dy,
        dw,
        dh
      );
      return;
    }
    g.save();
    g.translate(x + w / 2 + dx, y + h / 2 + dy);
    if (turn) g.rotate(turn);
    g.scale(wide, high);
    g.drawImage(canvas, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
    g.restore();
  };
}

/** Goes over all of it in tiles, each with how far it is, `v`. */
function tiles(
  { old, young, u }: Scene,
  w: number,
  h: number,
  /** When a tile starts, 0 to 1, by its middle. */
  when: (x: number, y: number) => number,
  put: (v: number, x: number, y: number) => Put | undefined,
  /** How much of the time one tile takes. */
  long = 0.4
) {
  for (let y = T; y < T + H; y += h)
    for (let x = L; x < L + W; x += w) {
      const [cx, cy] = [x + w / 2, y + h / 2];
      const from = clamp(when(cx, cy)) * (1 - long);
      const v = part(u, from, from + long);
      (v < 0.5 ? old : young)(
        x,
        y,
        w,
        h,
        v > 0 && v < 1 ? put(v, cx, cy) : undefined
      );
    }
}
/** The new one left of `x`, the old one right of it. */
function split({ old, young }: Scene, x: number) {
  const at = Math.max(L, Math.min(L + W, x));
  young(L, T, at - L, H);
  old(at, T, L + W - at, H);
}
const across = (x: number) => (x - L) / W;
const down = (y: number) => (y - T) / H;

/* --- One for every game ------------------------------------------------ */

/** Where the press is: it comes down in three blows, and goes back up. */
const blow = (u: number) => {
  let y = T - 10;
  for (const [from, to, at] of [
    [0.02, 0.12, -122],
    [0.18, 0.26, -76],
    [0.32, 0.4, -34],
    [0.46, 0.53, -3],
  ])
    y += (at - y) * part(u, from, to) ** 2;
  return y + (T - 40 - y) * ease(part(u, 0.66, 1));
};
/** When it gets down to `y`. */
const crushed = (y: number) => {
  let u = 0;
  while (u < 0.53 && blow(u) < y) u += 0.005;
  return u;
};
const jaw = art(332, 22, 166, 20, (p) => {
  p.rect(0, 0, 332, 22, K);
  p.rect(1, 1, 330, 13, '#5c6680');
  p.rect(1, 1, 330, 3, '#a8b2c8');
  p.rect(1, 11, 330, 3, '#3a4258');
  for (let x = 9; x < 323; x += 22) {
    p.rect(x, 5, 3, 3, K);
    p.rect(x, 5, 2, 2, '#d8e0ee');
  }
  for (let x = 0; x < 330; x += 8)
    p.rect(x + 1, 14, Math.min(8, 330 - x), 6, x % 16 ? '#ffcf50' : '#2a2434');
});
/** A steel press breaks it to pieces, blow by blow, and uncovers the new one. */
const press: Way = ({ p, old, young, u }) => {
  const y = Math.min(-3, blow(u));
  if (u > 0.6) young(L, y - 8, W, 8 - y);
  else {
    // What is still under it shakes at every blow.
    const beat = Math.max(
      ...BLOWS.slice(0, 3).map((at) =>
        u < at ? 0 : 1 - part(u, at, at + 0.07)
      )
    );
    old(L, y, W, -y, { x: Math.sin(u * 420) * 2.5 * beat });
  }
  // The rest flies off in pieces, which end up on the floor beside it.
  const size = 13;
  for (let cy = -13; cy > T; cy -= size) {
    const from = crushed(cy);
    const age = (u - from) * 76;
    if (age <= 0 || age > 60) continue;
    for (let cx = L; cx < L + W; cx += size) {
      const n = cx * 7 + cy;
      const way = Math.sign(cx + size / 2) * (0.7 + hash(n, 1) * 3.4);
      const up = 1 + hash(n, 2) * 3.2;
      let fall = up * age - 0.17 * age * age;
      const floor = cy + size - 4;
      // Bounces once.
      if (fall < floor) {
        const over = (floor - fall) / 9;
        fall = floor + Math.max(0, Math.sin(Math.min(over, 3.1)) * 7);
      }
      const left = 1 - part(age, 34, 60);
      if (left <= 0) continue;
      old(cx, cy, size, size, {
        x: way * age,
        y: -fall,
        turn: (hash(n, 3) - 0.5) * 0.3 * Math.min(age, 26),
        wide: left,
        high: left,
      });
    }
  }
  // Dust from under its edge at every blow.
  for (const [at, high] of [
    [0.12, -122],
    [0.26, -76],
    [0.4, -34],
    [0.53, -2],
  ]) {
    const v = part(u, at, at + 0.16);
    if (v <= 0 || v >= 1) continue;
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const far = hash(i, 5) * 150 + ease(v) * (20 + hash(i, 6) * 46);
      const r = (3 + hash(i, 7) * 7) * (1 - v);
      if (r > 0.6)
        p.disc(
          side * far,
          high - v * 16 * hash(i, 8),
          r,
          i % 3 ? '#8a7c88' : '#c4b8b4'
        );
    }
  }
  p.rect(-15, T, 30, y - T - 20, K);
  p.rect(-13, T, 26, y - T - 20, '#6f7890');
  p.rect(-9, T, 5, y - T - 20, '#d8e0ee');
  p.rect(6, T, 7, y - T - 20, '#3a4258');
  p.rect(-26, y - 34, 52, 16, K);
  p.rect(-24, y - 32, 48, 12, '#4a5470');
  p.rect(-24, y - 32, 48, 3, '#8e9ab4');
  jaw(p, 0, y);
};

/** Magnets lift it away, one crate wide each, and bring the new one. */
const hoist: Way = (scene) => {
  const { p } = scene;
  const wide = 44;
  const lift = (v: number) =>
    v < 0.5 ? ease(part(v, 0.12, 0.5)) ** 1.6 : 1 - drop(part(v, 0.5, 1));
  tiles(
    scene,
    wide,
    H,
    (x) => hash(x, 3),
    (v) => ({ y: -lift(v) * H, turn: Math.sin(v * 26) * 0.012 * hump(v) }),
    0.62
  );
  for (let x = L; x < L + W; x += wide) {
    const from = hash(x + wide / 2, 3) * 0.38;
    const v = part(scene.u, from, from + 0.62);
    if (v <= 0 || v >= 1) continue;
    // Comes down for it first, and is off again before the end.
    const reach = back(part(v, 0, 0.12)) * (1 - ease(part(v, 0.84, 1)));
    const y = T + (T * lift(v) - T + 78) * reach - 8;
    const mid = x + wide / 2;
    p.rect(mid - 1, T, 2, y - T, K);
    p.rect(mid - 9, y - 1, 18, 9, K);
    p.rect(mid - 8, y, 16, 6, '#e23d3d');
    p.rect(mid - 8, y, 16, 2, '#ff8a6a');
    for (const s of [-8, 4]) p.rect(mid + s, y + 6, 4, 4, '#d8e0ee');
  }
};

/** Where the front of a wave is, and how much of it is still standing. */
const wave = (u: number) => {
  const front =
    u < 1 ? -330 + u * 620 : 290 + 210 * (1 - 1 / (1 + (u - 1) * 3));
  // Swells up, breaks when it is past the stage, and drains away.
  const crest = ease((front + 330) / 130) * (1 - ease((u - 0.98) / 0.42));
  const rest = part(u, 0.5, 1.1) * (1 - ease((u - 1.35) / 0.85));
  return { front, crest, rest };
};
/** When there is nothing left of it. */
export const DRY = 3.2;
/** One big wave rolls through and takes it along; `drawWave` has the water. */
const flood: Way = (scene) => split(scene, wave(scene.u).front - 92);

/** The floor and the ceiling at some x, from the floor in the middle. */
export type Bed = (x: number) => { floor: number; roof: number } | undefined;
export type Water = readonly [deep: string, mid: string, light: string];
/** The water of a flood; it runs on through the cave for as long as it can. */
export function drawWave(
  p: Pen,
  [deep, mid, light]: Water,
  u: number,
  bed: Bed
) {
  const { front, crest, rest } = wave(u);
  /** Up at the crest, a long slope behind it, and shallow water after that. */
  const level = (x: number) => {
    const d = front - x;
    if (d < 0) return 0;
    const rise = d < 34 ? Math.sin((d / 34) * (Math.PI / 2)) ** 0.6 : 1;
    const tail = d < 110 ? 1 : 1 - ease((d - 110) / 130);
    const ripple =
      Math.sin(x * 0.07 + u * 30) * 4 + Math.sin(x * 0.17 - u * 44) * 2;
    return Math.max(
      (196 * rise * tail + ripple * tail) * crest,
      (15 * Math.min(1, d / 20) + ripple * 0.5) * rest
    );
  };
  const sunk = ease((u - 1.3) / (DRY - 1.4));
  for (let x = Math.floor(front / 2) * 2; x > -480; x -= 2) {
    const at = bed(x);
    if (!at) continue;
    const h = level(x);
    const pit = Math.max(0, at.floor);
    // Lower ground runs full first, and is the last to run dry.
    const surface = -h + pit * sunk;
    if (h <= 1 && (!pit || sunk >= 1)) continue;
    const pour = Math.min(1, ((front - x) / 60) ** 2);
    const floor = pit ? Math.max(1, pit * pour) : at.floor;
    // Under a low ceiling it fills all there is.
    const top = Math.max(surface, at.roof);
    const high = floor - top;
    if (high <= 0) continue;
    const full = top > surface;
    if (!full) p.rect(x, top - 1, 2, 1, K);
    p.rect(x, top, 2, high, deep);
    // Light comes through where it is thin.
    const thin = 14 + Math.max(0, 30 - (front - x)) * 1.6 * crest;
    p.rect(
      x,
      top,
      2,
      Math.max(
        0,
        Math.min(
          high,
          Math.min(high * 0.6, thin) + Math.sin(x * 0.1 + u * 20) * 4
        )
      ),
      mid
    );
    if (!full) p.rect(x, top, 2, Math.min(3, high), light);
  }
  const free = (x: number, y: number) => {
    const at = bed(x);
    return !!at && y > at.roof + 3 && y < at.floor;
  };
  // Streaks that run up in it.
  for (let i = 0; i < 16; i++) {
    const x = front - 16 - i * 12 - hash(i, 1) * 8;
    const y = -((hash(i, 2) + u * 2.4) % 1) * level(x) * 0.8;
    if (level(x) > 30 && free(x, y - 16))
      p.rect(x, y - 16, 2, 10 + hash(i, 3) * 14, mid);
  }
  // Foam along its front, and spray ahead of it.
  const force = Math.max(crest, rest * 0.3);
  for (let i = 0; i < 26; i++) {
    const high = hash(i, 4);
    const x = front - 34 * high ** 3 + hash(i, 5) * 14 - 8;
    const beat = (hash(i, 6) + u * 5) % 1;
    const y = -4 - high * 196 * crest + beat * 12 * crest;
    const size = (3 + hash(i, 7) * 6) * (1 - beat * 0.5) * force;
    if (size < 0.8 || !free(x, y)) continue;
    p.disc(x, y, size, light);
    p.disc(x - 1, y - 1, size * 0.6, '#ffffff');
  }
  for (let i = 0; i < 14; i++) {
    const v = (hash(i, 8) + u * 3) % 1;
    const x = front + v * 46;
    const y = (-120 * hash(i, 9) - Math.sin(v * Math.PI) * 40) * crest;
    if (y < -1 && free(x, y)) p.disc(x, y, 2.4 * (1 - v), light);
  }
  // Where the rock gets low it bursts, and falls back into the rest.
  const wall = burstAt(bed);
  const v = part(u, (wall + 330) / 620, (wall + 330) / 620 + 0.75);
  if (v > 0 && v < 1)
    for (let i = 0; i < 46; i++) {
      const speed = 60 + hash(i, 10) * 190;
      const x = wall - 6 - hash(i, 11) * 14 - v * hash(i, 12) * 170;
      const y = -30 - hash(i, 14) * 90 - speed * v * 1.5 + 330 * v * v;
      const r = (2 + hash(i, 13) * 6) * (1 - v * 0.7);
      if (!free(x, y)) continue;
      p.disc(x, y, r + 1, mid);
      p.disc(x, y, r, i % 3 ? light : '#ffffff');
    }
}
/** The first x to the right of the stage where a wave runs into rock. */
const burstAt = (bed: Bed) => {
  let x = 120;
  while (x < 330 && (bed(x)?.roof ?? 0) < -110) x += 8;
  return x;
};

/** Rollers in the floor pull the new one in, a stretch at a time. */
const feed: Way = ({ p, old, young, u }) => {
  const pulls = 5;
  const at = part(u, 0.1, 0.92) * pulls;
  const off = Math.round(((Math.floor(at) + ease(at % 1)) * H) / pulls);
  if (off < H) old(L, T + off, W, H - off, { y: -off });
  if (off) young(L, T, W, off, { y: H - off });
  const out = back(part(u, 0, 0.1)) * (1 - ease(part(u, 0.92, 1)));
  if (out <= 0) return;
  // A housing with a slot; the two rollers turn with what goes through.
  const y = -20 * out;
  p.rect(-172, y - 1, 344, 21, K);
  p.rect(-171, y, 342, 19, '#5c6680');
  p.rect(-171, y, 342, 2, '#a8b2c8');
  p.rect(-171, y + 15, 342, 4, '#3a4258');
  p.rect(-160, y + 4, 320, 9, K);
  for (let x = -158; x < 158; x += 2) {
    const turn = (off * 0.9 + x * 0.5) % 16;
    const lit = turn < 0 ? turn + 16 : turn;
    p.rect(x, y + 5, 2, 7, '#c0503c');
    p.rect(x, y + 5, 2, 1, '#f0866c');
    p.rect(x, y + 11, 2, 1, '#7a2a24');
    if (lit < 4) p.rect(x, y + 6, 2, 5, '#8c342c');
  }
  for (const x of [-167, 163]) {
    p.rect(x, y + 5, 4, 4, K);
    p.rect(x, y + 5, 3, 3, '#d8e0ee');
  }
};

/** Five pages of a calendar turn over at the top, one day after the other. */
const pages: Way = (scene) => {
  const { p } = scene;
  const wide = W / 6;
  for (let i = 0; i < 6; i++) {
    const x = L + i * wide;
    const v = part(scene.u, i * 0.09, i * 0.09 + 0.55);
    if (v >= 1) continue;
    // It swings up around its top edge and out of sight.
    const lean = Math.cos((ease(v) * Math.PI) / 2);
    scene.young(x, T, wide, H);
    const top = -190;
    scene.old(x, top, wide, -top, {
      y: (top / 2) * (1 - lean),
      high: lean,
      wide: 1 + (1 - lean) * 0.12,
    });
    scene.old(x, T, wide, top - T);
    if (v > 0) {
      const y = top - top * lean;
      p.rect(x, y - 3, wide, 3, '#fff4dc');
      p.rect(x, y, wide, 1, K);
      p.rect(x + 6, top - 2, 3, 6, '#d8e0ee');
      p.rect(x + wide - 9, top - 2, 3, 6, '#d8e0ee');
    }
  }
};

/** A huge basketball bounces across and leaves the new one behind it. */
const ball: Way = (scene) => {
  const { p, u } = scene;
  const r = 46;
  const x = L - r + u * (W + r * 2);
  const beat = (u * 2.6) % 1;
  const y = -r - hump(beat) * 88;
  split(scene, x);
  const flat = beat < 0.08 || beat > 0.94 ? 0.9 : 1;
  const { g } = p;
  p.ellipse(x, -2, r * (0.9 - hump(beat) * 0.4), 3, 'rgb(20 12 24 / 0.4)');
  g.save();
  g.translate(x, y + (1 - flat) * r);
  g.scale(2 - flat, flat);
  g.rotate(u * 9);
  p.disc(0, 0, r, K);
  p.disc(0, 0, r - 2, '#c4561c');
  p.disc(-3, -3, r - 6, '#e8752a');
  p.disc(-9, -10, r - 20, '#ff9a44');
  for (const [a, b] of [
    [-1, 0],
    [0, -1],
  ])
    p.line(a * (r - 2), b * (r - 2), -a * (r - 2), -b * (r - 2), K, 3);
  for (const s of [-1, 1])
    for (let k = -8; k < 8; k++) {
      const bow = (n: number) => s * (16 + (n / 8) ** 2 * 18);
      const row = (n: number) => (n / 8) * 31;
      p.line(bow(k), row(k), bow(k + 1), row(k + 1), K, 3);
    }
  g.restore();
};

const COG = 45;
const cogs = ['#8a5a2c', '#6f7890', '#b8842c', '#4f5a78', '#a0703a'].map((c) =>
  art(COG * 2 + 6, COG * 2 + 6, COG + 3, COG + 3, (p) => {
    const m = COG + 3;
    for (const [grow, color] of [
      [1.5, K],
      [0, c],
    ] as const)
      p.poly(
        Array.from({ length: 40 }, (_, k) => {
          const out = (k % 4 < 2 ? COG : COG * 0.84) + grow;
          const a = (k / 40) * Math.PI * 2;
          return [m + Math.cos(a) * out, m + Math.sin(a) * out] as const;
        }),
        color
      );
    // Dished, with holes and a hub, all around one middle.
    p.disc(m, m, COG * 0.7, 'rgb(20 12 30 / 0.35)');
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      p.disc(m + Math.cos(a) * 20, m + Math.sin(a) * 20, 7, K);
    }
    p.disc(m, m, 9, K);
    p.disc(m, m, 7, c);
    p.disc(m, m, 2.7, K);
  })
);
/** Gears grow all over it until nothing is left of it, and shrink again. */
const gears: Way = ({ p, old, young, u }) => {
  (u < 0.5 ? old : young)(L, T, W, H);
  const { g } = p;
  for (let i = 0; i < 26; i++) {
    const x = ((i % 7) - 3) * 50 + (hash(i, 5) - 0.5) * 18;
    const y = -14 - Math.floor(i / 7) * 52 - (i % 2) * 18;
    const from = hash(i, 6) * 0.22;
    const size = u < 0.5 ? part(u, from, from + 0.24) : part(1 - u, from, 0.46);
    const s = size > 0 ? back(size) : 0;
    if (s < 0.05) continue;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.rotate(u * 7 * (i % 2 ? 1 : -1) + i);
    cogs[i % cogs.length](p, 0, 0);
    g.restore();
    // Light from the upper left stays where it is.
    for (let k = 0; k < 6; k++) {
      const a = Math.PI + 0.3 + k * 0.17;
      const r = COG * 0.78 * s;
      p.rect(
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        2,
        2,
        'rgb(255 244 220 / 0.5)'
      );
    }
  }
};

/** A bar of light goes down over it, and all it has read is new. */
const scan: Way = ({ p, old, young, u, glow }) => {
  const y = T + 40 + ease(part(u, 0.06, 0.94)) * (H - 40);
  young(L, T, W, y - T);
  old(L, y, W, -y);
  const on = Math.min(part(u, 0, 0.08), part(1 - u, 0, 0.08));
  if (!on) return;
  const wide = 156 * on;
  // What it has just passed is still bright.
  for (let k = 0; k < 6; k++) {
    p.g.globalAlpha = 0.3 - k * 0.05;
    p.rect(-wide, y - k * 5 - 5, wide * 2, 5, glow);
  }
  p.g.globalAlpha = 1;
  p.rect(-wide, y - 2, wide * 2, 4, glow);
  p.rect(-wide, y - 1, wide * 2, 2, '#ffffff');
  for (const s of [-1, 1]) {
    p.round(s * wide - 7, y - 9, 14, 18, 3, K);
    p.round(s * wide - 5, y - 7, 10, 14, 2, '#5c6680');
    p.rect(s * wide - 4, y - 6, 3, 5, '#d8e0ee');
    p.disc(s * wide, y + 2, 2, glow);
  }
};

const BLOB = 46;
const splats = ['#e2574a', '#ffb52e', '#4fb8e8', '#7ad05a', '#e86ab0'].map(
  (c, i) =>
    art(BLOB * 3 + 8, BLOB * 3 + 8, BLOB * 1.5 + 4, BLOB * 1.5 + 4, (p) => {
      const m = BLOB * 1.5 + 4;
      for (const [grow, color] of [
        [1.5, K],
        [0, c],
      ] as const) {
        p.disc(m, m, BLOB - 4 + grow, color);
        // Arms that shot out of it, each with a drop at its end.
        for (let k = 0; k < 13; k++) {
          const a = ((k + hash(i, k) * 0.5) / 13) * Math.PI * 2;
          const far = BLOB * (1.04 + hash(k, i, 3) * 0.34);
          const thick = 5 + hash(k, i) * 9;
          for (let n = 0; n < 6; n++)
            p.disc(
              m + Math.cos(a) * (BLOB - 6 + ((far - BLOB + 6) * n) / 5),
              m + Math.sin(a) * (BLOB - 6 + ((far - BLOB + 6) * n) / 5),
              thick * (n === 5 ? 0.62 : 0.8 - n * 0.13) + grow,
              color
            );
        }
      }
      // Wet, but flat.
      p.line(m - 27, m - 5, m - 14, m - 25, '#fff4dc', 3);
      p.disc(m - 2, m - 31, 2, '#fff4dc');
    })
);
/** Thrown at it from everywhere, and then it all runs down. */
const splash: Way = ({ p, old, young, u }) => {
  (u < 0.5 ? old : young)(L, T, W, H);
  const run = ease(part(u, 0.5, 1));
  if (run === 1) return;
  const { g } = p;
  g.save();
  // Eats itself up from above, with drops that hang on longer.
  if (run > 0) {
    g.beginPath();
    for (let x = L; x < L + W; x += 6) {
      const top = T + H * clamp(run * 1.5 - noise(x / 26, 4) * 0.5);
      g.rect(x, Math.round(top), 6, -top);
    }
    g.clip();
  }
  for (let i = 0; i < 38; i++) {
    const v = part(u, (i / 38) * 0.36, (i / 38) * 0.36 + 0.09);
    if (!v) continue;
    // The last ones fill what is left.
    const x = i < 35 ? ((i * 5) % 7) * 48 - 144 + hash(i, 7) * 22 - 11 : 0;
    const y = i < 35 ? -20 - ((i * 3) % 5) * 44 + hash(i, 8) * 20 : -70;
    const size = (0.75 + hash(i, 9) * 0.28) * back(v);
    if (size < 0.05) continue;
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    splats[(i * 3) % 5](p, 0, 0);
    g.restore();
  }
  g.restore();
};

interface Ball {
  x: number;
  y: number;
  r: number;
}
/** Heaped up from the back to the front, each with light on top. */
function billow(
  p: Pen,
  balls: readonly Ball[],
  [dark, mid, light]: readonly [string, string, string]
) {
  for (const { x, y, r } of balls) p.disc(x, y, r + 1.5, K);
  balls.forEach(({ x, y, r }, i) => {
    p.disc(x, y, r, dark);
    p.disc(x - r * 0.06, y - r * 0.12, r * 0.88, mid);
    if (hash(i, 6) < 0.6) {
      p.disc(x - r * 0.2, y - r * 0.4, r * 0.42, light);
      p.disc(x - r * 0.12, y - r * 0.26, r * 0.42, mid);
    }
  });
}
/** Clouds out of the floor. */
const smoke =
  (colors: readonly [string, string, string]): Way =>
  ({ p, old, young, u }) => {
    (u < 0.5 ? old : young)(L, T, W, H);
    const puffs = Array.from({ length: 63 }, (_, n) => {
      // Not row by row, or they look like scales.
      const i = (n * 23) % 63;
      const row = Math.floor(i / 9);
      const from = row * 0.035 + hash(i, 2) * 0.08;
      const size =
        u < 0.5
          ? ease(part(u, from, from + 0.2))
          : 1 - ease(part(u, 0.5 + from * 0.8, 0.72 + from * 0.8));
      return {
        x:
          ((i % 9) - 4) * 40 +
          (hash(i, 9) - 0.5) * 34 +
          Math.sin(u * 5 + i) * 7,
        // Keeps rising while it thins out.
        y: -8 - row * 32 + (hash(i, 7) - 0.5) * 22 + (0.5 - u) * 44,
        r: (27 + hash(i, 3) * 20) * size,
      };
    }).filter(({ r }) => r > 1);
    billow(p, puffs, colors);
  };

/** The hand of a clock goes around once. */
const clock: Way = (scene) => {
  const { p, u, glow } = scene;
  const turn = ease(u);
  tiles(
    { ...scene, u: turn },
    8,
    8,
    (x, y) => (Math.atan2(x, HEART - y) / (Math.PI * 2) + 1 + 1e-6) % 1,
    (v) => {
      const s = Math.abs(1 - v * 2);
      return { wide: s, high: s };
    },
    0.07
  );
  const out = back(part(u, 0, 0.12)) * (1 - ease(part(u, 0.9, 1)));
  if (out <= 0) return;
  const { g } = p;
  g.save();
  g.translate(0, HEART);
  g.rotate(turn * Math.PI * 2 * 0.965 - 0.02);
  p.rect(-4, -120 * out, 8, 134 * out, K);
  p.rect(-2, -118 * out, 4, 130 * out, glow);
  p.rect(-2, -118 * out, 2, 130 * out, '#fff4dc');
  p.poly(
    [
      [-11, -112 * out],
      [0, -134 * out],
      [11, -112 * out],
    ],
    K
  );
  p.poly(
    [
      [-7, -113 * out],
      [0, -128 * out],
      [7, -113 * out],
    ],
    glow
  );
  g.restore();
  p.disc(0, HEART, 12 * out, K);
  p.disc(0, HEART, 10 * out, '#c98a1c');
  p.disc(-2, HEART - 2, 6 * out, '#ffe08a');
};

/** Its columns go down to the beat, and the new ones jump up. */
const beat: Way = (scene) => {
  const { p, u } = scene;
  const wide = 22;
  const colors = ['#ff5a7a', '#ffb52e', '#7ad05a', '#4fb8e8', '#a98af0'];
  for (let i = 0; i < W / wide; i++) {
    const x = L + i * wide;
    const from = Math.abs(i - 7.5) * 0.035;
    const gone = ease(part(u, from, from + 0.3));
    const come = back(part(u, from + 0.36, from + 0.7));
    if (gone < 1) scene.old(x, T, wide, H * (1 - gone), { y: H * gone });
    // In between it is an equalizer.
    const loud =
      hump(part(u, from + 0.06, from + 0.62)) *
      (0.5 + 0.5 * Math.abs(Math.sin(u * 24 + i * 1.7)));
    const n = Math.floor(loud * 19);
    for (let k = 0; k < n; k++) {
      p.rect(x + 1, -9 - k * 9, wide - 2, 8, K);
      p.rect(x + 2, -8 - k * 9, wide - 4, 6, colors[(i + (k >> 2)) % 5]);
      p.rect(x + 2, -8 - k * 9, wide - 4, 2, '#fff4dc');
    }
    if (u > from + 0.36) {
      const y = H * (1 - Math.min(1, come));
      scene.young(x, T, wide, H - y, { y });
    }
  }
};

/** Turned over like cards on a table, from one corner to the other. */
const cards: Way = (scene) =>
  tiles(
    scene,
    32,
    40,
    (x, y) => across(x) * 0.55 + down(y) * 0.45,
    (v) => ({
      wide: Math.cos(v * Math.PI) * (v < 0.5 ? 1 : -1),
      y: -hump(v) * 12,
      high: 1 + hump(v) * 0.08,
    }),
    0.34
  );

/** A mouth opens in the middle of it, and all of it goes in. */
const gulp =
  (lip: string, inside: string): Way =>
  (scene) => {
    const { p, u } = scene;
    const open = hump(part(u, 0, 0.5)) + hump(part(u, 0.5, 1));
    const wide = 62 * Math.min(1, open * 1.3);
    const high = 44 * open + 3;
    const far = (x: number, y: number) => Math.hypot(x, y - HEART) / 230;
    tiles(
      scene,
      16,
      16,
      (x, y) => (u < 0.5 ? far(x, y) : 1 - far(x, y)),
      () => undefined,
      0
    );
    if (open < 0.02) return;
    p.ellipse(0, HEART, wide + 7, high + 7, K);
    p.ellipse(0, HEART, wide + 5, high + 5, lip);
    p.ellipse(0, HEART, wide, high, K);
    p.ellipse(0, HEART + 3, wide - 3, Math.max(1, high - 5), inside);
    p.ellipse(0, HEART + high * 0.55, wide * 0.6, high * 0.32, '#e86a7a');
    for (let k = -3; k <= 3; k++) {
      const x = k * wide * 0.24;
      const edge = high * Math.sqrt(1 - (x / wide) ** 2);
      const long = Math.min(edge * 0.8, 13 - Math.abs(k) * 1.5);
      for (const s of [-1, 1])
        p.poly(
          [
            [x - wide * 0.1, HEART + s * edge],
            [x + wide * 0.1, HEART + s * edge],
            [x, HEART + s * (edge - long)],
          ],
          '#fff4dc'
        );
    }
  };
/** The same, with all of it drawn towards the mouth. */
const swallow: Way = (scene) => {
  const { u } = scene;
  const way = u < 0.5 ? u * 2 : 2 - u * 2;
  const cut = u < 0.5 ? scene.old : scene.young;
  const far = (x: number, y: number) => Math.hypot(x, y - HEART) / 230;
  const mouth = gulp('#6a3aa8', '#5a1030');
  const none: Cut = () => {};
  const paint = () => {
    for (let y = T; y < 0; y += 16)
      for (let x = L; x < L + W; x += 16) {
        const [cx, cy] = [x + 8, y + 8];
        const v = part(way, far(cx, cy) * 0.55, far(cx, cy) * 0.55 + 0.4) ** 2;
        if (v >= 1) continue;
        cut(x, y, 16, 16, {
          x: -cx * v,
          y: (HEART - cy) * v - hump(v) * 14,
          turn: v * (hash(x, y) - 0.5) * 5,
          wide: 1 - v * 0.6,
          high: 1 - v * 0.6,
        });
      }
  };
  mouth({ ...scene, old: none, young: none });
  paint();
};

/** Notes that let go one by one, and new ones that are stuck on. */
const notes: Way = (scene) => {
  const { p } = scene;
  const size = 32;
  for (const late of [false, true])
    for (let y = T; y < 0; y += size)
      for (let x = L; x < L + W; x += size) {
        const v = part(scene.u, hash(x, y, 3) * 0.5, hash(x, y, 3) * 0.5 + 0.5);
        if (!late) {
          if (v >= 0.45) {
            const w = back(part(v, 0.45, 1));
            scene.young(x, y, size, size, {
              wide: w,
              high: w,
              turn: (1 - w) * 0.8,
            });
          }
          continue;
        }
        const fall = part(v, 0, 0.75);
        if (fall >= 1) continue;
        const high = fall ** 2 * 190;
        if (y + size + high > 30) continue;
        const sway = Math.sin(fall * 9 + hash(x, y) * 6) * fall;
        scene.old(x, y, size, size, {
          x: sway * 26,
          y: high,
          turn: sway * 0.9,
        });
        if (fall > 0 && fall < 0.2)
          p.disc(x + size / 2, y + 3, 2 * (1 - fall * 5), '#ff6a5a');
      }
};

/** The board of a station: every tile claps over in the middle. */
const flaps: Way = (scene) => {
  const [w, h] = [22, 30];
  const { p, old, young, u } = scene;
  for (let y = T; y < 0; y += h)
    for (let x = L; x < L + W; x += w) {
      const from = across(x) * 0.42 + hash(x, y, 8) * 0.2;
      const v = part(u, from, from + 0.38);
      if (v <= 0 || v >= 1) {
        (v ? young : old)(x, y, w, h);
        continue;
      }
      const half = h / 2;
      young(x, y, w, half);
      old(x, y + half, w, half);
      const lean = Math.cos(ease(v) * Math.PI);
      // The upper half comes down in front of the lower one.
      if (lean > 0)
        old(x, y, w, half, { y: (half / 2) * (1 - lean), high: lean });
      else
        young(x, y + half, w, half, {
          y: (-half / 2) * (1 + lean),
          high: -lean,
        });
      p.rect(x, y + half - 1, w, 1, K);
    }
};

/** The market: every column goes up or down, and leaves as a candle. */
const candles: Way = (scene) => {
  const { p, u, old, young } = scene;
  const wide = 22;
  let line = 0;
  for (let i = 0; i < W / wide; i++) {
    const x = L + i * wide;
    const up = hash(i, 12) > 0.42;
    const from = (i / 16) * 0.4;
    const v = part(u, from, from + 0.6);
    if (v <= 0 || v >= 1) {
      (v ? young : old)(x, T, wide, H);
      continue;
    }
    const a = part(v, 0, 0.45);
    const b = part(v, 0.55, 1);
    const go = ease(a) * H;
    if (up) old(x, T + go, wide, H - go, { y: -go });
    else old(x, T, wide, H - go, { y: go });
    const come = H * (1 - Math.min(1, back(b)));
    if (b > 0) {
      if (up) young(x, T, wide, H - come, { y: come });
      else young(x, T + come, wide, H - come, { y: -come });
    }
    line += up ? -14 : 10;
    const size = hump(part(v, 0.12, 0.88));
    const high = (44 + hash(i, 4) * 50) * size;
    const y = HEART + line - high / 2;
    if (high < 3) continue;
    const c = up ? ['#3f9a3c', '#8fe06a'] : ['#a02c20', '#ff7a5a'];
    p.rect(x + wide / 2 - 2, y - 14 * size, 4, high + 28 * size, K);
    p.rect(x + wide / 2 - 1, y - 13 * size, 2, high + 26 * size, c[1]);
    p.rect(x + 3, y - 1, wide - 6, high + 2, K);
    p.rect(x + 4, y, wide - 8, high, c[0]);
    p.rect(x + 4, y, 4, high, c[1]);
  }
};

/** Pushed in like drawers, every other one to the other side. */
const drawers: Way = (scene) => {
  const { p, u, old, young } = scene;
  const h = 24;
  for (let i = 0; i < H / h; i++) {
    const y = T + i * h;
    const s = i % 2 ? 1 : -1;
    const from = (1 - i / 10) * 0.34;
    const v = back(part(u, from, from + 0.62));
    const off = Math.min(1, v) * W + Math.max(0, v - 1) * 60;
    if (v <= 0) {
      old(L, y, W, h);
      continue;
    }
    // The new one is right behind the old one.
    const { g } = p;
    g.save();
    g.beginPath();
    g.rect(L + 26, y, W - 52, h);
    g.clip();
    old(L, y, W, h, { x: s * off });
    young(L, y, W, h, { x: s * (off - W) });
    const edge = s > 0 ? L + off : L + W - off;
    if (v < 0.995) {
      p.rect(edge - 5, y, 10, h, K);
      p.rect(edge - 4, y + 1, 8, h - 2, '#4a5470');
      p.rect(edge - 4, y + 1, 8, 2, '#a8b2c8');
      for (const [k, c] of ['#7af0a0', '#ffcf50', '#7ad3e8'].entries())
        p.rect(edge - 1, y + 6 + k * 5, 2, 2, c);
    }
    g.restore();
    if (v >= 0.995) young(L, y, W, h, { x: s * (off - W) });
  }
};

/** Marked like a text, wiped out, and typed again. */
const typing: Way = (scene) => {
  const { p, u, old, young } = scene;
  const h = 24;
  const names = ['#ff7a5a', '#7ad05a', '#4fb8e8', '#e86ab0', '#ffcf50'];
  for (let i = 0; i < H / h; i++) {
    const y = T + i * h;
    const from = hash(i, 21) * 0.3;
    const mark = part(u, from, from + 0.2);
    const type = part(u, from + 0.28, from + 0.7);
    const c = names[i % 5];
    // Steps, as letters are not cut in half.
    const x = L + 20 + Math.round((ease(type) * (W - 40)) / 8) * 8;
    if (type <= 0) {
      old(L, y, W, h);
      if (mark > 0) {
        p.g.globalAlpha = 0.45 * (u > from + 0.24 ? 0.5 : 1);
        p.rect(L + 20, y, (W - 40) * ease(mark), h, c);
        p.g.globalAlpha = 1;
      }
    } else young(L, y, x - L, h);
    if (type >= 1) {
      young(L, y, W, h);
      continue;
    }
    if (mark <= 0) continue;
    const at = type > 0 ? x : L + 20 + (W - 40) * ease(mark);
    p.rect(at - 2, y + 1, 5, h - 2, K);
    p.rect(at - 1, y + 2, 3, h - 4, c);
    p.rect(at - 1, y - 4, 13, 8, K);
    p.rect(at, y - 3, 11, 6, c);
    p.rect(at, y - 3, 11, 1, '#fff4dc');
  }
};

const peers = [
  [-110, -40],
  [100, -30],
  [-40, -130],
  [70, -110],
  [0, -50],
] as const;
/** Spreads from peer to peer. */
const spread: Way = (scene) => {
  const { p, u, glow } = scene;
  const near = (x: number, y: number) =>
    Math.min(
      ...peers.map(([a, b], i) => i * 0.1 + Math.hypot(x - a, y - b) / 260)
    );
  tiles(
    scene,
    16,
    16,
    near,
    (v) => {
      const s = v < 0.5 ? 1 - v * 2 : back(v * 2 - 1);
      return { wide: s, high: s, turn: (v < 0.5 ? v : v - 1) * 1.6 };
    },
    0.3
  );
  peers.forEach(([x, y], i) => {
    const v = part(u, i * 0.07, i * 0.07 + 0.55);
    const size = hump(v) ** 0.5;
    if (size < 0.05) return;
    for (const [a, b] of peers.slice(0, i)) {
      const far = ease(part(v, 0, 0.3));
      const [ex, ey] = [a + (x - a) * far, b + (y - b) * far];
      p.line(a, b, ex, ey, K, 4 * size);
      p.line(a, b, ex, ey, glow, 2 * size);
    }
    p.disc(x, y, 13 * size, K);
    p.disc(x, y, 11 * size, glow);
    p.disc(x - 3 * size, y - 3 * size, 5 * size, '#ffffff');
  });
};

/** The blades of a camera close, a flash, and open again. */
const shutter: Way = ({ p, old, young, u }) => {
  (u < 0.5 ? old : young)(L, T, W, H);
  const shut = u < 0.5 ? ease(part(u, 0, 0.44)) : 1 - ease(part(u, 0.56, 1));
  if (shut <= 0) return;
  const { g } = p;
  const [cy, far] = [HEART - 6, 172];
  const hole = (1 - shut) * far;
  g.save();
  g.beginPath();
  g.arc(0, cy, far, 0, Math.PI * 2);
  g.clip();
  const turn = shut * 1.3;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + turn;
    const at = (r: number, b: number) =>
      [Math.cos(b) * r, cy + Math.sin(b) * r] as [number, number];
    const tip = at(hole, a);
    const next = at(hole, a + Math.PI / 4);
    // Each lies over the one before it.
    p.poly([tip, next, at(far * 1.5, a + 1.5), at(far * 1.5, a)], K);
    const inner = at(hole + 3, a + 0.06);
    p.poly(
      [
        inner,
        at(hole + 3, a + Math.PI / 4),
        at(far * 1.5, a + 1.46),
        at(far * 1.5, a + 0.05),
      ],
      k % 2 ? '#39425a' : '#465070'
    );
    p.line(...inner, ...at(far * 1.4, a + 0.09), '#7c88a8', 2);
  }
  g.restore();
  const flash = 1 - Math.abs(u - 0.5) / 0.05;
  if (flash > 0) p.disc(0, cy, 70 * flash, '#fffdf0');
};

/** Folded up like a map, and unfolded again as another. */
const fold: Way = ({ p, old, young, u }) => {
  const wide = W / 8;
  const open = u < 0.5 ? 1 - ease(part(u, 0, 0.46)) : back(part(u, 0.54, 1));
  const cut = u < 0.5 ? old : young;
  const s = Math.max(0.04, open);
  for (let i = 0; i < 8; i++) {
    const mid = L + (i + 0.5) * wide;
    const down = i % 2 ? 1 : -1;
    const lean = (1 - Math.min(1, s)) * 9;
    cut(L + i * wide, T, wide, H, { x: mid * (s - 1), wide: s });
    if (s >= 0.99) continue;
    // Every other side of it is in the shade.
    const x = mid * s - (wide * s) / 2;
    p.g.globalAlpha = Math.min(0.4, (1 - s) * 0.6);
    if (down > 0) p.rect(x, -200, wide * s, 200, K);
    p.g.globalAlpha = 1;
    p.rect(x, -200 + lean, 1, 200 - lean, down > 0 ? '#fff4dc' : K);
  }
};

const GLYPHS = '01{}#*$%&?';
/** Encrypted tile by tile, and decrypted as the next. */
const cipher: Way = (scene) => {
  const { p, u, glow } = scene;
  const size = 16;
  for (let y = T; y < 0; y += size)
    for (let x = L; x < L + W; x += size) {
      const from = hash(x, y, 14) * 0.38;
      const v = part(u, from, from + 0.6);
      if (v < 0.3 || v > 0.7) (v < 0.5 ? scene.old : scene.young)(x, y, 16, 16);
      if (v <= 0 || v >= 1) continue;
      const s = Math.min(1, hump(v) * 1.5);
      const r = (size / 2) * s;
      // Only where there is a game: the rest just goes.
      if (Math.hypot(x + 8, y + 88) > 168) continue;
      p.rect(x + 8 - r, y + 8 - r, r * 2, r * 2, K);
      if (r < 5) continue;
      p.rect(x + 9 - r, y + 9 - r, r * 2 - 2, r * 2 - 2, '#1c2a2e');
      const n = Math.floor(hash(x, y, Math.floor(u * 22)) * GLYPHS.length);
      p.text(GLYPHS[n], x + 8, y + 4, n < 2 ? '#fff4dc' : glow, {
        align: 'center',
      });
    }
};

/** An old screen that goes off, and on again. */
const tube: Way = ({ p, old, young, u }) => {
  const off = u < 0.5 ? part(u, 0, 0.44) : part(1 - u, 0, 0.44);
  const cut = u < 0.5 ? old : young;
  // First to a line, then to a dot.
  const high = 1 - ease(part(off, 0.25, 0.68));
  const wide = 1 - ease(part(off, 0.68, 1));
  const loud = Math.min(1, off * 5) * high;
  const row = 6;
  for (let y = T; y < 0; y += row) {
    const n = hash(y, Math.floor(u * 40));
    const slip = n > 0.6 ? (n - 0.8) * 90 * loud : 0;
    cut(L, y, W, row, {
      x: slip,
      y: (HEART - y - row / 2) * (1 - high),
      high: Math.max(0.05, high),
      wide,
    });
    if (loud > 0.1 && n > 0.82)
      for (let k = 0; k < 12; k++) {
        const x = (hash(k, y, Math.floor(u * 40)) - 0.5) * 290;
        p.rect(x, HEART + (y - HEART) * high, 6 + n * 14, 2, '#d8e0ee');
      }
  }
  const glare = part(off, 0.5, 0.7) * wide;
  if (glare > 0.02) {
    p.rect(-140 * wide, HEART - 2, 280 * wide, 4, '#ffffff');
    p.disc(0, HEART, 9 * glare, '#ffffff');
  }
};

/** A curtain with folds is drawn, and opened again. */
const curtain =
  (dark: string, mid: string, light: string): Way =>
  ({ p, old, young, u }) => {
    (u < 0.5 ? old : young)(L, T, W, H);
    const shut =
      u < 0.5 ? ease(part(u, 0.08, 0.46)) : 1 - ease(part(u, 0.54, 0.94));
    const rail = Math.min(part(u, 0, 0.1), part(1 - u, 0, 0.1));
    const top = -186;
    const wide = 158 * shut;
    for (const s of [-1, 1])
      for (let x = 0; x < wide; x += 2) {
        // The folds are pushed together while it is open.
        const v = x / Math.max(1, wide);
        const f = Math.sin(v * 40 + Math.sin(u * 20) * 0.6);
        const sway = Math.sin(u * 22 - v * 4) * 3 * hump(shut);
        const low = -5 - Math.abs(f) * 4 + sway * v;
        const at = s * (158 - x) - (s > 0 ? 0 : 2);
        p.rect(at, top, 2, low - top, f > 0.5 ? light : f > -0.3 ? mid : dark);
        p.rect(at, low - 5, 2, 3, '#ffcf50');
        p.rect(at, low - 1, 2, 1, K);
      }
    if (rail <= 0) return;
    p.rect(-164 * rail, top - 6, 328 * rail, 7, K);
    p.rect(-163 * rail, top - 5, 326 * rail, 5, '#c98a1c');
    p.rect(-163 * rail, top - 5, 326 * rail, 1, '#fff2b0');
  };

/** Tumbles down in blocks, and the new one is stacked up from below. */
const blocks: Way = (scene) => {
  const { old, young, u } = scene;
  const size = 32;
  for (let y = T; y < 0; y += size)
    for (let x = L; x < L + W; x += size) {
      const low = 1 - down(y + 16);
      const r = hash(x, y, 9);
      const fall = part(u, low * 0.26 + r * 0.06, low * 0.26 + r * 0.06 + 0.32);
      const land = part(
        u,
        0.4 + low * 0.28 + r * 0.05,
        0.67 + low * 0.28 + r * 0.05
      );
      if (fall < 1) {
        const v = fall ** 2;
        old(x, y, size, Math.min(size, -y), {
          y: v * 260,
          turn: v * (r - 0.5) * 3,
          x: v * (r - 0.5) * 50,
        });
      }
      if (land > 0)
        young(x, y, size, Math.min(size, -y), { y: -(1 - drop(land)) * 250 });
    }
};

/** Pulled off to the side like a cloth from a table. */
const cloth: Way = ({ old, young, u }) => {
  young(L, T, W, H);
  const h = 4;
  for (let y = T; y < 0; y += h) {
    // The hem at the floor is pulled first, and the rest is dragged along.
    const v = part(u, down(y) * -0.24 + 0.24, down(y) * -0.24 + 0.98);
    if (v >= 1) continue;
    const pull = ease(v) ** 1.6;
    const wave = Math.sin(y * 0.06 + u * 22) * 7 * hump(v);
    old(L, y, W, h, { x: (W + 60) * pull + wave });
  }
};

const SEA = ['#1d5a8a', '#3a9ac8', '#c8f4ff'] as const;
const SOUP = ['#a83a5a', '#e07a9a', '#ffd8e0'] as const;
const STEAM = ['#8e96a8', '#c8d0dc', '#ffffff'] as const;
const DUST = ['#6b5a4a', '#a08a6e', '#dcc8a0'] as const;
const VELVET = ['#5a1030', '#9a2444', '#d84a5e'] as const;
const NIGHT = ['#1a2450', '#30408a', '#5a78d0'] as const;

/** The way in and the way out of every game, by its title. */
const ways: Readonly<Record<string, readonly [Way, Way]>> = {
  'Be the judge': [press, drawers],
  'Pick and pack': [hoist, blocks],
  'Connect everyone': [flood, spread],
  'Who broke the build?': [feed, typing],
  'Plan the week': [pages, notes],
  'Crunch time': [ball, curtain(...NIGHT)],
  'Dead code': [gears, smoke(DUST)],
  'Strictly typed': [scan, curtain(...VELVET)],
  'Paint it': [splash, cloth],
  'What was in it?': [smoke(STEAM), cards],
  'Accept: anything': [clock, flaps],
  'Jukebox hero': [beat, tube],
  'Perfect match': [cards, flood],
  'It is watching': [swallow, gulp('#6a3aa8', '#5a1030')],
  'Play it back': [notes, pages],
  'Claim the name': [flaps, feed],
  'Buy low, sell high': [candles, beat],
  'Load balancer': [drawers, hoist],
  'Fix it together': [typing, press],
  'Snap the dish': [shutter, cloth],
  'Getting warmer': [fold, blocks],
  'Hands off my data': [cipher, scan],
};

/** When a press hits what is under it, for the noise and the shaking. */
export const BLOWS = [0.12, 0.26, 0.4, 0.53];
export const pressed: Readonly<Record<string, 'in' | 'out' | undefined>> = {
  'Be the judge': 'in',
  'Fix it together': 'out',
};
/** The games that a wave brings in, and those that one takes away. */
export const waters: Readonly<
  Record<string, { in?: Water; out?: Water } | undefined>
> = { 'Connect everyone': { in: SEA }, 'Perfect match': { out: SOUP } };

/**
 * One thing becomes another over (0, 0), a place on the floor. `u` goes from
 * 0 to 1. When it is `calm` one just fades into the other.
 */
export function drawShift(
  p: Pen,
  before: () => Sheet,
  after: () => Sheet,
  u: number,
  {
    title,
    out,
    glow,
    calm,
  }: { title: string; out: boolean; glow: string; calm: boolean }
) {
  const { g } = p;
  const scene = {
    p,
    old: cutter(p, before),
    young: cutter(p, after),
    u: clamp(u),
    glow,
  };
  g.save();
  g.beginPath();
  g.rect(-400, T, 800, H);
  g.clip();
  if (calm) {
    scene.old(L, T, W, H);
    g.globalAlpha = scene.u;
    scene.young(L, T, W, H);
  } else (ways[title] ?? [blocks, blocks])[out ? 1 : 0](scene);
  g.restore();
}

/* --- The ones that fill the picture ------------------------------------ */

/** Covers all of w by h: not at all at 0, everything at 1. */
type Cover = (
  p: Pen,
  w: number,
  h: number,
  k: number,
  /** Whether it is on its way out again. */
  out: boolean,
  at: { x: number; y: number }
) => void;

/** Cubes of `colors` fall in, and break away again. */
const cubes =
  (
    size: number,
    colors: readonly (readonly [string, string, string])[]
  ): Cover =>
  (p, w, h, k, out) => {
    for (let y = Math.floor(h / size); y >= 0; y--)
      for (let x = 0; x * size < w; x++) {
        const r = hash(x, y, 17);
        const from = out ? r * 0.55 : (1 - (y * size) / h) * 0.5 + r * 0.1;
        const v = part(k, from, from + 0.4);
        if (v <= 0) continue;
        const [dark, mid, light] = colors[Math.floor(r * colors.length)];
        const s = out ? size * ease(v) : size;
        const px = x * size + (size - s) / 2;
        const py = y * size + (size - s) / 2 - (out ? 0 : (1 - v ** 2) * h);
        p.rect(px, py, s, s, dark);
        p.rect(px, py, s - 2, s - 2, light);
        p.rect(px + 2, py + 2, s - 4, s - 4, mid);
        if (s < size) continue;
        for (let i = 0; i < 5; i++)
          p.rect(
            px + 3 + Math.floor(hash(i, x, y) * (size - 8)),
            py + 3 + Math.floor(hash(x, i, y) * (size - 8)),
            3,
            2,
            i % 2 ? dark : light
          );
      }
  };
/** Old walls come together from above and below, course by course. */
const walls =
  ([dark, mid, light]: readonly string[]): Cover =>
  (p, w, h, k) => {
    const [wide, high] = [44, 22];
    const far = ease(k) * (h / 2 + 40) - 38;
    for (let i = 0; i < w; i += 4) {
      const jag = Math.round((noise(i / 26, 6) - 0.5) * 5) * 5;
      for (const s of [-1, 1]) {
        const deep = far - s * jag;
        if (deep <= 0) continue;
        // The stones go along with the edge, from there outwards.
        for (let n = 0; n * high < deep + 30; n++) {
          const from = far + 30 - n * high;
          const [a, b] = [Math.max(0, from - high), Math.min(deep, from)];
          if (b <= a) continue;
          const x = i + (n % 2) * 22;
          const stone = hash(Math.floor(x / wide), n, s) > 0.5 ? mid : dark;
          const put = (c: string, at: number, size: number) => {
            const top = Math.max(a, Math.min(b, at));
            const long = Math.max(a, Math.min(b, at + size)) - top;
            if (long > 0) p.rect(i, s < 0 ? top : h - top - long, 4, long, c);
          };
          put(x % wide < 4 ? K : stone, a, b - a);
          put(light, from - (s < 0 ? high - 2 : 4), 2);
          put(K, from - high, 2);
          // Signs that nobody can read any more.
          const sign = hash(Math.floor(x / wide), n, 7);
          const spot = Math.floor((x % wide) / 4);
          if (sign > 0.55 && spot > 2 && spot < 9 && hash(spot, n, sign) > 0.4)
            put(light, from - 14, 3 + Math.floor(hash(spot, sign) * 3) * 2);
        }
        const edge = s < 0 ? deep - 2 : h - deep;
        p.rect(i, edge, 4, 2, K);
      }
    }
  };
/** Puffs from everywhere. */
const cloud =
  (colors: readonly [string, string, string]): Cover =>
  (p, w, h, k, out) => {
    const size = 44;
    const all: Ball[] = [];
    for (let y = -1; y * size < h + size; y++)
      for (let x = -1; x * size < w + size; x++) {
        const r = hash(x, y, 5);
        const from = (out ? x : w / size - x) * (size / w) * 0.35 + r * 0.15;
        const v = ease(part(k, from, from + 0.45));
        if (v > 0)
          all.push({
            x: (x + 0.5 + (r - 0.5) * 0.5) * size,
            y: (y + (x % 2 ? 0.5 : 0)) * size,
            r: v * 46,
          });
      }
    billow(p, all, colors);
  };
/** A checked cloth comes down over it, and is pulled up again. */
const gingham: Cover = (p, w, h, k, out) => {
  const size = 14;
  for (let x = 0; x < w; x += size) {
    const n = x / size;
    const wave = Math.sin(n * 0.7 + k * 9) * 9;
    const end = (h + 26) * (out ? ease(k) : drop(k)) - 14 + wave;
    for (let y = Math.floor((end - size) / size) * size; y > -size; y -= size) {
      const m = Math.round(y / size) + n;
      const both = n % 2 === 0 && Math.round(y / size) % 2 === 0;
      const none = n % 2 && Math.round(y / size) % 2;
      p.rect(x, y, size, size, both ? '#c8323c' : none ? '#fff4e4' : '#ee8a88');
      if (m % 3 === 0) p.rect(x + 2, y + 2, 2, 2, none ? '#ffffff' : '#f4a8a0');
    }
    const low = Math.floor(end / size) * size;
    if (end > 0) {
      p.rect(x, low, size, end - low, '#fff4e4');
      p.rect(x, end - 4, size, 3, '#c8323c');
      p.rect(x, end, size, 2, K);
    }
  }
};
/** The moon goes past, right in front of us. */
const eclipse: Cover = (p, w, h, k, out) => {
  const r = Math.hypot(w, h) * 0.62;
  const s = out ? 1 : -1;
  const far = (1 - ease(k)) * (r + w * 0.75);
  const [x, y] = [w / 2 + s * far, h / 2 - Math.sin(k * Math.PI) * 10];
  p.disc(x, y, r + 2, K);
  p.disc(x, y, r, '#8a8aa8');
  p.disc(x - 9, y - 9, r - 14, '#b4b2c8');
  for (let i = 0; i < 16; i++) {
    const a = hash(i, 1) * Math.PI * 2;
    const d = Math.sqrt(hash(i, 2)) * r * 0.82;
    const size = 6 + hash(i, 3) ** 2 * 26;
    const [cx, cy] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    p.disc(cx, cy, size, '#dcdaea');
    p.disc(cx - 1, cy - 1, size - 2, '#6e6c8c');
    p.disc(cx + 2, cy + 2, size - 5, '#8a8aa8');
  }
};
/** Tiles of a floor, in from the middle and out one by one. */
const plates: Cover = (p, w, h, k, out, at) => {
  const size = 20;
  for (let y = 0; y < h; y += size)
    for (let x = 0; x < w; x += size) {
      const far = Math.hypot(x + 10 - at.x, y + 10 - at.y) / Math.hypot(w, h);
      const from = out ? hash(x, y, 4) * 0.5 : (1 - far) * 0.55;
      const v = ease(part(k, from, from + 0.42));
      const s = size * v;
      if (s < 1) continue;
      const c = [
        ['#2c7a4a', '#5ac87a', '#a8f0b0'],
        ['#1f5a78', '#3aa0c0', '#9ae0f0'],
        ['#7a3a8a', '#b86ac8', '#ecb0f4'],
      ][Math.floor(hash(x, y, 2) * 3)];
      const [px, py] = [x + (size - s) / 2, y + (size - s) / 2];
      p.rect(px, py, s, s, c[0]);
      p.rect(px, py, s - 1, s - 1, c[2]);
      p.rect(px + 1, py + 1, s - 2, s - 2, c[1]);
    }
};

/** Dug up from all sides, down to a small hole in the middle. */
const burrow: Cover = (p, w, h, k, out, at) => {
  const far = Math.hypot(w, h);
  const open = (1 - ease(k)) ** 1.4 * far * 0.72 - 4;
  const [earth, dark, light] = ['#5a3a26', '#3c2618', '#8a6040'];
  const step = 4;
  for (let y = 0; y < h; y += step)
    for (const s of [-1, 1]) {
      const d = y - at.y;
      const rough =
        (noise(y / 13, s * 3) - 0.5) * 22 + (noise(y / 5, s * 7) - 0.5) * 8;
      const r = open + rough;
      const half = Math.abs(d) < r ? Math.sqrt(r * r - d * d) : 0;
      const edge = at.x + s * half;
      const long = s < 0 ? edge : w - edge;
      if (long <= 0) continue;
      const put = (from: number, size: number, c: string) => {
        const x = s < 0 ? edge - from - size : edge + from;
        p.rect(x, y, size, step, c);
      };
      put(0, long, earth);
      put(0, 2, K);
      put(2, 4, light);
      // Layers and pebbles, which stay where they are.
      for (let n = 0; n < 7; n++) {
        const x = hash(n, y, s) * w;
        if (s < 0 ? x < edge - 14 : x > edge + 8)
          p.rect(x, y, 4 + hash(y, n) * 6, step, n % 3 ? dark : light);
      }
    }
};
/** A screen that loses its signal: the picture is pressed into a line. */
const noSignal: Cover = (p, w, h, k) => {
  const half = (h / 2) * (1 - ease(k));
  const beat = Math.floor(k * 26);
  for (let y = 0; y < h; y += 3) {
    if (Math.abs(y - h / 2) < half) continue;
    p.rect(0, y, w, 3, y % 6 ? '#0e1020' : '#151830');
    for (let n = 0; n < 5; n++)
      if (hash(y, n, beat) > 0.55)
        p.rect(
          hash(n, y, beat + 9) * w,
          y,
          4 + hash(y, beat, n) * 26,
          2,
          n % 2 ? '#8a90b8' : '#3c4268'
        );
  }
  for (const s of [-1, 1]) {
    const y = h / 2 + s * half;
    p.rect(0, y - 2, w, 4, '#c8f0ff');
    p.rect(0, y - 1, w, 2, '#ffffff');
  }
};

const covers: Readonly<Record<string, Cover>> = {
  'World height': cubes(24, [
    ['#3c2a1c', '#7a5434', '#a87a4c'],
    ['#3a3a44', '#6c6c78', '#9a9aa6'],
    ['#28501f', '#4f9a3a', '#86d05c'],
  ]),
  'Frustum flight': cloud(['#7ab0d8', '#c4e4f8', '#ffffff']),
  'Proof of work': cubes(32, [
    ['#241c28', '#4a3c48', '#6c5a64'],
    ['#241c28', '#54424a', '#7a6468'],
    ['#4a2c10', '#a8701c', '#ffcf50'],
  ]),
  'Lunch rush': gingham,
  Touchdown: eclipse,
  'Falling floor': plates,
  'Peer to peer': burrow,
  'Stay tuned': noSignal,
  'Down to one': walls(['#7a5f3a', '#94754a', '#c8a868']),
};

/** Hides the picture for the moment in which it becomes another one. */
export function drawCover(
  p: Pen,
  title: string,
  w: number,
  h: number,
  k: number,
  out: boolean,
  at: { x: number; y: number }
) {
  (covers[title] ?? walls(['#2a2434', '#3a3244', '#6a5a74']))(
    p,
    w,
    h,
    k,
    out,
    at
  );
}
