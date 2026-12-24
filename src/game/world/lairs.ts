/*
 * Where the big ones live: their lairs, and the gates in the cave that lead
 * there. Nobody has to go; whoever does gets a heart and a lot of commits.
 */
import { lairs, type Lair, type Place } from './generate.ts';
import { art, fire, K, CREAM } from '../engine/parts.ts';
import {
  both,
  dots,
  limb,
  mould,
  outline,
  oval,
  ramps,
  rivet,
  slab,
  TURN,
  type Point,
  type Ramp,
  type Shape,
} from '../engine/mould.ts';
import { BAYER, hash, T, type Pen } from '../engine/pix.ts';
import { regionById } from './regions.ts';
import { pipe, valve, gauge, pillar } from './scenery.ts';
import type { Region } from './types.ts';

/** The room each gate is in, and what stands over it. */
export const gates: Record<Lair, { room: string; hint: string; hue: string }> =
  {
    bug: { room: 'solace-swe', hint: 'Fight the bug', hue: '#ff6a5a' },
    leak: { room: 'ciena-swe', hint: 'Fight the memory leak', hue: '#5ad8f8' },
    daemon: { room: 'baerscript', hint: 'Fight the daemon', hue: '#ff9a4a' },
  };

/** The way out is by the left wall. */
export const wayBack = (place: Place) => ({
  x: (place.x + 5) * T,
  y: place.floor * T,
});

const base = {
  kind: 'lair' as const,
  line: '',
  square: true,
  gimmick: 'ledge' as const,
  signs: [],
  output: { glyphs: [], color: CREAM },
};

/** The gate or the boss stands here in every scene; ledges hang over these. */
const MID = 304;
const LEDGES = [MID - 168, MID + 168];
const stone: Record<Lair, Ramp> = {
  bug: ['#7a5a72', '#594256', '#413042', '#2f2233', '#211826', '#150f19'],
  leak: ['#5a909c', '#3c6c7c', '#28505f', '#1b3a49', '#122a38', '#0a1a24'],
  daemon: ['#7c5262', '#593a4a', '#402838', '#2d1a29', '#1f111d', '#130a12'],
};

/** A beam under a ledge, on two carved brackets. */
function ledges(p: Pen, ramp: Ramp) {
  for (const x of LEDGES) {
    for (const side of [-1, 1])
      mould(
        p,
        outline([
          [x + side * 50, 184],
          [x + side * 34, 184],
          [x + side * 38, 196],
          [x + side * 46, 206],
          [x + side * 50, 208],
        ]),
        ramp,
        5,
        ramp[5],
        0.4
      );
    mould(p, slab(x - 56, 180, 112, 8, 2), ramp, 4, ramp[5], 0.8);
    for (let k = -3; k <= 3; k++) rivet(p, x + k * 15 - 1, 182, ramp);
  }
}

/** Racks with little lights, and one that something has eaten its way out of. */
function racks(p: Pen, r: () => number) {
  const ramp = stone.bug;
  const { slate, steel } = ramps;
  const wide = 66;
  for (let i = 0; i < 7; i++) {
    const x = MID - 288 + i * 84;
    mould(p, slab(x, 52, wide, 172, 4), ramp, 5, ramp[5]);
    p.round(x + 5, 60, wide - 10, 156, 2, ramp[5]);
    for (let y = 63; y < 212; y += 18) {
      mould(p, slab(x + 7, y, wide - 14, 15, 2), ramp, 3, null, 0.2);
      // Slots for the air, two handles, and lights: mostly red.
      for (let k = 0; k < 7; k++) p.rect(x + 12 + k * 4, y + 5, 2, 6, ramp[5]);
      for (let k = 0; k < 3; k++)
        p.rect(
          x + 43 + k * 5,
          y + 6,
          2,
          2,
          r() < 0.35 ? '#d8544a' : r() < 0.4 ? '#58a868' : ramp[4]
        );
      p.rect(x + 9, y + 4, 1, 7, ramp[0]);
      p.rect(x + wide - 10, y + 4, 1, 7, ramp[0]);
    }
    if (i % 3 !== 1) continue;
    // Sheet metal that is bent outwards around a hole.
    const [cx, cy] = [x + wide / 2, i === 4 ? 108 : 132];
    const rough = (grow: number) =>
      outline(
        Array.from({ length: 13 }, (_, k): Point => {
          const a = (k / 13) * TURN;
          const far = (k % 2 ? 17 : 24) + hash(i, k) * 5 + grow;
          return [cx + Math.cos(a) * far, cy + Math.sin(a) * far * 1.15];
        })
      );
    mould(p, rough(3), slate, 3, ramp[5], -1);
    mould(p, rough(-3), [K, K, K, '#0e0814', '#160c1c', '#1e1228'], 9, K);
    for (let k = 0; k < 5; k++) {
      const [ax, bx] = [cx - 12 + k * 6, cx - 16 + k * 8];
      p.cable(ax, cy - 14, bx, cy + 26 + (k % 3) * 9, 6, K, 3);
      p.cable(
        ax,
        cy - 14,
        bx,
        cy + 26 + (k % 3) * 9,
        6,
        ['#8a3a44', '#3c6a72', '#8a6a3c'][k % 3]
      );
    }
  }
  // A tray full of cables runs over all of them.
  for (let k = 0; k < 5; k++)
    for (let x = -10; x < 650; x += 80)
      p.cable(
        x,
        34 + k * 2,
        x + 80,
        34 + k * 2,
        5 + ((k * 3) % 5),
        ramp[k % 3],
        2
      );
  for (let x = 24; x < 640; x += 80)
    mould(p, slab(x, 28, 7, 18, 2), steel, 3, ramp[5], -2.4);
  // Webs in the corners between them.
  for (const i of [0, 2, 5]) {
    const x = MID - 222 + i * 84;
    for (const [tx, ty] of [
      [18, 0],
      [15, 13],
      [8, 24],
      [0, 34],
    ])
      p.line(x, 54, x + tx, 54 + ty, ramp[1]);
    for (let k = 1; k < 4; k++) {
      p.line(x + k * 5, 54, x + k * 4, 54 + k * 3.6, ramp[1]);
      p.line(x + k * 4, 54 + k * 3.6, x, 54 + k * 9, ramp[1]);
    }
  }
  ledges(p, ramp);
}

/** Tanks with memory in them, all of it in use, and pipes that have had enough. */
function pipes(p: Pen, r: () => number) {
  const ramp = stone.leak;
  const tones = [ramp[5], ramp[3], ramp[0]] as const;
  const { brass } = ramps;
  pipe(p, 0, 48, 640, 13, tones);
  pipe(p, 0, 206, 640, 9, tones);
  for (const x of [52, 220, 388, 556]) {
    pipe(p, x - 7, 40, 180, 14, tones, true);
    for (const y of [74, 150])
      mould(p, slab(x - 11, y, 22, 8, 2), ramp, 4, ramp[5], 0.6);
    valve(p, x, 116, '#8a3c40', '#d88070');
    // Where it leaks: a crack, and a thread of water.
    p.line(x + 3, 160, x + 7, 166, K);
    for (let k = 0; k < 8; k++)
      p.rect(x + 6 + hash(x, k) * 2, 168 + k * 6, 2, 3 + r() * 3, '#3c9cb8');
  }
  for (const [i, x] of [MID - 168, MID, MID + 168, 0, 640].entries()) {
    const half = i === 1 ? 52 : 42;
    const low = i === 1 ? 206 : 172;
    const top = i === 1 ? 66 : 74;
    // Glass between two caps; the cells lie in what has leaked.
    mould(p, slab(x - half, top, half * 2, low - top, 12), ramp, 14, ramp[5]);
    p.round(x - half + 5, top + 14, half * 2 - 10, low - top - 28, 6, ramp[5]);
    const level = top + 26;
    p.round(x - half + 6, level, half * 2 - 12, low - level - 15, 5, '#17455a');
    p.rect(x - half + 6, level, half * 2 - 12, 1, '#4aa4bc');
    for (let y = level + 7; y < low - 26; y += 13)
      for (let k = x - half + 10; k < x + half - 18; k += 14)
        mould(
          p,
          slab(k, y, 11, 10, 2),
          r() < 0.8
            ? ['#8adcec', '#4aa8c0', '#2f86a0', '#22687f', '#184e62', '#103848']
            : ramp,
          3,
          '#0e2e3e'
        );
    for (const k of [0, 1])
      p.rect(
        x - half + 10 + k * 4,
        level + 5,
        2 - k,
        low - level - 32,
        '#7ac4d4'
      );
    for (const y of [top - 3, low - 13]) {
      mould(
        p,
        slab(x - half - 5, y, half * 2 + 10, 15, 4),
        ramp,
        6,
        ramp[5],
        0.7
      );
      for (let k = -3; k <= 3; k++)
        rivet(p, x + k * (half / 3.4) - 1, y + 6, ramp);
    }
    gauge(p, x, top + 4, 0.95);
    mould(p, slab(x - 13, top - 14, 26, 12, 3), brass, 5, ramp[5], -2);
  }
  ledges(p, ramp);
}

/** A pointed arch, as they have them in churches. */
const arch = (x: number, top: number, low: number, half: number): Shape => ({
  x: x - half,
  y: top,
  w: half * 2,
  h: low - top,
  has: (px, py) => {
    if (py < top || py > low || Math.abs(px - x) > half) return false;
    // Two circles, each around the foot of the other side.
    const spring = top + half * 1.73;
    return (
      py > spring || Math.hypot(Math.abs(px - x) + half, py - spring) < half * 2
    );
  },
});

/** Coloured glass in lead, with a fire somewhere behind it. */
function glass(p: Pen, x: number, top: number, low: number, half: number) {
  const ramp = stone.daemon;
  mould(p, arch(x, top - 12, low + 6, half + 10), ramp, 6, ramp[5], 0.3);
  mould(p, arch(x, top - 3, low, half + 3), ramp, 3, ramp[5], -1);
  const hole = arch(x, top, low, half);
  const rose = top + half * 1.25;
  const panes = ['#4a1430', '#64203a', '#3c1644', '#742c34', '#5a1c44'];
  dots(p, x - half, top, half * 2, low - top, (a, b) => {
    const [px, py] = [x - half + a + 0.5, top + b + 0.5];
    if (!hole.has(px, py)) return null;
    const [dx, dy] = [px - x, py - rose];
    const far = Math.hypot(dx, dy);
    const round = half * 0.62;
    // The rose on top, diamonds below; lead between all of it.
    const turn = ((Math.atan2(dy, dx) / TURN) * 8 + 8.5) % 1;
    const petal = Math.floor((Math.atan2(dy, dx) / TURN) * 8 + 8.5) % 8;
    const slant = (v: number) => (((v % 22) + 22) % 22) / 22;
    const [u, v] = [slant(dx + dy * 0.62), slant(dx - dy * 0.62)];
    const lead =
      far < round + 1.5
        ? Math.abs(far - round) < 1.5 ||
          Math.abs(far - round * 0.36) < 0.8 ||
          (far > round * 0.36 && Math.min(turn, 1 - turn) * far < 0.75)
        : Math.min(u, 1 - u) < 0.045 || Math.min(v, 1 - v) < 0.045;
    if (lead) return ramp[5];
    if (far < round * 0.36) return '#d8743c';
    if (far < round) return petal % 2 ? '#8c3034' : '#a84c34';
    const cell =
      Math.floor((dx + dy * 0.62) / 22) * 3 + Math.floor((dx - dy * 0.62) / 22);
    // Warmer towards the bottom, where the fire is.
    const heat = (py - rose) / (low - rose) - Math.abs(dx) / half / 2;
    const grain = BAYER[(b % 4) * 4 + (a % 4)];
    if (heat > 0.62 + grain * 0.3) return '#a84830';
    if (heat > 0.3 + grain * 0.3) return '#7e3030';
    return panes[Math.abs(cell) % panes.length];
  });
  mould(
    p,
    slab(x - half - 14, low + 1, half * 2 + 28, 8, 2),
    ramp,
    4,
    ramp[5],
    0.7
  );
}

/** Candles that never go out, run into one lump of wax. */
function candles(p: Pen, x: number, y: number, tall: readonly number[]) {
  const wax: Ramp = [
    '#e8dcc0',
    '#c4b090',
    '#a08a70',
    '#7a6456',
    '#584442',
    '#3a2a30',
  ];
  mould(p, oval(x, y, tall.length * 4 + 3, 4), wax, 4, stone.daemon[5]);
  tall.forEach((h, i) => {
    const at = x + (i - (tall.length - 1) / 2) * 7;
    mould(p, slab(at - 2.5, y - h, 5, h, 1), wax, 3, stone.daemon[5]);
    p.disc(at, y - h - 4, 2.4, '#c8542c');
    p.rect(at - 1, y - h - 7, 2, 5, '#ffb040');
    p.rect(at - 1, y - h - 4, 2, 2, '#fff0b0');
  });
}

/** Under the terminal: coloured windows, pillars, and candles. */
function shrine(p: Pen) {
  const ramp = stone.daemon;
  glass(p, MID, 52, 182, 44);
  for (const x of LEDGES) glass(p, x, 62, 160, 32);
  // Half of one by either wall: the wall repeats after 640.
  for (const x of [0, 640]) glass(p, x, 62, 160, 32);
  for (const [i, x] of [52, 220, 388, 556].entries()) {
    pillar(p, x, 34, 224, 28, [ramp[4], ramp[3], ramp[1]], i);
    // A little horned skull watches from each of them.
    for (const side of [-1, 1])
      mould(
        p,
        limb([x + side * 6, 88], [x + side * 13, 78], 3, 0.8),
        ramp,
        2,
        ramp[5]
      );
    mould(
      p,
      both(oval(x, 91, 9, 8), slab(x - 5, 94, 10, 9, 2)),
      ramp,
      5,
      ramp[5],
      1
    );
    for (const side of [-1, 1]) p.disc(x + side * 4, 92, 2, ramp[5]);
    for (let k = -1; k <= 1; k++) p.rect(x + k * 3, 99, 1, 4, ramp[5]);
  }
  // Chains, from one pillar to the next.
  for (const x of [52, 220, 388, 556, -116])
    for (let k = 1; k < 24; k++) {
      const u = k / 24;
      const at = [x + u * 168, 40 + Math.sin(u * Math.PI) * 13];
      if (k % 2) {
        p.round(at[0] - 3, at[1] - 2, 7, 5, 2, ramp[5]);
        p.rect(at[0] - 1, at[1], 3, 1, ramp[2]);
      } else p.rect(at[0] - 3, at[1], 7, 2, ramp[2]);
    }
  ledges(p, ramp);
  candles(p, 26, 223, [9, 15, 6]);
  candles(p, 193, 223, [7, 12]);
  candles(p, 247, 223, [14, 8, 11]);
  candles(p, 361, 223, [10, 16, 7]);
  candles(p, 415, 223, [12, 6]);
  candles(p, 584, 223, [8, 14, 10]);
}

const homes: Record<Lair, Region> = {
  bug: {
    ...base,
    id: 'lair-bug',
    name: 'Production',
    rock: ['#1e1420', '#33222f', '#4a3040', '#684454', '#a87888'],
    rockTexture: 'cobble',
    edge: ['#e0584a', '#7a2430'],
    back: ['#160e1a', '#1c1222', '#22162a', '#2a1c32', '#36243e'],
    backTexture: 'cobble',
    dark: [0.86, 0.78, 0.84],
    glow: '#ff8a7a',
    cloth: ['#8a1c2c', CREAM],
    platform: ['#d8a0a8', '#8a5060', '#4a2838'],
    scene: racks,
  },
  leak: {
    ...base,
    id: 'lair-leak',
    name: 'Swap space',
    rock: ['#0e2230', '#1a3a4c', '#28566a', '#3a7688', '#8ac8d0'],
    rockTexture: 'cobble',
    edge: ['#5ad8f8', '#1c6a88'],
    back: ['#0a1a24', '#0e2230', '#132c3c', '#1a384a', '#24485c'],
    backTexture: 'cobble',
    dark: [0.72, 0.82, 0.88],
    glow: '#7ae0ff',
    cloth: ['#1c6a88', CREAM],
    platform: ['#c0f0ff', '#4a9ab8', '#1c5068'],
    scene: pipes,
  },
  daemon: {
    ...base,
    id: 'lair-daemon',
    name: 'Background',
    rock: ['#1c0c16', '#321622', '#4c2230', '#6c3440', '#b07060'],
    rockTexture: 'cobble',
    edge: ['#ffa04a', '#a8402c'],
    back: ['#12080f', '#190b14', '#210f1a', '#2b1420', '#3a1c2a'],
    backTexture: 'cobble',
    dark: [0.86, 0.74, 0.74],
    glow: '#ffa060',
    cloth: ['#4a1c62', CREAM],
    platform: ['#ffc890', '#a85a3c', '#54281f'],
    scene: shrine,
  },
};
for (const lair of lairs) regionById.set(homes[lair].id, homes[lair]);

/** A skull big enough to walk into. */
const skull = art(40, 44, 20, 43, (p) => {
  for (const way of [-1, 1])
    for (let k = 0; k < 14; k++) {
      const x = 20 + way * (13 + Math.sin(k / 7) * 5);
      p.disc(x, 15 - k, 4.4 - k * 0.27, K);
      p.disc(
        x,
        15 - k,
        Math.max(0.7, 3.4 - k * 0.27),
        k % 4 ? '#d8c4a0' : '#a08860'
      );
    }
  p.round(3, 7, 34, 28, 12, K);
  p.round(4, 8, 32, 26, 11, '#c8b898');
  p.round(4, 8, 29, 22, 10, '#ece0c4');
  p.round(9, 10, 12, 3, 1, '#ffffff');
  p.round(6, 28, 28, 16, 3, K);
  p.round(7, 29, 26, 15, 2, '#d8c8a8');
  // The way in is its mouth.
  p.round(11, 27, 18, 17, 6, K);
  for (const x of [12, 16, 20, 24]) {
    p.rect(x, 26, 4, 5, K);
    p.rect(x + 1, 26, 2, 4, '#fff8e8');
  }
  for (const x of [8, 22]) p.round(x, 15, 10, 9, 4, K);
  p.poly(
    [
      [20, 21],
      [23, 26],
      [17, 26],
    ],
    K
  );
  p.line(28, 9, 31, 14, '#8a7a60');
  p.line(31, 14, 29, 17, '#8a7a60');
});
const crown = art(18, 11, 9, 10, (p) => {
  for (const [x, h] of [
    [1, 7],
    [7, 10],
    [13, 7],
  ])
    p.poly(
      [
        [x - 1, 11],
        [x + 5, 11],
        [x + 2, 11 - h],
      ],
      K
    );
  for (const [x, h] of [
    [2, 5],
    [8, 8],
    [14, 5],
  ])
    p.poly(
      [
        [x - 1, 10],
        [x + 3, 10],
        [x + 1, 10 - h],
      ],
      '#ffc93d'
    );
  p.rect(0, 7, 18, 4, K);
  p.rect(1, 8, 16, 2, '#ffc93d');
  p.rect(1, 8, 16, 1, '#fff0a8');
  p.rect(8, 8, 2, 2, '#e23d3d');
});

export function drawGate(
  p: Pen,
  kind: Lair,
  x: number,
  y: number,
  t: number,
  /** 0 to 1: how much it has noticed the hero. */
  near: number,
  /** The way back, or its owner has been beaten. */
  { out, beaten }: { out: boolean; beaten: boolean }
) {
  const { hue } = gates[kind];
  const { g } = p;
  skull(p, x, y);
  // Light swirls in the mouth.
  g.save();
  g.beginPath();
  g.rect(p.snap(x - 8), p.snap(y - 12), 16, 12);
  g.clip();
  for (let i = 0; i < 7; i++) {
    const a = t * (1.4 + near * 2) + (i / 7) * Math.PI * 2;
    const r = 3 + (i % 3) * 2;
    g.globalAlpha = 0.45 + near * 0.4;
    p.disc(x + Math.cos(a) * r, y - 4 + Math.sin(a) * r * 0.7, 2.4, hue);
  }
  g.restore();
  for (const ex of [-7, 7]) {
    if (out || beaten) p.rect(x + ex - 2, y - 24, 4, 2, '#8a7a60');
    else {
      fire(p, x + ex, y - 21, 3 + near, 8 + near * 5, t, ex);
      p.rect(x + ex - 1, y - 25, 2, 2, '#fff4b0');
    }
  }
  if (beaten) crown(p, x + 1, y - 35 - Math.abs(Math.sin(t * 2)) * 1.5, 0.06);
  if (out) {
    const lift = Math.sin(t * 4) * 2;
    for (let k = 0; k < 5; k++) {
      p.rect(x - k - 1, y - 51 + k + lift, k * 2 + 2, 1, K);
      if (k) p.rect(x - k, y - 51 + k + lift, k * 2, 1, CREAM);
    }
    p.rect(x - 3, y - 46 + lift, 6, 7, K);
    p.rect(x - 2, y - 47 + lift, 4, 7, CREAM);
  }
}
