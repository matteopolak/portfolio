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

/** What stands over each gate. */
export const gates: Record<Lair, { hint: string; hue: string }> = {
  bug: { hint: 'fight the bug', hue: '#ff6a5a' },
  leak: { hint: 'fight the memory leak', hue: '#5ad8f8' },
  daemon: { hint: 'fight the daemon', hue: '#ff9a4a' },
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
const owners: Record<Lair, string> = {
  bug: 'The bug',
  leak: 'The memory leak',
  daemon: 'The daemon',
};
/** The stone of a gate, lighter than what is behind it. */
const carved: Record<Lair, Ramp> = {
  bug: ['#ecc8b4', '#bc8a7e', '#8e6060', '#64404a', '#442b38', '#281a24'],
  leak: ['#c4f0f0', '#84c0ca', '#54909e', '#386678', '#254658', '#152a3a'],
  daemon: ['#f8c49a', '#c88462', '#985646', '#683a38', '#48262c', '#2a141e'],
};

/** The vault around a gate: two chains, two banners, and what is left of others. */
const vault = (lair: Lair) => (p: Pen, r: () => number) => {
  const ramp = stone[lair];
  // Ribs that hold up the roof, and meet over the gate.
  for (const side of [-1, 1]) {
    mould(p, slab(MID + side * 104 - 9, 116, 18, 108, 3), ramp, 6, ramp[5]);
    for (const y of [112, 214])
      mould(p, slab(MID + side * 104 - 13, y, 26, 9, 3), ramp, 4, ramp[5]);
    mould(
      p,
      limb([MID + side * 104, 116], [MID + side * 40, 72], 8, 6),
      ramp,
      5,
      ramp[5]
    );
  }
  // Their colours, torn at the hem.
  const [cloth] = homes[lair].cloth;
  for (const side of [-1, 1]) {
    const x = MID + side * 78 - 11;
    p.rect(x - 3, 108, 28, 4, K);
    p.rect(x - 2, 109, 26, 2, carved[lair][2]);
    for (let i = 0; i < 22; i++) {
      const long = 46 + (Math.abs(i - 11) % 7) * 2 + hash(i, side) * 7;
      p.rect(x + i, 112, 1, long + 1, K);
      p.rect(x + i, 112, 1, long, cloth);
      if (i % 7 > 4) {
        p.g.globalAlpha = 0.35;
        p.rect(x + i, 112, 1, long, K);
        p.g.globalAlpha = 1;
      }
    }
    // A skull on each.
    p.round(x + 5, 122, 12, 10, 4, CREAM);
    p.rect(x + 7, 131, 8, 4, CREAM);
    for (const at of [7, 12]) p.rect(x + at, 126, 3, 3, cloth);
    for (const at of [9, 12]) p.rect(x + at, 132, 1, 3, cloth);
  }
  // Those who came before.
  const bone: Ramp = [
    '#d8ccb0',
    '#b0a088',
    '#867868',
    '#5e524e',
    '#40363a',
    '#2a2228',
  ];
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = MID + side * (62 + r() * 30);
      const y = 222 - r() * 5;
      const a = (r() - 0.5) * 1.6;
      mould(
        p,
        limb([x, y], [x + Math.cos(a) * 9, y + Math.sin(a) * 4], 1.5),
        bone,
        2,
        ramp[5]
      );
    }
};

for (const lair of lairs) {
  const home = homes[lair];
  regionById.set(home.id, home);
  regionById.set(`den-${lair}`, {
    ...home,
    id: `den-${lair}`,
    name: owners[lair],
    line: 'A boss fight, behind this gate',
    scene: vault(lair),
  });
}

/** A door cut into the rock, between two pillars; the hole is 34 by 44. */
const portals = Object.fromEntries(
  lairs.map((lair) => [
    lair,
    art(112, 66, 56, 65, (p) => {
      const ramp = carved[lair];
      const dark = stone[lair];
      // Steps, and what is around the hole.
      mould(p, slab(8, 60, 96, 6, 1), ramp, 3, K, 0.8);
      mould(p, slab(18, 14, 76, 48, 5), dark, 6, K);
      for (const side of [-1, 1]) {
        const x = 56 + side * 29;
        mould(p, slab(x - 7, 14, 14, 46, 3), ramp, 6, K);
        for (const y of [24, 36, 48]) p.rect(x - 6, y, 12, 1, ramp[4]);
        mould(p, slab(x - 10, 7, 20, 9, 3), ramp, 4, K, 0.7);
        mould(p, slab(x - 10, 54, 20, 8, 3), ramp, 4, K, 0.7);
        // A thorn on each.
        mould(p, limb([x, 8], [x + side * 5, -1], 3.4, 0.6), ramp, 2, K);
      }
      p.round(38, 17, 36, 60, 12, K);
      p.round(39, 18, 34, 60, 11, '#0a0610');
      p.rect(38, 62, 36, 4, ramp[2]);
      p.rect(38, 61, 36, 1, K);
      p.rect(38, 62, 36, 1, ramp[0]);
    }),
  ])
) as Record<Lair, ReturnType<typeof art>>;
/** They hang in front of the light. */
const teeth = art(112, 66, 56, 65, (p) => {
  for (let i = 0; i < 5; i++)
    mould(
      p,
      limb(
        [42 + i * 7, 18 + Math.abs(i - 2) * 1.5],
        [42 + i * 7, 26 + (i % 2) * 4],
        2.6,
        0.6
      ),
      ['#fffbe8', '#f0e0b8', '#d0b488', '#a0805c', '#6c5040', '#3c2a2c'],
      2,
      K
    );
});

const FRAMES = 24;
/** From the rock behind it to what is too bright to look at. */
const glare = (hue: string, much: number): Ramp => {
  const mix = (to: string, by: number) =>
    `#${[1, 3, 5]
      .map((i) => {
        const [a, b] = [hue, to].map((c) => parseInt(c.slice(i, i + 2), 16));
        return Math.round((a + (b - a) * by) * much + 10 * (1 - much))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')}`;
  return [
    mix('#ffffff', 0.86),
    mix('#fff0c0', 0.5),
    mix('#ffffff', 0),
    mix('#50103c', 0.45),
    mix('#28082c', 0.74),
    mix('#0c0412', 0.93),
  ];
};
/**
 * A whirl in a doorway `w` wide and `h` high with a round top, `r`: arms of
 * light that turn into a bright eye. One round of all frames moves every arm
 * to where the next one was.
 */
const whirl = (w: number, h: number, r: number, ramp: Ramp, arms: number) => {
  const eye = [w / 2, h * 0.52];
  const way = slab(0, 0, w, h + r, r);
  const frames = Array.from({ length: FRAMES }, (_, n) =>
    art(w, h, w / 2, h, (p) =>
      dots(p, 0, 0, w, h, (x, y) => {
        if (!way.has(x + 0.5, y + 0.5)) return;
        const u = (x + 0.5 - eye[0]) / (w / 2);
        const v = (y + 0.5 - eye[1]) / (h * 0.52);
        const far = Math.hypot(u, v);
        const a = Math.atan2(v, u) + Math.log(far + 0.12) * 2.3;
        const turn = (n / FRAMES) * TURN;
        // Broad arms, and thin threads that lie between them.
        const arm = 0.5 + 0.5 * Math.cos(a * arms - turn);
        const thread = 0.5 + 0.5 * Math.cos(a * arms * 2 - turn * 2 + far * 9);
        const lit =
          arm ** 1.6 * 0.62 * (1.12 - far * 0.5) +
          thread ** 3 * 0.2 +
          Math.max(0, 1 - far / 0.34) * 0.85 -
          Math.max(0, far - 0.82) * 1.1;
        const grain = (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.13;
        const at = Math.floor((1 - lit + grain) * 6);
        return ramp[Math.max(0, Math.min(5, at))];
      })
    )
  );
  return (p: Pen, x: number, y: number, t: number) =>
    frames[((Math.floor(t * FRAMES) % FRAMES) + FRAMES) % FRAMES](p, x, y);
};
type Whirl = ReturnType<typeof whirl>;
const whirls = Object.fromEntries(
  lairs.map((lair) => {
    const { hue } = gates[lair];
    const [calm, wild, spent] = [0.78, 1, 0.4].map((much) => glare(hue, much));
    const size = [34, 44, 11] as const;
    const small = [16, 16, 5] as const;
    return [
      lair,
      {
        door: [calm, wild, spent].map((c) => whirl(...size, c, 3)),
        mouth: [calm, wild, spent].map((c) => whirl(...small, c, 2)),
      },
    ];
  })
) as Record<Lair, { door: Whirl[]; mouth: Whirl[] }>;
/** One of them, livelier with somebody near, and sparks that it draws in. */
function drawWhirl(
  p: Pen,
  [calm, wild, spent]: Whirl[],
  hue: string,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  t: number,
  near: number,
  beaten: boolean
) {
  if (beaten) return spent(p, x, y, t * 0.25);
  const { g } = p;
  calm(p, x, y, t * 0.8);
  if (near > 0.02) {
    const before = g.globalAlpha;
    g.globalAlpha = before * Math.min(1, near);
    wild(p, x, y, t * 0.8);
    g.globalAlpha = before;
  }
  const n = Math.round(w / 3);
  for (let i = 0; i < n; i++) {
    const u = (t * (0.3 + hash(i, 2) * 0.25) + hash(i, 5)) % 1;
    const far = (1 - u) ** 0.8 * 0.92;
    const a = hash(i, 9) * TURN + u * 5;
    const sx = x + Math.cos(a) * far * (w / 2 - 2);
    const sy = y - h * 0.48 + Math.sin(a) * far * (h / 2 - 4);
    const big = w > 20 && i % 3 === 0 && u < 0.6 ? 2 : 1;
    p.rect(sx, sy, big, big, u > 0.45 || i % 2 ? '#fff4dc' : hue);
  }
}

/** The gate in the cave, seen from the front, with its fires. */
function drawPortal(
  p: Pen,
  lair: Lair,
  x: number,
  y: number,
  t: number,
  near: number,
  beaten: boolean
) {
  const { hue } = gates[lair];
  portals[lair](p, x, y);
  const way = { x, y: y - 4, w: 34, h: 44 };
  drawWhirl(p, whirls[lair].door, hue, way, t, near, beaten);
  teeth(p, x, y);
  // Bowls of fire on both sides.
  for (const side of [-1, 1]) {
    const at = x + side * 52;
    if (!beaten) fire(p, at, y - 22, 5 + near, 15 + near * 7, t, side * 3);
    p.rect(at - 2, y - 19, 4, 18, K);
    p.rect(at - 1, y - 19, 1, 18, carved[lair][1]);
    p.rect(at - 6, y - 3, 12, 3, K);
    p.rect(at - 5, y - 2, 10, 1, carved[lair][2]);
    p.round(at - 8, y - 25, 16, 7, 3, K);
    p.round(at - 7, y - 24, 14, 5, 2, carved[lair][2]);
    p.rect(at - 6, y - 24, 12, 1, carved[lair][0]);
  }
}

/** Where the skull sits on the gate. */
const LINTEL = 48;

/** A skull big enough to walk into. */
const skull = art(40, 44, 20, 43, (p) => {
  for (const way of [-1, 1])
    for (const line of [true, false])
      for (let k = 0; k < 14; k++) {
        const x = 20 + way * (13 + Math.sin(k / 7) * 5);
        const r = 4.4 - k * 0.27;
        if (line) p.disc(x, 15 - k, r, K);
        else {
          p.disc(
            x,
            15 - k,
            Math.max(0.7, r - 1),
            k % 4 ? '#b89c74' : '#7c6244'
          );
          if (r > 2) p.rect(x - r / 2, 14 - k, 1, 1, '#f0e0b8');
        }
      }
  p.round(3, 7, 34, 28, 12, K);
  p.round(4, 8, 32, 26, 11, '#c8b898');
  p.round(4, 8, 29, 22, 10, '#ece0c4');
  p.round(9, 10, 12, 3, 1, '#ffffff');
  p.round(6, 28, 28, 16, 3, K);
  p.round(7, 29, 26, 15, 2, '#d8c8a8');
  // The way in is its mouth.
  p.round(11, 27, 18, 17, 6, K);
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
const bite = art(40, 44, 20, 43, (p) => {
  for (const x of [12, 16, 20, 24]) {
    p.rect(x, 26, 4, 5, K);
    p.rect(x + 1, 26, 2, 4, '#fff8e8');
  }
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
  if (!out) {
    drawPortal(p, kind, x, y, t, near, beaten);
    y -= LINTEL;
  }
  skull(p, x, y);
  const mouth = { x, y: y + 1, w: 16, h: 16 };
  drawWhirl(p, whirls[kind].mouth, hue, mouth, t + 0.4, near, beaten);
  bite(p, x, y);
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
