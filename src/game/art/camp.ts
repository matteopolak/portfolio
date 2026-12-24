/* The things on the surface: tent, fire, mailbox and shop. All of them stand
 * on (0, 0) of where they are drawn. */
import { items, wares } from '../cast/items.ts';
import { art, figure, K } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { solid } from './sprites.ts';

const wood = ['#4b2f2a', '#6b4532', '#8f6040', '#b98452', '#dcae74'] as const;

/** Tufts where a thing meets the ground. */
function tufts(p: Pen, x: number, w: number) {
  for (let i = 0; i < w; i += 3) {
    const high = 2 + Math.floor(hash(x + i, 3, 9) * 3);
    p.rect(x + i, -high, 1, high, i % 2 ? '#6fae4a' : '#8fc04c');
    p.rect(x + i + 1, -high + 1, 1, high - 1, '#4e8a3c');
  }
}

/** The canvas of the tent: an A with sagging sides, 76 by 46. */
const canvas = art(80, 50, 40, 49, (p) => {
  const cloth = ['#8f3630', '#b84a36', '#d9643c', '#ee8850', '#ffb274'];
  const top = 8;
  const half = (y: number) => {
    const v = (y - top) / 41;
    return 1 + 31 * v + 4 * v * v - Math.sin(v * Math.PI) * 3;
  };
  // Ridge poles that cross over the top.
  p.line(35, 0, 44, 12, K, 3);
  p.line(45, 0, 36, 12, K, 3);
  p.line(35, 0, 44, 12, wood[3]);
  p.line(45, 0, 36, 12, wood[2]);
  for (let y = top - 1; y < 50; y++) {
    const w = Math.round(half(Math.max(top, y)));
    p.rect(40 - w - 1, y, w * 2 + 2, 1, y < 49 ? K : cloth[0]);
  }
  for (let y = top; y < 49; y++) {
    const w = Math.round(half(y));
    for (let x = -w; x < w; x++) {
      const u = x / w;
      // Lit from the right, where the sun is; folds run down from the top.
      const fold = Math.sin(u * 13 + Math.sin(y / 9) * 0.6) * 0.55;
      let tone = 2 + u * 1.1 + fold;
      if (y > 45) tone = 0.6;
      else if (y === 45) tone = 4;
      // Two sewn-on stripes.
      const stripe = Math.abs(Math.abs(u) - 0.74) < 0.07;
      const i = Math.max(0, Math.min(4, Math.round(tone)));
      p.rect(
        40 + x,
        y,
        1,
        1,
        stripe
          ? ['#a88a78', '#d8bfa0', '#f4e2c0', '#fff4dc', '#ffffff'][i]
          : cloth[i]
      );
    }
  }
  // The way in, dark, with both flaps tied back.
  for (let y = 18; y < 49; y++) {
    const v = (y - 18) / 31;
    const w = Math.round(1 + v * 13);
    const tied = Math.round(Math.sin(Math.min(1, v * 1.25) * Math.PI) * 4);
    p.rect(40 - w - 1, y, w * 2 + 2, 1, K);
    p.rect(40 - w, y, w * 2, 1, y < 30 ? '#24122a' : '#3a1c34');
    for (const side of [-1, 1]) {
      const x = side < 0 ? 40 - w : 40 + w - tied;
      p.rect(x, y, tied, 1, side < 0 ? cloth[3] : cloth[2]);
      p.rect(side < 0 ? x + tied - 1 : x, y, tied ? 1 : 0, 1, cloth[0]);
    }
  }
  // A bed roll and a lantern in there.
  p.box(33, 43, 14, 6, '#4c7ab0', K, '#86b4e0', '#30507c');
  p.rect(36, 44, 1, 4, '#fff4dc');
  p.rect(43, 44, 1, 4, '#fff4dc');
  p.rect(40, 25, 1, 4, wood[1]);
  p.box(38, 29, 5, 6, '#ffd35c', K, '#fff4b0');
  for (const x of [28, 51]) p.rect(x, 38, 2, 2, '#ffc93d');
});

export function tent(p: Pen, t: number) {
  for (const side of [-1, 1]) {
    // Guy ropes with a peg each.
    p.line(side * 12, -25, side * 48, -1, '#d8bfa0');
    p.box(side * 48 - 1, -5, 3, 6, wood[3], K);
  }
  // A pennant that waves in columns.
  p.rect(-1, -61, 3, 15, K);
  p.rect(0, -61, 1, 14, wood[3]);
  p.box(-2, -64, 5, 4, '#ffc93d', K, '#fff0a0');
  for (let i = 0; i < 13; i++) {
    const y = -59 + Math.sin(t * 5 - i * 0.6) * (i / 7);
    const high = Math.max(1, 7 - Math.floor(i / 2));
    p.rect(1 + i, y + i * 0.25 - 1, 1, high + 2, K);
    p.rect(1 + i, y + i * 0.25, 1, high, i % 5 === 4 ? '#3f9a52' : '#5ec26a');
  }
  canvas(p, 0, 0);
  tufts(p, -41, 12);
  tufts(p, 30, 12);
}

const logs = art(26, 12, 13, 11, (p) => {
  const log = (x0: number, y0: number, x1: number, y1: number) => {
    p.line(x0, y0, x1, y1, K, 6);
    p.line(x0, y0, x1, y1, wood[1], 4);
    p.line(x0, y0 - 1, x1, y1 - 1, wood[2], 1);
    p.disc(x1, y1, 2, wood[4]);
    p.rect(x1 - 1, y1 - 1, 1, 1, wood[1]);
  };
  log(20, 3, 6, 8);
  log(6, 3, 20, 8);
});
const stones = art(38, 9, 19, 8, (p) => {
  [
    [1, 4, 6],
    [6, 2, 7],
    [12, 3, 7],
    [18, 2, 7],
    [24, 3, 7],
    [30, 4, 6],
  ].forEach(([x, y, w], i) => {
    p.box(
      x,
      y,
      w,
      9 - y,
      i % 2 ? '#7a7488' : '#8d879c',
      K,
      '#c0bacc',
      '#4e4a5c'
    );
    p.rect(x + 2, y + 2, 2, 1, '#a8a2b4');
    p.rect(x + 1, 8, w - 2, 1, '#4e4a5c');
  });
});

export function fire(p: Pen, t: number) {
  // Smoke goes up in puffs and thins out.
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.16 + i / 5) % 1;
    const { g } = p;
    g.save();
    g.globalAlpha = Math.min(1, u * 5) * (1 - u) * 0.42;
    const r = 2 + Math.round(u * 4);
    const x = Math.sin(u * 5 + i * 2) * 5 + u * 12;
    p.disc(x, -24 - u * 52, r, '#cbb4c8');
    p.disc(x - 1, -25 - u * 52, r - 1, '#e8d8e0');
    g.restore();
  }
  p.g.save();
  p.g.globalAlpha = 0.16 + Math.sin(t * 9) * 0.03;
  p.ellipse(0, -8, 30, 17, '#ff9a4a');
  p.ellipse(0, -8, 20, 12, '#ffc870');
  p.g.restore();
  logs(p, 0, -1);
  // Tongues, each a row of pixels that sways more the higher it is.
  const tongue = (
    x: number,
    wide: number,
    high: number,
    color: string,
    n: number
  ) => {
    const tall = high * (1 + Math.sin(t * 7 + n * 2.1) * 0.13);
    for (let y = 0; y < tall; y++) {
      const v = y / tall;
      const w = Math.round(wide * Math.sin((0.28 + v * 0.72) * Math.PI) ** 0.8);
      if (w < 1) continue;
      const sway = Math.sin(t * 8 - v * 4 + n) * v * 2.6;
      p.rect(x + sway - w / 2, -5 - y, w, 1, color);
    }
  };
  tongue(0, 17, 23, '#c8352c', 0);
  tongue(-6, 8, 14, '#c8352c', 2);
  tongue(6, 8, 15, '#c8352c', 4);
  tongue(0, 13, 18, '#f07f2e', 0);
  tongue(-5, 5, 10, '#f07f2e', 2);
  tongue(5, 5, 11, '#f07f2e', 4);
  tongue(0, 9, 12, '#ffc93d', 1);
  tongue(0, 5, 7, '#fff4b0', 1);
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.55 + hash(i, 4)) % 1;
    const x = (hash(i, 7) - 0.5) * 14 + Math.sin(u * 7 + i) * 4;
    if (u < 0.85)
      p.rect(x, -12 - u * 36, 1, 1, u < 0.5 ? '#ffe08a' : '#f07f2e');
  }
  stones(p, 0, 1);
}

/** Round on top and seen a little from the side, on a wooden post. */
const box = art(34, 42, 17, 41, (p) => {
  // Two braces go behind the post, and up under the shelf.
  for (const [x, y] of [
    [7, 27],
    [27, 7],
  ] as const) {
    const to = x < y ? 15 : 19;
    p.line(x + 1, 22, to, 29, K, 5);
    p.line(x + 1, 22, to, 29, wood[3], 3);
    p.line(x + 1, 21, to, 28, wood[4], 1);
  }
  // Post: grain and a knot.
  p.box(13, 21, 9, 21, wood[2], K, wood[4]);
  p.rect(14, 22, 2, 19, wood[3]);
  p.rect(19, 22, 2, 19, wood[1]);
  p.rect(17, 27, 1, 5, wood[1]);
  p.rect(16, 35, 1, 4, wood[1]);
  // It goes on in the ground, so no edge there.
  p.rect(14, 41, 2, 1, wood[3]);
  p.rect(16, 41, 3, 1, wood[2]);
  p.rect(19, 41, 2, 1, wood[1]);
  p.box(3, 20, 29, 5, wood[3], K, wood[4], wood[2]);
  // The body goes back; the door is at the front.
  const blue = ['#24458f', '#3568c8', '#5a8ae4', '#a4c6fa'];
  const arch = (x: number, y: number, w: number, r: number, c: string) => {
    p.round(x, y, w, r * 2, r, c);
    p.rect(x, y + r, w, 21 - y - r, c);
  };
  arch(9, 3, 23, 7, K);
  arch(10, 4, 21, 6, blue[1]);
  p.rect(17, 4, 9, 1, blue[3]);
  p.rect(17, 5, 11, 2, blue[2]);
  for (const x of [22, 27]) p.rect(x, 7, 1, 13, blue[0]);
  p.rect(10, 17, 21, 3, blue[0]);
  arch(2, 3, 17, 7, K);
  arch(3, 4, 15, 6, blue[2]);
  p.rect(6, 4, 9, 1, blue[3]);
  p.rect(4, 7, 1, 11, blue[3]);
  p.rect(16, 7, 1, 13, blue[1]);
  p.rect(3, 19, 15, 1, blue[1]);
  p.rect(2, 20, 17, 1, K);
  // A letter in the slot, and a handle to pull.
  p.rect(5, 7, 11, 6, K);
  p.rect(6, 8, 9, 4, '#fff4dc');
  for (const [x, y] of [
    [6, 8],
    [7, 9],
    [8, 10],
    [9, 10],
    [11, 10],
    [12, 10],
    [13, 9],
    [14, 8],
  ])
    p.rect(x, y, 1, 1, '#b8a68a');
  p.rect(10, 11, 1, 1, '#b8a68a');
  p.box(7, 14, 7, 5, '#ffc93d', K, '#fff0a0');
});
const flag = art(8, 14, 1.5, 13, (p) => {
  p.rect(0, 0, 3, 14, K);
  p.rect(1, 1, 1, 12, '#d7dbe6');
  // Shares its black edge with the pole.
  p.box(2, 0, 6, 7, '#e23d3d', K, '#ff8a7a', '#9e2440');
});

/** `up` is how far the flag is raised: 0 to 1, and a little over it. */
export function mailbox(p: Pen, up: number) {
  box(p, 0, 0);
  // The flag goes up for whoever comes by.
  flag(p, 7, -27, 1.45 * (1 - up));
  tufts(p, -7, 6);
  tufts(p, 4, 7);
}

const SHOP = 104;
/** Lit planks with a darker rim, for behind the wares. */
export function planks(p: Pen, x: number, y: number, w: number, h: number) {
  p.rect(x, y, w, h, '#7a5038');
  for (let i = 0; i * 8 < h; i++) {
    const at = y + i * 8;
    const high = Math.min(8, h - i * 8);
    p.rect(x, at, w, high, i % 2 ? '#8a5c40' : '#825640');
    p.rect(x, at, w, 1, '#a06e4c');
    p.rect(x, at + high - 1, w, 1, '#5e3c30');
    for (let cut = 13 + ((i * 37) % 44); cut < w - 4; cut += 62) {
      p.rect(x + cut, at, 1, high, '#5e3c30');
      p.rect(x + cut - 3, at + 3, 1, 1, '#5e3c30');
      p.rect(x + cut + 3, at + 3, 1, 1, '#5e3c30');
    }
  }
}
/** A shelf with its shadow on the wall, on brackets. */
export function plank(p: Pen, x: number, y: number, w: number) {
  p.rect(x + 1, y + 4, w - 2, 2, 'rgba(23,17,31,0.35)');
  for (const bx of [x + 5, x + w - 8]) p.box(bx, y + 2, 3, 5, wood[1], K);
  p.box(x, y, w, 4, wood[3], K, wood[4]);
}
/** The roof: striped cloth with scallops, `wide` pixels at the bottom. */
export const awning = (wide: number, stripes: number) =>
  art(wide, 24, 0, 23, (p) => {
    const w = (wide - 2) / stripes;
    p.box(3, 0, wide - 6, 4, wood[3], K, wood[4]);
    for (let i = 0; i < stripes; i++) {
      const green = i % 2 === 0;
      const [dark, mid, light] = green
        ? ['#2e7d4f', '#4fb062', '#8fe08a']
        : ['#d0bfa0', '#fff4dc', '#ffffff'];
      // The slope gets wider on the way down.
      for (let y = 3; y < 17; y++) {
        const spread = 1 - (1 - (y - 3) / 14) * 0.07;
        const middle = wide / 2;
        const l = Math.round(middle + (1 + i * w - middle) * spread);
        const r = Math.round(middle + (1 + (i + 1) * w - middle) * spread);
        p.rect(l, y, r - l, 1, y < 5 ? light : y < 14 ? mid : dark);
        if (i === 0) p.rect(l - 1, y, 1, 1, K);
        if (i === stripes - 1) p.rect(r, y, 1, 1, K);
      }
      const l = Math.round(1 + i * w);
      const r = Math.round(1 + (i + 1) * w);
      // Scallops.
      for (let y = 0; y < 6; y++) {
        const cut = y < 3 ? 0 : y - 2;
        p.rect(l + cut - 1, 17 + y, r - l - cut * 2 + 2, 1, K);
        if (y < 5) p.rect(l + cut, 17 + y, r - l - cut * 2, 1, y ? mid : light);
      }
    }
  });
const roof = awning(SHOP + 22, 15);
/** Where the goods stand on the shelves behind the counter. */
const SPOTS = [
  [43, -45],
  [59, -45],
  [74, -45],
  [90, -45],
  [52, -25],
  [70, -25],
  [88, -25],
] as const;
const models = wares.map(({ item }) => solid(items[item].art));
const stall = art(SHOP + 14, 80, 7, 79, (p) => {
  p.box(8, 6, SHOP - 2, 74, wood[1], K);
  planks(p, 9, 7, SHOP - 4, 72);
  // Shade under the roof.
  p.rect(9, 7, SHOP - 4, 14, 'rgba(23,17,31,0.35)');
  p.rect(9, 21, SHOP - 4, 3, 'rgba(23,17,31,0.18)');
  plank(p, 42, 36, 67);
  plank(p, 42, 56, 67);
  // Posts on stone feet.
  for (const x of [6, SHOP + 2]) {
    p.box(x, 4, 6, 74, wood[2], K, wood[4]);
    p.rect(x + 1, 5, 1, 72, wood[4]);
    p.rect(x + 4, 5, 1, 72, wood[1]);
    p.box(x - 2, 74, 10, 6, '#8d93a6', K, '#d7dbe6', '#5a5468');
    p.rect(x - 1, 79, 8, 1, '#5a5468');
  }
});
/** The front: boards between two rails, with a commit carved into them. */
const counter = art(SHOP + 4, 21, 2, 20, (p) => {
  const w = SHOP + 4;
  p.box(4, 3, w - 8, 18, wood[2], K);
  for (let x = 5; x < w - 6; x += 9) {
    const wide = Math.min(8, w - 6 - x);
    p.rect(x, 5, wide, 15, wood[2]);
    p.rect(x, 5, 1, 15, wood[3]);
    p.rect(x + wide, 5, 1, 15, wood[0]);
  }
  p.rect(5, 17, w - 10, 3, wood[1]);
  p.rect(5, 17, w - 10, 1, wood[3]);
  p.rect(5, 20, w - 10, 1, wood[0]);
  const m = w / 2;
  p.round(m - 12, 5, 24, 13, 4, K);
  p.round(m - 11, 6, 22, 11, 3, wood[1]);
  gem(p, m, 11.5);
  p.box(0, 0, w, 6, wood[3], K, wood[4], wood[1]);
  for (const x of [14, 37, 61, 84]) p.rect(x, 3, 6, 1, wood[2]);
});
/** A commit, which is what things cost. */
export const gem = art(9, 9, 4.5, 4.5, (p) => {
  p.round(0, 0, 9, 9, 2, K);
  p.round(1, 1, 7, 7, 1, '#4fb062');
  p.rect(2, 1, 5, 1, '#b8f0b0');
  p.rect(1, 2, 1, 5, '#8fe08a');
  p.rect(2, 7, 5, 1, '#2e7d4f');
  p.rect(7, 2, 1, 5, '#2e7d4f');
  p.rect(3, 3, 2, 2, '#d8ffd0');
});

/** The keeper down to his apron: a slim robot with an eyeshade. */
const clerk = (...eyes: string[]) =>
  figure(
    [
      '.....r.....',
      '.....d.....',
      '..aaaaaaa..',
      '.abbbbbbbc.',
      'GgggggggggG',
      '.GGGGGGGGG.',
      ...eyes,
      '.akkeeekkc.',
      '.abbbbbbcc.',
      '....dDd....',
      '..bgggggb..',
      '.b.gwwwg.c.',
      '.d.gwGwg.d.',
      '.d.gwwwg.d.',
      '.o.ggggg.o.',
    ],
    {
      r: '#ff6a5a',
      a: '#f2f4fa',
      b: '#c2cadc',
      c: '#8c98b4',
      d: '#5a6684',
      D: '#3c4664',
      k: '#141c34',
      e: '#7affe0',
      g: '#4fb062',
      G: '#2e7d4f',
      w: '#fff4dc',
      o: '#e08a24',
    }
  );
const awake = clerk('.akekkkekc.', '.akekkkekc.');
const blinks = clerk('.akkkkkkkc.', '.akekkkekc.');
const shuts = (t: number) => t % 3.7 < 0.13;

/** The same one from close by, with all the parts that are too small there. */
const clerkUp = (open: boolean) =>
  art(28, 40, 14, 39, (p) => {
    const [white, pale, grey, slate, dark] = [
      '#f2f4fa',
      '#c2cadc',
      '#8c98b4',
      '#5a6684',
      '#3c4664',
    ];
    // Aerial.
    p.rect(13, 2, 2, 5, K);
    p.disc(14, 2, 2, K);
    p.rect(13, 1, 2, 2, '#ff6a5a');
    // Arms first: thin rods with a joint, and claws on the counter.
    for (const side of [-1, 1]) {
      const x = 14 + side * 8;
      p.line(14 + side * 5, 26, x, 28, K, 4);
      p.line(x, 28, x + side, 36, K, 4);
      p.line(14 + side * 5, 26, x, 28, pale, 2);
      p.line(x, 28, x + side, 35, grey, 2);
      p.disc(x, 28, 2, K);
      p.rect(x - 1, 27, 2, 2, white);
      p.box(x + side - 2, 34, 5, 5, '#e08a24', K, '#ffc070');
    }
    p.rect(12, 21, 4, 4, K);
    p.rect(13, 21, 2, 4, slate);
    // Apron over a narrow chest, with a commit on it.
    p.round(8, 23, 12, 17, 3, K);
    p.round(9, 24, 10, 16, 2, pale);
    p.rect(9, 26, 1, 13, white);
    p.rect(10, 26, 8, 14, '#4fb062');
    p.rect(10, 26, 8, 1, '#8fe08a');
    p.rect(17, 27, 1, 13, '#2e7d4f');
    p.box(11, 29, 6, 6, '#fff4dc', '#2e7d4f');
    p.rect(13, 31, 2, 2, '#2e7d4f');
    // The head, a screen in it, and bolts for ears.
    for (const x of [3, 23]) p.box(x, 13, 3, 5, slate, K);
    p.round(5, 5, 18, 17, 4, K);
    p.round(6, 6, 16, 15, 3, pale);
    p.rect(8, 6, 12, 1, white);
    p.rect(6, 9, 1, 9, white);
    p.rect(21, 9, 1, 9, grey);
    p.rect(9, 20, 10, 1, grey);
    p.round(8, 11, 12, 8, 2, '#141c34');
    p.rect(9, 11, 10, 1, dark);
    for (const x of [10, 16])
      if (open) {
        p.rect(x, 13, 2, 3, '#7affe0');
        p.rect(x, 13, 1, 1, '#ffffff');
      } else p.rect(x, 14, 2, 1, '#7affe0');
    p.rect(12, 17, 4, 1, '#2ec4b0');
    // The eyeshade sticks out in front.
    p.round(3, 8, 22, 4, 1, K);
    p.rect(4, 9, 20, 2, '#4fb062');
    p.rect(5, 9, 17, 1, '#8fe08a');
  });
const upAwake = clerkUp(true);
const upBlinks = clerkUp(false);
export const bigKeeper = (p: Pen, x: number, y: number, t: number) =>
  (shuts(t) ? upBlinks : upAwake)(p, x, y);

/** On the tag of what he has already. */
export const tick = art(7, 6, 3, 3, (p) => {
  for (const [x, y] of [
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 3],
    [4, 2],
    [5, 1],
    [6, 0],
  ])
    p.rect(x, y, 1, 2, '#1c5a30');
});

export function shop(
  p: Pen,
  t: number,
  /** What is left of the goods; a gap is where one was. */
  goods: readonly boolean[]
) {
  stall(p, 0, 0);
  // They hover over their shelf and turn, each in its own time.
  goods.forEach((there, i) => {
    if (!there) return;
    const [x, y] = SPOTS[i];
    const float = Math.sin(t * 2.1 + i * 1.4);
    p.rect(x - 4 - float, y + 1, 8 + float * 2, 1, 'rgba(23,17,31,0.4)');
    p.g.save();
    p.g.globalAlpha = 0.13 + float * 0.03;
    p.disc(x, y - 7, 8, '#ffe9a8');
    p.disc(x, y - 7, 6, '#ffe9a8');
    p.g.restore();
    models[i](p, x, y - 7 - float * 1.3, t * 0.9 + i * 0.8);
  });
  // He breathes, and looks over the counter.
  p.g.drawImage(
    (shuts(t) ? blinks : awake)(),
    18,
    p.snap(-36 + Math.sin(t * 2) * 0.7)
  );
  counter(p, 0, 0);
  roof(p, -11, -60);
  // A lantern under the awning.
  hung(p, 15, -58, Math.sin(t * 1.4) * 0.07);
  tufts(p, -8, 9);
  tufts(p, SHOP - 2, 9);
}
const hung = art(9, 14, 4.5, 0, (p) => {
  p.rect(4, 0, 1, 4, K);
  p.box(1, 3, 7, 3, '#8d93a6', K);
  p.box(1, 5, 7, 7, '#ffd35c', K, '#fff4b0');
  p.rect(3, 7, 3, 3, '#ffffff');
  p.rect(2, 12, 5, 1, K);
});
