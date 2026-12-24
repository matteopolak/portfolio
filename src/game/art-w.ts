/*
 * What stands and moves in the games of the hackathon wins. Most of it is
 * moulded: a shape is lit from the upper left, once, on whole pixels.
 */
import { art, figure, K } from './parts.ts';
import { BAYER, context, hash, makeCanvas, type Pen } from './pix.ts';

type Point = readonly [number, number];

/** From the light to the shade, in six steps. */
type Ramp = readonly [string, string, string, string, string, string];
const ramps = {
  steel: ['#ffffff', '#dfe6f2', '#b4bed2', '#8791ab', '#5d6683', '#3d4460'],
  brass: ['#fff4c0', '#ffcf50', '#e09c30', '#b06c24', '#743c20', '#4e2a1c'],
  red: ['#ffc0a8', '#ff7a62', '#e2443e', '#b02a3a', '#7a1c34', '#541430'],
  blue: ['#d8f0ff', '#8ec6ff', '#4c8ee8', '#2f66bc', '#21468a', '#182f62'],
  green: ['#e2ffb8', '#a4e468', '#62b84a', '#3c8c44', '#28653e', '#1a4434'],
  teal: ['#c8f4f4', '#6fc8d2', '#3a96ac', '#286e88', '#1c4c64', '#143648'],
  wood: ['#f6cf92', '#d9a062', '#b0753f', '#86522e', '#5e3622', '#40241a'],
  cream: ['#ffffff', '#fff4dc', '#efdcb6', '#d0b48a', '#a2835f', '#7a5e48'],
  slate: ['#a9a2c4', '#766f94', '#4f4869', '#393350', '#28233b', '#1c182b'],
  fur: ['#e8bfa0', '#bb8b70', '#8f6352', '#6b4740', '#4b3134', '#332128'],
  pink: ['#ffe0ec', '#ffa6c8', '#f0609a', '#c23c78', '#8a285c', '#5c1c44'],
  orange: ['#ffe6b0', '#ffb45c', '#f0802e', '#c0561f', '#863420', '#5a221c'],
  violet: ['#ecdcff', '#bc9cf0', '#8c68cc', '#66479e', '#483074', '#30204e'],
} as const satisfies Record<string, Ramp>;

/** A part of the plane, and the box it is in. */
interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  has: (x: number, y: number) => boolean;
}
const oval = (cx: number, cy: number, rx: number, ry = rx): Shape => ({
  x: cx - rx,
  y: cy - ry,
  w: rx * 2,
  h: ry * 2,
  has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1,
});
const slab = (x: number, y: number, w: number, h: number, r = 2): Shape => ({
  x,
  y,
  w,
  h,
  has: (px, py) => {
    const dx = Math.max(x + r - px, px - (x + w - r), 0);
    const dy = Math.max(y + r - py, py - (y + h - r), 0);
    return (
      px > x && px < x + w && py > y && py < y + h && dx * dx + dy * dy <= r * r
    );
  },
});
const outline = (points: readonly Point[]): Shape => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return {
    x,
    y,
    w: Math.max(...xs) - x,
    h: Math.max(...ys) - y,
    has: (px, py) => {
      let odd = false;
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        if (
          ay <= py !== by <= py &&
          px < ax + ((py - ay) / (by - ay)) * (bx - ax)
        )
          odd = !odd;
      });
      return odd;
    },
  };
};
/** A limb: round ends, `a` thick at its start and `b` at its end. */
const limb = ([x0, y0]: Point, [x1, y1]: Point, a: number, b = a): Shape => {
  const r = Math.max(a, b);
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = dx * dx + dy * dy || 1;
  return {
    x: Math.min(x0, x1) - r,
    y: Math.min(y0, y1) - r,
    w: Math.abs(dx) + r * 2,
    h: Math.abs(dy) + r * 2,
    has: (x, y) => {
      const u = Math.max(
        0,
        Math.min(1, ((x - x0) * dx + (y - y0) * dy) / long)
      );
      return Math.hypot(x - x0 - dx * u, y - y0 - dy * u) < a + (b - a) * u;
    },
  };
};
const both = (...all: Shape[]): Shape => {
  const x = Math.min(...all.map((s) => s.x));
  const y = Math.min(...all.map((s) => s.y));
  return {
    x,
    y,
    w: Math.max(...all.map((s) => s.x + s.w)) - x,
    h: Math.max(...all.map((s) => s.y + s.h)) - y,
    has: (px, py) => all.some((s) => s.has(px, py)),
  };
};
const without = (one: Shape, ...rest: Shape[]): Shape => ({
  ...one,
  has: (x, y) => one.has(x, y) && !rest.some((s) => s.has(x, y)),
});

const words = new Map<string, number>();
/** `#rrggbb`, or with an alpha at its end, the way image data has it. */
function word(color: string) {
  let v = words.get(color);
  if (v === undefined) {
    const at = (i: number) => Number.parseInt(color.slice(i, i + 2), 16);
    const alpha = color.length > 7 ? at(7) : 255;
    v = ((alpha << 24) | (at(5) << 16) | (at(3) << 8) | at(1)) >>> 0;
    words.set(color, v);
  }
  return v;
}
/** Paints pixel by pixel; much faster than as many little rectangles. */
function dots(
  p: Pen,
  left: number,
  top: number,
  w: number,
  h: number,
  color: (x: number, y: number) => string | undefined | null
) {
  const sheet = makeCanvas(w, h);
  const g = context(sheet, true);
  const image = g.createImageData(w, h);
  const data = new Uint32Array(image.data.buffer);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = color(x, y);
      if (c) data[y * w + x] = word(c);
    }
  g.putImageData(image, 0, 0);
  p.g.drawImage(sheet, left, top);
}

/**
 * Paints a shape as something solid: its edge is round, `deep` pixels in, and
 * the light comes from the upper left. `rim` is its outline, if it has one.
 */
function mould(
  p: Pen,
  shape: Shape,
  ramp: Ramp,
  deep = 6,
  rim: string | null = K,
  /** Moves all of it towards the light, or into the shade. */
  tone = 0
) {
  const left = Math.floor(shape.x) - 2;
  const top = Math.floor(shape.y) - 2;
  const w = Math.ceil(shape.w) + 5;
  const h = Math.ceil(shape.h) + 5;
  const far = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++)
    if (shape.has(left + (i % w) + 0.5, top + Math.floor(i / w) + 0.5))
      far[i] = 99;
  // How far from the edge everything is, in two sweeps.
  const near = (i: number, k: number, d: number) => {
    if (far[k] + d < far[i]) far[i] = far[k] + d;
  };
  for (let i = w + 1; i < w * h - w - 1; i++) {
    near(i, i - 1, 1);
    near(i, i - w, 1);
    near(i, i - w - 1, 1.41);
    near(i, i - w + 1, 1.41);
  }
  for (let i = w * h - w - 2; i > w; i--) {
    near(i, i + 1, 1);
    near(i, i + w, 1);
    near(i, i + w + 1, 1.41);
    near(i, i + w - 1, 1.41);
  }
  const high = far.map((d) => {
    const u = 1 - Math.min(1, d / deep);
    return Math.sqrt(1 - u * u) * deep;
  });
  dots(p, left, top, w, h, (x, y) => {
    if (!x || !y || x === w - 1 || y === h - 1) return;
    const i = y * w + x;
    if (!far[i])
      return far[i - 1] || far[i + 1] || far[i - w] || far[i + w] ? rim : null;
    const slope = (a: number, b: number) =>
      (high[i - a] -
        high[i + a] +
        (high[i - a - b] -
          high[i + a - b] +
          high[i - a + b] -
          high[i + a + b]) /
          2) /
      4;
    const nx = slope(1, w);
    const ny = slope(w, 1);
    const lit = (0.56 - 0.5 * nx - 0.66 * ny) / Math.hypot(nx, ny, 1);
    const at =
      (1.02 - lit) * 5 - tone + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.45;
    return ramp[Math.max(0, Math.min(5, Math.floor(at)))];
  });
}
/** A domed screw. */
function rivet(p: Pen, x: number, y: number, ramp: Ramp) {
  p.rect(x, y, 3, 3, ramp[4]);
  p.rect(x, y, 2, 2, ramp[1]);
  p.rect(x, y, 1, 1, ramp[0]);
}
/** A lamp of glass in a dark ring, `r` big. */
const lamp = (c: string, light: string, r = 3) => {
  const size = r * 2 + 4;
  return art(size, size, size / 2, size / 2, (p) => {
    p.disc(size / 2, size / 2, r + 1, K);
    p.disc(size / 2, size / 2, r, c);
    p.rect(size / 2 - r + 1, size / 2 - r + 1, r - 1, 1, light);
    p.rect(size / 2 - r + 1, size / 2 - r + 1, 1, r - 1, light);
  });
};

/* --- guard: servers on a pair of scales, a shield, and who wants in. ------- */

/** The beam of the scales; it turns around its middle. */
export const beam = art(224, 44, 112, 26, (p) => {
  mould(
    p,
    outline([
      [8, 24],
      [30, 18],
      [70, 21],
      [96, 14],
      [128, 14],
      [154, 21],
      [194, 18],
      [216, 24],
      [216, 30],
      [194, 27],
      [150, 32],
      [128, 38],
      [96, 38],
      [74, 32],
      [30, 27],
      [8, 30],
    ]),
    ramps.brass,
    5
  );
  // Curls near its middle, and a hook at each end.
  for (const x of [64, 160]) {
    mould(p, without(oval(x, 25, 8), oval(x, 25, 3.4)), ramps.brass, 4);
  }
  for (const x of [8, 216]) {
    mould(p, oval(x, 27, 6.5), ramps.steel, 5);
    p.disc(x, 27, 2, K);
  }
  mould(p, oval(112, 26, 16), ramps.brass, 5);
  mould(p, oval(112, 26, 10), ramps.blue, 7);
  for (let i = 0; i < 8; i++)
    rivet(
      p,
      111 + Math.round(Math.cos(i * 0.785 + 0.39) * 13),
      25 + Math.round(Math.sin(i * 0.785 + 0.39) * 13),
      ramps.brass
    );
});
/** A stretch of chain, hanging from 0. */
export const chain = art(7, 94, 3.5, 0, (p) => {
  for (let y = 0; y < 90; y += 12) {
    mould(
      p,
      without(slab(0.5, y, 6, 8, 3), slab(2.5, y + 2, 2, 4, 1)),
      ramps.brass,
      2
    );
    p.rect(2, y + 6, 3, 7, K);
    p.rect(3, y + 6, 1, 7, ramps.brass[1]);
  }
});
/** A server that swallows visitors: a funnel on a rack. Stands on 0. */
export const server = art(62, 84, 31, 82, (p) => {
  const { blue, steel, slate, brass } = ramps;
  for (const x of [13, 41]) mould(p, slab(x, 76, 9, 7, 2), slate, 3);
  mould(p, slab(6, 20, 50, 58, 5), blue, 6);
  // Cheeks with screws, a plinth, and slits.
  mould(p, slab(8, 66, 46, 10, 2), blue, 3, ramps.blue[5], 1);
  for (const x of [12, 47]) for (const y of [24, 69]) rivet(p, x, y, steel);
  for (let k = 0; k < 6; k++) {
    p.rect(19 + k * 4, 69, 2, 5, K);
    p.rect(21 + k * 4, 69, 1, 5, blue[1]);
  }
  // The glass its face is on.
  mould(p, slab(11, 28, 40, 24, 5), slate, 3);
  p.round(14, 31, 34, 18, 4, '#101a34');
  p.rect(16, 32, 14, 1, '#3a5a94');
  p.rect(15, 33, 1, 6, '#3a5a94');
  // A row of lamps, still dark.
  mould(p, slab(11, 54, 40, 10, 4), slate, 3);
  for (let k = 0; k < 5; k++) {
    p.disc(17 + k * 7, 59, 3, K);
    p.disc(17 + k * 7, 59, 2, '#26324c');
  }
  // A handle on each side, for the chains.
  for (const x of [5, 57])
    mould(p, without(oval(x, 25, 5), oval(x, 25, 2)), brass, 3);
  // The funnel.
  mould(
    p,
    outline([
      [9, 6],
      [53, 6],
      [44, 21],
      [18, 21],
    ]),
    brass,
    6
  );
  mould(p, slab(5, 1, 52, 8, 4), brass, 4);
  p.round(9, 3, 44, 3, 1, K);
});
/** One half of the lid over it; its hinge is at 0. */
export const flap = art(25, 8, 2, 4, (p) => {
  mould(p, slab(1, 1, 23, 5, 2), ramps.red, 3);
  for (const x of [7, 13, 19]) p.rect(x, 2, 2, 3, ramps.brass[1]);
});
/** It is up over the hero's head; what falls on it meets (0, 0). */
export const shield = art(66, 32, 33, 4, (p) => {
  /** Between two arches, `half` wide. */
  const arch = (half: number, top: number, thick: number): Shape => ({
    x: 33 - half,
    y: top,
    w: half * 2,
    h: thick + 12,
    has: (x, y) => {
      const u = (x - 33) / half;
      const bow = top + u * u * (half / 30) ** 2 * 9;
      return Math.abs(u) < 1 && y > bow && y < bow + thick * (1 - u ** 6 * 0.3);
    },
  });
  mould(p, arch(31, 4, 13), ramps.brass, 4);
  mould(p, arch(25, 7, 7), ramps.blue, 3);
  mould(p, oval(33, 10, 7, 6), ramps.brass, 6);
  for (const x of [15, 48]) {
    p.rect(x, 9, 3, 7, ramps.brass[4]);
    p.rect(x, 9, 2, 7, ramps.brass[1]);
  }
});

/** Its pole, down to the fist that holds it. */
export const pole = art(7, 30, 3.5, 0, (p) => {
  mould(p, slab(1, 1, 5, 28, 2), ramps.wood, 3);
  for (const y of [18, 22]) p.rect(1, y, 5, 2, ramps.brass[2]);
});

const HAIR: readonly (readonly string[])[] = [
  [
    '....hhhhhh....',
    '...hHHhhhhh...',
    '..hHhhhhhhhh..',
    '..hhhsssshhh..',
    '..hsssssssSh..',
  ],
  [
    '.....hhhh.....',
    '...hhHHhhhh...',
    '..hhHhhhhhhhh.',
    '.hhhsssssshhh.',
    '.hhsssssssShh.',
  ],
  // A cap.
  [
    '....tttttt....',
    '...tTTtttttd..',
    '..tTtttttttd..',
    '..dddddddddddd',
    '..hsssssssSh..',
  ],
  [
    '..hh.....hh...',
    '.hHhhhhhhhhh..',
    '..hHhhhhhhhh..',
    '..hhsshhsshh..',
    '..hsssssssSh..',
  ],
];
const BODY = [
  '..hsskssksSh..',
  '...sskssksS...',
  '...cssssscS...',
  '....sskksS....',
  '..ttttttttt...',
  '.tttTTttttttt.',
  '.ttttttttttdt.',
  '.sttttttttdds.',
  '.s.tttttttd.s.',
  '...ttttttdd...',
  '...bbbbbbbB...',
];
const LOOKS = [
  { h: '#6b3a28', H: '#a5664a', t: '#ff9a3c', T: '#ffd08a', d: '#c0561f' },
  { h: '#2a2438', H: '#5a5070', t: '#f0609a', T: '#ffb0cc', d: '#a82a5c' },
  { h: '#d99a3a', H: '#ffd98a', t: '#62b84a', T: '#b0e890', d: '#3a803c' },
  { h: '#b0402c', H: '#f08060', t: '#9a78d8', T: '#d4bcff', d: '#66479e' },
];
const SKIN = [
  { s: '#ffd0a4', S: '#e09c74', c: '#ff9a84' },
  { s: '#c98a5c', S: '#a06440', c: '#d8705a' },
  { s: '#ffdcb8', S: '#e4ac88', c: '#ffa090' },
  { s: '#8e5a3e', S: '#6c402c', c: '#a85048' },
];
const people = LOOKS.map((look, i) =>
  figure([...HAIR[i], ...BODY], {
    ...look,
    ...SKIN[i],
    k: K,
    b: '#4a6cb0',
    B: '#2f4780',
  })
);
const TIN = [
  '..aaaaaaaaaa..',
  '.abbbbbbbbbbc.',
  '.abkkkkkkkkbc.',
  '.abkrkkkkrkbc.',
  '.abkrrkkrrkbc.',
  '.abkkkkkkkkbc.',
  '.abbwkwkwkwbc.',
  '..cccccccccc..',
  '....dddddd....',
  '.aaaaaaaaaaac.',
  'caabbryybbbbcc',
  'c.abbbbbbbbc.c',
  'd.abkbkbkbbc.d',
  'r.cccccccccc.r',
];
const tin = figure(TIN, {
  a: '#d7dcea',
  b: '#97a0b8',
  c: '#5d6683',
  d: '#3d4460',
  k: '#1a1226',
  r: '#ff4a42',
  y: '#ffc93d',
  w: '#e8ecf6',
});
export const PEOPLE = people.length;
const leg = (c: string, shoe: string) =>
  art(6, 8, 2.5, 1, (p) => {
    p.rect(0, 0, 5, 7, K);
    p.rect(1, 0, 3, 5, c);
    p.rect(0, 4, 6, 4, K);
    p.rect(1, 5, 4, 2, shoe);
  });
const legs = [leg('#3a5490', '#6b3a28'), leg('#5d6683', '#3d4460')];
/**
 * Somebody who wants in, with the feet at (x, y): one of the people, or a bot
 * if `who` is below zero. `run` swings the legs.
 */
export function drawVisitor(
  p: Pen,
  x: number,
  y: number,
  who: number,
  run: number,
  turn = 0,
  sx = 1,
  sy = 1
) {
  const { g } = p;
  const bot = who < 0;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.scale(sx, sy);
  g.translate(0, -12);
  g.rotate(turn);
  g.translate(0, 12);
  for (const side of [-1, 1])
    legs[+bot](p, side * 3, -6, Math.sin(run + (side > 0 ? 0 : 3.1)) * 0.6);
  g.drawImage(bot ? tin() : people[who](), -8, bot ? -21 : -23);
  g.restore();
}
/** What people come down with; its handle ends at 0. */
export const umbrella = ['red', 'teal', 'orange', 'violet'].map((name) =>
  art(38, 32, 19, 31, (p) => {
    const ramp = ramps[name as 'red'];
    p.rect(18, 14, 3, 17, K);
    p.rect(19, 14, 1, 16, ramps.wood[1]);
    p.rect(17, 29, 5, 3, K);
    p.rect(18, 30, 2, 1, ramps.wood[1]);
    // Its hem hangs in arches.
    const cloth: Shape = {
      x: 1,
      y: 2,
      w: 36,
      h: 17,
      has: (x, y) =>
        ((x - 19) / 17) ** 2 + ((y - 17) / 14) ** 2 < 1 &&
        y < 17.5 - Math.abs(Math.sin(((x - 2) / 34) * Math.PI * 4)) * 3,
    };
    mould(p, cloth, ramp, 9);
    for (const u of [-0.5, 0, 0.5])
      for (let y = 5; y < 16; y++) {
        const x = 19 + u * 17 * Math.sqrt(1 - ((y - 17) / 14) ** 2);
        p.rect(x, y, 1, 1, ramp[4]);
      }
    p.rect(18, 0, 3, 4, K);
    p.rect(19, 1, 1, 3, ramps.brass[1]);
  })
);
/** What keeps a bot up, turned by drawing it narrower and wider. */
export const rotor = art(30, 9, 15, 8, (p) => {
  mould(p, oval(8, 3.5, 7, 2.6), ramps.steel, 3);
  mould(p, oval(22, 3.5, 7, 2.6), ramps.steel, 3);
  p.rect(13, 2, 4, 7, K);
  p.rect(14, 3, 2, 5, ramps.red[1]);
});
export const redLamp = lamp('#ff5a4c', '#ffd0c0', 2);
export const goldLamp = lamp('#ffc93d', '#fff4c0', 2);
export const greenLamp = lamp('#5ed27a', '#d8ffd8', 2);
/** A star for whoever fell on the head. */
export const dizzy = figure(['..y..', '..y..', 'yyYyy', '.yyy.', '.y.y.'], {
  y: '#ffd84a',
  Y: '#ffffff',
});

/** The face on a server's glass; (x, y) is its middle. */
export function serverFace(
  p: Pen,
  x: number,
  y: number,
  mood: 'fine' | 'full' | 'sick' | 'glad',
  t: number
) {
  const c =
    mood === 'sick' ? '#ff6a5c' : mood === 'full' ? '#ffc93d' : '#7dffc8';
  const shut = mood === 'fine' && t % 170 > 163;
  for (const side of [-1, 1]) {
    const ex = x + side * 8 - 2;
    if (mood === 'sick') {
      for (let k = 0; k < 5; k++) {
        p.rect(ex + k, y - 5 + k, 1, 1, c);
        p.rect(ex + k, y - 1 - k, 1, 1, c);
      }
    } else if (mood === 'glad') {
      p.rect(ex, y - 3, 1, 2, c);
      p.rect(ex + 1, y - 4, 3, 1, c);
      p.rect(ex + 4, y - 3, 1, 2, c);
    } else if (mood === 'full') p.rect(ex, y - 3, 5, 2, c);
    else p.rect(ex, y - (shut ? 2 : 5), 4, shut ? 1 : 5, c);
  }
  if (mood === 'sick' || mood === 'full')
    for (let k = 0; k < 4; k++) p.rect(x - 6 + k * 3, y + 4 - (k % 2), 3, 1, c);
  else {
    p.rect(x - 4, y + 4, 8, 1, c);
    p.rect(x - 5, y + 3, 1, 1, c);
    p.rect(x + 4, y + 3, 1, 1, c);
    if (mood === 'glad') p.rect(x - 3, y + 5, 6, 1, c);
  }
}

/* --- typo: a typewriter for more than one. --------------------------------- */

/** The typewriter without its carriage, standing on 0. */
export const typewriter = art(244, 136, 122, 135, (p) => {
  const { teal, steel, brass, slate, red } = ramps;
  for (const x of [22, 200]) mould(p, slab(x, 126, 22, 9, 3), slate, 4);
  // The spools of its ribbon look out over the top.
  for (const x of [62, 182]) {
    mould(p, oval(x, 18, 17, 15), slate, 5);
    mould(p, oval(x, 18, 12, 11), red, 5);
    mould(p, oval(x, 18, 5, 4.5), brass, 4);
  }
  mould(
    p,
    outline([
      [12, 130],
      [232, 130],
      [240, 118],
      [224, 70],
      [212, 32],
      [198, 20],
      [168, 26],
      [76, 26],
      [46, 20],
      [32, 32],
      [20, 70],
      [4, 118],
    ]),
    teal,
    9
  );
  // Where the hammers lie, in a fan.
  mould(p, oval(122, 58, 64, 27), brass, 4);
  p.ellipse(122, 58, 59, 23, K);
  p.ellipse(122, 60, 57, 20, '#22192e');
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.165;
    const [x, y] = [122 + Math.sin(a) * 53, 70 - Math.cos(a) * 26];
    p.line(122 + Math.sin(a) * 16, 76, x, y, K, 3);
    p.line(122 + Math.sin(a) * 16, 76, x, y, i % 2 ? steel[2] : steel[3], 1);
    p.rect(x - 1, y - 1, 3, 4, steel[1]);
  }
  mould(p, slab(80, 67, 84, 14, 5), brass, 4);
  for (const x of [85, 156]) rivet(p, x, 73, steel);
  p.text('uottatype', 122, 68, ramps.brass[5], { align: 'center' });
  // What the keys stand in.
  mould(p, slab(8, 98, 228, 30, 8), slate, 5);
  p.round(13, 103, 218, 20, 5, '#1c1528');
  for (const x of [32, 208]) rivet(p, x, 86, brass);
});
/** The roller with its knobs; paper comes out behind it. */
export const carriage = art(196, 26, 98, 13, (p) => {
  const { slate, brass, steel } = ramps;
  mould(p, slab(8, 7, 180, 12, 3), steel, 4);
  mould(p, slab(16, 4, 164, 16, 6), slate, 8);
  for (const x of [2, 180]) {
    mould(p, slab(x, 2, 14, 21, 4), brass, 5);
    for (let y = 6; y < 20; y += 3) p.rect(x + 2, y, 10, 1, brass[4]);
  }
  for (const x of [54, 140]) mould(p, slab(x, 0, 5, 14, 2), steel, 3);
});
/** The lever that moves it on, turning around its lower end. */
export const crank = art(28, 34, 5, 29, (p) => {
  mould(p, limb([5, 29], [20, 9], 2.4), ramps.steel, 3);
  mould(p, oval(22, 7, 5), ramps.red, 5);
});
/** One of its hammers; `strike` swings it up from the middle of the fan. */
export const hammer = art(9, 46, 4.5, 45, (p) => {
  p.rect(3, 6, 3, 40, K);
  p.rect(4, 6, 1, 39, ramps.steel[1]);
  mould(p, slab(1, 1, 7, 8, 2), ramps.steel, 3);
});
export const page = art(124, 104, 62, 104, (p) => {
  mould(p, slab(1, 1, 122, 110, 3), ramps.cream, 3, K, 0.6);
  for (let y = 14; y < 104; y += 16) p.rect(8, y, 108, 1, '#d8c8ac');
  p.rect(16, 3, 1, 101, '#f0a8a0');
});
/** A key as wide as a hero; he stands on 0. */
const key = (ramp: Ramp) =>
  art(28, 30, 14, 2, (p) => {
    p.rect(11, 22, 6, 8, K);
    p.rect(12, 22, 4, 8, ramps.steel[3]);
    mould(p, slab(1, 1, 26, 24, 5), ramp, 5, K, -0.4);
    mould(p, slab(4, 3, 20, 17, 4), ramp, 3, null, 0.7);
  });
export const keys = {
  /** Nothing on it yet. */
  blank: key(ramps.slate),
  fine: key(ramps.cream),
  wrong: key(ramps.red),
  fixed: key(ramps.green),
};
/** The mouse pointers they fly on, pointing down; the tip is at 0. */
const arrows = [ramps.pink, ramps.blue].map((ramp) =>
  art(26, 32, 3, 30, (p) => {
    mould(
      p,
      outline([
        [3, 30],
        [3, 5],
        [9, 11],
        [13, 2],
        [19, 5],
        [15, 13],
        [24, 14],
      ]),
      ramp,
      5
    );
  })
);
/** Somebody who types along, on a pointer whose tip is at (x, y). */
export function drawWriter(
  p: Pen,
  who: number,
  x: number,
  y: number,
  turn: number,
  t: number
) {
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(turn);
  arrows[who](p, 0, 0);
  drawVisitor(p, 11, -17, who ? 2 : 1, Math.sin(t / 9) * 0.8 + 1.6);
  p.g.restore();
}

/* --- mound: moles on night shift, who pass messages on. -------------------- */

const heap = outline([
  [2, 22],
  [6, 13],
  [12, 7],
  [20, 4],
  [30, 4],
  [38, 7],
  [44, 13],
  [48, 22],
]);
const earth: Ramp = [
  '#d8a878',
  '#a87850',
  '#80553c',
  '#5f3e34',
  '#442b2c',
  '#2e1d24',
];
const clods = (p: Pen) => {
  for (const [x, y, w] of [
    [9, 16, 3],
    [15, 18, 4],
    [34, 17, 4],
    [40, 15, 2],
    [25, 19, 3],
  ]) {
    p.rect(x, y, w, 2, earth[4]);
    p.rect(x, y, w - 1, 1, earth[0]);
  }
};
/** A mole's mound with its hole; the mole comes up between it and the lip. */
export const mole = {
  mound: art(50, 24, 25, 20, (p) => {
    mould(p, heap, earth, 7);
    p.ellipse(25, 8, 14, 5, K);
    p.ellipse(25, 9, 12, 3, '#1c1020');
    clods(p);
  }),
  /** The near side of the hole, in front of the mole. */
  lip: art(50, 24, 25, 20, (p) => {
    const low = without(heap, oval(25, 7, 14, 5), slab(0, 0, 50, 8, 0));
    mould(p, low, earth, 6);
    clods(p);
    for (const [x, h] of [
      [4, 4],
      [6, 6],
      [8, 3],
      [42, 4],
      [44, 6],
      [47, 3],
    ]) {
      p.rect(x, 22 - h, 1, h, '#8fd06a');
      p.rect(x + 1, 23 - h, 1, h - 1, '#3c8c44');
    }
  }),
  body: art(34, 44, 17, 34, (p) => {
    const { fur, cream, pink, steel, slate } = ramps;
    // An antenna on the headset.
    p.rect(26, 0, 2, 14, K);
    p.rect(26, 1, 1, 12, steel[1]);
    mould(p, both(oval(17, 20, 11, 11), slab(6, 20, 22, 24, 6)), fur, 7);
    mould(p, oval(17, 36, 7, 9), cream, 6, null);
    // The band of the headset over its head, and an ear cup.
    mould(
      p,
      without(
        oval(17, 19, 13, 13),
        oval(17, 20, 10.5, 10.5),
        slab(0, 19, 34, 20, 0)
      ),
      slate,
      3
    );
    for (const x of [2, 24]) mould(p, slab(x, 15, 8, 11, 4), ramps.orange, 4);
    // A long nose with whiskers.
    mould(p, oval(17, 25, 6.5, 4.5), cream, 4);
    mould(p, oval(17, 23, 3.5, 2.5), pink, 3);
    p.rect(14, 28, 7, 1, fur[4]);
  }),
  paw: art(11, 11, 5.5, 5.5, (p) => {
    mould(p, oval(5.5, 5.5, 4.5, 4), ramps.pink, 4);
    for (const x of [3, 5, 7]) p.rect(x, 8, 1, 2, ramps.pink[4]);
  }),
};
/** Up to the shoulder, turning around it. */
export const sleeve = art(8, 18, 4, 3, (p) =>
  mould(p, limb([4, 4], [4, 14], 3), ramps.fur, 4)
);
/** A message: a letter with a seal. */
export const letter = art(24, 18, 12, 9, (p) => {
  const { cream, red } = ramps;
  mould(p, slab(1, 1, 22, 16, 2), cream, 3);
  for (let k = 0; k < 10; k++)
    for (const x of [2 + k, 21 - k]) p.rect(x, 2 + k * 0.75, 1, 2, cream[3]);
  for (let k = 0; k < 7; k++)
    for (const x of [2 + k, 21 - k]) p.rect(x, 15 - k * 0.8, 1, 1, cream[3]);
  mould(p, oval(12, 10, 3.6), red, 3);
});
/** Where they all go: a letter box with a flag and an open door. */
export const postbox = art(40, 52, 20, 50, (p) => {
  const { wood, blue, brass, red } = ramps;
  mould(p, slab(16, 26, 8, 25, 2), wood, 4);
  mould(p, both(slab(3, 12, 34, 19, 3), oval(20, 13, 17, 11)), blue, 8);
  p.ellipse(14, 17, 9, 10, K);
  p.ellipse(14, 18, 8, 9, '#141830');
  mould(p, slab(3, 28, 34, 4, 1), blue, 2, K, -1);
  p.rect(31, 4, 2, 14, K);
  p.rect(31, 4, 1, 13, brass[1]);
  mould(p, slab(31, 2, 8, 7, 1), red, 3);
});
/** A strip of the sky, 8 wide and 200 high. */
const heaven = (tones: Ramp) =>
  art(8, 200, 0, 0, (p) =>
    dots(p, 0, 0, 8, 200, (x, y) => {
      const at = (y / 200) * 5.4 + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.9;
      return tones[Math.max(0, Math.min(5, Math.floor(at)))];
    })
  );
export const nightSky = heaven([
  '#141432',
  '#1a1b42',
  '#232656',
  '#30346c',
  '#42487e',
  '#585c90',
]);
export const moon = art(44, 44, 22, 22, (p) => {
  mould(
    p,
    oval(22, 22, 19),
    ['#fffbe8', '#fff2cc', '#f4dfae', '#dcbf8e', '#b8987a', '#94786e'],
    14,
    null,
    0.5
  );
  for (const [x, y, r] of [
    [15, 17, 4],
    [27, 26, 5],
    [28, 13, 2.5],
    [16, 30, 2.5],
  ]) {
    p.ellipse(x, y, r, r * 0.85, '#dcbf8e');
    p.ellipse(x + 1, y + 1, r - 1, r * 0.85 - 1, '#eed6a4');
  }
});
/** How wide a piece of a hill is; its ends fit together. */
export const HILL = 192;
const TURN = Math.PI * 2;
/** Three rows of grass, from the far one to the near one. */
export const hills = (
  [
    ['#7a9cb0', '#4a6f92', '#3a587e', '#304a6e', '#283e60'],
    ['#88bc88', '#4a8a6c', '#38705e', '#2c5a54', '#24484a'],
    ['#a4e06e', '#5aa64c', '#458a44', '#356e40', '#28563a'],
  ] as const
).map((tones, row) =>
  art(HILL, 170, 0, 20, (p) => {
    const tops = Array.from({ length: HILL }, (_, x) => {
      const u = (x / HILL) * TURN;
      return Math.round(
        20 + Math.sin(u + row * 2) * 4 + Math.sin(u * 3 + row) * 2
      );
    });
    dots(p, 0, 0, HILL, 170, (x, y) => {
      if (y < tops[x]) return;
      const deep =
        (y - tops[x]) / 30 + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.8;
      return tones[Math.max(1, Math.min(4, Math.ceil(deep)))];
    });
    for (const [x, top] of tops.entries()) {
      const blade = Math.floor(hash(x, row, 4) * 4);
      p.rect(x, top - 1 - blade, 1, 3 + blade, K);
      p.rect(
        x,
        top - blade,
        1,
        3 + blade,
        tones[hash(x, row, 6) > 0.5 ? 0 : 1]
      );
    }
    // Tufts, stones and flowers.
    for (let i = 0; i < 22; i++) {
      const x = 4 + Math.floor(hash(i, row, 9) * (HILL - 10));
      const y = 32 + Math.floor(hash(i, row, 11) * 50);
      const kind = hash(i, row, 13);
      if (kind < 0.6) {
        p.rect(x, y, 1, 3, tones[0]);
        p.rect(x + 2, y - 1, 1, 4, tones[0]);
        p.rect(x + 4, y + 1, 1, 2, tones[0]);
      } else if (kind < 0.8) {
        p.rect(x, y, 5, 3, K);
        p.rect(x + 1, y, 3, 2, tones[0]);
      } else {
        p.rect(x, y, 3, 1, '#ffd0e0');
        p.rect(x + 1, y - 1, 1, 3, '#ffd0e0');
        p.rect(x + 1, y, 1, 1, '#ffc93d');
      }
    }
  })
);
export const spark = art(7, 7, 3.5, 3.5, (p) => {
  p.rect(3, 0, 1, 7, '#fff4c0');
  p.rect(0, 3, 7, 1, '#fff4c0');
  p.rect(2, 2, 3, 3, '#ffffff');
});
/** The key that throws there, on a chip. */
export const keyChips = [-Math.PI / 2, 0, Math.PI / 2].map((turn) =>
  art(16, 16, 8, 8, (p) => {
    mould(p, slab(1, 1, 14, 14, 4), ramps.cream, 3);
    // A small arrow, pixel by pixel around the middle.
    for (let i = -3; i <= 3; i++)
      for (let k = -3; k <= 3; k++) {
        const on =
          (Math.abs(k) <= 0 && i <= 0) || (i >= 0 && Math.abs(k) <= 3 - i);
        if (!on) continue;
        const [x, y] = [
          Math.round(i * Math.cos(turn) - k * Math.sin(turn)),
          Math.round(i * Math.sin(turn) + k * Math.cos(turn)),
        ];
        p.rect(7 + x, 7 + y, 2, 2, K);
      }
  })
);

/* --- photo: a camera on its legs, and what gets thrown past it. ----------- */

/** Seen from the side, looking right; it turns around the head of its legs. */
export const bigCamera = art(76, 50, 26, 34, (p) => {
  const { slate, steel, orange, brass, blue } = ramps;
  // The bowl of the flash, with its bulb.
  mould(p, slab(16, 6, 7, 10, 1), steel, 3);
  mould(p, oval(22, 8, 8, 7.5), steel, 6);
  p.ellipse(25, 8, 4, 5.5, K);
  p.ellipse(25, 8, 3, 4.5, '#fff0b8');
  p.rect(25, 5, 1, 3, '#ffffff');
  // A finder and the knob that winds the film.
  mould(p, slab(33, 9, 12, 8, 2), slate, 3);
  mould(p, slab(6, 11, 9, 6, 2), brass, 3);
  // The lens: three rings, each wider, and glass that bulges out.
  mould(p, oval(68, 28, 5, 11), blue, 6);
  p.rect(69, 21, 2, 4, '#ffffff');
  mould(p, slab(46, 18, 10, 20, 2), slate, 7);
  mould(p, slab(54, 15, 8, 26, 2), steel, 9);
  mould(p, slab(61, 13, 7, 30, 3), slate, 9);
  for (let y = 17; y < 40; y += 3) p.rect(56, y, 4, 1, steel[4]);
  // Its body: leather below, metal above.
  mould(p, slab(2, 14, 46, 29, 6), steel, 6);
  mould(p, slab(2, 22, 46, 15, 1), orange, 3);
  for (let i = 0; i < 44; i++) {
    const [x, y] = [4 + ((i * 13) % 42), 24 + ((i * 5) % 11)];
    p.rect(x, y, 1, 1, orange[i % 3 ? 3 : 1]);
  }
  mould(p, slab(7, 20, 11, 19, 4), slate, 4);
  for (let y = 24; y < 37; y += 3) p.rect(9, y, 7, 1, slate[4]);
  rivet(p, 42, 17, brass);
  rivet(p, 42, 38, brass);
  p.disc(34, 18, 2, K);
  p.rect(33, 17, 2, 2, '#ff5a4c');
});
/** Its legs, standing on 0. */
export const tripod = art(60, 46, 30, 45, (p) => {
  const { wood, brass, steel } = ramps;
  mould(p, limb([30, 8], [30, 38], 2.5, 2), wood, 3);
  for (const side of [-1, 1]) {
    mould(p, limb([30 + side * 3, 8], [30 + side * 22, 41], 3.4, 2.6), wood, 3);
    mould(p, limb([30 + side * 14, 27], [30 + side * 17, 32], 3.8), brass, 3);
    mould(p, slab(30 + side * 23 - 4, 40, 8, 5, 2), steel, 3);
  }
  mould(p, slab(22, 2, 16, 10, 3), brass, 4);
});
const served = (draw: (p: Pen) => void) =>
  art(44, 38, 22, 20, (p) => {
    mould(p, oval(22, 31, 20, 5), ramps.steel, 4);
    p.ellipse(22, 30, 15, 2.6, '#dfe6f2');
    draw(p);
  });
const sesame = (p: Pen, spots: readonly Point[]) => {
  for (const [x, y] of spots) {
    p.rect(x, y, 2, 1, '#fff4dc');
    p.rect(x, y + 1, 2, 1, ramps.brass[3]);
  }
};
export const dishes = [
  {
    of: 'bun, beef, cheese',
    draw: served((p) => {
      const { brass, green, red, wood } = ramps;
      mould(p, slab(6, 23, 32, 8, 4), brass, 4);
      mould(p, slab(5, 18, 34, 7, 3), wood, 4, K, -1);
      p.poly(
        [
          [8, 17],
          [36, 17],
          [32, 21],
          [26, 18],
          [20, 23],
          [14, 18],
        ],
        '#ffc93d'
      );
      mould(p, slab(4, 14, 36, 4, 2), green, 2);
      mould(p, slab(8, 12, 28, 3, 1), red, 2);
      mould(p, without(oval(22, 13, 17, 12), slab(0, 13, 44, 20, 0)), brass, 8);
      sesame(p, [
        [13, 7],
        [19, 4],
        [26, 6],
        [22, 9],
        [31, 9],
      ]);
    }),
  },
  {
    of: 'dough, tomato, cheese',
    draw: served((p) => {
      const { brass, red, wood, green } = ramps;
      mould(
        p,
        outline([
          [5, 9],
          [39, 9],
          [23, 32],
          [20, 32],
        ]),
        brass,
        4,
        K,
        0.5
      );
      // Cheese that runs over its edge.
      for (const [x, y] of [
        [13, 20],
        [30, 19],
      ])
        mould(p, slab(x, y - 3, 4, 8, 2), brass, 2, null, 0.6);
      mould(p, slab(2, 3, 40, 9, 4), wood, 5, K, 0.8);
      for (const [x, y] of [
        [14, 15],
        [28, 15],
        [21, 22],
      ])
        mould(p, oval(x, y, 3.8, 3.4), red, 3);
      for (const [x, y] of [
        [20, 14],
        [25, 20],
        [17, 19],
      ])
        p.rect(x, y, 3, 2, green[2]);
    }),
  },
  {
    of: 'rice, salmon, nori',
    draw: served((p) => {
      const { steel, orange, green, teal } = ramps;
      for (const x of [2, 23]) {
        mould(p, slab(x, 14, 19, 16, 5), steel, 5, K, 0.4);
        for (const [dx, dy] of [
          [3, 9],
          [13, 11],
          [5, 13],
        ])
          p.rect(x + dx, 14 + dy, 3, 1, steel[2]);
        mould(p, slab(x - 1, 8, 21, 10, 5), orange, 5, K, 0.4);
        for (const k of [3, 14]) p.line(x + k, 16, x + k + 3, 10, '#ffe6d0');
        mould(p, slab(x + 7, 8, 5, 22, 1), teal, 3, K, -2);
      }
      mould(p, oval(22, 7, 4, 3), green, 3);
    }),
  },
  {
    of: 'flour, eggs, syrup',
    draw: served((p) => {
      const { brass, wood, cream } = ramps;
      for (const [x, y] of [
        [4, 23],
        [6, 17],
        [4, 11],
      ])
        mould(p, slab(x, y, 35, 8, 4), brass, 4, K, 0.2);
      // Syrup over the edge, and butter.
      mould(
        p,
        both(
          slab(8, 9, 27, 5, 2),
          slab(11, 10, 4, 12, 2),
          slab(28, 10, 4, 16, 2),
          slab(20, 10, 3, 8, 1)
        ),
        wood,
        3,
        null,
        -0.6
      );
      mould(p, slab(15, 3, 13, 8, 2), cream, 3);
      p.rect(17, 5, 7, 1, '#ffe08a');
    }),
  },
  {
    of: 'noodles, egg, broth',
    draw: served((p) => {
      const { red, brass, steel, green } = ramps;
      p.line(34, 14, 42, 1, K, 4);
      p.line(38, 15, 45, 4, K, 4);
      p.line(34, 14, 42, 1, ramps.wood[1], 2);
      p.line(38, 15, 45, 4, ramps.wood[1], 2);
      mould(p, oval(22, 14, 19, 7), brass, 4);
      for (let k = 0; k < 6; k++)
        p.line(8 + k * 4, 12 + (k % 2), 13 + k * 4, 17, brass[k % 2 ? 0 : 3]);
      mould(p, oval(15, 12, 6, 4), steel, 3);
      p.ellipse(15, 12, 2.6, 2, '#ff9a3c');
      for (const x of [25, 29]) p.rect(x, 10, 4, 2, green[1]);
      mould(
        p,
        {
          x: 2,
          y: 14,
          w: 40,
          h: 18,
          has: (x, y) =>
            y > 15 + Math.sqrt(Math.max(0, 1 - ((x - 22) / 20) ** 2)) * 4 &&
            ((x - 22) / 19.5) ** 2 + ((y - 14) / 17) ** 2 < 1,
        },
        red,
        7
      );
      for (let x = 7; x < 38; x += 6) p.rect(x, 24, 3, 2, '#fff4dc');
    }),
  },
];
/** What is no dish at all. */
export const others = [
  {
    name: 'a boot',
    draw: art(44, 38, 22, 20, (p) => {
      const { wood, slate, brass } = ramps;
      mould(
        p,
        both(slab(9, 3, 16, 26, 3), slab(9, 17, 29, 14, 7)),
        wood,
        6,
        K,
        -0.3
      );
      mould(p, slab(8, 29, 31, 5, 2), slate, 3);
      mould(p, slab(7, 1, 20, 6, 2), wood, 3, K, 0.8);
      for (const y of [10, 14, 18]) {
        p.rect(20, y, 7, 1, '#fff4dc');
        p.rect(19, y, 2, 2, brass[1]);
      }
    }),
  },
  {
    name: 'a duck',
    draw: art(44, 38, 22, 20, (p) => {
      const { brass, orange } = ramps;
      mould(
        p,
        both(
          oval(19, 25, 15, 10),
          outline([
            [2, 13],
            [14, 20],
            [8, 28],
          ])
        ),
        brass,
        8,
        K,
        0.7
      );
      mould(p, oval(18, 25, 8, 5), brass, 4, ramps.brass[3], 0.4);
      mould(p, slab(33, 11, 10, 6, 3), orange, 3);
      mould(p, oval(28, 12, 9), brass, 7, K, 0.7);
      p.rect(30, 8, 3, 4, K);
      p.rect(30, 8, 1, 2, '#ffffff');
    }),
  },
  {
    name: 'a cactus',
    draw: art(44, 38, 22, 20, (p) => {
      const { green, orange, pink } = ramps;
      mould(
        p,
        both(limb([8, 12], [8, 18], 3.6), limb([8, 18], [18, 20], 3.4)),
        green,
        4
      );
      mould(
        p,
        both(limb([36, 8], [36, 15], 3.6), limb([36, 15], [26, 17], 3.4)),
        green,
        4
      );
      mould(p, slab(14, 3, 16, 26, 8), green, 7);
      for (const [x, y] of [
        [18, 8],
        [25, 11],
        [19, 15],
        [25, 19],
        [35, 10],
        [8, 14],
      ]) {
        p.rect(x - 1, y, 3, 1, '#f4ffd8');
        p.rect(x, y - 1, 1, 3, '#f4ffd8');
      }
      mould(p, oval(22, 3.5, 4, 2.8), pink, 3);
      mould(
        p,
        outline([
          [10, 25],
          [34, 25],
          [31, 36],
          [13, 36],
        ]),
        orange,
        4
      );
      mould(p, slab(8, 23, 28, 5, 2), orange, 3);
    }),
  },
];
/** A frying pan in the fist of whoever throws; it turns around the wrist. */
export const pan = art(84, 34, 14, 18, (p) => {
  const { slate, steel, wood } = ramps;
  mould(p, limb([14, 18], [44, 18], 3.4, 2.6), wood, 3);
  mould(
    p,
    outline([
      [40, 12],
      [82, 12],
      [76, 25],
      [47, 25],
    ]),
    slate,
    6
  );
  mould(p, slab(39, 10, 44, 5, 2), steel, 3, K, -1.4);
  mould(p, both(oval(12, 18, 10, 9), slab(0, 11, 9, 14, 2)), ramps.cream, 6);
  for (const y of [14, 18, 22]) p.rect(15, y, 6, 1, ramps.cream[4]);
  mould(p, slab(0, 8, 6, 20, 1), ramps.blue, 3);
});
/** A picture that has just come out; what is on it gets drawn in it. */
export const polaroid = art(34, 38, 17, 4, (p) => {
  mould(p, slab(1, 1, 32, 36, 2), ramps.cream, 3);
  p.rect(4, 4, 26, 23, K);
  for (let y = 5; y < 26; y++)
    for (let x = 5; x < 29; x++)
      p.rect(
        x,
        y,
        1,
        1,
        (y - 5) / 21 + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.7 > 0.55
          ? '#4c8ea8'
          : '#8fd0d8'
      );
  p.rect(8, 30, 14, 1, ramps.cream[3]);
  p.rect(8, 33, 10, 1, ramps.cream[3]);
});
/** A clothes line right across, and a peg for it. */
export const line = art(290, 16, 145, 1, (p) => {
  for (let x = 0; x < 290; x++) {
    const y = Math.round(1 + (1 - ((x - 145) / 145) ** 2) * 11);
    p.rect(x, y - 1, 1, 3, K);
    p.rect(x, y, 1, 1, x % 5 < 3 ? '#e8d2a0' : '#b89868');
  }
});
export const peg = art(7, 12, 3.5, 4, (p) => {
  mould(p, slab(1, 0.5, 5, 11, 1), ramps.wood, 2, K, 0.6);
  p.rect(1, 4, 5, 1, ramps.steel[1]);
});
/** A corner of what the camera sees. */
export const corner = art(14, 14, 2, 2, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, '#ffffff'],
  ] as const) {
    p.rect(2 - grow, 2 - grow, 11 + grow, 2 + grow * 2, c);
    p.rect(2 - grow, 2 - grow, 2 + grow * 2, 11 + grow, c);
  }
});
/** The burst of a flash. */
export const burst = art(46, 46, 23, 23, (p) => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TURN;
    const far = i % 2 ? 14 : 22;
    p.line(
      23,
      23,
      23 + Math.cos(a) * far,
      23 + Math.sin(a) * far,
      '#fff0a0',
      3
    );
  }
  p.disc(23, 23, 11, '#fff8d0');
  p.disc(23, 23, 8, '#ffffff');
});
export const shard = figure(['..aa', '.aab', 'aabb', '.bb.'], {
  a: '#f4f8ff',
  b: '#a8b4cc',
});

/* --- nearby: a town on a map, and somebody who looks for places. ---------- */

/** Lots of the town, and how far apart they are. */
export const TOWN = { cols: 6, rows: 3, wide: 40, high: 43 };
/** The whole map on its rollers; the first lot starts at 0. */
export const townMap = art(276, 178, 18, 28, (p) => {
  const { wood, brass, cream } = ramps;
  mould(p, slab(8, 18, 260, 148, 2), cream, 4);
  // Streets between the lots, with a kerb and a line down the middle.
  p.rect(16, 26, 244, 132, '#6f9a68');
  p.rect(17, 27, 242, 130, '#e6d3a6');
  for (let r = 0; r < TOWN.rows; r++)
    for (let c = 0; c < TOWN.cols; c++) {
      const [x, y] = [21 + c * TOWN.wide, 30 + r * TOWN.high];
      p.round(x - 1, y, 34, 38, 4, '#a58f68');
      p.round(x - 1, y - 1, 34, 37, 4, '#f8eccb');
      dots(p, x, y, 32, 34, (dx, dy) => {
        const nook = Math.min(dx, 31 - dx) + Math.min(dy, 33 - dy);
        if (nook < 2) return;
        const v =
          hash(dx >> 1, dy >> 1, r * 9 + c) * 0.9 +
          (dy / 34) * 0.9 +
          (BAYER[(dy % 4) * 4 + (dx % 4)] - 0.5) * 0.5;
        return v < 0.45 ? '#b4dc7c' : v < 1.25 ? '#94c866' : '#7ab458';
      });
      for (let i = 0; i < 4; i++) {
        const fx = x + 4 + Math.floor(hash(i, c, r + 40) * 24);
        const fy = y + 5 + Math.floor(hash(i, c, r + 50) * 24);
        p.rect(fx, fy, 1, 2, '#4f8c3a');
        p.rect(fx + 2, fy, 1, 2, '#4f8c3a');
        if (i < 2) p.rect(fx, fy - 1, 2, 2, i ? '#fff4dc' : '#ff9ab0');
      }
    }
  for (let c = 1; c < TOWN.cols; c++)
    for (let y = 32; y < 154; y += 7)
      p.rect(18 + c * TOWN.wide, y, 1, 3, '#c0a878');
  for (let r = 1; r < TOWN.rows; r++)
    for (let x = 22; x < 256; x += 7)
      p.rect(x, 26 + r * TOWN.high, 3, 1, '#c0a878');
  // Where it has been folded.
  for (const x of [98, 178]) {
    p.rect(x, 20, 1, 144, 'rgba(90,60,40,0.22)');
    p.rect(x + 1, 20, 1, 144, 'rgba(255,255,255,0.35)');
  }
  // The rollers it hangs on and is held down with.
  for (const y of [6, 160]) {
    mould(p, slab(6, y, 264, 13, 5), wood, 6);
    for (const x of [1, 261]) {
      mould(p, slab(x, y - 3, 14, 18, 5), brass, 6);
      p.rect(x + 3, y + 2, 8, 1, brass[4]);
      p.rect(x + 3, y + 8, 8, 1, brass[4]);
    }
  }
});
const roof = (
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: Ramp
) => {
  mould(
    p,
    outline([
      [x + 5, y],
      [x + w - 5, y],
      [x + w, y + h],
      [x, y + h],
    ]),
    ramp,
    4
  );
  for (let k = 3; k < h - 1; k += 3)
    for (let i = 0; i < w - 6; i += 5)
      p.rect(x + 3 + i + ((k / 3) % 2) * 2, y + k, 3, 1, ramp[3]);
};
const pane = (p: Pen, x: number, y: number, w = 5, h = 6) => {
  p.rect(x - 1, y - 1, w + 2, h + 2, K);
  p.rect(x, y, w, h, '#8fdcf4');
  p.rect(x, y, w, 1, '#e8fbff');
  p.rect(x + Math.floor(w / 2), y, 1, h, '#3f7aa0');
};
const hut = (tones: Ramp, chimney: number) =>
  art(32, 34, 16, 32, (p) => {
    const { cream, wood, red } = ramps;
    mould(p, slab(chimney, 1, 6, 12, 1), red, 2, K, -0.5);
    mould(p, slab(4, 14, 24, 19, 1), cream, 3);
    roof(p, 1, 5, 30, 13, tones);
    pane(p, 7, 21);
    mould(p, slab(17, 20, 8, 13, 2), wood, 3);
    p.rect(22, 27, 1, 1, ramps.brass[0]);
  });
/** What stands in the town already, in the middle of its lot at the foot. */
export const homes = [
  hut(ramps.red, 21),
  hut(ramps.blue, 5),
  hut(ramps.violet, 20),
  // Two trees.
  art(34, 36, 17, 34, (p) => {
    const { wood, green, teal } = ramps;
    for (const [x, y, r, tone] of [
      [10, 13, 9, green],
      [24, 17, 8, teal],
    ] as const) {
      mould(p, slab(x - 2, y + 4, 5, 15, 1), wood, 3);
      mould(p, both(oval(x, y, r, r + 1), oval(x + 3, y + 4, r - 2)), tone, 7);
      for (const [dx, dy] of [
        [-4, -3],
        [1, -5],
        [-1, 2],
      ])
        p.rect(x + dx, y + dy, 2, 1, tone[0]);
    }
  }),
  // A pond with a duck on it.
  art(34, 28, 17, 26, (p) => {
    mould(p, oval(17, 16, 15, 10), ramps.cream, 3);
    mould(p, oval(17, 16, 12.5, 7.5), ramps.blue, 4, ramps.blue[4]);
    p.rect(9, 14, 6, 1, '#d8f0ff');
    p.rect(18, 20, 7, 1, '#d8f0ff');
    mould(
      p,
      both(oval(20, 14, 4.5, 3), oval(23, 10, 2.8)),
      ramps.brass,
      3,
      K,
      1
    );
    p.rect(25, 10, 3, 2, ramps.orange[2]);
    p.rect(23, 9, 1, 1, K);
  }),
];
/** What there is to find, each on the foot of its lot. */
export const places = [
  {
    name: 'a library',
    draw: art(42, 46, 21, 44, (p) => {
      const { cream, brass, red } = ramps;
      mould(p, slab(1, 38, 40, 7, 1), cream, 2);
      mould(p, slab(4, 19, 34, 20, 1), cream, 3, K, -1.2);
      mould(p, slab(17, 25, 8, 14, 2), red, 3);
      for (const x of [5, 12, 26, 33])
        mould(p, slab(x, 18, 5, 21, 1), cream, 3, K, 0.5);
      mould(
        p,
        outline([
          [21, 2],
          [41, 17],
          [1, 17],
        ]),
        cream,
        3,
        K,
        0.3
      );
      // An open book over the door.
      p.poly(
        [
          [14, 9],
          [21, 11],
          [28, 9],
          [28, 15],
          [21, 16],
          [14, 15],
        ],
        red[2]
      );
      p.rect(16, 11, 4, 3, '#ffffff');
      p.rect(22, 11, 4, 3, '#ffffff');
      p.rect(0, 17, 42, 1, brass[3]);
    }),
  },
  {
    name: 'a bakery',
    draw: art(42, 46, 21, 44, (p) => {
      const { orange, pink, brass, wood, cream } = ramps;
      mould(p, slab(3, 14, 36, 31, 2), orange, 4, K, 0.4);
      mould(p, slab(22, 28, 12, 17, 2), wood, 3);
      pane(p, 8, 31, 9, 8);
      for (let k = 0; k < 6; k++)
        mould(
          p,
          slab(1 + k * 6.7, 20, 6.7, 9, 3),
          k % 2 ? cream : pink,
          3,
          null
        );
      p.rect(1, 19, 40, 2, K);
      // A loaf as big as the roof.
      mould(p, oval(21, 9, 17, 8), brass, 7, K, -0.4);
      for (const x of [11, 19, 27]) p.line(x, 11, x + 4, 5, '#fff0c0', 2);
    }),
  },
  {
    name: 'a museum',
    draw: art(42, 48, 21, 46, (p) => {
      const { teal, cream, brass, violet } = ramps;
      p.rect(20, 0, 2, 9, K);
      p.rect(22, 1, 7, 4, ramps.red[2]);
      mould(p, without(oval(21, 22, 15, 15), slab(0, 22, 42, 20, 0)), teal, 8);
      mould(p, slab(3, 21, 36, 6, 1), cream, 2);
      mould(p, slab(5, 27, 32, 17, 1), cream, 3, K, -0.8);
      for (const x of [6, 13, 24, 31])
        mould(p, slab(x, 26, 5, 18, 1), cream, 3, K, 0.4);
      mould(p, slab(18, 31, 6, 13, 2), violet, 3);
      mould(p, slab(1, 42, 40, 5, 1), brass, 2);
    }),
  },
  {
    name: 'a cafe',
    draw: art(42, 48, 21, 46, (p) => {
      const { green, wood, cream, steel } = ramps;
      mould(p, slab(4, 20, 34, 27, 2), green, 4);
      mould(p, slab(9, 32, 9, 15, 2), wood, 3);
      pane(p, 23, 33, 10, 7);
      mould(p, slab(2, 25, 38, 6, 2), cream, 3);
      for (let x = 4; x < 38; x += 8) p.rect(x, 26, 4, 4, green[2]);
      // A cup with steam on the roof.
      mould(p, without(oval(33, 13, 5.5), oval(33, 13, 2.6)), steel, 3);
      mould(p, slab(10, 7, 22, 14, 6), steel, 6, K, 0.4);
      p.rect(12, 8, 18, 2, '#6b3a20');
      for (const x of [15, 21, 27]) {
        p.rect(x, 3, 1, 3, '#ffffff');
        p.rect(x + 1, 0, 1, 3, '#ffffff');
      }
    }),
  },
  {
    name: 'a viewpoint',
    draw: art(42, 58, 21, 56, (p) => {
      const { red, cream, steel, brass } = ramps;
      mould(
        p,
        outline([
          [15, 20],
          [27, 20],
          [32, 56],
          [10, 56],
        ]),
        cream,
        6
      );
      for (const [y, a] of [
        [26, 14.5],
        [38, 16.5],
      ])
        mould(p, slab(21 - a / 2 - 1, y, a + 2, 6, 1), red, 6, null);
      mould(p, slab(10, 16, 22, 5, 2), steel, 3);
      mould(p, slab(15, 7, 12, 10, 1), brass, 4, K, 1);
      mould(
        p,
        outline([
          [21, 0],
          [30, 8],
          [12, 8],
        ]),
        red,
        4
      );
      mould(p, slab(17, 46, 8, 11, 3), ramps.wood, 3);
    }),
  },
  {
    name: 'a market',
    draw: art(44, 42, 22, 40, (p) => {
      const { wood, blue, cream, red, green, brass } = ramps;
      for (const x of [4, 36]) mould(p, slab(x, 14, 4, 27, 1), wood, 2);
      mould(p, slab(3, 28, 38, 12, 2), wood, 4);
      for (const [x, tone] of [
        [9, red],
        [16, brass],
        [23, green],
        [30, red],
      ] as const) {
        mould(p, oval(x, 26, 4), tone, 4);
        mould(p, oval(x + 4, 28, 3.6), tone, 4);
      }
      for (let k = 0; k < 7; k++)
        mould(p, slab(1 + k * 6, 3, 6, 15, 3), k % 2 ? cream : blue, 3, null);
      p.rect(1, 2, 42, 1, K);
      p.rect(0, 3, 1, 12, K);
      p.rect(43, 3, 1, 12, K);
      p.rect(6, 32, 32, 1, wood[4]);
    }),
  },
  {
    name: 'a fountain',
    draw: art(42, 44, 21, 42, (p) => {
      const { steel, blue } = ramps;
      mould(p, oval(21, 34, 19, 8), steel, 4);
      mould(p, oval(21, 32, 16, 5.5), blue, 3, blue[4]);
      mould(p, slab(18, 15, 6, 18, 2), steel, 3);
      mould(p, oval(21, 17, 10, 4), steel, 4);
      p.ellipse(21, 16, 8, 2, blue[1]);
      for (const side of [-1, 1])
        for (let k = 0; k < 12; k++) {
          const x = 21 + side * (1 + k);
          const y = 4 + ((k - 3) / 3) ** 2;
          p.rect(x, y, 1, 4, k % 3 ? '#d8f0ff' : '#ffffff');
        }
      p.rect(20, 3, 2, 12, '#ffffff');
      for (const x of [12, 28]) p.rect(x, 31, 5, 1, '#ffffff');
    }),
  },
];
/** A pin with an eye, from cold to hot; its tip is at 0. */
export const pins = [ramps.blue, ramps.violet, ramps.orange, ramps.red].map(
  (tone) =>
    art(30, 42, 15, 41, (p) => {
      mould(
        p,
        both(
          oval(15, 15, 13),
          outline([
            [3, 20],
            [27, 20],
            [15, 41],
          ])
        ),
        tone,
        9
      );
      mould(p, oval(15, 15, 8.5), ramps.steel, 7, K, 0.6);
    })
);
export const pupil = art(9, 9, 4.5, 4.5, (p) => {
  p.disc(4.5, 4.5, 4, '#2f66bc');
  p.disc(4.5, 4.5, 2.4, K);
  p.rect(2, 2, 2, 2, '#ffffff');
});
/** Seen from its right side. */
export const car = [ramps.brass, ramps.teal].map((tone) =>
  art(32, 20, 16, 18, (p) => {
    mould(p, both(slab(8, 2, 15, 10, 4), slab(1, 7, 30, 9, 4)), tone, 5);
    pane(p, 10, 5, 5, 4);
    pane(p, 17, 5, 5, 4);
    p.rect(28, 10, 3, 2, '#fff8d0');
    for (const x of [8, 24]) {
      p.disc(x, 15, 4, K);
      p.disc(x, 15, 2, ramps.steel[2]);
    }
  })
);
/** Shows how long a place is still open. */
export const watch = art(34, 42, 17, 24, (p) => {
  const { brass, cream } = ramps;
  mould(p, without(oval(17, 5, 5), oval(17, 5, 2.4)), brass, 3);
  mould(p, slab(14, 7, 6, 5, 1), brass, 2);
  mould(p, oval(17, 24, 15.5), brass, 5);
  mould(p, oval(17, 24, 11.5), cream, 4);
  for (let i = 0; i < 12; i++)
    p.rect(
      16.5 + Math.sin((i / 12) * TURN) * 9.5,
      23.5 - Math.cos((i / 12) * TURN) * 9.5,
      i % 3 ? 1 : 2,
      i % 3 ? 1 : 2,
      ramps.slate[3]
    );
});

/* --- defend: a safe that hits back, and hands that want what is in it. ---- */

const safe: Ramp = [
  '#e4f4e0',
  '#a8c8ac',
  '#729a86',
  '#4c7468',
  '#33524e',
  '#223840',
];
/** The safe, standing on 0; its face and its window are drawn over it. */
export const vault = art(112, 118, 56, 116, (p) => {
  const { brass, steel } = ramps;
  for (const x of [18, 74]) {
    mould(p, slab(x, 106, 20, 11, 3), brass, 4);
    p.rect(x + 3, 113, 14, 1, brass[4]);
  }
  // Where the gloves come out, on both sides and on top.
  mould(p, slab(1, 50, 14, 30, 4), brass, 5);
  mould(p, slab(97, 50, 14, 30, 4), brass, 5);
  mould(p, slab(41, 1, 30, 14, 4), brass, 5);
  mould(p, slab(9, 9, 94, 100, 11), safe, 8);
  mould(p, slab(15, 15, 82, 88, 8), safe, 4, safe[4], -0.5);
  for (const [x, y] of [
    [19, 19],
    [90, 19],
    [19, 96],
    [90, 96],
    [19, 58],
    [90, 58],
  ])
    rivet(p, x, y, brass);
  // The round door, on two hinges.
  for (const y of [30, 58]) mould(p, slab(16, y, 14, 9, 3), steel, 3);
  mould(p, oval(56, 48, 33), brass, 6);
  mould(p, oval(56, 48, 27), safe, 9, K, 0.4);
  for (let i = 0; i < 12; i++)
    rivet(
      p,
      55 + Math.round(Math.cos(i * 0.524 + 0.26) * 30),
      47 + Math.round(Math.sin(i * 0.524 + 0.26) * 30),
      steel
    );
  // A window onto what it keeps.
  mould(p, slab(24, 82, 64, 22, 5), brass, 4);
  p.round(28, 85, 56, 16, 3, K);
  p.round(29, 86, 54, 14, 2, '#2a1c3c');
  p.rect(29, 98, 54, 2, '#5a3a5c');
});
/** Its nose: the wheel that opens it. */
export const wheelNose = art(26, 26, 13, 13, (p) => {
  const { red, brass } = ramps;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TURN - Math.PI / 2;
    const end: Point = [13 + Math.cos(a) * 9, 13 + Math.sin(a) * 9];
    mould(p, limb([13, 13], end, 1.8), brass, 2);
    mould(p, oval(end[0], end[1], 3.6), red, 4);
  }
  mould(p, oval(13, 13, 5), brass, 5);
});
export const eyeball = art(20, 20, 10, 10, (p) =>
  mould(p, oval(10, 10, 8.5), ramps.steel, 7, K, 0.8)
);
export const brow = art(18, 9, 9, 4, (p) =>
  mould(p, slab(1, 1, 16, 6, 3), safe, 3, K, -1.6)
);
/** A boxing glove on its way to the right; the spring ends at 0. */
export const glove = art(38, 32, 6, 16, (p) => {
  const { red, cream } = ramps;
  mould(p, both(oval(22, 15, 13, 12), slab(8, 7, 16, 18, 5)), red, 9);
  mould(p, limb([14, 23], [23, 22], 4), red, 4);
  mould(p, slab(2, 5, 9, 21, 3), cream, 3);
  for (const y of [10, 15, 20]) p.rect(4, y, 5, 1, red[3]);
});
export const coil = art(8, 18, 4, 9, (p) => {
  mould(p, without(oval(4, 9, 3.4, 8), oval(4, 9, 1.2, 5)), ramps.steel, 2);
});
/** Everybody who wants something: a sleeve, and a hand that reaches right. */
const arm = (cloth: (x: number) => Ramp, skin: Ramp, cuff: Ramp) => ({
  sleeve: art(170, 22, 168, 11, (p) => {
    for (let x = 0; x < 168; x += 8)
      mould(p, slab(x, 1, 9, 20, 1), cloth(x / 8), 9, null);
    p.rect(0, 0, 170, 1, K);
    p.rect(0, 21, 170, 1, K);
  }),
  /** Fingers spread; the palm is at 0. */
  open: art(48, 44, 16, 22, (p) => {
    mould(p, limb([22, 17], [30, 5], 4.8, 4), skin, 4);
    mould(p, limb([26, 18], [42, 10], 4.8, 3.8), skin, 4);
    mould(p, limb([27, 23], [43, 22], 4.8, 3.8), skin, 4);
    mould(p, limb([25, 28], [38, 34], 4.8, 3.8), skin, 4);
    mould(p, oval(18, 22, 12, 11), skin, 8);
    mould(p, slab(1, 9, 9, 26, 3), cuff, 4);
  }),
  shut: art(48, 44, 16, 22, (p) => {
    mould(p, oval(18, 22, 12, 11), skin, 8);
    for (const y of [15, 21, 27])
      mould(p, limb([20, y], [28, y], 4, 3.6), skin, 4);
    mould(p, limb([16, 13], [27, 11], 4, 3.4), skin, 4);
    mould(p, slab(1, 9, 9, 26, 3), cuff, 4);
  }),
});
const sly: Ramp = [
  '#f0e8b8',
  '#c8c088',
  '#9a9468',
  '#706c54',
  '#4e4a44',
  '#343038',
];
export const thief = arm(
  (x) => (x % 2 ? ramps.steel : ramps.slate),
  sly,
  ramps.slate
);
export const guest = arm(() => ramps.green, ramps.cream, ramps.brass);
/** What it keeps. */
export const treasure = [
  // A cookie, a key, and a picture.
  art(16, 16, 8, 8, (p) => {
    mould(p, oval(8, 8, 6.8), ramps.brass, 5, K, -0.3);
    for (const [x, y] of [
      [5, 5],
      [9, 4],
      [10, 9],
      [6, 10],
    ])
      p.rect(x, y, 2, 2, '#5e3622');
  }),
  art(18, 16, 9, 8, (p) => {
    mould(p, both(slab(7, 6, 10, 4, 1), slab(13, 8, 3, 6, 1)), ramps.brass, 2);
    mould(p, without(oval(5, 8, 4.6), oval(5, 8, 1.6)), ramps.brass, 3);
  }),
  art(18, 16, 9, 8, (p) => {
    mould(p, slab(1, 1, 16, 14, 1), ramps.cream, 2);
    p.rect(4, 3, 10, 8, '#6fc8d2');
    p.rect(7, 4, 4, 4, '#ffd0a4');
    p.rect(6, 8, 6, 3, '#f0609a');
    p.rect(7, 3, 4, 1, '#6b3a28');
  }),
];
export const tick = figure(
  [
    '.......gg',
    '......ggg',
    'g....ggg.',
    'gg..ggg..',
    '.ggggg...',
    '..ggg....',
    '...g.....',
  ],
  { g: '#8ff08a' }
);

/* --- tune: a radio telescope in the desert, and what flies over it. ------- */

export const eveningSky = heaven([
  '#191238',
  '#2a1a50',
  '#472668',
  '#733672',
  '#ac5070',
  '#e88a6c',
]);
/** Flat mountains far away, and sand in front; both can go on for ever. */
export const desert = [
  art(HILL, 80, 0, 40, (p) => {
    const tones = ['#c86a74', '#8c4470', '#6e3666', '#572c5a'];
    const tops: readonly (readonly [number, number, number])[] = [
      [6, 46, 26],
      [38, 30, 14],
      [86, 26, 34],
      [120, 52, 18],
      [156, 24, 8],
    ];
    const edge = Array.from({ length: HILL }, (_, x) => {
      let top = 38;
      for (const [from, wide, high] of tops) {
        const off = Math.max(from - x, x - from - wide, 0);
        top = Math.min(
          top,
          40 - high + off * 3 + (hash(x >> 2, 1) > 0.7 ? 1 : 0)
        );
      }
      return top;
    });
    dots(p, 0, 0, HILL, 80, (x, y) => {
      if (y < edge[x]) return y === edge[x] - 1 ? K : null;
      if (y === edge[x]) return tones[0];
      const layer = Math.floor((y + Math.sin(x / 9) * 1.4) / 5) % 3;
      const v = hash(x >> 1, y, 3) > 0.86 ? 1 : 0;
      return tones[layer === 2 ? 3 : 1 + v];
    });
  }),
  art(HILL, 190, 0, 10, (p) => {
    const tones = ['#ffcf8c', '#eba266', '#cc7c56', '#a45c50', '#7a4248'];
    dots(p, 0, 0, HILL, 190, (x, y) => {
      const u = (x / HILL) * TURN;
      const top = Math.round(10 + Math.sin(u) * 3 + Math.sin(u * 3 + 1) * 1.5);
      if (y < top) return y === top - 1 ? K : null;
      if (y < top + 2) return tones[0];
      // Ripples that the wind has left.
      const wave = Math.sin(y * 0.9 + Math.sin(u * 2 + y * 0.1) * 5);
      const deep =
        (y - top) / 34 +
        wave * 0.32 +
        (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.5;
      return tones[Math.max(1, Math.min(4, Math.ceil(deep)))];
    });
    for (let i = 0; i < 9; i++) {
      const x = 8 + Math.floor(hash(i, 2, 21) * (HILL - 20));
      const y = 24 + Math.floor(hash(i, 3, 22) * 60);
      mould(p, oval(x, y, 4 + (i % 3), 3), ramps.orange, 3, K, -1.4);
    }
  }),
];
/** The bowl looks up; it turns around 0, far below its middle. */
export const bowl = art(124, 92, 62, 80, (p) => {
  const { steel, slate, red, brass } = ramps;
  // The arm it turns on, and a counterweight.
  mould(p, slab(54, 56, 16, 30, 4), slate, 5);
  mould(p, slab(46, 76, 32, 14, 5), brass, 5);
  const shell: Shape = {
    x: 3,
    y: 26,
    w: 118,
    h: 42,
    has: (x, y) => y > 28 && ((x - 62) / 58) ** 2 + ((y - 28) / 38) ** 2 < 1,
  };
  mould(p, shell, steel, 14, K, -0.6);
  // Ribs on its back.
  for (const u of [-0.7, -0.36, 0, 0.36, 0.7])
    for (let y = 34; y < 64; y++) {
      const x = 62 + u * 58 * Math.sqrt(Math.max(0, 1 - ((y - 28) / 38) ** 2));
      p.rect(x, y, 1, 1, steel[4]);
      p.rect(x + 1, y, 1, 1, steel[0]);
    }
  mould(p, oval(62, 28, 60, 13), steel, 3);
  // Inside it is darker towards us, and made of panels.
  p.ellipse(62, 28, 55, 10, slate[4]);
  p.ellipse(62, 29.5, 53, 8, steel[3]);
  p.ellipse(62, 31.5, 46, 6, steel[2]);
  p.ellipse(62, 33.5, 32, 3.4, steel[1]);
  for (const u of [-0.8, -0.5, -0.2, 0.2, 0.5, 0.8])
    p.line(
      62 + u * 12,
      35,
      62 + u * 54,
      28 - Math.sqrt(1 - u * u) * 7,
      steel[4]
    );
  // What listens, on three legs.
  for (const x of [20, 104]) {
    p.line(x, 27, 62, 7, K, 3);
    p.line(x, 27, 62, 7, steel[1], 1);
  }
  mould(p, slab(56, 2, 12, 14, 4), red, 5);
  mould(p, slab(58, 13, 8, 6, 2), brass, 3);
});
/** What it stands on: a hut with a fork on its roof. Its foot is at 0. */
export const station = art(132, 76, 66, 74, (p) => {
  const { cream, slate, brass, teal, wood } = ramps;
  for (const side of [-1, 1])
    mould(p, limb([66 + side * 24, 34], [66 + side * 13, 8], 5, 4), teal, 4);
  mould(p, slab(34, 26, 64, 12, 3), slate, 4);
  mould(p, slab(14, 36, 104, 39, 4), cream, 5, K, -0.4);
  mould(p, slab(9, 32, 114, 8, 3), teal, 4);
  for (const x of [17, 112]) rivet(p, x, 43, brass);
  // A frame for the board with the headlines.
  mould(p, slab(21, 44, 74, 21, 3), brass, 4);
  p.round(24, 47, 68, 15, 1, '#141a30');
  mould(p, slab(99, 46, 15, 29, 3), wood, 4);
  pane(p, 103, 50, 7, 6);
  p.rect(110, 62, 2, 2, brass[0]);
  p.rect(16, 71, 80, 1, cream[4]);
});
/** What it can hear, a cone of light that starts at 0 and goes up. */
export const reach = art(84, 200, 42, 200, (p) =>
  dots(p, 0, 0, 84, 200, (x, y) => {
    const u = Math.abs(x - 41.5) / ((200 - y) * 0.15 + 4);
    // Its far end dissolves.
    if (u >= 1 || y / 60 < BAYER[(y % 4) * 4 + (x % 4)]) return;
    if (u > 0.93) return '#fff0aabf';
    const v = (1 - u * 0.55) * (0.34 + (y / 200) * 0.4);
    return v > BAYER[(y % 4) * 4 + (x % 4)] ? '#ffe28c4c' : '#ffe28c1a';
  })
);
const wing = (p: Pen, x: number, y: number, w: number, tone: Ramp) => {
  mould(p, slab(x, y, w, 15, 1), tone, 3);
  for (let k = 5; k < w - 1; k += 5) p.rect(x + k, y + 1, 1, 13, tone[4]);
  p.rect(x + 1, y + 7, w - 2, 1, tone[4]);
};
/** Satellites, each with a face; what they have to say hangs under 0. */
export const satellites = [
  art(66, 34, 33, 17, (p) => {
    const { brass, blue, steel } = ramps;
    p.rect(18, 16, 30, 3, K);
    wing(p, 1, 10, 19, blue);
    wing(p, 46, 10, 19, blue);
    p.rect(32, 2, 2, 8, K);
    mould(p, oval(33, 4, 5, 3), steel, 3);
    mould(p, slab(23, 8, 20, 20, 3), brass, 5);
    p.round(26, 12, 14, 9, 2, K);
  }),
  // A ball with long feelers.
  art(66, 40, 33, 20, (p) => {
    const { steel, red } = ramps;
    for (const [x, y] of [
      [4, 32],
      [16, 38],
      [50, 38],
      [62, 32],
    ] as const) {
      p.line(33, 16, x, y, K, 3);
      p.line(33, 16, x, y, steel[1]);
      p.disc(x, y, 2, K);
      p.rect(x - 1, y - 1, 2, 2, red[1]);
    }
    mould(p, oval(33, 17, 14), steel, 11);
    mould(p, slab(19, 23, 28, 3, 1), red, 2, null);
    p.round(26, 12, 14, 9, 2, K);
  }),
  // A tin with a dish of its own.
  art(66, 36, 33, 18, (p) => {
    const { teal, orange, steel, violet } = ramps;
    p.rect(14, 17, 38, 3, K);
    wing(p, 3, 11, 15, violet);
    wing(p, 48, 11, 15, violet);
    mould(p, oval(33, 5, 9, 4), steel, 4);
    mould(p, slab(22, 7, 22, 22, 8), teal, 7);
    mould(p, slab(22, 22, 22, 4, 1), orange, 2, null);
    p.round(26, 11, 14, 9, 2, K);
  }),
];
/** One that only makes noise. */
export const jammer = art(62, 40, 31, 20, (p) => {
  const { slate, red, steel } = ramps;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TURN + 0.2;
    mould(
      p,
      limb(
        [31 + Math.cos(a) * 11, 20 + Math.sin(a) * 9],
        [31 + Math.cos(a) * 22, 20 + Math.sin(a) * 15],
        3,
        0.8
      ),
      steel,
      3
    );
  }
  mould(p, oval(31, 20, 15, 13), slate, 9);
  mould(p, oval(31, 20, 8, 7), red, 6);
  p.ellipse(31, 20, 2, 5, K);
  p.rect(27, 16, 3, 2, '#ffffff');
});
/** A piece of news. */
export const paper = art(16, 14, 8, 7, (p) => {
  mould(p, slab(1, 1, 14, 12, 1), ramps.cream, 2);
  p.rect(3, 3, 10, 2, K);
  p.rect(3, 6, 4, 4, ramps.orange[2]);
  for (const y of [6, 8, 10]) p.rect(8, y, 5, 1, ramps.cream[4]);
});
