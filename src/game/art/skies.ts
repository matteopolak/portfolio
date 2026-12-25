/*
 * Skies for the minigames, painted once: x from -200 to 440, around again at
 * the ends. What stands on the horizon is here as well.
 */
import {
  both,
  dots,
  hairs,
  limb,
  mould,
  outline,
  oval,
  ragged,
  slab,
  tones,
  without,
  type Ramp,
} from '../engine/mould.ts';
import { art } from '../engine/parts.ts';
import { BAYER, hash, noise, type Pen } from '../engine/pix.ts';

const [LEFT, WIDE] = [-200, 640];
/** Bands of colour that dissolve into each other. */
export const bands = (
  p: Pen,
  top: number,
  bottom: number,
  colors: readonly string[]
) => {
  const last = colors.length - 1;
  dots(p, LEFT, top, WIDE, bottom - top, (x, y) => {
    const at = (y / (bottom - top)) * colors.length - 0.5;
    const i = Math.max(0, Math.floor(at));
    const on = (at - i - 0.5) * 1.7 + 0.5 > BAYER[(y % 4) * 4 + (x % 4)];
    return colors[Math.min(last, i + Number(on))];
  });
};
/** Stars of every size; more of them along a band that goes across. */
const stars = (
  p: Pen,
  many: number,
  [top, high]: readonly [number, number],
  colors: readonly string[]
) => {
  for (let i = 0; i < many; i++) {
    const x = LEFT + Math.floor(hash(i, 1, 81) * WIDE);
    const u = hash(i, 2, 81) ** 1.3;
    const y = Math.floor(
      i % 3
        ? top + u * high
        : top + high * 0.42 - (x - LEFT) * 0.16 + (hash(i, 3, 81) - 0.5) * 46
    );
    if (y > top + high) continue;
    p.rect(x, y, 1, 1, colors[i % colors.length]);
    if (i % 41 === 0) {
      p.rect(x - 1, y, 3, 1, colors[0]);
      p.rect(x, y - 1, 1, 3, colors[0]);
      p.rect(x, y, 1, 1, '#ffffff');
    }
  }
};
/** A bank of cloud with a flat foot, `w` wide, standing on (x, y). */
const bank = (
  p: Pen,
  x: number,
  y: number,
  w: number,
  ramp: Ramp,
  seed: number
) => {
  const h = (i: number, k: number) => hash(i, seed, k);
  const tall = w * 0.34;
  // Heaps of puffs: large ones behind, small ones in front and at the sides.
  const heaps = [0, 1, 2].map((i) => ({
    at: (i - 1) * 0.27 + (h(i, 1) - 0.5) * 0.14,
    high: 0.55 + h(i, 2) * 0.45,
  }));
  const puffs = Array.from({ length: Math.round(w * 0.6) }, (_, i) => {
    const u = h(i, 3) - 0.5;
    const top = Math.max(
      0.16,
      ...heaps.map(({ at, high }) => high * (1 - ((u - at) / 0.24) ** 2))
    );
    const v = top * (1 - h(i, 4) ** 1.6 * 0.9);
    return {
      x: x + u * (w - 12),
      y: y - v * tall,
      r: 3.2 + h(i, 5) * 3 + (1 - Math.abs(u) * 2) * 3.4,
    };
  }).toSorted((a, b) => a.y - b.y);
  const [left, top] = [Math.floor(x - w / 2 - 8), Math.floor(y - tall - 12)];
  dots(p, left, top, Math.ceil(w) + 16, Math.ceil(y - top), (px, py) => {
    const [u, v] = [left + px + 0.5, top + py + 0.5];
    // The one in front wins.
    const one = puffs.findLast((q) => Math.hypot(u - q.x, v - q.y) < q.r);
    const foot = Math.abs(u - x) < w / 2 - 2 && v > y - 3;
    if (!one && !foot) return;
    const [a, b] = one ? [(u - one.x) / one.r, (v - one.y) / one.r] : [0, 0.6];
    const low = 1 - (y - v) / (tall + 6);
    const at =
      1.1 +
      a * 0.7 +
      b * 1.25 +
      low * 2.1 +
      (BAYER[(py % 4) * 4 + (px % 4)] - 0.5);
    return ramp[Math.max(0, Math.min(5, Math.floor(at)))];
  });
  // Its foot frays.
  for (let i = 0; i < w; i += 3)
    if (hash(i, seed, 83) > 0.4)
      p.rect(
        x - w / 2 + i,
        y + Math.floor(hash(i, seed, 84) * 3),
        3 + hash(i, seed, 85) * 8,
        1,
        ramp[4]
      );
};
/** Thin clouds, high up. */
const streaks = (
  p: Pen,
  many: number,
  [top, high]: readonly [number, number],
  [light, dark]: readonly [string, string]
) => {
  for (let i = 0; i < many; i++) {
    const w = 30 + hash(i, 1, 86) * 90;
    const x = LEFT + 4 + hash(i, 2, 86) * (WIDE - w * 1.3 - 8);
    const y = top + hash(i, 3, 86) * high;
    for (let k = 0; k < 5; k++) {
      const long =
        w * (1 - Math.abs(k - 1.6) * 0.24) * (0.7 + hash(i, k, 87) * 0.4);
      p.rect(
        x + hash(i, k, 88) * w * 0.3,
        y + k * 2,
        long,
        1,
        k < 2 ? light : dark
      );
    }
  }
};

/** Falling floor: high above the clouds, in the evening. */
export const paintHeaven = (p: Pen) => {
  bands(p, -260, 160, [
    '#0c0a20',
    '#120f2c',
    '#1a163c',
    '#28204e',
    '#3c2c60',
    '#5c3a6c',
    '#8a4a6c',
    '#b8604f',
  ]);
  stars(p, 260, [-260, 320], ['#fff0d0', '#8a80b8', '#6a609c', '#c8b8e0']);
  streaks(p, 9, [20, 60], ['#9c5878', '#744068']);
  const far: Ramp = [
    '#e08c78',
    '#c87470',
    '#a85e6c',
    '#8e4e68',
    '#744262',
    '#5e385a',
  ];
  const near: Ramp = [
    '#ffd8a4',
    '#f8b088',
    '#e08874',
    '#bc6a6c',
    '#965468',
    '#744462',
  ];
  for (let i = 0; i < 7; i++)
    bank(
      p,
      -154 + i * 90,
      108 + hash(i, 1, 89) * 12,
      76 + hash(i, 2, 89) * 14,
      far,
      i
    );
  for (let i = 0; i < 6; i++)
    bank(
      p,
      -142 + i * 105,
      136 + hash(i, 3, 89) * 10,
      90 + hash(i, 4, 89) * 18,
      near,
      i + 9
    );
};
/** Down to one: a low sun that shines through the haze. */
export const paintDusk = (p: Pen) => {
  bands(p, -260, 130, [
    '#3c2c6c',
    '#58387c',
    '#7c4684',
    '#a45884',
    '#cc7280',
    '#ec947c',
    '#fcb888',
    '#ffdca4',
  ]);
  stars(p, 90, [-260, 170], ['#ffe8d8', '#a884b0', '#c89cb8']);
  // Light that thins out around it.
  dots(p, 60, -70, 232, 200, (x, y) => {
    const far = Math.hypot(x - 116, y - 114);
    if (far < 20 || far > 78) return;
    const glow = (1 - far / 78) ** 1.4 * 1.5;
    const at = BAYER[(y % 4) * 4 + (x % 4)];
    return glow - 0.45 > at
      ? '#ffe4ac'
      : glow > at
        ? 'rgba(255,208,146,0.6)'
        : undefined;
  });
  for (const [r, c] of [
    [22, '#ffd890'],
    [20, '#fff0b8'],
    [16, '#fffbe4'],
  ] as const)
    p.disc(176, 44, r, c);
  streaks(p, 12, [-150, 150], ['#f0a090', '#b46a88']);
  streaks(p, 7, [36, 50], ['#ffe8b8', '#f4a482']);
  // Bars of haze cross the sun.
  for (const [y, w] of [
    [51, 50],
    [57, 40],
    [62, 28],
  ])
    p.rect(176 - w / 2, y, w, 1, '#f8b07c');
};
/** Buy low, sell high: what is behind the towers. */
export const paintTown = (p: Pen) => {
  bands(p, -260, 150, [
    '#1c1a4a',
    '#2a2260',
    '#402c74',
    '#663a84',
    '#98508a',
    '#cc6c84',
    '#f0927a',
    '#ffbc80',
  ]);
  stars(p, 150, [-260, 210], ['#e8dcff', '#a898d8', '#7868b0']);
  streaks(p, 14, [-90, 130], ['#d0708c', '#84488a']);
  const cloud: Ramp = [
    '#ffc890',
    '#f0a084',
    '#d47c84',
    '#a86088',
    '#7c4884',
    '#5c3878',
  ];
  for (let i = 0; i < 6; i++)
    bank(
      p,
      -140 + i * 104,
      12 + hash(i, 1, 90) * 40,
      44 + hash(i, 2, 90) * 34,
      cloud,
      i + 20
    );
};
/** A row of towers: the far ones in the haze, the near ones lit up. */
export const paintTowers = (near: boolean) => (p: Pen) => {
  const wide = near ? 40 : 32;
  const body = tones(near ? '#443070' : '#7a4c90');
  const [on, glow] = near ? ['#ffd98a', '#ff9e5c'] : ['#ffc08a', '#c87c90'];
  const row = Number(near);
  for (let i = 0; i < WIDE / wide; i++) {
    const h = (k: number) => hash(i, row, k + 91);
    const x = Math.floor(LEFT + i * wide + h(0) * 4);
    const w = Math.floor(wide - 7 + h(1) * 4);
    const top = Math.floor((near ? 80 : 40) + h(2) * 44);
    const c = tones(h(3) > 0.5 ? body[2] : near ? '#38305e' : '#6c5096');
    const part = (l: number, t: number, wd: number, hg: number) => {
      p.rect(l, t, wd, hg, c[2]);
      dots(p, l + Math.floor(wd * 0.62), t, Math.ceil(wd * 0.38), hg, (_, y) =>
        (y + _) % 2 || _ > wd * 0.12 ? c[3] : undefined
      );
      p.rect(l, t, 2, hg, c[1]);
      p.rect(l + wd - 1, t, 1, hg, c[4]);
      p.rect(l - 1, t, wd + 2, 2, c[1]);
      p.rect(l - 1, t + 2, wd + 2, 1, c[4]);
    };
    const roof = Math.floor(h(4) * 6);
    // What is on top of it.
    if (roof === 0) {
      part(x + 5, top - 9, w - 10, 9);
      part(x + 9, top - 16, w - 18, 7);
      p.rect(x + w / 2, top - 32, 1, 16, c[1]);
      p.rect(x + w / 2 - 1, top - 26, 3, 1, c[1]);
      p.rect(x + w / 2, top - 33, 1, 2, '#ff6a5a');
    } else if (roof === 1)
      for (let k = 0; k < w / 2; k++) {
        p.rect(x + k, top - k, w - k * 2, 1, c[k % 4 ? 3 : 4]);
        p.rect(x + k, top - k, w / 2 - k, 1, c[k % 4 ? 1 : 2]);
      }
    else if (roof === 2) {
      // A tank for water.
      const l = x + 6;
      for (const k of [1, 9]) p.rect(l + k, top - 5, 1, 5, c[4]);
      part(l, top - 14, 11, 9);
      for (let k = 0; k < 5; k++)
        p.rect(l + k, top - 15 - k, 11 - k * 2, 1, c[3]);
      p.rect(x + w - 8, top - 10, 1, 10, c[1]);
    } else if (roof === 3) {
      p.ellipse(x + w / 2, top, w / 2 - 3, 9, c[3]);
      p.ellipse(x + w / 2 - 2, top, w / 2 - 6, 7, c[1]);
      p.rect(x + w / 2, top - 16, 1, 7, c[1]);
    } else if (roof === 4) {
      part(x + 3, top - 6, 9, 6);
      part(x + w - 11, top - 4, 7, 4);
      p.line(x + w - 8, top - 5, x + w - 4, top - 13, c[1]);
      p.line(x + w - 4, top - 13, x + w - 1, top - 9, c[1]);
    } else {
      // A sign with lights.
      p.rect(x + 5, top - 4, 1, 4, c[4]);
      p.rect(x + w - 6, top - 4, 1, 4, c[4]);
      p.rect(x + 3, top - 11, w - 6, 8, c[4]);
      p.rect(x + 4, top - 10, w - 8, 6, near ? '#d8507c' : '#a05888');
      for (let k = x + 6; k < x + w - 6; k += 3)
        p.rect(k, top - 8, 2, 1 + (k % 2), on);
    }
    part(x, top, w, 172 - top);
    // Windows, in one of four orders; whole floors work late.
    const kind = Math.floor(h(5) * 4);
    for (let y = top + 6; y < 168; y += kind === 1 ? 5 : 7) {
      const late = hash(y, i, 97) > 0.74;
      for (let u = x + 4; u < x + w - 4; u += kind === 2 ? 4 : 6) {
        const lit = hash(u, y, 98 + row) > (late ? 0.2 : 0.7);
        const [ww, hh] = [
          kind === 1 ? 5 : kind === 2 ? 2 : 3,
          kind === 1 ? 2 : kind === 2 ? 5 : 4,
        ];
        if (u + ww > x + w - 3) continue;
        p.rect(u, y, ww, hh, c[4]);
        if (!lit) {
          p.rect(u, y, ww, 1, c[5]);
          continue;
        }
        p.rect(u, y, ww, hh, hash(u, y, 99) > 0.35 ? on : glow);
        p.rect(u, y + hh - 1, ww, 1, glow);
      }
      if (kind === 3) p.rect(x, y + 5, w, 1, c[1]);
    }
  }
  // The streets are in the dark, and so is what is below the picture.
  if (near)
    dots(p, LEFT, 116, WIDE, 44, (x, y) =>
      (y / 40) ** 1.3 > BAYER[(y % 4) * 4 + (x % 4)] ? '#35275e' : undefined
    );
};

/* --- Land that floats by, far away. ----------------------------------------- */

const foliage = (
  p: Pen,
  x: number,
  y: number,
  r: number,
  leaf: Ramp,
  bark: Ramp
) => {
  mould(p, limb([x, y], [x - 1, y - r * 1.6], 2, 1.4), bark, 2, null);
  p.line(x - 1, y - r, x + r * 0.6, y - r * 1.6, bark[3]);
  for (const [dx, dy, k, tone] of [
    [-0.7, -1.5, 0.72, -0.4],
    [0.75, -1.6, 0.7, -0.6],
    [0, -2.2, 0.9, 0.2],
  ])
    mould(
      p,
      ragged(oval(x + dx * r, y + dy * r, r * k * 1.15, r * k), 2, x + dx),
      leaf,
      r * 0.7,
      null,
      tone,
      hairs(2, 1.8)
    );
};
export const isles = [0, 1, 2].map((n) =>
  art(120, 110, 60, 56, (p) => {
    const [grass, soil] = (
      [
        ['#5c88a4', '#5a5080'],
        ['#4c6c94', '#50467a'],
        ['#6c98ac', '#625890'],
      ] as const
    )[n].map(tones);
    const wide = [50, 40, 32][n];
    /** How far down it goes, in points of rock. */
    const deep = (x: number) => {
      const u = (x - 60) / wide;
      return Math.abs(u) >= 1
        ? 0
        : (1 - u * u) ** 0.8 * (22 + n * 3) +
            Math.abs(((x + n * 5) % 14) - 7) * -1.4 +
            noise(x / 5, n, 71) * 5 +
            7;
    };
    mould(
      p,
      {
        x: 60 - wide,
        y: 54,
        w: wide * 2,
        h: 50,
        has: (x, y) => y >= 54 && y < 58 + deep(x),
      },
      soil,
      9,
      null,
      0,
      (x, y) => noise(x / 5 + y / 9, y / 3, 72 + n) * 1.5
    );
    // Layers in the rock, and roots that hang out of it.
    for (let i = 0; i < 12; i++) {
      const x = 60 + (hash(i, n, 73) - 0.5) * wide * 1.5;
      const y = 60 + hash(i, n, 74) * Math.max(0, deep(x) - 8);
      p.rect(x, y, 3 + hash(i, n, 75) * 5, 1, soil[i % 2 ? 4 : 1]);
    }
    for (let i = 0; i < 5; i++) {
      const x = 60 + (hash(i, n, 76) - 0.5) * wide * 1.6;
      const y = 57 + deep(x);
      for (let k = 0; k < 6 + hash(i, n, 77) * 6; k++)
        p.rect(x + Math.sin(k * 0.7 + i) * 1.2, y + k - 2, 1, 1, soil[4]);
    }
    const front = () => {
      mould(
        p,
        {
          x: 60 - wide - 1,
          y: 50,
          w: wide * 2 + 2,
          h: 14,
          has: (x, y) => {
            const u = (x - 60) / (wide + 1);
            return (
              Math.abs(u) < 1 &&
              y >= 55 - Math.sqrt(1 - u * u) * 4 &&
              y < 57 + hash(Math.floor(x / 2), n, 78) ** 2 * 6
            );
          },
        },
        grass,
        4,
        null,
        0.3,
        hairs(2, 1.4)
      );
      for (let i = 0; i < 14; i++) {
        const x = 60 + (hash(i, n, 79) - 0.5) * wide * 1.7;
        p.rect(x, 50 + hash(i, n, 80) * 2, 1, 2, grass[0]);
      }
    };
    if (n === 1) {
      // A keep of two towers.
      const stone = tones('#7c74a8');
      const roof = tones('#a8607c');
      const brick = (x: number, y: number) =>
        y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 3) % 7 === 0 ? -0.7 : 0;
      const tower = (x: number, y: number, w: number) => {
        mould(p, slab(x, y, w, 56 - y, 0), stone, 5, null, 0, brick);
        for (let k = x - 1; k < x + w; k += 4)
          mould(p, slab(k, y - 4, 3, 5, 0), stone, 2, null, 0.5);
        p.rect(x - 1, y, w + 2, 2, stone[1]);
        p.rect(x - 1, y + 2, w + 2, 1, stone[4]);
      };
      tower(66, 32, 15);
      tower(42, 38, 12);
      mould(p, slab(52, 42, 16, 14, 0), stone, 4, null, -0.4, brick);
      p.round(57, 46, 7, 12, 3, stone[5]);
      p.round(58, 47, 5, 12, 2, '#e8a868');
      mould(
        p,
        outline([
          [41, 35],
          [55, 35],
          [48, 18],
        ]),
        roof,
        5,
        null,
        0,
        (_, y) => (y % 3 ? 0.2 : -0.8)
      );
      for (const [x, y] of [
        [71, 38],
        [71, 46],
        [47, 43],
      ]) {
        p.rect(x, y, 3, 5, stone[5]);
        p.rect(x + 1, y + 1, 1, 4, '#ffd98a');
      }
      p.rect(73, 14, 1, 15, stone[1]);
      for (let k = 0; k < 10; k++)
        p.rect(
          74 + k,
          15 + Math.sin(k * 0.8) * 1.2,
          1,
          5,
          roof[k % 5 > 2 ? 3 : 1]
        );
      foliage(p, 32, 54, 7, grass, soil);
      front();
      return;
    }
    const trunk = tones('#6a5480');
    if (n === 0) {
      foliage(p, 38, 53, 10, grass, trunk);
      foliage(p, 80, 53, 8, grass, trunk);
      // A little house between them, with smoke.
      mould(p, slab(53, 42, 15, 13, 0), tones('#9088b0'), 3, null);
      mould(
        p,
        outline([
          [50, 43],
          [71, 43],
          [65, 34],
          [56, 34],
        ]),
        tones('#a8607c'),
        4,
        null
      );
      p.rect(64, 30, 3, 6, '#7c74a8');
      for (let k = 0; k < 4; k++)
        p.disc(66 + k * 2, 27 - k * 4, 1 + k * 0.5, '#8a84b4');
      p.rect(57, 47, 3, 4, '#ffd98a');
      p.rect(63, 47, 3, 8, '#4c4070');
      front();
      // A stream goes over the edge.
      for (let y = 53; y < 96; y++) {
        const u = (y - 53) / 43;
        for (let x = 0; x < 6; x++)
          if (hash(x, y, 70) > u * 0.95)
            p.rect(
              96 + x + Math.min(3, u * 9),
              y,
              1,
              1,
              (x + Math.floor(y / 3)) % 3 ? '#8cb8d4' : '#d4ecf4'
            );
      }
      return;
    }
    foliage(p, 56, 53, 12, grass, trunk);
    // An arch left over from something.
    const ruin = tones('#8c84b4');
    mould(
      p,
      without(
        both(oval(80, 44, 9, 10), slab(71, 44, 18, 12, 0)),
        both(oval(80, 45, 5, 6), slab(75, 45, 10, 14, 0)),
        slab(84, 30, 9, 11, 0)
      ),
      ruin,
      3,
      null
    );
    front();
  })
);
