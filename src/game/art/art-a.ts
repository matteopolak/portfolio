/*
 * The things in the minigames of plays-a.ts. They are modelled in pixels: every
 * part has a shape, its light comes from the upper left, and it gets its colour
 * from a ramp that goes from lit to dark.
 */
import { dots } from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';
import { basketBall } from './basketball.ts';

type Ramp = readonly string[];
const WOOD: Ramp = [
  '#f4cf94',
  '#dba566',
  '#c08848',
  '#9a6636',
  '#70452a',
  '#4e2e20',
];
const OAK: Ramp = [
  '#d8a070',
  '#b87848',
  '#985c36',
  '#78442a',
  '#583020',
  '#3e2018',
];
const GOLD: Ramp = [
  '#fff4c0',
  '#ffd75c',
  '#f0b03c',
  '#c8822c',
  '#8e5424',
  '#6a3a1e',
];
const IRON: Ramp = [
  '#f0f4fc',
  '#c4cad8',
  '#98a0b4',
  '#70788e',
  '#4c5268',
  '#363a4e',
];
const DARK: Ramp = [
  '#a8a2bc',
  '#6f6884',
  '#544d68',
  '#403a52',
  '#2e293e',
  '#231e30',
];
const RED: Ramp = [
  '#ffc0b0',
  '#ff7a68',
  '#e44c44',
  '#b83438',
  '#80222e',
  '#5a1826',
];
const GREEN: Ramp = [
  '#d8ffb8',
  '#92e07a',
  '#58bc5c',
  '#389250',
  '#226444',
  '#184838',
];
const BLUE: Ramp = [
  '#d0f0ff',
  '#7ac8f8',
  '#4a98e0',
  '#346cb8',
  '#264a88',
  '#1c3464',
];
const CLOTH: Ramp = [
  '#ffffff',
  '#fff4dc',
  '#ecdcc0',
  '#ccb498',
  '#a08870',
  '#7a6454',
];
/** A ramp of its own around one colour. */
const ramp = (hex: string): Ramp => {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (by: number) =>
    `#${[n >> 16, (n >> 8) & 255, n & 255]
      .map((v, i) =>
        Math.round(
          by > 0 ? v + (255 - v) * by : v * (1 + by) + [30, 16, 50][i] * -by
        )
          .toString(16)
          .padStart(2, '0')
      )
      .join('')}`;
  return [0.7, 0.32, 0, -0.25, -0.5, -0.66].map(mix);
};

/** How dark a spot is whose surface points along (x, y, z): 0 is fully lit. */
const shade = (x: number, y: number, z: number) => {
  const lit = x * -0.48 + y * -0.68 + z * 0.55;
  // A bit of light comes back from below.
  const back = z < 0.45 && lit < -0.2 ? 0.16 : 0;
  return Math.min(0.99, Math.max(0, 0.52 - lit * 0.56 - back));
};
type Spot = (x: number, y: number) => number | undefined;
/**
 * Paints a shape between (x0, y0) and (x1, y1) with a line around it. `spot`
 * says how dark a pixel is, or nothing outside.
 */
function mould(
  p: Pen,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  spot: Spot,
  colors: Ramp,
  line: string | null = K
) {
  const [l, t] = [Math.floor(x0) - 1, Math.floor(y0) - 1];
  const [w, h] = [Math.ceil(x1) + 1 - l, Math.ceil(y1) + 1 - t];
  const on: (number | undefined)[] = [];
  for (let i = 0; i < w * h; i++)
    on.push(spot(l + (i % w) + 0.5, t + Math.floor(i / w) + 0.5));
  dots(p, l, t, w, h, (x, y) => {
    const i = y * w + x;
    const dark = on[i];
    if (dark !== undefined) return colors[Math.floor(dark * colors.length)];
    return line &&
      ((x && on[i - 1] !== undefined) ||
        (x < w - 1 && on[i + 1] !== undefined) ||
        on[i - w] !== undefined ||
        on[i + w] !== undefined)
      ? line
      : undefined;
  });
}
/** Something round. */
function lump(
  p: Pen,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  colors: Ramp,
  line: string | null = K,
  turn = 0
) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const far = turn ? Math.max(rx, ry) : 0;
  const [wx, wy] = [far || rx, far || ry];
  mould(
    p,
    cx - wx,
    cy - wy,
    cx + wx,
    cy + wy,
    (x, y) => {
      const [dx, dy] = [x - cx, y - cy];
      const [u, v] = [(dx * c + dy * s) / rx, (dy * c - dx * s) / ry];
      const d = u * u + v * v;
      if (d >= 1) return;
      return shade(u * c - v * s, v * c + u * s, Math.sqrt(1 - d));
    },
    colors,
    line
  );
}
/** A limb or a rod from one point to another, as thick as `r0` and `r1`. */
function limb(
  p: Pen,
  [ax, ay, r0]: readonly [number, number, number],
  [bx, by, r1]: readonly [number, number, number],
  colors: Ramp,
  line: string | null = K
) {
  const r = Math.max(r0, r1);
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy || 1;
  mould(
    p,
    Math.min(ax, bx) - r,
    Math.min(ay, by) - r,
    Math.max(ax, bx) + r,
    Math.max(ay, by) + r,
    (x, y) => {
      const u = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)
      );
      const thick = r0 + (r1 - r0) * u;
      const [nx, ny] = [(x - ax - dx * u) / thick, (y - ay - dy * u) / thick];
      const d = nx * nx + ny * ny;
      return d < 1 ? shade(nx, ny, Math.sqrt(1 - d)) : undefined;
    },
    colors,
    line
  );
}
/**
 * A block with round corners and edges that catch the light; `soft` is how wide
 * these edges are, `grain` gives its face stripes along ('x') or down ('y').
 */
export function block(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: Ramp,
  {
    r = 3,
    soft = 2,
    grain,
    line = K,
  }: { r?: number; soft?: number; grain?: 'x' | 'y'; line?: string | null } = {}
) {
  const round = Math.max(r, soft, 0.5);
  mould(
    p,
    x,
    y,
    x + w,
    y + h,
    (px, py) => {
      // How far it is over the inner box that has no edges.
      const edge = (v: number, a: number, b: number) =>
        v < a + round ? v - a - round : v > b - round ? v - b + round : 0;
      const [dx, dy] = [edge(px, x, x + w), edge(py, y, y + h)];
      const far = Math.hypot(dx, dy);
      if (far > round || (r < 1 && (px < x || py < y))) return;
      const over = (far - round + soft) / soft;
      let dark = 0.36 + ((py - y) / h) * 0.16;
      if (over > 0 && far)
        dark = shade(
          (dx / far) * over,
          (dy / far) * over,
          Math.sqrt(Math.max(0, 1 - over * over))
        );
      else if (grain) {
        const [a, b] = grain === 'x' ? [px, py] : [py, px];
        const v = hash(Math.floor(b), Math.floor(a / 9 + hash(b | 0, 3) * 9));
        if (v > 0.72) dark += 0.17;
        else if (v < 0.14) dark -= 0.16;
      }
      return Math.min(0.99, Math.max(0, dark));
    },
    colors,
    line
  );
}
/** A rivet or the head of a screw. */
const rivet = (p: Pen, x: number, y: number, colors: Ramp = IRON) => {
  p.rect(x - 1, y - 1, 3, 3, colors[5]);
  p.rect(x - 1, y - 1, 2, 2, colors[1]);
  p.rect(x - 1, y - 1, 1, 1, colors[0]);
};
/** A glow without steps you would notice, for lamps. */
export const glow = (p: Pen, x: number, y: number, r: number, c: string) => {
  const { g } = p;
  const before = g.globalAlpha;
  for (const [far, much] of [
    [1, 0.1],
    [0.75, 0.12],
    [0.5, 0.18],
  ]) {
    g.globalAlpha = before * much;
    p.disc(x, y, r * far, c);
  }
  g.globalAlpha = before;
};

/* Be the judge */
/** A rubber stamp as tall as he is, with a knob that he stands on. */
export const bigStamp = art(48, 44, 24, 43, (p) => {
  limb(p, [24, 12, 5], [24, 24, 8], OAK);
  lump(p, 24, 6, 13, 6, OAK);
  p.rect(16, 3, 7, 1, OAK[0]);
  block(p, 14, 18, 20, 5, GOLD, { r: 2 });
  block(p, 3, 23, 42, 14, GREEN, { r: 4, soft: 3 });
  for (const x of [8, 40]) rivet(p, x, 30, GOLD);
  // A label with a tick, and the rubber.
  block(p, 14, 26, 20, 8, CLOTH, { r: 1, soft: 1 });
  p.line(20, 30, 22, 32, GREEN[3], 2);
  p.line(23, 32, 28, 27, GREEN[3], 2);
  block(p, 5, 37, 38, 6, RED, { r: 1, soft: 1 });
  p.rect(6, 41, 36, 1, '#7ae08a');
});
/** What it leaves on the paper, as uneven as ink is. */
export const inkMark = art(38, 18, 19, 9, (p) => {
  const c = GREEN[3];
  p.round(0, 0, 38, 18, 4, c);
  p.g.clearRect(2, 2, 34, 14);
  p.round(3, 3, 32, 12, 2, c);
  p.g.clearRect(4, 4, 30, 10);
  p.line(13, 9, 17, 13, c, 3);
  p.line(17, 13, 26, 4, c, 3);
  for (let i = 0; i < 26; i++)
    p.g.clearRect(hash(i, 2) * 38, hash(i, 3) * 18, 1 + (i % 3 ? 0 : 1), 1);
});
/** A sheet that lies on the desk: narrower at the far end. */
export const sheet = art(52, 32, 26, 16, (p) => {
  const row = (y: number, grow: number, c: string) => {
    const half = 20 + (y / 30) * 5 + grow;
    p.rect(26 - half, y, half * 2, 1, c);
  };
  for (let y = 0; y < 32; y++) row(y, y && y < 31 ? 1 : 0, K);
  for (let y = 1; y < 30; y++)
    row(y, 0, y < 3 ? '#ffffff' : y > 27 ? '#d8c4a4' : '#fff4dc');
  for (const y of [6, 26]) p.rect(26 - 19 - y / 8, y, 38 + y / 4, 1, '#b8d0e8');
  p.rect(10, 1, 1, 5, '#f0a0a0');
  // A dog-ear.
  for (let i = 0; i < 6; i++) p.rect(45 - i, 1 + i, 1 + i, 1, '#e4d0b0');
});
/** On its way to a ball: folds that go deeper, and edges that curl in. */
export const crumpled = [
  [22, 13, 0.16, 5],
  [17, 11.5, 0.24, 8],
  [12, 9.5, 0.2, 9],
].map(([rx, ry, rough, folds], n) =>
  art(54, 34, 27, 17, (p) => {
    /** How far out a point is: 1 at the edge, which has corners. */
    const out = (x: number, y: number) => {
      const [u, v] = [(x - 27) / rx, (y - 17) / ry];
      const a = Math.atan2(v, u);
      const box = Math.max(Math.abs(u), Math.abs(v));
      const far = box * (0.8 - n * 0.2) + Math.hypot(u, v) * (0.2 + n * 0.2);
      return (
        far + Math.sin(a * 5 + n * 2) * rough * 0.4 + noise(a * 3, n) * rough
      );
    };
    /** Every fold is a plane with a light of its own. */
    const plane = (x: number, y: number) => {
      let [best, light] = [99, 0];
      for (let i = 0; i < folds; i++) {
        const d = Math.hypot(
          x - 27 - (hash(i, n, 1) - 0.5) * rx * 2,
          (y - 17 - (hash(i, n, 2) - 0.5) * ry * 2) * 1.3
        );
        if (d < best) [best, light] = [d, i];
      }
      return light;
    };
    for (let y = 0; y < 34; y++)
      for (let x = 0; x < 54; x++) {
        const far = out(x + 0.5, y + 0.5);
        if (far > 1.08) continue;
        const i = plane(x, y);
        const crease = plane(x + 1, y) !== i || plane(x, y + 1) !== i;
        const c = ['#ffffff', '#fff4dc', '#ecd8b8', '#d8c4a4'][
          Math.floor(hash(i, n, 3) * 3.99)
        ];
        p.rect(x, y, 1, 1, far > 0.94 ? K : crease ? '#b8a080' : c);
      }
  })
);
/** The same, for one that was no good. */
export const paperBall = art(17, 16, 8.5, 8, (p) => {
  lump(p, 8.5, 8, 7, 6.5, CLOTH);
  p.line(4, 6, 8, 9, CLOTH[4]);
  p.line(8, 9, 12, 5, CLOTH[4]);
  p.line(7, 13, 9, 9, CLOTH[4]);
  p.rect(5, 5, 3, 1, '#ffffff');
  p.rect(9, 10, 3, 1, '#ffffff');
});
/** The model: a screen with ears, and a slot under it where answers come out. */
export const modelHead = art(136, 62, 68, 6, (p) => {
  for (const x of [36, 100]) block(p, x - 5, 1, 10, 8, IRON, { r: 2 });
  for (const side of [0, 1]) {
    const x = side ? 128 : 8;
    limb(p, [side ? 118 : 18, 32, 4], [x, 32, 4], IRON);
    lump(p, x, 32, 6, 10, BLUE);
    p.rect(x - 2, 26, 1, 8, BLUE[0]);
  }
  block(p, 14, 6, 108, 46, CLOTH, { r: 9, soft: 5 });
  block(p, 22, 12, 92, 33, DARK, { r: 6, soft: 2 });
  block(p, 25, 15, 86, 27, ['#1c4a5c', '#17404e', '#123644', '#0f2e3a'], {
    r: 4,
    soft: 1,
  });
  // Light on the glass.
  for (let i = 0; i < 12; i++) p.rect(94 - i, 17 + i, 7, 1, '#23586a');
  block(p, 42, 49, 52, 9, DARK, { r: 3 });
  p.rect(46, 53, 44, 2, '#0c0812');
  for (const x of [20, 116]) rivet(p, x, 47);
});
/** The desk he works on, seen a little from above, with a drawer or two. */
export const desktop = art(284, 52, 142, 3, (p) => {
  for (let y = 0; y < 38; y++) {
    const half = 128 + Math.round(y / 3);
    p.rect(142 - half - 1, y, half * 2 + 2, 1, K);
    if (!y) continue;
    for (let x = 142 - half; x < 142 + half; x++) {
      const n = Math.floor((y - 1) / 9);
      const v = hash(Math.floor(x / 7 + hash(y, 4) * 9), y, 5);
      const seam = (y - 1) % 9 === 8;
      const end = (x + n * 67) % 96 === 0;
      const far = y < 14 ? 1 : 0;
      p.rect(
        x,
        y,
        1,
        1,
        OAK[(end || seam ? 3 : v > 0.86 ? 2 : v < 0.1 ? 0 : 1) + far]
      );
    }
  }
  p.rect(1, 38, 282, 14, K);
  p.rect(2, 38, 280, 2, OAK[0]);
  p.rect(2, 40, 280, 3, OAK[2]);
  p.rect(6, 44, 272, 8, OAK[4]);
  p.rect(6, 43, 272, 1, K);
  for (const x of [22, 106, 190]) {
    block(p, x, 45, 72, 7, OAK, { r: 1, soft: 1, grain: 'x' });
    lump(p, x + 36, 48, 5, 2, GOLD);
  }
});
/** What keeps it in the air, twice. */
export const rotor = art(40, 9, 20, 7, (p) => {
  limb(p, [20, 3, 2], [20, 8, 2], IRON);
  lump(p, 10, 3, 9, 2, BLUE);
  lump(p, 30, 3, 9, 2, BLUE);
  lump(p, 20, 3, 3, 2.5, GOLD);
});

/* Pick and pack */
/** What can be ordered, big enough to tell from across the hall. */
const goodsArt = {
  shirt: (p: Pen) => {
    const c = BLUE;
    limb(p, [5, 7, 3], [2, 11, 2.4], c);
    limb(p, [15, 7, 3], [18, 11, 2.4], c);
    block(p, 5, 4, 10, 14, c, { r: 2, soft: 2 });
    p.rect(8, 4, 4, 2, c[4]);
    p.rect(8, 4, 4, 1, K);
    p.rect(8, 10, 4, 3, '#fff4dc');
    p.rect(6, 15, 8, 1, c[3]);
  },
  mug: (p: Pen) => {
    limb(p, [14, 7, 1.6], [17, 10, 1.6], CLOTH);
    limb(p, [17, 10, 1.6], [14, 14, 1.6], CLOTH);
    block(p, 3, 4, 11, 14, CLOTH, { r: 2, soft: 3 });
    p.rect(4, 4, 9, 2, '#6a3a24');
    p.rect(5, 8, 3, 3, '#e44c44');
    p.rect(9, 8, 3, 3, '#e44c44');
    p.rect(5, 9, 7, 3, '#e44c44');
    p.rect(7, 12, 3, 2, '#e44c44');
  },
  shoe: (p: Pen) => {
    lump(p, 14, 13, 5, 4, GREEN);
    block(p, 2, 5, 9, 12, GREEN, { r: 3, soft: 3 });
    p.rect(9, 10, 6, 6, GREEN[2]);
    p.rect(3, 5, 6, 2, '#184838');
    block(p, 1, 15, 18, 3, CLOTH, { r: 1, soft: 1 });
    for (const x of [9, 11, 13]) p.rect(x, 9 + (x - 9) / 2, 1, 3, '#ffffff');
    p.rect(3, 11, 4, 2, '#ffd75c');
  },
  hat: (p: Pen) => {
    lump(p, 9, 10, 8, 7, GOLD);
    p.rect(1, 11, 17, 1, K);
    p.g.clearRect(0, 12, 18, 8);
    lump(p, 13, 12, 7, 2.4, RED);
    p.rect(8, 3, 3, 2, '#e44c44');
    p.rect(6, 7, 5, 3, '#fff4dc');
  },
};
export type Good = keyof typeof goodsArt;
export const goodsKinds = Object.keys(goodsArt) as Good[];
/** An open crate with iron around it, so that a magnet holds it. */
export const crates = Object.fromEntries(
  goodsKinds.map((kind) => [
    kind,
    art(32, 30, 16, 29, (p) => {
      block(p, 1, 2, 30, 27, WOOD, { r: 1, soft: 2, grain: 'x' });
      for (const y of [9, 16, 23]) p.rect(2, y, 28, 1, WOOD[4]);
      p.round(5, 5, 22, 21, 2, WOOD[4]);
      p.round(6, 6, 20, 20, 2, '#3a2230');
      p.rect(7, 7, 18, 3, '#2a1626');
      p.at(6, 6, () => goodsArt[kind](p));
      // Straw at the bottom, and iron along the top and the sides.
      for (let x = 7; x < 25; x += 2)
        p.rect(x, 23 + (x % 3), 2, 2, x % 4 ? WOOD[0] : WOOD[1]);
      block(p, 0.5, 1, 31, 4, IRON, { r: 1, soft: 1 });
      for (const x of [1, 27])
        for (const y of [5, 23]) {
          p.rect(x, y, 4, 5, IRON[2]);
          p.rect(x, y, 4, 1, IRON[1]);
          p.rect(x, y + 5 * (y < 9 ? 1 : 0) - (y < 9 ? 0 : 1), 4, 1, K);
          p.rect(x + 1, y + 2, 2, 1, '#ffffff');
        }
    }),
  ])
) as Record<Good, ReturnType<typeof art>>;
/** The same without a crate, for a sign. */
export const goodsAlone = Object.fromEntries(
  goodsKinds.map((kind) => [kind, art(20, 20, 10, 10, goodsArt[kind])])
) as Record<Good, ReturnType<typeof art>>;

const tyre = art(19, 19, 9.5, 9.5, (p) => {
  lump(p, 9.5, 9.5, 8.5, 8.5, DARK);
  lump(p, 9.5, 9.5, 5, 5, IRON);
  lump(p, 9.5, 9.5, 2, 2, GOLD);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28;
    p.rect(9 + Math.cos(a) * 3.6, 9 + Math.sin(a) * 3.6, 1, 1, K);
  }
});
/** The back of a small truck: a bed that is open at the top. */
const truckBack = art(48, 34, 24, 33, (p) => {
  block(p, 0, 0, 48, 6, DARK, { r: 1 });
  p.rect(2, 4, 44, 22, '#2a2230');
  p.rect(2, 4, 44, 2, '#1c1622');
});
const truckFronts = [RED, BLUE, GREEN, GOLD].map((paint) =>
  art(86, 60, 24, 59, (p) => {
    // Bed, cab with a window and a door, a snout, and a bumper.
    block(p, 0, 34, 48, 16, paint, { r: 2, soft: 2 });
    for (const x of [8, 18, 28, 38]) p.rect(x, 37, 1, 10, paint[4]);
    p.rect(1, 35, 46, 1, paint[0]);
    block(p, 46, 14, 26, 36, paint, { r: 6, soft: 4 });
    block(p, 53, 19, 16, 13, BLUE, { r: 3, soft: 1 });
    p.rect(55, 21, 5, 2, '#ffffff');
    p.rect(55, 23, 2, 3, '#ffffff');
    p.rect(50, 34, 1, 13, paint[4]);
    p.rect(66, 34, 1, 13, paint[4]);
    p.rect(52, 36, 5, 2, K);
    p.rect(52, 36, 4, 1, GOLD[1]);
    block(p, 68, 32, 15, 18, paint, { r: 5, soft: 4 });
    lump(p, 80, 39, 3, 3.5, GOLD);
    block(p, 0, 49, 84, 5, IRON, { r: 2, soft: 2 });
    p.rect(4, 41, 3, 4, '#ff6a5c');
  })
);
/**
 * A truck with the middle of its bed at x, on the ground at y. `press` is how
 * far its load pushes it down; `inside` is what lies in the bed.
 */
export function truck(
  p: Pen,
  x: number,
  y: number,
  paint: number,
  press: number,
  load: () => void
) {
  truckBack(p, x, y - 13 + press);
  p.at(0, press, load);
  truckFronts[paint % truckFronts.length](p, x, y - 3 + press);
  for (const dx of [-11, 45]) tyre(p, x + dx, y - 9, x / 9);
}
/** The front of a scanner that a belt goes through from the side. */
export const tunnel = art(38, 70, 19, 69, (p) => {
  block(p, 3, 6, 32, 58, ramp('#3f8a86'), { r: 3, soft: 4 });
  // A roof that stands out, with a lamp on it.
  block(p, 14, 0, 10, 6, RED, { r: 3 });
  block(p, 0, 4, 38, 8, GOLD, { r: 3, soft: 2 });
  // What it reads: a label, under a red beam.
  block(p, 7, 17, 24, 22, DARK, { r: 3 });
  p.rect(10, 20, 18, 16, '#12262c');
  p.rect(12, 22, 14, 12, '#fff4dc');
  for (const [x, w] of [
    [13, 1],
    [15, 2],
    [18, 1],
    [20, 1],
    [22, 2],
  ])
    p.rect(x, 23, w, 10, K);
  p.rect(9, 28, 20, 1, '#ff5a4a');
  p.rect(9, 29, 20, 1, '#ff9a8a');
  for (let i = 0; i < 3; i++) {
    p.rect(9, 45 + i * 4, 20, 2, '#1c4248');
    p.rect(9, 47 + i * 4, 20, 1, '#7ac0b8');
  }
  for (const x of [5, 30]) for (const y of [15, 42]) rivet(p, x, y);
  // Tape along its foot.
  block(p, 1, 59, 36, 11, IRON, { r: 2 });
  for (let x = 3; x < 35; x++)
    for (let y = 62; y < 67; y++)
      p.rect(x, y, 1, 1, (x + y) % 8 < 4 ? '#ffc93d' : '#2a2434');
});
/** One piece of a belt on rollers, 24 wide, that can be put in a row. */
export const beltPart = art(24, 16, 0, 0, (p) => {
  p.rect(0, 0, 24, 16, K);
  p.rect(0, 1, 24, 4, DARK[2]);
  p.rect(0, 1, 24, 1, DARK[1]);
  p.rect(0, 12, 24, 3, DARK[3]);
  p.rect(0, 12, 24, 1, DARK[2]);
});
export const beltWheel = art(11, 11, 5.5, 5.5, (p) => {
  lump(p, 5.5, 5.5, 4.5, 4.5, IRON);
  lump(p, 5.5, 5.5, 1.5, 1.5, DARK);
  p.rect(5, 1, 1, 2, IRON[4]);
  p.rect(5, 8, 1, 2, IRON[4]);
});
export const beltLeg = art(14, 20, 7, 0, (p) => {
  limb(p, [7, 2, 3], [7, 17, 3], IRON);
  block(p, 1, 15, 12, 4, IRON, { r: 1 });
});
/** The crane's cab: he stands in it, so its window is open. */
export const craneBack = art(44, 34, 22, 33, (p) => {
  block(p, 4, 2, 36, 30, DARK, { r: 4 });
  p.rect(7, 6, 30, 24, '#3a3248');
});
export const craneFront = art(52, 48, 26, 40, (p) => {
  block(p, 2, 1, 48, 8, GOLD, { r: 3, soft: 3 });
  for (const x of [6, 42]) block(p, x, 8, 4, 18, GOLD, { r: 1 });
  block(p, 4, 24, 44, 15, GOLD, { r: 3, soft: 2 });
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 5; k++) p.rect(10 + i * 6 - k + 2, 33 + k, 3, 1, K);
  p.rect(8, 27, 14, 3, GOLD[3]);
  block(p, 14, 38, 24, 7, IRON, { r: 2 });
});
/** Rail along the ceiling, 24 to a piece. */
export const railPart = art(24, 9, 0, 0, (p) => {
  p.rect(0, 0, 24, 9, K);
  p.rect(0, 1, 24, 2, IRON[1]);
  p.rect(0, 3, 24, 3, IRON[3]);
  p.rect(0, 6, 24, 2, IRON[2]);
  p.rect(0, 7, 24, 1, IRON[4]);
  rivet(p, 6, 4);
  rivet(p, 18, 4);
});
/** A speech bubble with its tip at (x, y) below. */
export const bubble = art(34, 38, 17, 37, (p) => {
  block(p, 1, 1, 32, 28, CLOTH, { r: 7, soft: 3 });
  for (let i = 0; i < 7; i++) {
    p.rect(11 + i, 28 + i, 13 - i * 2, 1, K);
    if (i < 6) p.rect(12 + i, 28 + i, 11 - i * 2, 1, CLOTH[2]);
  }
});

/* Connect everyone */
export const TILE = 28;
/** The plate a pipe is screwed on. */
export const pipePlate = art(TILE, TILE, 14, 14, (p) => {
  block(
    p,
    0,
    0,
    27,
    27,
    ['#2c6672', '#1f505c', '#1a4550', '#153a46', '#102e38'],
    {
      r: 3,
      soft: 1,
      line: null,
    }
  );
  for (const x of [3, 23])
    for (const y of [3, 23]) p.rect(x, y, 1, 1, '#3f8a94');
});
const COPPER = ramp('#d08248');
/** Nothing in it yet, so it stands back. */
const DULL = ramp('#7e5648').slice(1);
const WATER: Ramp = ['#ffffff', '#c8fff0', '#8fffe0', '#4fe0c0', '#2fb0a0'];
const ENDS = [
  [13.5, -0.5],
  [27.5, 13.5],
  [13.5, 27.5],
  [-0.5, 13.5],
] as const;
/**
 * A pipe for every set of open sides (up 1, right 2, down 4, left 8), with a
 * window that shows what is in it. Dry and with something in it.
 */
export const pipeArt = Array.from({ length: 16 }, (_, mask) =>
  [false, true].map((full) =>
    art(32, 32, 15.5, 15.5, (p) =>
      p.at(2, 2, () => {
        const metal = full ? COPPER : DULL;
        const open = ENDS.filter((_end, i) => mask & (1 << i));
        const lines = (
          r: number,
          colors: Ramp,
          line: string | null,
          cut = 0
        ) => {
          for (const [x, y] of open)
            limb(
              p,
              [13.5, 13.5, r],
              [x + Math.sign(13.5 - x) * cut, y + Math.sign(13.5 - y) * cut, r],
              colors,
              line
            );
        };
        lines(5.5, metal, K);
        lines(5.5, metal, null);
        lump(p, 13.5, 13.5, 6, 6, metal, null);
        // The window, then a collar at every end.
        lines(2.6, full ? WATER : ['#1c3038', '#14242c'], metal[4], 3);
        for (const [x, y] of open) {
          const flat = Math.abs(x - 13.5) > 1;
          const at = (v: number) => (v < 0 ? 0 : v > 27 ? 24 : v - 7);
          block(p, at(x), at(y), flat ? 3 : 14, flat ? 14 : 3, metal, {
            r: 1,
            soft: 2,
          });
        }
      })
    )
  )
);
/** One who publishes: a face with a horn, on a tank that empties. */
export const publisher = art(40, 58, 20, 29, (p) => {
  limb(p, [18, 8, 4], [18, 20, 4], IRON);
  limb(p, [18, 9, 4], [27, 9, 4], GOLD);
  limb(p, [27, 9, 4], [33, 9, 8], GOLD);
  p.ellipse(35, 9, 3, 7, GOLD[4]);
  block(p, 2, 18, 32, 38, RED, { r: 8, soft: 5 });
  block(p, 32, 30, 7, 15, COPPER, { r: 2 });
  block(p, 9, 38, 18, 14, DARK, { r: 3 });
  for (const x of [7, 29]) for (const y of [36, 52]) rivet(p, x, y, GOLD);
});
/** A mailbox of one who subscribed, its door open or shut. */
export const mailbox = ['#ff8a6a', '#ffd35c', '#6ac0ff'].map((c) =>
  art(42, 30, 21, 15, (p) => {
    const colors = ramp(c);
    block(p, 1, 9, 7, 13, COPPER, { r: 2 });
    block(p, 6, 1, 33, 26, colors, { r: 10, soft: 6 });
    p.rect(8, 25, 29, 1, colors[4]);
    block(p, 12, 17, 21, 6, DARK, { r: 2 });
    p.rect(14, 19, 17, 2, '#0c0812');
  })
);
export const flag = art(9, 16, 2, 14, (p) => {
  limb(p, [2, 14, 1.4], [2, 3, 1.4], IRON);
  block(p, 2, 1, 6, 6, RED, { r: 1, soft: 1 });
});
export const letter = art(13, 10, 6.5, 5, (p) => {
  block(p, 0, 0, 12, 9, CLOTH, { r: 1, soft: 1 });
  for (let i = 0; i < 5; i++) {
    p.rect(1 + i, 1 + i, 1, 1, CLOTH[4]);
    p.rect(10 - i, 1 + i, 1, 1, CLOTH[4]);
  }
  p.rect(5, 5, 2, 2, '#e44c44');
});
/** The wall of pipes, in a frame of copper with feet. */
export const pipeWall = art(212, 134, 106, 0, (p) => {
  for (const x of [22, 178]) block(p, x, 118, 14, 15, COPPER, { r: 2 });
  block(p, 1, 1, 210, 122, COPPER, { r: 8, soft: 4 });
  block(p, 6, 6, 200, 112, ['#164048', '#113640', '#0d2c36', '#0a242c'], {
    r: 4,
    soft: 2,
  });
  for (const x of [4, 207]) for (const y of [30, 62, 94]) rivet(p, x, y);
  for (const y of [4, 119]) for (const x of [40, 106, 172]) rivet(p, x, y);
});

/* Who broke the build? */
const LOG_W = 196;
const BARK = [OAK, ramp('#7a5a4a'), ramp('#8a6a3c')];
/** A log, planed flat on one side so that something can be written on it. */
export const logArt = BARK.map((bark, kind) =>
  art(LOG_W + 4, 22, LOG_W / 2 + 2, 11, (p) => {
    limb(p, [10, 11, 9.4], [LOG_W - 8, 11, 9.4], bark);
    // Bark, in long cracks.
    for (let i = 0; i < 70; i++) {
      const y = 3 + Math.floor(hash(i, kind, 7) * 16);
      p.rect(
        8 + hash(i, kind, 8) * (LOG_W - 24),
        y,
        3 + (i % 5) * 2,
        1,
        bark[4]
      );
    }
    // The flat side has a wavy edge, and the grain of the wood.
    for (let x = 14; x < LOG_W - 12; x++) {
      const a = 4 + (hash(x >> 2, kind) > 0.6 ? 1 : 0);
      const b = 17 - (hash(x >> 2, kind + 5) > 0.6 ? 1 : 0);
      p.rect(x, a - 1, 1, 1, bark[4]);
      p.rect(x, a, 1, b - a, '#f2d6a2');
      p.rect(x, a, 1, 1, '#fff0cc');
      p.rect(x, b, 1, 1, bark[5]);
    }
    for (let i = 0; i < 26; i++)
      p.rect(
        16 + hash(i, kind, 3) * (LOG_W - 60),
        6 + hash(i, kind, 4) * 10,
        8 + (i % 4) * 5,
        1,
        '#e8c68c'
      );
    // Year rings at its end.
    lump(p, LOG_W - 6, 11, 5.5, 9.2, WOOD);
    p.ellipse(LOG_W - 6, 11, 4, 7, '#e8bf80');
    p.ellipse(LOG_W - 6, 11, 3, 5, '#c08848');
    p.ellipse(LOG_W - 6, 11, 2, 3.4, '#f4cf94');
    p.rect(LOG_W - 7, 10, 2, 2, '#9a6636');
  })
);
export const sawBlade = art(31, 31, 15.5, 15.5, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, IRON[1]],
  ] as const)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (let k = 0; k < 5; k++) {
        const r = 10 + k * 1.05;
        const b = a + k * 0.07;
        const w = 5 - k + grow * 1.6;
        p.disc(15.5 + Math.cos(b) * r, 15.5 + Math.sin(b) * r, w / 2 + 0.4, c);
      }
    }
  lump(p, 15.5, 15.5, 11, 11, IRON, null);
  p.disc(15.5, 15.5, 8.5, IRON[2]);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4;
    p.disc(15.5 + Math.cos(a) * 6, 15.5 + Math.sin(a) * 6, 1.6, K);
  }
  lump(p, 15.5, 15.5, 3.6, 3.6, RED);
});
/** What he rides up and down on, with the arm that holds the saw. */
export const sawLift = art(52, 26, 16, 4, (p) => {
  block(p, 0, 4, 34, 7, WOOD, { r: 2, grain: 'x' });
  block(p, 2, 10, 30, 5, IRON, { r: 1, soft: 1 });
  limb(p, [10, 14, 3], [18, 20, 2.5], IRON);
  limb(p, [26, 12, 3], [36, 4, 3], RED);
  block(p, 13, 17, 9, 8, GOLD, { r: 2 });
});
export const sawPost = art(16, 24, 8, 0, (p) => {
  block(p, 2, -4, 12, 32, IRON, { r: 0, soft: 3 });
  for (let y = 2; y < 24; y += 6) p.rect(6, y, 4, 3, K);
  for (let y = 2; y < 24; y += 6) p.rect(6, y, 4, 1, IRON[4]);
});
/** The mill the logs go into, whose lamp turns red when it breaks. */
export const millTop = art(236, 40, 118, 39, (p) => {
  block(p, 2, 6, 232, 32, RED, { r: 6, soft: 4 });
  block(p, 14, 26, 208, 12, DARK, { r: 2 });
  for (let x = 18; x < 218; x += 10) {
    p.rect(x, 31, 8, 7, K);
    p.rect(x + 1, 31, 6, 6, DARK[1]);
    p.rect(x + 1, 31, 1, 6, DARK[0]);
  }
  for (const x of [8, 228]) for (const y of [12, 31]) rivet(p, x, y, GOLD);
  for (const x of [60, 168]) {
    block(p, x, 11, 34, 11, GOLD, { r: 2 });
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 6; k++) p.rect(x + 6 + i * 7 - k, 14 + k, 3, 1, K);
  }
  lump(p, 118, 8, 9, 7, IRON);
});
/** Where they come from: a heap of chips in a trough. */
export const trough = art(224, 32, 112, 31, (p) => {
  for (let i = 0; i < 90; i++) {
    const x = 6 + hash(i, 1, 9) * 210;
    const y = 4 + hash(i, 2, 9) * 9 + Math.abs(x - 112) / 60;
    p.rect(x, y, 6, 4, K);
    p.rect(x + 1, y + 1, 4, 2, WOOD[i % 4]);
  }
  block(p, 1, 11, 222, 20, OAK, { r: 3, soft: 2, grain: 'x' });
  p.rect(3, 20, 218, 1, OAK[5]);
  for (const x of [12, 76, 140, 204]) {
    block(p, x, 10, 9, 21, IRON, { r: 1 });
    rivet(p, x + 4, 15);
    rivet(p, x + 4, 26);
  }
});
/** One link of the chain that pulls them up. */
export const chainLink = art(12, 20, 6, 0, (p) => {
  block(p, 1, 0, 10, 11, IRON, { r: 3, soft: 2 });
  p.rect(4, 3, 4, 5, K);
  block(p, 3, 9, 6, 11, IRON, { r: 2, soft: 2 });
});

/* World height */
export const CUBE = 16;
/** Colours of a block from light to dark, and what its picture is made of. */
const EARTHS = [
  ['stone', ['#a8acb4', '#8e929c', '#787c88', '#646874', '#4e525e']],
  ['dirt', ['#c08a58', '#a87048', '#8e5c3a', '#74482e', '#583624']],
  ['grass', ['#c08a58', '#a87048', '#8e5c3a', '#74482e', '#583624']],
  ['planks', ['#e8c088', '#d0a468', '#b88a50', '#946c3c', '#6e4e2c']],
  ['ore', ['#a8acb4', '#8e929c', '#787c88', '#646874', '#4e525e']],
  ['brick', ['#e0907a', '#c86c58', '#ac5244', '#8a3e36', '#64302c']],
] as const;
export const cubes = EARTHS.map(([name, c], kind) =>
  art(CUBE, CUBE, CUBE / 2, CUBE / 2, (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        // Two by two, like the real thing.
        const v = hash(x >> 1, y >> 1, kind + 20);
        let n = v > 0.78 ? 1 : v < 0.24 ? 3 : 2;
        if (name === 'planks') {
          n = y % 5 === 4 ? 4 : v > 0.8 ? 1 : v < 0.12 ? 3 : 2;
          if (y % 5 < 4 && x === (y < 5 ? 11 : y < 10 ? 4 : 13)) n = 4;
        }
        if (name === 'brick') {
          const row = y >> 2;
          n =
            y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7 ? 0 : v > 0.6 ? 1 : 2;
        }
        p.rect(x, y, 1, 1, c[n]);
      }
    if (name === 'grass')
      for (let x = 0; x < 16; x++) {
        const deep = 4 + Math.floor(hash(x, 1, 3) * 4);
        for (let y = 0; y < deep; y++)
          p.rect(
            x,
            y,
            1,
            1,
            y === 0
              ? '#b4f07c'
              : hash(x >> 1, y, 4) > 0.5
                ? '#74c050'
                : '#5aa440'
          );
      }
    if (name === 'ore')
      for (const [x, y] of [
        [3, 3],
        [10, 4],
        [6, 9],
        [12, 11],
        [2, 12],
      ]) {
        p.rect(x - 1, y - 1, 4, 4, c[4]);
        p.rect(x, y, 3, 2, '#5ce0d8');
        p.rect(x, y, 1, 1, '#e0fffc');
      }
    // Lit from the upper left.
    p.g.globalAlpha = 0.35;
    p.rect(0, 0, 16, 1, '#ffffff');
    p.rect(0, 0, 1, 16, '#ffffff');
    p.rect(0, 15, 16, 1, K);
    p.rect(15, 0, 1, 16, K);
    p.g.globalAlpha = 1;
  })
);
/** A hot-air balloon that is a block as well. */
export const cubeBalloon = art(52, 62, 26, 61, (p) => {
  block(p, 2, 1, 48, 38, CLOTH, { r: 5, soft: 6 });
  for (const x of [8, 24, 40]) {
    block(p, x - 1, 2, 7, 36, RED, { r: 1, soft: 2, line: null });
    p.rect(x, 1, 5, 2, RED[1]);
  }
  p.rect(3, 34, 46, 4, 'rgba(60,20,60,0.25)');
  block(p, 13, 38, 26, 4, GOLD, { r: 1, soft: 1 });
  for (const [a, b] of [
    [15, 18],
    [37, 34],
  ]) {
    p.line(a, 42, b, 50, K, 2);
    p.line(a, 42, b, 50, '#c08848', 1);
  }
  block(p, 13, 49, 26, 11, WOOD, { r: 2, grain: 'x' });
  p.rect(14, 53, 24, 1, WOOD[4]);
});

/* Plan the week */
/** Of one hour in the bookcase, and of a day. */
export const HOUR = 15;
export const DAY = 31;
const COVERS = [
  '#d8694c',
  '#d89c34',
  '#4a94c8',
  '#a868b8',
  '#5ea85c',
  '#d0607c',
  '#3fa08c',
].map(ramp);
/** The back of a book of one, two or three hours, in every colour. */
const books = COVERS.map((colors) =>
  [1, 2, 3].map((h) => {
    const high = h * HOUR - 1;
    return art(30, high + 2, 15, high + 1, (p) => {
      block(p, 1, 1, 28, high, colors, { r: 3, soft: 4 });
      for (const y of h > 1 ? [4, high - 5] : []) {
        p.rect(1, y, 28, 3, GOLD[2]);
        p.rect(1, y, 28, 1, GOLD[0]);
        p.rect(1, y + 3, 28, 1, colors[4]);
      }
      for (const x of h > 1 ? [] : [3, 25]) {
        p.rect(x, 1, 2, high, GOLD[2]);
        p.rect(x, 2, 2, 2, GOLD[0]);
      }
      const y = Math.floor(high / 2) - 4;
      block(p, 5, y, 20, 11, CLOTH, { r: 1, soft: 1, line: colors[4] });
    });
  })
);
/** A course as a book, standing on (x, y). */
export function book(
  p: Pen,
  x: number,
  y: number,
  { h, name, c }: { h: number; name: string; c: number },
  turn = 0,
  wide = 1,
  tall = wide
) {
  books[c][h - 1](p, x, y, turn, wide, tall);
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(turn);
  p.g.scale(wide, tall);
  p.text(name, 0.5, -Math.ceil((h * HOUR - 1) / 2) - 6, '#4a2a30', {
    align: 'center',
  });
  p.g.restore();
}
/** Five days, six hours each, open at the top. */
export const bookcase = art(180, 114, 90, 113, (p) => {
  block(p, 6, 8, 168, 96, ['#4a3038', '#40282f', '#362027', '#2c1a20'], {
    r: 1,
    soft: 2,
    grain: 'y',
  });
  for (let i = 0; i < 6; i++) {
    const x = 90 + (i - 2.5) * DAY;
    block(p, x - 2, 4, 4, 100, OAK, { r: 0, soft: 1, grain: 'y' });
  }
  for (const x of [1, 171]) {
    block(p, x, 6, 8, 98, OAK, { r: 2, soft: 2, grain: 'y' });
    lump(p, x + 4, 5, 5, 5, GOLD);
  }
  block(p, 0, 100, 180, 13, OAK, { r: 2, soft: 2, grain: 'x' });
  for (let i = 0; i < 5; i++)
    block(p, 90 + (i - 2) * DAY - 10, 101, 20, 11, GOLD, { r: 2, soft: 1 });
});
/** A lid over one day; it hangs from its left side. */
export const dayLid = art(DAY + 2, 9, 1, 4, (p) => {
  block(p, 0, 1, DAY - 0.5, 6, OAK, { r: 1, soft: 2, grain: 'x' });
  block(p, 0, 0, 5, 8, GOLD, { r: 1, soft: 1 });
});
/** What the books come up from. */
export const bookBox = art(46, 26, 23, 25, (p) => {
  block(p, 1, 1, 44, 24, WOOD, { r: 2, grain: 'x' });
  for (const y of [8, 16]) p.rect(2, y, 42, 1, WOOD[5]);
  for (const x of [3, 37]) {
    block(p, x, 0, 6, 25, IRON, { r: 1 });
    rivet(p, x + 3, 5);
    rivet(p, x + 3, 20);
  }
});

/* Crunch time */
export const basketball = basketBall(6);
/** The stand of a hoop on wheels: its foot, and one piece of its pole. */
export const hoopFoot = art(46, 40, 20, 39, (p) => {
  block(p, 4, 27, 40, 9, IRON, { r: 3, soft: 3 });
  for (const x of [10, 37]) lump(p, x, 36, 4, 3.5, DARK);
  block(p, 13, 1, 16, 28, RED, { r: 5, soft: 4 });
  for (const y of [9, 18]) p.rect(14, y, 14, 1, RED[4]);
  p.rect(17, 11, 4, 5, '#fff4dc');
  p.rect(18, 12, 2, 3, RED[2]);
});
export const hoopPole = art(10, 12, 5, 0, (p) =>
  block(p, 1, -3, 8, 18, IRON, { r: 0, soft: 3 })
);
/** The board from the side, with the arm that holds it. */
export const hoopBoard = art(34, 60, 3, 40, (p) => {
  limb(p, [8, 14, 3], [24, 30, 4], IRON);
  limb(p, [8, 42, 3], [24, 46, 4], IRON);
  lump(p, 25, 38, 7, 12, IRON);
  block(p, 0, 3, 9, 46, CLOTH, { r: 2, soft: 2 });
  p.rect(1, 23, 2, 15, RED[2]);
  p.rect(1, 23, 1, 15, RED[1]);
  for (const y of [2, 46]) block(p, 0, y, 9, 4, GOLD, { r: 1, soft: 1 });
});
/** Fans behind the boards, dark enough to stay there. */
const FANS = ['#7c3e5c', '#4a5288', '#6c4680', '#805648', '#40686e'];
export const fans = FANS.map((c, i) =>
  [false, true].map((up) =>
    art(30, 42, 15, 26, (p) => {
      const colors = ramp(c).slice(1);
      for (const side of [-1, 1]) {
        const x = 15 + side * 9;
        if (up) {
          limb(p, [x - side, 26, 2.4], [x + side * 2, 11, 2.4], colors);
          lump(p, x + side * 2, 8, 3.6, 4, i % 2 ? GOLD.slice(1) : colors);
        }
        // Ears, horns or feelers.
        if (i % 3 === 0)
          limb(p, [15 + side * 5, 14, 3], [15 + side * 8, 7, 1], colors);
        else if (i % 3 === 1) lump(p, 15 + side * 7, 11, 3.5, 3.5, colors);
        else {
          limb(p, [15 + side * 3, 12, 1], [15 + side * 5, 5, 1], colors);
          lump(p, 15 + side * 5, 4, 2, 2, GOLD.slice(2));
        }
      }
      lump(p, 15, 19, 10, 10, colors);
      block(p, 5, 26, 20, 16, colors, { r: 5, soft: 4 });
      for (const side of [-1, 1]) {
        p.disc(15 + side * 4, 18, 2.6, '#c8b4bc');
        p.rect(14 + side * 4, 17, 2, 2, K);
      }
      if (up) {
        p.ellipse(15, 24, 4, 3, K);
        p.rect(13, 25, 4, 1, '#ff7a68');
      } else p.rect(13, 23, 4, 1, K);
    })
  )
);
/** What they stand behind, 48 to a piece. */
export const boarding = art(48, 26, 0, 0, (p) => {
  block(p, -4, 1, 56, 25, ramp('#5a2c48').slice(1), { r: 0, soft: 3 });
  p.rect(0, 7, 48, 1, '#2e1428');
  p.rect(0, 20, 48, 1, '#2e1428');
  for (const x of [8, 32]) {
    p.disc(x + 4, 14, 4, '#7a3a50');
    p.rect(x + 4, 10, 1, 8, '#4a2038');
    p.rect(x, 14, 8, 1, '#4a2038');
  }
  p.rect(47, 1, 1, 25, '#2e1428');
});
/** A tube that fills up with how hard he throws. */
export const powerTube = art(22, 100, 11, 99, (p) => {
  block(p, 5, 1, 12, 84, IRON, { r: 6, soft: 3 });
  p.round(8, 5, 6, 76, 3, '#241320');
  lump(p, 11, 88, 9.5, 9.5, IRON);
  lump(p, 11, 88, 7, 7, RED);
  p.rect(7, 84, 3, 2, '#ffffff');
  for (let y = 12; y < 76; y += 10) p.rect(14, y, 2, 1, K);
});

/* Dead code */
/** Whoever carries a line of code about: a mouse, running to the left. */
export const miceArt = ['#8f8aa6', '#a87a68', '#c8b8a0'].map((c) =>
  art(30, 22, 17, 21, (p) => {
    const fur = ramp(c);
    limb(p, [22, 14, 1.6], [28, 10, 1], ramp('#d88a94'));
    lump(p, 16, 13, 8, 6.4, fur);
    lump(p, 7, 13, 6, 4.8, fur);
    for (const x of [9, 13]) {
      lump(p, x, 6, 3.6, 4, fur);
      p.disc(x, 6.5, 1.8, '#e89aa4');
    }
    p.rect(1, 12, 2, 2, '#d85a6c');
    p.rect(5, 10, 2, 3, K);
    p.rect(5, 10, 1, 1, '#ffffff');
    p.rect(3, 15, 3, 1, fur[4]);
  })
);
export const mouseFoot = art(7, 5, 3, 1, (p) => {
  block(p, 0.5, 0.5, 5, 3, ramp('#d88a94'), { r: 1, soft: 1 });
});
/** The board it holds up, whose pole starts at the bottom. */
export const codeSign = art(62, 36, 31, 35, (p) => {
  limb(p, [31, 20, 1.6], [31, 33, 1.6], WOOD);
  block(p, 1, 1, 60, 20, WOOD, { r: 3, soft: 2, grain: 'x' });
  block(p, 4, 4, 54, 14, CLOTH, { r: 1, soft: 1, line: WOOD[4] });
  for (const x of [3, 58]) rivet(p, x, 11, IRON);
});
/** A hollow stump: they come out of one and run into another. */
export const stump = art(58, 66, 29, 65, (p) => {
  const bark = ramp('#7a4e54');
  limb(p, [16, 62, 7], [6, 64, 4], bark);
  limb(p, [44, 62, 7], [53, 64, 4], bark);
  block(p, 8, 8, 42, 57, bark, { r: 6, soft: 9, grain: 'y' });
  lump(p, 29, 9, 20, 6.5, WOOD);
  p.ellipse(29, 9, 14, 4, WOOD[3]);
  p.ellipse(29, 9, 12.5, 3.2, WOOD[1]);
  p.ellipse(29, 9, 7, 2, WOOD[3]);
  p.ellipse(29, 9, 5.5, 1.4, WOOD[0]);
  limb(p, [47, 24, 4], [55, 16, 2.6], bark);
  lump(p, 55, 13, 5, 4, GREEN);
  lump(p, 29, 51, 14, 14, bark);
  p.disc(29, 52, 11.5, '#1c0e1c');
  p.rect(18, 52, 23, 13, '#1c0e1c');
  for (const [x, y] of [
    [10, 40],
    [13, 36],
  ]) {
    lump(p, x, y, 5, 2.4, RED);
    p.rect(x - 2, y - 1, 1, 1, '#ffffff');
  }
});

/* Strictly typed */
/** A capsule for a value: glass between two caps. */
export const capsule = art(52, 22, 26, 11, (p) => {
  block(p, 6, 2, 39, 17, CLOTH, { r: 4, soft: 4 });
  p.rect(9, 4, 33, 1, '#ffffff');
  for (const x of [1, 40]) {
    block(p, x, 0.5, 10, 20, GOLD, { r: 4, soft: 4 });
    p.rect(x + 2, 6, 6, 1, GOLD[4]);
    p.rect(x + 2, 14, 6, 1, GOLD[4]);
  }
});
/** The glass they wait in, 24 high to a piece, and a ring around it. */
export const glassTube = art(66, 24, 33, 0, (p) => {
  p.g.globalAlpha = 0.5;
  p.rect(4, 0, 58, 24, '#141a22');
  p.g.globalAlpha = 1;
  for (const [x, w, c] of [
    [2, 1, K],
    [3, 2, '#7a98a8'],
    [5, 1, '#c8e4ec'],
    [60, 2, '#54707e'],
    [62, 1, K],
  ] as const)
    p.rect(x, 0, w, 24, c);
});
export const glassShine = art(66, 24, 33, 0, (p) => {
  p.g.globalAlpha = 0.28;
  p.rect(9, 0, 3, 24, '#ffffff');
  p.rect(14, 0, 1, 24, '#ffffff');
});
export const tubeRing = art(74, 12, 37, 6, (p) => {
  block(p, 1, 1, 72, 9, GOLD, { r: 3, soft: 3 });
  for (const x of [8, 37, 66]) rivet(p, x, 5, GOLD);
});
/** The slide under it, which swings around its top. */
export const slide = art(60, 40, 30, 8, (p) => {
  block(p, 5, 6, 50, 14, IRON, { r: 5, soft: 4 });
  block(p, 7, 14, 46, 21, ramp('#c8a23c'), { r: 3, soft: 5 });
  block(p, 14, 12, 32, 24, DARK, { r: 2, soft: 2 });
  for (let y = 17; y < 32; y += 7) {
    p.rect(17, y, 26, 2, '#231e30');
    p.rect(17, y + 2, 26, 1, DARK[1]);
  }
  block(p, 5, 32, 50, 7, GOLD, { r: 2 });
  for (const x of [10, 50]) rivet(p, x, 12);
});
const TYPES = ['#e8744c', '#4a9ce0', '#62b850'].map(ramp);
/** Chests that eat what is thrown in: the back of the mouth, base and lid. */
export const chests = TYPES.map((c) => ({
  back: art(68, 34, 34, 33, (p) => {
    block(p, 5, 1, 58, 32, ['#5a2038', '#48182e', '#381226', '#280c1c'], {
      r: 5,
      soft: 4,
    });
    lump(p, 34, 28, 17, 7, ramp('#e0607c'));
    p.rect(33, 23, 2, 9, '#a83a58');
  }),
  base: art(76, 38, 38, 37, (p) => {
    for (let x = 10; x < 64; x += 9)
      for (let k = 0; k < 6; k++) {
        p.rect(x + k / 2, 7 - k, 8 - k, 1, k < 5 ? '#fff4dc' : K);
        p.rect(x + k / 2 - 1, 7 - k, 1, 1, K);
      }
    block(p, 2, 7, 72, 30, c, { r: 4, soft: 4, grain: 'x' });
    p.rect(4, 26, 68, 1, c[4]);
    block(p, 2, 6, 72, 6, GOLD, { r: 2 });
    for (const x of [5, 63]) {
      block(p, x, 7, 8, 30, GOLD, { r: 1, soft: 2 });
      rivet(p, x + 4, 17, GOLD);
      rivet(p, x + 4, 31, GOLD);
    }
    block(p, 14, 15, 48, 17, CLOTH, { r: 3, soft: 2 });
  }),
  lid: art(76, 38, 38, 30, (p) => {
    block(p, 2, 2, 72, 28, c, { r: 12, soft: 9, grain: 'x' });
    block(p, 2, 24, 72, 6, GOLD, { r: 2 });
    for (const x of [6, 62]) block(p, x, 4, 8, 22, GOLD, { r: 2, soft: 2 });
    for (let x = 14; x < 60; x += 9)
      for (let k = 0; k < 6; k++) {
        p.rect(x + k / 2, 31 + k, 8 - k, 1, k < 5 ? '#fff4dc' : K);
        p.rect(x + k / 2 - 1, 31 + k, 1, 1, K);
      }
    for (const x of [27, 49]) lump(p, x, 14, 7, 7.5, CLOTH);
  }),
}));

/* What was in it? */
const TOMATO = ramp('#e0483c');
const LEAF = ramp('#4c9a3c');
const CHEESE = ramp('#f8c040');
const PRAWN = ramp('#f88c68');
const OLIVE = ramp('#4a4668');
/** Each topping as it hangs there, and one bit of it on a pizza. */
const FOOD: Record<string, readonly [(p: Pen) => void, (p: Pen) => void]> = {
  tomato: [
    (p) => {
      lump(p, 13, 14, 10, 10, TOMATO);
      p.disc(13, 14, 7.5, '#ffa088');
      p.disc(13, 14, 6.5, '#e0483c');
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257;
        p.disc(13 + Math.cos(a) * 4, 14 + Math.sin(a) * 4, 2, '#ffd0a0');
      }
    },
    (p) => {
      lump(p, 7, 5, 5, 3.4, TOMATO);
      p.rect(5, 4, 2, 1, '#ffd0a0');
      p.rect(8, 5, 2, 1, '#ffd0a0');
    },
  ],
  basil: [
    (p) => {
      limb(p, [13, 20, 1.5], [13, 6, 1.5], LEAF);
      lump(p, 8, 9, 7, 4.4, LEAF, K, 0.5);
      lump(p, 18, 9, 7, 4.4, LEAF, K, -0.5);
      lump(p, 13, 16, 5, 7, LEAF);
      p.rect(13, 11, 1, 9, LEAF[0]);
      p.line(5, 7, 11, 11, LEAF[1]);
      p.line(21, 7, 15, 11, LEAF[1]);
    },
    (p) => {
      lump(p, 7, 5, 5.4, 2.8, LEAF);
      p.rect(4, 5, 6, 1, LEAF[0]);
    },
  ],
  cheese: [
    (p) => {
      for (let y = 0; y < 9; y++) {
        const x = 4 + (8 - y) * 1.5;
        p.rect(x, 4 + y, 23 - x, 1, y ? CHEESE[1] : K);
        p.rect(x - 1, 4 + y, 1, 1, K);
      }
      block(p, 3, 12, 20, 9, CHEESE, { r: 1, soft: 1 });
      for (const [x, y, r] of [
        [8, 16, 2],
        [15, 15, 1.5],
        [19, 18, 1.6],
        [14, 9, 1.5],
      ])
        p.disc(x, y, r, CHEESE[3]);
    },
    (p) => {
      block(p, 3, 2, 8, 5, CHEESE, { r: 1, soft: 1 });
      p.rect(5, 4, 2, 1, CHEESE[3]);
    },
  ],
  egg: [
    (p) => {
      lump(p, 9, 13, 7, 7, CLOTH);
      lump(p, 17, 15, 7, 6.5, CLOTH);
      lump(p, 13, 13, 9, 7, CLOTH, null);
      lump(p, 13, 13, 4.6, 4.6, ramp('#ffa828'));
    },
    (p) => {
      lump(p, 7, 5, 5.6, 3.2, CLOTH);
      p.ellipse(7, 5, 3, 2, '#ffb030');
      p.rect(5, 4, 1, 1, '#fff0a8');
    },
  ],
  olive: [
    (p) => {
      for (const [x, y] of [
        [9, 10],
        [17, 15],
      ]) {
        lump(p, x, y, 7, 6.4, OLIVE);
        p.disc(x + 1, y, 2.6, K);
        p.disc(x + 1, y, 1.8, '#e0483c');
      }
    },
    (p) => {
      lump(p, 7, 5, 4, 3, OLIVE);
      p.ellipse(7, 5, 2, 1, '#e0483c');
    },
  ],
  shrimp: [
    (p) => {
      limb(p, [17, 5, 4], [7, 9, 4.6], PRAWN);
      limb(p, [7, 9, 4.6], [9, 17, 4], PRAWN);
      limb(p, [9, 17, 4], [17, 19, 2.6], PRAWN);
      lump(p, 20, 19, 3, 3.4, TOMATO);
      for (const [a, b, c, d] of [
        [13, 3, 15, 9],
        [5, 13, 11, 12],
        [12, 15, 11, 21],
      ])
        p.line(a, b, c, d, '#ffe0d0');
      p.rect(18, 4, 2, 2, K);
    },
    (p) => {
      limb(p, [9, 3, 1.8], [5, 4, 2], PRAWN);
      limb(p, [5, 4, 2], [9, 7, 1.6], PRAWN);
    },
  ],
  pepper: [
    (p) => {
      lump(p, 13, 13, 10.5, 9.5, GREEN);
      for (const [x, y] of [
        [9, 11],
        [17, 11],
        [13, 16],
      ])
        p.disc(x, y, 4, '#16382c');
      p.disc(13, 13, 2, GREEN[1]);
    },
    (p) => {
      lump(p, 7, 5, 5, 3.4, GREEN);
      p.ellipse(7, 5, 3, 1.4, '#c87838');
    },
  ],
  bacon: [
    (p) => {
      for (let i = 0; i < 22; i++) {
        const y = 9 + Math.round(Math.sin(i * 0.62) * 3);
        p.rect(2 + i, y - 1, 1, 13, K);
        p.rect(2 + i, y, 1, 11, '#b83438');
        p.rect(2 + i, y, 1, 1, '#ff9a88');
        p.rect(2 + i, y + 3, 1, 3, '#ffd0b8');
        p.rect(2 + i, y + 8, 1, 1, '#ffd0b8');
      }
      p.rect(1, 10, 1, 9, K);
      p.rect(24, 10, 1, 9, K);
    },
    (p) => {
      for (let i = 0; i < 10; i++) {
        const y = 3 + (i % 4 < 2 ? 0 : 1);
        p.rect(2 + i, y - 1, 1, 6, K);
        p.rect(2 + i, y, 1, 4, i % 4 ? '#c83a3c' : '#ff9a88');
        p.rect(2 + i, y + 1, 1, 1, '#ffd0b8');
      }
    },
  ],
};
export const foodNames = Object.keys(FOOD);
export const foods = foodNames.map((name) =>
  art(27, 26, 13, 13, FOOD[name][0])
);
export const foodBits = foodNames.map((name) =>
  art(14, 10, 7, 5, FOOD[name][1])
);
/** A pizza with nothing on it yet, on a wooden board. */
export const pizza = art(120, 52, 60, 25, (p) => {
  const crust = ramp('#d89048');
  lump(p, 60, 29, 58, 20, OAK);
  p.ellipse(60, 27, 55, 17, OAK[1]);
  p.ellipse(60, 28, 53, 16, OAK[2]);
  lump(p, 60, 24, 50, 18, crust);
  // The rim is never quite even.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const [x, y] = [60 + Math.cos(a) * 45, 23 + Math.sin(a) * 14.6];
    lump(p, x, y, 6, 3.6 + hash(i, 3), i % 5 ? crust : crust.slice(1), null);
  }
  p.ellipse(60, 23, 41, 12.6, '#b8382c');
  p.ellipse(60, 23, 40, 11.8, '#e0563c');
  p.ellipse(60, 23, 37, 10.6, '#ffd070');
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 30);
    p.ellipse(
      60 + Math.cos(a) * r * 34,
      23 + Math.sin(a) * r * 9.4,
      4,
      1.6,
      i % 3 ? '#ffe49c' : '#f0b048'
    );
  }
});
export const foodHook = art(20, 40, 10, 0, (p) => {
  block(p, 4, 1, 12, 7, IRON, { r: 2 });
  p.rect(9, 8, 2, 14, K);
  p.rect(9, 8, 1, 14, IRON[1]);
  limb(p, [10, 21, 1.2], [6, 24, 1.2], IRON);
  limb(p, [10, 21, 1.2], [14, 24, 1.2], IRON);
});
/** The table, with a cloth over its front. */
export const cafeTable = art(250, 36, 125, 0, (p) => {
  p.rect(6, 0, 238, 1, K);
  block(p, 2, 1, 246, 12, CLOTH, { r: 2, soft: 2 });
  for (let y = 12; y < 31; y++)
    for (let x = 6; x < 244; x++) {
      const [a, b] = [(x >> 3) & 1, ((y - 12) >> 3) & 1];
      const fold = (x % 40) / 40;
      const n = a && b ? 2 : a || b ? 1 : -1;
      p.rect(
        x,
        y,
        1,
        1,
        n < 0
          ? fold > 0.8
            ? CLOTH[2]
            : CLOTH[1]
          : RED[n + (fold > 0.8 ? 1 : 0)]
      );
    }
  p.rect(5, 12, 1, 20, K);
  p.rect(244, 12, 1, 20, K);
  for (let x = 6; x < 244; x += 14) {
    p.ellipse(x + 7, 31, 7, 4, K);
    p.ellipse(x + 7, 30, 6, 4, x % 28 < 14 ? RED[2] : CLOTH[1]);
  }
});
const FUR: Ramp = [
  '#e4b080',
  '#c48656',
  '#a66c42',
  '#885434',
  '#6a3e28',
  '#4e2c20',
];
/** Somebody who is hungry: from the shoulders up, with a napkin on. */
export const bearBody = art(84, 56, 42, 55, (p) => {
  block(p, 8, 12, 68, 50, FUR, { r: 20, soft: 12 });
  for (const side of [-1, 1]) {
    limb(p, [42 + side * 31, 28, 8], [42 + side * 26, 46, 8], FUR);
    lump(p, 42 + side * 24, 49, 8, 6, FUR);
  }
  for (let y = 0; y < 26; y++) {
    const half = 15 - Math.abs(y - 8) * (y < 8 ? 1 : 0.7);
    p.rect(42 - half - 1, 14 + y, half * 2 + 2, 1, K);
    p.rect(42 - half, 14 + y, half * 2, 1, y % 6 < 3 ? '#fff4dc' : '#ff8a7a');
  }
});
export const bearHead = art(72, 58, 36, 50, (p) => {
  for (const side of [-1, 1]) {
    lump(p, 36 + side * 24, 13, 10, 10, FUR);
    p.disc(36 + side * 24, 14, 5, '#e0a080');
  }
  lump(p, 36, 32, 30, 25, FUR);
  lump(p, 36, 41, 17, 12, ramp('#e0b888'));
  lump(p, 36, 33, 6, 4, DARK);
});
/** Where all the toppings come from. */
export const pantry = art(74, 58, 37, 0, (p) => {
  block(p, 1, 1, 72, 54, OAK, { r: 4, soft: 3, grain: 'x' });
  for (const x of [7, 39]) {
    block(p, x, 8, 28, 40, WOOD, { r: 2, soft: 2, grain: 'y' });
    lump(p, x < 20 ? x + 23 : x + 5, 28, 2.6, 2.6, GOLD);
  }
  p.rect(2, 16, 5, 26, '#1c0e1c');
});
/** The hatch at the other end of the rail. */
export const hatch = art(36, 66, 18, 0, (p) => {
  block(p, 1, 1, 34, 62, OAK, { r: 4, soft: 3, grain: 'y' });
  block(p, 5, 7, 26, 44, WOOD, { r: 2, soft: 2, grain: 'y' });
  for (let i = 0; i < 5; i++) {
    p.rect(9, 12 + i * 5, 18, 2, '#5a2c1c');
    p.rect(9, 14 + i * 5, 18, 1, '#e0a060');
  }
  lump(p, 25, 43, 2.6, 2.6, GOLD);
  p.rect(30, 16, 5, 32, '#1c0e1c');
});

/* Accept: anything */
/** Every format a request can come in, and its colour. */
export const FORMATS = [
  ['json', '#f0b030'],
  ['yaml', '#4cb870'],
  ['toml', '#e8685c'],
  ['cbor', '#4a9ce8'],
  ['msg', '#a878e0'],
] as const;
export const WHEEL = 44;
const SLICE = (Math.PI * 2) / FORMATS.length;
/** Its rim, which stays lit from above while the rest turns. */
export const wheelRim = art(98, 98, 49, 49, (p) =>
  lump(p, 49, 49, WHEEL, WHEEL, GOLD)
);
/** The wheel: a field for every format, each with a slot in the rim. */
export const formatWheel = art(98, 98, 49, 49, (p) => {
  const ramps = FORMATS.map(([, c]) => ramp(c));
  for (let y = 5; y < 93; y++)
    for (let x = 5; x < 93; x++) {
      const [dx, dy] = [x + 0.5 - 49, y + 0.5 - 49];
      const far = Math.hypot(dx, dy);
      if (far > 39.5) continue;
      const a = Math.atan2(dy, dx) / SLICE + FORMATS.length + 0.5;
      const n = Math.floor(a) % FORMATS.length;
      const into = Math.abs((a % 1) - 0.5) * SLICE * far;
      const edge = SLICE * far * 0.5 - into;
      const colors = ramps[n];
      p.rect(
        x,
        y,
        1,
        1,
        far > 38.4 || edge < 1.2
          ? K
          : edge < 2.4 || far > 37
            ? colors[3]
            : far > 34.5
              ? colors[1]
              : far < 20
                ? colors[4]
                : (x + y) % 7 === 0 && far > 24
                  ? colors[3]
                  : colors[2]
      );
    }
  // Studs between the fields, and a slot in the middle of each.
  for (let i = 0; i < FORMATS.length; i++) {
    const a = (i + 0.5) * SLICE;
    lump(p, 49 + Math.cos(a) * 41.5, 49 + Math.sin(a) * 41.5, 3.4, 3.4, IRON);
    for (let k = -5; k <= 5; k++) {
      const b = i * SLICE + k * 0.045;
      p.disc(49 + Math.cos(b) * 41, 49 + Math.sin(b) * 41, 2, K);
    }
  }
});
/** The server in its middle, which does not turn. */
export const wheelHub = art(40, 40, 20, 20, (p) => {
  lump(p, 20, 20, 18, 18, IRON);
  lump(p, 20, 20, 14.5, 14.5, ['#2c5a70', '#1c4456', '#143444', '#0f2836']);
});
export const wheelStand = art(110, 34, 55, 33, (p) => {
  for (const side of [-1, 1]) {
    limb(p, [55 + side * 40, 28, 6], [55 + side * 30, 10, 5], BLUE);
    lump(p, 55 + side * 28, 9, 8, 8, IRON);
    lump(p, 55 + side * 28, 9, 3, 3, GOLD);
  }
  block(p, 2, 20, 106, 13, BLUE, { r: 4, soft: 4 });
  for (const x of [10, 100]) rivet(p, x, 26);
  block(p, 38, 22, 34, 8, DARK, { r: 2 });
  for (let i = 0; i < 5; i++)
    p.rect(42 + i * 6, 25, 3, 2, ['#8fe06a', '#ffd75c'][i % 2]);
});
/** A request as a paper plane that flies to the right; the answer is white. */
export const planes = [...FORMATS.map(([, c]) => ramp(c)), CLOTH].map((c) =>
  art(38, 26, 19, 13, (p) => {
    // The far wing, the keel, and the near wing with its fold.
    for (const [grow, over] of [
      [1, K],
      [0, ''],
    ] as const) {
      const at = (x: number, y: number) =>
        [x + Math.sign(x - 18) * grow, y + Math.sign(y - 13) * grow] as const;
      p.poly([at(36, 13), at(4, 2), at(10, 12)], over || c[1]);
      p.poly([at(36, 13), at(8, 11), at(11, 21)], over || c[4]);
      p.poly([at(36, 13), at(1, 13), at(9, 24)], over || c[2]);
    }
    p.line(35, 13, 3, 13, c[0]);
    p.line(33, 12, 6, 3, c[0]);
    p.line(30, 15, 10, 23, c[3]);
  })
);
/** A tag that hangs from it and says what it wants. */
export const planeTags = FORMATS.map(([, c]) =>
  art(36, 18, 18, 1, (p) => {
    block(p, 1, 2, 33, 14, ramp(c), { r: 3, soft: 1 });
    p.rect(4, 5, 27, 8, '#fff4dc');
  })
);

/* Jukebox hero */
const PLUM = ramp('#a03a70');
/** The front of a jukebox, with a round top and a window for the lanes. */
export const jukebox = art(170, 178, 85, 177, (p) => {
  // Shell, chrome and wood follow the same arch.
  const arch = (grow: number, colors: Ramp, line: string | null) =>
    mould(
      p,
      2 - grow,
      2 - grow,
      168 + grow,
      178,
      (x, y) => {
        const r = 58 + grow;
        const [l, t, rt] = [2 - grow, 2 - grow, 168 + grow];
        const dx = x < l + r ? x - l - r : x > rt - r ? x - rt + r : 0;
        const dy = y < t + r ? y - t - r : 0;
        const far = dx && dy ? Math.hypot(dx, dy) : Math.max(Math.abs(dx), -dy);
        if (far > r) return;
        const over = Math.max(0, (far - r + 7) / 7);
        const d = Math.hypot(dx, dy) || 1;
        return over
          ? shade((dx / d) * over, (dy / d) * over, Math.sqrt(1 - over ** 2))
          : 0.44;
      },
      colors,
      line
    );
  arch(0, PLUM, K);
  arch(-9, DARK, K);
  arch(-11, PLUM.slice(2), null);
  arch(-20, GOLD, K);
  arch(-24, ['#241236', '#1c0e2a', '#160a22'], K);
  for (const x of [4, 152]) {
    block(p, x, 158, 14, 18, GOLD, { r: 3 });
    rivet(p, x + 7, 164, GOLD);
  }
});
/** Bubbles go up in these, beside the window. */
export const neon = ['#ff6a9a', '#6ac8ff'].map((c) =>
  art(9, 104, 4.5, 0, (p) => {
    limb(p, [4.5, 5, 3.6], [4.5, 98, 3.6], ramp(c));
    block(p, 0, 96, 9, 7, GOLD, { r: 2 });
  })
);
export const vinyl = art(54, 54, 27, 27, (p) => {
  p.disc(27, 27, 26, K);
  p.disc(27, 27, 25, '#2a2438');
  for (const r of [23, 20, 17, 14]) {
    p.disc(27, 27, r, '#3c3450');
    p.disc(27, 27, r - 1, '#2a2438');
  }
  // Two gleams, one across from the other.
  for (let i = 0; i < 10; i++)
    for (const way of [0, Math.PI]) {
      const a = -2.5 + i * 0.05 + way;
      for (const r of [22, 19, 16])
        p.disc(27 + Math.cos(a) * r, 27 + Math.sin(a) * r, 1, '#8a80a8');
    }
  lump(p, 27, 27, 10, 10, RED);
  p.rect(22, 21, 10, 2, '#fff4dc');
  p.rect(23, 31, 8, 1, '#fff4dc');
  p.disc(27, 27, 2, K);
});
export const toneArm = art(14, 46, 7, 6, (p) => {
  limb(p, [7, 6, 2], [7, 34, 2], IRON);
  lump(p, 7, 6, 5.5, 5.5, GOLD);
  block(p, 3, 33, 8, 11, RED, { r: 2 });
});
/** A pad to dance on, dark and lit. */
export const pads = ['#ff6a8a', '#ffc93d', '#5ab8f8', '#6ad87a'].map((c) =>
  [false, true].map((lit) =>
    art(30, 18, 15, 1, (p) => {
      block(p, 1, 1, 27, 16, lit ? ramp(c) : ramp(c).slice(3), {
        r: 3,
        soft: 2,
      });
      if (lit) p.rect(5, 5, 19, 6, '#ffffff');
    })
  )
);
export const speakerBox = art(46, 66, 23, 65, (p) => {
  block(p, 1, 1, 44, 64, PLUM, { r: 5, soft: 4 });
  block(p, 5, 5, 36, 56, DARK, { r: 3, soft: 1 });
  for (const [x, y] of [
    [8, 8],
    [38, 8],
    [8, 57],
    [38, 57],
  ])
    rivet(p, x, y);
});
export const speakerCone = art(34, 34, 17, 17, (p) => {
  lump(p, 17, 17, 16, 16, IRON);
  lump(p, 17, 17, 13.5, 13.5, DARK);
  p.disc(17, 17, 10.5, DARK[4]);
  lump(p, 17, 17, 9.5, 9.5, DARK.slice(1));
  lump(p, 17, 17, 5, 5, GOLD);
});
/** The board with the name of the tune and how it is going. */
export const tuneSign = art(74, 92, 37, 0, (p) => {
  for (const x of [16, 56]) limb(p, [x, -4, 1.6], [x, 6, 1.6], IRON);
  block(p, 1, 4, 72, 86, PLUM, { r: 6, soft: 4 });
  block(p, 6, 9, 62, 76, ['#2e1a44', '#241236', '#1e0e2e'], { r: 3, soft: 1 });
  for (const [x, y] of [
    [5, 8],
    [69, 8],
    [5, 85],
    [69, 85],
  ])
    lump(p, x, y, 2.4, 2.4, GOLD);
});
