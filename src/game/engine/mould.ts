/*
 * Shapes that look solid: they are lit from the upper left, once, on whole
 * pixels, and kept as a picture.
 */
import { stamp } from './easel.ts';
import { K } from './parts.ts';
import { BAYER, hash, word, type Pen } from './pix.ts';

export type Point = readonly [number, number];

/** From the light to the shade, in six steps. */
export type Ramp = readonly [string, string, string, string, string, string];
export const ramps = {
  steel: ['#ffffff', '#dfe6f2', '#b4bed2', '#8791ab', '#5d6683', '#3d4460'],
  brass: ['#fff4c0', '#ffcf50', '#e09c30', '#b06c24', '#743c20', '#4e2a1c'],
  red: ['#ffc0a8', '#ff7a62', '#e2443e', '#b02a3a', '#7a1c34', '#541430'],
  blue: ['#d8f0ff', '#8ec6ff', '#4c8ee8', '#2f66bc', '#21468a', '#182f62'],
  green: ['#e2ffb8', '#a4e468', '#62b84a', '#3c8c44', '#28653e', '#1a4434'],
  teal: ['#c8f4f4', '#6fc8d2', '#3a96ac', '#286e88', '#1c4c64', '#143648'],
  wood: ['#f6cf92', '#d9a062', '#b0753f', '#86522e', '#5e3622', '#40241a'],
  cream: ['#ffffff', '#fff4dc', '#efdcb6', '#d0b48a', '#a2835f', '#7a5e48'],
  slate: ['#a9a2c4', '#766f94', '#4f4869', '#393350', '#28233b', '#1c182b'],
  fur: ['#e8bfa0', '#bb8b70', '#8f6352', '#6b4740', '#4b3134', '#332128'],
  pink: ['#ffe0ec', '#ffa6c8', '#f0609a', '#c23c78', '#8a285c', '#5c1c44'],
  orange: ['#ffe6b0', '#ffb45c', '#f0802e', '#c0561f', '#863420', '#5a221c'],
  violet: ['#ecdcff', '#bc9cf0', '#8c68cc', '#66479e', '#483074', '#30204e'],
} as const satisfies Record<string, Ramp>;

/** A part of the plane, and the box it is in. */
export interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  has: (x: number, y: number) => boolean;
}
export const oval = (cx: number, cy: number, rx: number, ry = rx): Shape => ({
  x: cx - rx,
  y: cy - ry,
  w: rx * 2,
  h: ry * 2,
  has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1,
});
export const slab = (
  x: number,
  y: number,
  w: number,
  h: number,
  r = 2
): Shape => ({
  x,
  y,
  w,
  h,
  has: (px, py) => {
    const dx = Math.max(x + r - px, px - (x + w - r), 0);
    const dy = Math.max(y + r - py, py - (y + h - r), 0);
    return (
      px > x && px < x + w && py > y && py < y + h && dx * dx + dy * dy <= r * r
    );
  },
});
export const outline = (points: readonly Point[]): Shape => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return {
    x,
    y,
    w: Math.max(...xs) - x,
    h: Math.max(...ys) - y,
    has: (px, py) => {
      let odd = false;
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        if (
          ay <= py !== by <= py &&
          px < ax + ((py - ay) / (by - ay)) * (bx - ax)
        )
          odd = !odd;
      });
      return odd;
    },
  };
};
/** A limb: round ends, `a` thick at its start and `b` at its end. */
export const limb = (
  [x0, y0]: Point,
  [x1, y1]: Point,
  a: number,
  b = a
): Shape => {
  const r = Math.max(a, b);
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = dx * dx + dy * dy || 1;
  return {
    x: Math.min(x0, x1) - r,
    y: Math.min(y0, y1) - r,
    w: Math.abs(dx) + r * 2,
    h: Math.abs(dy) + r * 2,
    has: (x, y) => {
      const u = Math.max(
        0,
        Math.min(1, ((x - x0) * dx + (y - y0) * dy) / long)
      );
      return Math.hypot(x - x0 - dx * u, y - y0 - dy * u) < a + (b - a) * u;
    },
  };
};
export const both = (...all: Shape[]): Shape => {
  const x = Math.min(...all.map((s) => s.x));
  const y = Math.min(...all.map((s) => s.y));
  return {
    x,
    y,
    w: Math.max(...all.map((s) => s.x + s.w)) - x,
    h: Math.max(...all.map((s) => s.y + s.h)) - y,
    has: (px, py) => all.some((s) => s.has(px, py)),
  };
};
export const without = (one: Shape, ...rest: Shape[]): Shape => ({
  ...one,
  has: (x, y) => one.has(x, y) && !rest.some((s) => s.has(x, y)),
});

/** How much lighter or darker one pixel is than its surroundings, in steps. */
export type Grain = (x: number, y: number) => number;
/** Short hairs that hang down. */
export const hairs =
  (long = 4, much = 1.5): Grain =>
  (x, y) =>
    (hash(x, Math.floor((y + hash(x, 5) * long * 2) / long), 3) - 0.5) * much;
/** Feathers or scales in rows, each with a dark edge under it. */
export const scales =
  (w = 6, h = 4, much = 1): Grain =>
  (x, y) => {
    const row = Math.floor(y / h);
    const u = ((((x + (row % 2) * (w / 2)) % w) + w) % w) / w - 0.5;
    const v = y / h - row - (1 - u * u * 4) * 0.7;
    return v > 0.05 ? -much : v > -0.35 ? much * 0.5 : 0;
  };
/** The same with an uneven edge, `by` pixels in or out. */
export const ragged = (one: Shape, by = 1.5, seed = 0): Shape => {
  const [cx, cy] = [one.x + one.w / 2, one.y + one.h / 2];
  return {
    x: one.x - by,
    y: one.y - by,
    w: one.w + by * 2,
    h: one.h + by * 2,
    has: (x, y) => {
      const far = Math.hypot(x - cx, y - cy) || 1;
      const a = Math.round(Math.atan2(y - cy, x - cx) * 7);
      const k = 1 - ((hash(a, seed, 9) - 0.4) * by * 1.6) / far;
      return one.has(cx + (x - cx) * k, cy + (y - cy) * k);
    },
  };
};
/** Six steps around one colour, warm in the light and cool in the shade. */
export const tones = (hex: string): Ramp => {
  const n = Number.parseInt(hex.slice(1), 16);
  const from = [n >> 16, (n >> 8) & 255, n & 255];
  const mix = (to: readonly number[], by: number) =>
    `#${from
      .map((v, i) =>
        Math.round(v + (to[i] - v) * by)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')}`;
  const [day, night] = [
    [255, 250, 226],
    [30, 14, 48],
  ];
  return [
    mix(day, 0.7),
    mix(day, 0.34),
    mix(day, 0),
    mix(night, 0.24),
    mix(night, 0.46),
    mix(night, 0.66),
  ];
};

/** Paints pixel by pixel; much faster than as many little rectangles. */
export function dots(
  p: Pen,
  left: number,
  top: number,
  w: number,
  h: number,
  color: (x: number, y: number) => string | undefined | null | false
) {
  const image = new ImageData(w, h);
  const data = new Uint32Array(image.data.buffer);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = color(x, y);
      if (c) data[y * w + x] = word(c) ?? 0;
    }
  stamp(p.now, image, left, top);
}

/**
 * Paints a shape as something solid: its edge is round, `deep` pixels in, and
 * the light comes from the upper left. `rim` is its outline, if it has one.
 */
export function mould(
  p: Pen,
  shape: Shape,
  ramp: Ramp,
  deep = 6,
  rim: string | null = K,
  /** Moves all of it towards the light, or into the shade. */
  tone = 0,
  /** The same for each pixel: fur, feathers, scratches. */
  grain?: Grain
) {
  const left = Math.floor(shape.x) - 2;
  const top = Math.floor(shape.y) - 2;
  const w = Math.ceil(shape.w) + 5;
  const h = Math.ceil(shape.h) + 5;
  const far = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++)
    if (shape.has(left + (i % w) + 0.5, top + Math.floor(i / w) + 0.5))
      far[i] = 99;
  // How far from the edge everything is, in two sweeps.
  const near = (i: number, k: number, d: number) => {
    if (far[k] + d < far[i]) far[i] = far[k] + d;
  };
  for (let i = w + 1; i < w * h - w - 1; i++) {
    near(i, i - 1, 1);
    near(i, i - w, 1);
    near(i, i - w - 1, 1.41);
    near(i, i - w + 1, 1.41);
  }
  for (let i = w * h - w - 2; i > w; i--) {
    near(i, i + 1, 1);
    near(i, i + w, 1);
    near(i, i + w + 1, 1.41);
    near(i, i + w - 1, 1.41);
  }
  const high = far.map((d) => {
    const u = 1 - Math.min(1, d / deep);
    return Math.sqrt(1 - u * u) * deep;
  });
  dots(p, left, top, w, h, (x, y) => {
    if (!x || !y || x === w - 1 || y === h - 1) return;
    const i = y * w + x;
    if (!far[i])
      return far[i - 1] || far[i + 1] || far[i - w] || far[i + w] ? rim : null;
    const slope = (a: number, b: number) =>
      (high[i - a] -
        high[i + a] +
        (high[i - a - b] -
          high[i + a - b] +
          high[i - a + b] -
          high[i + a + b]) /
          2) /
      4;
    const nx = slope(1, w);
    const ny = slope(w, 1);
    const lit = (0.56 - 0.5 * nx - 0.66 * ny) / Math.hypot(nx, ny, 1);
    const at =
      (1.02 - lit) * 5 -
      tone -
      (grain?.(left + x, top + y) ?? 0) +
      (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.45;
    return ramp[Math.max(0, Math.min(5, Math.floor(at)))];
  });
}
/** A domed screw. */
export function rivet(p: Pen, x: number, y: number, ramp: Ramp) {
  p.rect(x, y, 3, 3, ramp[4]);
  p.rect(x, y, 2, 2, ramp[1]);
  p.rect(x, y, 1, 1, ramp[0]);
}
export const TURN = Math.PI * 2;
