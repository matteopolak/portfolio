/*
 * What brings and takes the freight: little pickups with round noses, and the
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

/* --- the pickup ---------------------------------------------------------------------------- */

/** The ground in its pictures, and how high the middle of a wheel is. */
const LOW = 62;
const AXLE = LOW - 9;

const wheel = art(21, 21, 10.5, 10.5, (p) => {
  mould(p, oval(10.5, 10.5, 9), ramps.slate, 3);
  mould(p, oval(10.5, 10.5, 5.6), ramps.cream, 2, null, -0.6);
  mould(p, oval(10.5, 10.5, 4), ramps.steel, 4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    p.rect(10 + Math.cos(a) * 2.6, 10 + Math.sin(a) * 2.6, 1, 1, K);
  }
});

/** Where its wheels are, for a bed that is `long`. */
const axles = (long: number) => [long * 0.29, long + 25];

/** The mudguard over a wheel at x. */
function guard(p: Pen, x: number, paint: Ramp, nose = 0) {
  p.disc(x, AXLE, 11, '#14101c');
  mould(
    p,
    without(
      curved([
        [x - 17, AXLE + 3],
        [x - 14, AXLE - 6],
        [x - 7, AXLE - 14],
        [x + 3, AXLE - 16],
        [x + 11 + nose, AXLE - 11],
        [x + 15 + nose, AXLE - 2],
        [x + 14 + nose, AXLE + 3],
      ]),
      oval(x, AXLE + 1, 10.5)
    ),
    paint,
    6,
    K,
    0.5
  );
}

/** The bed, seen from the side: painted steel, or boards between stakes. */
function bed(p: Pen, long: number, paint: Ramp, boards: boolean) {
  const top = boards ? LOW - 42 : LOW - 27;
  if (boards) {
    for (const [i, y] of [top + 3, top + 12, top + 21].entries()) {
      mould(p, slab(2, y, long - 3, 8, 3.5), ramps.wood, 4, K, (i % 2) * 0.4);
      for (let k = 0; k < 5; k++)
        p.rect(7 + k * 12 + i * 4, y + 3 + (k % 2) * 2, 6, 1, ramps.wood[3]);
    }
    for (const x of [6, long / 2, long - 5]) {
      mould(p, limb([x, top + 1], [x, top + 30], 2.2), ramps.steel, 3);
      for (const y of [6, 15, 24]) p.rect(x - 0.5, top + y, 1, 1, K);
    }
  }
  mould(
    p,
    curved([
      [1, LOW - 22 + (boards ? 5 : 0)],
      [6, LOW - 25 + (boards ? 5 : 0)],
      [long - 4, LOW - 25 + (boards ? 5 : 0)],
      [long + 4, LOW - 23 + (boards ? 5 : 0)],
      [long + 4, LOW - 11],
      [long / 2, LOW - 9],
      [5, LOW - 10],
      [1, LOW - 14],
    ]),
    paint,
    7
  );
  if (!boards) {
    // A rolled rim, and a strip of chrome along it.
    mould(p, limb([3, top + 1], [long, top + 1], 2.4), paint, 3, K, 0.6);
    p.rect(9, LOW - 18, long - 12, 1, ramps.steel[1]);
    p.rect(9, LOW - 17, long - 12, 1, paint[4]);
  }
}

function body(p: Pen, long: number, paint: Ramp, boards: boolean) {
  const [rear, front] = axles(long);
  mould(p, limb([5, LOW - 9], [long + 38, LOW - 9], 3), ramps.slate, 3);
  bed(p, long, paint, boards);
  // The cab under its round roof, then the bonnet that swells towards the nose.
  mould(
    p,
    curved([
      [long + 1, LOW - 9],
      [long, LOW - 28],
      [long + 2, LOW - 42],
      [long + 9, LOW - 49],
      [long + 18, LOW - 48],
      [long + 25, LOW - 39],
      [long + 29, LOW - 27],
      [long + 29, LOW - 9],
    ]),
    paint,
    9
  );
  mould(
    p,
    curved([
      [long + 23, LOW - 10],
      [long + 23, LOW - 27],
      [long + 31, LOW - 30],
      [long + 39, LOW - 27],
      [long + 43, LOW - 19],
      [long + 42, LOW - 10],
    ]),
    paint,
    8,
    K,
    0.3
  );
  // Air for the engine, between two strips of chrome.
  for (let i = 0; i < 3; i++) {
    p.rect(long + 28, LOW - 25 + i * 2, 7 - i, 1, paint[4]);
    p.rect(long + 28, LOW - 24 + i * 2, 7 - i, 1, paint[1]);
  }
  // One pane of glass around the corner, with a bar in it.
  mould(
    p,
    curved([
      [long + 5, LOW - 30],
      [long + 5, LOW - 40],
      [long + 11, LOW - 44],
      [long + 18, LOW - 43],
      [long + 23, LOW - 35],
      [long + 24, LOW - 30],
      [long + 14, LOW - 29],
    ]),
    ramps.blue,
    12,
    K,
    1.2
  );
  for (let i = 0; i < 6; i++)
    p.rect(long + 13 - i, LOW - 41 + i, 2, 1, '#f4fcff');
  for (let i = 0; i < 3; i++)
    p.rect(long + 14 - i, LOW - 37 + i, 1, 1, '#f4fcff');
  p.line(long + 18, LOW - 43, long + 19, LOW - 30, K, 1);
  // The door and its handle.
  p.line(long + 4, LOW - 28, long + 4, LOW - 12, paint[4], 1);
  p.line(long + 21, LOW - 28, long + 17, LOW - 14, paint[4], 1);
  mould(p, limb([long + 7, LOW - 24], [long + 11, LOW - 24], 1.4), ramps.steel);
  guard(p, rear, paint);
  guard(p, front, paint, 2);
  // The step between the mudguards.
  mould(
    p,
    limb([rear + 15, LOW - 8], [front - 15, LOW - 8], 2.2),
    ramps.steel,
    3
  );
  // A lamp on the mudguard, the bumper, and a light at the back.
  mould(p, oval(long + 39, LOW - 23, 4.5, 4.5), ramps.steel, 4);
  mould(p, oval(long + 40.5, LOW - 23, 3, 3.6), ramps.brass, 5, null, 1);
  mould(p, limb([long + 38, LOW - 9], [long + 44, LOW - 9], 2.6), ramps.steel);
  mould(p, oval(3, LOW - 15, 2.4, 3), ramps.red, 3);
}

/** What is behind the load: the other side of the bed. */
const behind = (long: number, high: number) =>
  art(long, high + 2, 0, high, (p) =>
    mould(p, slab(1, 1, long - 2, high - 2, 5), ramps.slate, 3, K, -1.4)
  );

const pickup = (long: number, paint: Ramp, boards = false) =>
  art(long + 50, LOW + 2, 0, LOW, (p) => body(p, long, paint, boards));

const BED = 48;
const bedBack = behind(BED, 22);
const pickups = [ramps.red, ramps.blue, ramps.green, ramps.orange].map((c) =>
  pickup(BED, c)
);
/**
 * A pickup with the middle of its bed at x, on the ground at y. `press` is how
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
  pickups[paint % pickups.length](p, left, y + press);
  for (const at of axles(BED)) wheel(p, left + at, y - 9, x / 9);
}

const LONG = 64;
const stakes = pickup(LONG, ramps.red, true);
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
