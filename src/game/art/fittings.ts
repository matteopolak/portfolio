/*
 * What stands around in the minigames and hangs in the sky: moulded, with
 * seams, rivets and wear. Each keeps free where something else is drawn over
 * it: a face, a name, what is in a tank.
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
  ramps,
  rivet,
  slab,
  tones,
  TURN,
  without,
  type Grain,
  type Point,
  type Ramp,
} from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';

const COPPER = tones('#c8743c');
const IRON = tones('#8088a0');
const DARK = tones('#4a4258');
/** Brushed metal, wood along x, and cloth. */
const brushed: Grain = (x, y) => (hash(Math.floor(x / 5), y, 21) - 0.5) * 0.7;
const planed: Grain = (x, y) => noise(x / 9, y / 1.6, 4) * 0.9;
const woven: Grain = (x, y) => ((x + y) % 2 ? 0.25 : -0.2);
const rivets = (
  p: Pen,
  ramp: Ramp,
  points: readonly (readonly [number, number])[]
) => {
  for (const [x, y] of points) rivet(p, x, y, ramp);
};
/** Stripes that warn, cut to a bar. */
const hazard = (p: Pen, x: number, y: number, w: number, h: number) =>
  dots(p, x, y, w, h, (u, v) => {
    const on = (u + v) % 8 < 4;
    return on ? (v ? '#2a2030' : '#4a3a50') : v < h - 1 ? '#ffd24a' : '#c8842c';
  });

/* --- shopify: the front of the crane's cab. -------------------------------- */

export const craneFront = art(52, 48, 26, 40, (p) => {
  const { brass, red } = ramps;
  // The hub below, where the arm comes out.
  mould(p, slab(15, 37, 22, 9, 3), IRON, 4);
  for (const x of [18, 24, 30]) p.rect(x, 40, 3, 3, IRON[4]);
  for (const x of [5, 42]) {
    mould(p, slab(x, 7, 5, 20, 1), brass, 2);
    p.rect(x + 2, 10, 1, 13, brass[4]);
  }
  mould(p, slab(2, 1.5, 48, 7.5, 3), brass, 4, K, 0, brushed);
  p.rect(6, 6, 40, 1, brass[4]);
  mould(p, oval(26, 4.6, 5, 3), red, 3);
  p.rect(24, 3, 2, 1, '#ffffff');
  rivets(p, brass, [
    [8, 3],
    [41, 3],
  ]);
  mould(p, slab(3, 24, 46, 15, 4), brass, 4, K, 0, brushed);
  // A rail to hold on to, a plate with stripes, and a lamp on each side.
  mould(p, slab(1.6, 22, 48.8, 4, 2), IRON, 2);
  p.round(10, 29, 32, 7, 1, K);
  hazard(p, 11, 30, 30, 5);
  for (const x of [6.6, 45.4]) {
    mould(p, oval(x, 32.4, 2.8), IRON, 2);
    p.disc(x, 32.4, 1.4, '#fff4b0');
  }
  p.rect(12, 27, 10, 1, brass[0]);
  p.rect(15, 38, 22, 1, brass[5]);
});

/* --- pipes: who publishes, and who has subscribed. -------------------------- */

/** Its face goes around (17, 27), its tank from (11, 40) to (25, 50). */
export const publisher = art(44, 62, 20, 31, (p) => {
  const { red, brass } = ramps;
  // A horn on a bent pipe.
  mould(
    p,
    both(limb([17, 21], [17, 10], 3), limb([17, 10], [25, 9], 3)),
    brass,
    3
  );
  mould(
    p,
    outline([
      [22, 7],
      [31, 4.5],
      [37, 1],
      [37, 19],
      [31, 14.5],
      [22, 12],
    ]),
    brass,
    5,
    K,
    0,
    brushed
  );
  mould(p, oval(37.4, 10, 3.6, 9), brass, 2, K, 0.4);
  p.ellipse(37.8, 10, 2, 7, '#5a2c18');
  p.ellipse(38.4, 10, 1, 4, K);
  mould(p, slab(13, 14, 8, 3.4, 1), brass, 2);
  // Feet, a boiler with two bands, and a pipe that feeds it.
  for (const x of [6, 22]) mould(p, slab(x, 55, 8, 5, 1.6), DARK, 3);
  mould(p, slab(31, 32, 9, 15, 2), COPPER, 4, K, 0, brushed);
  mould(p, slab(38, 30, 4, 19, 1), COPPER, 2);
  mould(p, slab(2, 19, 31, 38, 9), red, 9, K, 0, brushed);
  for (const y of [34.4, 52.6]) {
    mould(p, slab(1.4, y, 32.2, 3, 1), brass, 1.6);
    for (let x = 5; x < 32; x += 6) p.rect(x, y + 1, 1, 1, brass[4]);
  }
  mould(p, slab(8, 38.4, 20, 14, 3), brass, 2, K, -0.4);
  p.round(10, 40, 16, 11, 1, K);
  p.rect(11, 41, 14, 9, '#1c2c3c');
  p.rect(12, 41, 2, 9, '#2c4660');
  for (const y of [43, 46]) p.rect(22, y, 3, 1, '#4a6a80');
  p.rect(7, 23, 2, 6, red[0]);
  p.rect(7, 30, 2, 1, red[0]);
});
/** Its face goes around (22, 7); a flag stands at (34, 7). */
export const mailbox = ['#ff8a6a', '#ffc93d', '#5ab4f4'].map((c) =>
  art(44, 34, 21, 15, (p) => {
    const paint = tones(c);
    mould(p, slab(1, 8.4, 9, 13.6, 2), COPPER, 4, K, 0, brushed);
    mould(p, slab(0.6, 7, 4, 16.4, 1), COPPER, 2);
    // A foot of wood, the body, a rim, and a door on hinges.
    mould(p, slab(12, 26, 20, 5, 1), ramps.wood, 2.4, K, 0, planed);
    mould(
      p,
      both(slab(6, 10, 33.6, 17, 2), slab(6, 1.4, 33.6, 24, 11)),
      paint,
      8
    );
    p.rect(8, 23, 30, 1, paint[4]);
    p.rect(8, 24, 30, 1, paint[1]);
    for (const x of [9, 35]) {
      p.rect(x, 13, 1, 9, paint[4]);
      rivet(p, x - 1, 20, ramps.steel);
    }
    mould(p, slab(12, 15.4, 21, 7.4, 2), ramps.steel, 2, K, -0.3);
    p.rect(14, 17, 17, 4, K);
    p.rect(14, 17, 17, 1, '#3a2c44');
    // Mail that still sticks out.
    p.rect(18, 18, 9, 3, '#fff4dc');
    p.rect(18, 20, 9, 1, '#d8c8a8');
    p.rect(24, 18, 2, 2, '#e44c44');
    p.rect(11, 4, 7, 1, paint[0]);
    p.rect(9, 6, 2, 2, paint[0]);
  })
);

/* --- layers: a hot-air balloon that is a block as well. --------------------- */

/** Its flame burns over (26, 50). */
export const cubeBalloon = art(56, 66, 28, 63, (p) => {
  const { cream, red, brass, wood } = ramps;
  // Ropes first; the basket hangs from the corners of the skirt.
  for (const [a, b] of [
    [13, 19],
    [22, 22],
    [34, 34],
    [43, 37],
  ]) {
    p.line(a, 40, b, 53, K, 3);
    p.line(a, 40, b, 53, '#d8a868', 1);
  }
  const body = slab(3, 1.6, 50, 38, 9);
  mould(p, body, cream, 10, K, 0, (x) => ((x - 3) % 10 === 0 ? -1.2 : 0));
  // Every other panel is red, each a little blown up between its seams.
  for (const x of [3, 23, 43])
    mould(
      p,
      {
        ...body,
        x,
        w: 10,
        has: (u, v) => u >= x && u < x + 10 && body.has(u, v),
      },
      red,
      6,
      null
    );
  dots(p, 0, 0, 56, 42, (x, y) => {
    if (!body.has(x + 0.5, y + 0.5)) return;
    const seam = Math.abs(x - 28) % 10 === 5;
    if (seam) return 'rgba(60,20,50,0.35)';
    // Creases that run together at the bottom, and shade under it all.
    if (y > 34) return y % 2 || x % 2 ? 'rgba(60,20,60,0.28)' : undefined;
    return y === 20 || y === 21 ? 'rgba(255,220,120,0.9)' : undefined;
  });
  for (let i = 0; i < 5; i++) {
    const x = 8 + i * 10;
    mould(p, oval(x, 21, 2.4, 2.4), brass, 2);
  }
  // A skirt in points, and the burner.
  for (let i = 0; i < 6; i++)
    mould(
      p,
      outline([
        [11 + i * 6, 38],
        [17 + i * 6, 38],
        [14 + i * 6, 44],
      ]),
      i % 2 ? cream : red,
      2
    );
  mould(p, slab(10, 37, 36, 3, 1), brass, 1.6);
  // The basket, woven, with sacks of sand on its rim.
  mould(p, slab(16, 52, 24, 12, 3), wood, 5, K, 0.2, (x, y) => {
    const row = Math.floor(y / 2);
    return (Math.floor(x / 3) + row) % 2 ? 0.7 : -0.7;
  });
  mould(p, slab(14.6, 50.6, 26.8, 3.4, 1.6), wood, 2, K, 0.6);
  for (const x of [18, 38]) {
    p.rect(x, 53, 1, 2, K);
    mould(p, oval(x + 0.5, 58, 2.6, 3.2), tones('#c8a878'), 2.4, K, 0, woven);
  }
});

/* --- planner: books as high as their hours. --------------------------------- */

const COVERS = [
  '#d8583c',
  '#d8962c',
  '#3c8cc8',
  '#a05cb8',
  '#4fa050',
  '#d0507c',
  '#30a08c',
];
/** By colour, then by hours; a name goes on its label. */
export const spines = (hour: number) =>
  COVERS.map((c) =>
    [1, 2, 3].map((h) => {
      const high = h * hour - 1;
      const paint = tones(c);
      const { brass, cream } = ramps;
      return art(32, high + 3, 16, high + 1, (p) => {
        mould(p, slab(2, 1, 28, high, 3), paint, 6, K, 0, (x, y) =>
          hash(x, y, 31) > 0.93 ? -0.8 : 0
        );
        // Worn at both ends, where it gets pulled out.
        for (const y of [1, high])
          for (let x = 5; x < 27; x++)
            if (hash(x, y, 32) > 0.6) p.rect(x, y, 1, 1, paint[0]);
        const middle = Math.floor(high / 2) - 4;
        // Bands under the leather, with a line of gold on each side.
        const bands =
          h === 1 ? [] : h === 2 ? [4, high - 5] : [4, 10, high - 11, high - 5];
        for (const y of bands) {
          mould(p, slab(1.6, y, 28.8, 3, 1), paint, 2, K, 0.6);
          p.rect(4, y - 1, 24, 1, brass[2]);
          p.rect(4, y + 3, 24, 1, brass[3]);
          p.rect(5, y - 1, 7, 1, brass[0]);
        }
        if (h === 1)
          for (const x of [4, 26]) {
            p.rect(x, 2, 1, high - 2, brass[2]);
            p.rect(x, 3, 1, 3, brass[0]);
          }
        if (h === 3)
          for (const y of [8, high - 7]) p.rect(15, y, 2, 1, brass[1]);
        p.round(5, middle - 1, 22, 13, 2, brass[4]);
        p.round(6, middle, 20, 11, 1, cream[1]);
        p.rect(6, middle + 10, 20, 1, cream[3]);
        p.rect(25, middle, 1, 10, cream[2]);
        for (const x of [5, 26])
          for (const y of [middle - 1, middle + 11])
            p.rect(x, y, 1, 1, brass[1]);
      });
    })
  );

/* --- crunch time: a hoop on wheels. ----------------------------------------- */

/** The pole goes on from (21, 1). */
export const hoopFoot = art(50, 42, 21, 40, (p) => {
  const { red, cream, brass, steel } = ramps;
  // A brace to the back, the base with its weights, wheels with hubs.
  mould(p, limb([24, 8], [40, 28], 2.2), IRON, 2.4);
  mould(p, slab(4, 27, 42, 9, 4), IRON, 5, K, 0, brushed);
  hazard(p, 5, 32, 5, 3);
  for (const [x, w] of [
    [32, 12],
    [34, 9],
  ])
    mould(p, slab(x, x === 32 ? 24 : 20.4, w, 4, 1.6), DARK, 2.4);
  p.rect(37, 25, 3, 1, brass[1]);
  for (const x of [11, 39]) {
    mould(p, slab(x - 3, 33, 6, 3, 1), IRON, 1.6, K, -0.6);
    mould(p, oval(x, 36.8, 3.8), DARK, 3);
    p.disc(x, 36.8, 1.6, steel[1]);
    p.rect(x - 0.5, 36, 1, 1, K);
  }
  // Padding around the pole, laced up.
  mould(p, slab(13, 1, 17, 28, 5), red, 7, K, 0, (_, y) =>
    y % 9 === 0 ? -1.6 : y % 9 === 1 ? 0.6 : 0
  );
  for (let y = 3; y < 27; y += 4) {
    p.rect(26, y, 2, 1, cream[1]);
    p.rect(27, y + 1, 1, 1, cream[3]);
  }
  mould(p, oval(20, 14, 5, 5), cream, 4);
  p.text('1', 20.5, 9, red[3], { align: 'center' });
});
/** The board from the side, with the arm that holds it. */
export const hoopBoard = art(36, 62, 4, 41, (p) => {
  const { cream, red, brass, steel } = ramps;
  mould(p, limb([9, 14], [27, 29], 2.4), IRON, 2.4);
  mould(p, limb([9, 43], [27, 47], 2.4), IRON, 2.4);
  mould(p, limb([9, 31], [27, 41], 1.6), IRON, 2, K, -0.6);
  // A spring takes the jolt.
  for (let i = 0; i < 6; i++) {
    mould(p, limb([12 + i * 2.2, 34.6], [13 + i * 2.2, 29.4], 0.9), steel, 1.2);
  }
  mould(p, slab(20, 26, 13, 25, 4), IRON, 6, K, 0, brushed);
  mould(p, slab(23, 30, 7, 17, 2), DARK, 2);
  rivets(p, brass, [
    [25, 32],
    [25, 42],
  ]);
  mould(p, slab(1.6, 5, 8, 45, 2), cream, 3);
  p.rect(2, 6, 2, 42, '#ffffff');
  p.rect(2, 24, 2, 15, red[2]);
  p.rect(2, 24, 1, 15, red[1]);
  p.rect(7, 8, 1, 40, cream[4]);
  mould(p, slab(1, 1.6, 9.4, 5, 2), brass, 3);
  // The lower edge is padded, for heads.
  mould(p, slab(0.6, 47, 10.4, 6.4, 3), red, 3);
  for (const y of [12, 42]) rivet(p, 6, y, steel);
});

/* --- pot and plate: a lid, and a thought. ------------------------------------ */

/** Domed, 62 wide, with a heart for a knob. */
export const potLid = art(70, 26, 35, 23, (p) => {
  const dome = {
    x: 4,
    y: 7,
    w: 62,
    h: 14,
    has: (x: number, y: number) =>
      y >= 7 && y < 21 && ((x - 35) / 31) ** 2 + ((y - 21) / 13.4) ** 2 < 1,
  };
  mould(p, dome, COPPER, 9, K, 0, (x, y) => {
    // Hammered.
    const [u, v] = [x + (Math.floor(y / 4) % 2) * 3, y];
    return Math.hypot((u % 6) - 2.5, (v % 4) - 1.5) < 1.6 ? 0.45 : -0.15;
  });
  p.rect(16, 11, 12, 1, '#fff0d8');
  p.rect(13, 13, 5, 1, '#fff0d8');
  mould(p, slab(2, 19, 66, 4.4, 2), COPPER, 2.4, K, 0.2);
  for (let x = 9; x < 64; x += 9) p.rect(x, 20, 1, 1, COPPER[5]);
  mould(p, slab(31, 6.4, 8, 3, 1), ramps.brass, 1.6);
  mould(
    p,
    both(
      oval(32.6, 3.4, 2.8, 2.6),
      oval(37.4, 3.4, 2.8, 2.6),
      outline([
        [30, 4],
        [40, 4],
        [35, 9],
      ])
    ),
    ramps.pink,
    3
  );
  p.rect(32, 2, 1, 1, '#ffffff');
});
/** A thought, about 72 by 52, its middle at (0, 0). */
export const cloud = art(90, 72, 45, 36, (p) => {
  const mist: Ramp = [
    '#ffffff',
    '#fffaf8',
    '#fdeff2',
    '#ecd6e4',
    '#d0b8d4',
    '#b49cc4',
  ];
  const puffs: readonly (readonly [number, number, number])[] = [
    [19, 27, 14],
    [33, 18, 15],
    [51, 17, 14],
    [67, 26, 14],
    [74, 40, 12],
    [60, 51, 13],
    [42, 54, 13],
    [24, 50, 14],
    [14, 39, 11],
  ];
  mould(
    p,
    both(...puffs.map(([x, y, r]) => oval(x, y, r)), slab(18, 18, 54, 36, 4)),
    mist,
    8,
    '#4a3658',
    0.4
  );
  // Each puff has a curl of shade of its own.
  for (const [x, y, r] of puffs)
    if (y > 24)
      for (let i = 0; i < 9; i++) {
        const a = 0.3 + (i / 9) * 1.7;
        p.rect(
          x + Math.cos(a) * (r - 4),
          y + Math.sin(a) * (r - 4),
          2,
          1,
          mist[4]
        );
      }
  // Where it is written on, it stays quiet.
  mould(p, ragged(oval(45, 35, 25, 21), 1.4, 2), mist, 14, null, 1.6);
});

/* --- In the rooms: where dishes are picked up. -------------------------------- */

export const dishCounter = art(62, 48, 31, 47, (p) => {
  const { cream, brass } = ramps;
  const wood = tones('#a8583a');
  mould(p, slab(6, 42, 50, 5, 1), DARK, 2);
  mould(p, slab(4, 9, 54, 35, 4), wood, 5, K, -0.4, planed);
  for (const x of [8, 32]) {
    mould(p, slab(x, 14, 22, 26, 2), wood, 2, K, 0, planed);
    mould(p, slab(x + 3.4, 17.4, 15, 19, 1), wood, 2, wood[4], -0.8, planed);
    // A light catches the edge of the panel.
    p.rect(x + 4, 37, 14, 1, wood[1]);
    p.rect(x + 18, 18, 1, 19, wood[1]);
  }
  for (const x of [26, 33]) {
    mould(p, limb([x + 1, 25], [x + 1, 31], 1.2), brass, 1.4);
    p.rect(x, 25, 1, 2, '#ffffff');
  }
  // A top of marble with veins, and its shade on the wood.
  p.rect(5, 11, 52, 2, 'rgba(23,17,31,0.45)');
  mould(p, slab(1.4, 3, 59.2, 7, 2.6), cream, 3, K, 0.3, (x, y) =>
    Math.abs(noise(x / 7, y / 3 + x / 9, 8)) < 0.09 ? -1.7 : 0
  );
  p.rect(4, 3, 52, 1, '#ffffff');
});

/* --- In the sky. ----------------------------------------------------------- */

/** Cells in a frame, with light that runs over them. */
const panel = (p: Pen, x: number, y: number, w: number, h: number, c: Ramp) => {
  mould(p, slab(x, y, w, h, 1), ramps.steel, 1.5);
  const [across, down] = [Math.floor((w - 2) / 5), Math.floor((h - 2) / 5)];
  const [cw, ch] = [(w - 2) / across, (h - 2) / down];
  for (let i = 0; i < across; i++)
    for (let k = 0; k < down; k++) {
      const [u, v] = [Math.round(x + 1 + i * cw), Math.round(y + 1 + k * ch)];
      const [uw, vh] = [
        Math.round(x + 1 + (i + 1) * cw) - u,
        Math.round(y + 1 + (k + 1) * ch) - v,
      ];
      const lit = (i * 2 + k + Math.floor(x)) % 5;
      p.rect(u, v, uw, vh, c[5]);
      p.rect(u, v, uw - 1, vh - 1, c[lit === 0 ? 1 : lit < 3 ? 2 : 3]);
      p.rect(u, v, uw - 2, 1, c[lit === 0 ? 0 : 1]);
    }
};
/** Crinkled foil. */
const foil: Grain = (x, y) =>
  (hash(Math.floor((x + y * 0.6) / 2.4), Math.floor((y - x * 0.4) / 2.6), 41) -
    0.5) *
  2;
const boom = (p: Pen, x0: number, x1: number, y: number) => {
  p.rect(x0, y - 2, x1 - x0, 5, K);
  p.rect(x0, y - 1, x1 - x0, 1, ramps.steel[1]);
  p.rect(x0, y + 1, x1 - x0, 1, ramps.steel[3]);
  for (let x = x0; x < x1; x += 2) p.rect(x, y, 1, 1, ramps.steel[2]);
};
/** Where their faces are drawn. */
const screen = (p: Pen, y: number) => {
  mould(p, slab(27, y - 2, 16, 13, 3), ramps.slate, 2);
  p.round(28, y - 1, 14, 11, 2, K);
  p.rect(29, y, 12, 9, '#0f1c2c');
  p.rect(30, y, 4, 1, '#2c4a60');
  p.rect(29, y + 1, 1, 3, '#2c4a60');
};
/** Satellites, each with a face; what they have to say hangs under 0. */
export const satellites = [
  // Wrapped in foil, between two wings, with a dish that listens.
  art(74, 44, 35, 22, (p) => {
    const { brass, steel, blue, red } = ramps;
    boom(p, 17, 55, 22);
    panel(p, 1, 13, 19, 18, blue);
    panel(p, 51, 13, 19, 18, blue);
    p.rect(34, 6, 3, 8, K);
    p.rect(35, 6, 1, 8, steel[1]);
    mould(
      p,
      without(oval(35, 3, 9.4, 7), slab(20, -8, 30, 10.4, 0)),
      steel,
      4,
      K,
      0.3
    );
    p.rect(35, 0, 1, 3, K);
    p.rect(34, 0, 2, 1, red[1]);
    mould(p, slab(24, 11.4, 22, 22, 3), brass, 5, K, 0, foil);
    for (const x of [25, 43]) for (const y of [12, 30]) rivet(p, x, y, steel);
    screen(p, 17);
    // Nozzles and a feeler below.
    for (const x of [28, 38]) {
      mould(
        p,
        outline([
          [x, 34],
          [x + 4, 34],
          [x + 5.4, 38],
          [x - 1.4, 38],
        ]),
        ramps.slate,
        2
      );
      p.rect(x, 37, 4, 1, K);
    }
  }),
  // A polished ball with long feelers.
  art(70, 48, 35, 24, (p) => {
    const { steel, red, brass } = ramps;
    for (const [x, y] of [
      [4, 38],
      [17, 45],
      [53, 45],
      [66, 38],
    ] as const) {
      p.line(35, 20, x, y, K, 3);
      p.line(35, 20, x, y, steel[1]);
      p.line(35, 21, x, y + 1, steel[3]);
      mould(p, oval(x, y, 2.2), red, 2);
    }
    mould(p, oval(35, 21, 16), steel, 15, K, 0.2);
    // Its two halves are screwed together.
    for (let i = -15; i < 16; i++) {
      const y = 30 + Math.sqrt(1 - (i / 16) ** 2) * 2.4;
      const wide = Math.sqrt(16 ** 2 - 9 ** 2);
      if (Math.abs(i) < wide) {
        p.rect(35 + i, y - 1, 1, 1, steel[0]);
        p.rect(35 + i, y, 1, 2, red[i < 0 ? 1 : 3]);
        p.rect(35 + i, y + 2, 1, 1, steel[4]);
      }
    }
    for (const x of [25, 34, 43]) rivet(p, x, 32, brass);
    screen(p, 19);
    p.rect(26, 9, 6, 2, '#ffffff');
    p.rect(24, 11, 3, 2, '#ffffff');
    p.rect(35, 1, 1, 5, K);
    mould(p, oval(35.4, 2.6, 1.8), red, 1.8);
  }),
  // A drum with a dish of its own, and wings that lean.
  art(74, 46, 35, 23, (p) => {
    const { teal, orange, steel, violet, brass } = ramps;
    boom(p, 15, 55, 23);
    panel(p, 2, 14, 17, 18, violet);
    panel(p, 52, 14, 17, 18, violet);
    // The dish is seen from the front.
    mould(p, oval(35, 7, 12, 6), steel, 3);
    p.ellipse(35, 7, 9, 4, steel[4]);
    p.ellipse(35.4, 7.6, 8, 3, steel[3]);
    p.line(28, 5, 35, 8, steel[1]);
    p.line(43, 5, 36, 8, steel[1]);
    p.rect(34, 6, 3, 3, K);
    p.rect(34, 6, 2, 2, brass[1]);
    mould(p, slab(23, 12, 24, 24, 8), teal, 8, K, 0, brushed);
    mould(p, slab(22.4, 31, 25.2, 4, 1.6), orange, 2);
    for (let x = 25; x < 46; x += 5) p.rect(x, 32, 2, 1, orange[4]);
    screen(p, 17);
    p.rect(25, 17, 1, 9, teal[0]);
    p.line(35, 37, 35, 43, K, 3);
    p.rect(35, 37, 1, 6, steel[2]);
    mould(p, oval(35.4, 42.6, 2), brass, 2);
  }),
];
/** A truss with wings, and round rooms across it. */
export const orbiter = art(136, 76, 68, 38, (p) => {
  const { steel, blue, brass, slate } = ramps;
  for (const s of [-1, 1])
    for (const n of [30, 54]) {
      p.rect(68 + s * n - 1, 6, 3, 64, K);
      p.rect(68 + s * n, 6, 1, 64, steel[1]);
      panel(p, 68 + s * n - 9, 3, 18, 28, blue);
      panel(p, 68 + s * n - 9, 45, 18, 28, blue);
    }
  // The truss: two bars, and what goes across between them.
  p.rect(4, 33, 128, 11, K);
  p.rect(5, 34, 126, 9, '#2c2840');
  for (let x = 6; x < 124; x += 8) {
    p.line(x, 35, x + 4, 41, steel[2]);
    p.line(x + 4, 41, x + 8, 35, steel[3]);
  }
  p.rect(5, 34, 126, 2, steel[1]);
  p.rect(5, 41, 126, 2, steel[3]);
  // Radiators, and gold foil at the joints.
  for (const s of [-1, 1])
    mould(p, slab(68 + s * 19 - 3.5, 31, 7, 14, 2), brass, 3, K, 0, foil);
  // Rooms, one behind the other, with a port on each end.
  mould(p, slab(62, 4, 12, 10, 3), slate, 4);
  mould(p, slab(62, 62, 12, 10, 3), slate, 4);
  mould(p, slab(56, 12, 24, 52, 8), steel, 9, K, 0.2, (_, y) =>
    y % 13 === 0 ? -1.4 : 0
  );
  for (const y of [25, 50]) mould(p, slab(55, y, 26, 3, 1), slate, 1.6);
  for (const y of [18, 38, 57]) {
    mould(p, oval(70, y, 4), slate, 1.6);
    p.disc(70, y, 2.4, '#ffd870');
    p.rect(69, y - 2, 2, 1, '#ffffff');
  }
  p.rect(60, 33, 3, 2, '#e23d3d');
  p.rect(63, 33, 3, 2, '#ffffff');
  // A dish, and an arm.
  p.line(80, 20, 90, 14, K, 3);
  p.line(80, 20, 90, 14, steel[1]);
  mould(p, oval(91, 13, 4.6, 5.6), steel, 3);
  p.disc(92, 13, 1.6, slate[3]);
  const arm: readonly Point[] = [
    [56, 56],
    [46, 50],
    [40, 58],
  ];
  arm.slice(1).forEach((to, i) => mould(p, limb(arm[i], to, 1.4), steel, 1.6));
  p.disc(46, 50, 2, brass[2]);
});
/** Someone looks out, and waves. */
export const saucer = art(72, 44, 36, 24, (p) => {
  const { steel, slate, brass, green, teal } = ramps;
  // Glass over whoever flies it.
  mould(p, oval(36, 15, 14, 13), teal, 12, K, -1.2);
  mould(p, both(oval(36, 15, 5.6, 5), slab(32, 17, 8, 10, 3)), green, 4);
  mould(p, limb([42, 21], [45, 13], 1.4), green, 1.6);
  for (const s of [-1, 1]) {
    p.line(36 + s * 3, 11, 36 + s * 5, 6, K);
    p.disc(36 + s * 5, 6, 1.4, green[0]);
    p.ellipse(36 + s * 2.6, 15, 1.8, 2.4, K);
    p.rect(35 + s * 2.6, 13, 1, 1, '#ffffff');
  }
  p.rect(34, 19, 4, 1, K);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 1.08 + i * 0.1;
    p.rect(36 + Math.cos(a) * 11.4, 15 + Math.sin(a) * 10.4, 2, 1, '#f0fcff');
  }
  // The belly, the disc in plates, and lamps around its edge.
  mould(p, oval(36, 34, 13, 6), slate, 6, K, -0.6);
  p.ellipse(36, 38, 6, 2, '#8ff8d8');
  p.ellipse(36, 38, 3, 1, '#ffffff');
  mould(p, oval(36, 28, 33, 8.4), steel, 8, K, 0, (x, y) => {
    const a = Math.atan2((y - 27) * 3.6, x - 36);
    return Math.abs((((a / TURN) * 14 + 14) % 1) - 0.5) > 0.46 ? -1.4 : 0;
  });
  mould(p, limb([22, 23.4], [50, 23.4], 1.6), brass, 1.6);
  for (let i = 0; i < 7; i++) {
    const a = 0.32 + (i / 6) * (Math.PI - 0.64);
    const [x, y] = [36 + Math.cos(a) * 28, 28 + Math.sin(a) * 5];
    p.disc(x, y, 2, K);
    p.disc(x, y, 1.3, ['#ffd35c', '#ff7a6a', '#8ff0a8'][i % 3]);
  }
});

/* --- In the lairs, and on the way out of them. -------------------------------- */

const BONE: Ramp = [
  '#fff8e4',
  '#f0e2c0',
  '#d8c49c',
  '#b09870',
  '#7c6450',
  '#4c3a40',
];
/** A gate; its mouth, from (11, 27) to (29, 44), is the way in. */
export const gateSkull = art(48, 50, 24, 49, (p) => {
  const dx = 4;
  const dy = 6;
  const horn = (s: number) =>
    both(
      ...Array.from({ length: 9 }, (_, i) => {
        const at = (k: number): Point => [
          24 + s * (13 + Math.sin(k / 3.1) * 6.4),
          20 - k * 2,
        ];
        return limb(at(i), at(i + 1), 4.8 - i * 0.46, 4.4 - i * 0.46);
      })
    );
  for (const s of [-1, 1])
    mould(p, horn(s), tones('#a88a64'), 4, K, 0, (_, y) =>
      y % 4 === 0 ? -1.3 : y % 4 === 1 ? 0.7 : 0
    );
  const crack: Grain = (x, y) =>
    hash(Math.floor(x / 2), Math.floor(y / 2), 51) > 0.92 ? -0.7 : 0;
  // Jaw, cheekbones and dome.
  mould(p, slab(6 + dx, 27 + dy, 28, 20, 4), BONE, 5, K, -0.6, crack);
  mould(
    p,
    both(
      oval(20 + dx, 17 + dy, 17, 13),
      limb([5 + dx, 24 + dy], [11 + dx, 28 + dy], 3.6, 3),
      limb([35 + dx, 24 + dy], [29 + dx, 28 + dy], 3.6, 3),
      slab(8 + dx, 18 + dy, 24, 13, 4)
    ),
    BONE,
    9,
    K,
    0,
    crack
  );
  // Brows over deep sockets.
  for (const s of [-1, 1]) {
    const x = 20 + dx + s * 7.2;
    mould(p, oval(x, 19.4 + dy, 6, 5.6), BONE, 2, null, -2.4);
    p.round(x - 5, 15 + dy, 10, 9, 4, K);
    mould(
      p,
      limb([x - s * 4.6, 16 + dy], [x + s * 5.4, 12.6 + dy], 2),
      BONE,
      2.4,
      null,
      0.5
    );
  }
  p.poly(
    [
      [20 + dx, 20 + dy],
      [23.4 + dx, 26.4 + dy],
      [16.6 + dx, 26.4 + dy],
    ],
    K
  );
  p.rect(20 + dx, 22 + dy, 1, 4, BONE[3]);
  p.round(11 + dx, 27 + dy, 18, 17, 6, K);
  // Where it was once hit, and stitches in its forehead.
  for (const [a, b] of [
    [
      [28, 7],
      [30, 11],
    ],
    [
      [30, 11],
      [28, 14],
    ],
    [
      [30, 11],
      [33, 13],
    ],
  ])
    p.line(a[0] + dx, a[1] + dy, b[0] + dx, b[1] + dy, BONE[4]);
  p.rect(10 + dx, 9 + dy, 7, 1, '#ffffff');
  p.rect(9 + dx, 11 + dy, 3, 1, '#ffffff');
  for (const x of [9, 30]) p.rect(x + dx, 36 + dy, 1, 5, BONE[4]);
});
export const wonCrown = art(24, 18, 12, 16, (p) => {
  const { brass, red, blue } = ramps;
  mould(p, oval(12, 12, 9, 3), brass, 2, K, -2);
  mould(
    p,
    both(
      outline([
        [2, 15],
        [1.6, 5],
        [6.6, 10],
        [12, 2.4],
        [17.4, 10],
        [22.4, 5],
        [22, 15],
      ]),
      slab(2, 11, 20, 5, 1)
    ),
    brass,
    3,
    K,
    0.2
  );
  for (const [x, y] of [
    [2.4, 4],
    [12, 2.4],
    [21.6, 4],
  ])
    mould(p, oval(x, y, 1.7), red, 1.6);
  p.rect(3, 12, 18, 1, brass[4]);
  for (const [x, c] of [
    [6, blue],
    [11, red],
    [17, blue],
  ] as const) {
    p.rect(x, 13, 2, 2, c[2]);
    p.rect(x, 13, 1, 1, c[0]);
  }
});
/** The way back into the cave, standing on (0, 0). */
export const backDoor = art(56, 68, 28, 66, (p) => {
  const stone = tones('#6a7690');
  const arch = both(oval(28, 27, 24, 24), slab(4, 27, 48, 40, 0));
  const hole = both(oval(28, 28, 15.6, 16), slab(12.4, 28, 31.2, 50, 0));
  // Laid out of blocks around the opening.
  mould(p, without(arch, hole), stone, 4, K, 0, (x, y) => {
    const spot =
      hash(Math.floor(x / 3), Math.floor(y / 3), 61) > 0.85 ? -0.5 : 0;
    const joint =
      y > 28
        ? (y - 28) % 9
        : (((Math.atan2(y - 28, x - 28) / Math.PI) * 9 + 18) % 1) * 9;
    return joint < 0.9 ? -2 : joint < 2 ? 0.6 : spot;
  });
  // Light from inside: brighter towards the middle and the floor.
  dots(p, 12, 11, 32, 53, (x, y) => {
    const [u, v] = [x + 12.5, y + 11.5];
    if (!hole.has(u, v)) return;
    const deep = Math.min(
      16 - Math.abs(u - 28),
      v < 28 ? 16 - Math.hypot(u - 28, v - 28) : 16
    );
    const at = deep / 13 + (v - 30) / 90 + (hash(x, y, 62) - 0.5) * 0.12;
    return at < 0.1
      ? '#8a5030'
      : at < 0.28
        ? '#e0963c'
        : at < 0.52
          ? '#ffcf6a'
          : at < 0.86
            ? '#ffeaa8'
            : '#fffbe4';
  });
  // A keystone, moss, and a step.
  mould(
    p,
    outline([
      [22, 1.4],
      [34, 1.4],
      [31.4, 14],
      [24.6, 14],
    ]),
    stone,
    3,
    K,
    0.5
  );
  p.disc(28, 7, 2.4, stone[4]);
  p.disc(27.6, 6.6, 1.4, '#8fffe0');
  const moss = ramps.green;
  for (const [x, y, w] of [
    [5, 15, 6],
    [2.6, 31, 5],
    [46, 44, 6],
    [40, 6, 6],
  ])
    mould(
      p,
      ragged(oval(x + w / 2, y, w / 2 + 1, 1.8), 1, x),
      moss,
      2,
      null,
      -0.8,
      hairs(2)
    );
  mould(p, slab(1, 62.4, 54, 4, 1), stone, 2, K, 0.5);
});

/* --- market: what its signs are cut from. ------------------------------------- */

/** A ticket with a bite out of every corner, of thick paper. */
export const ticketSign = (w: number, h: number) =>
  art(w, h, 0, 0, (p) => {
    const { green } = ramps;
    const bites = [0, w].flatMap((x) => [0, h].map((y) => oval(x, y, 5, 5)));
    mould(
      p,
      without(slab(1, 1, w - 2, h - 2, 1), ...bites),
      green,
      3,
      K,
      0,
      woven
    );
    p.rect(8, 3, w - 16, 1, green[1]);
    p.rect(8, h - 4, w - 16, 1, green[1]);
    // Where it is torn off.
    for (const x of [7, w - 8])
      for (let y = 5; y < h - 4; y += 3) {
        p.rect(x, y, 1, 2, green[5]);
        p.rect(x + 1, y, 1, 2, green[1]);
      }
  });
/** A wooden sign that points the way out. */
export const exitSign = (w: number, h: number) =>
  art(w, h, 0, 0, (p) => {
    const { wood, steel } = ramps;
    const tip = outline([
      [1, 1],
      [w - h / 2, 1],
      [w - 1, h / 2],
      [w - h / 2, h - 1],
      [1, h - 1],
      [3, h * 0.7],
      [1.4, h * 0.45],
      [3, h * 0.25],
    ]);
    mould(p, tip, wood, 3, K, 0, planed);
    p.rect(3, Math.floor(h / 2), w - 8, 1, wood[4]);
    p.rect(3, Math.floor(h / 2) + 1, w - 9, 1, wood[1]);
    for (const x of [5, w - 14])
      for (const y of [3, h - 6]) rivet(p, x, y, steel);
  });
/** At the stall, on a string that somebody else draws. */
export const balloons = [ramps.red, ramps.blue].map((c) =>
  art(32, 44, 16, 20, (p) => {
    mould(
      p,
      outline([
        [15, 31],
        [17, 31],
        [20.6, 38],
        [16, 36.8],
        [11.4, 38],
      ]),
      c,
      2,
      K,
      -0.4
    );
    mould(
      p,
      both(
        oval(16, 16, 13, 14),
        outline([
          [6, 24],
          [26, 24],
          [16, 34],
        ])
      ),
      c,
      12
    );
    // A window in it, and the light that comes through from behind.
    p.round(8, 7, 4, 7, 2, '#ffffff');
    p.rect(9, 16, 2, 2, '#ffffff');
    for (let i = 0; i < 10; i++) {
      const a = 0.2 + i * 0.13;
      p.rect(16 + Math.cos(a) * 10.4, 16 + Math.sin(a) * 11.4, 1, 1, c[1]);
    }
    p.rect(14, 32, 4, 2, c[4]);
  })
);

/* --- Wheels, which turn: lit the same from every side, so the light does not
   turn with them. ------------------------------------------------------------- */

/** A gear, `r` big: teeth, a rim, spokes and a hub. */
export const gearWheel = (r: number, teeth: number, c: string, spokes = 5) => {
  const [glint, light, base, mid, dark, deep] = tones(c);
  const size = Math.ceil(r + 3) * 2;
  const m = size / 2;
  const small = r < 15;
  return art(size, size, m, m, (p) =>
    dots(p, 0, 0, size, size, (px, py) => {
      const [x, y] = [px + 0.5 - m, py + 0.5 - m];
      const far = Math.hypot(x, y);
      const a = Math.atan2(y, x) / TURN + 1;
      // How far it is into a tooth, from the middle of it.
      const t = Math.abs(((a * teeth) % 1) - 0.5) * 2;
      const edge = Math.min(r, r * 0.86 + Math.max(0, (0.62 - t) * r * 0.5));
      if (far > edge + (small ? 1 : 1.6)) return;
      if (far > edge) return K;
      const u = far / r;
      const hub = small ? 0.36 : 0.24;
      if (u < hub * 0.4) return K;
      if (u < hub)
        return u > hub * 0.86
          ? dark
          : u > hub * 0.66
            ? light
            : u > hub * 0.5
              ? base
              : dark;
      if (small)
        return u > 0.8 ? light : u > 0.66 ? base : u > 0.56 ? mid : dark;
      const from = (((a * spokes) % 1) - 0.5) * (TURN / spokes) * far;
      const arm = r * 0.1 + (u > 0.5 ? (u - 0.5) * r * 0.3 : 0);
      const [low, high] = [hub + 0.045, 0.64];
      if (u > low && u < high && Math.abs(from) > arm) {
        // A hole, with the thickness of the plate around it.
        const near = Math.min(
          (Math.abs(from) - arm) / r,
          (u - low) * 1,
          high - u
        );
        return near < 0.022 ? K : near < 0.06 ? deep : K;
      }
      // Bolts, on the rim and around the hub.
      const bolt = (many: number, at: number, wide: number) => {
        const q = ((((a * many) % 1) - 0.5) / many) * TURN * at * r;
        return Math.hypot(q, far - at * r) - wide;
      };
      const b = Math.min(bolt(spokes * 2, 0.75, 2.4), bolt(spokes, 0.33, 1.6));
      if (b < 1) return b < -1.2 ? glint : b < 0 ? light : deep;
      const worn =
        noise(Math.cos(a * TURN) * 6, Math.sin(a * TURN) * 6 + u * 9, 91) *
          0.5 +
        (hash(px, py, 92) - 0.5) * 0.35;
      if (edge - far < 2) return t < 0.3 ? glint : light;
      if (u > 0.84) return worn > 0.3 ? mid : base;
      if (u > 0.825) return deep;
      if (u > 0.805) return light;
      if (u > high) {
        if (u < high + 0.025) return light;
        return worn > 0.26 ? dark : worn < -0.36 ? base : mid;
      }
      const side = Math.abs(from) / arm;
      return side > 0.84 ? dark : side < 0.2 ? light : worn > 0.2 ? mid : base;
    })
  );
};

/* --- Paint. ------------------------------------------------------------------ */

/** A splash of it, `r` in the middle, with arms and drops around it; wet. */
export const splat = (r: number, c: string, seed: number) => {
  const m = Math.ceil(r * 1.5) + 4;
  const [, light, base, mid, dark] = tones(c);
  const wet: Ramp = ['#ffffff', light, base, base, mid, dark];
  return art(m * 2, m * 2, m, m, (p) => {
    const arms = Array.from({ length: 13 }, (_, k) => {
      const a = ((k + hash(seed, k) * 0.5) / 13) * TURN;
      const far = r * (1.06 + hash(k, seed, 3) * 0.32);
      const thick = 5 + hash(k, seed) * 8;
      const at = (d: number): Point => [
        m + Math.cos(a) * d,
        m + Math.sin(a) * d,
      ];
      return both(
        limb(at(r * 0.8), at(far), thick * 0.9, thick * 0.34),
        oval(...at(far), thick * 0.66)
      );
    });
    const drops = Array.from({ length: 6 }, (_, k) => {
      const a = hash(k, seed, 5) * TURN;
      return oval(
        m + Math.cos(a) * r * 1.42,
        m + Math.sin(a) * r * 1.42,
        1.6 + hash(k, seed, 6) * 1.8
      );
    });
    mould(p, both(oval(m, m, r - 3), ...arms), wet, 9, K, -0.2);
    for (const one of drops) mould(p, one, wet, 3);
    // Light runs along its rim, and pools where it is thick.
    for (let i = 0; i < 40; i++) {
      const a = Math.PI * (1.04 + i * 0.0115);
      const d = r * 0.72 + Math.sin(i / 5) * 1.5;
      if (i > 26 && i < 31) continue;
      p.rect(
        m + Math.cos(a) * d,
        m + Math.sin(a) * d,
        3,
        i < 27 ? 3 : 2,
        '#ffffff'
      );
    }
    for (let i = 0; i < 46; i++) {
      const a = 0.15 + i * 0.03;
      const d = r * 0.7 + Math.sin(i / 4) * 2;
      p.rect(
        m + Math.cos(a) * d,
        m + Math.sin(a) * d,
        2,
        2,
        i % 9 ? mid : light
      );
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = [
        m + (hash(i, seed, 7) - 0.5) * r * 1.1,
        m + (hash(i, seed, 8) - 0.3) * r * 0.9,
      ];
      const k = 1 + hash(i, seed, 9) * 2.4;
      p.disc(x, y, k, mid);
      p.rect(x - 1, y - 1, 1, 1, light);
    }
  });
};
