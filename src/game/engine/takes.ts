/*
 * What every sound of the game is made of. The numbers follow how the real
 * things measure: which pitches they have, and how fast those fade. Each is
 * made a few times over, so that no two steps are the same.
 */
import { between, lump, Take, tuned } from './struck.ts';

const deep = (hz: number, ms = 85) =>
  [
    [hz, 0, ms],
    [hz * 1.51, -2, ms * 0.7],
  ] as const;

// --- Things that are struck ---

const boot = () =>
  new Take(0.35)
    .ring(0, lump(9, 150, 520, 50, -1), { v: 0.5, soft: 0.9 })
    .ring(0, deep(75), { v: 0.42, soft: 2.5 })
    .hiss(0, 200, 900, { v: 0.35, up: 0.4, down: 16 })
    .bits(0.012, 10, 60, { v: 0.05, low: 1200, high: 4200 })
    .ring(0.045, lump(5, 220, 620, 26), { v: 0.13, soft: 0.8 })
    .press(1.7);
const turf = () =>
  new Take(0.4)
    .ring(
      0,
      [
        [77, 0, 80],
        [160, -3, 50],
        [225, -3, 42],
        [335, -7, 30],
      ],
      { v: 0.7, soft: 3.2 }
    )
    .hiss(0, 160, 700, { v: 0.4, up: 3, down: 28 })
    .bits(0.004, 44, 150, {
      v: 0.12,
      low: 900,
      high: 4200,
      ring: 3,
      lean: 1.1,
    })
    .hiss(0.01, 700, 3000, { v: 0.1, up: 14, down: 70 })
    .press(1.4);
const moss = () =>
  new Take(0.4)
    .ring(
      0,
      [
        [68, 0, 95],
        [122, -3, 70],
        [190, -7, 45],
      ],
      { v: 0.8, soft: 6 }
    )
    .hiss(0, 120, 480, { v: 0.4, up: 8, down: 50 })
    .bits(0.01, 18, 130, { v: 0.05, low: 700, high: 2400, ring: 3 })
    .press(1.3);
const board = () =>
  new Take(0.4)
    .ring(
      0,
      [
        [142, 0, 95],
        [231, -2, 75],
        [318, -4, 60],
        [505, -8, 45],
        [770, -14, 28],
      ],
      { v: 0.6, soft: 1.1 }
    )
    .ring(0, deep(70, 70), { v: 0.35, soft: 3 })
    .hiss(0, 250, 1200, { v: 0.2, up: 0.4, down: 12 })
    .ring(0.05, lump(4, 200, 600, 30), { v: 0.14, soft: 0.9 })
    .press(1.5);
const plate = () =>
  new Take(0.5)
    .ring(0, deep(72, 90), { v: 0.5, soft: 3 })
    .ring(
      0,
      [
        [205, -3, 130],
        [412, -5, 110],
        [838, -9, 90],
        [1120, -13, 70],
        [2100, -20, 40],
      ],
      { v: 0.4, soft: 0.8, pair: 0.012 }
    )
    .hiss(0, 250, 1500, { v: 0.25, up: 0.4, down: 12 })
    .press(1.5);
const land = () =>
  new Take(0.5)
    .ring(
      0,
      [
        [52, 0, 190],
        [83, -1, 140],
        [127, -5, 90],
      ],
      { v: 1, soft: 3 }
    )
    .add(boot(), 0, 0.6)
    .add(boot(), 0.028, 0.5)
    .bits(0.02, 26, 190, { v: 0.12, low: 900, high: 3600 })
    .press(1.8);
const cloth = () =>
  new Take(0.4)
    .hiss(0, 180, 1300, { v: 0.5, up: 35, down: 110, to: 1.8 })
    .bits(0, 40, 170, { v: 0.07, low: 500, high: 2200, ring: 3, lean: 1 })
    .ring(0, lump(5, 150, 420, 30), { v: 0.2, soft: 1.5 });
/** Rock that breaks, and the pieces that fall. */
const smash = () =>
  new Take(0.95)
    .ring(
      0,
      [
        [48, 0, 260],
        [84, -1, 210],
        [131, -5, 130],
      ],
      { v: 0.9, soft: 3 }
    )
    .hiss(0, 120, 900, { v: 0.7, up: 1.5, down: 60 })
    .ring(0, lump(12, 230, 1700, 48, -3), { v: 0.4, soft: 0.4 })
    .hiss(0.006, 900, 5000, { v: 0.4, up: 0.5, down: 35 })
    .ring(0.055, lump(8, 300, 1500, 40, -3), { v: 0.25, soft: 0.4 })
    .bits(0.05, 70, 480, { v: 0.26, low: 500, high: 3600, ring: 11 })
    .hiss(0.05, 300, 1800, { v: 0.12, up: 20, down: 220 })
    .press(2);
const earth = () =>
  new Take(0.6)
    .ring(
      0,
      [
        [63, 0, 160],
        [101, -2, 120],
        [158, -6, 80],
      ],
      { v: 0.8, soft: 4 }
    )
    .hiss(0, 130, 800, { v: 0.55, up: 3, down: 60 })
    .bits(0, 34, 90, { v: 0.14, low: 900, high: 3600, ring: 4 })
    .bits(0.08, 44, 360, { v: 0.12, low: 400, high: 2200, ring: 6, lean: 1.3 })
    .press(1.7);
const chop = () =>
  new Take(0.5)
    .add(board(), 0, 0.8)
    .hiss(0, 500, 3200, { v: 0.4, up: 0.3, down: 18 })
    .ring(0.03, lump(7, 600, 2400, 24, -3), { v: 0.25, soft: 0.2 })
    .bits(0.03, 16, 200, { v: 0.16, low: 700, high: 2600, ring: 8 })
    .press(1.7);
const dent = () =>
  new Take(0.8)
    .ring(0, deep(66, 180), { v: 0.8, soft: 2.5 })
    .ring(
      0,
      [
        [167, -4, 190],
        [243, -6, 170],
        [306, -8, 150],
        [461, -5, 210],
        [688, -9, 130],
        [1013, -10, 110],
        [1520, -14, 70],
        [2380, -17, 45],
      ],
      { v: 0.65, soft: 0.5, pair: 0.011 }
    )
    .hiss(0, 250, 2400, { v: 0.45, up: 0.4, down: 14 })
    .press(1.9);
/** He takes a hit, and something in him rattles. */
const crunch = () =>
  new Take(0.7)
    .ring(
      0,
      [
        [57, 0, 170],
        [95, -2, 130],
        [160, -6, 80],
      ],
      { v: 0.9, soft: 3 }
    )
    .ring(0, lump(10, 260, 1500, 45, -3), { v: 0.4, soft: 0.5 })
    .hiss(0, 200, 1700, { v: 0.5, up: 0.6, down: 30 })
    .ring(
      0.05,
      [
        [830, 0, 60],
        [1290, -3, 50],
        [2110, -8, 35],
      ],
      { v: 0.17, soft: 0.2 }
    )
    .ring(
      0.105,
      [
        [760, 0, 50],
        [1410, -4, 40],
      ],
      { v: 0.11, soft: 0.2 }
    )
    .bits(0.03, 16, 260, { v: 0.12, low: 900, high: 3400, ring: 9 })
    .press(1.9);
const punch = () =>
  new Take(0.45)
    .ring(
      0,
      [
        [70, 0, 150],
        [104, -2, 120],
        [160, -7, 80],
        [260, -11, 60],
      ],
      { v: 1, soft: 4 }
    )
    .hiss(0, 130, 700, { v: 0.7, up: 3, down: 36 })
    .hiss(0.002, 500, 1700, { v: 0.16, up: 1.5, down: 16 })
    .press(2);
/** Iron on something that does not give. */
const clink = () =>
  new Take(0.6)
    .ring(
      0,
      [
        [940, -5, 170],
        [1560, 0, 200],
        [2480, -5, 130],
        [3390, -9, 90],
        [5100, -15, 50],
      ],
      { v: 0.35, soft: 0.12, spread: 0.05, pair: 0.006 }
    )
    .ring(0, deep(150, 50), { v: 0.4, soft: 1.5 })
    .hiss(0, 900, 4500, { v: 0.2, up: 0.1, down: 6 });
const ball = () =>
  new Take(0.4)
    .slide(0, [118, 84, 78], 150, 0.7)
    .ring(
      0,
      [
        [196, -4, 90],
        [402, -8, 60],
        [610, -14, 40],
      ],
      { v: 0.6, soft: 1.8 }
    )
    .hiss(0, 250, 1500, { v: 0.3, up: 0.5, down: 14 })
    .press(1.5);
/** A tight skin gives, and throws back. */
const bounce = () =>
  new Take(0.4)
    .slide(0, [95, 150, 205, 235], 230, 0.6, [0.9, 1, 0.4, 0])
    .slide(0, [190, 305, 420, 480], 160, 0.16, [0.8, 1, 0.2, 0])
    .hiss(0, 160, 800, { v: 0.35, up: 2, down: 34 })
    .press(1.3);
const splat = () => {
  const it = new Take(0.5)
    .hiss(0, 250, 1900, { v: 0.7, up: 1, down: 40, to: 0.5 })
    .ring(0, deep(84, 80), { v: 0.6, soft: 4 });
  for (let i = 0; i < 9; i++) drop(it, 0.03 + Math.random() * 0.25, 0.14);
  return it.press(1.6);
};
const key = () =>
  new Take(0.22)
    .ring(
      0,
      [
        [185, 0, 32],
        [410, -3, 24],
        [760, -6, 16],
        [1850, -13, 9],
      ],
      { v: 0.7, soft: 0.6 }
    )
    .hiss(0, 700, 3200, { v: 0.14, up: 0.3, down: 5 })
    .ring(
      0.07,
      [
        [250, 0, 28],
        [555, -3, 20],
        [1030, -6, 14],
      ],
      { v: 0.2, soft: 0.6 }
    )
    .press(1.3);
const toggle = () =>
  new Take(0.2)
    .ring(0, lump(3, 900, 1900, 9), { v: 0.12, soft: 0.2 })
    .ring(
      0.017,
      [
        [608, 0, 38],
        [655, -1, 34],
        [1240, -5, 22],
        [2180, -9, 14],
      ],
      { v: 0.5, soft: 0.18 }
    )
    .ring(0.017, [[160, 0, 40]], { v: 0.35, soft: 1.5 })
    .hiss(0.017, 900, 4200, { v: 0.25, up: 0.2, down: 6 })
    .press(1.3);
/** A knuckle on a board: ladders, cogs, whatever clacks. */
const knock = () =>
  new Take(0.25)
    .ring(
      0,
      [
        [231, -3, 60],
        [309, 0, 70],
        [344, -1, 65],
        [540, -6, 45],
        [900, -15, 22],
      ],
      { v: 0.6, soft: 0.5 }
    )
    .hiss(0, 300, 1300, { v: 0.2, up: 0.3, down: 7 })
    .ring(0, [[118, -3, 45]], { v: 0.4, soft: 2 })
    .press(1.3);
/** Two hard ones, for something that says no. */
const refuse = () =>
  new Take(0.4)
    .ring(0, lump(5, 110, 320, 60, -4), { v: 0.6, soft: 2.5 })
    .ring(0.11, lump(5, 85, 250, 80, -4), { v: 0.7, soft: 3 })
    .press(1.4);
const latch = () =>
  new Take(0.3)
    .ring(
      0,
      [
        [1905, -7, 45],
        [4210, -6, 50],
        [5350, 0, 60],
      ],
      { v: 0.13, soft: 0.04 }
    )
    .ring(0, lump(5, 260, 900, 40), { v: 0.4, soft: 0.5 })
    .ring(
      0.075,
      [
        [1400, 0, 40],
        [2850, -4, 34],
      ],
      { v: 0.14, soft: 0.1 }
    )
    .ring(0.075, deep(140, 80), { v: 0.5, soft: 2 })
    .hiss(0.075, 500, 3000, { v: 0.2, up: 0.3, down: 12 })
    .press(1.4);
const hinge = () => {
  const it = new Take(0.6);
  for (let t = 0; t < 0.4;) {
    t += between(0.007, 0.017) * (1 + 0.8 * Math.sin(t * 14));
    it.ring(
      t,
      [
        [430 + t * 380, 0, 26],
        [905 + t * 700, -3, 20],
        [1560, -8, 13],
      ],
      {
        v: 0.12 * Math.sin(Math.PI * Math.min(1, t / 0.42)),
        soft: 0.25,
      }
    );
  }
  return it;
};
const chest = () =>
  new Take(1.1).add(latch(), 0, 0.8).add(hinge(), 0.12, 0.8).add(board(), 0.55);
const coins = () => {
  const it = new Take(0.6);
  for (const t of [0.01, 0.045, 0.09, 0.15, 0.2]) {
    const hz = 2300 * between(1, 1.4);
    it.ring(
      t * between(0.9, 1.1),
      [
        [hz, 0, 150],
        [hz * 1.68, -4, 120],
        [hz * 2.31, -9, 70],
        [hz * 0.52, -10, 50],
      ],
      { v: 0.3 * (1 - t * 3), soft: 0.09, pair: 0.004 }
    );
  }
  return it.ring(0, deep(170, 45), { v: 0.3, soft: 1.8 });
};
const till = () => new Take(0.9).add(latch(), 0, 0.8).add(coins(), 0.1, 0.8);
/** Two crystals touch. */
const crystal = () => {
  const one = (hz: number) =>
    new Take(1.1)
      .ring(
        0,
        [
          [hz, 0, 420],
          [hz * 1.665, -3, 330],
          [hz * 1.83, -5, 280],
          [hz * 2.71, -9, 200],
          [hz * 4.1, -15, 110],
        ],
        { v: 0.4, soft: 0.07, spread: 0.004, pair: 0.0022 }
      )
      .ring(0, deep(190, 30), { v: 0.22, soft: 1 })
      .hiss(0, 1500, 6000, { v: 0.12, up: 0.1, down: 4 });
  return new Take(1.2).add(one(1105), 0, 0.8).add(one(1657), 0.055, 0.45);
};
const pebble = (by: number) =>
  new Take(0.3)
    .ring(
      0,
      [
        [620 * by, 0, 75],
        [1130 * by, -3, 55],
        [1790 * by, -7, 38],
        [2650 * by, -11, 25],
      ],
      { v: 0.45, soft: 0.2, pair: 0.01 }
    )
    .ring(0, [[130, 0, 60]], { v: 0.35, soft: 3 })
    .hiss(0, 700, 2600, { v: 0.16, up: 0.2, down: 9 });
const PIECES = 16;
/** He falls apart into small pieces, or they click together again. */
const apart = () => {
  const it = new Take(1.1);
  for (let i = 0; i < PIECES; i++)
    it.add(
      pebble(between(0.8, 1.9)),
      0.5 * (i / PIECES) ** 1.3,
      0.35 * (1 - i / 24)
    );
  return it;
};
const together = () => {
  const it = new Take(1.1);
  for (let i = 0; i < PIECES; i++)
    it.add(
      pebble(0.8 + i * 0.06),
      0.5 * (1 - (1 - i / PIECES) ** 1.6),
      0.16 + i * 0.02
    );
  return it.add(plate(), 0.56, 0.7);
};

// --- Air, water, paper ---

const whoosh = () =>
  new Take(0.3).hiss(0, 350, 1500, {
    down: 210,
    to: 1.7,
    shape: [0, 0.25, 1, 0.5, 0.1, 0],
  });
const dash = () =>
  new Take(0.5)
    .hiss(0, 260, 1500, {
      down: 420,
      to: 0.6,
      shape: [0, 1, 0.7, 0.35, 0.12, 0],
    })
    .hiss(0, 90, 300, { v: 0.5, up: 8, down: 90 });
const roll = () => {
  const it = new Take(0.6).add(cloth(), 0, 0.6);
  for (const [t, v] of [
    [0.02, 0.8],
    [0.13, 0.55],
    [0.25, 0.65],
  ])
    it.ring(t, lump(6, 80, 330, 70, -3), { v, soft: 3 }).bits(t, 8, 60, {
      v: 0.08,
    });
  return it.press(1.5);
};
/** A bubble closes: its note goes up as it gets smaller. */
function drop(it: Take, t: number, v: number) {
  const hz = between(380, 1300);
  return it.slide(t, [hz, hz * 1.1, hz * 1.7], between(18, 50), v);
}
const splash = () => {
  const it = new Take(0.9)
    .hiss(0, 400, 2600, { v: 0.7, up: 5, down: 170, to: 0.6 })
    .hiss(0, 110, 420, { v: 0.6, up: 4, down: 80 });
  for (let i = 0; i < 26; i++)
    drop(it, 0.04 + Math.random() ** 1.5 * 0.7, between(0.05, 0.22));
  return it.press(1.4);
};
const plop = () => {
  const it = new Take(0.35).hiss(0, 300, 1200, { v: 0.2, up: 1, down: 25 });
  it.slide(0.01, [300, 330, 620], 75, 0.7);
  return drop(it, 0.09, 0.25);
};
const page = () =>
  new Take(0.45)
    .hiss(0, 900, 4200, {
      down: 260,
      to: 1.3,
      shape: [0, 0.35, 0.2, 0.9, 0.5, 0.15, 0],
    })
    .bits(0, 40, 230, { v: 0.1, low: 1300, high: 5000, ring: 2, lean: 0.9 })
    .hiss(0.2, 300, 1600, { v: 0.4, up: 3, down: 30 });
const shut = () =>
  new Take(0.5)
    .add(page(), 0, 0.35)
    .ring(0.12, lump(7, 95, 420, 75, -3), { v: 0.8, soft: 2.5 })
    .hiss(0.12, 200, 1300, { v: 0.4, up: 1, down: 30 })
    .press(1.6);
const flap = () =>
  new Take(0.4)
    .hiss(0, 160, 1100, { v: 0.8, up: 14, down: 90, to: 0.7 })
    .ring(0.015, deep(78, 90), { v: 0.6, soft: 6 })
    .press(1.4);
const banner = () => {
  const it = new Take(1).ring(0.16, lump(5, 240, 800, 35), {
    v: 0.3,
    soft: 0.6,
  });
  it.hiss(0, 400, 1500, { v: 0.2, down: 170, shape: [0, 0.6, 1, 0] });
  [0.3, 0.43, 0.55].forEach((t, i) => it.add(flap(), t, 0.8 - i * 0.22));
  return it;
};
/** A cork, and paper that comes down. */
const pop = () =>
  new Take(0.9)
    .slide(0, [240, 420, 300], 55, 0.7)
    .hiss(0, 300, 2600, { v: 0.6, up: 0.3, down: 26 })
    .ring(0, deep(95, 80), { v: 0.6, soft: 2 })
    .bits(0.12, 60, 650, {
      v: 0.05,
      low: 1500,
      high: 5000,
      ring: 2,
      lean: 1.1,
    });
/** Electricity: it crackles, and drops. */
const zap = () =>
  new Take(0.35)
    .bits(0, 60, 150, { v: 0.4, low: 1200, high: 5200, ring: 1.5 })
    .slide(0, [900, 420, 210], 130, 0.3)
    .slide(0, [1370, 610, 300], 100, 0.15)
    .hiss(0, 500, 3600, { v: 0.4, up: 0.4, down: 45, to: 0.5 })
    .press(1.5);

// --- Fire and danger ---

const boom = () =>
  new Take(1.5)
    .hiss(0, 500, 5000, { v: 0.6, up: 0.3, down: 25 })
    .slide(0, [115, 62, 44, 38], 420, 1.1, [1, 0.8, 0.35, 0])
    .hiss(0, 60, 900, { v: 1.1, up: 3, down: 260, to: 0.4 })
    .hiss(0.03, 200, 1700, { v: 0.35, up: 10, down: 420, to: 0.4 })
    .bits(0.12, 60, 900, { v: 0.2, low: 350, high: 2400, ring: 11 })
    .press(2.4);
const blast = () =>
  new Take(4)
    .hiss(0, 400, 6000, { v: 0.8, up: 0.3, down: 45 })
    .slide(0, [120, 55, 38, 32], 900, 1.2, [1, 0.9, 0.5, 0])
    .hiss(0, 45, 900, { v: 1.3, up: 5, down: 900, to: 0.3 })
    .hiss(0.12, 45, 420, { v: 1, up: 130, down: 1500, to: 0.5 })
    .hiss(0.05, 250, 1800, { v: 0.4, up: 30, down: 900, to: 0.35 })
    .bits(0.3, 130, 2600, { v: 0.2, low: 250, high: 2100, ring: 14 })
    .press(2.6);
const cough = () =>
  new Take(0.35)
    .hiss(0, 80, 700, { v: 0.9, up: 3, down: 60, to: 0.5 })
    .slide(0, [90, 55], 110, 0.6)
    .bits(0.02, 10, 90, { v: 0.2, low: 400, high: 1600 })
    .press(1.8);
const quake = () =>
  new Take(3)
    .hiss(0, 28, 130, { v: 1, down: 2900, shape: [0, 0.8, 1, 0.8, 0.9, 0.5] })
    .hiss(0, 130, 700, { v: 0.3, down: 2900, shape: [0, 0.5, 1, 0.6, 1, 0.4] })
    .bits(0.2, 110, 2700, {
      v: 0.22,
      low: 300,
      high: 1900,
      ring: 12,
      lean: 1,
      even: true,
    })
    .press(1.6);
const roar = () =>
  new Take(1.4)
    .voice(
      0,
      1.25,
      [52, 78, 88, 74, 60, 42],
      [
        [240, 0, 90],
        [610, -4, 140],
        [1150, -10, 220],
        [2300, -18, 400],
      ],
      {
        loud: [0, 0.7, 1, 0.9, 0.5, 0],
        open: [0.7, 1.15, 1.25, 1, 0.75],
        breath: 0.9,
        rough: 0.22,
      }
    )
    .hiss(0, 70, 500, { v: 0.35, down: 1150, shape: [0, 0.8, 1, 0.5, 0] })
    .press(2);
/** Something big draws its breath. */
const warn = () =>
  new Take(0.6)
    .hiss(0, 260, 1000, {
      v: 0.7,
      down: 430,
      to: 2.2,
      shape: [0, 0.2, 0.5, 1, 0.1, 0],
    })
    .voice(
      0,
      0.45,
      [46, 52, 66],
      [
        [220, 0, 120],
        [540, -6, 180],
      ],
      { v: 0.45, loud: [0, 0.4, 1, 0], breath: 0.6, rough: 0.15 }
    );

// --- Machines ---

const start = () => {
  const it = new Take(1.3).add(latch(), 0, 0.9).add(plate(), 0.07, 0.8);
  // A wheel that comes up to speed.
  for (let i = 0, t = 0.14; t < 0.95; i++, t += 0.12 * 0.88 ** i + 0.022)
    it.add(knock(), t, 0.22 * (1 - t * 0.7));
  return it.voice(0.1, 0.9, [22, 48, 74, 80], [[150, 0, 80]], {
    v: 0.2,
    loud: [0, 0.8, 1, 0],
  });
};

// --- Animals ---

const bark = () => {
  const it = new Take(0.5);
  for (const t of [0, 0.19])
    it.voice(
      t,
      0.13,
      [260, 430, 380, 210].map((hz) => hz * between(0.94, 1.06)),
      [
        [720, 0, 130],
        [1350, -4, 200],
        [2700, -13, 350],
      ],
      {
        v: t ? 0.85 : 1,
        loud: [0, 1, 0.8, 0],
        open: [0.7, 1.1, 0.8],
        breath: 0.7,
        rough: 0.09,
      }
    );
  return it.press(1.5);
};
const meow = () =>
  new Take(0.75).voice(
    0,
    0.68,
    [470, 610, 660, 620, 520, 430],
    [
      [820, 0, 130],
      [1750, -5, 200],
      [3100, -14, 350],
    ],
    {
      loud: [0, 0.5, 1, 0.9, 0.5, 0],
      open: [0.55, 0.9, 1.2, 1, 0.65],
      breath: 0.12,
      rough: 0.012,
    }
  );
const quack = () => {
  const it = new Take(0.45);
  for (const t of [0, 0.18])
    it.voice(
      t,
      0.14,
      [215, 235, 185],
      [
        [1100, 0, 110],
        [1950, -3, 170],
        [2900, -9, 260],
      ],
      { v: t ? 0.8 : 1, loud: [0, 1, 0.7, 0], breath: 0.35, rough: 0.05 }
    );
  return it;
};
const squeak = () => {
  const it = new Take(0.35);
  for (const t of [0, 0.12])
    it.voice(
      t,
      0.075,
      [880, 1240, 1050],
      [
        [1300, 0, 300],
        [2600, -8, 400],
      ],
      { loud: [0, 1, 0], breath: 0.3 }
    );
  return it;
};

// --- Instruments: a string under felt, a bar of rosewood, a tine of steel ---

const string = (i: number) => {
  const hz = tuned(i);
  const long = 2600 * 0.8 ** i;
  const modes: [number, number, number][] = [];
  for (let n = 1; n < 15 && n * hz < 5200; n++)
    modes.push([
      hz * n * Math.sqrt(1 + 0.0004 * n * n),
      -4.4 * (n - 1) - (n === 7 ? 8 : 0),
      long / (1 + n * 0.42),
    ]);
  return new Take(long * 0.0013)
    .ring(0, modes, { v: 0.4, soft: 1.1, spread: 0.0004, pair: 0.0011 })
    .ring(0, deep(98, 90), { v: 0.1, soft: 3 })
    .hiss(0, 200, 1100, { v: 0.06, up: 1.5, down: 18 });
};
const bar = (i: number) => {
  const hz = tuned(i);
  const long = 760 * 0.85 ** i;
  return new Take(1.2)
    .ring(
      0,
      [
        [hz, 0, long],
        [hz * 3.93, -13, long * 0.24],
        [hz * 9.4, -25, long * 0.07],
      ],
      { v: 0.5, soft: 0.5, spread: 0.001, pair: 0.0008 }
    )
    .ring(0, lump(4, 280, 760, 24), { v: 0.12, soft: 0.6 })
    .hiss(0, 400, 1600, { v: 0.05, up: 0.3, down: 9 });
};
const tine = (i: number) => {
  const hz = tuned(i);
  return new Take(1.6)
    .ring(
      0,
      [
        [hz, 0, 1100],
        [hz * 2.002, -17, 500],
        [hz * 5.42, -19, 130],
        [hz * 8.9, -27, 60],
      ],
      { v: 0.45, soft: 0.2, spread: 0.0008 }
    )
    .ring(0, lump(5, 190, 620, 45), { v: 0.16, soft: 0.8 })
    .hiss(0, 900, 3500, { v: 0.05, up: 0.2, down: 7 });
};

// --- What goes on for as long as it runs ---

const LOOP = 1.6;
const loop = (it: Take) => it.loop(LOOP);
const long = () => new Take(LOOP + 0.3);
const flat = { down: (LOOP + 0.3) * 1000, shape: [1, 1] };
/** A drill in something: how dense, how high and how long the pieces ring. */
const grind = (
  many: number,
  low: number,
  high: number,
  ring: number,
  hiss: number
) =>
  loop(
    long()
      .bits(0, many, (LOOP + 0.3) * 1000, {
        v: 0.6,
        low,
        high,
        ring,
        lean: 1,
        even: true,
      })
      .hiss(0, low * 0.5, high * 0.7, { ...flat, v: hiss })
  );
/** Strokes of a motor, `hz` of them a second, no two alike. */
const strokes = (hz: number, pitch: number, dirt: number) => {
  const it = long();
  for (let t = 0; t < LOOP + 0.28; t += 1 / hz)
    it.ring(
      t + between(0, 0.05 / hz),
      [
        [pitch, 0, 900 / hz],
        [pitch * 2.1, -4, 600 / hz],
        [pitch * 4.3, -10, 350 / hz],
      ],
      { v: between(0.35, 0.6), soft: 1.2 }
    ).hiss(t, pitch * 2, pitch * 9, { v: dirt, up: 1, down: 260 / hz });
  return loop(it).press(1.4);
};

/** By name: how many different ones to make, and how. The first ones first. */
export const takes = {
  key: [3, key],
  crystal: [3, crystal],
  boot: [6, boot],
  turf: [6, turf],
  cloth: [3, cloth],
  land: [3, land],
  smash: [4, smash],
  earth: [3, earth],
  whoosh: [3, whoosh],
  crunch: [3, crunch],
  punch: [3, punch],
  clink: [3, clink],
  knock: [4, knock],
  board: [4, board],
  plate: [4, plate],
  moss: [4, moss],
  toggle: [2, toggle],
  string: [5, string],
  bar: [5, bar],
  tine: [5, tine],
  dash: [2, dash],
  roll: [2, roll],
  apart: [2, apart],
  together: [2, together],
  boom: [3, boom],
  chop: [2, chop],
  dent: [2, dent],
  bounce: [2, bounce],
  ball: [2, ball],
  splat: [3, splat],
  splash: [2, splash],
  plop: [3, plop],
  latch: [2, latch],
  hinge: [2, hinge],
  chest: [1, chest],
  till: [1, till],
  refuse: [1, refuse],
  start: [1, start],
  page: [2, page],
  shut: [1, shut],
  banner: [1, banner],
  flap: [2, flap],
  pop: [2, pop],
  zap: [2, zap],
  warn: [2, warn],
  roar: [2, roar],
  cough: [2, cough],
  quake: [1, quake],
  blast: [1, blast],
  bark: [2, bark],
  meow: [2, meow],
  quack: [2, quack],
  squeak: [2, squeak],
  // Fire: the roar, the ground under it, and what crackles.
  roaring: [1, () => loop(long().hiss(0, 140, 1300, flat))],
  hissing: [1, () => loop(long().hiss(0, 1300, 5600, flat))],
  rumbling: [1, () => loop(long().hiss(0, 32, 170, { ...flat, poles: 3 }))],
  crackling: [1, () => grind(240, 350, 2600, 5, 0)],
  motor: [1, () => strokes(30, 82, 0.2)],
  propeller: [1, () => strokes(24, 105, 0.35)],
  'grind-grass': [1, () => grind(230, 260, 1600, 6, 0.12)],
  'grind-soft': [1, () => grind(120, 160, 800, 7, 0.16)],
  'grind-stone': [1, () => grind(330, 420, 3000, 10, 0.1)],
  'grind-wood': [1, () => grind(200, 340, 1900, 13, 0.05)],
  'grind-metal': [1, () => grind(210, 900, 3600, 28, 0.03)],
} satisfies Record<string, [many: number, make: (i: number) => Take]>;

export type Name = keyof typeof takes;
export interface Made {
  name: Name;
  data: Float32Array<ArrayBuffer>;
}

/** Makes all of them, one with every call, until there is nothing left. */
export function* record(): Generator<Made> {
  for (const [name, [many, make]] of Object.entries(takes))
    for (let i = 0; i < many; i++)
      yield { name: name as Name, data: make(i).even().data };
}
