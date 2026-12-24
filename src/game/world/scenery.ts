/*
 * What the back walls are furnished with. These are painted once, pixel by
 * pixel, so they can afford grain, shading and crooked edges.
 */
import { dots } from '../engine/mould.ts';
import { K, type Tone } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';

type Point = readonly [number, number];
export type Wood = readonly [
  line: string,
  dark: string,
  mid: string,
  light: string,
];

export const OAK: Wood = ['#2a1810', '#54321e', '#7a4c2e', '#a9713f'];
export const pick = <Item>(list: readonly Item[], r: () => number) =>
  list[Math.floor(r() * list.length)];

/** A hewn beam from one place to another: uneven, with grain and knots. */
export function timber(
  p: Pen,
  [ax, ay]: Point,
  [bx, by]: Point,
  w: number,
  [line, dark, mid, light]: Wood,
  seed: number
) {
  const long = Math.hypot(bx - ax, by - ay);
  const [dx, dy] = [(bx - ax) / long, (by - ay) / long];
  // Light falls from the upper left, whichever way the beam runs.
  const flip = dy * -1 + dx > 0 ? 1 : -1;
  const rough = Math.min(2.2, w * 0.17);
  const straight = !dx || !dy;
  const step = straight ? 1 : 0.7;
  const knots = (w > 7 ? [0.2, 0.55, 0.85] : []).map(
    (at, i) =>
      [
        (at + (hash(seed, i) - 0.5) * 0.2) * long,
        (hash(seed, i, 4) - 0.5) * w * 0.4,
      ] as const
  );
  const tone = (d: number, s: number) => {
    const half = w / 2 + (noise(d / 11, seed + (s > 0 ? 9 : 0)) - 0.5) * rough;
    const over = half - Math.abs(s);
    if (over < 0) return undefined;
    if (over < 0.9) return line;
    if (d < 1 || d > long - 1) return line;
    for (const [kd, ks] of knots) {
      const far = Math.hypot((d - kd) * 0.6, s - ks);
      if (far < 1) return line;
      if (far < 2) return dark;
      if (far < 2.8) return light;
    }
    const side = (s * flip) / half;
    if (side < -0.62) return light;
    if (side > 0.52) return dark;
    const grain = noise(d / 26, s * 0.8 + seed * 7, 2);
    return grain > 0.7 ? dark : grain < 0.24 ? light : mid;
  };
  for (let s = -w / 2 - 1.5; s <= w / 2 + 1.5; s += step) {
    // Runs of one colour at once where that is possible.
    let from = 0;
    let last = tone(0, s);
    for (let d = step; d <= long + step; d += step) {
      const next = d > long ? undefined : tone(d, s);
      if (straight && next === last && d <= long) continue;
      if (last) {
        const [x, y] = [ax + dx * from - dy * s, ay + dy * from + dx * s];
        if (straight)
          p.rect(
            Math.floor(x),
            Math.floor(y),
            dx ? d - from : 1,
            dy ? d - from : 1,
            last
          );
        else p.rect(Math.round(x), Math.round(y), 1, 1, last);
      }
      from = d;
      last = next;
    }
  }
}

/** An iron plate with bolts, where beams meet. */
export function plate(p: Pen, x: number, y: number, w = 14, h = 10) {
  p.round(x - w / 2, y - h / 2, w, h, 2, K);
  p.round(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, 1, '#4a4654');
  p.rect(x - w / 2 + 2, y - h / 2 + 1, w - 4, 1, '#8d87a0');
  for (const side of [-1, 1]) {
    p.rect(x + side * (w / 2 - 3) - 1, y - 1, 2, 2, '#a8a2bc');
    p.rect(x + side * (w / 2 - 3), y, 1, 1, K);
  }
}

/** Leaves in a few overlapping lumps, lit from the upper left. */
export function leaves(
  p: Pen,
  x: number,
  y: number,
  r: number,
  tones: readonly [string, string, string, string],
  seed: number
) {
  const lumps = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + hash(seed, i);
    const far = i ? r * (0.42 + hash(seed, i, 2) * 0.2) : 0;
    return [Math.cos(a) * far, Math.sin(a) * far * 0.8, r * (i ? 0.55 : 0.7)];
  });
  const at = (dx: number, dy: number) => {
    let best = -1;
    for (const [lx, ly, lr] of lumps) {
      const d = Math.hypot(dx - lx, dy - ly) / lr;
      const rough = (noise((x + dx) / 3, (y + dy) / 3, seed) - 0.5) * 0.4;
      if (d + rough > 1) continue;
      best = Math.max(
        best,
        0.62 -
          (dx - lx) / lr / 3.4 -
          (dy - ly) / lr / 2.4 +
          rough * 0.9 -
          dy / r / 4
      );
    }
    return best;
  };
  const reach = Math.ceil(r * 1.35);
  const wide = reach * 2 + 1;
  const [left, top] = [Math.round(x) - reach, Math.round(y) - reach];
  dots(p, left, top, wide, wide, (px, py) => {
    const v = at(px - reach, py - reach);
    return v > -1 && tones[v < 0.3 ? 0 : v < 0.62 ? 1 : v < 0.9 ? 2 : 3];
  });
}

/** A trunk that widens into its roots, with two boughs. */
export function trunk(
  p: Pen,
  x: number,
  top: number,
  floor: number,
  w: number,
  wood: Wood,
  seed: number
) {
  for (const side of [-1, 1])
    timber(p, [x, top + 16], [x + side * 13, top - 4], 5, wood, seed + side);
  const [line, dark, mid, light] = wood;
  for (let y = top; y < floor; y++) {
    const v = (y - top) / (floor - top);
    const half =
      (w / 2) * (0.85 + 0.25 * v) + 7 * Math.max(0, v - 0.84) ** 1.4 * 9;
    const cx = x + Math.sin(y / 17 + seed) * 1.2;
    for (let s = -Math.ceil(half); s <= half; s++) {
      const q = s / half;
      const bark = noise(s / 1.6, y / 9, seed);
      p.rect(
        Math.round(cx + s),
        y,
        1,
        1,
        Math.abs(q) > 0.9 || bark > 0.76
          ? line
          : q < -0.4
            ? light
            : q > 0.35 || bark < 0.25
              ? dark
              : mid
      );
    }
  }
}

/** A round pipe, lying or standing, with a bright streak along it. */
export function pipe(
  p: Pen,
  x: number,
  y: number,
  long: number,
  w: number,
  [dark, mid, light]: Tone,
  upright = false
) {
  const row = (at: number, c: string, high = 1) =>
    upright
      ? p.rect(x + at, y, high, long, c)
      : p.rect(x, y + at, long, high, c);
  row(0, K, w);
  row(1, mid, w - 2);
  row(2, light);
  if (w > 9) row(3, light);
  row(w - 1 - Math.ceil(w * 0.34), dark, Math.ceil(w * 0.34));
}
/** The collar where two pipes meet, around the middle at (x, y). */
export function flange(
  p: Pen,
  x: number,
  y: number,
  w: number,
  [dark, mid, light]: Tone,
  upright = false
) {
  const [a, b] = upright ? [w + 6, 8] : [8, w + 6];
  p.round(x - a / 2, y - b / 2, a, b, 2, K);
  p.round(x - a / 2 + 1, y - b / 2 + 1, a - 2, b - 2, 1, mid);
  if (upright) {
    p.rect(x - a / 2 + 2, y - b / 2 + 1, 3, b - 2, light);
    p.rect(x + a / 2 - 5, y - b / 2 + 1, 4, b - 2, dark);
    p.rect(x - a / 2 + 1, y, a - 2, 1, dark);
  } else {
    p.rect(x - a / 2 + 1, y - b / 2 + 2, a - 2, 2, light);
    p.rect(x - a / 2 + 1, y + b / 2 - 5, a - 2, 4, dark);
    p.rect(x, y - b / 2 + 1, 1, b - 2, dark);
  }
}
/** A wheel to close a pipe with. */
export function valve(p: Pen, x: number, y: number, c: string, light: string) {
  p.disc(x, y, 8, K);
  p.disc(x, y, 7, c);
  p.disc(x, y, 5, K);
  p.rect(x - 1, y - 6, 2, 12, c);
  p.rect(x - 6, y - 1, 12, 2, c);
  p.disc(x, y, 2, light);
  p.rect(x - 4, y - 7, 5, 1, light);
}
export function gauge(p: Pen, x: number, y: number, at: number) {
  p.disc(x, y, 7, K);
  p.disc(x, y, 6, '#b8862c');
  p.disc(x, y, 5, '#f0ead8');
  p.line(x, y, x + Math.cos(at) * 4, y + Math.sin(at) * 4, '#c83a34');
  p.rect(x - 1, y - 1, 2, 2, K);
}

/** A board on two curled brackets. */
export function ledge(
  p: Pen,
  x: number,
  y: number,
  w: number,
  [line, dark, mid, light]: Wood
) {
  for (const bx of [x + 8, x + w - 9]) {
    p.rect(bx, y + 4, 2, 8, dark);
    for (let k = 0; k < 6; k++)
      p.rect(bx + 2 + k, y + 4 + (5 - k) * 0.9, 1, 2, dark);
  }
  p.round(x, y - 1, w, 6, 1, line);
  p.rect(x + 1, y, w - 2, 4, mid);
  p.rect(x + 1, y, w - 2, 1, light);
  p.rect(x + 1, y + 3, w - 2, 1, dark);
  for (let i = 0; i < w - 10; i += 13)
    p.rect(x + 4 + i, y + 1 + (i % 2), 5 + (i % 4), 1, dark);
}

const BOOKS: readonly Tone[] = [
  ['#5e2228', '#8a3a3e', '#b85a58'],
  ['#24405e', '#3a6088', '#5e8cb4'],
  ['#2e4a2c', '#4a7044', '#74986a'],
  ['#6a4a1c', '#96702e', '#c89c4c'],
  ['#3c2c54', '#5c4680', '#8a70ac'],
  ['#3a3230', '#5a4e4a', '#80706a'],
];
/** A row of books from `x`, some of them leaning, some lying in a pile. */
export function books(
  p: Pen,
  x: number,
  y: number,
  w: number,
  r: () => number
) {
  let at = x;
  while (at < x + w - 5) {
    const roll = r();
    if (roll < 0.1) {
      at += 4 + Math.floor(r() * 5);
      continue;
    }
    if (roll < 0.17 && at < x + w - 16) {
      for (let k = 0; k < 3; k++) {
        const [dark, mid, light] = pick(BOOKS, r);
        const off = Math.floor(r() * 3);
        p.rect(at + off, y - 4 - k * 4, 13, 4, K);
        p.rect(at + off, y - 3 - k * 4, 12, 2, mid);
        p.rect(at + off, y - 3 - k * 4, 12, 1, light);
        p.rect(at + off + 11, y - 3 - k * 4, 1, 2, dark);
      }
      at += 17;
      continue;
    }
    const wide = 4 + Math.floor(r() * 3);
    const high = 13 + Math.floor(r() * 7);
    const [dark, mid, light] = pick(BOOKS, r);
    const lean = roll > 0.92 ? 4 : 0;
    if (at + wide + lean > x + w) break;
    for (let k = 0; k < high; k++) {
      const dx = Math.round((lean * k) / high);
      const end = k === high - 1;
      p.rect(at + dx, y - 1 - k, wide, 1, end ? K : dark);
      if (end) continue;
      p.rect(at + dx, y - 1 - k, wide - 1, 1, mid);
      p.rect(at + dx + 1, y - 1 - k, 1, 1, light);
      if (k === high - 5 || k === 3)
        p.rect(at + dx, y - 1 - k, wide - 1, 1, '#d8b868');
    }
    at += wide + lean;
  }
}

/** A lamp on a cord, with its light under it. */
export function lamp(p: Pen, x: number, y: number, [dark, mid, light]: Tone) {
  p.rect(x, 0, 1, y - 8, K);
  p.g.save();
  for (const [r, a] of [
    [30, 0.05],
    [20, 0.07],
    [11, 0.12],
  ]) {
    p.g.globalAlpha = a;
    p.ellipse(x, y + 5, r, r * 0.7, '#fff0b0');
  }
  p.g.restore();
  p.disc(x, y + 1, 4, '#fff4c0');
  p.round(x - 3, y - 11, 7, 5, 2, K);
  p.rect(x - 2, y - 10, 5, 3, light);
  for (let k = 0; k < 9; k++) {
    const half = 4 + Math.round(Math.sqrt(k / 8) * 10);
    p.rect(x - half, y - 7 + k, half * 2 + 1, 1, K);
    if (k === 8) continue;
    p.rect(x - half + 1, y - 7 + k, half * 2 - 1, 1, mid);
    p.rect(x - half + 2, y - 7 + k, Math.ceil(half * 0.6), 1, light);
    p.rect(
      x + Math.ceil(half * 0.45),
      y - 7 + k,
      Math.floor(half * 0.5),
      1,
      dark
    );
  }
}

/** Long leaves in a pot. */
export function plant(
  p: Pen,
  x: number,
  floor: number,
  high: number,
  seed: number
) {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.27 + (hash(seed, i) - 0.5) * 0.2;
    const long = high * (0.7 + hash(seed, i, 3) * 0.4);
    let [lx, ly] = [x, floor - 13];
    let turn = a;
    for (let k = 0; k < long; k++) {
      lx += Math.cos(turn);
      ly += Math.sin(turn);
      turn += (i - 4) * 0.007;
      const wide = Math.round(Math.sin((k / long) * Math.PI) * 2.4) + 1;
      p.rect(lx - wide / 2, ly, wide, 1, i % 3 ? '#3a7050' : '#4f9064');
      if (wide > 1) p.rect(lx - wide / 2, ly, 1, 1, '#7ab884');
    }
  }
  for (let k = 0; k < 14; k++) {
    const half = k < 4 ? 9 : 8 - Math.floor((k - 4) / 3);
    p.rect(x - half, floor - 14 + k, half * 2, 1, K);
    if (!k || k === 13) continue;
    p.rect(x - half + 1, floor - 14 + k, half * 2 - 2, 1, '#a8583c');
    p.rect(x - half + 2, floor - 14 + k, 3, 1, '#d88a64');
    p.rect(x + half - 4, floor - 14 + k, 3, 1, '#743422');
  }
  p.rect(x - 8, floor - 10, 16, 1, '#743422');
}

/** A pot with a belly, a lid and two handles, standing on `y`. */
export function saucepan(
  p: Pen,
  x: number,
  y: number,
  r: number,
  [dark, mid, light]: Tone
) {
  for (const side of [-1, 1]) {
    p.round(x + side * (r + 3) - 4, y - r * 0.9, 8, 6, 2, K);
    p.rect(x + side * (r + 3) - 2, y - r * 0.9 + 2, 4, 2, mid);
  }
  const high = Math.round(r * 1.15);
  p.round(x - r - 1, y - high - 1, r * 2 + 2, high + 1, 6, K);
  p.round(x - r, y - high, r * 2, high - 1, 5, dark);
  p.round(x - r, y - high, r * 2 - 4, high - 3, 5, mid);
  p.round(x - r + 3, y - high + 3, 3, high - 9, 1, light);
  // The lid is a low dome with a knob.
  for (let k = 0; k < 5; k++) {
    const half = Math.round((r + 1) * Math.sqrt(1 - ((k + 0.5) / 6) ** 2));
    p.rect(x - half, y - high - 1 - k, half * 2, 1, K);
    if (k)
      p.rect(
        x - half + 1,
        y - high - 1 - k,
        half * 2 - 2,
        1,
        k > 2 ? light : mid
      );
  }
  p.round(x - 3, y - high - 9, 6, 4, 1, K);
  p.rect(x - 2, y - high - 8, 4, 2, '#e8c060');
}

/** An old range: rounded, with an arched door and glowing coals behind it. */
export function range(
  p: Pen,
  x: number,
  floor: number,
  [dark, mid, light]: Tone
) {
  for (const fx of [x + 8, x + 70]) {
    p.rect(fx, floor - 6, 6, 6, K);
    p.rect(fx + 1, floor - 6, 2, 5, light);
  }
  p.round(x, floor - 54, 84, 50, 6, K);
  p.round(x + 1, floor - 53, 82, 48, 5, dark);
  p.round(x + 1, floor - 53, 79, 45, 5, mid);
  p.round(x + 5, floor - 51, 70, 2, 1, light);
  // The hob stands out over it.
  p.round(x - 4, floor - 58, 92, 7, 3, K);
  p.round(x - 3, floor - 57, 90, 5, 2, '#5a5468');
  p.rect(x, floor - 57, 84, 1, '#a8a2bc');
  // The oven: an arched door with bars in front of the coals.
  p.round(x + 6, floor - 44, 40, 34, 13, K);
  p.round(x + 8, floor - 42, 36, 30, 11, light);
  p.round(x + 10, floor - 40, 32, 27, 10, K);
  p.round(x + 12, floor - 38, 28, 24, 9, '#5a1c18');
  for (let i = 0; i < 26; i++) {
    const h = 5 + Math.round(noise(i / 4, x) * 9);
    p.rect(x + 13 + i, floor - 14 - h, 1, h - 1, '#c8402c');
    p.rect(x + 13 + i, floor - 14 - h * 0.6, 1, h * 0.6 - 1, '#f07f2e');
    p.rect(x + 13 + i, floor - 14 - h * 0.25, 1, h * 0.25, '#ffd070');
  }
  for (let i = 0; i < 4; i++) p.rect(x + 16 + i * 6, floor - 38, 1, 24, K);
  p.round(x + 14, floor - 47, 24, 3, 1, K);
  p.rect(x + 15, floor - 46, 22, 1, '#f0e0a0');
  // Knobs, a drawer, and a towel over its handle.
  for (let i = 0; i < 4; i++) {
    p.disc(x + 54 + i * 8, floor - 43, 3, K);
    p.disc(x + 54 + i * 8, floor - 43, 2, '#d8584a');
    p.rect(x + 53 + i * 8, floor - 45, 1, 1, '#ffc0a8');
  }
  p.round(x + 50, floor - 36, 30, 22, 3, dark);
  p.round(x + 51, floor - 35, 28, 20, 2, mid);
  p.round(x + 53, floor - 32, 24, 3, 1, K);
  p.rect(x + 54, floor - 31, 22, 1, light);
  for (let k = 0; k < 15; k++) {
    p.rect(
      x + 58 + Math.round(Math.sin(k / 4) * 0.8),
      floor - 32 + k,
      12,
      1,
      k % 5 === 3 ? '#c84a4a' : '#f0e6d4'
    );
    p.rect(
      x + 68 + Math.round(Math.sin(k / 4) * 0.8),
      floor - 32 + k,
      2,
      1,
      '#c0b098'
    );
  }
}

/** A window with a round top, a stone surround and a sill. */
export function archWindow(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  [dark, mid, light]: Tone,
  pane: (dx: number, dy: number) => string
) {
  const r = w / 2;
  const inside = (dx: number, dy: number, grow: number) =>
    dy > 0
      ? Math.abs(dx) < r + grow && dy < h - r + grow * 0.4
      : Math.hypot(dx, dy) < r + grow;
  for (let dy = -r - 6; dy < h - r + 4; dy++)
    for (let dx = -r - 6; dx < r + 6; dx++) {
      const [a, b] = [dx + 0.5, dy + 0.5];
      if (!inside(a, b, 5)) continue;
      const px = Math.round(x + r + dx);
      const py = Math.round(y + r + dy);
      if (inside(a, b, 0)) {
        const bar = Math.abs(a) < 1 || Math.abs((dy + 200) % 22) < 2;
        p.rect(px, py, 1, 1, bar ? K : pane(dx + r, dy + r));
        continue;
      }
      if (inside(a, b, 1)) {
        p.rect(px, py, 1, 1, K);
        continue;
      }
      // Stones around it, each with its own shade.
      const along = dy > 0 ? dy / 9 : 20 + Math.atan2(b, a) * 2.6;
      const joint = along - Math.floor(along) < 0.12;
      const lit = a < 0 !== inside(a, b, 3);
      p.rect(
        px,
        py,
        1,
        1,
        joint || !inside(a, b, 4) ? dark : lit ? light : mid
      );
    }
  p.round(x - 7, y + h, w + 14, 5, 1, K);
  p.rect(x - 6, y + h + 1, w + 12, 3, mid);
  p.rect(x - 6, y + h + 1, w + 12, 1, light);
}

/** A fluted column with a capital and a foot; cracks and chips by `seed`. */
export function pillar(
  p: Pen,
  x: number,
  top: number,
  floor: number,
  w: number,
  [dark, mid, light]: Tone,
  seed: number
) {
  for (let y = top + 12; y < floor - 10; y++) {
    const swell = 1 + Math.sin(((y - top) / (floor - top)) * Math.PI) * 0.06;
    const half = (w / 2) * swell;
    for (let s = -Math.ceil(half); s < half; s++) {
      const q = (s + 0.5) / half;
      if (Math.abs(q) > 1) continue;
      const groove = Math.abs((Math.asin(q) * 3.2 + 50) % 1);
      const crack =
        Math.abs(s + 2 - (noise(y / 7, seed) - 0.5) * w) < 0.6 &&
        noise(y / 23, seed, 4) > 0.6;
      p.rect(
        Math.round(x + s),
        y,
        1,
        1,
        crack || groove < 0.22
          ? dark
          : q < -0.25 && groove > 0.5
            ? light
            : q > 0.55
              ? dark
              : mid
      );
    }
  }
  const slab = (y: number, half: number, h: number) => {
    p.round(x - half, y, half * 2, h, Math.min(2, Math.floor(h / 2)), K);
    p.round(x - half + 1, y + 1, half * 2 - 2, h - 2, 1, mid);
    p.rect(x - half + 2, y + 1, half * 2 - 4, 1, light);
    p.rect(x - half + 2, y + h - 2, half * 2 - 4, 1, dark);
  };
  slab(top, w / 2 + 6, 5);
  // Two scrolls.
  for (const side of [-1, 1]) {
    const cx = x + side * (w / 2 + 1);
    p.disc(cx, top + 9, 5, K);
    p.disc(cx, top + 9, 4, mid);
    p.disc(cx, top + 9, 2, dark);
    p.rect(cx - 2, top + 6, 3, 1, light);
  }
  slab(top + 5, w / 2 + 1, 6);
  slab(floor - 11, w / 2 + 2, 6);
  slab(floor - 6, w / 2 + 6, 6);
}

/** Ground that rolls, darker in its folds, with grass along the top. */
export function hills(
  p: Pen,
  base: number,
  high: number,
  [dark, mid, light]: Tone,
  seed: number,
  floor = 224
) {
  for (let x = 0; x < 640; x++) {
    const y = Math.round(
      base - noise(x / 90, seed) * high - noise(x / 21, seed, 3) * high * 0.16
    );
    p.rect(x, y, 1, floor - y, mid);
    p.rect(x, y, 1, 2, light);
    if (hash(x, seed) > 0.72)
      p.rect(x, y - 1 - Math.floor(hash(x, seed, 2) * 2), 1, 3, light);
    for (let k = 5; k < floor - y; k += 1)
      if (noise(x / 13, (y + k) / 5, seed) > 0.66 && (x + k) % 2)
        p.rect(x, y + k, 1, 1, dark);
  }
}

/** A desk with drawers and rounded corners, `w` wide. */
export function desk(
  p: Pen,
  x: number,
  floor: number,
  w: number,
  h: number,
  [dark, mid, light]: Tone
) {
  p.round(x + 3, floor - h + 3, 20, h - 3, 2, K);
  p.round(x + 4, floor - h + 4, 18, h - 5, 1, mid);
  for (let k = 0; k < 2; k++) {
    p.round(x + 6, floor - h + 7 + k * 9, 14, 7, 1, dark);
    p.rect(x + 11, floor - h + 10 + k * 9, 4, 1, light);
  }
  for (const [lx, lean] of [
    [x + w - 12, 0],
    [x + w - 7, 2],
  ])
    for (let k = 3; k < h; k++)
      p.rect(lx + (lean * k) / h, floor - h + k, 3, 1, k % 9 ? dark : mid);
  p.round(x, floor - h, w, 5, 2, K);
  p.rect(x + 2, floor - h + 1, w - 4, 3, mid);
  p.rect(x + 2, floor - h + 1, w - 4, 1, light);
}
/** A swivel chair from the side. */
export function chair(
  p: Pen,
  x: number,
  floor: number,
  [dark, mid, light]: Tone,
  way = 1
) {
  p.round(x - 7 * way - 3, floor - 33, 6, 18, 3, K);
  p.round(x - 7 * way - 2, floor - 32, 4, 16, 2, mid);
  p.rect(x - 7 * way - 1, floor - 31, 1, 12, light);
  p.round(x - 8, floor - 17, 17, 6, 3, K);
  p.round(x - 7, floor - 16, 15, 4, 2, mid);
  p.rect(x - 5, floor - 16, 10, 1, light);
  p.rect(x - 1, floor - 11, 2, 7, dark);
  p.cable(x - 7, floor - 3, x + 7, floor - 3, -3, dark, 2);
  for (const side of [-7, 0, 6]) p.disc(x + side, floor - 2, 2, K);
}
