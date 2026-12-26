/*
 * The big drill with rocket engines: all of its parts, its fire, and how it
 * blows up. Its middle is (0, 0), the tip of the bit 88 above that and the
 * feet of its fins 88 below. The ride itself is in escape.ts.
 */
import { painted } from '../engine/easel.ts';
import type { Doll } from './hero.ts';
import { art, blink, K, once } from '../engine/parts.ts';
import { context, hash, makeCanvas, noise, Pen } from '../engine/pix.ts';

/** From the middle to the feet, and to the tip of the bit. */
export const TALL = 88;

type Ramp = readonly string[];
/** From the shade to where the light hits. */
const RED: Ramp = ['#4a1028', '#7a1c30', '#b02c38', '#dc4840', '#ff8058'];
const GOLD: Ramp = ['#7a3c18', '#b8681c', '#eca02c', '#ffcf50', '#fff2b0'];
const STEEL: Ramp = ['#232838', '#3a4258', '#5c6680', '#8e9ab4', '#d8e0ee'];
const CHROME: Ramp = ['#39425a', '#66718c', '#97a2ba', '#c6cedd', '#ffffff'];

/** The tone of something round at `u`, from -1 on its left to 1. */
function round(ramp: Ramp, u: number, x: number, y: number) {
  const grain = (hash(x, y, 9) - 0.5) * 0.05;
  const v = u + grain;
  // Light from the upper left, and a little of it back from the right edge.
  if (v > 0.88) return ramp[1];
  if (v > 0.6) return ramp[0];
  if (v > 0.3) return ramp[1];
  if (v > -0.1) return ramp[2];
  if (v > -0.42) return ramp[3];
  if (v > -0.6) return ramp[4];
  return v > -0.86 ? ramp[3] : ramp[1];
}

/** Turns a profile into something round, row by row, with an outline. */
function lathe(
  p: Pen,
  cx: number,
  y0: number,
  high: number,
  half: (y: number) => number,
  paint: (u: number, y: number, x: number) => string
) {
  for (let y = -1; y <= high; y++) {
    const near = Math.max(
      y > 0 ? half(y - 1) : 0,
      y >= 0 && y < high ? half(y) : 0,
      y + 1 < high ? half(y + 1) : 0
    );
    const out = Math.round(near) + 1;
    p.rect(cx - out, y0 + y, out * 2, 1, K);
  }
  for (let y = 0; y < high; y++) {
    const r = Math.round(half(y));
    for (let x = -r; x < r; x++)
      p.rect(cx + x, y0 + y, 1, 1, paint((x + 0.5) / r, y, x));
  }
}

/* --- The bit ---------------------------------------------------------- */

const BIT = 88;
const FRAMES = 12;
/** The screw and the cutters under it, one of the steps of a turn. */
const bit = (n: number) => bits[((n % FRAMES) + FRAMES) % FRAMES]();
const bits = Array.from({ length: FRAMES }, (_, f) =>
  once(() => painted(104, 108, (p) => paintBit(p, f)))
);
function paintBit(p: Pen, f: number) {
  const turn = f / FRAMES;
  // Three blades that wind around it, tighter towards the tip.
  const at = (u: number, y: number) => {
    const v = u * 0.5 + (y / BIT) ** 0.72 * 5.2 + turn;
    return v - Math.floor(v);
  };
  const core = (y: number) => 1.5 + 33 * (1 - (1 - y / BIT) ** 1.7);
  const edge = (y: number, side: number) => {
    const v = at(side, y);
    // Each blade stands out, sharp above and hollow below.
    return core(y) + (v < 0.42 ? 6 * (1 - v / 0.42) * Math.min(1, y / 16) : 0);
  };
  const rows = Array.from({ length: BIT }, (_, y) => [
    Math.round(edge(y, -1)),
    Math.round(edge(y, 1)),
  ]);
  p.rect(51, 0, 2, 1, K);
  rows.forEach(([l, r], y) => {
    for (const d of [-1, 1]) p.rect(52 - l, y + 1 + d, l + r, 1, K);
    p.rect(51 - l, y + 1, l + r + 2, 1, K);
  });
  rows.forEach(([l, r], y) => {
    for (let x = -l; x < r; x++) {
      const flat = Math.max(-1, Math.min(1, (x + 0.5) / core(y)));
      const u = Math.asin(flat) / (Math.PI / 2);
      const v = at(u, y);
      const ramp = y < 17 ? GOLD : CHROME;
      const lit = [4, 3, 2, 1, 0][
        Math.max(
          0,
          Math.min(
            4,
            Math.floor(
              // Bright where a blade starts, dark right under the last one.
              (v < 0.09 ? -0.6 : v < 0.5 ? 1.1 + v : v < 0.84 ? 2.6 : 4) +
                (flat > 0.35
                  ? 1.3
                  : flat < -0.75
                    ? 0.8
                    : flat < -0.2
                      ? -0.7
                      : 0)
            )
          )
        )
      ];
      p.rect(52 + x, y + 1, 1, 1, ramp[lit]);
    }
  });
  // A ring of claws that turns with it.
  lathe(
    p,
    52,
    86,
    10,
    (y) => 40 - Math.abs(y - 4.5) * 0.6,
    (u, y, x) => round(y === 0 ? STEEL : y > 7 ? STEEL : GOLD, u, x, y)
  );
  for (let k = 0; k < 14; k++) {
    const a = ((k + turn * 2) / 14) * Math.PI * 2;
    if (Math.cos(a) < 0.08) continue;
    const x = 52 + Math.sin(a) * 40;
    const w = 1.5 + Math.cos(a) * 5;
    // Hooked, all the same way.
    p.poly(
      [
        [x - w - 1, 96],
        [x + w + 1, 96],
        [x + w * 0.6, 82],
        [x + w * 0.2, 78],
      ],
      K
    );
    const c = round(CHROME, Math.sin(a), k, 3);
    p.poly(
      [
        [x - w, 95],
        [x + w, 95],
        [x + w * 0.4, 81],
      ],
      c
    );
    p.line(x - w * 0.6, 94, x + w * 0.3, 83, '#ffffff');
  }
}

/* --- The hull --------------------------------------------------------- */

const HULL = 72;
/** Fullest just above its middle, slim at the engines. */
const belly = (y: number) =>
  y < 0
    ? 0
    : 27 + 14 * Math.sin(Math.PI * (0.16 + (Math.min(y, HULL) / HULL) * 0.82));

/** Has a hole for the window, 27 below the top. */
const hull = art(96, 82, 48, 12, (p) => {
  lathe(p, 48, 2, HULL, belly, (u, y, x) => {
    // Lines run around it, so they bend down in the middle.
    const bend = y - Math.sqrt(1 - u * u) * 6;
    const side = Math.asin(Math.max(-1, Math.min(1, u)));
    // Painted flames lick down from the bit.
    const lick =
      9 +
      13 * Math.abs(Math.sin(side * 3.2 + 0.5)) ** 2.4 +
      5 * Math.abs(Math.sin(side * 7.1)) ** 2;
    if (bend < -1) return round(STEEL, u, x, y);
    if (bend < lick - 4) return round(GOLD, u, x, y);
    if (bend < lick)
      return round(
        ['#8a2c14', '#c04a18', '#f07424', '#ff9a3c', '#ffc070'],
        u,
        x,
        y
      );
    // A steel skirt with slots, and a gold ring over it.
    if (bend > 54) {
      if (bend < 57) return round(GOLD, u, x, y);
      const slot =
        Math.floor((side + 3) * 5.5) !== Math.floor((side + 2.9) * 5.5);
      return bend > 59 && bend < 64 && slot ? K : round(STEEL, u, x, y);
    }
    // Seams between the plates, with light on their lower edge.
    const seam = Math.floor(bend) === 34;
    if (seam && Math.abs(u) > 0.46) return RED[0];
    return round(RED, u, x, y);
  });
  // Rivets along the seam and the ring.
  for (let k = -5; k <= 5; k++) {
    const a = k * 0.27;
    const u = Math.sin(a);
    for (const line of [38, 53]) {
      if (line === 38 && Math.abs(k) < 3) continue;
      const y = line + Math.cos(a) * 6;
      p.rect(48 + u * belly(y) - 1, 2 + y - 2, 2, 2, GOLD[1]);
      p.rect(48 + u * belly(y) - 1, 2 + y - 2, 1, 1, GOLD[4]);
    }
  }
  // The window: a brass ring with bolts, and nothing in it yet.
  p.disc(48, 38, 20, K);
  for (let y = -19; y < 19; y++) {
    const half = Math.round(Math.sqrt(361 - (y + 0.5) ** 2));
    for (let x = -half; x < half; x++) {
      const lit = (x + y) / 26;
      p.rect(
        48 + x,
        38 + y,
        1,
        1,
        GOLD[
          lit < -0.6 ? 4 : lit < -0.15 ? 3 : lit < 0.35 ? 2 : lit < 0.75 ? 1 : 0
        ]
      );
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    p.rect(47 + Math.cos(a) * 17, 37 + Math.sin(a) * 17, 2, 2, GOLD[0]);
    p.rect(47 + Math.cos(a) * 17, 37 + Math.sin(a) * 17, 1, 1, '#ffffff');
  }
  p.disc(48, 38, 15.6, K);
  for (let y = -15; y < 15; y++) {
    const half = Math.round(Math.sqrt(218 - (y + 0.5) ** 2) || 0);
    p.g.clearRect(48 - half, 38 + y, half * 2, 1);
  }
});

/** Swept back to a point: it stands on these. */
const fin = art(34, 66, 0, 0, (p) => {
  const out = (y: number) => 3 + 27 * Math.min(1, y / 50) ** 1.9;
  const inner = (y: number) => (y < 34 ? 0 : ((y - 34) / 30) ** 1.7 * 25);
  const row = (
    y: number,
    more: number,
    paint: (x: number, w: number) => string
  ) => {
    const [a, b] = [Math.round(inner(y)) - more, Math.round(out(y)) + more];
    for (let x = Math.max(0, a); x < b; x++)
      p.rect(x, y + 1, 1, 1, paint(x - a, b - a));
  };
  for (let y = 0; y < 64; y++)
    for (const d of [-1, 0, 1]) row(y + d < 0 ? 0 : y + d, 1, () => K);
  for (let y = 1; y < 63; y++)
    row(y, 0, (x, w) =>
      x > w - 4
        ? GOLD[x > w - 2 ? 4 : 2]
        : x < 2
          ? RED[0]
          : y % 17 === 4
            ? RED[1]
            : RED[x > w - 9 ? 3 : 2]
    );
});

/** A booster on its side, standing on its own nozzle. */
const booster = art(26, 92, 13, 46, (p) => {
  lathe(
    p,
    13,
    2,
    72,
    (y) => (y < 24 ? 1.5 + 7.5 * Math.sqrt(1 - (1 - y / 24) ** 2) : 9),
    (u, y, x) => {
      const bend = y - Math.sqrt(1 - u * u) * 2;
      if (bend < 12) return round(GOLD, u, x, y);
      if (bend < 14) return round(STEEL, u, x, y);
      if (bend > 62) return round(STEEL, u, x, y);
      if (bend > 40 && bend < 43) return round(GOLD, u, x, y);
      if (bend > 45 && bend < 48) return round(GOLD, u, x, y);
      return round(
        ['#6a6474', '#9a92a0', '#cfc6cc', '#f4ece4', '#ffffff'],
        u,
        x,
        y
      );
    }
  );
  lathe(
    p,
    13,
    75,
    14,
    (y) => 4 + (y / 14) ** 0.6 * 6,
    (u, y, x) =>
      y > 11
        ? round(GOLD, u, x, y)
        : y % 4 === 3
          ? STEEL[0]
          : round(STEEL, u, x, y)
  );
});

/** The big bell in the middle. */
const bell = art(52, 32, 26, 1, (p) => {
  lathe(
    p,
    26,
    1,
    28,
    (y) => 8 + (y / 28) ** 0.62 * 15,
    (u, y, x) =>
      y > 24
        ? round(GOLD, u, x, y)
        : y % 6 === 5
          ? STEEL[0]
          : round(STEEL, u, x, y)
  );
  p.ellipse(26, 29, 20, 1.6, '#ffb050');
});

/** Where the boosters hang, from the middle. */
const SIDE = 45;

/** All that does not move, without its left booster if that is gone. */
function frame(p: Pen, lost: boolean) {
  const { g } = p;
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    fin(p, 27, 24);
    if (s > 0 || !lost) {
      // Struts.
      for (const y of [16, 50]) {
        p.rect(30, y, 12, 5, K);
        p.rect(30, y + 1, 12, 2, STEEL[3]);
      }
      g.restore();
      booster(p, s * SIDE, 32);
    } else {
      // Only bent metal is left there.
      for (const y of [16, 50]) {
        p.line(34, y, 43, y + 4, K, 4);
        p.line(34, y, 42, y + 3, '#ff8a3c', 2);
      }
      g.restore();
    }
  }
  bell(p, 0, 58);
}

const [WIDE, HIGH] = [144, 196];
/** The whole of it on a sheet, maybe in one colour. */
function paintSheet(kind: 'broken' | 'hot') {
  const canvas = makeCanvas(WIDE, HIGH);
  const g = context(canvas);
  const p = new Pen(g);
  g.translate(WIDE / 2, HIGH / 2);
  frame(p, true);
  p.disc(0, 26, 15, '#1a2030');
  hull(p, 0, -2);
  g.drawImage(bit(0), -52, -TALL - 1);
  if (kind === 'hot') {
    g.globalCompositeOperation = 'source-in';
    p.rect(-WIDE / 2, -HIGH / 2, WIDE, HIGH, '#ff5a28');
  }
  return canvas;
}
const hot = once(() => paintSheet('hot'));
const broken = once(() => paintSheet('broken'));

/* --- Fire and smoke ---------------------------------------------------- */

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  t: number;
  /** Ticks it lasts, and for how much of that it burns. */
  life: number;
  fire: number;
}

/**
 * Many puffs as one cloud: all of their edges first, then what is lit, so
 * that they melt into each other.
 */
export function drawPuffs(
  p: Pen,
  puffs: readonly Puff[],
  x: number,
  y: number
) {
  const now = puffs
    .filter((s) => s.t >= 0)
    .map((s) => {
      const u = s.t / s.life;
      // Swells at once, and shrinks away instead of fading.
      const r =
        s.r *
        Math.min(1, 0.45 + u * 5) *
        (u < 0.45 ? 1 : 1 - ((u - 0.45) / 0.55) ** 1.5);
      return { x: s.x - x, y: s.y - y, r, heat: s.fire ? 1 - u / s.fire : -1 };
    });
  const cold = now.filter(({ heat }) => heat <= 0);
  const hot = now.filter(({ heat }) => heat > 0);
  for (const [k, c, off] of [
    [1, '#2e2838', 0],
    [0.84, '#544a5e', 0.06],
    [0.58, '#83788a', 0.2],
    [0.28, '#b4a8b4', 0.36],
  ] as const)
    for (const s of cold)
      if (s.r * k > 0.6) p.disc(s.x - s.r * off, s.y - s.r * off, s.r * k, c);
  // The hotter, the further its light colours reach out.
  for (const [k, c, from] of [
    [1, '#8a1c24', 0],
    [0.88, '#e0482c', 0],
    [0.7, '#ff8a30', 0.12],
    [0.52, '#ffc848', 0.3],
    [0.36, '#fff8d0', 0.5],
  ] as const)
    for (const s of hot) {
      if (s.heat < from) continue;
      const r = s.r * k * Math.min(1, 0.7 + s.heat * 0.45);
      if (r > 0.6) p.disc(s.x, s.y, r, c);
    }
}

const FIRE = ['#d83c24', '#ff8230', '#ffc848', '#fff8d8'];
/** Fire out of an engine at (x, y), with the knots of light real ones have. */
export function flame(
  p: Pen,
  x: number,
  y: number,
  wide: number,
  long: number,
  t: number,
  n: number,
  /** The ground, if there is any: it cannot go through that. */
  floor = Infinity
) {
  const room = floor - y;
  FIRE.forEach((c, i) => {
    const far =
      long * [1, 0.8, 0.6, 0.4][i] * (1 + Math.sin(t * 31 + n * 2) * 0.08);
    for (let k = 0; k < Math.min(far, room); k++) {
      const u = k / far;
      const swell = 1 + Math.sin(Math.min(1, u * 3) * Math.PI) * 0.22;
      const lick = 1 + Math.sin(k * 0.42 - t * 44 + n) * 0.2 * u;
      const half =
        wide * [1, 0.76, 0.52, 0.28][i] * (1 - u ** 1.5) * swell * lick;
      const off = Math.sin(k * 0.1 - t * 21 + n * 3) * u * u * wide * 0.4;
      if (half > 0.5) p.rect(x + off - half, y + k, half * 2, 1, c);
    }
    // What is left of it runs along the ground, to both sides.
    const left = far - room;
    if (left <= 0) return;
    const high = 3 + Math.min(9, left * 0.2) * [1, 0.75, 0.5, 0.3][i];
    for (let k = 0; k < high; k++) {
      const u = k / high;
      const at = (s: number) =>
        (wide * 0.8 + left * 1.25) *
        (1 - u) ** 1.6 *
        (1 + Math.sin(t * 37 + k * 1.3 + s * 2 + n) * 0.12);
      const [a, b] = [at(-1), at(1)];
      p.rect(x - a, floor - 1 - k, a + b, 1, c);
    }
  });
  for (let d = 1; d < 4; d++) {
    const at = d * wide * 1.5;
    if (at < Math.min(long * 0.55, room))
      p.ellipse(x, y + at, wide * 0.32, wide * 0.2, '#ffffff');
  }
}

/** The blunt end of such a flame, for one that something flies in: above `y`. */
export function bow(
  p: Pen,
  x: number,
  y: number,
  wide: number,
  t: number,
  n: number
) {
  FIRE.forEach((c, i) => {
    const thick = wide * [1, 0.76, 0.52, 0.28][i];
    const deep = thick * (0.85 + Math.sin(t * 38 + n + i) * 0.07);
    for (let k = 0; k < deep; k++) {
      const half = thick * Math.sqrt(1 - ((k + 0.5) / Math.max(1, deep)) ** 2);
      if (half > 0.5) p.rect(x - half, y - 1 - k, half * 2, 1, c);
    }
  });
}

/* --- What it does to the ground --------------------------------------- */

/** Each crack goes from the middle outwards and down, in short bits. */
const cracks = Array.from({ length: 11 }, (_, i) => {
  const s = i % 2 ? 1 : -1;
  let [x, y] = [s * (8 + i * 3.4), 4];
  let a = 0.25 + hash(i, 41) * 1.1;
  return Array.from({ length: 5 + (i % 4) }, (_, k) => {
    x += s * Math.cos(a) * (7 + hash(i, k, 42) * 6);
    y += Math.sin(a) * (5 + hash(i, k, 43) * 5);
    a = Math.max(0.05, Math.min(1.5, a + (hash(i, k, 44) - 0.5) * 1.5));
    return [x, y] as const;
  });
});
/**
 * A pit under (x, y) on the ground, `u` of the way there, with cracks around
 * it; how `hot` it still is goes from 0 to 1.
 */
export function drawPit(p: Pen, x: number, y: number, u: number, hot: number) {
  if (u <= 0) return;
  const { g } = p;
  p.at(x, y, () => {
    cracks.forEach((points, i) => {
      const far = u * 1.3 * points.length - (i % 3) * 0.6;
      let from: readonly [number, number] = [(i % 2 ? 1 : -1) * (4 + i * 3), 2];
      points.forEach((to, k) => {
        const v = Math.max(0, Math.min(1, far - k));
        if (!v) return;
        const [ex, ey] = [
          from[0] + (to[0] - from[0]) * v,
          from[1] + (to[1] - from[1]) * v,
        ];
        p.line(...from, ex, ey, '#120c14', k < 3 ? 3 : 2);
        // Closer in it glows for longer.
        const glow = Math.max(0, hot * 1.3 - k * 0.13);
        if (glow > 0.05) {
          g.globalAlpha = Math.min(1, glow);
          p.line(...from, ex, ey, glow > 0.7 ? '#ffc848' : '#ff6a28', 1);
          g.globalAlpha = 1;
        }
        from = to;
      });
    });
    const [wide, deep] = [42 * u, 15 * u];
    for (let i = -Math.ceil(wide); i < wide; i += 2) {
      const v = 1 - (i / wide) ** 2;
      const jag = Math.round(hash(i, 45) * 3);
      const h = Math.max(1, deep * Math.sqrt(Math.max(0, v)) + jag);
      p.rect(i, -5, 2, h + 7, '#120c14');
      p.rect(i, -5, 2, Math.max(0, h + 3), '#2a2028');
      p.rect(i, -5, 2, Math.max(0, h - 3), '#1b141d');
      if (hot > 0.04) {
        g.globalAlpha = Math.min(1, hot);
        p.rect(i, h - 3, 2, 3, '#e0482c');
        if (v > 0.35) p.rect(i, h - 1, 2, 2, '#ffb840');
        g.globalAlpha = 1;
      }
    }
    // The rim is bent up, and pieces of it lie around.
    for (const s of [-1, 1]) {
      const e = s * wide;
      for (const [grow, c] of [
        [1, K],
        [0, '#5c6478'],
      ] as const)
        p.poly(
          [
            [e + s * 13, -5 - grow],
            [e - s * (3 + grow), -5 - 9 * u - grow],
            [e - s * (6 + grow), -5 - 5 * u],
            [e + s * 6, -1 + grow],
          ],
          c
        );
      p.line(e + s * 11, -5, e - s * 3, -5 - 8 * u, '#b4bccc');
      for (let k = 0; k < 4; k++) {
        const at = e + s * (12 + k * 9 + hash(k, 46) * 5);
        const size = (2 + hash(k, s, 47) * 3) * u;
        p.rect(at - 1, -6 - size, size + 2, size + 2, K);
        p.rect(at, -5 - size, size, size, k % 2 ? '#6b5a58' : '#4c4048');
        p.rect(at, -5 - size, size, 1, '#8e7c78');
      }
    }
  });
}

/* --- Together ---------------------------------------------------------- */

/** How he is in there: `y` is how far below the sill his feet are. */
export interface Guest {
  y: number;
  back: boolean;
  /** How much of his suit is on. */
  suit: number;
  /** The levers and the belt, 0 to 1. */
  belt: number;
}
const SEATED: Guest = { y: 3, back: false, suit: 1, belt: 1 };

/** The window is a door: a steel ring with thick glass, from both sides. */
const doors = [false, true].map((inside) =>
  art(34, 34, 1, 17, (p) => {
    p.disc(17, 17, 16.4, K);
    for (let y = -15; y < 15; y++) {
      const half = Math.round(Math.sqrt(236 - (y + 0.5) ** 2) || 0);
      for (let x = -half; x < half; x++) {
        const lit = (x + y) / 22;
        p.rect(
          17 + x,
          17 + y,
          1,
          1,
          STEEL[
            inside
              ? lit < 0
                ? 1
                : 2
              : lit < -0.5
                ? 4
                : lit < 0.1
                  ? 3
                  : lit < 0.7
                    ? 2
                    : 1
          ]
        );
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      p.rect(16 + Math.cos(a) * 14, 16 + Math.sin(a) * 14, 2, 2, STEEL[0]);
    }
    p.disc(17, 17, 13.2, K);
    for (let y = -12; y < 12; y++) {
      const half = Math.round(Math.sqrt(149 - (y + 0.5) ** 2) || 0);
      p.g.clearRect(17 - half, 17 + y, half * 2, 1);
      p.rect(17 - half, 17 + y, half * 2, 1, 'rgb(122 190 236 / 0.16)');
    }
    p.line(8, 14, 14, 6, '#e8f4ff');
    p.line(8, 15, 14, 7, '#9ac0e8');
    p.line(10, 19, 16, 11, '#5a80b0');
    // The handle.
    p.rect(27, 14, 4, 7, K);
    p.rect(28, 15, 2, 5, '#e23d3d');
  })
);
/** Where he sits, with lamps and dials around it. */
const cabin = art(32, 32, 16, 16, (p) => {
  p.disc(16, 16, 15.6, '#1c2236');
  p.rect(2, 9, 28, 1, '#2c3654');
  p.rect(1, 20, 30, 1, '#2c3654');
  for (const [x, y, c] of [
    [4, 12, '#7af0a0'],
    [4, 15, '#ffcf50'],
    [27, 12, '#ff6a5a'],
    [27, 15, '#7ad3e8'],
  ] as const) {
    p.rect(x - 1, y - 1, 3, 3, K);
    p.rect(x, y, 1, 1, c);
  }
  // A padded seat.
  p.round(7, 6, 18, 27, 5, K);
  p.round(8, 7, 16, 26, 4, '#7a1c30');
  p.round(9, 8, 13, 24, 4, '#b02c38');
  p.rect(10, 9, 9, 2, '#dc4840');
  for (const y of [14, 20, 26]) p.rect(9, y, 14, 1, '#7a1c30');
});

export interface Looks {
  /** Ticks, and seconds. */
  tick: number;
  t: number;
  /** How far the bit has turned. */
  turn: number;
  /** Power of the engine in the middle and of the boosters, 0 to 1 or more. */
  main: number;
  side: number;
  /** How far under its middle the ground is, if that is in the way. */
  floor?: number;
  /** Its left booster is gone. */
  lost: boolean;
  /** 0 to 1: how close it is to going off. */
  hot: number;
  /** Lamps that are on, and whether they blink. */
  lamps: number;
  alarm: boolean;
  /** How far the way up is folded out, and the window open, 0 to 1. */
  ladder: number;
  open: number;
  /** Who is in it. */
  doll?: Doll;
  guest?: Guest;
}

/** With its middle at the origin. */
export function drawShip(p: Pen, s: Looks) {
  const { g } = p;
  const { t } = s;
  if (s.side > 0)
    for (const x of s.lost ? [SIDE] : [-SIDE, SIDE])
      flame(p, x, 74, 8, s.side * 44, t, x, s.floor);
  if (s.main > 0) flame(p, 0, 85, 17, s.main * 62, t, 5, s.floor);
  frame(p, s.lost);
  cabin(p, 0, 26);
  const { doll, guest = SEATED } = s;
  if (doll) {
    g.save();
    g.beginPath();
    g.rect(-15, 8, 30, 33);
    g.clip();
    g.save();
    doll.draw(p, 0, 42 + guest.y, {
      blink: s.tick % 90 < 6,
      back: guest.back,
      spaced: guest.suit,
    });
    g.restore();
    // The levers come up to him, and the belt goes over his lap.
    const up = (1 - guest.belt) * 12;
    if (guest.belt > 0) {
      p.rect(-7 * guest.belt, 38, 14 * guest.belt, 2, '#ffcf50');
      for (const x of [-10, 10]) {
        p.line(x, 42 + up, x * 0.9, 34 + up, K, 3);
        p.disc(x * 0.9, 33 + up, 2, '#e23d3d');
      }
    }
    g.restore();
  }
  hull(p, 0, -2);
  // Swings out to the left around its hinge.
  const door = Math.cos(s.open * 2.3);
  g.save();
  g.translate(-16, 26);
  if (Math.abs(door) < 0.12) {
    p.rect(-2, -16, 4, 33, K);
    p.rect(-1, -15, 2, 31, STEEL[3]);
  } else {
    g.scale(door, 1 + Math.sin(s.open * 2.3) * 0.06);
    doors[door < 0 ? 1 : 0](p, 0, 0);
  }
  g.restore();
  // Lamps count down, on the ring under the window.
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 9;
    const y = 56.5 - Math.abs(k - 1);
    const on = s.alarm ? blink(t + k * 0.11, 4) : k < s.lamps;
    p.disc(x, y, 3, K);
    p.disc(x, y, 2, on ? (s.alarm ? '#ff4a3a' : '#7af0a0') : '#5a3a20');
    if (on) p.rect(x - 1, y - 1, 1, 1, '#ffffff');
  }
  if (s.ladder > 0) {
    // Slides out from under the window, one rung after the other.
    const down = s.ladder * 40;
    for (const x of [-8, 6]) {
      p.rect(x, 47, 3, down, K);
      p.rect(x + 1, 47, 1, down, GOLD[1]);
    }
    for (let y = down; y > 0; y -= 6) {
      p.rect(-7, 45 + y, 14, 4, K);
      p.rect(-6, 46 + y, 12, 1, GOLD[3]);
      p.rect(-6, 47 + y, 12, 1, GOLD[1]);
    }
  }
  g.drawImage(bit(Math.floor(s.turn)), -52, -TALL - 1);
  if (s.hot > 0) {
    g.save();
    g.globalAlpha = Math.min(0.75, s.hot * (0.3 + 0.12 * Math.sin(t * 15)));
    g.drawImage(hot(), -WIDE / 2, -HIGH / 2);
    g.restore();
  }
}

/** Cracks full of light, `u` of the way to breaking open. */
export function drawCracks(p: Pen, u: number) {
  for (let i = 0; i < 9; i++) {
    const from = i * 0.09;
    const far =
      Math.max(0, Math.min(1, (u - from) * 3)) * (26 + hash(i, 3) * 26);
    let [x, y] = [(hash(i, 1) - 0.5) * 34, -40 + i * 13];
    let a = hash(i, 2) * Math.PI * 2;
    for (let k = 0; k < far; k += 5) {
      const [nx, ny] = [x + Math.cos(a) * 5, y + Math.sin(a) * 5];
      if (Math.abs(nx) > 34) break;
      p.line(x, y, nx, ny, '#ff7a28', 4);
      p.line(x, y, nx, ny, '#fffbe0', 2);
      [x, y] = [nx, ny];
      a += (hash(i, k, 4) - 0.5) * 2.2;
    }
  }
}

/** The booster that comes off first, still burning. */
export function drawBooster(
  p: Pen,
  x: number,
  y: number,
  a: number,
  t: number,
  power: number
) {
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(a);
  if (power > 0) flame(p, 0, 42, 8, 44 * power, t, 2);
  booster(p, 0, 0);
  p.g.restore();
}

/* --- Pieces ------------------------------------------------------------ */

/** What it breaks into: where on it each piece was. */
export const shards = Array.from({ length: 26 }, (_, i) => ({
  x: Math.round(((i % 3) - 1) * 26 + (hash(i, 31) - 0.5) * 24),
  y: Math.round((i / 25 - 0.5) * 164 + (hash(i, 32) - 0.5) * 14),
}));
/** Every pixel goes to the piece it is closest to, with torn edges. */
const pieces = once(() => {
  const g = broken().getContext('2d') as CanvasRenderingContext2D;
  const { data } = g.getImageData(0, 0, WIDE, HIGH);
  const owner = new Int8Array(WIDE * HIGH).fill(-1);
  for (let y = 0; y < HIGH; y++)
    for (let x = 0; x < WIDE; x++) {
      if (data[(y * WIDE + x) * 4 + 3] < 128) continue;
      const px = x - WIDE / 2 + noise(x / 4, y / 4, 6) * 9;
      const py = y - HIGH / 2 + noise(x / 4, y / 4, 7) * 9;
      let best = 1e9;
      shards.forEach((s, i) => {
        const d = Math.hypot(px - s.x, py - s.y);
        if (d < best) {
          best = d;
          owner[y * WIDE + x] = i;
        }
      });
    }
  return shards.map((s, i) => {
    const canvas = makeCanvas(64, 64);
    const image = context(canvas).createImageData(64, 64);
    for (let y = 1; y < 63; y++)
      for (let x = 1; x < 63; x++) {
        const sx = x - 32 + s.x + WIDE / 2;
        const sy = y - 32 + s.y + HIGH / 2;
        if (sx < 1 || sy < 1 || sx >= WIDE - 1 || sy >= HIGH - 1) continue;
        const o = sy * WIDE + sx;
        if (owner[o] !== i) continue;
        const torn = [o - 1, o + 1, o - WIDE, o + WIDE].some(
          (n) => owner[n] !== i && owner[n] >= 0
        );
        image.data.set(
          torn
            ? hash(sx, sy) > 0.5
              ? [255, 150, 60, 255]
              : [42, 24, 32, 255]
            : data.subarray(o * 4, o * 4 + 4),
          (y * 64 + x) * 4
        );
      }
    context(canvas).putImageData(image, 0, 0);
    return canvas;
  });
});
export function drawShard(p: Pen, i: number, x: number, y: number, a: number) {
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(a);
  p.g.drawImage(pieces()[i], -32, -32);
  p.g.restore();
}

/** A ring that runs outwards, thinner and thinner; `u` from 0 to 1. */
export function drawRing(
  p: Pen,
  x: number,
  y: number,
  u: number,
  size: number
) {
  if (u <= 0 || u >= 1) return;
  const r = size * (1 - (1 - u) ** 3);
  const thick = 13 * (1 - u) ** 1.4;
  for (const [more, c] of [
    [0, '#ff9a40'],
    [-0.3, '#fff4c8'],
  ] as const) {
    const [out, into] = [r + thick * (0.5 + more), r - thick * (0.5 + more)];
    for (let dy = -Math.ceil(out); dy < out; dy++) {
      const a = Math.sqrt(Math.max(0, out * out - (dy + 0.5) ** 2));
      const b = Math.sqrt(Math.max(0, into * into - (dy + 0.5) ** 2));
      if (a - b < 0.5) continue;
      p.rect(x - a, y + dy, a - b, 1, c);
      p.rect(x + b, y + dy, a - b, 1, c);
    }
  }
}
