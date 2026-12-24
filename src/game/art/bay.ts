/* The bay of the big drill: towers, a crane, fuel, and what holds it upright. */
import {
  both,
  limb,
  mould,
  oval,
  ramps,
  rivet,
  slab,
  TURN,
  without,
  type Point,
  type Ramp,
} from '../engine/mould.ts';
import { art, blink, ease, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { gauge, lamp, valve } from '../world/scenery.ts';

/** What is far behind is darker, and bluer. */
const FAR: Ramp = [
  '#5a6c88',
  '#46546c',
  '#384459',
  '#2c3648',
  '#212938',
  '#171d29',
];
const NEAR: Ramp = [
  '#8a9cba',
  '#64759a',
  '#4c5a78',
  '#3a475f',
  '#2b3548',
  '#1d2431',
];
const RUST: Ramp = [
  '#e8a860',
  '#bc7436',
  '#8f5228',
  '#6b3c22',
  '#4a2a1e',
  '#301c18',
];
/** The floor in the picture of a room. */
const FLOOR = 224;
/** From the middle of the ship to the middle of a tower, and half of one. */
const [AWAY, HALF] = [92, 13];

/** Yellow and black, for wherever something moves. */
function hazard(p: Pen, x: number, y: number, w: number, h = 4) {
  p.rect(x - 1, y - 1, w + 2, h + 2, K);
  for (let i = 0; i < w; i++)
    for (let k = 0; k < h; k++)
      p.rect(x + i, y + k, 1, 1, (i + k) % 8 < 4 ? '#c89a34' : '#2a2434');
}

/** A tower of steel, with a deck at each of `decks` and a ladder inside. */
function tower(p: Pen, x: number, top: number, decks: readonly number[]) {
  // Crossed bars from deck to deck, thinner than its legs.
  const floors = [top, ...decks, FLOOR];
  floors.slice(1).forEach((low, i) => {
    const high = floors[i];
    const n = Math.max(1, Math.round((low - high) / 30));
    for (let k = 0; k < n; k++) {
      const [a, b] = [k, k + 1].map((at) => high + ((low - high) * at) / n);
      const bar = (from: Point, to: Point) =>
        mould(p, limb(from, to, 1.5), FAR, 2);
      bar([x + HALF, a + 2], [x - HALF, b - 2]);
      bar([x - HALF, a + 2], [x + HALF, b - 2]);
      mould(p, oval(x, (a + b) / 2, 3.5), NEAR, 3);
      if (k) mould(p, slab(x - HALF, a - 2, HALF * 2, 4, 1), FAR, 2);
    }
  });
  for (const s of [-1, 1]) {
    const lx = x + s * HALF;
    mould(p, slab(lx - 3.5, top, 7, FLOOR - top, 2), NEAR, 3);
    for (let y = top + 9; y < FLOOR - 8; y += 15) rivet(p, lx - 1, y, NEAR);
    // Spread feet, bolted down.
    mould(
      p,
      both(slab(lx - 8, FLOOR - 6, 16, 7, 2), slab(lx - 5, FLOOR - 13, 10, 10)),
      NEAR,
      4
    );
  }
  for (const y of decks) {
    mould(p, slab(x - HALF - 9, y - 3, HALF * 2 + 18, 7, 2), NEAR, 3);
    for (let k = -HALF - 6; k < HALF + 6; k += 5)
      p.rect(x + k, y + 1, 3, 1, FAR[5]);
    // Railings, and struts below that carry it.
    for (const s of [-1, 1]) {
      const at = x + s * (HALF + 7);
      mould(p, limb([at, y - 16], [at, y - 4], 1), RUST, 2);
      mould(p, limb([at, y + 4], [x + s * (HALF + 2), y + 13], 1.4), NEAR, 2);
    }
    for (const up of [16, 10])
      mould(p, slab(x - HALF - 8, y - up, HALF * 2 + 16, 2, 0), RUST, 2);
  }
}

/** The beam under the roof with a trolley, and a hook on its chain. */
function crane(p: Pen, from: number, to: number, at: number) {
  const y = 41;
  for (let x = from + 14; x < to; x += 58)
    mould(p, slab(x - 4, 26, 8, 16, 1), FAR, 3);
  mould(p, slab(from, y, to - from, 4, 1), NEAR, 3);
  p.rect(from + 1, y + 4, to - from - 2, 5, NEAR[4]);
  mould(p, slab(from, y + 9, to - from, 4, 1), NEAR, 3);
  for (let x = from + 6; x < to - 6; x += 12) p.rect(x, y + 4, 2, 5, NEAR[2]);
  for (const s of [-1, 1]) mould(p, oval(at + s * 8, y + 13, 4), NEAR, 3);
  mould(p, slab(at - 14, y + 15, 28, 13, 4), RUST, 5);
  hazard(p, at - 9, y + 20, 18, 3);
  for (let k = 0; k < 9; k++) {
    const cy = y + 29 + k * 4;
    p.rect(at - 2, cy, 4, 5, K);
    p.rect(at - 1, cy, k % 2 ? 1 : 2, 4, NEAR[k % 2 ? 1 : 2]);
  }
  mould(p, slab(at - 6, y + 64, 12, 9, 3), RUST, 4);
  mould(
    p,
    both(
      without(oval(at, y + 82, 8), oval(at, y + 81, 4.5), {
        ...slab(at - 12, y + 70, 11, 13, 0),
      }),
      slab(at - 2, y + 72, 4, 6, 1)
    ),
    NEAR,
    3
  );
}

/** A standing tank on legs, with a stripe of its own colour. */
function tank(p: Pen, x: number, high: number, hue: Ramp) {
  const top = FLOOR - 12 - high;
  for (const s of [-1, 1])
    mould(p, limb([x + s * 11, FLOOR - 20], [x + s * 14, FLOOR], 2.4), NEAR, 3);
  mould(p, slab(x - 18, top, 36, high, 15), NEAR, 15);
  mould(p, slab(x - 18, top + high * 0.42, 36, 11, 1), hue, 9, null);
  for (const y of [top + 15, top + high - 16]) {
    mould(p, slab(x - 19, y, 38, 4, 1), NEAR, 3);
    for (const k of [-14, -5, 4, 12]) rivet(p, x + k, y, NEAR);
  }
  gauge(p, x + 1, top + 27, -0.6);
  mould(p, slab(x - 4, top - 5, 8, 7, 2), NEAR, 3);
}

/** A big fan behind bars. */
function fan(p: Pen, x: number, y: number) {
  mould(p, oval(x, y, 47), NEAR, 7);
  p.disc(x, y, 38, K);
  p.disc(x, y, 37, '#0a0e15');
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TURN + 0.3;
    const on = (d: number, off: number): Point => [
      x + Math.cos(a + off) * d,
      y + Math.sin(a + off) * d,
    ];
    mould(p, both(limb(on(9, 0), on(31, 0.35), 4, 7)), FAR, 5);
  }
  mould(p, oval(x, y, 9), NEAR, 8);
  rivet(p, x - 1, y - 1, NEAR);
  mould(p, without(oval(x, y, 24), oval(x, y, 22)), RUST, 2);
  for (const a of [0.2, 1.25, 2.3])
    for (const s of [-1, 1])
      mould(
        p,
        limb(
          [x + Math.cos(a) * 10 * s, y + Math.sin(a) * 10 * s],
          [x + Math.cos(a) * 40 * s, y + Math.sin(a) * 40 * s],
          1
        ),
        RUST,
        2
      );
  for (let k = 0; k < 10; k++)
    rivet(
      p,
      Math.round(x + Math.cos((k / 10) * TURN) * 42) - 1,
      Math.round(y + Math.sin((k / 10) * TURN) * 42) - 1,
      NEAR
    );
}

/** A bent pipe through all of these points. */
function line(p: Pen, points: readonly Point[], thick: number, ramp: Ramp) {
  mould(
    p,
    both(...points.slice(1).map((to, i) => limb(points[i], to, thick))),
    ramp,
    thick
  );
  for (const [x, y] of points.slice(1, -1))
    mould(p, oval(x, y, thick + 2), ramp, thick);
}

/** All that stands still in there; `mx` is the middle of the ship. */
export function paintBay(p: Pen, _: () => number, mx: number) {
  fan(p, mx - 196, 116);
  crane(p, mx - 300, mx + 262, mx + 146);
  // From the tanks to both towers, along the wall.
  line(
    p,
    [
      [mx + 178, 150],
      [mx + 146, 150],
      [mx + 146, 196],
      [mx + AWAY, 196],
    ],
    3.5,
    RUST
  );
  line(
    p,
    [
      [mx + 226, 128],
      [mx + 226, 100],
      [mx + AWAY, 100],
    ],
    3,
    NEAR
  );
  valve(p, mx + 146, 173, '#8f3028', '#d8604c');
  tank(p, mx + 190, 92, ramps.brass);
  tank(p, mx + 232, 78, ramps.teal);
  tower(p, mx - AWAY, 54, [104, 160]);
  tower(p, mx + AWAY, 54, [104, 160]);
  for (const s of [-1, 1]) {
    // Wedges under the ship, and the edge of the table that it stands on.
    mould(p, slab(mx + s * 60 - 13, FLOOR - 9, 26, 10, 2), NEAR, 4);
    hazard(p, mx + s * 60 - 10, FLOOR - 6, 20);
  }
  for (const x of [mx - 262, mx - 134, mx + 128])
    lamp(p, x, 74, ['#3a475f', '#51617f', '#93a6c4']);
}

/* --- What lets go of it ------------------------------------------------- */

const REACH = 40;
/** An arm with a rubber jaw, from its hinge at (0, 0) to the left. */
const arm = art(REACH + 14, 20, REACH + 7, 10, (p) => {
  const y = 10;
  mould(p, limb([REACH + 6, y - 4], [12, y - 3], 1.6), ramps.steel, 2);
  mould(p, limb([REACH + 6, y + 4], [12, y + 3], 1.6), ramps.steel, 2);
  for (let x = 14; x < REACH; x += 9)
    mould(p, limb([x, y + 3], [x + 8, y - 3], 1), ramps.steel, 2);
  mould(p, slab(4, y - 7, 8, 14, 2), ramps.orange, 4);
  mould(p, slab(1, y - 8, 4, 16, 2), ramps.slate, 3);
  mould(p, oval(REACH + 7, y, 5.5), ramps.orange, 5);
  rivet(p, REACH + 6, y - 1, ramps.steel);
});

/** Holds the ship over (0, 0), a place on the floor, until `gone` is 1. */
export function drawHold(p: Pen, gone: number, t: number) {
  const { g } = p;
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    // The hose falls off first, and swings under its deck.
    const off = ease(gone / 0.5);
    const sway = Math.sin(t * 5) * off * (1 - gone) * 5;
    const from = [AWAY - 16, -64] as const;
    const to = [42 + off * 30 + sway, -44 + off * 30] as const;
    for (const [wide, c] of [
      [4, K],
      [2, '#b4583a'],
    ] as const) {
      let [ax, ay] = from as readonly [number, number];
      for (let i = 1; i <= 9; i++) {
        const u = i / 9;
        const bx = from[0] + (to[0] - from[0]) * u;
        const by =
          from[1] +
          (to[1] - from[1]) * u +
          Math.sin(u * Math.PI) * 13 * (1 - off * 0.6);
        p.line(ax, ay, bx, by, c, wide);
        [ax, ay] = [bx, by];
      }
    }
    p.rect(to[0] - 3, to[1] - 3, 6, 6, K);
    p.rect(to[0] - 2, to[1] - 2, 4, 4, '#e0b050');
    // Both jaws let go, one after the other, and fold up.
    [-72, -34].forEach((y, i) => {
      const u = ease((gone - 0.15 - i * 0.2) / 0.5);
      arm(p, 82, y, u * 1.35);
    });
    // A lamp on every tower, quicker once it goes.
    const lit = blink(t * (gone ? 3 : 1) + (s > 0 ? 0.5 : 0));
    p.rect(AWAY - 3, -176, 6, 6, K);
    p.rect(AWAY - 2, -175, 4, 4, lit ? '#ff6a5a' : '#6a2430');
    g.restore();
  }
}
