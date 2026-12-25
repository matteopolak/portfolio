/*
 * What the daemon and the merge conflict are made of. Every part turns around
 * its own joint, so that they can be posed.
 */
import {
  both,
  limb,
  mould,
  outline,
  oval,
  ramps,
  rivet,
  slab,
  TURN,
  without,
  type Point,
  type Ramp,
} from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';

/* --- The daemon. ---------------------------------------------------------- */

const skin: Ramp = [
  '#ffb08a',
  '#ee6450',
  '#c03444',
  '#8c2038',
  '#5e1430',
  '#3a0e24',
];
const dusk: Ramp = [
  '#d8a0ec',
  '#9a58bc',
  '#6c3494',
  '#4a2070',
  '#32144e',
  '#200c34',
];
const bone: Ramp = [
  '#fffdf0',
  '#f4e6c4',
  '#dcc090',
  '#b08c62',
  '#7a5a48',
  '#4e3838',
];
const horn: Ramp = [
  '#d8b890',
  '#94684e',
  '#644040',
  '#432a34',
  '#2e1c28',
  '#1e121c',
];

/** Spread out to the left of its shoulder, which is at 0. */
const wing = (tone: number) =>
  art(92, 88, 84, 50, (p) => {
    const root: Point = [84, 50];
    const wrist: Point = [54, 12];
    const tips: Point[] = [
      [24, 3],
      [5, 27],
      [10, 58],
      [36, 74],
    ];
    // The skin hangs in arches from one finger to the next.
    const hem: Point[] = [];
    const all = [...tips, [72, 66] as Point];
    all.slice(1).forEach(([bx, by], i) => {
      const [ax, ay] = all[i];
      for (let k = 0; k < 8; k++) {
        const u = k / 8;
        const sag = Math.sin(u * Math.PI) * 9;
        const [mx, my] = [ax + (bx - ax) * u, ay + (by - ay) * u];
        const far = Math.hypot(wrist[0] - mx, wrist[1] + 22 - my) || 1;
        hem.push([
          mx + ((wrist[0] - mx) / far) * sag,
          my + ((wrist[1] + 22 - my) / far) * sag,
        ]);
      }
    });
    mould(p, outline([root, wrist, ...hem, [72, 66]]), dusk, 5, K, tone);
    for (const [x, y] of tips) {
      const mid: Point = [(wrist[0] + x) / 2 - 2, (wrist[1] + y) / 2 - 4];
      mould(p, limb(wrist, mid, 2.6, 2.1), skin, 2, K, tone);
      mould(p, limb(mid, [x, y], 2.1, 1), skin, 2, K, tone);
    }
    mould(p, limb(root, wrist, 4.5, 3.2), skin, 4, K, tone);
    mould(p, limb(wrist, [58, 2], 2.6, 0.8), bone, 2);
  });
export const wings = { near: wing(0), far: wing(-1.3) };

/** One strip of the robe, hanging from 0; four of them, all torn. */
export const strips = [0, 1, 2, 3].map((n) =>
  art(26, 56, 13, 4, (p) => {
    const low = [48, 52, 44, 50][n];
    mould(
      p,
      outline([
        [6, 2],
        [20, 2],
        [24, 24],
        [23, low - 8],
        [19, low - 12],
        [17, low],
        [12, low - 9],
        [9, low - 2],
        [3, low - 14],
        [3, 24],
      ]),
      dusk,
      6,
      K,
      n % 2 ? 0 : -0.7
    );
    for (const x of [9, 16])
      for (let y = 8; y < low - 14; y++)
        p.rect(x + Math.sin(y / 9 + n) * 1.5, y, 1, 1, dusk[5]);
  })
);

/** Its hips are at 0. */
export const torso = art(60, 52, 30, 46, (p) => {
  const { brass, slate } = ramps;
  mould(
    p,
    outline([
      [8, 8],
      [52, 8],
      [55, 18],
      [44, 34],
      [40, 48],
      [20, 48],
      [16, 34],
      [5, 18],
    ]),
    skin,
    9
  );
  for (const side of [-1, 1]) {
    // Muscles, and a breastplate over them that leaves the middle free.
    mould(p, oval(30 + side * 11, 19, 10, 9), skin, 7, skin[4]);
    for (const y of [32, 38])
      mould(p, oval(30 + side * 5, y, 5, 3.4), skin, 3, skin[4]);
    mould(
      p,
      outline([
        [30 + side * 4, 5],
        [30 + side * 25, 8],
        [30 + side * 24, 17],
        [30 + side * 11, 26],
        [30 + side * 8, 16],
      ]),
      slate,
      4,
      K,
      0.8
    );
    rivet(p, 29 + side * 18, 11, brass);
  }
  // A furnace in its chest.
  mould(p, oval(30, 21, 8.5), brass, 3);
  p.disc(30, 21, 5.5, K);
  mould(p, slab(15, 42, 30, 8, 3), brass, 3);
  mould(p, oval(30, 46, 6), bone, 4);
  p.rect(27, 44, 2, 3, K);
  p.rect(31, 44, 2, 3, K);
  p.rect(28, 49, 4, 1, K);
});
/** In front of a shoulder; that is at 0. */
export const pauldron = art(30, 28, 15, 15, (p) => {
  const { slate, brass } = ramps;
  for (const [x, y, tx, ty] of [
    [8, 10, 2, 2],
    [15, 7, 14, 0],
    [22, 10, 27, 3],
  ])
    mould(p, limb([x, y], [tx, ty], 3, 0.7), bone, 2);
  mould(p, both(oval(15, 15, 12, 9), slab(4, 15, 22, 7, 3)), slate, 7, K, 0.9);
  mould(p, slab(3, 18, 24, 5, 2), brass, 2);
});
/** From the shoulder at 0 down to the elbow at 18, and on to the hand. */
export const upperArm = art(18, 30, 9, 6, (p) =>
  mould(p, limb([9, 6], [9, 23], 5.6, 4), skin, 5)
);
export const foreArm = art(18, 30, 9, 6, (p) => {
  mould(p, limb([9, 6], [9, 22], 4, 4.6), skin, 5);
  mould(p, slab(3, 11, 12, 9, 2), ramps.slate, 4, K, 0.8);
  p.rect(5, 13, 8, 1, ramps.brass[1]);
  p.rect(5, 17, 8, 1, ramps.brass[2]);
});
export const claw = art(20, 20, 10, 8, (p) => {
  for (const [x, y] of [
    [3, 14],
    [8, 18],
    [14, 17],
    [18, 11],
  ])
    mould(p, limb([10, 8], [x, y], 2.6, 1), bone, 2);
  mould(p, oval(10, 8, 5.6), skin, 5);
});
const IVORY: Ramp = [
  '#fffbe8',
  '#f4e8c0',
  '#dcc490',
  '#b08e60',
  '#7a5a44',
  '#4a3230',
];
/** One tooth, thick where it grows and pointed where it bites. */
const fang = (
  p: Pen,
  x: number,
  y: number,
  tx: number,
  ty: number,
  thick: number
) => {
  mould(p, limb([x, y], [tx, ty], thick, 0.5), IVORY, 2, K, 0.4);
  // Stained at its root.
  p.rect(x - 1, y, 2, 1, IVORY[3]);
};
/** A skull that looks to the right; it sits on the neck at 0. */
export const head = art(64, 66, 30, 58, (p) => {
  // Horns first: thick, and bent up like a bull's.
  for (const [way, tone] of [
    [1, -0.8],
    [-1, 0.3],
  ]) {
    let at: Point = [31 + way * 12, 32];
    for (let k = 0; k < 11; k++) {
      const a = way > 0 ? -0.15 - k * 0.155 : Math.PI + 0.15 + k * 0.155;
      const next: Point = [
        at[0] + Math.cos(a) * 3.6,
        at[1] + Math.sin(a) * 3.6,
      ];
      mould(
        p,
        limb(at, next, 6.2 - k * 0.5, 5.7 - k * 0.5),
        k % 3 === 2 ? bone : horn,
        4,
        K,
        tone
      );
      at = next;
    }
  }
  mould(
    p,
    both(
      oval(32, 38, 16, 14.5),
      outline([
        [18, 40],
        [47, 38],
        [49, 50],
        [44, 54],
        [27, 54],
        [20, 48],
      ])
    ),
    bone,
    9
  );
  // Heavy brows, deep eyes, a hole for a nose, and cracks.
  for (const [x, w] of [
    [22, 9],
    [37, 8],
  ]) {
    p.round(x, 37, w, 9, 3, K);
    p.round(x + 1, 38, w - 2, 7, 2, '#3a1020');
  }
  mould(p, limb([20, 33], [31, 38], 2.8, 2), bone, 3);
  mould(p, limb([47, 33], [36, 38], 2.8, 2), bone, 3);
  p.poly(
    [
      [34, 44],
      [37, 50],
      [31, 50],
    ],
    K
  );
  p.line(25, 26, 28, 31, bone[4]);
  p.line(28, 31, 25, 34, bone[4]);
  p.line(40, 25, 38, 29, bone[3]);
  // The bone its teeth grow from, and they are not all the same.
  mould(p, limb([25, 51.5], [47, 50.5], 2.6, 2.4), bone, 3, K, -0.6);
  for (const [x, long, thick, bend] of [
    [46.5, 5, 1.7, 0.8],
    [29.5, 5, 1.9, -0.4],
    [34, 4.5, 1.8, 0],
    [38.2, 4.5, 1.8, 0.3],
    [25.5, 10.5, 2.5, -1.4],
    [42.6, 11.5, 2.6, 1.6],
  ])
    fang(p, x, 52, x + bend, 52 + long, thick);
});
/** Hangs from its hinge at 0. */
export const jaw = art(38, 20, 12, 4, (p) => {
  mould(
    p,
    outline([
      [5, 2],
      [11, 2],
      [15, 8],
      [31, 7],
      [34, 11],
      [28, 17],
      [13, 16],
      [6, 10],
    ]),
    bone,
    5,
    K,
    -0.5
  );
  // Its teeth stand between those above, and two of them stick out.
  for (const [x, long, thick, bend] of [
    [22.5, 5, 1.8, 0],
    [26.5, 5, 1.8, 0.3],
    [18.4, 6.5, 2, -0.6],
    [31, 9.5, 2.4, 1.6],
  ])
    fang(p, x, 9.5, x + bend, 9.5 - long, thick);
});
/** Upright, held at 0. */
export const trident = art(38, 108, 19, 66, (p) => {
  const { brass, steel, red } = ramps;
  mould(p, slab(17, 26, 5, 78, 2), horn, 2, K, 0.6);
  for (let y = 60; y < 74; y += 3) p.rect(17, y, 5, 1, brass[2]);
  mould(p, oval(19.5, 103, 4), brass, 3);
  // Three blades on a curved bar, with a stone where they meet.
  mould(
    p,
    without(
      oval(19.5, 17, 16, 14),
      oval(19.5, 12, 11, 12),
      slab(0, 0, 38, 13, 0)
    ),
    steel,
    3
  );
  for (const [x, top] of [
    [5.5, 3],
    [19.5, 0.5],
    [33.5, 3],
  ])
    mould(
      p,
      outline([
        [x, top],
        [x + 4, top + 9],
        [x + 2, top + 16],
        [x + 1.6, 24],
        [x - 1.6, 24],
        [x - 2, top + 16],
        [x - 4, top + 9],
      ]),
      steel,
      2.5
    );
  mould(p, slab(12, 24, 15, 7, 3), brass, 3);
  mould(p, oval(19.5, 27, 3.4), red, 3);
});
/** Smoke it turns into: soft lumps, lighter at the top left. */
export const puffs = [5, 8, 11].map((r) =>
  art(r * 2 + 8, r * 2 + 8, r + 4, r + 4, (p) => {
    const lumps = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * TURN + r;
      const far = i ? r * 0.5 : 0;
      const size = r * (i ? 0.38 + hash(i, r) * 0.2 : 0.62);
      return [r + 4 + Math.cos(a) * far, r + 4 + Math.sin(a) * far, size];
    });
    for (const [grow, off, c] of [
      [1.5, 0, dusk[5]],
      [0, 0, dusk[3]],
      [-1.2, -0.8, dusk[2]],
      [-2.6, -1.6, dusk[1]],
    ] as const)
      for (const [x, y, size] of lumps)
        if (size + grow > 0.6) p.disc(x + off, y + off, size + grow, c);
  })
);
/** What it is called with: a circle on the ground, seen from the side. */
export const circle = art(150, 22, 75, 11, (p) => {
  const ring = (rx: number, ry: number, c: string) => {
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * TURN;
      p.rect(75 + Math.cos(a) * rx, 11 + Math.sin(a) * ry, 2, 1, c);
    }
  };
  ring(73, 10, '#ff7a3a');
  ring(64, 8, '#ffd070');
  const tip = (i: number): Point => {
    const a = (i / 5) * TURN - Math.PI / 2;
    return [75 + Math.cos(a) * 62, 11 + Math.sin(a) * 8];
  };
  for (let i = 0; i < 5; i++) {
    const [a, b] = [tip(i), tip(i + 2)];
    p.line(a[0], a[1], b[0], b[1], '#ffb050');
  }
});

/* --- The merge conflict. -------------------------------------------------- */

/** Ours, theirs, and what they are once they agree. */
const hides: readonly { hide: Ramp; trim: Ramp; glow: string }[] = [
  {
    hide: ['#e0ffc0', '#8ee07a', '#46b05c', '#2a7c4c', '#1a543c', '#10362c'],
    trim: ['#f8ffe8', '#d4f8a0', '#98d868', '#62a44c', '#3c6e3c', '#24482e'],
    glow: '#c8ffb0',
  },
  {
    hide: ['#ffd0b0', '#ff8464', '#dc3e3c', '#a42438', '#701634', '#460e26'],
    trim: ['#fff0dc', '#ffd0a0', '#f09c70', '#b8604c', '#7c3838', '#50242c'],
    glow: '#ffd0b0',
  },
  {
    hide: ['#fffbe0', '#ffe28a', '#f0b83c', '#c08228', '#865420', '#58341c'],
    trim: ['#ffffff', '#fff4dc', '#efdcb6', '#d0b48a', '#a2835f', '#7a5e48'],
    glow: '#fff4b0',
  },
];
/** A crest: `<`, thick, with its point to the left at (x, y). */
const chevron = (p: Pen, x: number, y: number, r: number, tone: Ramp) => {
  const tip: Point = [x, y];
  mould(
    p,
    both(
      limb(tip, [x + r * 0.95, y - r], 3.2, 2.2),
      limb(tip, [x + r * 0.95, y + r * 0.8], 3.2, 2.2)
    ),
    tone,
    3
  );
};
/** Paint that glows out of a tear: lines of code, cut off. */
const code = (
  p: Pen,
  x: number,
  y: number,
  w: number,
  glow: string,
  n: number
) => {
  for (let k = 0; k < 3; k++)
    p.rect(x, y + k * 3, Math.max(2, w * (0.4 + hash(n, k, 8) * 0.6)), 1, glow);
};

/** So many joints has each of them, and this far apart. */
export const BONES = 6;
export const PITCH = 15;
export const hue = hides.map(({ glow }) => glow);
/** Draws something that looks to the right turned, and mirrored if need be. */
export function fold(
  p: Pen,
  x: number,
  y: number,
  flip: number,
  angle: number,
  draw: () => void
) {
  const { g } = p;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.scale(flip, 1);
  g.rotate(angle);
  draw();
  g.restore();
}
/** They all look to the right. */
export const dragons = hides.map(({ hide, trim, glow }, n) => {
  const theirs = n === 1;
  return {
    /** Its neck comes in at 0. */
    head: art(108, 86, 40, 54, (p) => {
      // The marker of its side, as a crest that streams back.
      for (let k = 0; k < 3; k++)
        chevron(
          p,
          5 + k * 13,
          24 + (2 - k) * 4 - (k === 2 ? 2 : 0),
          12 + k,
          trim
        );
      if (theirs)
        for (const [x, y] of [
          [30, 34],
          [26, 44],
          [28, 54],
        ])
          mould(p, limb([x + 10, y + 3], [x - 8, y], 4, 0.8), trim, 3);
      else
        mould(
          p,
          outline([
            [40, 30],
            [20, 34],
            [30, 40],
            [14, 48],
            [29, 51],
            [20, 62],
            [42, 60],
          ]),
          trim,
          4,
          K,
          -0.6
        );
      // Skull, a long snout, and a cheek of plates.
      mould(
        p,
        both(
          oval(50, 42, 19, 17),
          outline([
            [44, 27],
            [66, 30],
            [90, 38],
            [101, 41],
            [104, 50],
            [98, 56],
            [70, 58],
            [48, 60],
          ])
        ),
        hide,
        10
      );
      for (const [x, y, r] of [
        [40, 49, 9],
        [49, 53, 7],
      ])
        mould(p, oval(x, y, r, r * 0.85), hide, 5, hide[5], 0.3);
      // Scales over the snout.
      for (let i = 0; i < 6; i++) {
        const x = 63 + i * 6;
        mould(p, oval(x, 35 + i * 1.3, 4.5, 3), hide, 3, hide[4], 0.7);
      }
      p.ellipse(97, 45, 2.6, 1.8, K);
      p.rect(96, 43, 4, 1, hide[0]);
      // A deep eye under a heavy brow.
      p.ellipse(63, 43, 7.5, 5.5, K);
      p.ellipse(63, 43.5, 6, 4, '#2a1020');
      mould(
        p,
        outline([
          [46, 30],
          [72, 38],
          [74, 42],
          [58, 39],
          [46, 37],
        ]),
        trim,
        3
      );
      if (theirs) mould(p, limb([92, 38], [97, 28], 3.4, 0.8), trim, 3);
      // Upper teeth.
      for (let i = 0; i < 7; i++) {
        const x = 65 + i * 5;
        const long = i === 6 ? 12 : i % 2 ? 6 : 8;
        mould(
          p,
          outline([
            [x - 2.6, 54],
            [x + 2.6, 54],
            [x, 55 + long],
          ]),
          bone,
          2
        );
      }
      p.rect(62, 54, 37, 2, hide[4]);
      code(p, 34, 40, 12, glow, n);
    }),
    /** Its hinge is at 0. */
    jaw: art(68, 28, 10, 8, (p) => {
      for (let i = 0; i < 6; i++) {
        const x = 24 + i * 6;
        mould(
          p,
          outline([
            [x - 2.4, 9],
            [x + 2.4, 9],
            [x + 0.5, i === 5 ? -1 : 2],
          ]),
          bone,
          2
        );
      }
      mould(
        p,
        outline([
          [3, 5],
          [12, 2],
          [22, 8],
          [56, 8],
          [62, 12],
          [54, 18],
          [26, 20],
          [10, 16],
        ]),
        hide,
        6,
        K,
        -0.5
      );
      mould(
        p,
        theirs
          ? limb([50, 16], [58, 25], 3, 0.8)
          : outline([
              [30, 18],
              [52, 17],
              [42, 26],
            ]),
        trim,
        3
      );
      p.rect(18, 8, 34, 2, '#c8406a');
    }),
    /** A joint of the body: from thick to thin. */
    joints: [16, 15.5, 14, 12, 10, 8].map((r, k) =>
      art(44, 46, 22, 25, (p) => {
        // A spine on its back, a plate, and below that it is torn open.
        mould(
          p,
          outline([
            [16, 25 - r * 0.7],
            [28, 25 - r * 0.7],
            [theirs ? 14 : 18, 25 - r - 8],
          ]),
          trim,
          3
        );
        const tear: Point[] = [];
        for (let i = 0; i <= 8; i++) {
          const x = 22 + r * (1 - i / 4);
          tear.push([
            x,
            25 + r * (0.45 + (i % 2 ? 0.42 : 0) + hash(i, k, n) * 0.25),
          ]);
        }
        mould(
          p,
          oval(22, 26, r * 0.86, r * 0.78),
          [glow, glow, trim[1], trim[2], trim[3], trim[4]],
          6
        );
        mould(
          p,
          {
            ...oval(22, 25, r),
            has: (x, y) => {
              if (Math.hypot(x - 22, y - 25) >= r) return false;
              const i = Math.max(0, Math.min(7.99, (1 - (x - 22) / r) * 4));
              const [a, b] = [tear[Math.floor(i)], tear[Math.floor(i) + 1]];
              return y < a[1] + (b[1] - a[1]) * (i % 1);
            },
          },
          hide,
          r * 0.7
        );
        mould(
          p,
          oval(22, 25 - r * 0.35, r * 0.5, r * 0.36),
          hide,
          3,
          hide[4],
          0.8
        );
      })
    ),
    /** Where the two of them were one: only rags. */
    rag: art(44, 34, 34, 17, (p) => {
      for (const [y, x, a] of [
        [9, 4, 13],
        [17, 0, 17],
        [25, 6, 22],
      ])
        mould(p, limb([36, a], [x + 2, y], 4.5, 1), hide, 4);
      code(p, 8, 14, 20, glow, n + 3);
    }),
    /** The one wing each of them has, up and back from 0. */
    wing: art(84, 84, 70, 74, (p) => {
      const tips: Point[] = [
        [44, 4],
        [14, 14],
        [4, 38],
        [24, 60],
      ];
      const hem: Point[] = [];
      const all = [...tips, [58, 74] as Point];
      all.slice(1).forEach(([bx, by], i) => {
        const [ax, ay] = all[i];
        for (let k = 0; k < 8; k++) {
          const u = k / 8;
          const sag = Math.sin(u * Math.PI) * (theirs ? 11 : 7);
          const [mx, my] = [ax + (bx - ax) * u, ay + (by - ay) * u];
          const far = Math.hypot(66 - mx, 60 - my) || 1;
          hem.push([
            mx + ((66 - mx) / far) * sag,
            my + ((60 - my) / far) * sag,
          ]);
        }
      });
      mould(p, outline([[72, 72], ...hem]), hide, 4, K, -1.2);
      for (const [x, y] of tips)
        mould(p, limb([70, 72], [x, y], 3.6, 1), trim, 3);
      mould(p, limb([70, 74], [64, 60], 5, 4), hide, 4);
    }),
    claw: art(34, 40, 12, 6, (p) => {
      mould(p, limb([12, 6], [14, 20], 5.5, 4), hide, 5);
      mould(p, limb([14, 20], [22, 27], 4, 3.4), hide, 4);
      for (const [x, y] of [
        [30, 26],
        [29, 33],
        [22, 36],
      ])
        mould(p, limb([22, 27], [x, y], 2.6, 0.8), bone, 2);
    }),
  };
});
/** What sews them together in the end: `=======`. */
export const seam = art(38, 38, 19, 19, (p) => {
  const { violet, brass } = ramps;
  mould(p, oval(19, 19, 16), violet, 9);
  mould(p, without(oval(19, 19, 17), oval(19, 19, 13.5)), brass, 2);
  for (const y of [14, 21]) mould(p, slab(8, y, 22, 4, 1), brass, 2, K, 0.8);
});
/** The line between two sides, on its way: a roller with spikes. */
export const roller = art(74, 26, 37, 24, (p) => {
  const { violet, brass, steel } = ramps;
  for (let i = 0; i < 6; i++) {
    const x = 9 + i * 11;
    mould(
      p,
      outline([
        [x - 4, 12],
        [x + 4, 12],
        [x, 4],
      ]),
      steel,
      2
    );
  }
  mould(p, slab(2, 9, 70, 15, 5), violet, 7);
  for (const x of [2, 64]) mould(p, slab(x, 8, 8, 17, 2), brass, 3);
  for (let i = 0; i < 5; i++)
    for (const y of [13, 18]) p.rect(13 + i * 10, y, 7, 2, brass[1]);
});
/** The ground itself, on its way to the right. */
export const crest = art(36, 26, 18, 24, (p) => {
  const lava: Ramp = [
    '#ffd890',
    '#e8944c',
    '#b45a3c',
    '#7e3a34',
    '#54242a',
    '#34141e',
  ];
  for (const [x, tx, ty, w] of [
    [6, 7, 13, 4],
    [30, 33, 12, 4],
    [12, 15, 7, 5],
    [24, 30, 5, 5],
    [18, 24, 1, 6],
  ])
    mould(
      p,
      outline([
        [x - w, 25],
        [tx - 1.5, ty + 1],
        [tx + 1.5, ty],
        [x + w, 25],
      ]),
      lava,
      4
    );
});
/** A soft light behind something, by `r`: a few clear steps. */
export const halo = (color: string, r = 60) =>
  art(r * 2, r * 2, r, r, (p) => {
    p.g.globalAlpha = 0.13;
    for (let k = 0; k < 5; k++) p.disc(r, r, r * (1 - k * 0.17) - 1, color);
  });
