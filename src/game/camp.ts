/* The things on the surface: tent, fire, mailbox and shop. All of them stand
 * on (0, 0) of where they are drawn. */
import { art, figure, K } from './parts.ts';
import { hash, type Pen } from './pix.ts';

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
    p.rect(40 - w - 1, y, w * 2 + 2, 1, K);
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
    p.line(side * 22, -24, side * 48, -1, '#d8bfa0');
    p.box(side * 48 - 1, -5, 3, 6, wood[3], K);
  }
  // A pennant that waves in columns.
  p.rect(0, -61, 1, 14, wood[3]);
  p.rect(-1, -62, 3, 2, '#ffc93d');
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
  // Post: grain, a knot and a brace.
  p.box(14, 21, 7, 21, wood[2], K, wood[4]);
  p.rect(15, 22, 1, 19, wood[4]);
  p.rect(19, 22, 1, 19, wood[1]);
  p.rect(17, 25, 1, 5, wood[1]);
  p.rect(17, 34, 1, 4, wood[1]);
  p.rect(16, 31, 2, 2, wood[0]);
  p.line(10, 22, 15, 29, K, 4);
  p.line(10, 22, 15, 29, wood[3], 2);
  p.box(5, 20, 25, 4, wood[3], K, wood[4]);
  // The body goes back; the door is at the front.
  const blue = ['#24458f', '#3568c8', '#5a8ae4', '#a4c6fa'];
  for (let y = 0; y < 17; y++) {
    const inset = y < 7 ? Math.round(7 - Math.sqrt(49 - (7 - y) ** 2)) : 0;
    p.rect(6 + inset, 4 + y, 25 - inset * 2, 1, K);
    if (y === 0 || y === 16) continue;
    const c = y < 3 ? blue[3] : y < 6 ? blue[2] : y < 12 ? blue[1] : blue[0];
    p.rect(7 + inset, 4 + y, 23 - inset * 2, 1, c);
  }
  for (const x of [20, 25]) p.rect(x, 9, 1, 11, blue[0]);
  for (let y = 0; y < 17; y++) {
    const inset = y < 6 ? Math.round(6 - Math.sqrt(36 - (6 - y) ** 2)) : 0;
    p.rect(3 + inset, 4 + y, 14 - inset * 2, 1, K);
    if (y === 0 || y === 16) continue;
    p.rect(4 + inset, 4 + y, 12 - inset * 2, 1, y < 4 ? blue[3] : blue[2]);
    p.rect(15 - inset, 4 + y, 1, 1, blue[0]);
  }
  // A letter that sticks out of the slot, a handle and hinges.
  p.rect(6, 9, 8, 2, K);
  p.box(6, 5, 8, 5, '#fff4dc', K);
  p.line(7, 6, 10, 8, '#c8b89a');
  p.line(12, 6, 10, 8, '#c8b89a');
  p.rect(8, 14, 4, 2, '#ffc93d');
  p.rect(8, 16, 4, 1, '#b8761c');
});
const flag = art(8, 14, 1.5, 13, (p) => {
  p.rect(0, 0, 3, 14, K);
  p.rect(1, 1, 1, 12, '#d7dbe6');
  p.box(1, 0, 7, 7, '#e23d3d', K, '#ff8a7a', '#9e2440');
});

/** `up` is how far the flag is raised: 0 to 1, and a little over it. */
export function mailbox(p: Pen, up: number) {
  box(p, 0, 0);
  // The flag goes up for whoever comes by.
  flag(p, 10, -28, 1.45 * (1 - up));
  tufts(p, -7, 6);
  tufts(p, 4, 7);
}

const SHOP = 104;
const stall = art(SHOP + 14, 60, 7, 59, (p) => {
  // Back wall: planks of several tones, nails, and shelves with goods.
  p.box(8, 8, SHOP - 2, 52, wood[1], K);
  for (let i = 0; i < 6; i++) {
    const y = 9 + i * 8;
    p.rect(9, y, SHOP - 4, 8, i % 2 ? '#5e3c30' : '#6b4532');
    p.rect(9, y, SHOP - 4, 1, '#825640');
    p.rect(9, y + 7, SHOP - 4, 1, '#3e2622');
    const cut = 22 + ((i * 37) % 66);
    p.rect(cut, y, 1, 8, '#3e2622');
    p.rect(cut - 3, y + 3, 1, 1, '#3e2622');
    p.rect(cut + 3, y + 3, 1, 1, '#3e2622');
  }
  p.rect(9, 9, SHOP - 4, 12, 'rgba(23,17,31,0.4)');
  // Two shelves on the wall, up in the shade.
  p.box(46, 32, 60, 3, wood[3], K, wood[4]);
  const jars = ['#5ec26a', '#e2703f', '#7ad3e8', '#a06ad0', '#ffc93d'];
  [49, 57, 74, 90, 98].forEach((x, i) => {
    p.box(x, 25, 6, 7, jars[i], K, '#ffffff');
    p.rect(x + 1, 24, 4, 1, wood[4]);
  });
  p.box(64, 28, 8, 4, '#d7cdbb', K, '#fff4dc');
  p.box(81, 26, 7, 6, wood[2], K, wood[4]);
  // Posts.
  for (const x of [6, SHOP + 2]) {
    p.box(x, 4, 6, 56, wood[2], K, wood[4]);
    p.rect(x + 1, 5, 1, 54, wood[4]);
    p.rect(x + 4, 5, 1, 54, wood[1]);
  }
});
const counter = art(76, 22, 0, 21, (p) => {
  p.box(2, 4, 72, 18, wood[2], K);
  for (let x = 3; x < 73; x += 10) {
    p.rect(x, 5, 9, 16, wood[2]);
    p.rect(x, 5, 1, 16, wood[3]);
    p.rect(x + 9, 5, 1, 16, wood[0]);
  }
  p.box(3, 17, 70, 4, wood[1], K);
  p.box(0, 0, 76, 6, wood[3], K, wood[4], wood[1]);
  for (const x of [12, 31, 55, 68]) p.rect(x, 3, 5, 1, wood[2]);
});
const awning = art(SHOP + 22, 24, 11, 23, (p) => {
  const w = (SHOP + 20) / 14;
  p.box(3, 0, SHOP + 16, 4, wood[3], K, wood[4]);
  for (let i = 0; i < 14; i++) {
    const green = i % 2 === 0;
    const [dark, mid, light] = green
      ? ['#2e7d4f', '#4fb062', '#8fe08a']
      : ['#d0bfa0', '#fff4dc', '#ffffff'];
    // The slope gets wider on the way down.
    for (let y = 3; y < 17; y++) {
      const v = (y - 3) / 14;
      const spread = 1 - (1 - v) * 0.07;
      const mid2 = (SHOP + 22) / 2;
      const l = Math.round(mid2 + (1 + i * w - mid2) * spread);
      const r = Math.round(mid2 + (1 + (i + 1) * w - mid2) * spread);
      p.rect(l, y, r - l, 1, y < 5 ? light : y < 14 ? mid : dark);
      if (i === 0) p.rect(l - 1, y, 1, 1, K);
      if (i === 13) p.rect(r, y, 1, 1, K);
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
/** Only the upper half can be seen: a mole with glasses and an apron. */
export const keeper = figure(
  [
    '....yyyyyy....',
    '...yYYyyyyy...',
    '..yyyyyyyyyy..',
    '.oooooooooooo.',
    '..bbbbbbbbbb..',
    '.bbkkkbbkkkbb.',
    '.bkwwkkkwwkkb.',
    '.bkwekbkwekbb.',
    '.bbkkkbbkkkbb.',
    '.bbbllppllbbb.',
    '..bbllllllbb..',
    '...bbllllbb...',
    '..ggggggggggg.',
    '.bgGggggggGgb.',
    'bbgGgwwwwgGgbb',
    'bbgGgwwwwgGgbb',
    'bbgGgggggggGbb',
  ],
  {
    y: '#ffc93d',
    Y: '#fff0a8',
    o: '#c8862c',
    b: '#7a5a50',
    l: '#c8a890',
    p: '#ff9aa8',
    k: K,
    w: '#ffffff',
    e: '#2b5a8a',
    g: '#4fb062',
    G: '#2e7d4f',
  }
);

interface Ware {
  price: number;
  x: number;
  sprite: HTMLCanvasElement;
  sold: boolean;
}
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
  wares: readonly Ware[],
  /** The keeper is on the plank with the rest of the wares. */
  out: boolean
) {
  stall(p, 0, 0);
  // He breathes, and looks over the counter.
  if (!out) p.g.drawImage(keeper(), 11, p.snap(-34 + Math.sin(t * 2) * 0.7));
  counter(p, 30, 0);
  p.box(8, -20, 23, 21, wood[2], K, wood[4]);
  p.rect(9, -14, 21, 1, wood[1]);
  p.rect(9, -7, 21, 1, wood[1]);
  for (const { price, x, sprite, sold } of wares) {
    if (!sold) {
      p.rect(x - 4, -22, 9, 1, 'rgba(23,17,31,0.4)');
      p.sprite(sprite, x, -22);
    }
    // A tag on the front of the counter.
    const text = String(price);
    const w = sold ? 13 : p.width(text) + 5;
    const left = Math.round(x - w / 2);
    p.box(left, -15, w, 11, sold ? '#8fe08a' : '#fff4dc', K);
    if (sold) tick(p, left + 6, -10);
    else p.text(text, x + 0.5, -15, K, { align: 'center' });
  }
  awning(p, 0, -47);
  // A lantern under the awning.
  const swing = Math.sin(t * 1.4) * 0.07;
  hung(p, 60, -44, swing);
  tufts(p, -7, 9);
  tufts(p, SHOP - 4, 9);
}
const hung = art(9, 14, 4.5, 0, (p) => {
  p.rect(4, 0, 1, 4, K);
  p.box(1, 3, 7, 3, '#8d93a6', K);
  p.box(1, 5, 7, 7, '#ffd35c', K, '#fff4b0');
  p.rect(3, 7, 3, 3, '#ffffff');
  p.rect(2, 12, 5, 1, K);
});
