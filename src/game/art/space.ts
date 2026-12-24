/*
 * What is up there: the sky that gets darker, stars, and everything the big
 * drill flies past. Things have a height in the world and move slower than
 * it, so they pass by on the way up and again on the way down.
 */
import { dots } from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';

type Tones = readonly [string, string, string, string];

/** Something round, lit from the upper left; `paint` picks the tones. */
const globe = (
  r: number,
  paint: (x: number, y: number) => Tones,
  more?: (p: Pen) => void
) =>
  art(r * 2 + 2, r * 2 + 2, r + 1, r + 1, (p) => {
    dots(p, 1, 1, r * 2, r * 2, (px, py) => {
      const [x, y] = [px - r, py - r];
      const half = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
      if (x < -half || x >= half) return;
      const lit =
        (x * 0.65 + y * 0.75) / r +
        noise(x / 7 + 50, y / 7 + 50, 3) * 0.22 +
        ((x + y) & 1 ? 0.04 : -0.04);
      return paint(x, y)[lit < -0.5 ? 0 : lit < 0.15 ? 1 : lit < 0.6 ? 2 : 3];
    });
    more?.(p);
  });

const earth = globe(58, (x, y) => {
  if (noise(x / 26 + 9, y / 7 + 9, 14) > 0.32)
    return ['#ffffff', '#dfeaf8', '#8fa4c8', '#3a4a78'];
  return noise(x / 21 + 9, y / 17 + 9, 8) > 0.1
    ? ['#a8e08a', '#5eaa62', '#35704e', '#1c3a3e']
    : ['#8ad0f0', '#4a92d0', '#2c5c9c', '#182c5a'];
});
const crater = (x: number, y: number) => {
  for (let i = 0; i < 11; i++) {
    const a = hash(i, 41) * 7;
    const far = hash(i, 42) * 30;
    const d = Math.hypot(x - Math.cos(a) * far, y - Math.sin(a) * far);
    const r = 3 + hash(i, 43) * 5;
    if (d < r) return d > r - 1.6 && x + y > 0 ? 2 : 1;
  }
  return 0;
};
const moon = globe(
  32,
  (x, y) =>
    (
      [
        ['#ffffff', '#d8d4e4', '#9a94b4', '#4a4468'],
        ['#d8d4e4', '#a8a2c0', '#736c94', '#3a3458'],
        ['#ffffff', '#f0ecf8', '#a8a2c0', '#4a4468'],
      ] as const
    )[crater(x, y)]
);
const red = globe(26, (x, y) =>
  y < -20 + noise(x / 5 + 9, 3, 2) * 3
    ? ['#ffffff', '#ffe8dc', '#d8a8a0', '#7a4a5a']
    : noise(x / 15 + 9, y / 5 + 9, 5) > 0.12
      ? ['#e88858', '#b8543c', '#7e3436', '#421c30']
      : ['#ffb078', '#e0784c', '#a4483c', '#5a2434']
);
const giant = globe(74, (x, y) => {
  const spot = Math.hypot((x - 18) / 17, (y - 22) / 9);
  if (spot < 1) return ['#ffc8a0', '#f07c58', '#b84a4a', '#5e2844'];
  const band = Math.floor(
    y / 11 + 40 + noise(x / 19 + 9, y / 6 + 9, 7) * 0.9 + (spot < 1.5 ? 0.5 : 0)
  );
  return (
    [
      ['#fff0d0', '#ecc79a', '#a8806c', '#4c3450'],
      ['#ffe0b0', '#d89c6c', '#94604e', '#442a48'],
      ['#fff8e8', '#f4dcb8', '#b09080', '#544060'],
    ] as const
  )[band % 3];
});
const ice = globe(20, (_, y) =>
  Math.floor(y / 6 + 20) % 3
    ? ['#d8fff8', '#7ed8dc', '#4690b0', '#24406e']
    : ['#f0ffff', '#a4ecec', '#5caac4', '#2c4c7c']
);
const body = globe(24, (_, y) =>
  Math.floor((y + 60) / 7) % 2
    ? ['#ffe0bc', '#f0a878', '#b0686a', '#543050']
    : ['#ffd0a4', '#e08c68', '#985460', '#482a4a']
);
const ringed = art(120, 60, 60, 30, (p) => {
  const ring = (front: boolean) => {
    for (let y = -12; y < 12; y++)
      for (let x = -58; x < 58; x++) {
        const d = Math.hypot(x / 58, (y + 0.5) / 12);
        if (y >= 0 !== front || d > 1 || d < 0.62 || (d > 0.8 && d < 0.85))
          continue;
        // The ball throws its shadow on it.
        const shade = !front && x > 6 && x < 32;
        const c = d > 0.92 ? '#c89a78' : d > 0.72 ? '#ffe8c0' : '#a8785c';
        p.rect(60 + x, 30 + y, 1, 1, shade ? '#4a3048' : c);
      }
  };
  ring(false);
  body(p, 60, 30);
  ring(true);
});
const spiral = art(110, 64, 55, 32, (p) => {
  for (let i = 0; i < 900; i++) {
    const u = hash(i, 51) ** 0.8;
    const a = u * 5.5 + (i % 2) * Math.PI + (hash(i, 52) - 0.5) * 0.9;
    const r = 4 + u * 48;
    const c =
      u < 0.16
        ? '#fff8dc'
        : u < 0.35
          ? '#ffc8b8'
          : hash(i, 53) > 0.6
            ? '#b48cf0'
            : u < 0.7
              ? '#7a6ad0'
              : '#4a4a9c';
    p.rect(55 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.52, 1, 1, c);
  }
  p.ellipse(55, 32, 8, 5, '#ffd8b0');
  p.ellipse(55, 32, 5, 3, '#ffffff');
});
const station = art(112, 60, 56, 30, (p) => {
  // A truss with wings, and round rooms across it.
  for (const s of [-1, 1])
    for (const n of [22, 42]) {
      p.rect(56 + s * n - 8, 2, 16, 24, K);
      p.rect(56 + s * n - 8, 34, 16, 24, K);
      for (const y of [3, 35])
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 3; c++)
            p.rect(
              56 + s * n - 7 + c * 5,
              y + r * 4.5,
              4,
              3.5,
              (r + c) % 3 ? '#3a62b0' : '#5a8ad8'
            );
    }
  p.rect(2, 27, 108, 6, K);
  p.rect(3, 28, 106, 2, '#c8d0e0');
  p.rect(3, 30, 106, 2, '#7c86a0');
  p.round(45, 12, 22, 36, 6, K);
  p.round(46, 13, 20, 34, 5, '#8e98b0');
  p.round(47, 13, 13, 34, 5, '#dde2ee');
  p.rect(48, 14, 4, 31, '#ffffff');
  for (const y of [20, 29, 38]) {
    p.disc(57, y, 3, K);
    p.disc(57, y, 2, '#ffd870');
  }
});
const rock = [0, 1, 2].map((n) =>
  art(30, 30, 15, 15, (p) => {
    for (let y = -14; y < 14; y++)
      for (let x = -14; x < 14; x++) {
        const a = Math.atan2(y, x);
        const r =
          9 + noise(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 9, n) * 6;
        const d = Math.hypot(x, y);
        if (d > r) continue;
        const lit = (x + y) / 12 + noise(x / 3 + 9, y / 3 + 9, n) * 0.5;
        p.rect(
          15 + x,
          15 + y,
          1,
          1,
          d > r - 1
            ? K
            : lit < -0.6
              ? '#b0a0a4'
              : lit < 0.3
                ? '#7c6c78'
                : '#4c4054'
        );
      }
  })
);
/** Someone looks out, and waves. */
const saucer = art(60, 34, 30, 17, (p) => {
  p.disc(30, 13, 11, K);
  p.disc(30, 13, 10, '#3c6a94');
  p.disc(30, 14, 5, '#8ff0a8');
  p.rect(27, 13, 2, 3, K);
  p.rect(32, 13, 2, 3, K);
  p.line(24, 7, 27, 5, '#e8f8ff');
  p.ellipse(30, 21, 28, 8, K);
  p.ellipse(30, 21, 27, 7, '#66708c');
  p.ellipse(30, 19, 26, 5, '#a4aec6');
  p.ellipse(30, 18, 22, 2.4, '#e8ecf6');
});

type Draw = (p: Pen, x: number, y: number, t: number) => void;
/** How high, where from left to right, how much of the camera's way it goes. */
const things: readonly (readonly [number, number, number, Draw])[] = [
  [-1650, 0.84, 0.3, (p, x, y) => earth(p, x, y)],
  [-2250, 0.1, 0.34, (p, x, y) => moon(p, x, y)],
  [
    -2800,
    0.68,
    0.42,
    (p, x, y, t) => {
      station(p, x, y, -0.3 + Math.sin(t * 0.2) * 0.06);
      if (Math.floor(t * 1.4) % 2) p.rect(x - 1, y - 1, 3, 3, '#ff5a4a');
    },
  ],
  [-3250, 0.94, 0.3, (p, x, y) => red(p, x, y)],
  ...Array.from({ length: 16 }, (_, i): (typeof things)[number] => [
    -3500 - hash(i, 61) * 500,
    hash(i, 62) * 1.1 - 0.05,
    0.5 + hash(i, 63) * 0.35,
    (p, x, y, t) =>
      rock[i % 3](
        p,
        x + Math.sin(t * 0.3 + i) * 5,
        y,
        t * (hash(i, 64) - 0.5) * 1.4 + i,
        i % 4 ? 0.5 + (i % 3) * 0.15 : 1
      ),
  ]),
  [-4250, 0.1, 0.32, (p, x, y) => ringed(p, x, y, -0.35)],
  [
    -4700,
    0.7,
    0.5,
    (p, x, y, t) => {
      const sx = x + Math.sin(t * 0.9) * 34;
      const sy = y + Math.sin(t * 2.1) * 5;
      // An arm goes up now and then.
      const up = Math.max(0, Math.sin(t * 1.1)) * 6;
      p.line(sx + 5, sy - 1, sx + 9, sy - 4 - up, '#8ff0a8', 2);
      saucer(p, sx, sy, Math.cos(t * 0.9) * 0.12);
      for (let k = 0; k < 5; k++)
        p.disc(
          sx - 20 + k * 10,
          sy + 5 - Math.abs(k - 2),
          1.5,
          (Math.floor(t * 6) + k) % 3 ? '#8a5a3c' : '#ffe070'
        );
    },
  ],
  [-5200, 0.92, 0.27, (p, x, y) => giant(p, x, y)],
  [-5880, 0.82, 0.2, (p, x, y) => spiral(p, x, y, 0.3)],
  [-6880, 0.12, 0.22, (p, x, y) => ice(p, x, y)],
];

const bands = [
  [-120, '#26275a'],
  [-280, '#20204e'],
  [-460, '#191841'],
  [-660, '#131134'],
  [-880, '#0e0c28'],
  [-1120, '#0a081e'],
] as const;
const tints = ['#fff4dc', '#cfe4ff', '#ffd8c0'];

export function drawSpace(
  p: Pen,
  camX: number,
  camY: number,
  w: number,
  h: number,
  t: number,
  /** Where the camera would be if he went straight up. */
  mid: number
) {
  if (camY > -40) return;
  for (const [from, c] of bands) {
    const y = from - camY;
    if (y <= 0) continue;
    p.rect(0, 0, w, Math.min(h, y), c);
    // The edge thins out line by line.
    for (const k of [1, 3, 6, 10]) p.rect(0, y + k, w, 1, c);
  }
  // Two layers of stars.
  for (const [k, cell, seed] of [
    [0.1, 44, 21],
    [0.3, 62, 31],
  ]) {
    const far = camY * k;
    const side = (camX - mid) * k;
    const from = Math.floor(far / cell);
    const left = Math.floor(side / cell);
    for (let j = from; j <= from + h / cell + 1; j++)
      for (let i = left; i <= left + w / cell + 1; i++) {
        const n = hash(i, j, seed);
        if (n > 0.78 || j * cell > -120 * k) continue;
        const x = i * cell + hash(i, j, seed + 1) * cell - side;
        const y = j * cell + hash(i, j, seed + 2) * cell - far;
        const beat = Math.sin(t * (1 + n * 3) + n * 40);
        if (beat < -0.6) continue;
        const c = tints[Math.floor(n * 30) % 3];
        p.rect(x, y, 1, 1, c);
        if (n > 0.1 || beat < 0) continue;
        p.rect(x - 1, y, 3, 1, c);
        p.rect(x, y - 1, 1, 3, c);
      }
  }
  for (const [high, side, k, draw] of things) {
    const y = h / 2 + (high - camY - h / 2) * k;
    if (y < -90 || y > h + 90) continue;
    draw(p, side * w - (camX - mid) * k, y, t);
  }
}
