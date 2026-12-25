/*
 * The animals and people of the minigames and machines: moulded, with fur,
 * feathers and folds. Their faces move, so most are drawn over these.
 */
import {
  both,
  hairs,
  limb,
  mould,
  outline,
  oval,
  ragged,
  ramps,
  scales,
  slab,
  tones,
  without,
  type Point,
  type Ramp,
  type Shape,
} from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

const CREAM_FUR = tones('#f0dcbc');
const PINK = tones('#e8889c');
const BONE = tones('#e4d4b0');
/** An eye with light in it. */
const eye = (p: Pen, x: number, y: number, w = 2, h = 3) => {
  p.rect(x, y, w, h, K);
  p.rect(x, y, 1, 1, '#ffffff');
};
const mirrored = (cx: number, one: (side: number) => Shape) =>
  [-1, 1].map((side) => ({ side, shape: one(side), cx }));

/* --- basket: four who stand in the lift. ---------------------------------- */

interface Beast {
  fur: Ramp;
  belly: Ramp;
  ears: (p: Pen, fur: Ramp) => void;
  face: (p: Pen, fur: Ramp) => void;
  tail?: (p: Pen, fur: Ramp) => void;
  bare?: boolean;
}
const beast = ({ fur, belly, ears, face, tail, bare }: Beast) =>
  art(30, 32, 14, 29, (p) => {
    const coat = bare ? undefined : hairs(3, 1.3);
    tail?.(p, fur);
    mould(p, oval(14, 23, 6.6, 6), fur, 5, K, 0, coat);
    mould(p, oval(14, 24, 3.8, 4.4), belly, 5, null, 0, coat);
    for (const side of [-1, 1])
      mould(
        p,
        limb([14 + side * 5.6, 20], [14 + side * 6.6, 25], 2, 1.7),
        fur,
        2.4
      );
    ears(p, fur);
    mould(p, oval(14, 12.5, 9.4, 7.8), fur, 7, K, 0.2, coat);
    face(p, fur);
  });
const eyes = (p: Pen, y: number, wide = 5) => {
  for (const side of [-1, 1]) eye(p, 14 + side * wide - 1, y);
};
const cheeks = (p: Pen, c: string, y: number) => {
  for (const side of [-1, 1]) p.rect(14 + side * 7 - 1.5, y, 3, 1, c);
};
export const beastBodies = [
  // A fox.
  beast({
    fur: tones('#e07a34'),
    belly: CREAM_FUR,
    tail: (p, fur) => {
      mould(p, limb([19, 25], [25, 19], 2, 3.6), fur, 4, K, 0, hairs(3));
      mould(p, oval(26, 16.5, 2.4, 2.6), CREAM_FUR, 3, null);
    },
    ears: (p, fur) => {
      for (const side of [-1, 1]) {
        const x = 14 + side * 6.5;
        mould(
          p,
          outline([
            [x - 3.8, 9],
            [x + side * 2.5, 0.5],
            [x + 3.8, 9],
          ]),
          fur,
          3
        );
        p.poly(
          [
            [x - 1.4, 8],
            [x + side * 1.5, 3.6],
            [x + 1.8, 8],
          ],
          '#5a2a24'
        );
      }
    },
    face: (p) => {
      for (const side of [-1, 1])
        mould(
          p,
          oval(14 + side * 5, 16.6, 4.4, 2.8),
          CREAM_FUR,
          4,
          null,
          0.2,
          hairs(2, 1)
        );
      mould(p, oval(14, 16, 3.4, 3), CREAM_FUR, 3, null, 0.4);
      eyes(p, 11);
      p.rect(12.5, 14, 3, 2, K);
      p.rect(13, 14, 1, 1, '#8a7a90');
      p.rect(14, 16, 1, 1, K);
      p.rect(12, 17, 2, 1, K);
      p.rect(15, 17, 2, 1, K);
    },
  }),
  // A rabbit.
  beast({
    fur: tones('#d8cfe2'),
    belly: tones('#f8f4fa'),
    ears: (p, fur) => {
      for (const side of [-1, 1]) {
        const from: Point = [14 + side * 3.6, 9];
        const to: Point = [14 + side * 5, 1.6];
        mould(p, limb(from, to, 2.6, 2.2), fur, 3);
        p.line(from[0], 7, to[0], 2.4, '#e898ac');
        p.rect(to[0] - 0.5, 2, 1, 5, '#f4b8c4');
      }
    },
    face: (p) => {
      mould(p, oval(14, 16, 4.6, 3), tones('#f8f4fa'), 4, null, 0.3);
      eyes(p, 11);
      cheeks(p, '#f4a8bc', 15);
      p.rect(13, 14, 3, 1, '#d86a88');
      p.rect(14, 15, 1, 2, '#8a5a78');
      p.rect(13, 17, 3, 3, K);
      p.rect(13, 17, 1, 2, '#ffffff');
      p.rect(15, 17, 1, 2, '#ffffff');
    },
  }),
  // A bear.
  beast({
    fur: tones('#99623a'),
    belly: tones('#d2a06c'),
    ears: (p, fur) => {
      for (const side of [-1, 1]) {
        mould(p, oval(14 + side * 7.4, 5.6, 3.8, 3.8), fur, 3);
        p.disc(14 + side * 7.4, 6, 1.8, '#5e3226');
      }
    },
    face: (p) => {
      mould(p, oval(14, 16, 5, 3.6), tones('#dcb07c'), 4, null, 0.3);
      eyes(p, 10);
      for (const side of [-1, 1])
        p.rect(14 + side * 5 - 1.5, 8, 3, 1, '#5e3226');
      p.rect(12, 13, 5, 2, K);
      p.rect(13, 13, 2, 1, '#8a7a90');
      p.rect(14, 15, 1, 2, K);
      p.rect(12, 17, 5, 1, K);
    },
  }),
  // A frog.
  beast({
    fur: tones('#5cae46'),
    belly: tones('#dcec9c'),
    bare: true,
    ears: (p, fur) => {
      for (const side of [-1, 1]) {
        const x = 14 + side * 5.4;
        mould(p, oval(x, 5.6, 4.2, 4.2), fur, 4);
        p.disc(x, 5.4, 2.8, '#f8fbe0');
        eye(p, x - 1, 4.4);
      }
    },
    face: (p) => {
      mould(p, oval(14, 17, 7, 2.8), tones('#dcec9c'), 3, null);
      for (const [x, y] of [
        [8, 10],
        [18, 9],
        [20, 12],
        [11, 8],
      ])
        p.rect(x, y, 2, 1, '#3a7e3c');
      p.rect(12, 12, 1, 1, K);
      p.rect(15, 12, 1, 1, K);
      for (let i = -6; i < 7; i++)
        p.rect(14 + i, 15 - (Math.abs(i) > 4 ? 1 : 0), 1, 1, K);
      cheeks(p, '#e8a070', 13);
    },
  }),
];

/* --- noteboard: the choir. ------------------------------------------------ */

const FROG = tones('#d84a74');
const OCTO = tones('#e0a428');
const PLANT = tones('#3aa860');
const BIRD = tones('#3a84d4');
const pale = (c: string) => tones(c);
/** Bare skin with small bumps. */
const warts = (x: number, y: number) => {
  const [u, v] = [Math.floor(x / 2), Math.floor(y / 2)];
  const h = (Math.imul(u * 73 + v * 151, 2654435761) >>> 0) / 4294967296;
  return h > 0.93 ? 1.3 : h < 0.06 ? -0.9 : 0;
};
const spotted = (
  p: Pen,
  ramp: Ramp,
  spots: readonly (readonly [number, number, number])[]
) => {
  for (const [x, y, r] of spots)
    mould(p, oval(x, y, r, r * 0.8), ramp, r, null, -1.5);
};
export const singerBodies = [
  // A bullfrog.
  art(60, 44, 30, 41, (p) => {
    for (const { side, shape } of mirrored(30, (s) =>
      oval(30 + s * 18, 34, 9.5, 7.5)
    )) {
      mould(p, shape, FROG, 7, K, 0, warts);
      for (const d of [-6, -1, 4])
        mould(
          p,
          limb([30 + side * 17, 37], [30 + side * (19 + d), 39.4], 1.6, 1.8),
          FROG,
          2,
          K,
          0.6
        );
    }
    for (const side of [-1, 1])
      mould(p, oval(30 + side * 11, 12.5, 8.4, 8), FROG, 7, K, 0.2, warts);
    mould(p, oval(30, 26, 22, 14.6), FROG, 13, K, 0, warts);
    spotted(p, FROG, [
      [14, 23, 3],
      [45, 20, 3.4],
      [48, 28, 2.2],
      [19, 15.5, 2],
      [30, 13.6, 2.2],
      [11, 30, 2],
    ]);
    mould(p, oval(30, 33, 14.5, 7), pale('#f6bcc4'), 8, null);
    for (const [y, w] of [
      [34, 11],
      [37, 8],
    ])
      p.rect(30 - w, y, w * 2, 1, '#e090a0');
    for (const side of [-1, 1]) {
      mould(
        p,
        limb([30 + side * 15, 32], [30 + side * 11, 39], 3, 2.4),
        FROG,
        3
      );
      for (const d of [-3, 0, 3])
        mould(p, oval(30 + side * 11 + d, 40, 1.8, 1.5), FROG, 1.6, K, 0.8);
    }
    p.g.clearRect(0, 42, 60, 2);
  }),
  // An octopus with a bow.
  art(60, 48, 30, 45, (p) => {
    const arm = (points: readonly Point[], from: number, tone: number) => {
      const parts = points
        .slice(1)
        .map((to, i) =>
          limb(points[i], to, from - i * 0.9, from - (i + 1) * 0.9)
        );
      mould(p, both(...parts), OCTO, 3.4, K, tone);
      points.slice(1).forEach(([x, y], i) => {
        p.rect(x - 1, y + 1, 2, 1, '#fff0c0');
        if (i) p.rect(x - 1, y + 2, 2, 1, '#a86a20');
      });
    };
    for (const s of [-1, 1]) {
      arm(
        [
          [30 + s * 9, 30],
          [30 + s * 17, 37],
          [30 + s * 24, 40],
          [30 + s * 27, 36],
          [30 + s * 24, 33],
        ],
        4.4,
        -1.2
      );
      arm(
        [
          [30 + s * 6, 32],
          [30 + s * 12, 40],
          [30 + s * 18, 42.4],
          [30 + s * 21, 40.4],
        ],
        4.2,
        -0.2
      );
    }
    arm(
      [
        [30, 32],
        [28, 39],
        [32, 42.6],
        [36, 41.4],
      ],
      4.2,
      0.2
    );
    mould(p, ragged(oval(30, 20, 17, 17), 0.8, 2), OCTO, 14, K, 0, warts);
    for (const [x, y, r] of [
      [40, 10, 2.6],
      [43, 17, 1.8],
      [35, 6, 1.6],
      [17, 17, 2],
    ])
      mould(p, oval(x, y, r), OCTO, r, null, 1.4);
    // The bow, under its chin.
    for (const s of [-1, 1])
      mould(
        p,
        outline([
          [30, 34],
          [30 + s * 8, 30.5],
          [30 + s * 8, 38],
        ]),
        ramps.red,
        3
      );
    mould(p, oval(30, 34.2, 2.2), ramps.red, 2, K, 0.6);
    p.g.clearRect(0, 46, 60, 2);
  }),
  // A plant that has learnt to sing.
  art(60, 62, 30, 59, (p) => {
    mould(
      p,
      both(limb([29, 48], [31, 38], 2.8), limb([31, 38], [30, 30], 2.8)),
      PLANT,
      3
    );
    for (const s of [-1, 1]) {
      const leaf = outline([
        [30 + s * 2, 46],
        [30 + s * 8, 38],
        [30 + s * 17, 34],
        [30 + s * 25, 37],
        [30 + s * 19, 43],
        [30 + s * 10, 47],
      ]);
      mould(p, leaf, PLANT, 4, K, s > 0 ? -0.6 : 0.2);
      p.line(30 + s * 4, 45, 30 + s * 22, 37.6, '#1f6a40');
      for (const k of [8, 12, 16])
        p.line(30 + s * k, 46 - k * 0.42, 30 + s * (k + 3), 36.6, '#2b8a50');
    }
    // Petals behind the face.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
      mould(
        p,
        oval(30 + Math.cos(a) * 15, 26 + Math.sin(a) * 14.4, 6, 5.6),
        PINK,
        5,
        K,
        i % 2 ? 0.4 : -0.3
      );
    }
    mould(p, oval(30, 26, 14.6, 14.2), PLANT, 11, K, 0.3, warts);
    for (const [x, y] of [
      [40, 19],
      [41, 30],
      [19, 31],
      [34, 14],
      [22, 17],
    ])
      mould(p, oval(x, y, 1.8), pale('#c8f0a8'), 2, null, 0.5);
    // The pot it stands in, with its earth.
    mould(
      p,
      outline([
        [20, 52],
        [40, 52],
        [38, 59],
        [22, 59],
      ]),
      ramps.orange,
      5,
      K,
      -0.6
    );
    mould(p, oval(30, 48, 10, 2.4), ramps.wood, 2, K, -1.4);
    mould(p, slab(17.5, 48, 25, 5.6, 1.6), ramps.orange, 3);
    for (let x = 22; x < 39; x += 4) p.rect(x, 55, 2, 1, '#ffd49a');
  }),
  // A fat little bird.
  art(62, 48, 26, 45, (p) => {
    for (const x of [19, 32]) {
      p.rect(x - 1, 39, 4, 5, K);
      p.rect(x, 39, 2, 5, '#e08a24');
      for (const d of [-4, 0, 4])
        mould(p, limb([x + 1, 43], [x + 1 + d, 44.2], 1.2), ramps.orange, 1.4);
    }
    // Its tail, one feather over the other.
    for (const [dy, tone] of [
      [-6, -1.4],
      [0, -0.6],
      [6, 0],
    ])
      mould(
        p,
        limb([38, 30], [54, 21 + dy * 0.9], 4, 2.6),
        BIRD,
        3,
        K,
        tone,
        (x) => (x % 5 < 1 ? -0.8 : 0)
      );
    mould(p, oval(26, 25, 17.5, 16), BIRD, 13, K, 0, scales(6, 4, 0.8));
    mould(
      p,
      ragged(oval(25, 34, 12.6, 7.6), 1.4, 4),
      pale('#e8f4fa'),
      7,
      null,
      0.2,
      scales(5, 3, 0.8)
    );
    for (const [x, y, tx, ty] of [
      [23, 10, 18, 3],
      [26, 9, 26, 0.8],
      [29, 10, 34, 3.4],
    ])
      mould(p, limb([x, y], [tx, ty], 2.2, 1), BIRD, 2, K, 0.8);
  }),
];
/** The throat the frog blows up; one is 24 by 16. */
export const throat = art(30, 22, 15, 11, (p) => {
  mould(p, oval(15, 11, 12.6, 8.8), pale('#f6bcc4'), 9);
  p.rect(7, 6, 6, 2, '#ffffff');
  p.rect(6, 8, 2, 2, '#ffffff');
});
export const birdWing = art(18, 22, 5, 4, (p) => {
  for (const [x, y, tone] of [
    [12.5, 17.5, -1],
    [9.5, 18.5, -0.5],
    [6.4, 17.4, 0],
  ])
    mould(p, limb([7, 7], [x, y], 3, 1.8), BIRD, 2.4, K, tone);
  mould(p, oval(7, 7, 5, 5.4), BIRD, 4, K, 0.4, scales(4, 3, 0.8));
});

/* --- stock-predict: the bull. --------------------------------------------- */

const BULL = tones('#e0a02c');
const HOOF = tones('#6a4630');
/** Body with no legs, 44 wide; stands on y 0. It looks to the right. */
export const bullBody = art(64, 48, 28, 44, (p) => {
  const curls = hairs(3, 1.8);
  mould(
    p,
    both(
      oval(17, 24, 13.6, 11),
      oval(38, 21, 15.6, 14.4),
      slab(17, 15, 22, 19, 7)
    ),
    BULL,
    11,
    K,
    0,
    hairs(5, 0.5)
  );
  // Hip, ribs and shoulder.
  mould(p, oval(14, 26, 8.4, 8), BULL, 7, null, 0.4, hairs(5, 0.4));
  p.line(22, 21, 21, 32, BULL[3]);
  for (const x of [25, 28.5]) p.line(x, 24, x - 1, 32, BULL[3]);
  mould(p, oval(40, 25, 9, 10), BULL, 7, null, 0.3, hairs(5, 0.4));
  p.line(33, 20, 34, 32, BULL[4]);
  p.rect(18, 34, 17, 1, BULL[4]);
  // A mane of curls over neck and hump.
  mould(p, ragged(oval(43, 14, 11, 8), 2, 3), HOOF, 5, K, 0.5, curls);
  for (let i = 0; i < 9; i++) {
    const [x, y] = [35 + (i % 5) * 4, 10 + Math.floor(i / 5) * 6 + (i % 2) * 2];
    p.rect(x, y, 2, 1, HOOF[1]);
    p.rect(x + 2, y + 1, 1, 2, HOOF[4]);
  }
});
export const bullHead = art(40, 40, 13, 20, (p) => {
  // The far horn, both ears, the near horn.
  mould(
    p,
    both(limb([10, 11], [5, 8], 2.6, 2.2), limb([5, 8], [6, 1.6], 2.2, 0.7)),
    BONE,
    2.4,
    K,
    -1
  );
  mould(p, limb([10, 15], [3, 16], 2.8, 1.4), BULL, 3, K, -0.4);
  p.rect(4, 15, 4, 1, '#e08070');
  mould(p, oval(14, 18, 9.4, 9), BULL, 8, K, 0.2, hairs(4, 0.6));
  mould(
    p,
    both(limb([17, 20], [24, 26], 6.6, 5.6), oval(25, 26, 6, 5.2)),
    BULL,
    6,
    K,
    0.1
  );
  mould(p, oval(27, 26.4, 4.6, 4.4), CREAM_FUR, 4, null, -0.4);
  mould(
    p,
    both(limb([16, 11], [23, 9], 3, 2.4), limb([23, 9], [25, 1.6], 2.4, 0.7)),
    BONE,
    3
  );
  p.rect(16, 9, 1, 4, BONE[3]);
  p.rect(19, 8, 1, 4, BONE[3]);
  // Curls on his forehead, an angry eye, nostril, mouth and ring.
  mould(
    p,
    ragged(oval(13, 11.4, 6, 4), 1.6, 5),
    HOOF,
    3,
    K,
    0.4,
    hairs(3, 1.8)
  );
  p.rect(16, 17, 5, 4, K);
  p.rect(17, 18, 3, 2, '#fff4dc');
  p.rect(18, 18, 2, 2, '#c8302c');
  p.line(14, 15, 21, 17, BULL[5], 2);
  p.rect(28, 24, 2, 2, K);
  p.line(20, 30, 28, 30, BULL[5]);
  for (const [x, y, w, h] of [
    [28, 29, 1, 4],
    [29, 32, 3, 1],
    [32, 28, 1, 4],
  ])
    p.rect(x, y, w, h, '#e8f0f8');
  p.rect(28, 33, 4, 1, K);
});
export const bullLeg = art(16, 22, 7, 3, (p) => {
  mould(p, limb([7.5, 4], [7, 10], 4.4, 2.8), BULL, 4, K, 0, hairs(4, 0.5));
  mould(p, limb([7, 10], [7.4, 15], 2.4, 2.1), BULL, 2.4, K, -0.3);
  mould(p, slab(4, 15, 7.4, 4.6, 1), HOOF, 2, K, -0.6);
  p.rect(7, 16, 1, 3, K);
});

/* --- crunch time: who watches from behind the boards. --------------------- */

const SHADES = ['#8c4468', '#4e5a9c', '#78509a', '#94624c', '#447c80'];
const SCARVES = ['#c87a3c', '#b04a58', '#3f8f7a', '#4c74a8', '#b0843c'];
export const fanBodies = SHADES.map((c, i) => {
  // They are in the dark, so the lightest step is left out.
  const dim = (hex: string) => {
    const [, a, b, d, e, f] = tones(hex);
    return [a, b, b, d, e, f] as Ramp;
  };
  const fur = dim(c);
  const scarf = dim(SCARVES[i]);
  return [false, true].map((up) =>
    art(42, 56, 21, 35, (p) => {
      const coat = hairs(3, 1.4);
      for (const side of [-1, 1]) {
        if (up) {
          mould(
            p,
            limb([21 + side * 10, 41], [21 + side * 14, 20], 3.4, 2.8),
            fur,
            3,
            K,
            0,
            coat
          );
          if (i % 2 && side > 0) {
            // A glove of foam: number one.
            mould(p, slab(30, 9, 11, 11, 3), scarf, 3);
            mould(p, limb([34, 10], [34, 3], 2.2), scarf, 2);
            p.text('1', 36, 9, K, { align: 'center' });
          } else mould(p, oval(21 + side * 14.6, 16.4, 4, 4), fur, 3, K, 0.5);
        } else
          mould(
            p,
            limb([21 + side * 11, 38], [21 + side * 13, 52], 3.6, 3),
            fur,
            3,
            K,
            -0.3,
            coat
          );
      }
      mould(p, slab(9, 35, 24, 26, 8), fur, 7, K, -0.2, coat);
      for (const side of [-1, 1]) {
        if (i % 3 === 0) {
          const x = 21 + side * 8;
          mould(
            p,
            outline([
              [x - 4.4, 19],
              [x + side * 3, 8],
              [x + 4.4, 19],
            ]),
            fur,
            3
          );
          p.line(x, 17, x + side * 2, 12, '#3a1c38', 2);
        } else if (i % 3 === 1) {
          mould(p, oval(21 + side * 9.6, 14.6, 4.8, 4.8), fur, 4);
          p.disc(21 + side * 9.6, 15, 2.4, '#38203c');
        } else {
          mould(
            p,
            limb([21 + side * 4, 15], [21 + side * 7, 6], 1.3),
            fur,
            1.4
          );
          mould(p, oval(21 + side * 7.4, 5, 3), ramps.orange, 2.6);
        }
      }
      mould(p, ragged(oval(21, 25, 13, 11.6), 1.2, i), fur, 10, K, 0.1, coat);
      // The scarf, in two colours.
      mould(p, slab(9, 34, 24, 6, 3), scarf, 3);
      for (const x of [13, 20, 27]) p.rect(x, 35, 3, 4, '#d8c4b0');
      mould(p, slab(24, 38, 6, 11, 1), scarf, 2);
      p.rect(25, 43, 4, 3, '#d8c4b0');
      mould(p, oval(21, 29, 6.4, 4.4), dim('#c8a890'), 4, null);
      for (const side of [-1, 1]) {
        const x = 21 + side * 5.6;
        p.disc(x, 22.6, 3.4, K);
        p.disc(x, 22.6, 2.5, '#dccad0');
        p.rect(x - 1, up ? 21 : 22, 2, 3, K);
        p.rect(x - 1, up ? 21 : 22, 1, 1, '#ffffff');
        p.line(
          x - side * 3,
          up ? 17 : 18.4,
          x + side * 3,
          up ? 16 : 19,
          fur[5],
          1
        );
      }
      p.rect(19, 26, 4, 2, K);
      if (up) {
        p.ellipse(21, 31, 5, 3.6, K);
        p.ellipse(21, 31.4, 4, 2.6, '#7a2438');
        p.rect(18, 29, 6, 1, '#e8dcd0');
        p.rect(19, 33, 4, 1, '#e07080');
      } else {
        p.rect(18, 30, 6, 1, K);
        p.rect(17, 29, 1, 1, K);
        p.rect(24, 29, 1, 1, K);
      }
    })
  );
});

/* --- In the rooms: at the picnic, and at the pot. -------------------------- */

/** Sits with its tail around it, on (x, y). */
export const picnicFox = art(34, 32, 15, 31, (p) => {
  const fur = tones('#e07a34');
  const coat = hairs(3, 1.3);
  mould(
    p,
    both(limb([19, 28], [27, 25], 3, 4.4), limb([27, 25], [29, 17], 4.4, 2)),
    fur,
    4,
    K,
    -0.3,
    coat
  );
  mould(p, limb([29.4, 17], [29.6, 14], 2.2, 1), CREAM_FUR, 2, null);
  mould(p, oval(16, 24, 7, 7), fur, 6, K, 0, coat);
  mould(p, ragged(oval(13, 22, 3.8, 5), 0.8), CREAM_FUR, 4, null, 0, coat);
  for (const x of [10.6, 15]) {
    mould(p, limb([x, 24], [x - 0.4, 28.6], 1.9), fur, 2);
    p.rect(x - 2, 28, 4, 2, '#4a2420');
  }
  for (const [x, tip] of [
    [7.6, 6],
    [17.4, 19],
  ]) {
    mould(
      p,
      outline([
        [x - 3.4, 9],
        [tip, 0.6],
        [x + 3.4, 9],
      ]),
      fur,
      3
    );
    p.line(x, 8, (x + tip) / 2, 4.4, '#4a2420', 2);
  }
  mould(p, oval(12.5, 11.6, 8.8, 6.6), fur, 6, K, 0.3, coat);
  for (const x of [8, 16.6])
    mould(p, oval(x, 14.4, 3.6, 2.6), CREAM_FUR, 3, null, 0.3, hairs(2, 1));
  mould(p, oval(11.6, 14.6, 3, 2.4), CREAM_FUR, 3, null, 0.5);
  eye(p, 7, 10);
  eye(p, 15, 10);
  p.rect(10, 13, 3, 2, K);
  p.rect(9, 16, 5, 1, '#8a4a30');
});
/** From the waist up, behind the counter; the cook of the stall. */
export const cook = art(34, 38, 17, 36, (p) => {
  const fur = tones('#99623a');
  const coat = hairs(3, 1.3);
  const linen = ramps.cream;
  mould(p, slab(6, 23, 22, 17, 6), fur, 6, K, 0, coat);
  for (const side of [-1, 1])
    mould(
      p,
      limb([17 + side * 10, 26], [17 + side * 10, 35], 3),
      fur,
      3,
      K,
      0,
      coat
    );
  // The apron, with its straps and a pocket.
  mould(p, slab(10, 26, 14, 14, 1), linen, 3);
  for (const x of [11, 21]) p.rect(x, 23, 2, 4, linen[2]);
  p.rect(14, 32, 6, 1, linen[4]);
  p.rect(14, 32, 1, 4, linen[4]);
  p.rect(19, 32, 1, 4, linen[4]);
  mould(p, limb([13, 24.4], [21, 24.4], 1.8), ramps.red, 2);
  for (const side of [-1, 1]) {
    mould(p, oval(17 + side * 8.6, 11.4, 3.6), fur, 3);
    p.disc(17 + side * 8.6, 11.8, 1.6, '#5e3226');
  }
  mould(p, oval(17, 17, 10, 7.6), fur, 7, K, 0.2, coat);
  mould(p, oval(17, 20.4, 5.2, 3.4), tones('#dcb07c'), 4, null, 0.3);
  eye(p, 11, 15);
  eye(p, 21, 15);
  p.rect(15, 17, 5, 2, K);
  p.rect(16, 17, 2, 1, '#8a7a90');
  p.rect(17, 19, 1, 2, K);
  p.rect(14, 21, 7, 1, K);
  // His hat: puffs over a band.
  mould(
    p,
    both(oval(11, 5.6, 4.6, 4.4), oval(17, 4.6, 5, 4), oval(23, 5.6, 4.6, 4.4)),
    linen,
    4
  );
  mould(p, slab(10, 8, 14, 5, 1), linen, 2.4);
  for (const x of [13, 17, 21]) p.rect(x, 9, 1, 3, linen[3]);
});
/** Tastes what is in the pot. */
export const taster = art(28, 32, 13, 31, (p) => {
  const fur = tones('#a094a8');
  const coat = hairs(3, 1.1);
  mould(
    p,
    both(limb([18, 29], [24, 28], 1.2), limb([24, 28], [26, 22], 1.2, 0.8)),
    PINK,
    1.4
  );
  mould(p, oval(13, 25, 6.6, 6), fur, 5, K, 0, coat);
  mould(p, slab(8.6, 21, 9, 9.6, 2), ramps.cream, 3, K, 0.2);
  p.rect(10, 25, 6, 1, ramps.cream[4]);
  for (const side of [-1, 1]) {
    mould(p, limb([13 + side * 6, 22], [13 + side * 4.6, 26], 1.7), fur, 2);
    p.rect(13 + side * 4.4 - 1, 26, 2, 2, '#e8a0ac');
    mould(p, oval(13 + side * 7.6, 6.4, 5.2, 5.4), fur, 4);
    mould(p, oval(13 + side * 7.6, 7, 3.2, 3.4), PINK, 3, null, 0.4);
  }
  mould(p, oval(13, 13, 8, 6.6), fur, 6, K, 0.2, coat);
  mould(p, oval(13, 16.2, 3.8, 2.6), tones('#d4c8d4'), 3, null, 0.4);
  mould(p, limb([8, 20], [18, 20], 1.7), ramps.red, 2);
  p.rect(12, 21, 3, 3, ramps.red[2]);
  eye(p, 8, 11);
  eye(p, 16, 11);
  p.rect(12, 14, 3, 2, '#e0607c');
  p.rect(12, 14, 1, 1, '#ffc0cc');
  for (const side of [-1, 1])
    for (const y of [14, 16]) p.rect(side < 0 ? 4 : 18, y, 4, 1, '#e0d8e4');
});

/* --- guard: who wants in. ------------------------------------------------- */

interface Look {
  skin: string;
  hair: string;
  coat: string;
  style: 'short' | 'curls' | 'cap' | 'buns';
}
const LOOKS: readonly Look[] = [
  { skin: '#f4bc8c', hair: '#74402c', coat: '#f08a34', style: 'short' },
  { skin: '#b87a50', hair: '#3a3048', coat: '#e0568e', style: 'curls' },
  { skin: '#f8cca4', hair: '#c8882c', coat: '#5aa848', style: 'cap' },
  { skin: '#87563a', hair: '#a83c28', coat: '#8c68cc', style: 'buns' },
];
/** Down to the hips, which are at y = 0; the legs come from somewhere else. */
export const visitors = LOOKS.map(({ skin, hair, coat, style }) =>
  art(26, 30, 13, 28, (p) => {
    const [flesh, locks, cloth] = [skin, hair, coat].map(tones);
    const curl = hairs(style === 'curls' ? 2 : 4, 1.4);
    if (style === 'buns')
      for (const side of [-1, 1])
        mould(p, oval(13 + side * 6, 4.4, 3.4), locks, 3, K, 0, curl);
    // A rucksack behind, and arms with hands.
    mould(p, slab(4.4, 16.5, 17, 9, 3), tones('#6a5a48'), 3);
    for (const side of [-1, 1]) {
      mould(
        p,
        limb([13 + side * 5.4, 18.4], [13 + side * 7.4, 24], 2.2),
        cloth,
        2.4
      );
      mould(p, oval(13 + side * 7.6, 25.8, 1.7), flesh, 1.6);
    }
    mould(p, slab(7, 16, 12, 12.4, 3), cloth, 4);
    p.rect(13, 18, 1, 10, cloth[4]);
    for (const y of [20, 24]) p.rect(14, y, 1, 1, '#ffe08a');
    for (const x of [8, 17]) p.rect(x, 17, 1, 7, tones('#6a5a48')[3]);
    p.rect(8, 27, 10, 1, cloth[4]);
    mould(p, limb([10.6, 16.2], [15.4, 16.2], 1.4), cloth, 1.5, K, 1);
    mould(p, oval(13, 9.6, 6.8, 6.4), flesh, 6, K, 0.3);
    // Hair over the brow and down the sides.
    const face = both(oval(13, 11.4, 5.2, 4.6), slab(8, 11, 10, 7, 2));
    if (style === 'cap') {
      mould(
        p,
        without(oval(13, 9.4, 7.2, 6.8), face, slab(4, 0, 18, 7, 0)),
        locks,
        2,
        null
      );
      mould(
        p,
        both(oval(12.6, 6.4, 7, 5), slab(6, 6, 14, 2.4, 1)),
        cloth,
        4,
        K,
        0.5
      );
      mould(p, limb([14, 8], [22, 8.4], 1.2), cloth, 1.4, K, -0.6);
      p.rect(11, 3, 3, 3, '#fff4dc');
    } else {
      const top = both(
        oval(13, 7.6, style === 'curls' ? 8.4 : 7.4, 6.4),
        oval(13, 10, 7.4, 5)
      );
      mould(p, without(ragged(top, 0.9, 7), face), locks, 3, K, 0.2, curl);
      if (style === 'short')
        p.poly(
          [
            [9, 7],
            [17, 7],
            [11, 10],
          ],
          locks[2]
        );
    }
    eye(p, 10, 10);
    eye(p, 15, 10);
    for (const x of [8, 16]) p.rect(x, 13, 2, 1, flesh[3]);
    p.rect(12, 14, 3, 1, flesh[5]);
  })
);
/** A bot that wants in as well. */
export const tinBot = art(28, 28, 14, 26, (p) => {
  const { steel, slate, red } = ramps;
  for (const side of [-1, 1]) {
    mould(p, limb([14 + side * 7, 17], [14 + side * 10, 22], 1.5), slate, 2);
    mould(
      p,
      without(
        oval(14 + side * 10.4, 23.4, 2.6),
        slab(14 + side * 10.4 - 1, 24, 2, 4, 0)
      ),
      steel,
      2
    );
    mould(p, slab(14 + side * 9 - 1.5, 6, 3, 5, 1), slate, 1.6);
  }
  p.rect(12, 12, 4, 4, K);
  p.rect(13, 12, 2, 4, slate[1]);
  mould(p, slab(6, 14.6, 16, 11, 2.6), steel, 4, K, -0.4);
  mould(p, slab(9, 17, 10, 6, 1), slate, 2);
  for (const [x, c] of [
    [10, '#ff5a4a'],
    [13, '#ffc93d'],
    [16, '#6ae08a'],
  ] as const) {
    p.rect(x, 18, 2, 2, c);
    p.rect(x, 18, 1, 1, '#ffffff');
  }
  for (const x of [10, 12, 14, 16]) p.rect(x, 21, 1, 1, slate[1]);
  p.rect(14, 0, 1, 3, K);
  mould(p, oval(14.4, 1.4, 1.7), red, 1.6);
  mould(p, slab(5, 2.6, 18, 11, 3), steel, 4);
  p.round(7, 5, 14, 6, 2, K);
  for (const x of [9, 16]) {
    p.rect(x, 6, 3, 2, '#ff4a42');
    p.rect(x + (x < 14 ? 2 : 0), 6, 1, 1, '#ffd0a0');
  }
  for (let x = 9; x < 19; x += 2) p.rect(x, 9, 1, 2, '#e8ecf6');
  for (const x of [6.5, 20.5]) p.rect(x, 12, 1, 1, steel[4]);
});

/* --- party: what watches, 40 wide; its feet are on 38. ------------------------ */

export const watcher = (p: Pen) => {
  const fur = tones('#9a78e8');
  const horn = BONE;
  const coat = hairs(4, 1.6);
  for (const side of [-1, 1]) {
    const x = (k: number) => 20 + side * k;
    mould(
      p,
      both(
        limb([x(8), 10], [x(14), 7], 3, 2.2),
        limb([x(14), 7], [x(15), 1.8], 2.2, 0.8)
      ),
      horn,
      2.6,
      K,
      0,
      (_, y) => (y % 3 ? 0.2 : -1)
    );
    mould(p, oval(x(8), 35.6, 5, 2.8), fur, 3, K, -0.6);
    for (const d of [-3, 0, 3]) p.rect(x(8) + d - 0.5, 36, 1, 2, '#fff4dc');
    mould(p, limb([x(15), 20], [x(17), 29], 3, 2.4), fur, 3, K, -0.2, coat);
  }
  mould(p, ragged(slab(4.4, 7, 31.2, 29, 13), 1.6, 3), fur, 11, K, 0, coat);
  mould(p, oval(20, 30.6, 9, 4.6), tones('#d4c0ff'), 5, null, 0, coat);
  for (const side of [-1, 1]) {
    const x = 20 + side * 6.6;
    mould(p, oval(x, 14.6, 5.8, 6), tones('#f4ecff'), 6);
    p.disc(x - side, 15.4, 3.2, '#5a9a30');
    p.disc(x - side, 15.4, 2, K);
    p.rect(x - side - 2, 13, 2, 2, '#ffffff');
    p.line(x - 5, side < 0 ? 7 : 8, x + 5, side < 0 ? 8 : 7, fur[5], 2);
  }
  mould(p, oval(20, 7, 3.4), tones('#f4ecff'), 3);
  p.disc(20, 7, 1.8, '#5a9a30');
  p.rect(19, 6, 2, 2, K);
  p.round(9, 22, 22, 8, 4, K);
  p.round(10, 23, 20, 6, 3, '#7a1c3c');
  p.ellipse(20, 28, 6, 2, '#f07a8e');
  for (const [at, h] of [
    [11, 3],
    [15, 2],
    [19, 2],
    [23, 2],
    [27, 3],
  ])
    p.rect(at, 23, 2, h, '#fff8e8');
  for (const [x, y] of [
    [7, 19],
    [30, 32],
    [9, 32],
  ])
    p.rect(x, y, 2, 1, fur[4]);
};

/* --- statpixel: two who fight it out, looking to the right. ------------------- */

/** A body whose hips are at 0, with a leg and an arm to swing. */
const fighter = (
  skin: string,
  hair: string,
  shirt: string,
  legs: string,
  plume: Ramp
) => {
  const [flesh, locks, cloth, cotton] = [skin, hair, shirt, legs].map(tones);
  const { steel, brass } = ramps;
  return {
    body: art(18, 24, 8, 22, (p) => {
      mould(p, slab(4, 13, 8, 9.4, 2), cloth, 3);
      p.rect(4, 19, 8, 1, '#3a2418');
      p.rect(8, 19, 2, 1, brass[1]);
      mould(p, oval(8, 15.4, 4.4, 2.6), steel, 2, null, -0.2);
      p.rect(8, 13, 1, 5, steel[4]);
      mould(p, slab(3, 5, 10, 8.6, 3), flesh, 4);
      p.rect(3, 8, 2, 5, locks[2]);
      p.rect(3, 8, 1, 5, locks[1]);
      p.rect(7, 9, 2, 2, K);
      p.rect(11, 9, 2, 2, K);
      p.rect(7, 9, 1, 1, '#ffffff');
      p.rect(11, 9, 1, 1, '#ffffff');
      p.rect(9, 12, 3, 1, flesh[5]);
      // A helmet, open at the front, with a crest.
      mould(
        p,
        both(slab(2.6, 3, 11, 4.4, 2), slab(2.6, 4, 2.6, 6, 1)),
        steel,
        2.4
      );
      p.rect(5, 6, 8, 1, steel[4]);
      mould(
        p,
        both(limb([9, 2.4], [4, 2.4], 1.4), limb([4, 2.4], [2, 6], 1.4, 0.8)),
        plume,
        1.6
      );
    }),
    leg: art(7, 10, 3, 1, (p) => {
      mould(p, slab(1, 0, 4, 7, 1), cotton, 2);
      mould(p, slab(1, 6, 5, 3, 1), tones('#5a4438'), 2);
    }),
    arm: art(7, 10, 3.5, 1, (p) => {
      mould(p, slab(2, 4, 3, 5, 1), flesh, 1.6);
      mould(p, slab(1.4, 1, 4.2, 4, 1.4), cloth, 2);
      p.rect(2, 1, 3, 1, steel[1]);
    }),
  };
};
export const redFighter = fighter(
  '#e0a87c',
  '#6a3a24',
  '#d84a3c',
  '#4a5894',
  ramps.red
);
export const blueFighter = fighter(
  '#b87c58',
  '#2a2430',
  '#3c7ad8',
  '#5a5a6c',
  ramps.blue
);
