/*
 * The pause menu: painted boards on ropes. Each has a small landscape of what
 * it leads to, with something in it that moves; the one that is chosen lights
 * up. Buttons of the page lie over them, so they are as easy to use as others.
 */
import { drawPet, makePet } from '../cast/pets.ts';
import { ease, K } from '../engine/parts.ts';
import { mould, oval, ramps, slab, type Ramp } from '../engine/mould.ts';
import { BAYER, context, hash, makeCanvas, noise, Pen } from '../engine/pix.ts';
import { fire, tent } from './camp.ts';
import { Doll } from './hero.ts';

export type Panel = 'play' | 'map' | 'log' | 'home' | 'sound' | 'leave';
export interface Choice {
  panel: Panel;
  label: string;
  /** Of the sound: whether it is on. */
  on?: boolean;
}
export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The sign on top, and the space in between. */
const SIGN = { w: 176, h: 31 };
const GAP = 7;
const FRAME = 5;

/** Where the boards hang in a picture of this size: the first over all of it. */
export function layout(w: number, h: number, count: number) {
  // On a phone on its side there are more next to each other.
  const flat = w >= 372 && h < 232 && count > 3;
  const cols = flat ? 3 : w >= 326 ? 2 : 1;
  const wide = flat
    ? Math.min(420, w - 16)
    : cols > 1
      ? 312
      : Math.min(172, w - 16);
  const each = Math.floor((wide - GAP * (cols - 1)) / cols);
  /** Row and column of a board; the first takes up a row, if there is room. */
  const cell = (i: number) =>
    flat
      ? [Math.floor(i / 3), i % 3]
      : cols > 1
        ? i
          ? [1 + ((i - 1) >> 1), (i - 1) % 2]
          : [0, 0]
        : [i, 0];
  const rows = cell(count - 1)[0] + 1;
  const room = h - SIGN.h - 40 - rows * GAP;
  const high = Math.max(30, Math.min(56, Math.floor(room / rows)));
  const all = SIGN.h + rows * (high + GAP) + 20;
  const top = Math.max(16, Math.floor((h - all) / 2));
  const left = Math.floor((w - wide) / 2);
  const spots: Spot[] = Array.from({ length: count }, (_, i) => {
    const [row, col] = cell(i);
    // A last row that is not full hangs in the middle.
    const last = flat && row === rows - 1 ? count - row * 3 : cols;
    return {
      x: Math.round(left + (col + (cols - last) / 2) * (each + GAP)),
      y: top + SIGN.h + GAP + row * (high + GAP),
      w: !flat && !i ? wide : each,
      h: high,
    };
  });
  return { top, spots, foot: top + all - 12 };
}

/** From one colour to the next, going down, with a dithered edge. */
function sky(p: Pen, w: number, h: number, colors: readonly string[]) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = (y / h) * colors.length + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5);
      const i = Math.max(0, Math.min(colors.length - 1, Math.floor(at)));
      p.rect(x, y, 1, 1, colors[i]);
    }
}
/** A line of hills, from its crest down to the bottom. */
function hills(
  p: Pen,
  w: number,
  h: number,
  base: number,
  high: number,
  size: number,
  seed: number,
  [edge, fill]: readonly [string, string]
) {
  for (let x = 0; x < w; x++) {
    const y = Math.round(base - noise(x / size + seed, seed) * high);
    p.rect(x, y, 1, h - y, fill);
    p.rect(x, y, 1, 2 + (hash(x, seed) > 0.6 ? 1 : 0), edge);
  }
}
const pine = (
  p: Pen,
  x: number,
  y: number,
  s: number,
  c: readonly string[]
) => {
  p.rect(x, y - 2, 1, 3, '#3b2218');
  for (let i = 0; i < s; i++) {
    const half = Math.floor(((i % 4) + i * 0.55) * 0.7);
    p.rect(x - half, y - 1 - s + i, half * 2 + 1, 1, c[0]);
    p.rect(x - half, y - 1 - s + i, Math.max(1, half), 1, c[1]);
  }
};
const crystal = (p: Pen, x: number, y: number, s: number, c: Ramp) => {
  for (const [dx, k, lean] of [
    [-3, 0.65, -0.35],
    [3, 0.55, 0.4],
    [0, 1, 0.05],
  ])
    for (let i = 0; i < s * k; i++) {
      const half = Math.max(0, Math.min(2, s * k - i - 1));
      const at = Math.round(x + dx + lean * i);
      p.rect(at - half - 1, y - i, half * 2 + 3, 1, K);
      p.rect(at - half, y - i, half * 2 + 1, 1, c[3]);
      p.rect(at - half, y - i, half + 1, 1, c[1]);
    }
};
const cloud = (p: Pen, x: number, y: number, s: number, c: string) => {
  for (const [dx, dy, r] of [
    [-1.5, 0.3, 0.7],
    [0, 0, 1],
    [1.4, 0.35, 0.75],
  ])
    p.ellipse(x + dx * s, y + dy * s, r * s * 1.2, r * s * 0.6, c);
};

/** What does not move in each of the paintings. */
const paintings: Record<Panel, (p: Pen, w: number, h: number) => void> = {
  // Down in the cave, where crystals grow.
  play(p, w, h) {
    sky(p, w, h, ['#1c1630', '#281d3e', '#352850', '#44345f']);
    for (let i = 0; i < w / 13; i++) {
      const x = i * 13 + hash(i, 1) * 8;
      const long = 4 + hash(i, 2) * h * 0.3;
      for (let k = 0; k < long; k++) {
        const half = Math.round((1 - k / long) * 4);
        p.rect(x - half, k, half * 2, 1, '#1a1329');
      }
    }
    hills(p, w, h, h - 6, 14, 17, 3, ['#4d3b62', '#33264a']);
    // Props of a mine, and the rails through it.
    for (let x = w * 0.42; x < w; x += 58) {
      p.rect(x, 0, 5, h - 7, K);
      p.rect(x + 1, 0, 3, h - 7, '#7a4c2c');
      p.rect(x + 1, 0, 1, h - 7, '#b0753f');
    }
    p.rect(0, 2, w, 5, K);
    p.rect(0, 3, w, 3, '#7a4c2c');
    p.rect(0, 3, w, 1, '#b0753f');
    p.rect(0, h - 7, w, 7, '#5a4030');
    for (let x = 0; x < w; x += 2)
      p.rect(x, h - 7, 2, 1 + hash(x, 9) * 2, '#8a6242');
    for (let x = 2; x < w; x += 9) p.rect(x, h - 4, 5, 2, '#3a2622');
    p.rect(0, h - 5, w, 1, '#b4bed2');
    crystal(p, w * 0.55, h - 7, h * 0.36, ramps.teal);
    crystal(p, w * 0.88, h - 7, h * 0.46, ramps.pink);
    crystal(p, w * 0.03, h - 7, h * 0.3, ramps.violet);
  },
  // A wide country, and the way to the cross.
  map(p, w, h) {
    sky(p, w, h * 0.7, ['#5fa8d8', '#86c6e4', '#b4e0e4', '#e2f2d8']);
    p.disc(w * 0.62, h * 0.2, 4, '#fff6c0');
    for (const [x, high, half] of [
      [0.55, 0.42, 0.13],
      [0.74, 0.6, 0.17],
      [0.93, 0.46, 0.15],
    ])
      for (let i = 0; i < h * high; i++) {
        const y = h * 0.66 - h * high + i;
        const r = (i / (h * high)) * w * half;
        p.rect(w * x - r, y, r * 2, 1, '#6c7ca8');
        p.rect(w * x - r, y, r * 0.9 + hash(i, 4) * 2, 1, '#8ea2c8');
        if (i < h * high * 0.36 + hash(i, 5) * 2)
          p.rect(w * x - r, y, r * 1.7, 1, '#ffffff');
      }
    p.rect(0, Math.floor(h * 0.66), w, h, '#6cae52');
    hills(p, w, h, h * 0.74, h * 0.2, 24, 5, ['#a4d468', '#6cae52']);
    hills(p, w, h, h * 0.96, h * 0.22, 31, 8, ['#8cc858', '#4c9448']);
    // A river that gets wider as it comes closer.
    for (let y = Math.round(h * 0.66); y < h; y++) {
      const u = (y - h * 0.66) / (h * 0.34);
      const x = w * 0.7 + Math.sin(u * 5) * w * 0.05 * (0.4 + u);
      p.rect(x - 1 - u * 6, y, 3 + u * 12, 1, '#dff4f0');
      p.rect(x - u * 6, y, 1 + u * 12, 1, '#4ca4d0');
    }
    for (let i = 0; i < 6; i++)
      pine(p, w * (0.44 + hash(i, 1) * 0.2), h * (0.8 + i * 0.02), 7, [
        '#2a6a46',
        '#4c9a52',
      ]);
    // The trail, and what it leads to.
    for (let i = 0; i < 13; i++) {
      const u = i / 13;
      p.rect(
        w * (0.42 + u * 0.44),
        h * 0.9 - Math.sin(u * 5.5) * 4 - u * h * 0.12,
        3,
        2,
        '#a8322a'
      );
    }
    for (const way of [-1, 1])
      p.line(
        w * 0.9 - 4,
        h * 0.75 - way * 4,
        w * 0.9 + 4,
        h * 0.75 + way * 4,
        '#a8322a',
        2
      );
  },
  // A desk at the window, at night.
  log(p, w, h) {
    sky(p, w, h, ['#4a2e34', '#3d2630', '#33202c']);
    for (let x = 0; x < w; x += 11) p.rect(x, 0, 1, h, '#2a1a26');
    const [wx, ww, wh] = [w * 0.4, w * 0.32, h * 0.64];
    p.rect(wx - 3, 2, ww + 6, wh + 6, K);
    p.rect(wx - 2, 3, ww + 4, wh + 4, '#a8703c');
    p.at(wx, 5, () => {
      sky(p, Math.round(ww), Math.round(wh), [
        '#141a40',
        '#232a5c',
        '#3b3f7c',
        '#6a5a94',
      ]);
      p.disc(ww * 0.76, wh * 0.3, 4, '#fff4dc');
      p.disc(ww * 0.76 + 2, wh * 0.3 - 1, 3.4, '#232a5c');
      for (let x = 0; x < ww; x++) {
        const y = wh - 3 - noise(x / 9, 2) * 6;
        p.rect(x, y, 1, wh - y, '#151630');
      }
    });
    p.rect(wx + ww / 2, 4, 2, wh + 2, '#a8703c');
    p.rect(wx, 5 + wh / 2, ww, 1, '#a8703c');
    // The top of the desk.
    p.rect(0, h - 9, w, 9, K);
    p.rect(0, h - 8, w, 8, '#86522e');
    p.rect(0, h - 8, w, 1, '#d9a062');
    for (let i = 0; i < w / 14; i++)
      p.rect(hash(i, 7) * w, h - 6 + hash(i, 8) * 5, 9, 1, '#6e4226');
    // Books, lying and standing.
    let x = w - 5;
    for (const [i, c] of [ramps.red, ramps.teal, ramps.brass].entries()) {
      const high = h * (0.36 + hash(i, 3) * 0.16);
      x -= 6;
      p.box(x, h - 8 - high, 6, high, c[2], K, c[1]);
      p.rect(x + 1, h - 8 - high * 0.75, 4, 2, c[0]);
    }
    // The open one, and a quill in its ink.
    const mid = w * 0.56;
    for (const way of [-1, 1])
      p.poly(
        [
          [mid, h - 8],
          [mid + way * 17, h - 10],
          [mid + way * 15, h - 17],
          [mid, h - 14],
        ],
        way < 0 ? '#fff4dc' : '#e8d8b4'
      );
    p.line(mid, h - 8, mid, h - 14, '#8a6a4a');
    for (const way of [-1, 1])
      for (let i = 0; i < 3; i++)
        p.rect(mid + (way < 0 ? -12 : 4), h - 14 + i * 2, 8, 1, '#a08868');
  },
  // The camp with the sun going down.
  home(p, w, h) {
    sky(p, w, h * 0.86, [
      '#3b2a62',
      '#6e3f7c',
      '#b8567c',
      '#f08a68',
      '#ffc878',
    ]);
    p.disc(w * 0.44, h * 0.62, h * 0.2, '#fff0b0');
    for (let i = 0; i < 9; i++)
      p.rect(
        hash(i, 1) * w,
        hash(i, 2) * h * 0.3,
        1,
        1,
        i % 2 ? '#fff4dc' : '#d8b0d8'
      );
    hills(p, w, h, h * 0.8, h * 0.26, 26, 4, ['#a04a78', '#7a3866']);
    for (let i = 0; i < w / 7; i++)
      pine(p, i * 7 + hash(i, 6) * 5, h - 5, 7 + hash(i, 3) * 7, [
        '#3a2450',
        '#4e3060',
      ]);
    p.rect(0, h - 6, w, 6, '#6a4634');
    for (let x = 0; x < w; x++) {
      p.rect(x, h - 7, 1, 2 + hash(x, 1) * 2, '#6cae4a');
      if (hash(x, 2) > 0.6) p.rect(x, h - 9, 1, 2, '#a4d468');
    }
  },
  // A gramophone in front of a curtain.
  sound(p, w, h) {
    for (let x = 0; x < w; x++) {
      const fold = Math.sin(x * 0.42 + noise(x / 20, 1) * 4);
      p.rect(
        x,
        0,
        1,
        h,
        fold > 0.5
          ? '#7c2c50'
          : fold > -0.2
            ? '#642444'
            : fold > -0.75
              ? '#4c1c38'
              : '#38142c'
      );
    }
    for (let x = 0; x < w; x++) {
      const y = 3 + Math.abs(Math.sin((x / w) * Math.PI * 4)) * 4;
      p.rect(x, 0, 1, y, '#8e3458');
      p.rect(x, y, 1, 2, x % 3 ? '#ffcf50' : '#b06c24');
    }
    p.rect(0, h - 7, w, 7, K);
    p.rect(0, h - 6, w, 6, '#86522e');
    p.rect(0, h - 6, w, 1, '#d9a062');
    for (let x = 6; x < w; x += 23) p.rect(x, h - 5, 1, 5, '#5e3622');
    const x = Math.round(w * 0.66);
    mould(p, slab(x - 13, h - 17, 26, 12, 2), ramps.wood, 4);
    p.rect(x - 9, h - 12, 18, 4, '#5e3622');
    p.disc(x, h - 10, 1.5, '#ffcf50');
    mould(p, oval(x, h - 18, 12, 2.5), ramps.slate, 2);
  },
  // Out of a dark hall, into the light.
  leave(p, w, h) {
    sky(p, w, h, ['#1c1a30', '#25233e', '#2e2b4a']);
    for (let y = 0; y < h; y += 8)
      for (let x = (y / 8) % 2 ? -7 : 0; x < w; x += 15) {
        p.rect(x, y, 14, 7, hash(x, y) > 0.5 ? '#2c2a48' : '#26243f');
        p.rect(x, y, 14, 1, '#3a3860');
      }
    p.rect(0, h - 6, w, 6, '#4a4668');
    p.rect(0, h - 6, w, 1, '#7c78a4');
    const x = Math.round(w * 0.74);
    // Its light on the floor and on the wall.
    for (let i = 0; i < 26; i++)
      p.rect(x - 14 - i, h - 5 + (i % 5), 28 + i * 2, 1, '#a89a78');
    p.round(x - 15, 5, 30, h - 11, 13, K);
    p.round(x - 13, 7, 26, h - 13, 11, '#8791ab');
    p.round(x - 10, 10, 20, h - 16, 9, '#fff6c0');
    p.round(x - 7, 14, 14, h - 20, 7, '#ffffff');
  },
};

const wood = (p: Pen, w: number, h: number, seed: number) => {
  p.round(0, 0, w, h, 4, K);
  p.round(1, 1, w - 2, h - 2, 3, '#86522e');
  p.round(1, 1, w - 2, h - 3, 3, '#b0753f');
  p.rect(4, 1, w - 8, 1, '#f0c080');
  for (let i = 0; i < (w + h) / 5; i++) {
    const along = hash(i, seed) * (w - 16);
    p.rect(6 + along, i % 2 ? 3 : h - 4, 5 + hash(i, 2) * 8, 1, '#8c5830');
    const down = 5 + hash(i, seed, 4) * (h - 14);
    p.rect(i % 2 ? 2 : w - 4, down, 1, 4, '#8c5830');
  }
};

/** The board of a choice, once for its size. */
const boards = new Map<string, HTMLCanvasElement>();
function board(panel: Panel, w: number, h: number) {
  const key = `${panel} ${w} ${h}`;
  let made = boards.get(key);
  if (!made) {
    made = makeCanvas(w, h);
    const g = context(made);
    const p = new Pen(g);
    wood(p, w, h, panel.length);
    const [iw, ih] = [w - FRAME * 2, h - FRAME * 2];
    p.rect(FRAME - 1, FRAME - 1, iw + 2, ih + 2, K);
    g.save();
    g.beginPath();
    g.rect(FRAME, FRAME, iw, ih);
    g.clip();
    g.translate(FRAME, FRAME);
    paintings[panel](p, iw, ih);
    // Darker to the left, where its name is.
    for (let x = 0; x < iw * 0.5; x++)
      for (let y = 0; y < ih; y++)
        if (0.62 - x / (iw * 0.62) > BAYER[(y % 4) * 4 + (x % 4)])
          p.rect(x, y, 1, 1, 'rgba(23,17,31,0.5)');
    g.restore();
    // Brass on its corners.
    for (const [x, y, a, b] of [
      [1, 1, 1, 1],
      [w - 1, 1, -1, 1],
      [1, h - 1, 1, -1],
      [w - 1, h - 1, -1, -1],
    ]) {
      const bit = (dx: number, dy: number, bw: number, bh: number, c: string) =>
        p.rect(
          a > 0 ? x + dx : x - dx - bw,
          b > 0 ? y + dy : y - dy - bh,
          bw,
          bh,
          c
        );
      bit(1, 1, 10, 4, K);
      bit(1, 1, 4, 10, K);
      bit(1, 1, 9, 3, '#e09c30');
      bit(1, 1, 3, 9, '#e09c30');
      bit(1, 1, 8, 1, '#fff4c0');
      bit(2, 2, 1, 1, K);
    }
    boards.set(key, made);
  }
  return made;
}

const NOTE = ['#ffcf50', '#8fffe0', '#ffa6c8'];
/** The scene of the menu; `chosen` is the one that has the focus. */
export function pauseScene(still: boolean) {
  const runner = new Doll();
  const sitter = new Doll();
  const cat = makePet('cat', 0, 0, true);
  cat.facing = -1;
  const lift: number[] = [];

  /** What moves in a painting. */
  const life: Partial<
    Record<
      Panel,
      (p: Pen, w: number, h: number, t: number, on: boolean) => void
    >
  > = {
    play(p, w, h, t) {
      runner.step('run', still ? 1 : t * 9, t);
      const lap = still ? 0.72 : (t * 0.12 + 0.6) % 1;
      runner.draw(p, w * 0.36 + lap * (w * 0.64 + 20), h - 6);
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.2 + i / 6) % 1;
        p.rect(
          w * (0.1 + hash(i, 3) * 0.85),
          h - 8 - u * h * 0.7,
          1,
          1,
          u < 0.8 ? '#8fffe0' : '#3a96ac'
        );
      }
    },
    map(p, w, h, t) {
      for (let i = 0; i < 3; i++)
        cloud(
          p,
          ((t * (2 + i) + i * w * 0.4) % (w + 40)) - 20,
          h * (0.14 + i * 0.12),
          5 - i,
          '#ffffff'
        );
      // Two birds.
      for (const k of [0, 1]) {
        const x = w * 0.6 + Math.sin(t * 0.4 + k) * w * 0.2;
        const y = h * 0.3 + Math.sin(t * 0.9 + k * 2) * 4 + k * 4;
        const flap = Math.round(Math.sin(t * 9 + k * 2));
        p.rect(x - 2, y - flap, 2, 1, K);
        p.rect(x, y, 1, 1, K);
        p.rect(x + 1, y - flap, 2, 1, K);
      }
    },
    log(p, w, h, t) {
      for (let i = 0; i < 9; i++)
        if (Math.sin(t * 2 + i * 1.7) > -0.5)
          p.rect(
            Math.floor(w * 0.41 + hash(i, 1) * w * 0.3),
            Math.floor(6 + hash(i, 2) * h * 0.3),
            1,
            1,
            '#fff4dc'
          );
      // The candle, and the quill that writes.
      const x = Math.round(w * 0.78);
      const { g } = p;
      g.save();
      g.globalAlpha = 0.14 + Math.sin(t * 11) * 0.02;
      p.disc(x, h - 20, 14, '#ffc848');
      p.disc(x, h - 20, 9, '#ffe9a8');
      g.restore();
      p.box(x - 2, h - 17, 4, 9, '#fff4dc', K);
      const lean = Math.sin(t * 7) * 0.7;
      p.rect(x - 1.5, h - 20, 3, 3, '#ff8a3c');
      p.rect(x - 1 + lean * 0.5, h - 23, 2, 4, '#ffd860');
      p.rect(x - 0.5 + lean, h - 25, 1, 2, '#fff8d8');
      const at = still ? 0.4 : (t * 0.35) % 1;
      const qx = w * 0.56 + 4 + at * 8;
      const qy = h - 12 + Math.sin(t * 16) * 0.6;
      p.line(qx, qy, qx + 6, qy - 11, K, 3);
      p.line(qx, qy, qx + 6, qy - 11, '#dff4ff', 1);
      p.line(qx + 2, qy - 5, qx + 7, qy - 11, '#8ec6ff', 1);
    },
    home(p, w, h, t) {
      p.at(w * 0.84, h - 5, () => tent(p, t));
      p.at(w * 0.55, h - 4, () => fire(p, t));
    },
    sound(p, w, h, t, on) {
      const x = Math.round(w * 0.66);
      const beat = on && !still ? Math.sin(t * 8) * 0.8 : 0;
      // The record turns, and the horn breathes with it.
      p.rect(
        x - 8 + ((Math.sin(t * 6) + 1) / 2) * (on ? 12 : 0),
        h - 19,
        4,
        1,
        '#a9a2c4'
      );
      p.line(x + 9, h - 18, x + 11, h - 25, K, 4);
      p.line(x + 9, h - 18, x + 11, h - 25, '#e09c30', 2);
      for (let i = 0; i < 11; i++) {
        const r = 2 + i * 0.75 + (i > 7 ? beat : 0);
        p.ellipse(x + 11 - i * 1.3, h - 25 - i * 0.7, r * 0.7 + 1, r + 1, K);
      }
      for (let i = 0; i < 11; i++) {
        const r = 2 + i * 0.75 + (i > 7 ? beat : 0);
        p.ellipse(
          x + 11 - i * 1.3,
          h - 25 - i * 0.7,
          r * 0.7,
          r,
          i > 9
            ? '#743c20'
            : i % 4 === 1
              ? '#fff4c0'
              : i % 2
                ? '#ffcf50'
                : '#e09c30'
        );
      }
      if (on)
        for (let i = 0; i < 4; i++) {
          const u = still ? 0.2 + i * 0.2 : (t * 0.28 + i / 4) % 1;
          const nx = x - 8 - u * w * 0.24;
          const ny = h - 30 + Math.sin(u * 9 + i) * 5 - u * 6;
          p.rect(nx - 1, ny - 7, 6, 3, K);
          p.disc(nx, ny, 2.6, K);
          p.rect(nx + 1, ny - 6, 1, 6, NOTE[i % 3]);
          p.rect(nx + 1, ny - 6, 3, 1, NOTE[i % 3]);
          p.disc(nx, ny, 1.6, NOTE[i % 3]);
        }
      else {
        // So quiet that the cat sleeps.
        cat.idle = 9999;
        cat.t = t * 60;
        drawPet(p, cat, w * 0.9, h - 6);
        for (let i = 0; i < 2; i++) {
          const u = still ? 0.4 : (t * 0.3 + i / 2) % 1;
          p.text('z', w * 0.92 + u * 5, h - 26 - u * 9, '#fff4dc', {
            outline: K,
            alpha: Math.sin(u * Math.PI),
          });
        }
      }
    },
    leave(p, w, h, t) {
      runner.step('run', still ? 1 : t * 9, t);
      const lap = still ? 0.5 : (t * 0.22) % 1;
      p.g.save();
      p.g.globalAlpha = 1 - ease((lap - 0.86) / 0.14);
      runner.draw(p, w * (0.36 + lap * 0.38), h - 4);
      p.g.restore();
    },
  };

  return (
    p: Pen,
    t: number,
    w: number,
    h: number,
    choices: readonly Choice[],
    chosen: number,
    /** 0 to 1, as they are pulled up again. */
    leaving: number
  ) => {
    const { g } = p;
    const { top, spots } = layout(w, h, choices.length);
    /** How far above its place a thing still is, and how far it leans. */
    const fall = (late: number) => {
      if (still) return { up: 0, lean: 0 };
      const u = Math.max(0, t - late) / 0.42;
      const bounce =
        u < 1
          ? 1 - u * u
          : -Math.sin((u - 1) * 6) * 0.025 * Math.exp((1 - u) * 1.8);
      return {
        up: bounce * (h + 40) + leaving ** 2 * (h + 60),
        lean:
          u < 1
            ? 0
            : Math.sin((u - 1) * 5) * 0.022 * Math.exp((1 - u) * 0.7) +
              Math.sin(t * 0.9 + late * 9) * 0.0035,
      };
    };
    const rope = (x: number, from: number, to: number) => {
      for (let y = to; y > from; y -= 3) {
        p.rect(x - 1, y - 3, 4, 3, K);
        p.rect(x + (y & 1), y - 3, 2, 2, '#c8a868');
      }
    };
    const sign = fall(0);
    const sx = Math.round((w - SIGN.w) / 2);
    const sy = top - sign.up;
    rope(sx + 20, -4, sy + 6);
    rope(sx + SIGN.w - 22, -4, sy + 6);

    // Bottom row first, so that ropes go behind what they hang on.
    for (let i = choices.length - 1; i >= 0; i--) {
      const { x, y, w: bw, h: bh } = spots[i];
      const { up, lean } = fall(0.1 + i * 0.07);
      const glow = (lift[i] =
        (lift[i] ?? 0) + ((chosen === i ? 1 : 0) - (lift[i] ?? 0)) * 0.25);
      const at = y - up;
      const over = y > spots[0].y ? y - GAP - 3 : top + 25;
      for (const k of [0.16, 0.84]) {
        const rx = x + bw * k;
        // Those beside the sign hang from the roof.
        const past = y === spots[0].y && Math.abs(rx - w / 2) > SIGN.w / 2 - 4;
        rope(rx, past ? -4 : over - up, at + 3);
      }
      g.save();
      g.translate(p.snap(x + bw / 2), p.snap(at));
      g.rotate(lean + Math.sin(t * 5) * 0.006 * glow * (still ? 0 : 1));
      g.translate(-bw / 2, glow);
      if (glow > 0.02) {
        // Light all around the one that is chosen.
        g.save();
        for (const r of [6, 4, 2]) {
          g.globalAlpha = glow * 0.16;
          p.round(-r, -r, bw + r * 2, bh + r * 2, 5 + r, '#ffd860');
        }
        g.restore();
      }
      g.drawImage(board(choices[i].panel, bw, bh), 0, 0);
      const { panel, label, on = false } = choices[i];
      g.save();
      g.beginPath();
      g.rect(FRAME, FRAME, bw - FRAME * 2, bh - FRAME * 2);
      g.clip();
      g.translate(FRAME, FRAME);
      life[panel]?.(p, bw - FRAME * 2, bh - FRAME * 2, t + i, on);
      g.restore();
      if (glow > 0.02) {
        g.save();
        g.globalAlpha = glow;
        for (const [rx, ry, rw, rh] of [
          [3, 3, bw - 6, 1],
          [3, bh - 4, bw - 6, 1],
          [3, 3, 1, bh - 6],
          [bw - 4, 3, 1, bh - 6],
        ])
          p.rect(rx, ry, rw, rh, '#fff4c0');
        g.restore();
      }
      if (bw > 200)
        p.head(label, 14 + glow * 3, Math.round(bh / 2 - 5), '#fff4dc', {
          outline: K,
        });
      else
        p.text(
          label,
          11 + glow * 3,
          // Up in the sky, where the fire burns under it.
          panel === 'home' ? FRAME + 3 : bh - FRAME - 14,
          glow > 0.5 ? '#ffe27a' : '#fff4dc',
          { outline: K }
        );
      g.restore();
    }

    // The sign over them, with leaves on it, and someone who takes a break.
    g.save();
    g.translate(p.snap(sx + SIGN.w / 2), p.snap(sy));
    g.rotate(sign.lean);
    g.translate(-SIGN.w / 2, 0);
    sitter.step('ride', 0, t);
    g.drawImage(signboard(), 0, 0);
    sitter.draw(p, SIGN.w - 34, 6, { blink: t % 3.7 < 0.13, flip: true });
    for (let i = 0; i < 15; i++) {
      const x = 5 + (i < 8 ? i * 5 : SIGN.w - 48 + (i - 8) * 6);
      const long = 2 + hash(i, 5) * 6;
      const sway = still ? 0 : Math.sin(t * 1.4 + i) * 0.8;
      for (let k = 0; k < long; k++) {
        const lx = x + (sway * k) / long;
        p.rect(lx - 1, 2 + k * 2, 3, 2, k % 2 ? '#3c8c44' : '#62b84a');
        p.rect(lx - 1, 2 + k * 2, 1, 1, '#a4e468');
      }
    }
    p.head('paused', SIGN.w / 2, 10, '#fff4dc', {
      align: 'center',
      outline: K,
    });
    // Two lanterns that swing, each in its own time.
    for (const way of [-1, 1]) {
      g.save();
      g.translate(SIGN.w / 2 + way * Math.min(SIGN.w / 2 + 7, w / 2 - 14), 8);
      p.rect(way > 0 ? -9 : 0, -1, 9, 3, K);
      p.rect(way > 0 ? -9 : 1, 0, 8, 1, '#8791ab');
      g.rotate(still ? 0 : Math.sin(t * 1.9 + way) * 0.13 + sign.lean * -5);
      g.globalAlpha = 0.13 + Math.sin(t * 7 + way) * 0.015;
      p.disc(0, 13, 17, '#ffc848');
      p.disc(0, 13, 11, '#ffe27a');
      g.globalAlpha = 1;
      lamp(p, 0, 1);
      g.restore();
    }
    g.restore();
  };
}

let made: HTMLCanvasElement | undefined;
const signboard = () => {
  if (made) return made;
  made = makeCanvas(SIGN.w, SIGN.h);
  const p = new Pen(context(made));
  wood(p, SIGN.w, SIGN.h, 3);
  p.round(5, 5, SIGN.w - 10, SIGN.h - 10, 3, K);
  p.round(6, 6, SIGN.w - 12, SIGN.h - 12, 2, '#2c4a5e');
  p.rect(8, 6, SIGN.w - 16, 1, '#5a8aa0');
  for (let i = 0; i < 40; i++)
    p.rect(
      8 + hash(i, 1) * (SIGN.w - 24),
      8 + hash(i, 2) * (SIGN.h - 17),
      3 + hash(i, 3) * 6,
      1,
      i % 2 ? '#345670' : '#274254'
    );
  return made;
};
const lamp = (p: Pen, x: number, y: number) => {
  p.rect(x - 0.5, y - 2, 1, 5, K);
  p.round(x - 4, y + 3, 8, 4, 2, K);
  p.rect(x - 3, y + 4, 6, 2, '#8791ab');
  p.round(x - 4, y + 7, 8, 10, 1, K);
  p.rect(x - 3, y + 7, 6, 8, '#ffb43c');
  p.rect(x - 2, y + 8, 4, 6, '#ffe27a');
  p.rect(x - 1, y + 10, 2, 4, '#ffffff');
  p.rect(x - 5, y + 15, 10, 3, K);
  p.rect(x - 4, y + 16, 8, 1, '#8791ab');
};
