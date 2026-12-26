/*
 * What stands on the ground out there: a picnic, the ship they went to the
 * moon with, its pad, and the spikes in the cave. Moulded. The walls are
 * painted in a worker, so nothing here may need the page.
 */
import {
  dots,
  limb,
  mould,
  outline,
  oval,
  ramps,
  rivet,
  slab,
  tones,
  without,
  type Grain,
  type Point,
  type Ramp,
} from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, noise } from '../engine/pix.ts';

const IRON = tones('#8088a0');
const FOIL: Ramp = [
  '#fff6cc',
  '#ffd868',
  '#dc9c34',
  '#a86a26',
  '#70421f',
  '#46281a',
];
const WICKER = tones('#c08a4a');
/** Two over, two under, with a dark gap where they cross. */
const wicker: Grain = (x, y) => {
  const [a, b] = [Math.floor(x / 4), Math.floor(y / 3)];
  const over = (a + b) % 2 === 0;
  if (((y % 3) + 3) % 3 === 2) return -1.1;
  return over ? 0.75 : ((x % 4) + 4) % 4 === 0 ? -1 : -0.25;
};
/** Foil that somebody has crumpled first. */
const crumpled: Grain = (x, y) =>
  (noise(x / 3.2, y / 2.6, 6) - 0.5) * 4 + (hash(x >> 1, y >> 1, 3) - 0.5);

/* --- basket: a picnic for whoever comes by. -------------------------------- */

/** A hamper on its blanket, 96 wide; the ground is at y 0. */
export const picnic = art(104, 62, 52, 60, (p) => {
  const { cream, red, green, wood, steel } = ramps;
  // The blanket lies flat: its squares get narrower towards the back.
  const cloth = outline([
    [15, 45],
    [88, 45],
    [101, 58],
    [64, 60],
    [40, 59],
    [2, 60],
  ]);
  mould(p, cloth, cream, 2);
  dots(p, 0, 44, 104, 17, (x, v) => {
    const y = v + 44;
    if (!cloth.has(x + 0.5, y + 0.5)) return;
    const u = (x - 52) / (0.74 + (y - 45) * 0.0185);
    const [a, b] = [
      Math.floor((u + 200) / 7) % 2,
      Math.floor(((y - 45) / 15) ** 0.8 * 5) % 2,
    ];
    const fold = noise(x / 7, y / 9, 8) < 0.34;
    if (a && b) return fold ? '#a82c3c' : '#d8443f';
    if (a || b) return fold ? '#cc7a78' : '#ee9c90';
    return fold ? '#d8c4a8' : undefined;
  });
  // A fringe along its front.
  for (let x = 4; x < 101; x += 3)
    if (hash(x, 4) > 0.2) p.rect(x, 60, 1, 1, '#efdcb6');
  // Its shade on the cloth.
  dots(p, 22, 50, 66, 7, (x, y) =>
    ((x - 33) / 33) ** 2 + ((y - 3) / 3.6) ** 2 < 1 && (x + y) % 2
      ? 'rgba(50,16,40,0.55)'
      : undefined
  );
  // The far half of the handle, then what sticks out, then the hamper.
  const hoop = (cy: number, ry: number) =>
    without(oval(50, cy, 23, ry), oval(50, cy, 19.4, ry - 3.6), {
      ...slab(0, cy + 4, 104, 40),
      has: (_x, y) => y > cy + 6,
    });
  mould(p, hoop(23, 20), WICKER, 2, K, -0.9);
  // A bottle, a loaf and a cheese.
  mould(p, slab(33, 7, 4, 10, 1), green, 2);
  mould(p, slab(30.5, 14, 9, 20, 3), green, 4);
  mould(p, slab(32.6, 3.6, 4.8, 5, 1.5), red, 2);
  p.rect(31, 22, 8, 6, '#fff4dc');
  p.rect(31, 24, 8, 1, '#d8443f');
  mould(p, limb([46, 26], [57, 9], 4.6, 4), tones('#d8944a'), 4);
  for (let i = 0; i < 4; i++)
    p.line(46 + i * 3, 21 - i * 4.4, 50 + i * 3, 22 - i * 4.4, '#ffe2a4');
  mould(
    p,
    outline([
      [57, 27],
      [70, 17],
      [73, 27],
    ]),
    ramps.brass,
    2
  );
  for (const [x, y] of [
    [66, 23],
    [70, 21],
    [62, 25],
  ])
    p.rect(x, y, 2, 2, '#b06c24');
  const body = outline([
    [24, 28],
    [77, 28],
    [73, 54],
    [28, 54],
  ]);
  mould(p, body, WICKER, 7, K, 0.1, wicker);
  // Braids at its foot and around its top.
  const braid: Grain = (x, y) => ((x + y) % 5 < 2 ? -1.1 : 0.5);
  mould(p, slab(26, 51, 49, 4.6, 2), WICKER, 2.4, K, -0.3, braid);
  mould(p, slab(21.6, 25.6, 58, 5.6, 2.6), WICKER, 3, K, 0.5, braid);
  // A napkin over the edge, with its folds.
  const napkin = outline([
    [53, 25],
    [74, 25],
    [72, 35],
    [66, 42],
    [60, 37],
    [54, 34],
  ]);
  mould(p, napkin, ramps.blue, 3, K, 0.8);
  dots(p, 52, 24, 24, 20, (x, y) => {
    if (!napkin.has(x + 52.5, y + 24.5)) return;
    if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) return '#ffffff';
    return undefined;
  });
  // Two straps with their buckles.
  for (const x of [33, 45]) {
    mould(p, slab(x, 27, 4.4, 17, 1), tones('#7a4428'), 2);
    mould(p, slab(x - 1, 36, 6.4, 5, 1), ramps.brass, 1.6);
    p.rect(x + 1, 38, 2, 1, '#4e2a1c');
  }
  // A plate, a cup and two apples beside it.
  mould(p, oval(14, 55, 9, 2.8), steel, 2);
  p.ellipse(14, 54.6, 5.5, 1.3, '#c4cede');
  mould(p, oval(12, 50.6, 4, 3.8), red, 3.6);
  mould(p, oval(18.4, 52, 3.6, 3.4), green, 3.4);
  p.rect(12, 45, 1, 3, K);
  p.rect(13, 45, 2, 1, '#62b84a');
  p.rect(18, 47, 1, 2, K);
  mould(p, without(oval(90, 52.6, 4), oval(90, 52.6, 1.8)), cream, 1.4);
  mould(p, slab(81, 47.6, 8.6, 10, 2), cream, 3);
  p.rect(82, 51, 7, 2, '#d8443f');
  p.rect(82, 48, 7, 1, '#7a3a1c');
  mould(p, slab(25, 53.6, 5, 2.4, 1), wood, 1);
  mould(p, slab(71, 53.6, 5, 2.4, 1), wood, 1);
});

/* --- moonqwake: the ship, and the pad it comes down on. --------------------- */

/** A lander, `k` times 74 wide and 72 high; its feet are at y 0. */
export const landerOf = (k: number) =>
  art(Math.ceil(78 * k), Math.ceil(76 * k), 39 * k, 74 * k, (p) => {
    const { steel, brass } = ramps;
    const at = (x: number, y: number): Point => [x * k, y * k];
    const shape = (...all: Point[]) => outline(all.map(([x, y]) => at(x, y)));
    const box = (x: number, y: number, w: number, h: number, r = 2) =>
      slab(x * k, y * k, w * k, h * k, r * k);
    const round = (x: number, y: number, r: number, ry = r) =>
      oval(x * k, y * k, r * k, ry * k);
    const rod = (a: Point, b: Point, r: number, ramp: Ramp, tone = 0) =>
      mould(
        p,
        limb(at(...a), at(...b), Math.max(0.8, r * k)),
        ramp,
        1.6,
        K,
        tone
      );
    const fine = k > 0.8;
    // The bell of its engine, and the legs behind.
    rod([31, 50], [25, 66], 1.1, IRON, -1.4);
    rod([47, 50], [53, 66], 1.1, IRON, -1.4);
    mould(p, shape([33, 56], [45, 56], [49, 67], [29, 67]), IRON, 4, K, -0.6);
    if (fine) p.rect(30 * k, 65 * k, 18 * k, 1, '#1c182b');
    for (const side of [-1, 1]) {
      const x = (v: number) => 39 + side * v;
      rod([x(18), 57], [x(29), 65], 1, IRON);
      rod([x(20), 44], [x(29), 65], 1.6, steel);
      rod([x(29), 62], [x(29.5), 70], 1.3, steel);
      mould(p, round(x(29.5), 71, 7, 2.2), brass, 2);
    }
    // Below: eight sides, wrapped in foil.
    const low = shape(
      [15, 45],
      [21, 41],
      [57, 41],
      [63, 45],
      [63, 54],
      [57, 58],
      [21, 58],
      [15, 54]
    );
    mould(p, low, FOIL, 5 * k, K, 0, crumpled);
    for (const x of [27, 51]) {
      p.rect(x * k, 42 * k, 1, 16 * k, '#5a3218');
      if (fine) p.rect(x * k + 1, 42 * k, 1, 16 * k, '#ffe08a');
    }
    mould(p, box(17, 40, 44, 3, 1), IRON, 1.6);
    // The way down: a porch, and a ladder on the front leg.
    if (fine) {
      for (const x of [35, 42]) p.rect(x * k, 43 * k, 1, 25 * k, '#ffffff');
      for (let y = 45; y < 68; y += 3) {
        p.rect(35 * k, y * k, 8 * k, 1, '#dfe6f2');
        p.rect(35 * k, y * k + 1, 8 * k, 1, '#3d4460');
      }
    } else p.rect(37 * k, 43 * k, 4 * k, 24 * k, '#b4bed2');
    // Above: a cabin with a flat face, tanks at its sides.
    mould(p, round(20, 31, 7, 8), FOIL, 5 * k, K, 0, crumpled);
    mould(p, round(58, 31, 7, 8), IRON, 5 * k);
    const cabin = shape(
      [24, 20],
      [30, 14],
      [49, 14],
      [55, 20],
      [55, 34],
      [50, 40],
      [28, 40],
      [23, 34]
    );
    mould(p, cabin, steel, 6 * k, K, -0.3, (x, y) =>
      fine && (x % 11 === 6 || y % 9 === 4) ? -0.9 : 0
    );
    mould(p, box(31, 9, 16, 6, 2), IRON, 3 * k);
    mould(p, box(34, 6, 10, 4, 1), brass, 2 * k);
    // Two windows, cut at a slant, with home in one of them.
    for (const side of [-1, 1]) {
      const x = (v: number) => 39 + side * v;
      const pane = shape([x(3), 19], [x(12), 19], [x(11), 26], [x(5), 27]);
      mould(p, pane, tones('#24406c'), 2, K, -0.4);
      p.line(...at(x(5), 21), ...at(x(8), 21), '#a8ecff');
    }
    // The hatch.
    mould(p, box(33, 29, 12, 11, 2), IRON, 3 * k);
    if (fine) {
      mould(p, box(35, 31, 8, 8, 1.5), tones('#5d6683'), 2);
      rivet(p, 40, 34, brass);
      for (const x of [26, 50]) for (const y of [29, 35]) rivet(p, x, y, steel);
      // A flag, as small as it was.
      p.rect(47, 29, 6, 4, '#ffffff');
      p.rect(47, 29, 2, 4, '#d8443f');
      p.rect(51, 29, 2, 4, '#d8443f');
      p.rect(49, 30, 1, 2, '#d8443f');
    }
    // Little jets that turn it.
    for (const side of [-1, 1]) {
      const x = 39 + side * 18;
      rod([x - side * 3, 20], [x, 20], 1, IRON);
      mould(p, box(x - 2, 16, 4, 8, 1), brass, 1.6);
      if (fine) {
        p.rect(x - 2, 19, 4, 2, '#4e2a1c');
        mould(p, box(x + side * 3 - 1.5, 18.4, 3, 3.6, 1), IRON, 1);
      }
    }
    // A dish that listens to home, and an aerial.
    rod([48, 11], [54, 7], 0.8, IRON);
    mould(p, shape([50, 2], [62, 7], [58, 12], [51, 9]), steel, 3 * k);
    p.line(...at(51, 3), ...at(61, 7), '#ffffff');
    rod([57, 6], [60, 2], 0.6, brass);
    rod([31, 10], [27, 2], 0.6, IRON);
    p.disc(27 * k, 2 * k, Math.max(1, 1.6 * k), '#ff6a5a');
  });

/** A place to land, 48 wide; its deck is at y 0. */
export const landing = art(56, 24, 28, 3, (p) => {
  const { brass, steel } = ramps;
  for (const side of [-1, 1]) {
    const x = (v: number) => 28 + side * v;
    // A piston in its sleeve, a brace, and a foot in the dust.
    mould(p, limb([x(6), 10], [x(15), 17], 1), IRON, 1.4, K, -1);
    mould(p, limb([x(17), 9], [x(19.5), 19], 1.4), steel, 1.6);
    mould(p, limb([x(17), 9], [x(18), 13.5], 2.6), IRON, 2.4);
    mould(p, slab(x(20) - 5, 18.6, 10, 3.6, 1.6), IRON, 2);
  }
  mould(
    p,
    outline([
      [5, 7],
      [51, 7],
      [46, 13],
      [10, 13],
    ]),
    IRON,
    3,
    K,
    -0.6
  );
  for (let x = 14; x < 44; x += 7) {
    p.rect(x, 9, 4, 2, '#1c182b');
    p.rect(x, 11, 4, 1, '#b4bed2');
  }
  const deck = slab(1.6, 1.6, 52.8, 7, 2);
  mould(p, deck, brass, 3);
  dots(p, 3, 4, 50, 3, (x, y) => {
    if ((x + 53 - y) % 9 < 4) return y ? '#2a2030' : '#4a3a50';
    return y === 2 ? '#c8842c' : '#ffd24a';
  });
  p.rect(3, 2, 50, 1, '#fff4c0');
  for (const x of [4, 49]) rivet(p, x, 4, steel);
  // Lamps along the edge.
  for (let x = 11; x < 48; x += 11) {
    p.rect(x - 1, 7, 4, 2, K);
    p.rect(x, 7, 2, 1, '#d8fff4');
    p.rect(x, 8, 2, 1, '#6fc8d2');
  }
});

/* --- Spikes. ---------------------------------------------------------------- */

/** One tile of them, from its upper left corner; three that differ. */
export const spikes = [0, 1, 2].map((n) =>
  art(20, 20, 2, 4, (p) => {
    const tall = [
      [6, 1.5, 5],
      [3, 7, 2.5],
      [5, 3, 7],
    ][n];
    // Short ones behind, in the shade.
    for (const x of [5.5, 11, 15.5])
      mould(
        p,
        outline([
          [x - 2, 19],
          [x + (hash(x, n) - 0.5) * 2, 10 + hash(x, n, 2) * 2],
          [x + 2, 19],
        ]),
        IRON,
        2,
        K,
        -1.6
      );
    tall.forEach((top, i) => {
      const x = 4.6 + i * 5.4;
      const tip = x + (hash(i, n, 3) - 0.5) * 2;
      // Two faces, with a hard edge between them.
      const [y, foot] = [top + 1, 19];
      p.poly(
        [
          [x - 4, foot],
          [tip - 0.6, y - 2],
          [tip + 0.6, y - 2],
          [x + 4, foot],
        ],
        K
      );
      dots(p, 0, 0, 20, 19, (px, py) => {
        const u = (py + 0.5 - y) / (foot - y);
        if (u < 0) return;
        const mid = tip + (x - tip) * u;
        const off = px + 0.5 - mid;
        const half = 0.7 + u * 2.1;
        if (Math.abs(off) > half) return;
        // Rust creeps up from the ground.
        if (u > 0.68 + hash(px, i, n) * 0.3)
          return off < 0 ? '#a8583c' : '#6a3230';
        if (off < -half + 1.1) return '#ffffff';
        if (off < 0.2) return u < 0.3 ? '#dfe6f2' : '#b4bed2';
        return off > half - 1 ? '#4a5170' : '#737d99';
      });
    });
    // Set in a sill of rubble.
    for (let i = 0; i < 5; i++)
      mould(
        p,
        oval(3.6 + i * 3.4, 18.6, 2 + hash(i, n, 7), 1.6),
        ramps.slate,
        1.6,
        K,
        0.5
      );
  })
);
