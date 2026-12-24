/*
 * What the machines in the rooms are built from: turned metal, planks, enamel
 * and glass, shaded pixel by pixel and painted once. The light always comes
 * from the upper left.
 */
import { art, K } from '../engine/parts.ts';
import { blend, hash, noise, type Pen } from '../engine/pix.ts';

/** Five colours from the shade to the light. */
export type Ramp = readonly [string, string, string, string, string];
export const STEEL: Ramp = [
  '#363b50',
  '#596079',
  '#868ea6',
  '#b8c0d2',
  '#f2f6ff',
];
export const IRON: Ramp = [
  '#24202f',
  '#393548',
  '#55506a',
  '#7d7796',
  '#b9b3cc',
];
export const GOLD: Ramp = [
  '#743c1c',
  '#ac6820',
  '#dc9a2e',
  '#ffcb48',
  '#fff4bc',
];
export const COPPER: Ramp = [
  '#5a2422',
  '#8e4030',
  '#c06a44',
  '#e89a68',
  '#ffd4a8',
];
export const OAK: Ramp = [
  '#54321f',
  '#7c4e2e',
  '#a5703f',
  '#c9955a',
  '#eabf84',
];
const WALNUT: Ramp = ['#2c1a16', '#472b20', '#66402c', '#875a3c', '#b58358'];
const CLARET: Ramp = ['#3a0f24', '#64182f', '#942640', '#c44454', '#f08a80'];
const NAVY: Ramp = ['#141f4a', '#20346e', '#2f4f98', '#4c78c2', '#92baf0'];
export const GREEN: Ramp = [
  '#0f2c22',
  '#1b4834',
  '#2d6b4c',
  '#4c9670',
  '#96dab0',
];
const TEAL: Ramp = ['#0f2f3a', '#1c5058', '#2f7a7c', '#52a69c', '#a4e6d4'];

/** Shades and lights of any colour. */
export const tint = (c: string): Ramp => [
  blend(c, '#1c1030', 0.55),
  blend(c, '#2c1840', 0.28),
  c,
  blend(c, '#fff4dc', 0.32),
  blend(c, '#fff8e8', 0.72),
];

/** The same metal seen in a hollow: its upper edge is the dark one. */
const sunk = ([a, b, c, d, e]: Ramp): Ramp => [e, d, c, b, a];

type Shape = (x: number, y: number) => boolean;
/** `tone` is 0 to 4, from the way the edge there faces the light. */
type Skin = (x: number, y: number, tone: number) => string;

/** A box with round corners, `r` deep, as a shape. */
export const rounded =
  (x: number, y: number, w: number, h: number, r: number): Shape =>
  (a, b) => {
    if (a < x || b < y || a > x + w || b > y + h) return false;
    const dx = Math.max(x + r - a, a - (x + w - r), 0);
    const dy = Math.max(y + r - b, b - (y + h - r), 0);
    return dx * dx + dy * dy <= r * r;
  };
/** The same with a round top, as wide as it is. */
export const arched =
  (x: number, y: number, w: number, h: number): Shape =>
  (a, b) => {
    const r = w / 2;
    if (a < x || a > x + w || b > y + h) return false;
    return b >= y + r || Math.hypot(a - x - r, b - y - r) <= r;
  };
export const polygon =
  (points: readonly (readonly [number, number])[]): Shape =>
  (a, b) => {
    let on = false;
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if (ay <= b !== by <= b && a < ax + ((b - ay) / (by - ay)) * (bx - ax))
        on = !on;
    });
    return on;
  };

/**
 * A shape with an outline and a bevel two pixels wide. The outline is its own
 * outermost pixel, so it is as large as the shape says.
 */
export function mould(
  p: Pen,
  [x0, y0, w, h]: readonly [number, number, number, number],
  shape: Shape,
  skin: Ramp | Skin,
  line = K
) {
  const wide = w + 6;
  const depth = new Uint8Array(wide * (h + 6));
  const at = (x: number, y: number) => depth[(y + 3) * wide + x + 3];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (shape(x0 + x + 0.5, y0 + y + 0.5)) depth[(y + 3) * wide + x + 3] = 1;
  // Two rounds, each marks what is wholly surrounded by the one before.
  for (const n of [1, 2])
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (
          at(x, y) === n &&
          Math.min(at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)) >= n
        )
          depth[(y + 3) * wide + x + 3] = n + 1;
  const paint =
    typeof skin === 'function'
      ? skin
      : (_x: number, _y: number, t: number) => skin[t];
  for (let y = 0; y < h; y++) {
    // Pixels of one colour next to each other are painted in one go.
    let [from, color] = [0, ''];
    for (let x = 0; x <= w; x++) {
      const d = x < w ? at(x, y) : 0;
      let tone = 2;
      if (d === 2)
        tone =
          at(x, y - 1) < 2
            ? 4
            : at(x - 1, y) < 2
              ? 3
              : at(x, y + 1) < 2
                ? 0
                : 1;
      else if (at(x, y - 1) < 3 && at(x, y + 1) > 2) tone = 3;
      else if (at(x, y + 1) < 3) tone = 1;
      const c = !d ? '' : d === 1 ? line : paint(x0 + x, y0 + y, tone);
      if (c === color) continue;
      if (color) p.rect(x0 + from, y0 + y, x - from, 1, color);
      [from, color] = [x, c];
    }
  }
}

const step = (v: number) => Math.max(0, Math.min(4, Math.round(v)));

/** Planks with a grain, `high` pixels each; `up` turns them upright. */
export const planks =
  (ramp: Ramp, high: number, seed = 1, up = false): Skin =>
  (x, y, tone) => {
    const [along, across] = up ? [y, x] : [x, y];
    const row = Math.floor(across / high);
    const joint = ((across % high) + high) % high;
    if (tone === 2 || tone === 3) {
      if (joint < 1) return ramp[0];
      if (joint < 2) return ramp[3];
    }
    const wave = noise(
      along / 13,
      across / 1.7 + noise(along / 17, row * 9, seed) * 1.6,
      seed + row
    );
    return ramp[step(tone + (wave > 0.38 ? 1 : wave < -0.32 ? -1 : 0))];
  };
/** One piece of wood with a grain. */
export const wood = (ramp: Ramp, seed = 1, up = false): Skin =>
  planks(ramp, 999, seed, up);

/** Brushed or painted metal with a sheen that runs across it. */
const sheen =
  (ramp: Ramp, from: number, wide: number): Skin =>
  (x, y, tone) => {
    const v = (x + y * 0.5 - from) / wide;
    const lit = tone === 2 && v > 0 && v < 1 && (v < 0.6 || v > 0.75);
    return ramp[lit ? 3 : tone];
  };

/** `long` pixels of a turned thing, from `a` to `b` out of its middle. */
type Turn = readonly [long: number, a: number, b?: number, bulge?: number];
/** How light a round thing is from its left (-1) to its right (1). */
const curve = (u: number) =>
  u < -0.84
    ? 2
    : u < -0.62
      ? 3
      : u < -0.36
        ? 4
        : u < -0.1
          ? 3
          : u < 0.34
            ? 2
            : u < 0.76
              ? 1
              : u < 0.92
                ? 0
                : 1;
/**
 * Turned on a lathe around x = `cx`, from `y` down. `lying` turns it around a
 * level line instead: then `cx` is its height, and it runs from `y` rightwards.
 */
export function turned(
  p: Pen,
  cx: number,
  y: number,
  turns: readonly Turn[],
  ramp: Ramp,
  lying = false
) {
  const halves: number[] = [];
  for (const [long, a, b = a, bulge = 0] of turns)
    for (let i = 0; i < long; i++) {
      const t = (i + 0.5) / long;
      halves.push(Math.round(a + (b - a) * t + bulge * 4 * t * (1 - t)));
    }
  const put = (u: number, v: number, w: number, h: number, c: string) =>
    lying ? p.rect(v, u, h, w, c) : p.rect(u, v, w, h, c);
  halves.forEach((h, i) => {
    put(cx - h - 1, y + i, h * 2 + 2, 1, K);
    put(cx - h, y + i - 1, h * 2, 3, K);
  });
  halves.forEach((h, i) => {
    // A ledge catches the light, and what is under one is in its shade.
    const above = i ? halves[i - 1] : 0;
    const below = halves[i + 1] ?? 0;
    const edge =
      h > above + 0.5 ? 1 : h > below + 0.5 || above > h + 0.5 ? -1 : 0;
    for (let k = -h; k < h; k++) {
      const tone = curve((k + 0.5) / h);
      put(cx + k, y + i, 1, 1, ramp[step(tone + edge)]);
    }
  });
}

/**
 * Round and seen from the front: `color` gets how far out it is (0 to 1) and
 * how much it faces the light (-1 to 1).
 */
export function plate(
  p: Pen,
  cx: number,
  cy: number,
  r: number,
  color: (far: number, light: number) => string | undefined
) {
  for (let y = -Math.ceil(r); y < r; y++)
    for (let x = -Math.ceil(r); x < r; x++) {
      const [a, b] = [x + 0.5, y + 0.5];
      const far = Math.hypot(a, b);
      if (far > r) continue;
      const c = color(far / r, (-a * 0.6 - b * 0.8) / (far || 1));
      if (c) p.rect(cx + x, cy + y, 1, 1, c);
    }
}
/** A ring of metal: light at the upper left on its outside, not its inside. */
function hoopOf(
  p: Pen,
  cx: number,
  cy: number,
  r: number,
  wide: number,
  ramp: Ramp
) {
  p.disc(cx, cy, r + 1, K);
  plate(p, cx, cy, r, (far, light) => {
    const d = (1 - far) * r;
    if (d > wide) return K;
    const way = d < wide / 2 ? light : -light;
    return ramp[step(2 + way * 2.2)];
  });
}
/** A bolt with a slot or a rivet, 3 pixels wide. */
export function bolt(p: Pen, x: number, y: number, ramp: Ramp = STEEL) {
  p.rect(x - 1, y, 3, 1, ramp[2]);
  p.rect(x, y - 1, 1, 3, ramp[2]);
  p.rect(x - 1, y - 1, 2, 1, ramp[4]);
  p.rect(x - 1, y, 1, 1, ramp[4]);
  p.rect(x, y, 1, 1, ramp[3]);
  p.rect(x + 1, y + 1, 1, 1, ramp[0]);
}
/** Light on glass: two slanted streaks inside a box. */
export function glare(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  at = 0.62,
  alpha = 0.13
) {
  const { g } = p;
  g.save();
  g.globalAlpha = alpha;
  for (let k = 0; k < h; k++)
    for (const [from, wide] of [
      [0, 0.13],
      [0.17, 0.045],
    ]) {
      const left = Math.max(0, Math.round((at + from) * w - k * 0.7));
      const right = Math.min(w, Math.round((at + from + wide) * w - k * 0.7));
      if (right > left) p.rect(x + left, y + k, right - left, 1, '#ffffff');
    }
  g.restore();
}
/** Letters of a pixel map, painted with a ramp or a palette. */
export function stencil(
  p: Pen,
  x: number,
  y: number,
  rows: readonly string[],
  colors: Readonly<Record<string, string>>
) {
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (colors[c]) p.rect(x + i, y + j, 1, 1, colors[c]);
    })
  );
}

/* --- bronify ---------------------------------------------------------------- */

/** Walnut, with a cloth front, brass corners and rubber feet. */
export const speaker = art(40, 78, 20, 76, (p) => {
  for (const x of [5, 27]) turned(p, x + 4, 73, [[3, 4, 3]], IRON);
  mould(p, [1, 0, 38, 74], rounded(1, 0, 38, 74, 6), wood(WALNUT, 4, true));
  // The cloth is a fine mesh that the edge of the wood throws a shade on.
  mould(p, [5, 5, 30, 64], rounded(5, 5, 30, 64, 4), (x, y, tone) =>
    tone === 4 || tone === 3
      ? '#1c0f1e'
      : (x + y) % 2
        ? '#3f2338'
        : x < 12
          ? '#37203a'
          : '#2c172b'
  );
  for (const [x, y] of [
    [1, 0],
    [31, 0],
    [1, 66],
    [31, 66],
  ])
    mould(
      p,
      [x, y, 8, 8],
      (a, b) =>
        rounded(1, 0, 38, 74, 6)(a, b) &&
        Math.min(Math.abs(a - (x < 9 ? 1 : 39)), Math.abs(b - (y ? 74 : 0))) <
          4,
      GOLD
    );
  // Brass name plate.
  mould(p, [13, 61, 14, 6], rounded(13, 61, 14, 6, 2), GOLD);
  for (const x of [16, 19, 22]) p.rect(x, 63, 2, 1, GOLD[0]);
  for (const [y, r] of [
    [18, 9],
    [43, 14],
  ]) {
    p.disc(20.5, y + 1, r + 1, '#170b18');
    hoopOf(p, 20, y, r, 3, r > 10 ? GOLD : STEEL);
  }
});
/** The cone alone, to be pushed by the beat. */
const coneOf = (r: number) =>
  art(r * 2 + 2, r * 2 + 2, r + 1, r + 1, (p) => {
    const c = r + 1;
    plate(p, c, c, r, (far, light) => {
      if (far > 0.97) return K;
      // A rubber roll, a paper cone that falls away, and a brass cap.
      if (far > 0.76)
        return IRON[step(1.4 + light * (far > 0.87 ? 1.4 : -1.2))];
      if (far > 0.36)
        return ['#2c1a2c', '#452a44', '#5f3d5c', '#7c5476', '#9a7090'][
          step(2 - light * 1.5 + (far - 0.56) * 2)
        ];
      return GOLD[step(1.9 + light * (0.4 + far * 5) + (far < 0.16 ? 1 : 0))];
    });
  });
export const cones = { small: coneOf(6), large: coneOf(11) };

/** Post, a padded foot on wheels, and the arms that hold the board. */
export const hoopStand = art(84, 76, 42, 76, (p) => {
  for (const x of [15, 69]) {
    plate(p, x, 71, 5, (far, light) =>
      far > 0.8
        ? K
        : far > 0.45
          ? IRON[step(1.6 + light)]
          : STEEL[step(2 + light * 2)]
    );
  }
  turned(p, 42, 0, [[52, 5]], STEEL);
  // A sleeve of foam, laced at the front.
  turned(
    p,
    42,
    14,
    [
      [3, 7, 9],
      [24, 9, 10],
      [4, 10, 8],
    ],
    CLARET
  );
  for (let y = 18; y < 42; y += 5) {
    p.rect(39, y, 6, 1, '#fff4dc');
    p.rect(39, y + 1, 6, 1, CLARET[0]);
  }
  // The foot: a cushion with seams, on a steel frame.
  mould(p, [6, 66, 72, 8], rounded(6, 66, 72, 8, 3), STEEL);
  mould(
    p,
    [8, 42, 68, 29],
    (x, y) => {
      const u = Math.min(1, Math.max(0, (y - 42) / 28));
      const half = 22 + 11 * Math.sin((u * Math.PI) / 2) ** 0.8;
      const top = 42 + Math.max(0, (Math.abs(x - 42) - 16) * 0.55);
      return Math.abs(x - 42) < half && y > top && y < 70;
    },
    (x, y, tone) => {
      const seam = Math.abs(Math.abs(x + 0.5 - 42) - (18 + (y - 42) * 0.28));
      if (seam < 0.6 && y > 46) return CLARET[0];
      if (seam < 1.6 && y > 46 && y % 3 === 0) return '#ffd0b8';
      const lit = x < 26 && y < 54 && tone === 2;
      return CLARET[lit ? 3 : x > 62 && tone === 2 ? 1 : tone];
    }
  );
  // Its number, on a patch.
  plate(p, 42, 57, 11, (far, light) =>
    far > 0.92 ? K : far > 0.78 ? GOLD[step(2.3 + light * 2)] : '#3c1440'
  );
  stencil(
    p,
    35,
    53,
    [
      '.yyyy...yyyy..',
      'yy..yy.yy..yy.',
      '....yy.....yy.',
      '...yy....yyy..',
      '..yy.......yy.',
      '.yy...kyy..yy.',
      'yyyyyy..yyyy..',
    ],
    { y: '#ffd35c' }
  );
});

/** Glass in a gold frame; the words go on the glass later. */
export const backboard = art(108, 66, 54, 4, (p) => {
  mould(p, [2, 2, 104, 60], rounded(2, 2, 104, 60, 7), GOLD);
  mould(p, [5, 5, 98, 54], rounded(5, 5, 98, 54, 5), (_x, y, tone) =>
    tone > 2
      ? '#1c0c26'
      : ['#3f2050', '#381b48', '#31173f'][Math.floor(y / 20.1)]
  );
  glare(p, 7, 7, 94, 50, 0.8, 0.1);
  // The painted square, a little worn.
  for (const [x, y, w, h] of [
    [37, 23, 34, 2],
    [37, 23, 2, 24],
    [69, 23, 2, 24],
    [37, 46, 34, 2],
  ]) {
    p.rect(x, y + 1, w, h, '#1c0c26');
    p.rect(x, y, w, h, '#fff4dc');
    if (w > 9) p.rect(x + 20, y + h - 1, w - 20, 1, '#d8c0b8');
  }
  // Foam along the bottom, in pieces.
  for (let i = 0; i < 6; i++) {
    const x = 4 + i * 17;
    if (i === 2 || i === 3) continue;
    mould(p, [x, 56, 16, 8], rounded(x, 56, 16, 8, 3), CLARET);
  }
  // The iron the ring is bolted to.
  mould(p, [44, 48, 20, 11], rounded(44, 48, 20, 11, 2), STEEL);
  for (const x of [47, 60]) bolt(p, x, 51);
  for (const [x, y] of [
    [8, 8],
    [99, 8],
    [8, 53],
    [99, 53],
  ])
    bolt(p, x, y, GOLD);
});
export const crown = art(38, 24, 19, 23, (p) => {
  // The far side of the band shows between the points.
  p.ellipse(19, 16, 14, 3, K);
  p.ellipse(19, 16, 13, 2, GOLD[0]);
  mould(
    p,
    [1, 2, 36, 21],
    (x, y) => {
      const u = Math.abs(x - 19);
      if (u > 16.5 - (y > 12 ? (y - 12) * 0.12 : 0)) return false;
      const low = 20.5 + Math.sqrt(Math.max(0, 1 - (u / 17) ** 2)) * 2;
      const tooth = u < 8 ? 8 + u * 0.9 : 15 - (u - 8) * 0.75;
      return y > tooth && y < low;
    },
    (x, y, tone) => {
      if (y === 17) return GOLD[1];
      if (y === 18) return GOLD[4];
      return GOLD[tone === 2 && x < 14 ? 3 : tone === 2 && x > 28 ? 1 : tone];
    }
  );
  for (const [x, y, r] of [
    [3, 9, 2.5],
    [19, 7, 3],
    [35, 9, 2.5],
  ])
    plate(p, x, y, r, (far, light) =>
      far > 0.72 ? K : GOLD[step(3 + light * 2)]
    );
  for (const [x, c, l] of [
    [8, '#d8283c', '#ffa098'],
    [19, '#38a8d8', '#d0f6ff'],
    [30, '#d8283c', '#ffa098'],
  ] as const) {
    p.rect(x - 2, 19, 4, 3, K);
    p.rect(x - 1, 18, 2, 5, K);
    p.rect(x - 1, 19, 2, 3, c);
    p.rect(x - 1, 19, 1, 1, l);
  }
});

/* --- axum-codec -------------------------------------------------------------- */

/** An old wireless of enamel and brass, with a round top over the dial. */
export const codec = art(112, 112, 56, 111, (p) => {
  // A stepped foot, on brass claws.
  for (const x of [12, 100])
    turned(
      p,
      x,
      106,
      [
        [2, 5],
        [3, 6, 4],
      ],
      GOLD
    );
  mould(p, [4, 95, 104, 12], rounded(4, 95, 104, 12, 3), sheen(NAVY, 60, 24));
  mould(p, [8, 90, 96, 7], rounded(8, 90, 96, 7, 3), GOLD);
  mould(p, [10, 1, 92, 92], arched(10, 1, 92, 92), (x, y, tone) => {
    if (tone === 2 && x < 24 && y > 40) return NAVY[3];
    if (tone === 2 && x > 90) return NAVY[1];
    return NAVY[tone];
  });
  // An inlay of brass that follows the edge.
  const inlay = (d: number) => arched(10 + d, 1 + d, 92 - d * 2, 92 - d * 2);
  const [out, within] = [inlay(4), inlay(5)];
  for (let y = 4; y < 88; y++)
    for (let x = 12; x < 100; x++)
      if (out(x + 0.5, y + 0.5) && !within(x + 0.5, y + 0.5))
        p.rect(x, y, 1, 1, x + y < 100 ? GOLD[3] : GOLD[1]);
  // The well the dial sits in.
  p.disc(56, 51, 42, NAVY[4]);
  p.disc(55.5, 50.5, 42, NAVY[0]);
  // Louvres in the lower corners.
  for (const x of [17, 80])
    for (let k = 0; k < 4; k++) {
      p.rect(x + (x < 50 ? 0 : 3 - k), 78 + k * 3, 12 - (3 - k), 1, K);
      p.rect(x + (x < 50 ? 0 : 3 - k), 79 + k * 3, 12 - (3 - k), 1, NAVY[4]);
    }
  mould(p, [19, 98, 74, 7], rounded(19, 98, 74, 7, 3), () => '#0e1330');
});
/** Where the question goes in and the answer comes out: a brass mouth. */
export const mouth = art(18, 48, 9, 24, (p) => {
  turned(
    p,
    24,
    1,
    [
      [3, 17, 18],
      [6, 18, 21, -1],
      [4, 22],
      [2, 20],
    ],
    GOLD,
    true
  );
  p.rect(13, 6, 2, 36, K);
});
/** A glass tube in brass rings, that comes up out of the floor. */
export const pipe = art(76, 34, 0, 33, (p) => {
  mould(p, [1, 8, 74, 19], rounded(1, 8, 78, 19, 1), (_x, y) =>
    y < 11 ? '#3a5c98' : y < 13 ? '#1c2c58' : y < 22 ? '#121a3c' : '#22366a'
  );
});
/** The rings it is held by, in front of what goes through. */
export const pipeRings = art(76, 34, 0, 33, (p) => {
  p.rect(12, 9, 62, 1, 'rgba(200,225,255,0.7)');
  p.rect(12, 11, 62, 1, 'rgba(200,225,255,0.25)');
  turned(
    p,
    17,
    0,
    [
      [3, 11, 13],
      [7, 13],
      [3, 11],
    ],
    GOLD,
    true
  );
  for (const x of [28, 58])
    turned(
      p,
      17,
      x,
      [
        [1, 10],
        [3, 12],
        [2, 11],
      ],
      GOLD,
      true
    );
  turned(
    p,
    7,
    29,
    [
      [2, 6],
      [3, 8],
    ],
    GOLD
  );
});

export const capsule = art(22, 14, 11, 7, (p) => {
  mould(p, [1, 0, 20, 14], rounded(1, 0, 20, 14, 7), GOLD);
  mould(p, [5, 1, 12, 12], rounded(5, 1, 12, 12, 4), (_x, _y, tone) =>
    tone > 2 ? '#ffffff' : tone < 1 ? '#d8c8a8' : '#fff4dc'
  );
});
const bulb = art(10, 10, 5, 5, (p) => {
  hoopOf(p, 5, 5, 4, 1, STEEL);
});
/** A small round lamp, lit when it has a colour. */
export function lampOf(p: Pen, x: number, y: number, c?: string) {
  bulb(p, x, y);
  p.disc(x, y, 3, c ?? '#33406a');
  p.rect(x - 2, y - 2, 2, 1, c ? '#ffffff' : '#5a6a9a');
}

/* --- moonqwake --------------------------------------------------------------- */

/** The bowl the moon floats over, with a coil around its foot. */
export const cradle = art(92, 26, 46, 25, (p) => {
  turned(
    p,
    46,
    18,
    [
      [2, 34, 36],
      [2, 38],
      [3, 40],
    ],
    IRON
  );
  turned(p, 46, 11, [[7, 17, 25, -2]], STEEL);
  for (let k = 0; k < 3; k++)
    turned(p, 46, 12 + k * 2, [[1, 19 + k * 2]], COPPER);
  turned(
    p,
    46,
    4,
    [
      [2, 36],
      [6, 35, 18, 3],
    ],
    STEEL
  );
  p.ellipse(46, 5, 37, 5, K);
  p.ellipse(46, 5, 36, 4, STEEL[3]);
  p.ellipse(46, 5, 33, 3, '#123048');
});
/** A drum between two turned lids, on a chest with a brass front. */
export const seismograph = art(104, 96, 50, 95, (p) => {
  for (const x of [15, 77])
    turned(
      p,
      x,
      90,
      [
        [2, 6],
        [3, 7, 5],
      ],
      GOLD
    );
  mould(p, [6, 73, 80, 18], rounded(6, 73, 80, 18, 5), wood(OAK, 7));
  mould(p, [2, 70, 88, 6], rounded(2, 70, 88, 6, 3), wood(OAK, 9));
  // A dial, two knobs and a plate.
  mould(p, [30, 77, 32, 11], rounded(30, 77, 32, 11, 3), GOLD);
  mould(p, [33, 79, 26, 7], rounded(33, 79, 26, 7, 2), () => '#2a1a1c');
  for (const x of [18, 73]) {
    hoopOf(p, x, 82, 5, 2, GOLD);
    plate(p, x, 82, 3, (_far, light) => IRON[step(2 + light * 2)]);
  }
  // Lids.
  turned(
    p,
    46,
    0,
    [
      [3, 28, 38],
      [2, 40],
      [3, 41],
      [2, 38],
    ],
    STEEL
  );
  turned(
    p,
    46,
    61,
    [
      [2, 38],
      [3, 41],
      [2, 40],
      [2, 38, 34],
    ],
    STEEL
  );
  for (const y of [6, 64])
    for (let x = 10; x < 84; x += 8) p.rect(x, y, 2, 1, STEEL[0]);
  // The post the arm turns on.
  mould(p, [80, 62, 20, 6], rounded(80, 62, 20, 6, 2), GOLD);
  turned(
    p,
    92,
    40,
    [
      [3, 2, 3],
      [2, 4],
      [14, 2],
      [3, 4, 5],
    ],
    GOLD
  );
  p.rect(9, 9, 74, 54, K);
  // Paper around a drum: lighter where it bulges.
  for (let x = 0; x < 72; x++) {
    const u = (x + 0.5) / 36 - 1;
    const c =
      Math.abs(u) > 0.94
        ? '#a8947c'
        : Math.abs(u) > 0.82
          ? '#cdbb9c'
          : u > 0.6
            ? '#e2d2b4'
            : u < -0.2 && u > -0.6
              ? '#fffaec'
              : '#f4e8cc';
    p.rect(10 + x, 9, 1, 54, c);
  }
  p.rect(10, 9, 72, 2, '#bca88c');
});
/** The same shade again, over what is written. */
export const drumShade = art(72, 54, 0, 0, (p) => {
  for (const [x, w, a] of [
    [0, 3, 0.4],
    [3, 5, 0.2],
    [58, 8, 0.12],
    [66, 6, 0.4],
  ])
    p.rect(x, 0, w, 54, `rgba(70,46,40,${a})`);
});
export const lampFoot = art(16, 14, 8, 13, (p) => {
  turned(
    p,
    8,
    1,
    [
      [3, 3],
      [4, 4, 3],
      [3, 5],
      [2, 6],
    ],
    STEEL
  );
});

const dome = (dark: string, mid: string, light: string) =>
  art(12, 11, 6, 6, (p) => {
    mould(p, [0, 0, 12, 11], rounded(0, 0, 12, 14, 6), (x, y, tone) =>
      x < 6 && y < 5 && tone > 1 ? light : tone < 2 ? dark : mid
    );
  });
export const beacon = dome('#4a2028', '#7a3438', '#b05a54');
export const hotBeacon = dome('#d8302c', '#ff6a4c', '#fff0c8');
export const knob = art(11, 11, 5.5, 5.5, (p) => {
  p.disc(5.5, 5.5, 5, K);
  plate(p, 5.5, 5.5, 4, (_far, light) => GOLD[step(2.4 + light * 1.8)]);
});

/* --- stock-predict ----------------------------------------------------------- */

/** A ticker's screen in a round green case on a turned leg. */
export const tickerCase = art(80, 114, 40, 113, (p) => {
  turned(
    p,
    40,
    98,
    [
      [2, 16],
      [4, 18, 24],
      [3, 27],
      [3, 29],
      [3, 26],
    ],
    GREEN
  );
  turned(
    p,
    40,
    64,
    [
      [4, 8],
      [3, 10],
      [9, 5, 8, 2],
      [3, 9],
      [10, 6, 5],
      [3, 8],
      [3, 12],
    ],
    GOLD
  );
  mould(p, [1, 1, 78, 68], rounded(1, 1, 78, 68, 9), sheen(GREEN, 50, 26));
  mould(p, [5, 5, 70, 58], rounded(5, 5, 70, 58, 6), GOLD);
  mould(p, [6, 6, 68, 56], rounded(6, 6, 68, 56, 5), (_x, y, tone) =>
    tone > 2 ? '#06100c' : y < 34 ? '#0f231b' : '#0c1c16'
  );
  for (const y of [18, 30, 42, 54]) p.rect(8, y, 64, 1, '#1b392d');
  for (const x of [14, 61]) bolt(p, x, 65, GOLD);
  for (let k = 0; k < 7; k++) p.rect(24 + k * 5, 64, 3, 2, GREEN[0]);
});
export const screenGlare = art(68, 56, 0, 0, (p) =>
  glare(p, 2, 2, 64, 52, 0.7, 0.12)
);
/** One cell of its memory: a valve of glass between two brass collars. */
export const valve = art(32, 90, 16, 89, (p) => {
  turned(
    p,
    16,
    53,
    [
      [3, 12],
      [3, 9, 7],
      [18, 5],
      [2, 7],
      [6, 4, 6],
      [3, 9],
    ],
    GREEN
  );
  mould(p, [5, 17, 22, 36], rounded(5, 17, 22, 36, 4), (x) =>
    x < 8 ? '#2f5a4a' : x > 23 ? '#1d4034' : '#0b1a14'
  );
  turned(
    p,
    16,
    49,
    [
      [2, 11, 13],
      [4, 13],
      [2, 11],
    ],
    GOLD
  );
  turned(
    p,
    16,
    14,
    [
      [2, 11],
      [3, 13, 12],
    ],
    GOLD
  );
  mould(p, [2, 0, 28, 15], rounded(2, 0, 28, 15, 5), GREEN);
});
/** A gate: a wedge of steel with a rubber lip; the lower one is turned over. */
export const gate = art(16, 14, 8, 0, (p) => {
  mould(
    p,
    [0, 0, 16, 14],
    polygon([
      [0, 0],
      [16, 0],
      [16, 10],
      [13, 14],
      [3, 14],
      [0, 10],
    ]),
    STEEL
  );
  p.rect(4, 11, 8, 2, COPPER[2]);
  p.rect(4, 4, 8, 1, STEEL[1]);
  p.rect(4, 5, 8, 1, STEEL[4]);
});
/** The chest with the reels, where all three keep what they know. */
export const memory = art(96, 24, 48, 23, (p) => {
  for (const x of [10, 86]) turned(p, x, 19, [[3, 5, 4]], GOLD);
  mould(p, [1, 1, 94, 20], rounded(1, 1, 94, 20, 7), sheen(GREEN, 30, 30));
  mould(p, [22, 4, 52, 14], rounded(22, 4, 52, 14, 4), GOLD);
  mould(p, [24, 6, 48, 10], rounded(24, 6, 48, 10, 3), () => '#0c1c16');
  for (const x of [12, 84]) p.disc(x, 11, 9, GREEN[0]);
});
export const reelOf = art(19, 19, 9.5, 9.5, (p) => {
  const c = 9.5;
  p.disc(c, c, 8.5, K);
  plate(
    p,
    c,
    c,
    7.5,
    (far, light) => GOLD[step(2.4 + light * (far > 0.8 ? 2 : 1))]
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    p.disc(c + Math.cos(a) * 4.4, c + Math.sin(a) * 4.4, 2, '#2a1a24');
  }
  p.rect(8, 8, 3, 3, K);
  p.rect(9, 9, 1, 1, GOLD[4]);
});
/** Claws hold the ball, over a cloth with a gold hem. */
export const seerFoot = art(64, 46, 32, 45, (p) => {
  mould(
    p,
    [2, 10, 60, 35],
    (x, y) => {
      const u = (y - 10) / 34;
      const half = 14 + 13 * u + 2 * u * Math.sin(x * 0.75);
      return Math.abs(x - 32) < half && y < 43 + Math.sin(x * 0.75) * 1.4;
    },
    (x, y, tone) => {
      // Folds run out from under the ball.
      const u = (y - 10) / 34;
      const v = (x + 0.5 - 32) / (14 + 13 * u);
      const fold = Math.sin(v * 11.5 + 0.6);
      if (y > 36 && y < 40) return GOLD[step(2 + fold * 1.6)];
      return GREEN[step((tone === 2 ? 1.9 : tone) + fold * 1.2)];
    }
  );
  turned(
    p,
    32,
    4,
    [
      [3, 15, 17],
      [2, 19],
      [4, 17, 13],
    ],
    GOLD
  );
  for (const x of [13, 51]) {
    const s = x < 32 ? 1 : -1;
    p.line(x + s * 3, 9, x - s, 2, K, 5);
    p.line(x + s * 3, 9, x - s, 2, GOLD[2], 3);
    p.rect(x - s - 1, 1, 2, 3, GOLD[4]);
  }
});
/** The dark inside of the ball, and the light on its outside. */
export const seerBall = art(68, 68, 34, 34, (p) => {
  p.disc(34, 34, 33, K);
  plate(p, 34, 34, 32, (far, light) => {
    if (far > 0.96) return light > 0.2 ? '#a8f0d0' : '#3f8a74';
    if (far > 0.88) return light < -0.4 ? '#4aa088' : '#1c4a40';
    const deep = far * 0.9 - light * far * 0.35;
    return deep > 0.72 ? '#17403a' : deep > 0.42 ? '#1d4d44' : '#265c50';
  });
});
export const seerShine = art(68, 68, 34, 34, (p) => {
  plate(p, 34, 34, 32, (far, light) =>
    far > 0.74 && far < 0.86 && light > 0.86
      ? 'rgba(255,255,255,0.75)'
      : far > 0.66 && far < 0.7 && light > 0.94
        ? 'rgba(255,255,255,0.4)'
        : far > 0.8 && far < 0.86 && light < -0.93
          ? 'rgba(190,255,225,0.4)'
          : undefined
  );
  p.disc(15, 17, 2, 'rgba(255,255,255,0.8)');
});
/** What runs from cell to cell. */
export const feed = art(100, 14, 50, 7, (p) => {
  turned(
    p,
    7,
    0,
    [
      [4, 6],
      [92, 4],
      [4, 6],
    ],
    GREEN,
    true
  );
  p.rect(4, 5, 92, 4, '#0c1c16');
});

/* --- crave ------------------------------------------------------------------- */

/** A beaten copper hood with a flue, on two posts of its own. */
export const hood = art(96, 126, 48, 125, (p) => {
  for (const x of [13, 83])
    turned(
      p,
      x,
      20,
      [
        [4, 5, 3],
        [8, 2],
        [3, 4],
        [60, 2],
        [3, 4],
        [18, 2],
        [3, 3, 5],
        [6, 5],
      ],
      COPPER
    );
  turned(
    p,
    48,
    1,
    [
      [2, 17],
      [5, 14],
      [2, 17],
      [12, 15, 40, -4],
      [3, 43],
      [2, 41],
    ],
    COPPER
  );
  // Seams between its sheets, with rivets, and a dark underside.
  for (const s of [-1, 1])
    for (let y = 0; y < 11; y++) {
      const x = 48 + s * (5 + y * 0.9);
      p.rect(x, 11 + y, 1, 1, COPPER[1]);
      if (y % 3 === 1) p.rect(x + s, 11 + y, 1, 1, COPPER[4]);
    }
  for (let x = 10; x < 88; x += 6) p.rect(x, 23, 1, 1, COPPER[4]);
  p.rect(16, 26, 64, 3, '#2a1418');
});
/** A kitchen block: a thick top, two doors, and a cloth over the edge. */
export const block = art(56, 44, 28, 41, (p) => {
  for (const x of [8, 48])
    turned(
      p,
      x,
      37,
      [
        [2, 4],
        [3, 5, 3],
      ],
      OAK
    );
  const cream: Ramp = ['#a8685c', '#d09a84', '#f0c8a8', '#fbe2c8', '#fff6e6'];
  mould(p, [2, 7, 52, 32], rounded(2, 7, 52, 32, 4), cream);
  for (const x of [6, 29]) {
    mould(p, [x, 12, 21, 23], rounded(x, 12, 21, 23, 3), cream, cream[0]);
    mould(
      p,
      [x + 3, 15, 15, 17],
      rounded(x + 3, 15, 15, 17, 2),
      sunk(cream),
      cream[1]
    );
    p.rect(x + 5, 17, 11, 13, '#ecc0a0');
  }
  for (const x of [23, 30])
    plate(p, x, 23, 2, (_f, light) => GOLD[step(2.4 + light * 2)]);
  mould(p, [0, 1, 56, 8], rounded(0, 1, 56, 8, 3), planks(OAK, 12, 5));
  // The cloth, in checks.
  for (let y = 0; y < 17; y++)
    for (let x = 0; x < 13; x++) {
      const [i, j] = [x >> 2, y >> 2];
      const both = (i % 2) + (j % 2);
      p.rect(
        38 + x,
        5 + y,
        1,
        1,
        x === 0 || x === 12 || y === 16
          ? K
          : x === 9 || x === 5
            ? '#c8a8a0'
            : ['#fff8ec', '#f0989a', '#d04a5c'][both]
      );
    }
});
/** Lies on its side, cut at its right end. */
export const log = art(34, 9, 1, 1, (p) => {
  mould(p, [1, 1, 32, 7], rounded(1, 1, 32, 7, 3), wood(WALNUT, 6));
  p.ellipse(30, 4.5, 3, 3.5, K);
  p.ellipse(30, 4.5, 2, 2.5, OAK[3]);
  p.rect(29, 4, 2, 1, OAK[1]);
});
export const cheese = art(14, 10, 7, 9, (p) => {
  stencil(
    p,
    0,
    0,
    [
      '........kkk...',
      '.....kkkyyyk..',
      '...kkyyyyyyk..',
      '.kkyyyyyyyyyk.',
      'kYYYYYYYYYYYk.',
      'kooohoooooook.',
      'koohhooohhook.',
      'kooohooohhook.',
      'kkkkkkkkkkkkk.',
    ],
    { k: K, y: '#fff0a0', Y: '#ffe06a', o: '#f8b838', h: '#c87c20' }
  );
});

/* --- miner -------------------------------------------------------------------- */

const ingot = (ramp: Ramp) =>
  art(32, 30, 16, 29, (p) => {
    mould(p, [0, 0, 32, 30], rounded(0, 0, 32, 30, 5), ramp);
    // A plate let into it, held by four studs, for the number.
    mould(p, [5, 6, 22, 17], rounded(5, 6, 22, 17, 3), sunk(ramp), ramp[0]);
    p.rect(8, 9, 16, 11, ramp[3]);
    for (const x of [3, 28]) for (const y of [3, 26]) bolt(p, x, y, ramp);
    for (let i = 0; i < 6; i++)
      p.rect(8 + i, 4 - (i > 3 ? 1 : 0), 1, 1, ramp[4]);
  });
/** Three heats of a block: cold, warm and just made. */
export const ingots = [
  ingot(['#7a3c14', '#b46a1c', '#e09428', '#f8bc48', '#fff0b0']),
  ingot(['#94501a', '#d08424', '#f4b038', '#ffd46a', '#fff8d0']),
  ingot(['#c0701c', '#f0a02c', '#ffcc50', '#ffe89a', '#ffffff']),
];
/** Two links seen from the front and one from its edge. */
export const links = art(24, 12, 12, 6, (p) => {
  for (const x of [0, 13]) {
    mould(p, [x, 1, 11, 10], rounded(x, 1, 11, 10, 5), STEEL);
    mould(p, [x + 3, 4, 5, 4], rounded(x + 3, 4, 5, 4, 2), () => K);
    p.g.clearRect(x + 4, 5, 3, 2);
  }
  mould(p, [6, 4, 12, 4], rounded(6, 4, 12, 4, 2), () => STEEL[3]);
});
/** A chest of planks with iron straps, brass around its windows. */
export const rig = art(148, 84, 74, 82, (p) => {
  mould(
    p,
    [4, 2, 140, 80],
    rounded(4, 2, 140, 80, 9),
    planks(['#38200f', '#5a3420', '#7e4c2c', '#a26a3e', '#d09a60'], 10, 3)
  );
  for (const y of [22, 62]) {
    mould(p, [3, y, 142, 5], rounded(3, y, 142, 5, 2), IRON);
    for (let x = 9; x < 142; x += 13) p.rect(x, y + 2, 2, 1, IRON[4]);
  }
  for (const x of [13, 126])
    mould(p, [x, 1, 9, 82], rounded(x, 1, 9, 82, 2), IRON);
  for (const x of [17, 130]) for (const y of [8, 30, 42, 54, 74]) bolt(p, x, y);
  // The sign, the reels and the lamps, each in brass.
  mould(p, [17, 5, 114, 19], rounded(17, 5, 114, 19, 6), GOLD);
  mould(p, [20, 8, 108, 13], rounded(20, 8, 108, 13, 4), () => '#22120c');
  mould(p, [14, 25, 120, 40], rounded(14, 25, 120, 40, 5), GOLD);
  mould(p, [17, 28, 114, 34], rounded(17, 28, 114, 34, 3), () => '#1c100c');
  mould(p, [15, 66, 118, 13], rounded(15, 66, 118, 13, 6), IRON);
  mould(p, [18, 69, 112, 7], rounded(18, 69, 112, 7, 3), () => '#16141c');
});
export const drumFace = art(17, 32, 0, 0, (p) => {
  p.rect(0, 0, 17, 32, '#f6ead0');
  p.rect(0, 0, 1, 32, '#fffaf0');
  p.rect(16, 0, 1, 32, '#b8a484');
  for (let y = 2; y < 32; y += 4) p.rect(14, y, 2, 1, '#d0bc98');
});
/** It curves away at the top and at the bottom. */
export const drumCurve = art(17, 32, 0, 0, (p) => {
  for (const [y, h, a] of [
    [0, 2, 0.62],
    [2, 3, 0.36],
    [5, 3, 0.16],
    [24, 3, 0.16],
    [27, 3, 0.4],
    [30, 2, 0.68],
  ])
    p.rect(0, y, 17, h, `rgba(60,30,24,${a})`);
  p.rect(0, 10, 17, 1, 'rgba(255,255,255,0.55)');
});
export const funnel = art(40, 18, 20, 17, (p) => {
  turned(
    p,
    20,
    1,
    [
      [2, 18],
      [7, 16, 8, -1],
      [3, 6],
      [4, 10],
    ],
    COPPER
  );
  p.rect(5, 2, 30, 1, '#2a1410');
});
export const track = art(226, 8, 113, 7, (p) => {
  for (let x = 4; x < 222; x += 14)
    mould(p, [x, 3, 9, 5], rounded(x, 3, 9, 5, 1), WALNUT);
  mould(p, [0, 0, 226, 5], rounded(0, 0, 226, 5, 1), STEEL);
});
export const bracket = art(18, 14, 9, 7, (p) => {
  mould(p, [0, 1, 18, 12], rounded(0, 1, 18, 12, 4), IRON);
  for (const x of [4, 13]) bolt(p, x, 6);
});

/* --- noteboard ----------------------------------------------------------------- */

const PAD: Ramp = ['#17132a', '#211c3a', '#2e2850', '#3d3568', '#564a8c'];
const PAD_LIT: Ramp = ['#1b1632', '#292248', '#383062', '#4a407c', '#665aa0'];
/** A big pad of rubber keys on a stand, with all its keys dark. */
export const keypad = art(224, 128, 112, 126, (p) => {
  const violet: Ramp = ['#241a50', '#3a2c78', '#5642a4', '#7c66cc', '#b8a4f8'];
  for (const [x, s] of [
    [34, -1],
    [190, 1],
  ]) {
    for (const [d, c] of [
      [9, K],
      [7, violet[1]],
      [3, violet[3]],
    ] as const)
      p.line(x, 100, x + s * 9, 121, c, d);
    turned(
      p,
      x + s * 10,
      119,
      [
        [2, 7],
        [3, 9],
        [2, 8],
      ],
      IRON
    );
  }
  mould(
    p,
    [6, 1, 212, 106],
    rounded(6, 1, 212, 106, 10),
    sheen(violet, 150, 60)
  );
  mould(p, [13, 4, 198, 98], rounded(13, 4, 198, 98, 6), () => '#120e22');
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 16; x++)
      mould(
        p,
        [19 + x * 12, 7 + y * 13, 12, 12],
        rounded(19 + x * 12, 7 + y * 13, 12, 12, 4),
        x % 4 ? PAD : PAD_LIT,
        '#0a0816'
      );
  // The ledge below it, with knobs and a slot.
  mould(
    p,
    [1, 100, 222, 13],
    rounded(1, 100, 222, 13, 5),
    sheen(violet, 60, 40)
  );
  for (let k = 0; k < 4; k++) {
    for (const x of [16 + k * 13, 169 + k * 13]) {
      p.disc(x, 106, 4, K);
      plate(p, x, 106, 3, (_f, light) => IRON[step(2.4 + light * 1.8)]);
      p.rect(x, 103, 1, 2, '#ffe06a');
    }
  }
});
/** A key that is on: `c` below, almost white where the light hits it. */
const keyOf = (c: string) =>
  art(14, 14, 7, 7, (p) =>
    mould(p, [1, 1, 12, 12], rounded(1, 1, 12, 12, 4), tint(c))
  );
export const keys = (colors: readonly string[]) => colors.map(keyOf);
export const keyGlow = art(24, 24, 12, 12, (p) => {
  for (const [r, a] of [
    [12, 0.08],
    [10, 0.12],
    [8, 0.2],
  ])
    p.disc(12, 12, r, `rgba(255,255,255,${a})`);
});

/* --- ira ------------------------------------------------------------------------ */

const HOLO: Ramp = ['#081a30', '#0f3050', '#1a527c', '#3a9ac8', '#a8f0ff'];
const STAGE: Ramp = ['#081a30', '#0d2844', '#154266', '#22628e', '#4aa4cc'];
/** Two bent arms and a stage: what throws the picture into the air. */
export const projector = art(150, 136, 75, 135, (p) => {
  for (const s of [-1, 1]) {
    const flip = (x: number) => (s < 0 ? x : 150 - x);
    // Leans in at the top like a claw.
    mould(
      p,
      [0, 2, 150, 122],
      (x, y) => {
        const u = flip(x);
        const lean = y < 29 ? ((29 - y) / 22) ** 2 * 26 : 0;
        const wide =
          9 + Math.max(0, y - 88) * 0.16 - (y < 29 ? (29 - y) * 0.12 : 0);
        return u > 3 + lean && u < 3 + lean + wide && y > 8;
      },
      (x, _y, tone) => HOLO[tone === 2 && (s < 0 ? x < 9 : x < 141) ? 3 : tone]
    );
    // A tube of light let into it, in pieces.
    for (let y = 34; y < 100; y++)
      if (y % 24 > 2) {
        p.rect(flip(7.5) - 1, y, 2, 1, '#4ad8f8');
        p.rect(flip(7.5) - 1, y, 1, 1, '#d8fcff');
      }
    for (const y of [30, 101])
      mould(
        p,
        [s < 0 ? 1 : 134, y, 15, 6],
        rounded(s < 0 ? 1 : 134, y, 15, 6, 2),
        HOLO
      );
    // The lens at its tip.
    p.disc(flip(32), 14, 7, K);
    plate(p, flip(32), 14, 6, (far, light) =>
      far > 0.72
        ? HOLO[step(2.4 + light * 2)]
        : far > 0.4
          ? '#38c8f0'
          : '#f0ffff'
    );
  }
  turned(
    p,
    75,
    112,
    [
      [2, 36, 42],
      [3, 46],
      [3, 52, 56],
      [6, 60],
      [3, 63],
      [4, 66],
      [2, 63],
    ],
    STAGE
  );
  p.ellipse(75, 113, 40, 4, K);
  p.ellipse(75, 113, 39, 3, '#38c8f0');
  p.ellipse(75, 113, 32, 2, '#e8ffff');
  for (let x = 26; x < 126; x += 7) {
    p.rect(x, 122, 4, 2, '#4ad8f8');
    p.rect(x, 122, 1, 1, '#e8ffff');
  }
});
/** Light in the air above the stage: thin lines, weaker towards the top. */
export const haze = art(123, 104, 0, 0, (p) => {
  for (let y = 0; y < 104; y++) {
    const half = 42 + 19 * Math.sin(Math.min(1, (104 - y) / 70) * 1.57);
    const a = 0.03 + (y / 104) ** 2 * 0.13 + (y % 3 ? 0 : 0.045);
    for (const d of [0, 5])
      p.rect(
        61.5 - half + d,
        y,
        (half - d) * 2,
        1,
        `rgba(110,225,255,${a / 2})`
      );
  }
});
/** Rides up and down an arm and throws the line of light. */
export const emitter = art(20, 18, 10, 9, (p) => {
  mould(p, [1, 1, 15, 16], rounded(1, 1, 15, 16, 4), STEEL);
  mould(p, [12, 5, 7, 8], rounded(12, 5, 7, 8, 3), () => '#d8fcff');
  mould(p, [4, 4, 7, 5], rounded(4, 4, 7, 5, 2), () => '#38c8f0');
  p.rect(5, 12, 6, 1, STEEL[0]);
  p.rect(5, 14, 6, 1, STEEL[0]);
});
export const meter = art(50, 92, 25, 91, (p) => {
  turned(
    p,
    25,
    58,
    [
      [3, 9, 6],
      [20, 3],
      [3, 5],
      [3, 9, 14],
      [3, 17],
    ],
    HOLO
  );
  mould(p, [1, 4, 48, 56], rounded(1, 4, 48, 56, 8), HOLO);
  mould(p, [4, 7, 42, 50], rounded(4, 7, 42, 50, 5), (_x, y, tone) =>
    tone > 2 ? '#030a16' : y < 30 ? '#0c2038' : '#091a2e'
  );
  glare(p, 7, 9, 36, 46, 0.8, 0.08);
});

/* --- uoplan ----------------------------------------------------------------------- */

/** A slate in a carved frame, with old chalk on it, on two turned legs. */
export const slate = art(196, 124, 98, 123, (p) => {
  for (const x of [24, 172])
    turned(
      p,
      x,
      106,
      [
        [4, 6],
        [4, 3, 5],
        [4, 6, 4],
        [3, 5, 7],
      ],
      WALNUT
    );
  mould(p, [6, 2, 184, 108], rounded(6, 2, 184, 108, 7), (x, y, tone) => {
    const upright = Math.min(x - 6, 190 - x) < Math.min(y - 2, 110 - y);
    return wood(OAK, upright ? 4 : 8, upright)(x, y, tone);
  });
  // A bead of gold, then the slate.
  mould(p, [11, 7, 174, 98], rounded(11, 7, 174, 98, 3), GOLD);
  mould(p, [12, 8, 172, 96], rounded(12, 8, 172, 96, 2), (x, y, tone) => {
    if (tone > 2) return '#22382e';
    const dust = noise(x / 26, y / 9, 3) + noise(x / 7, y / 3, 8) * 0.35;
    return dust > 0.62
      ? '#4c6a58'
      : dust > 0.3
        ? '#456150'
        : dust < -0.5
          ? '#38513f'
          : '#3f5a49';
  });
  // Lines ruled by hand.
  for (let i = 1; i < 5; i++)
    for (let y = 22; y < 102; y++)
      if (hash(i, y) > 0.12) p.rect(18 + i * 32, y, 1, 1, '#66876f');
  for (let i = 0; i < 5; i++)
    for (let x = 16; x < 180; x++)
      if (hash(x, i, 4) > 0.2) p.rect(x, 21 + i * 17, 1, 1, '#54735f');
  for (const x of [7, 175])
    for (const y of [3, 95])
      mould(
        p,
        [x, y, 14, 14],
        (a, b) =>
          rounded(x, y, 14, 14, 3)(a, b) &&
          Math.min(
            Math.abs(a - (x < 90 ? x : x + 14)),
            Math.abs(b - (y < 50 ? y : y + 14))
          ) < 6,
        GOLD
      );
  // The ledge for the chalk.
  mould(p, [2, 105, 192, 7], rounded(2, 105, 192, 7, 3), wood(OAK, 11));
});
/** The rail the arm runs on, over the top of the frame. */
export const rail = art(196, 16, 98, 8, (p) => {
  turned(
    p,
    8,
    2,
    [
      [3, 6],
      [4, 5],
      [182, 3],
      [4, 5],
      [3, 6],
    ],
    STEEL,
    true
  );
});
/** A course: a tile of enamel under a round magnet. */
export const tile = (c: string, h: number, line = K) =>
  art(30, h + 2, 1, 1, (p) => {
    const ramp = tint(c);
    mould(p, [1, 1, 28, h], rounded(1, 1, 28, h, 4), ramp, line);
    p.rect(4, h - 4, 22, 1, ramp[1]);
    for (let x = 0; x < 5; x++) p.rect(5 + x * 4, h - 2.5, 2, 1, ramp[0]);
    p.disc(15, 5, 4, ramp[1]);
    plate(p, 15, 4, 3.4, (far, light) =>
      far > 0.8
        ? K
        : ['#8a1c2c', '#c02c38', '#e8484a', '#ff8878', '#ffe0d4'][
            step(2 + light * 2.4)
          ]
    );
  });
export const trolley = art(34, 20, 17, 12, (p) => {
  for (const x of [8, 26]) {
    p.disc(x, 15, 4.5, K);
    plate(p, x, 15, 3.5, (far, light) =>
      far < 0.35 ? K : STEEL[step(2.4 + light * 2)]
    );
  }
  mould(p, [2, 1, 30, 13], rounded(2, 1, 30, 13, 5), [
    '#7a1c24',
    '#a83034',
    '#d8564a',
    '#f0866c',
    '#ffc8ac',
  ]);
  mould(p, [11, 4, 12, 6], rounded(11, 4, 12, 6, 2), () => '#3a1420');
});

/* --- jukebox ------------------------------------------------------------------------ */

/** Whether a pixel is at least `d` inside the arch of the jukebox. */
const juke = (x: number, y: number, d: number) => {
  const u = Math.abs(x - 64) / (58 - d);
  return y > 55 ? u <= 1 : u * u + ((55 - y) / (52 - d)) ** 2 <= 1;
};
/** What is behind the glass: a fan of light on velvet, and a shelf. */
export const jukeBack = art(128, 138, 64, 137, (p) => {
  for (let y = 24; y < 82; y++)
    for (let x = 26; x < 102; x++) {
      if (!juke(x + 0.5, y + 0.5, 20)) continue;
      const a = Math.atan2(y - 76, x + 0.5 - 64) / 0.196;
      const far = Math.hypot(x - 64, y - 76) / 60;
      const ray = Math.abs(a % 2) < 1;
      const n = Math.max(
        0,
        Math.min(4, Math.floor(4.4 - far * 4 + (ray ? 0.8 : 0)))
      );
      p.rect(
        x,
        y,
        1,
        1,
        ['#2c1030', '#43163f', '#641e50', '#8c2c60', '#b8446e'][n]
      );
    }
  p.rect(26, 76, 76, 3, '#2a1024');
});
/** The case, with nothing where the tubes and the window are. */
export const jukeCase = art(128, 138, 64, 137, (p) => {
  const chrome: Ramp = ['#4a4a68', '#7a7e9c', '#b0b6d0', '#dce2f2', '#ffffff'];
  mould(p, [6, 3, 116, 131], (x, y) => juke(x, y, 0), chrome);
  const veneer = wood(
    ['#4a1c18', '#742c20', '#9c4428', '#c06434', '#e8945c'],
    5,
    true
  );
  mould(p, [10, 7, 108, 127], (x, y) => juke(x, y, 4), veneer);
  // The channel for the tubes, and a rail of gold inside of it.
  mould(
    p,
    [14, 11, 100, 100],
    (x, y) => juke(x, y, 8) && y < 108,
    () => K
  );
  mould(p, [22, 19, 84, 115], (x, y) => juke(x, y, 17), GOLD);
  mould(
    p,
    [25, 22, 78, 112],
    (x, y) => juke(x, y, 20),
    (_x, y, tone) => CLARET[y > 60 ? tone : 0]
  );
  for (let y = 11; y < 107; y++)
    for (let x = 14; x < 114; x++) {
      if (juke(x + 0.5, y + 0.5, 9) && !juke(x + 0.5, y + 0.5, 17)) {
        p.g.clearRect(x, y, 1, 1);
        // Round glass: a streak of light, and shade along its edges.
        const c =
          juke(x + 0.5, y + 0.5, 16) || !juke(x + 0.5, y + 0.5, 10)
            ? 'rgba(30,8,40,0.5)'
            : juke(x + 0.5, y + 0.5, 14)
              ? 'rgba(30,8,40,0.18)'
              : !juke(x + 0.5, y + 0.5, 11)
                ? ''
                : !juke(x + 0.5, y + 0.5, 13)
                  ? 'rgba(255,255,255,0.55)'
                  : '';
        if (c) p.rect(x, y, 1, 1, c);
      }
      if (y < 79 && juke(x + 0.5, y + 0.5, 21)) p.g.clearRect(x, y, 1, 1);
    }
  // Clasps hold the tubes.
  for (const [x, y] of [
    [13, 50],
    [104, 50],
    [13, 78],
    [104, 78],
  ])
    mould(p, [x, y, 11, 5], rounded(x, y, 11, 5, 2), chrome);
  for (const x of [12, 103]) {
    mould(p, [x, 104, 13, 28], rounded(x, 104, 13, 28, 4), chrome);
    for (let k = 0; k < 6; k++) p.rect(x + 3, 109 + k * 3, 7, 1, chrome[1]);
  }
  mould(p, [59, 5, 10, 13], rounded(59, 5, 10, 13, 4), GOLD);
  p.rect(62, 9, 4, 5, '#e8384c');
  p.rect(62, 9, 2, 2, '#ffc0b8');
  // The glass over the window.
  const lit = (x: number, y: number) =>
    juke(x, y, 23) && !juke(x, y, 25) && x < 52 && y < 62;
  for (let y = 24; y < 70; y++)
    for (let x = 28; x < 100; x++) {
      const v = x + (y - 24) * 0.8;
      if (lit(x + 0.5, y + 0.5)) p.rect(x, y, 1, 1, 'rgba(255,255,255,0.5)');
      else if (
        juke(x + 0.5, y + 0.5, 22) &&
        ((v > 98 && v < 106) || (v > 109 && v < 112))
      )
        p.rect(x, y, 1, 1, 'rgba(255,255,255,0.1)');
    }
  // Title, meter, and a grille with a fan of brass.
  mould(p, [25, 78, 78, 21], rounded(25, 78, 78, 21, 5), GOLD);
  mould(p, [28, 81, 72, 15], rounded(28, 81, 72, 15, 3), () => '#160c1c');
  mould(p, [27, 98, 74, 14], rounded(27, 98, 74, 14, 3), () => '#160c1c');
  mould(p, [25, 111, 78, 21], rounded(25, 111, 78, 21, 5), chrome);
  mould(p, [28, 114, 72, 15], rounded(28, 114, 72, 15, 3), (x, y) =>
    (x + y) % 2 ? '#5a2048' : '#3c1434'
  );
  for (let k = -3; k <= 3; k++) {
    p.line(64 + k * 1.5, 128, 64 + k * 4, 115, K, 2);
    p.line(64 + k * 1.5, 128, 64 + k * 4, 115, GOLD[k < 0 ? 3 : 2]);
  }
  // The foot.
  mould(p, [1, 130, 126, 8], rounded(1, 130, 126, 8, 3), chrome);
});
/** A record in its sleeve, seen from its edge. */
const sleeveOf = (c: string) =>
  art(11, 14, 0, 0, (p) => {
    mould(p, [0, 0, 11, 14], rounded(0, 0, 11, 14, 2), tint(c));
    p.disc(5.5, 5.5, 2.5, K);
    p.rect(5, 5, 1, 1, '#ffffff');
  });
export const sleeves = (colors: readonly string[]) => colors.map(sleeveOf);
export const spindle = art(24, 46, 12, 0, (p) => {
  turned(
    p,
    12,
    0,
    [
      [2, 7, 10],
      [2, 10],
      [3, 6, 3],
      [38, 2],
    ],
    GOLD
  );
});
export const toneArm = art(10, 36, 5, 5, (p) => {
  p.rect(3, 5, 4, 20, K);
  p.rect(4, 5, 1, 20, '#ffffff');
  p.rect(5, 5, 1, 20, STEEL[2]);
  mould(p, [2, 22, 6, 9], rounded(2, 22, 6, 9, 2), GOLD);
  p.disc(5, 5, 5, K);
  plate(p, 5, 5, 4, (_far, light) => GOLD[step(2.6 + light * 1.8)]);
});

/* --- name index ------------------------------------------------------------------------ */

const MAHOGANY: Ramp = ['#3c1814', '#5e281c', '#863e28', '#b06038', '#dc9460'];
/** A station board in a carved case, on two turned legs. */
export const flapBoard = art(206, 130, 103, 129, (p) => {
  for (const x of [21, 185])
    turned(
      p,
      x,
      62,
      [
        [5, 8],
        [4, 5],
        [6, 5, 7],
        [4, 7, 4],
        [24, 4, 6],
        [4, 7],
        [7, 5],
        [5, 5, 9],
        [5, 10],
      ],
      MAHOGANY
    );
  mould(p, [6, 7, 194, 58], rounded(6, 7, 194, 58, 5), wood(MAHOGANY, 6));
  mould(p, [2, 2, 202, 9], rounded(2, 2, 202, 9, 4), wood(MAHOGANY, 9));
  mould(p, [3, 59, 200, 7], rounded(3, 59, 200, 7, 3), wood(MAHOGANY, 12));
  mould(p, [11, 11, 184, 47], rounded(11, 11, 184, 47, 5), GOLD);
  mould(p, [13, 13, 180, 43], rounded(13, 13, 180, 43, 4), () => '#120d18');
  for (const [x, y] of [
    [8, 13],
    [197, 13],
    [8, 54],
    [197, 54],
  ])
    bolt(p, x, y, GOLD);
});
/** One leaf of the board, top and bottom half; the hinge is in the middle. */
export const flapLeaf = art(20, 34, 0, 17, (p) => {
  const slate: Ramp = ['#1e1a28', '#2a2536', '#383246', '#4a4360', '#7a7296'];
  mould(p, [0, 0, 20, 34], rounded(0, 0, 20, 34, 3), slate);
  for (let y = 5; y < 30; y += 5) p.rect(3, y, 14, 1, '#342e42');
});
export const hinge = art(4, 7, 2, 3, (p) => {
  p.rect(0, 0, 4, 7, K);
  p.rect(1, 1, 2, 5, GOLD[2]);
  p.rect(1, 1, 1, 3, GOLD[4]);
});
export const catalogue = art(104, 42, 52, 39, (p) => {
  for (const x of [10, 94])
    turned(
      p,
      x,
      35,
      [
        [2, 4],
        [4, 6, 3],
      ],
      OAK
    );
  mould(p, [4, 7, 96, 30], rounded(4, 7, 96, 30, 4), wood(OAK, 3));
  mould(p, [1, 4, 102, 7], rounded(1, 4, 102, 7, 3), wood(OAK, 15));
  for (let k = 0; k < 6; k++) {
    const [x, y] = [7 + (k % 3) * 30, 11 + Math.floor(k / 3) * 12];
    mould(
      p,
      [x, y, 29, 12],
      rounded(x, y, 29, 12, 3),
      wood(['#5e3822', '#885634', '#b47c48', '#d8a468', '#f4cc94'], 20 + k),
      OAK[0]
    );
    // A label in a frame of brass, and a ring to pull.
    mould(p, [x + 8, y + 2, 13, 6], rounded(x + 8, y + 2, 13, 6, 1), GOLD);
    p.rect(x + 10, y + 4, 9, 2, '#fff4dc');
    p.rect(x + 11, y + 4, 5 + (k % 3), 1, '#8a6a5a');
    p.rect(x + 12, y + 9, 5, 2, K);
    p.rect(x + 13, y + 9, 3, 1, GOLD[4]);
  }
});
export const indexCard = art(78, 42, 39, 0, (p) => {
  mould(p, [0, 0, 78, 42], rounded(0, 0, 78, 42, 4), [
    '#c8b48c',
    '#e0d0ac',
    '#fff4dc',
    '#fffaf0',
    '#ffffff',
  ]);
  p.rect(2, 12, 74, 1, '#e08a80');
  for (let y = 17; y < 40; y += 5) p.rect(2, y, 74, 1, '#d4dce0');
});
/** A turned handle, and a block that is wet with ink. */
export const stampOf = (c: string) =>
  art(38, 40, 19, 39, (p) => {
    turned(
      p,
      19,
      17,
      [
        [2, 5],
        [5, 5, 8],
        [3, 8, 4],
        [2, 6],
      ],
      OAK
    );
    turned(p, 19, 0, [[17, 2]], STEEL);
    mould(p, [1, 28, 36, 7], rounded(1, 28, 36, 7, 3), OAK);
    mould(p, [2, 33, 34, 7], rounded(2, 33, 34, 7, 2), tint(c));
  });

/* --- wary --------------------------------------------------------------------------------- */

const LEAD: Ramp = ['#22262c', '#3a4048', '#5c646c', '#8a929a', '#ccd4da'];
/** A gate with a light in each leg; `y` 0 is the walkway. */
export const scanner = art(100, 108, 50, 107, (p) => {
  for (const x of [8, 74]) {
    mould(p, [x, 10, 18, 97], rounded(x, 10, 18, 97, 5), LEAD);
    mould(p, [x + 5, 24, 8, 74], rounded(x + 5, 24, 8, 74, 4), () => '#14171b');
    p.rect(x + 7, 27, 1, 68, '#454c54');
    mould(p, [x - 3, 96, 24, 11], rounded(x - 3, 96, 24, 11, 3), LEAD);
    for (const b of [x + 1, x + 16]) bolt(p, b, 102);
  }
  const amber: Ramp = ['#8a5410', '#c88820', '#f8bc38', '#ffd868', '#fff4b8'];
  mould(p, [2, 1, 96, 26], rounded(2, 1, 96, 26, 8), amber);
  // Tape behind the name, cut at a slant.
  mould(p, [6, 5, 88, 18], rounded(6, 5, 88, 18, 5), (x, y, tone) =>
    Math.abs(x - 50) < 24
      ? amber[tone === 2 ? 3 : 2]
      : (x + y) % 10 < 5
        ? '#26242c'
        : amber[2]
  );
  for (const x of [22, 78]) p.rect(x - 1, 24, 2, 1, amber[0]);
});
/** Slides in the legs and throws the beam. */
export const scanHead = art(16, 14, 8, 7, (p) => {
  mould(p, [0, 0, 16, 14], rounded(0, 0, 16, 14, 4), STEEL);
  mould(p, [3, 4, 10, 6], rounded(3, 4, 10, 6, 3), () => '#2a1418');
});
/** The front of a booth with a round roof; its doorway is at the side. */
export const booth = art(38, 72, 19, 71, (p) => {
  mould(p, [2, 4, 34, 68], rounded(2, 4, 34, 80, 12), LEAD);
  p.rect(12, 9, 14, 2, LEAD[0]);
  p.rect(12, 11, 14, 1, LEAD[4]);
  // A round window with a lamp behind it, in a frame of brass.
  mould(p, [9, 15, 20, 20], rounded(9, 15, 20, 20, 10), GOLD);
  mould(p, [12, 18, 14, 14], rounded(12, 18, 14, 14, 7), () => '#3a2a1c');
  p.disc(19, 25, 4, '#d8802c');
  p.disc(18, 24, 2, '#ffd98a');
  p.rect(14, 20, 3, 1, '#fff0c0');
  // A plate with vents.
  mould(p, [7, 39, 24, 18], rounded(7, 39, 24, 18, 3), LEAD);
  for (let y = 43; y < 54; y += 4) {
    p.rect(11, y, 16, 2, LEAD[0]);
    p.rect(11, y + 2, 16, 1, LEAD[4]);
  }
  for (const x of [5, 32]) for (const y of [20, 60]) bolt(p, x, y);
});
const treads = (w: number) =>
  art(w, 20, 0, 1, (p) => {
    mould(p, [0, 0, w, 20], rounded(0, 0, w, 20, 3), LEAD);
    // Pressed steel on top, and a stripe of tape along its front.
    p.rect(2, 4, w - 4, 1, LEAD[0]);
    for (let x = 5; x < w - 6; x += 6) {
      p.rect(x, 2, 3, 1, LEAD[4]);
      p.rect(x + 1, 3, 2, 1, LEAD[1]);
    }
    mould(p, [4, 7, w - 8, 7], rounded(4, 7, w - 8, 7, 2), (x, y) =>
      (x + y) % 12 < 6 ? '#d8a42c' : '#2c2a30'
    );
    for (let x = 9; x < w - 5; x += 18) bolt(p, x, 17);
  });
export const walkways = { left: treads(154), right: treads(43) };
export const pit = art(36, 12, 0, 0, (p) => {
  mould(p, [0, 0, 36, 12], rounded(0, 0, 36, 12, 2), LEAD);
  for (let x = 4; x < 32; x += 5) p.rect(x, 4, 2, 5, LEAD[0]);
});
export const trapdoor = art(18, 7, 0, 3, (p) => {
  mould(p, [0, 0, 18, 6], rounded(0, 0, 18, 6, 2), (x, y, tone) =>
    (x + y) % 8 < 4 && tone < 4 ? '#2c2a30' : GOLD[tone]
  );
});
export const beaconGreen = {
  off: dome('#1c3a28', '#2c5638', '#4c7a54'),
  on: dome('#2aa84c', '#7af08a', '#f0ffe8'),
};

/* --- statpixel ------------------------------------------------------------------------------ */

/** A piece of chain; every other link is seen from its edge. */
export const chain = art(8, 132, 4, 131, (p) => {
  for (let y = 0; y < 132; y += 12) {
    mould(p, [0, y, 8, 9], rounded(0, y, 8, 9, 4), STEEL);
    p.g.clearRect(3, y + 3, 2, 3);
    p.rect(2, y + 7, 4, 7, K);
    p.rect(3, y + 7, 1, 7, STEEL[4]);
    p.rect(4, y + 7, 1, 7, STEEL[2]);
  }
});
/** A bit of world, torn out of the ground in blocks. */
export const island = art(98, 44, 49, 6, (p) => {
  const low = (x: number) => {
    const u = Math.floor(x / 4) * 4;
    const v = 1 - Math.abs(u - 46) / 48;
    return 16 + v ** 0.8 * 17 + Math.floor(hash(u, 3) * 3) * 3 - 4;
  };
  const grass = [
    '#3c7030',
    '#54943c',
    '#6cb44a',
    '#8cd060',
    '#c4f08c',
  ] as const;
  mould(
    p,
    [1, 4, 96, 40],
    (x, y) => y < low(x) && x > 1 && x < 97,
    (x, y, tone) => {
      const n = hash(x >> 1, y >> 1, 5);
      if (y < 11 + Math.floor(hash(x >> 1, 9) * 5))
        return grass[tone === 2 ? (n > 0.66 ? 3 : n < 0.2 ? 1 : 2) : tone];
      const stone = noise(x / 6, y / 4, 11) > 0.5;
      const ramp = stone
        ? (['#4a4450', '#686270', '#88828e', '#a8a4ac', '#d0ccd0'] as const)
        : (['#4a2a1c', '#6e4228', '#94603a', '#b47c4c', '#d8a470'] as const);
      return ramp[tone === 2 ? (n > 0.72 ? 3 : n < 0.26 ? 1 : 2) : tone];
    }
  );
  // Roots and tufts.
  for (const [x, h] of [
    [20, 5],
    [38, 7],
    [60, 6],
    [77, 4],
  ])
    p.line(x, low(x) - 1, x + 1, low(x) + h, '#5a3a26');
  for (const x of [8, 24, 50, 68, 88]) {
    p.rect(x, 2, 1, 3, grass[2]);
    p.rect(x + 2, 1, 1, 4, grass[3]);
    p.rect(x + 4, 3, 1, 2, grass[1]);
  }
});
/** A television of the days when they were furniture. */
export const telly = art(108, 132, 54, 131, (p) => {
  // The far legs are the posts that the card comes down between.
  for (const x of [11, 97])
    turned(
      p,
      x,
      62,
      [
        [4, 7],
        [4, 4],
        [5, 4, 6],
        [38, 5, 3],
        [3, 5],
        [6, 4, 6],
        [9, 7],
      ],
      MAHOGANY
    );
  mould(p, [2, 2, 104, 58], rounded(2, 2, 104, 58, 9), wood(MAHOGANY, 17));
  mould(p, [6, 6, 80, 49], rounded(6, 6, 80, 49, 9), GOLD);
  mould(p, [8, 8, 76, 45], rounded(8, 8, 76, 45, 8), (_x, y, tone) =>
    tone > 2 ? '#080a14' : y < 24 ? '#1a2036' : '#141828'
  );
  glare(p, 11, 10, 70, 40, 0.78, 0.1);
  // Cloth under the knobs.
  mould(p, [88, 37, 15, 18], rounded(88, 37, 15, 18, 3), (x, y) =>
    y % 2 ? '#3c1c18' : x % 2 ? '#8a5238' : '#6a3a2a'
  );
  mould(p, [3, 57, 102, 9], rounded(3, 57, 102, 9, 3), wood(MAHOGANY, 23));
  mould(p, [12, 60, 84, 4], rounded(12, 60, 84, 4, 1), () => '#1a0c0c');
});
export const tellyKnob = art(12, 12, 6, 6, (p) => {
  hoopOf(p, 6, 6, 5, 2, GOLD);
});
export const tray = art(100, 22, 50, 21, (p) => {
  for (const x of [14, 86]) turned(p, x, 18, [[4, 5, 3]], GOLD);
  mould(p, [2, 4, 96, 15], rounded(2, 4, 96, 15, 5), wood(MAHOGANY, 31));
  mould(p, [32, 8, 36, 7], rounded(32, 8, 36, 7, 3), GOLD);
  mould(p, [6, 1, 88, 5], rounded(6, 1, 88, 5, 2), () => '#1a0c0c');
});
/** The card that is printed: a head, two numbers and a chart will go on it. */
export const statCard = art(74, 52, 37, 1, (p) => {
  mould(p, [0, 0, 74, 52], rounded(0, 0, 74, 52, 6), [
    '#161a2c',
    '#242a42',
    '#363e5c',
    '#5c6890',
    '#a8b8e8',
  ]);
  mould(
    p,
    [3, 26, 68, 23],
    rounded(3, 26, 68, 23, 4),
    () => '#1e2338',
    '#161a2c'
  );
  // His face.
  mould(p, [5, 4, 18, 18], rounded(5, 4, 18, 18, 4), (_x, y) =>
    y < 10 ? '#7a4a2c' : '#d8a078'
  );
  p.rect(8, 13, 3, 3, '#ffffff');
  p.rect(16, 13, 3, 3, '#ffffff');
  p.rect(9, 13, 2, 3, '#3a2a5a');
  p.rect(16, 13, 2, 3, '#3a2a5a');
  p.rect(12, 18, 4, 1, '#a86a50');
});

/* --- Microsoft AI ------------------------------------------------------------------------------ */

const SKY: Ramp = ['#26344e', '#42587c', '#6480a8', '#94b0d0', '#dcecfa'];
/** A beam on brackets between two hoods, with rods for what hangs from it. */
export const portal = art(232, 128, 116, 127, (p) => {
  for (const x of [34, 72, 158, 204]) {
    p.rect(x - 2, 8, 5, 10, K);
    p.rect(x - 1, 8, 1, 10, STEEL[4]);
    p.rect(x, 8, 2, 10, STEEL[1]);
  }
  for (const x of [12, 220]) {
    turned(
      p,
      x,
      8,
      [
        [4, 9, 7],
        [3, 5],
        [44, 4],
        [3, 6],
        [4, 5, 9],
        [9, 10],
      ],
      SKY
    );
    // A brace under the beam.
    const s = x < 99 ? 1 : -1;
    for (let k = 0; k < 13; k++) {
      p.rect(x + s * (4 + k) - 1, 25 - k, 3, 3, K);
      p.rect(x + s * (4 + k), 25 - k, 1, 1, SKY[4]);
      p.rect(x + s * (4 + k), 26 - k, 1, 1, SKY[2]);
    }
  }
  mould(p, [2, 0, 228, 11], rounded(2, 0, 228, 11, 4), SKY);
  p.rect(6, 5, 220, 1, SKY[0]);
  for (let x = 10; x < 226; x += 12) bolt(p, x, 5, SKY);
});
export const tunnel = art(34, 60, 17, 59, (p) => {
  mould(p, [2, 1, 30, 58], rounded(2, 1, 30, 70, 11), sheen(SKY, 12, 14));
  mould(p, [6, 9, 22, 18], rounded(6, 9, 22, 18, 6), SKY);
  for (let k = 0; k < 4; k++) {
    p.rect(9, 13 + k * 3, 16, 1, K);
    p.rect(9, 14 + k * 3, 16, 1, SKY[4]);
  }
  p.rect(8, 32, 18, 2, '#3c8fe0');
  p.rect(8, 32, 18, 1, '#a8dcff');
  for (const x of [8, 25]) bolt(p, x, 41);
  mould(p, [0, 51, 34, 9], rounded(0, 51, 34, 9, 3), STEEL);
});
/** The frame of the belt; only what moves is drawn over it. */
export const beltFrame = art(200, 34, 100, 33, (p) => {
  for (const x of [26, 75, 125, 174])
    turned(
      p,
      x,
      14,
      [
        [3, 7, 4],
        [9, 3],
        [3, 5],
        [5, 4, 8],
      ],
      STEEL
    );
  mould(p, [0, 2, 200, 14], rounded(0, 2, 200, 14, 4), IRON);
  mould(p, [0, 3, 200, 5], rounded(0, 3, 200, 5, 2), () => '#1c1826');
});
/** An answer: a sheet with a corner folded over. */
export const answer = art(18, 18, 9, 17, (p) => {
  mould(
    p,
    [0, 0, 18, 18],
    (x, y) => rounded(0, 0, 18, 18, 2)(x, y) && x - y < 13,
    ['#c8b49c', '#e8d8c0', '#fff4dc', '#fffaf0', '#ffffff']
  );
  p.poly(
    [
      [12, 1],
      [12, 6],
      [17, 6],
    ],
    '#d0bca4'
  );
  for (let k = 0; k < 4; k++)
    p.rect(3, 5 + k * 3, k ? (k % 2 ? 8 : 11) : 7, 1, '#a8a0a8');
});
const markOf = (c: string) =>
  art(16, 14, 8, 7, (p) => {
    mould(
      p,
      [0, 0, 16, 14],
      rounded(0, 0, 16, 14, 4),
      tint(c),
      blend(c, '#1c1030', 0.4)
    );
  });
export const marks = { ok: markOf('#4cb45c'), no: markOf('#d83a3c') };
/** A screen in a round case; the dark glass is 5 in from the edge. */
const screenOf = (w: number, h: number, ramp: Ramp, glass = '#10243a') =>
  art(w, h, 0, 0, (p) => {
    mould(p, [0, 0, w, h], rounded(0, 0, w, h, 6), ramp);
    mould(
      p,
      [3, 3, w - 6, h - 6],
      rounded(3, 3, w - 6, h - 6, 4),
      (_x, _y, tone) => (tone > 2 ? '#060c18' : glass)
    );
    glare(p, 5, 5, w - 10, h - 10, 0.8, 0.1);
    p.rect(w - 9, h - 3, 3, 1, '#5ec26a');
  });
export const evalScreens = [screenOf(60, 48, SKY), screenOf(70, 38, SKY)];
export const brassName = art(48, 17, 24, 8, (p) => {
  mould(p, [0, 0, 48, 17], rounded(0, 0, 48, 17, 5), GOLD);
  for (const x of [4, 43]) bolt(p, x, 8, GOLD);
});

/* --- Ciena ---------------------------------------------------------------------------------------- */

const PLUM: Ramp = ['#221d38', '#363054', '#504878', '#7a70a8', '#bcb0e4'];
/** Shelves of switches with vents and handles; lamps and fans come later. */
export const rack = art(52, 116, 26, 115, (p) => {
  mould(p, [1, 0, 50, 112], rounded(1, 0, 50, 112, 6), PLUM);
  for (const x of [8, 44]) turned(p, x, 111, [[4, 5, 3]], IRON);
  for (let i = 0; i < 6; i++) {
    const y = 6 + i * 17;
    mould(p, [5, y, 42, 15], rounded(5, y, 42, 15, 3), IRON);
    mould(p, [8, y + 3, 22, 9], rounded(8, y + 3, 22, 9, 2), () => '#141020');
    for (const x of [6, 45]) p.rect(x, y + 7, 1, 2, IRON[4]);
    p.disc(39, y + 7.5, 6, K);
    plate(p, 39, y + 7.5, 5, (far) => (far > 0.8 ? IRON[3] : '#1e1a2c'));
  }
});
export const fanBlades = art(9, 9, 4.5, 4.5, (p) => {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    p.line(4, 4, 4 + Math.cos(a) * 3, 4 + Math.sin(a) * 3, PLUM[4], 2);
  }
  p.rect(4, 4, 1, 1, K);
});
export const slotOf = art(9, 24, 4, 12, (p) => {
  mould(p, [0, 0, 9, 24], rounded(0, 0, 9, 24, 3), PLUM);
  p.rect(4, 4, 3, 16, '#141020');
});
export const lineRail = art(176, 12, 0, 6, (p) => {
  turned(
    p,
    6,
    0,
    [
      [3, 5],
      [170, 3],
      [3, 5],
    ],
    PLUM,
    true
  );
});
/** Four round ducts that part under the pointer. */
export const ducts = art(166, 46, 83, 7, (p) => {
  const at = (x: number, y: number) => {
    let near: [number, number] = [99, 0];
    for (const dx of [-63, -21, 21, 63]) {
      const [px, py] = [x - 83, y - 7];
      const dy = 30;
      const t = Math.max(
        0,
        Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))
      );
      const [ex, ey] = [px - dx * t, py - dy * t];
      const far = Math.hypot(ex, ey);
      if (far < near[0]) near = [far, (-ex * 0.5 - ey * 0.9) / 7];
    }
    return near;
  };
  for (let y = 0; y < 46; y++)
    for (let x = 0; x < 166; x++) {
      const [far, light] = at(x + 0.5, y + 0.5);
      if (far > 8.5) continue;
      p.rect(
        x,
        y,
        1,
        1,
        far > 7.5
          ? K
          : far < 3
            ? '#1c182e'
            : far < 3.8
              ? PLUM[0]
              : PLUM[step(1.8 + light * 1.6)]
      );
    }
});
export const classifier = art(48, 36, 24, 12, (p) => {
  const rose: Ramp = ['#5a1430', '#8e2044', '#c83a62', '#ee6c88', '#ffc0cc'];
  mould(p, [1, 1, 46, 21], rounded(1, 1, 46, 21, 7), sheen(rose, 16, 14));
  mould(p, [14, 4, 20, 6], rounded(14, 4, 20, 6, 2), () => '#3a0c20');
  for (const x of [6, 41]) bolt(p, x, 11, rose);
  hoopOf(p, 24, 21, 10, 3, STEEL);
  p.disc(24, 21, 7, '#1a0c18');
});
/** A bin on feet with a funnel; `c` is the colour of its band. */
export const binOf = (c: string) =>
  art(40, 52, 20, 51, (p) => {
    for (const x of [9, 31]) turned(p, x, 48, [[4, 5, 4]], IRON);
    mould(p, [2, 9, 36, 40], rounded(2, 9, 36, 40, 6), PLUM);
    turned(
      p,
      20,
      2,
      [
        [2, 15],
        [5, 14, 10],
        [2, 12],
      ],
      PLUM
    );
    p.rect(8, 3, 24, 1, '#141020');
    mould(p, [4, 13, 32, 17], rounded(4, 13, 32, 17, 4), tint(c));
    mould(p, [5, 31, 30, 16], rounded(5, 31, 30, 16, 4), STEEL);
    mould(p, [7, 32, 26, 14], rounded(7, 32, 26, 14, 3), () => '#17132a');
  });

/* --- basket: the post, the stall and the blanket ----------------------------------------- */

/** Holds one end of the line: a turned trunk, wedged with stones. */
export const linePost = art(30, 108, 15, 107, (p) => {
  turned(
    p,
    15,
    1,
    [
      [3, 2, 4],
      [4, 5],
      [5, 4, 3],
      [80, 3, 4],
      [13, 4, 6],
    ],
    OAK
  );
  // Rope wound around it, and a few knots in the wood.
  for (let k = 0; k < 4; k++) {
    p.rect(10, 20 + k * 3, 10, 3, K);
    p.rect(11, 20 + k * 3, 8, 2, '#e8d2a0');
    p.rect(15, 21 + k * 3, 4, 1, '#a88858');
  }
  for (const [x, y] of [
    [14, 48],
    [16, 71],
  ]) {
    p.rect(x - 1, y, 3, 4, OAK[1]);
    p.rect(x, y + 1, 1, 2, OAK[0]);
  }
  for (const [x, y, w, h] of [
    [1, 98, 12, 9],
    [17, 97, 12, 10],
    [9, 101, 12, 7],
  ])
    mould(p, [x, y, w, h], rounded(x, y, w, h, 4), [
      '#4c5a4a',
      '#6c7a66',
      '#909c84',
      '#b4bea4',
      '#dce4c8',
    ]);
});
/** The line's wheel: the rim stays, so that its light does. */
export const pulleyRim = art(20, 20, 10, 10, (p) => {
  hoopOf(p, 10, 10, 8, 3, STEEL);
  p.disc(10, 10, 5, '#2c2838');
});
export const pulleySpokes = art(12, 12, 6, 6, (p) => {
  for (let i = 0; i < 3; i++) {
    const [x, y] = [
      Math.cos((i * Math.PI) / 3) * 4.4,
      Math.sin((i * Math.PI) / 3) * 4.4,
    ];
    p.line(5.5 - x, 5.5 - y, 5.5 + x, 5.5 + y, STEEL[2]);
  }
  p.disc(6, 6, 2, GOLD[3]);
});
const bottle = (p: Pen, x: number, y: number, c: string) => {
  const ramp = tint(c);
  turned(
    p,
    x,
    y - 13,
    [
      [2, 2],
      [4, 1],
      [2, 2, 3],
      [5, 3],
    ],
    ramp
  );
  p.rect(x - 2, y - 5, 4, 2, '#fff4dc');
};
const loaf = (p: Pen, x: number, y: number, w: number) => {
  mould(p, [x, y, w, 7], rounded(x, y, w, 7, 3), [
    '#8a4a20',
    '#b46c30',
    '#dc9a4c',
    '#f0bc70',
    '#ffe4a8',
  ]);
  for (let k = 3; k < w - 3; k += 4) p.rect(x + k, y + 1, 1, 3, '#8a4a20');
};
/** The inside of the stall, with what there is for lunch. */
export const stallBack = art(80, 106, 40, 105, (p) => {
  mould(
    p,
    [6, 0, 68, 104],
    rounded(6, 0, 68, 104, 2),
    planks(['#28161a', '#3a2226', '#4c2e30', '#5e3c3a', '#74504a'], 8, 9, true)
  );
  for (const [x, w, y] of [
    [12, 26, 50],
    [42, 28, 34],
  ]) {
    mould(p, [x, y, w, 5], rounded(x, y, w, 5, 2), wood(OAK, x));
    for (const b of [x + 3, x + w - 6]) {
      p.rect(b, y + 5, 3, 3, K);
      p.rect(b + 1, y + 4, 1, 3, OAK[2]);
    }
  }
  bottle(p, 49, 34, '#c84a5c');
  bottle(p, 57, 34, '#4c9a6c');
  loaf(p, 14, 44, 13);
  for (const [x, c] of [
    [30, '#e8505c'],
    [34.5, '#f0c050'],
  ] as const) {
    p.disc(x, 47, 3.6, K);
    plate(p, x, 47, 2.6, (_f, light) => tint(c)[step(2.2 + light * 1.6)]);
    p.rect(x, 42, 1, 2, '#4a7a3a');
  }
  // A string of onions.
  p.rect(66, 8, 1, 16, '#e8d2a0');
  for (let k = 0; k < 4; k++) {
    const x = 64.5 + (k % 2) * 3;
    p.disc(x, 13 + k * 4, 3.4, K);
    plate(
      p,
      x,
      13 + k * 4,
      2.5,
      (_f, light) => tint('#e0a058')[step(2.2 + light * 1.6)]
    );
  }
  for (const x of [5, 75])
    turned(
      p,
      x,
      0,
      [
        [4, 4],
        [3, 3, 4],
        [70, 3],
        [4, 4],
        [24, 3],
      ],
      OAK
    );
});
/** The counter: boards under a thick top, and a cloth along its edge. */
export const stallFront = art(88, 36, 44, 35, (p) => {
  mould(p, [5, 6, 78, 30], rounded(5, 6, 78, 30, 4), planks(OAK, 13, 4, true));
  mould(p, [14, 13, 60, 16], rounded(14, 13, 60, 16, 4), wood(WALNUT, 8));
  for (const x of [17, 70]) bolt(p, x, 21, GOLD);
  // The cloth hangs in bows from under the top.
  for (let x = 5; x < 83; x++) {
    const h =
      3 +
      Math.round(3 * Math.sqrt(Math.abs(Math.sin(((x - 5) / 13) * Math.PI))));
    p.rect(x, 5, 1, h + 1, K);
    p.rect(x, 5, 1, h, (x - 5) % 13 < 7 ? '#fff4dc' : '#d8505a');
    p.rect(x, 5, 1, 1, 'rgba(40,16,30,0.35)');
  }
  mould(
    p,
    [0, 0, 88, 7],
    rounded(0, 0, 88, 7, 3),
    wood(['#7c4e2e', '#a5703f', '#d8a468', '#f0c88c', '#fff0c8'], 19)
  );
});
/** Canvas with folds, over a rod with knobs; its edge moves, see `basket`. */
export const awning = art(94, 22, 47, 1, (p) => {
  const colors: Ramp[] = [tint('#d44a50'), tint('#fbeed8')];
  for (let x = 0; x < 88; x++) {
    const n = Math.floor(x / 11);
    const u = ((x % 11) + 0.5) / 11;
    const drop = 14 + Math.round(4 * Math.sqrt(1 - (u * 2 - 1) ** 2));
    const ramp = colors[n % 2];
    const top = 2 + (x < 3 || x > 84 ? 2 : 0);
    p.rect(3 + x, top - 1, 1, drop - top + 3, K);
    for (let y = top; y < drop; y++) {
      const fold = u < 0.14 ? 3 : u > 0.82 ? 1 : 2;
      p.rect(
        3 + x,
        y,
        1,
        1,
        ramp[
          y === top
            ? 4
            : y < 6
              ? Math.min(4, fold + 1)
              : y === 13
                ? Math.max(0, fold - 1)
                : fold
        ]
      );
    }
  }
  for (const x of [1, 88]) mould(p, [x, 0, 5, 6], rounded(x, 0, 5, 6, 2), GOLD);
});
/** Spread on the grass in soft folds, checked. */
export const blanket = art(100, 16, 50, 14, (p) => {
  const top = (x: number) =>
    4 + Math.sin(x * 0.16) * 1.1 + Math.sin(x * 0.07 + 2) * 0.9;
  mould(
    p,
    [0, 0, 100, 16],
    (x, y) => {
      const slant = (14 - y) * 0.9;
      return (
        x > 2 + slant &&
        x < 98 - slant &&
        y > top(x) &&
        y < 13.5 + Math.sin(x * 0.4) * 0.9
      );
    },
    (x, y, tone) => {
      const from = 50 + (x - 50) / (0.8 + y * 0.016);
      const a = Math.floor((from + 200) / 7) % 2;
      const b = Math.floor((y + 1) / 3) % 2;
      const fold = Math.sin(x * 0.16 + 1.2);
      const ramp = [tint('#fff0dc'), tint('#f08a80'), tint('#dc3c48')][a + b];
      return ramp[
        step((tone === 0 ? 0.6 : 2) + (fold > 0.7 ? 1 : fold < -0.9 ? -1 : 0))
      ];
    }
  );
});
/** A board on a stake, for the word in front. */
export const nameBoard = art(40, 22, 20, 21, (p) => {
  turned(
    p,
    20,
    12,
    [
      [7, 2],
      [2, 2, 1],
    ],
    OAK
  );
  mould(
    p,
    [1, 1, 38, 15],
    rounded(1, 1, 38, 15, 4),
    wood(['#7c4e2e', '#a5703f', '#dcaa6c', '#f0c88c', '#fff0c8'], 27)
  );
  for (const x of [4, 35]) p.rect(x, 8, 1, 1, OAK[0]);
});

/* --- lodestone ------------------------------------------------------------------------------ */

/** Wood and stone as they are in there: two pixels wide, square and noisy. */
const pixels =
  (ramp: readonly string[], seed: number): Skin =>
  (x, y, tone) => {
    const n = hash(x >> 1, y >> 1, seed);
    return ramp[
      Math.max(0, Math.min(4, tone + (n > 0.78 ? 1 : n < 0.24 ? -1 : 0)))
    ];
  };
const LOG = ['#3a2616', '#5a3c22', '#775230', '#947046', '#b8946a'];
export const stem = art(11, 106, 5.5, 105, (p) => {
  mould(p, [0, 0, 11, 106], rounded(0, 0, 11, 106, 1), (x, y, tone) => {
    const bark = hash(x, y >> 3, 6);
    return LOG[step(tone + (bark > 0.7 ? 1 : bark < 0.32 ? -1 : 0))];
  });
});
export const workbench = art(116, 26, 58, 24, (p) => {
  const plank = ['#5a3a22', '#7e5632', '#a27444', '#c0925c', '#e4bc84'];
  mould(p, [4, 4, 108, 22], rounded(4, 4, 108, 22, 2), (x, y, tone) => {
    const row = (y - 4) % 7;
    if (tone > 1 && row === 0) return plank[0];
    if (tone > 1 && (x + Math.floor((y - 4) / 7) * 17) % 34 < 1)
      return plank[0];
    return pixels(plank, 4)(x, y, tone);
  });
  // Tools hang on it, as they do.
  for (const x of [14, 88]) {
    p.rect(x, 9, 14, 12, plank[0]);
    p.rect(x + 1, 10, 12, 10, plank[1]);
  }
  for (let k = 0; k < 7; k++) p.rect(17 + k, 18 - k, 2, 2, '#e4bc84');
  for (const [x, y] of [
    [22, 10],
    [24, 11],
    [25, 13],
    [20, 10],
  ])
    p.rect(x, y, 2, 2, '#c8ccd8');
  p.rect(92, 11, 5, 4, '#c8ccd8');
  p.rect(94, 14, 2, 5, '#e4bc84');
  mould(p, [0, 0, 116, 7], rounded(0, 0, 116, 7, 2), pixels(LOG, 8));
});
export const lintel = art(112, 12, 56, 6, (p) => {
  mould(p, [0, 0, 112, 12], rounded(0, 0, 112, 12, 2), pixels(LOG, 14));
  for (const x of [8, 97]) {
    p.rect(x, 0, 7, 12, K);
    p.rect(x + 1, 1, 5, 10, '#8d93a6');
    p.rect(x + 1, 1, 5, 1, '#e8ecf4');
    p.rect(x + 3, 5, 2, 2, K);
  }
});
export const furnace = art(36, 34, 18, 33, (p) => {
  const cobble = ['#484850', '#64646e', '#84848e', '#a2a2ac', '#c8c8d0'];
  mould(p, [0, 0, 36, 34], rounded(0, 0, 36, 34, 2), (x, y, tone) => {
    const [i, j] = [Math.floor((x + (y >> 3) * 4) / 8), y >> 3];
    if (tone > 1 && (y % 8 === 0 || (x + j * 4) % 8 === 0)) return cobble[0];
    return cobble[
      step(
        tone +
          (hash(i, j, 3) > 0.6 ? 1 : 0) -
          (hash(x >> 1, y >> 1, 7) < 0.2 ? 1 : 0)
      )
    ];
  });
  mould(p, [6, 13, 24, 18], rounded(6, 13, 24, 18, 2), [
    '#c8c8d0',
    '#84848e',
    '#2a1a18',
    '#2a1a18',
    '#484850',
  ]);
  p.rect(9, 7, 18, 2, K);
  p.rect(9, 9, 18, 1, cobble[4]);
});
/** Reads the bytes: a small screen in a case, with keys below it. */
export const reader = art(62, 46, 27, 44, (p) => {
  mould(p, [0, 0, 50, 44], rounded(0, 0, 50, 44, 5), STEEL);
  mould(p, [4, 4, 42, 25], rounded(4, 4, 42, 25, 4), () => '#16221c');
  mould(p, [6, 31, 38, 8], rounded(6, 31, 38, 8, 3), () => '#23222e');
  turned(p, 38, 48, [[14, 3, 4]], STEEL, true);
  for (const x of [8, 42]) turned(p, x, 42, [[3, 4]], IRON);
});

/* --- owl --------------------------------------------------------------------------------------- */

/** A stove of enamel on short legs, with a door for its fire. */
export const stove = art(60, 98, 30, 94, (p) => {
  const amber: Ramp = ['#7a3c12', '#b0641c', '#dc902c', '#f8bc48', '#ffeeb0'];
  for (const x of [11, 49])
    turned(
      p,
      x,
      89,
      [
        [2, 5],
        [4, 5, 3],
      ],
      IRON
    );
  mould(p, [3, 3, 54, 88], rounded(3, 3, 54, 88, 7), sheen(amber, 14, 16));
  mould(p, [0, 0, 60, 7], rounded(0, 0, 60, 7, 3), amber);
  mould(p, [11, 7, 38, 13], rounded(11, 7, 38, 13, 5), [
    '#ffeeb0',
    '#c88024',
    '#fff0c0',
    '#fff0c0',
    '#7a3c12',
  ]);
  mould(p, [6, 20, 48, 45], rounded(6, 20, 48, 45, 7), IRON);
  mould(p, [8, 22, 44, 41], rounded(8, 22, 44, 41, 5), (_x, y) =>
    y < 42 ? '#23141f' : '#301a26'
  );
  mould(p, [8, 67, 44, 20], rounded(8, 67, 44, 20, 5), IRON);
  mould(p, [10, 69, 40, 16], rounded(10, 69, 40, 16, 4), () => '#1c0c10');
  for (const [x, y] of [
    [6, 66],
    [53, 66],
    [6, 87],
    [53, 87],
  ])
    bolt(p, x, y, amber);
});
export const flue = art(24, 26, 12, 25, (p) => {
  turned(
    p,
    12,
    1,
    [
      [3, 9, 8],
      [2, 9],
      [4, 6],
      [2, 7],
      [10, 6],
      [3, 8],
    ],
    IRON
  );
});
export const perch = art(80, 16, 40, 15, (p) => {
  // A branch, laid over two short posts.
  for (const x of [14, 66])
    turned(
      p,
      x,
      7,
      [
        [6, 4],
        [3, 5, 7],
      ],
      WALNUT
    );
  mould(
    p,
    [1, 3, 78, 9],
    (x, y) =>
      Math.abs(y - 7.5 + Math.sin(x * 0.11) * 0.8) < 4 &&
      x > 1 + Math.abs(y - 7) * 0.5 &&
      x < 79,
    wood(WALNUT, 3)
  );
  p.ellipse(75, 7.5, 2.5, 3, K);
  p.ellipse(75, 7.5, 1.5, 2, OAK[4]);
});
/** Rows of feathers for its chest, thinner towards the sides. */
export const feathers = art(50, 40, 25, 0, (p) => {
  for (let j = 0; j < 7; j++)
    for (let i = -5; i <= 5; i++) {
      const x = 25 + i * 5 + (j % 2 ? 2.5 : 0);
      const y = j * 5;
      if (Math.abs(x - 25) > 23 - Math.abs(j - 2.5) * 2) continue;
      p.rect(x - 1.5, y, 1, 2, '#96582e');
      p.rect(x + 1.5, y, 1, 2, '#96582e');
      p.rect(x - 0.5, y + 2, 2, 1, '#7c4224');
      p.rect(x - 0.5, y + 1, 2, 1, '#e8b478');
    }
});
/** The chest the gold falls into. */
export const goldChest = art(44, 30, 22, 29, (p) => {
  mould(p, [1, 1, 42, 28], rounded(1, 1, 42, 28, 4), planks(OAK, 9, 6));
  for (const x of [6, 32]) {
    mould(p, [x, 0, 7, 30], rounded(x, 0, 7, 30, 2), IRON);
    for (const y of [4, 24]) bolt(p, x + 3, y);
  }
  mould(p, [15, 7, 14, 13], rounded(15, 7, 14, 13, 4), GOLD);
  p.disc(22, 12, 2, K);
  p.rect(21.5, 13, 1, 4, K);
});

/* --- Solace --------------------------------------------------------------------------------------- */

export const hubStand = art(64, 40, 32, 39, (p) => {
  turned(
    p,
    32,
    0,
    [
      [14, 7, 9],
      [3, 11],
      [5, 8, 12, -1],
      [3, 14],
      [6, 15, 25, -2],
      [3, 28],
      [4, 30],
    ],
    TEAL
  );
  for (const x of [8, 20, 44, 56]) bolt(p, x, 36, GOLD);
});
/** Somebody's own box, with a round roof and a flap for the post. */
const inboxOf = (c: string) =>
  art(34, 34, 17, 17, (p) => {
    const ramp = tint(c);
    mould(p, [2, 1, 30, 31], rounded(2, 1, 30, 40, 10), sheen(TEAL, 10, 10));
    mould(p, [2, 13, 30, 6], rounded(2, 13, 30, 6, 1), ramp);
    mould(p, [9, 21, 17, 6], rounded(9, 21, 17, 6, 2), [
      '#a4e6d4',
      '#1c5058',
      '#081820',
      '#081820',
      '#0f2f3a',
    ]);
    p.rect(12, 7, 11, 2, TEAL[0]);
    p.rect(12, 6, 11, 1, ramp[4]);
    mould(p, [0, 28, 34, 6], rounded(0, 28, 34, 6, 2), TEAL);
  });
export const inboxes = (colors: readonly string[]) => colors.map(inboxOf);
export const flange = art(9, 24, 4, 12, (p) => {
  turned(
    p,
    12,
    1,
    [
      [2, 9, 10],
      [3, 11],
      [2, 9],
    ],
    TEAL,
    true
  );
});
export const inboxPole = art(16, 112, 8, 111, (p) => {
  turned(
    p,
    8,
    0,
    [
      [100, 3],
      [3, 5],
      [5, 4, 6],
      [4, 7],
    ],
    TEAL
  );
});

/* --- grill, Shopify, splat, baerscript -------------------------------------------------------------- */

export const camRail = art(74, 12, 37, 6, (p) => {
  turned(
    p,
    6,
    0,
    [
      [3, 5],
      [68, 3],
      [3, 5],
    ],
    STEEL,
    true
  );
});
export const menuScreen = screenOf(78, 62, IRON, '#122420');
export const menuPole = art(22, 24, 11, 23, (p) => {
  turned(
    p,
    11,
    0,
    [
      [4, 8, 5],
      [12, 3],
      [3, 5],
      [4, 6, 8],
    ],
    IRON
  );
});
/** The assistant's head: a round screen with ears that carry its wheels. */
export const craneHead = art(40, 32, 20, 9, (p) => {
  const slateBlue: Ramp = [
    '#1c2836',
    '#30424e',
    '#48606e',
    '#6e8c9c',
    '#b4d0dc',
  ];
  for (const x of [10, 30]) {
    p.rect(x - 2, 5, 4, 7, K);
    p.disc(x, 5, 5, K);
    plate(p, x, 5, 4, (far, light) =>
      far < 0.35 ? K : STEEL[step(2.4 + light * 2)]
    );
  }
  mould(p, [2, 9, 36, 22], rounded(2, 9, 36, 22, 7), slateBlue);
  mould(p, [6, 12, 28, 15], rounded(6, 12, 28, 15, 5), () => '#0c1a16');
  for (const x of [0, 35])
    mould(p, [x, 15, 5, 9], rounded(x, 15, 5, 9, 2), GOLD);
  glare(p, 8, 14, 24, 11, 0.9, 0.12);
});
export const girder = art(236, 14, 118, 7, (p) => {
  mould(p, [2, 1, 232, 12], rounded(2, 1, 232, 12, 2), (x, y, tone) =>
    y > 3 && y < 10
      ? (x + y) % 16 < 8
        ? '#2f2a3a'
        : GOLD[tone === 2 ? 3 : tone]
      : GOLD[tone]
  );
  for (const x of [0, 226])
    mould(p, [x, 0, 10, 14], rounded(x, 0, 10, 14, 3), [
      '#6a1c20',
      '#a03034',
      '#d85048',
      '#f08070',
      '#ffc8b8',
    ]);
});
/** The upright and the board of a store rack. */
export const rackPost = art(9, 90, 4, 89, (p) => {
  mould(p, [0, 0, 9, 90], rounded(0, 0, 9, 90, 2), NAVY);
  for (let y = 6; y < 82; y += 7) {
    p.rect(3, y, 3, 4, K);
    p.rect(3, y + 4, 3, 1, NAVY[4]);
  }
  mould(p, [0, 84, 9, 6], rounded(0, 84, 9, 6, 1), STEEL);
});
export const rackShelf = art(84, 8, 42, 1, (p) => {
  mould(p, [0, 0, 84, 8], rounded(0, 0, 84, 8, 2), [
    '#8a3a14',
    '#bc5820',
    '#e87c30',
    '#f8a058',
    '#ffd8a0',
  ]);
  for (const x of [4, 41, 79]) bolt(p, x, 4);
});
export const shutter = art(78, 84, 0, 0, (p) => {
  for (let y = 0; y < 84; y++) {
    const n = y % 7;
    p.rect(
      0,
      y,
      78,
      1,
      STEEL[n < 1 ? 4 : n < 3 ? 3 : n < 5 ? 2 : n < 6 ? 1 : 0]
    );
  }
  mould(p, [14, 25, 50, 22], rounded(14, 25, 50, 22, 6), GREEN);
  mould(p, [0, 78, 78, 6], rounded(0, 78, 78, 6, 2), IRON);
});
export const easel = art(130, 124, 65, 123, (p) => {
  for (const s of [-1, 1])
    mould(
      p,
      [0, 2, 130, 122],
      (x, y) => Math.abs(65 + s * (43 + (y * 15) / 122) - x) < 4,
      wood(OAK, 3 + s, true)
    );
  mould(p, [4, 91, 122, 9], rounded(4, 91, 122, 9, 4), wood(OAK, 8));
  for (const x of [13, 116]) bolt(p, x, 95, GOLD);
});
export const easelClip = art(20, 12, 10, 7, (p) => {
  mould(p, [0, 3, 20, 8], rounded(0, 3, 20, 8, 3), GOLD);
  p.disc(10, 3.5, 3, K);
  plate(p, 10, 3.5, 2.2, (_f, light) => GOLD[step(2.4 + light * 2)]);
});
export const errorScreen = screenOf(60, 32, IRON, '#1e1830');
export const errorPole = art(24, 98, 12, 97, (p) => {
  turned(
    p,
    12,
    0,
    [
      [80, 3],
      [3, 6],
      [8, 4, 6],
      [6, 9, 11],
    ],
    IRON
  );
});
const SAND: Ramp = ['#6e4e26', '#94703a', '#c49c58', '#e4c282', '#fff0c0'];
/** Sandstone, fluted and carved, under a block for its number. */
export const pillarOf = art(28, 112, 1, 13, (p) => {
  turned(p, 14, 20, [[92, 9]], SAND);
  // Flutes, worn joints, and carvings.
  for (const x of [8, 12, 16, 20]) {
    p.rect(x, 24, 1, 88, SAND[1]);
    p.rect(x + 1, 24, 1, 88, SAND[x < 14 ? 4 : 2]);
  }
  for (let i = 0; i < 5; i++) {
    const y = 38 + i * 17;
    p.rect(5, y, 18, 1, SAND[0]);
    p.rect(5, y + 1, 18, 1, SAND[3]);
    if (i % 2) p.rect(5 + i * 3, y - 2, 3, 2, SAND[1]);
  }
  turned(
    p,
    14,
    13,
    [
      [3, 12, 11],
      [2, 10],
      [3, 11, 9],
    ],
    ['#1c5a5c', '#2a8080', '#3aa8a0', '#6cd0c0', '#c8fff0']
  );
  mould(p, [0, 0, 28, 14], rounded(0, 0, 28, 14, 3), SAND);
});
export const plinth = art(232, 14, 116, 13, (p) => {
  mould(p, [1, 1, 230, 13], rounded(1, 1, 230, 13, 3), (x, y, tone) => {
    const n = noise(x / 9, y / 3, 5);
    return SAND[tone === 2 ? (n > 0.45 ? 3 : n < -0.4 ? 1 : 2) : tone];
  });
  for (let i = 0; i < 14; i++) {
    const x = 9 + i * 16;
    // A row of small signs cut into it.
    stencil(
      p,
      x,
      5,
      [
        ['.dd..', 'd..d.', '.dd..', '..d..', '.ddd.'],
        ['ddddd', '.....', 'd.d.d', '.....', 'ddddd'],
        ['..d..', '.d.d.', 'd...d', '.d.d.', '..d..'],
      ][i % 3],
      { d: SAND[0] }
    );
  }
});
/** What it does to the number, on a tile of glaze. */
export const opTile = (c: string) =>
  art(38, 18, 19, 9, (p) => {
    mould(p, [0, 0, 38, 18], rounded(0, 0, 38, 18, 5), GOLD);
    mould(p, [2, 2, 34, 14], rounded(2, 2, 34, 14, 4), tint(c));
  });
