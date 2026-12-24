/* The mouse and the controller, as they show up in hints and on the board. */
import { K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

/** 11 by 12, with the left button lit. */
export function drawMouse(p: Pen, x: number, y: number, down = false) {
  p.rect(x + 2, y, 7, 12, K);
  p.rect(x + 1, y + 1, 9, 10, K);
  p.rect(x, y + 2, 11, 7, K);
  p.rect(x + 2, y + 1, 7, 10, '#fff4dc');
  p.rect(x + 1, y + 3, 9, 6, '#fff4dc');
  p.rect(x + 1, y + 3, 4, 3, down ? '#d98a1f' : '#ffc93d');
  p.rect(x + 2, y + 1, 3, 3, down ? '#d98a1f' : '#ffc93d');
  p.rect(x + 1, y + 6, 9, 1, K);
  p.rect(x + 5, y + 1, 1, 5, K);
  p.rect(x + 2, y + 10, 7, 1, '#c8b89a');
  p.rect(x + 1, y + 9, 1, 1, K);
  p.rect(x + 9, y + 9, 1, 1, K);
}

/** Whose controller it is: that decides what is written on its buttons. */
export type Brand = 'xbox' | 'playstation' | 'nintendo';
/** The names on an Xbox controller stand for the places of the buttons. */
export type PadButton =
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'LB'
  | 'RB'
  | 'LT'
  | 'RT'
  | 'RS'
  | 'view'
  | 'menu'
  | 'down';

const LABELS: Record<Brand, Partial<Record<PadButton, string>>> = {
  xbox: {},
  playstation: { LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', RS: 'R3' },
  // The other way round, and the two at the top are called Z.
  nintendo: {
    A: 'B',
    B: 'A',
    X: 'Y',
    Y: 'X',
    LB: 'L',
    RB: 'R',
    LT: 'ZL',
    RT: 'ZR',
  },
};
const XBOX: Record<string, string> = {
  A: '#6ad06a',
  B: '#f0705a',
  X: '#5aa8f0',
  Y: '#ffd050',
};
const [LIGHT, DARK] = ['#e6e4ee', '#343044'];
/** Cross, circle, square and triangle, in seven by seven. */
const SHAPES: Record<string, readonly [color: string, rows: string[]]> = {
  A: [
    '#a8ccff',
    [
      '#.....#',
      '.#...#.',
      '..#.#..',
      '...#...',
      '..#.#..',
      '.#...#.',
      '#.....#',
    ],
  ],
  B: [
    '#ff7a72',
    [
      '..###..',
      '.#...#.',
      '#.....#',
      '#.....#',
      '#.....#',
      '.#...#.',
      '..###..',
    ],
  ],
  X: [
    '#f49ad0',
    [
      '#######',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#######',
    ],
  ],
  Y: [
    '#5ee0b0',
    [
      '...#...',
      '...#...',
      '..#.#..',
      '..#.#..',
      '.#...#.',
      '.#...#.',
      '#######',
    ],
  ],
};
const isFace = (name: PadButton) => 'ABXY'.includes(name);

/** What to call one in a sentence. */
export const wordFor = (name: PadButton, brand: Brand) =>
  brand === 'playstation' && isFace(name)
    ? { A: 'cross', B: 'circle', X: 'square', Y: 'triangle' }[name as 'A']
    : (LABELS[brand][name] ?? name);

const widthOf = (p: Pen, name: PadButton, brand: Brand) =>
  isFace(name)
    ? 11
    : ['view', 'menu', 'down'].includes(name)
      ? 13
      : p.width(LABELS[brand][name] ?? name) + 7;

/** One button as it is on that controller; 11 high. Says how wide it is. */
export function drawButton(
  p: Pen,
  x: number,
  y: number,
  name: PadButton,
  brand: Brand
) {
  const w = widthOf(p, name, brand);
  if (name === 'down') {
    // The cross, with its lower arm lit.
    p.rect(x + 4, y, 5, 11, K);
    p.rect(x + 1, y + 3, 11, 5, K);
    p.rect(x + 5, y + 1, 3, 9, LIGHT);
    p.rect(x + 2, y + 4, 9, 3, LIGHT);
    p.rect(x + 5, y + 6, 3, 4, '#ffc93d');
    return w;
  }
  if (name === 'view' || name === 'menu') {
    p.rect(x + 2, y + 1, w - 4, 9, K);
    p.rect(x, y + 3, w, 5, K);
    p.rect(x + 1, y + 2, w - 2, 7, K);
    p.rect(x + 2, y + 2, w - 4, 7, DARK);
    p.rect(x + 1, y + 3, w - 2, 5, DARK);
    if (brand === 'nintendo') {
      p.rect(x + 4, y + 5, 5, 1, LIGHT);
      if (name === 'menu') p.rect(x + 6, y + 3, 1, 5, LIGHT);
    } else if (name === 'menu')
      for (const row of [3, 5, 7]) p.rect(x + 4, y + row, 5, 1, LIGHT);
    else if (brand === 'playstation')
      for (const [dx, dy] of [
        [3, 3],
        [4, 4],
        [6, 3],
        [6, 4],
        [9, 3],
        [8, 4],
        [6, 6],
        [5, 7],
        [7, 7],
      ])
        p.rect(x + dx, y + dy, 1, 1, LIGHT);
    else {
      // Two windows, one behind the other.
      p.rect(x + 3, y + 3, 5, 4, LIGHT);
      p.rect(x + 4, y + 4, 3, 2, DARK);
      p.rect(x + 5, y + 5, 5, 3, LIGHT);
      p.rect(x + 6, y + 6, 3, 1, DARK);
    }
    return w;
  }
  const text = LABELS[brand][name] ?? name;
  if (!isFace(name)) {
    // Shoulders are round at the top, triggers bulge at the bottom.
    const under = name[1] === 'T';
    p.rect(x + 2, y, w - 4, 11, K);
    p.rect(x + 1, y + 1, w - 2, under ? 9 : 10, K);
    p.rect(x, y + (under ? 1 : 3), w, under ? 7 : 8, K);
    p.rect(x + 2, y + 1, w - 4, 9, LIGHT);
    p.rect(x + 1, y + (under ? 2 : 3), w - 2, under ? 6 : 7, LIGHT);
    p.rect(x + 2, y + 9, w - 4, 1, '#a8a4ba');
    p.text(text, x + w / 2 + 0.5, y, K, { align: 'center' });
    return w;
  }
  const colored = brand === 'xbox';
  const c = colored ? XBOX[name] : brand === 'playstation' ? DARK : LIGHT;
  p.rect(x + 3, y, w - 6, 11, K);
  p.rect(x + 1, y + 1, w - 2, 9, K);
  p.rect(x, y + 3, w, 5, K);
  p.rect(x + 3, y + 1, w - 6, 9, c);
  p.rect(x + 1, y + 3, w - 2, 5, c);
  p.rect(x + 2, y + 2, w - 4, 7, c);
  if (brand === 'playstation') {
    const [color, rows] = SHAPES[name];
    rows.forEach((row, j) => {
      for (let i = 0; i < 7; i++)
        if (row[i] === '#') p.rect(x + 2 + i, y + 2 + j, 1, 1, color);
    });
  } else {
    p.rect(x + 3, y + 1, w - 6, 1, '#ffffff');
    p.text(text, x + w / 2, y, K, { align: 'center' });
  }
  return w;
}

/** A key of the keyboard, or that button if there is a controller. */
export function drawKey(
  p: Pen,
  x: number,
  y: number,
  name: string,
  brand?: Brand
) {
  if (brand) return drawButton(p, x, y, name as PadButton, brand);
  const w = Math.max(11, p.width(name) + 6);
  p.box(x, y - 1, w, 13, '#fff4dc', K, '#ffffff', '#c8b89a');
  p.text(name, x + w / 2, y, K, { align: 'center' });
  return w;
}

/** A line with buttons in it, like `{A} starts`, around its middle. */
export function drawHint(
  p: Pen,
  line: string,
  x: number,
  y: number,
  color: string,
  brand: Brand,
  back?: (left: number, w: number) => void
) {
  const parts = line.split(/\{(\w+)\}/);
  const wide = parts.map((part, i) =>
    i % 2 ? widthOf(p, part as PadButton, brand) + 2 : p.width(part)
  );
  const all = wide.reduce((a, b) => a + b, 0);
  let left = Math.round(x - all / 2);
  back?.(left, all);
  parts.forEach((part, i) => {
    if (i % 2) drawButton(p, left, y, part as PadButton, brand);
    else if (part) p.text(part, left, y, color);
    left += wide[i];
  });
}

/** 17 by 11. */
export function drawPad(p: Pen, x: number, y: number, brand?: Brand) {
  const [body, light] =
    brand === 'playstation'
      ? ['#e6e4ee', '#ffffff']
      : brand === 'xbox'
        ? ['#4c4a58', '#6e6c7e']
        : ['#8d93a6', '#d7dbe6'];
  p.rect(x + 2, y, 13, 8, K);
  p.rect(x, y + 2, 17, 8, K);
  p.rect(x + 3, y + 1, 11, 6, body);
  p.rect(x + 1, y + 3, 15, 4, body);
  p.rect(x + 1, y + 7, 4, 2, body);
  p.rect(x + 12, y + 7, 4, 2, body);
  p.rect(x + 3, y + 1, 11, 1, light);
  if (brand === 'playstation') p.rect(x + 6, y + 2, 5, 2, '#4a9cf0');
  p.rect(x + 3, y + 4, 3, 1, K);
  p.rect(x + 4, y + 3, 1, 3, K);
  const [a, b, c] =
    brand === 'playstation'
      ? ['#5ec8a0', '#e0605a', '#5a8ae0']
      : ['#ffd050', '#f0705a', '#6ad06a'];
  p.rect(x + 12, y + 3, 1, 1, a);
  p.rect(x + 13, y + 4, 1, 1, b);
  p.rect(x + 12, y + 5, 1, 1, c);
  p.rect(x + 11, y + 4, 1, 1, brand === 'playstation' ? '#e08ac0' : '#5aa8f0');
}
