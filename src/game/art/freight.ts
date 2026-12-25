/*
 * What brings and takes the freight: old lorries of wood and iron, and the
 * housings with a lens that stand at both ends of a belt.
 */
import {
  limb,
  mould,
  outline,
  oval,
  type Point,
  type Ramp,
  ramps,
  rivet,
  slab,
  without,
} from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

/** A closed shape that goes through all the points without a corner. */
const curved = (points: readonly Point[]) => {
  const n = points.length;
  return outline(
    points.flatMap((b, i) => {
      const [a, c, d] = [
        points[(i + n - 1) % n],
        points[(i + 1) % n],
        points[(i + 2) % n],
      ];
      return Array.from({ length: 6 }, (_, k): Point => {
        const u = k / 6;
        const at = (j: 0 | 1) =>
          b[j] +
          0.5 *
            u *
            (c[j] -
              a[j] +
              u *
                (2 * a[j] -
                  5 * b[j] +
                  4 * c[j] -
                  d[j] +
                  u * (3 * (b[j] - c[j]) + d[j] - a[j])));
        return [at(0), at(1)];
      });
    })
  );
};

/* --- the lorry ---------------------------------------------------------------------------- */

/** The ground in its pictures, and how high the middle of a wheel is. */
const LOW = 62;
const AXLE = LOW - 9;

/** Worn paint, for things that have been down here for a while. */
const worn = {
  red: ['#eab08c', '#cc7256', '#a2483a', '#763134', '#50242f', '#381b28'],
  green: ['#c4d49a', '#86a468', '#547a4e', '#385840', '#273f35', '#1c2d2b'],
  blue: ['#b4ccd4', '#7a9cac', '#4e7086', '#365068', '#26384e', '#1b273a'],
  copper: ['#e8a878', '#bc7850', '#8c5240', '#643a36', '#452833', '#2e1c28'],
  ochre: ['#f2d694', '#d4a654', '#a87a38', '#7a542c', '#533826', '#3a2720'],
} as const satisfies Record<string, Ramp>;

/** A tyre of iron around a wheel of wood, with a hub of brass. */
const wheel = art(21, 21, 10.5, 10.5, (p) => {
  mould(p, without(oval(10.5, 10.5, 9.4), oval(10.5, 10.5, 7)), ramps.slate, 3);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const [x, y] = [Math.cos(a) * 7, Math.sin(a) * 7];
    p.line(10 - x, 10 - y, 10 + x, 10 + y, K, 3);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const [x, y] = [Math.cos(a) * 7, Math.sin(a) * 7];
    p.line(10 - x, 10 - y, 10 + x, 10 + y, ramps.wood[i === 1 ? 2 : 1], 1);
  }
  mould(p, oval(10.5, 10.5, 2.8), ramps.brass, 3);
});

/** Where its wheels are, for a bed that is `long`. */
const axles = (long: number) => [long * 0.29, long + 25];

/** A strip of iron bent over the wheel at x, and the leaves of its spring. */
function guard(p: Pen, x: number, paint: Ramp) {
  p.disc(x, AXLE, 10.5, '#14101c');
  for (let i = 0; i < 3; i++)
    p.rect(
      x - 8 + i * 2,
      AXLE - 9 + i * 2,
      16 - i * 4,
      1,
      ramps.steel[3 + (i % 2)]
    );
  const bend = curved([
    [x - 15, AXLE + 4],
    [x - 13, AXLE - 6],
    [x - 6, AXLE - 13],
    [x + 4, AXLE - 14],
    [x + 12, AXLE - 8],
    [x + 16, AXLE + 3],
  ]);
  mould(p, without(bend, oval(x, AXLE + 1.5, 11.6, 12)), paint, 3, K, 0.3);
}

/** The bed: planks with iron over them, as many as it takes. */
function bed(p: Pen, long: number, high: number) {
  const n = high / 9;
  for (let i = 0; i < n; i++) {
    const y = LOW - 12 - high + i * 9;
    mould(p, slab(2, y, long - 3, 8, 2), ramps.wood, 3, K, i % 2 ? -0.5 : 0);
    // Its grain, a knot, and a crack from one end.
    for (let k = 0; k * 13 < long - 16; k++)
      p.rect(
        8 + k * 13 + ((i * 5) % 9),
        y + 3 + ((k + i) % 2) * 2,
        5 + (k % 3) * 2,
        1,
        ramps.wood[3]
      );
    p.rect(14 + ((i * 23) % (long - 28)), y + 3, 2, 2, ramps.wood[4]);
    p.rect(long - 8 - i * 2, y + 5, 6, 1, ramps.wood[4]);
  }
  for (const x of [6, long / 2, long - 6]) {
    mould(
      p,
      slab(x - 2.5, LOW - 14 - high, 5, high + 4, 1.5),
      ramps.slate,
      2,
      K,
      1
    );
    for (let y = LOW - 11 - high; y < LOW - 13; y += 9)
      rivet(p, x - 1, y + 1, ramps.steel);
  }
}

function body(p: Pen, long: number, paint: Ramp, high: number) {
  const [rear, front] = axles(long);
  // The chimney behind the cab, copper with a brass lip.
  mould(
    p,
    limb([long + 1, LOW - 14], [long + 1, LOW - 52], 2.2),
    worn.copper,
    2,
    K,
    -1
  );
  mould(p, slab(long - 3, LOW - 55, 8, 4, 1.5), ramps.brass, 2);
  // Two beams of iron carry everything.
  mould(p, slab(2, LOW - 14, long + 41, 6, 1.5), ramps.slate, 3, K, 0.8);
  for (let x = 6; x < long + 38; x += 9)
    p.rect(x, LOW - 12, 1, 1, ramps.steel[1]);
  bed(p, long, high);

  // The cab is open: a seat, the wheel to steer, and the dark behind it.
  p.rect(long + 5, LOW - 44, 17, 24, '#1c1624');
  mould(
    p,
    limb([long + 8, LOW - 34], [long + 8, LOW - 24], 2.4),
    ramps.wood,
    3,
    K,
    -1
  );
  p.line(long + 19, LOW - 24, long + 15, LOW - 32, ramps.steel[3], 1);
  p.line(long + 12, LOW - 30, long + 18, LOW - 34, ramps.brass[2], 1);
  // Its side is cut out low, where he climbs in.
  mould(
    p,
    curved([
      [long + 4, LOW - 10],
      [long + 4, LOW - 28],
      [long + 7, LOW - 30],
      [long + 11, LOW - 23],
      [long + 17, LOW - 22],
      [long + 22, LOW - 28],
      [long + 26, LOW - 28],
      [long + 26, LOW - 10],
    ]),
    paint,
    4
  );
  p.line(long + 10, LOW - 19, long + 10, LOW - 13, paint[4], 1);
  p.line(long + 19, LOW - 19, long + 19, LOW - 13, paint[4], 1);
  p.rect(long + 17, LOW - 18, 2, 1, ramps.brass[1]);
  // Posts of wood, a pane in a frame of brass, and a roof of boards.
  mould(
    p,
    limb([long + 5, LOW - 28], [long + 5, LOW - 47], 1.5),
    ramps.wood,
    2
  );
  p.line(long + 24, LOW - 29, long + 21, LOW - 46, K, 4);
  p.line(long + 24, LOW - 29, long + 21, LOW - 46, ramps.brass[2], 2);
  p.line(long + 23, LOW - 31, long + 21, LOW - 44, '#bfe4ec', 1);
  mould(
    p,
    curved([
      [long - 1, LOW - 45],
      [long + 1, LOW - 49],
      [long + 12, LOW - 53],
      [long + 25, LOW - 49],
      [long + 29, LOW - 45],
      [long + 25, LOW - 44],
      [long + 12, LOW - 47],
      [long + 3, LOW - 44],
    ]),
    ramps.wood,
    3,
    K,
    0.2
  );

  // The bonnet gets narrower towards the front, with slits for the heat.
  mould(
    p,
    curved([
      [long + 24, LOW - 11],
      [long + 24, LOW - 29],
      [long + 28, LOW - 33],
      [long + 37, LOW - 31],
      [long + 40, LOW - 27],
      [long + 40, LOW - 11],
    ]),
    paint,
    5
  );
  for (let i = 0; i < 4; i++) {
    p.rect(long + 28 + i * 2, LOW - 27, 1, 5, paint[5]);
    p.rect(long + 29 + i * 2, LOW - 27, 1, 5, paint[1]);
  }
  // A strap over it, and the brass at its end with a cap to fill it.
  p.rect(long + 26, LOW - 28, 1, 14, ramps.brass[2]);
  mould(p, slab(long + 38, LOW - 29, 6, 19, 2.5), ramps.brass, 3);
  for (let y = LOW - 25; y < LOW - 13; y += 2)
    p.rect(long + 40, y, 3, 1, ramps.brass[4]);
  mould(p, oval(long + 41, LOW - 30, 1.6), ramps.brass, 2);

  guard(p, rear, ramps.slate);
  guard(p, front, paint);
  // The step between the wheels.
  mould(p, slab(rear + 15, LOW - 9, front - rear - 29, 4, 1.5), ramps.wood, 2);
  // A lantern on an arm, a hook at the front, and a red light at the back.
  p.line(long + 40, LOW - 18, long + 45, LOW - 18, K, 2);
  mould(p, slab(long + 42.5, LOW - 24, 6, 8, 2), ramps.brass, 2, K, -0.6);
  p.rect(long + 44, LOW - 22, 3, 4, '#fff4c0');
  p.rect(long + 45, LOW - 21, 1, 2, '#ffffff');
  mould(
    p,
    limb([long + 42, LOW - 11], [long + 46, LOW - 11], 1.8),
    ramps.steel,
    2
  );
  mould(p, oval(2.5, LOW - 16, 2, 2.4), ramps.red, 2);
}

/** What is behind the load: the other side of the bed. */
const behind = (long: number, high: number) =>
  art(long, high + 2, 0, high, (p) =>
    mould(p, slab(1, 1, long - 2, high - 2, 5), ramps.slate, 3, K, -1.4)
  );

const lorry = (long: number, paint: Ramp, high: number) =>
  art(long + 52, LOW + 2, 0, LOW, (p) => body(p, long, paint, high));

const BED = 48;
const bedBack = behind(BED, 22);
const lorries = [worn.red, worn.blue, worn.green, worn.ochre].map((c) =>
  lorry(BED, c, 18)
);
/**
 * A lorry with the middle of its bed at x, on the ground at y. `press` is how
 * far its load pushes it down; `load` draws what lies in the bed.
 */
export function truck(
  p: Pen,
  x: number,
  y: number,
  paint: number,
  press: number,
  load: () => void
) {
  const left = x - BED / 2;
  bedBack(p, left, y - 12 + press);
  p.at(0, press, load);
  lorries[paint % lorries.length](p, left, y + press);
  for (const at of axles(BED)) wheel(p, left + at, y - 9, x / 9);
}

const LONG = 64;
const stakes = lorry(LONG, worn.green, 27);
/** One with high sides, that hides what is in it. */
export function stakeTruck(p: Pen, left: number, y: number) {
  stakes(p, left, y);
  for (const at of axles(LONG)) wheel(p, left + at, y - 9);
}

/* --- the housings -------------------------------------------------------------------------- */

interface Housing {
  shell: Ramp;
  trim: Ramp;
  high: number;
  /** What its lens shows, around its middle. */
  lens: (p: Pen, x: number, y: number) => void;
  lamp: Ramp;
}

/**
 * The front of a housing: round like a kettle at the back, with a ring around
 * the side where the belt goes in. The one with `way` 1 opens to the right.
 */
const housing = (way: 1 | -1, { shell, trim, high, lens, lamp }: Housing) =>
  art(46, high + 12, 23, high + 10, (p) => {
    const low = high + 10;
    const at = (x: number) => (way > 0 ? 46 - x : x);
    const to = (x: number, up: number): Point => [at(x), low - up];
    const h = (part: number) => 13 + (high - 13) * part;
    // A pipe out of its back, down into the foot.
    mould(p, limb(to(37, h(0.62)), to(42, h(0.4)), 2.6), ramps.slate, 3);
    mould(p, limb(to(42, h(0.4)), to(41, 12), 2.6), ramps.slate, 3);
    mould(p, limb(to(41, 12), to(33, 6), 2.6), ramps.slate, 3);
    for (const up of [h(0.32), h(0.18)])
      mould(p, limb(to(39.5, up), to(44, up), 1.4), trim, 2);
    // The foot.
    mould(
      p,
      curved([
        to(14, 16),
        to(32, 16),
        to(30, 9),
        to(37, 4),
        to(38, 1),
        to(9, 1),
        to(10, 4),
        to(16, 9),
      ]),
      trim,
      6
    );
    // The lamp on top.
    mould(p, oval(at(20), low - high, 5, 6), lamp, 5);
    // The shell.
    mould(
      p,
      curved([
        to(5, h(0.95)),
        to(13, h(1)),
        to(24, h(0.99)),
        to(33, h(0.86)),
        to(39, h(0.62)),
        to(40, h(0.36)),
        to(35, h(0.12)),
        to(25, 13),
        to(12, 12),
        to(5, 14),
      ]),
      shell,
      15
    );
    // A seam that follows it, with screws.
    const seam = [
      [27, h(0.9)],
      [33, h(0.72)],
      [35.5, h(0.5)],
      [34.5, h(0.3)],
      [30, h(0.13)],
    ];
    for (const [x, up] of seam) rivet(p, at(x) - 1, low - up - 1, shell);
    // The lens.
    const [cx, cy] = to(20, h(0.63));
    mould(p, oval(cx, cy, 10.5), trim, 4);
    mould(p, oval(cx, cy, 7.5), ramps.slate, 8, K, -1.5);
    lens(p, cx, cy);
    for (let i = 0; i < 3; i++) p.rect(cx - 5 + i, cy - 3 - i, 2, 1, '#ffffff');
    // Slots for the air, as a fan.
    for (let i = 0; i < 3; i++) {
      const up = h(0.24) - i * 3;
      const wide = 7 - i * 1.6;
      p.rect(cx - wide, low - up, wide * 2, 1, shell[5]);
      p.rect(cx - wide, low - up + 1, wide * 2, 1, shell[1]);
    }
    // The ring around the way in.
    mould(p, limb(to(5, h(0.95)), to(5, 13), 3), trim, 4);
  });

const pair = (made: Housing) => {
  const [left, right] = [housing(1, made), housing(-1, made)];
  return (p: Pen, x: number, y: number, way: 1 | -1) =>
    (way > 0 ? left : right)(p, x, y);
};

/** Reads labels, with a red beam. */
export const scanner = pair({
  shell: ramps.teal,
  trim: ramps.brass,
  high: 66,
  lamp: ramps.red,
  lens: (p, x, y) => {
    for (const [dx, w] of [
      [-5, 1],
      [-3, 2],
      [0, 1],
      [2, 1],
      [4, 2],
    ])
      p.rect(x + dx, y - 3, w, 7, '#fff4dc');
    p.rect(x - 7, y, 14, 1, '#ff5a4a');
    p.rect(x - 5, y + 1, 10, 1, '#a02838');
  },
});
/** Where the values queue: a warm light behind its glass. */
export const booth = pair({
  shell: ramps.steel,
  trim: ramps.brass,
  high: 68,
  lamp: ramps.orange,
  lens: (p, x, y) => {
    p.disc(x, y, 5.5, '#a8502a');
    p.disc(x, y, 4, '#f0a03c');
    p.disc(x, y, 2, '#fff0b0');
  },
});
/** Paper goes in and comes out. */
export const feeder = pair({
  shell: ramps.blue,
  trim: ramps.steel,
  high: 58,
  lamp: ramps.green,
  lens: (p, x, y) => {
    p.rect(x - 4, y - 5, 8, 10, '#fff4dc');
    p.rect(x - 4, y + 5, 8, 1, '#a08870');
    for (const [dy, w] of [
      [-3, 5],
      [-1, 6],
      [1, 4],
      [3, 5],
    ])
      p.rect(x - 3, y + dy, w, 1, '#5a6a9c');
  },
});
