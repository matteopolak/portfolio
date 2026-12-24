/* What the minigames stand on, hang from and come out of. */
import { art, column, figure, K, panel } from './parts.ts';
import { rgb, type Pen } from './pix.ts';
import { PH, PW } from './play.ts';

/** Darker below zero, lighter above. */
const mix = (hex: string, by: number) =>
  `rgb(${rgb(hex).map((v) => Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by))})`;
/** Posts 8 wide from `y` down to the floor. */
export function posts(
  p: Pen,
  xs: readonly number[],
  y: number,
  color = '#5a6070'
) {
  const tone = [mix(color, -0.35), color, mix(color, 0.4)] as const;
  for (const x of xs) column(p, x + 4, y, PH - y, tone);
}

/** A beam on two posts, for whatever comes down from above. */
export function gantry(p: Pen) {
  posts(p, [-10, PW + 2], 0);
  p.box(-14, -8, PW + 28, 9, '#8a5a34', K, '#dba566', '#5c3823');
  for (let x = -8; x < PW + 10; x += 24) p.rect(x, -4, 2, 2, '#3b2a20');
}

/** Both ends of a belt, so that things have somewhere to come from. */
export function housings(p: Pen, y: number) {
  for (const x of [-22, PW + 2]) {
    panel(p, x, y, 20, PH - y, ['#2c3040', '#4a5064', '#8d93a6'], false);
    for (let k = 0; k < 3; k++) {
      p.rect(x + 5, y + 6 + k * 5, 10, 2, '#2c3040');
      p.rect(x + 5, y + 8 + k * 5, 10, 1, '#8d93a6');
    }
  }
}

/** A framed board on two legs. */
export function board(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  face: string,
  frame: string
) {
  if (y + h < PH - 4) posts(p, [x + 12, x + w - 20], y + h - 4, frame);
  p.box(x, y, w, h, frame, K, 'rgba(255,255,255,0.35)', 'rgba(0,0,0,0.3)');
  p.box(x + 3, y + 3, w - 6, h - 6, face, K);
}

const table = art(17, 16, 8, 15, (p) => {
  p.box(5, 6, 7, 10, '#3a3548', K, '#6a6480', '#241d33');
  p.box(3, 13, 11, 3, '#5a5468', K, '#8d87a0');
  p.box(0, 2, 17, 6, '#8d93a6', K, '#d7dbe6', '#5a5468');
  p.rect(2, 5, 2, 1, '#5ec26a');
});
const stick = art(5, 10, 2.5, 9, (p) => {
  p.rect(1, 3, 3, 7, K);
  p.rect(2, 4, 1, 6, '#d7dbe6');
  p.disc(2.5, 2.5, 2.5, K);
  p.disc(2.5, 2.5, 1.5, '#e23d3d');
  p.rect(1, 1, 1, 1, '#ffb0a0');
});
/** What he works a game from, in front of him; he stands at (x, y). */
export function drawDesk(
  p: Pen,
  x: number,
  y: number,
  flip: boolean,
  { x: dx, y: dy, go }: { x: number; y: number; go: number }
) {
  const at = x + (flip ? -13 : 13);
  stick(p, at - 3, y - 12 + dy, dx * 0.55);
  const top = y - 16 + (go > 0.4 ? 2 : 0);
  p.box(at + 1, top, 6, 5, '#ffc93d', K, '#fff0a8');
  table(p, at, y);
}

const head = art(28, 15, 14, 0, (p) => {
  // A pulley on top, a body with stripes, and a joint for each jaw.
  p.disc(14, 4, 4, K);
  p.disc(14, 4, 3, '#8d93a6');
  p.disc(14, 4, 1, K);
  p.box(3, 5, 22, 8, '#ffc93d', K, '#fff0a8', '#c8862c');
  for (let i = 0; i < 4; i++) p.rect(6 + i * 5, 7, 2, 4, '#3a3248');
  for (const x of [5, 23]) {
    p.disc(x, 11, 3, K);
    p.disc(x, 11, 2, '#d7dbe6');
    p.rect(x, 10, 1, 1, K);
  }
});
/** The right one: out, down, and in again at the tip. */
const jaw = art(14, 30, 2, 2, (p) => {
  const bones = [
    [2, 2, 9, 9],
    [9, 9, 9, 21],
    [9, 21, 5, 26],
  ] as const;
  for (const [a, b, c, d] of bones) p.line(a, b, c, d, K, 6);
  for (const [a, b, c, d] of bones) p.line(a, b, c, d, '#8d93a6', 4);
  for (const [a, b, c, d] of bones) p.line(a - 1, b, c - 1, d, '#d7dbe6', 1);
  p.disc(9, 10, 2, '#5a6078');
  p.rect(8, 9, 1, 1, '#ffffff');
  // A rubber pad on the inside.
  p.box(5, 14, 4, 7, '#e2574a', K, '#ff9a8a');
});
/**
 * A grabber with its joints 11 below (x, y). `open` is 1 for wide open, 0
 * around a crate and -1 for nothing between the jaws; `load` hangs in it.
 */
export function grabber(
  p: Pen,
  x: number,
  y: number,
  open: number,
  turn = 0,
  load?: () => void
) {
  const { g } = p;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.rotate(turn);
  load?.();
  for (const side of [1, -1]) {
    g.save();
    g.scale(side, 1);
    jaw(p, 9, 11, -open * (open > 0 ? 0.5 : 0.42));
    g.restore();
  }
  head(p, 0, 0);
  g.restore();
}

/** A horseshoe on a hook, its ends 13 below the hook. */
const horseshoe = art(20, 18, 10, 4, (p) => {
  p.disc(10, 3, 3, K);
  p.disc(10, 3, 2, '#d7dbe6');
  p.rect(9, 2, 2, 2, K);
  p.disc(10, 12, 8, K);
  p.rect(2, 12, 16, 6, K);
  p.disc(10, 12, 7, '#a82a3c');
  p.rect(3, 12, 14, 2, '#a82a3c');
  p.disc(9, 11, 6, '#e2484a');
  p.rect(3, 12, 3, 2, '#e2484a');
  p.rect(6, 6, 5, 1, '#ff9a8a');
  p.rect(4, 9, 1, 4, '#ff9a8a');
  for (const x of [3, 13]) {
    p.rect(x, 14, 4, 3, '#c8d0de');
    p.rect(x, 14, 1, 3, '#ffffff');
    p.rect(x + 3, 14, 1, 3, '#8d93a6');
  }
  // Nothing between its legs.
  p.round(7, 9, 6, 9, 2, K);
  p.g.clearRect(8, 11, 4, 7);
});
/**
 * A magnet that hangs from (x, y); what it holds starts 13 below. `on` is how
 * much current there is, `load` hangs from it.
 */
export function magnet(
  p: Pen,
  x: number,
  y: number,
  on: number,
  t: number,
  turn = 0,
  load?: () => void
) {
  const { g } = p;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.rotate(turn);
  load?.();
  horseshoe(p, 0, 0);
  if (on > 0.3) {
    // Sparks beside its ends, a few at a time.
    const n = Math.floor(t * 14);
    for (const side of [-1, 1])
      for (let i = 0; i < 2; i++) {
        if ((n + i + (side > 0 ? 1 : 0)) % 3 === 0) continue;
        const far = 9 + i * 2 + ((n + i) % 2);
        p.rect(side * far - 0.5, 8 + i * 3 - (n % 2), 1, 2, '#fff0a0');
        p.rect(side * far + side - 0.5, 9 + i * 3 - (n % 2), 1, 1, '#7ad3e8');
      }
  }
  g.restore();
}

const barrel = art(54, 28, 16, 14, (p) => {
  // Thicker at the back, a collar, a tube and a flared mouth.
  const tube = (x: number, w: number, r: number) => {
    p.rect(x - 1, 14 - r - 1, w + 2, r * 2 + 2, K);
    const bands = [
      '#d8f4ff',
      '#8ccaee',
      '#5a9ac8',
      '#5a9ac8',
      '#41789f',
      '#2c5878',
    ];
    for (let i = 0; i < r * 2; i++)
      p.rect(x, 14 - r + i, w, 1, bands[Math.floor((i / (r * 2)) * 6)]);
  };
  tube(16, 26, 7);
  tube(8, 12, 10);
  tube(22, 4, 9);
  tube(42, 9, 10);
  p.rect(51, 5, 1, 18, K);
  p.rect(45, 5, 1, 18, '#2c5878');
  for (const y of [7, 19]) p.rect(12, y, 2, 2, '#ffc93d');
  p.disc(4, 14, 4, K);
  p.disc(4, 14, 3, '#ffc93d');
  p.rect(2, 12, 2, 2, '#fff0a8');
});
const wheel = art(23, 23, 11.5, 11.5, (p) => {
  p.disc(11.5, 11.5, 11.5, K);
  p.disc(11.5, 11.5, 10.5, '#c08a50');
  p.disc(11.5, 11.5, 8, K);
  p.disc(11.5, 11.5, 7, '#5c3823');
  for (let i = 0; i < 3; i++) {
    const [x, y] = [Math.cos(i * 1.047) * 9, Math.sin(i * 1.047) * 9];
    p.line(11.5 - x, 11.5 - y, 11.5 + x, 11.5 + y, '#dba566', 2);
  }
  p.disc(11.5, 11.5, 3.5, K);
  p.disc(11.5, 11.5, 2.5, '#ffc93d');
});
const carriage = art(48, 30, 24, 30, (p) => {
  const side = [
    [5, 26],
    [14, 6],
    [30, 6],
    [44, 26],
  ] as const;
  p.poly(
    [
      [2, 29],
      [12, 3],
      [32, 3],
      [47, 29],
    ],
    K
  );
  p.poly(side, '#8a5a34');
  p.rect(14, 6, 16, 1, '#dba566');
  for (let y = 12; y < 26; y += 6)
    p.rect(12 - (y - 12) / 3, y, 21 + y * 0.6, 1, '#5c3823');
  p.rect(8, 23, 32, 3, '#5c3823');
});
/**
 * The paint cannon on its wheels, standing at (x, y), aimed along `turn`.
 * `shot` goes from 0 to 1 after a shot, `load` is the colour in its tank.
 */
export function drawCannon(
  p: Pen,
  x: number,
  y: number,
  turn: number,
  shot: number,
  load: string,
  full = 1
) {
  const left = Math.cos(turn) < 0;
  const way = left ? -1 : 1;
  const kick =
    shot < 1
      ? Math.sin(Math.min(1, shot * 1.6) * Math.PI) * (1 - shot * 0.4)
      : 0;
  const back = kick * -3 * way;
  const { g } = p;
  // A glass tank with what it is loaded with, behind the barrel.
  p.box(x + back - way * 17 - 7, y - 47, 14, 20, '#26323e', K, '#d7dbe6');
  p.rect(x + back - way * 17 - 5, y - 30 - 13 * full, 10, 13 * full, load);
  p.rect(x + back - way * 17 - 4, y - 44, 1, 12, 'rgba(255,255,255,0.6)');
  p.box(x + back - way * 17 - 4, y - 50, 8, 4, '#ffc93d', K);
  carriage(p, x + back, y - 3, 0, way, 1);
  g.save();
  g.translate(p.snap(x + back), p.snap(y - 31));
  g.rotate(turn);
  if (left) g.scale(1, -1);
  // Swells as it fires, and the mouth smokes in that colour.
  barrel(p, -kick * 7, 0, 0, 1 - kick * 0.1, 1 + kick * 0.14);
  if (shot < 1) {
    g.globalAlpha = 1 - shot;
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.32;
      const far = 38 + shot * (14 + (i % 3) * 6);
      const size = Math.round(4 - shot * 3);
      p.rect(
        Math.cos(a) * far,
        Math.sin(a) * far * 0.8,
        size,
        size,
        i % 2 ? load : '#fff4dc'
      );
    }
  }
  g.restore();
  for (const side of [-13, 13])
    wheel(p, x + side + back, y - 10, (back + x) / 9);
}

const targets = new Map<string, ReturnType<typeof art>>();
/** A target to be hit with one colour. */
export function drawTarget(
  p: Pen,
  x: number,
  y: number,
  color: string,
  turn = 0,
  size = 1
) {
  let it = targets.get(color);
  if (!it) {
    it = art(31, 31, 15.5, 15.5, (q) => {
      for (const [r, c] of [
        [15.5, K],
        [14.5, color],
        [11.5, K],
        [10.5, '#fff4dc'],
        [7.5, K],
        [6.5, color],
        [3.5, K],
        [2.5, '#fff4dc'],
      ] as const)
        q.disc(15.5, 15.5, r, c);
      // Lit from the top left.
      for (let i = 0; i < 8; i++) {
        const a = Math.PI + 0.25 + i * 0.15;
        q.rect(15 + Math.cos(a) * 13, 15 + Math.sin(a) * 13, 1, 1, '#ffffff');
      }
    });
    targets.set(color, it);
  }
  it(p, x, y, turn, size);
}

/** Of two who write together: the colour of each, its shade and its light. */
const TYPES = [
  { c: '#f0508e', d: '#a82a5c', l: '#ffb0cc' },
  { c: '#3f8ae0', d: '#23569c', l: '#a8d0ff' },
] as const;
/** The usual arrow: straight on the left, a notch, and a short tail. */
const ARROW = [
  'l',
  'lc',
  'lcc',
  'lccc',
  'lcccc',
  'lccccc',
  'lcccccc',
  'lccccccc',
  'lcccddd',
  'lcdcc',
  'ld.dcc',
  'd..dcc',
  '....d',
];
const pointers = TYPES.map((tones) => figure(ARROW, tones));
/** A mouse pointer whose tip is at (x, y). */
export function drawPointer(p: Pen, who: number, x: number, y: number) {
  p.g.drawImage(pointers[who](), p.snap(x) - 1, p.snap(y) - 1);
}
/** Where one of them writes. */
export const drawCaret = (p: Pen, who: number, x: number, y: number, h = 8) =>
  p.rect(x, y, 1, h, TYPES[who].d);

/** A mound with a door in it, standing on (0, 3). */
export const burrow = art(26, 18, 13, 15, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, '#7a4c2e'],
  ] as const)
    for (let y = -grow; y < 14 + grow; y++) {
      const half = Math.round(
        12 * Math.sqrt(1 - ((13 - y) / (14 + grow)) ** 2)
      );
      p.rect(13 - half - grow, 2 + y, (half + grow) * 2, 1, c);
    }
  for (let y = 0; y < 12; y++) {
    const half = Math.round(11 * Math.sqrt(1 - ((13 - y) / 14) ** 2));
    p.rect(13 - half, 2 + y, half + 2, 1, y < 5 ? '#c4915a' : '#a06a40');
  }
  for (const [x, y] of [
    [6, 9],
    [18, 7],
    [20, 12],
    [9, 5],
  ])
    p.rect(x, y, 2, 1, '#5a3620');
  // Grass on top.
  p.rect(8, 2, 10, 2, '#6ab04a');
  p.rect(6, 3, 14, 1, '#4f8c3a');
  for (const x of [8, 12, 16]) p.rect(x, 0, 1, 3, '#8fe06a');
  p.disc(13, 12, 4, K);
  p.rect(9, 12, 8, 4, K);
});
export const burger = art(30, 24, 15, 23, (p) => {
  const layer = (y: number, h: number, half: number, c: string, d: string) => {
    p.rect(15 - half - 1, y, half * 2 + 2, h, K);
    p.rect(15 - half, y, half * 2, h, c);
    p.rect(15 - half, y + h - 1, half * 2, 1, d);
  };
  p.ellipse(15, 10, 13, 10, K);
  p.ellipse(15, 10, 12, 9, '#e08a3a');
  p.ellipse(13, 8, 9, 6, '#f4ac5a');
  for (const [x, y] of [
    [9, 5],
    [14, 3],
    [19, 5],
    [12, 7],
    [17, 8],
  ])
    p.rect(x, y, 2, 1, '#fff0c8');
  p.g.clearRect(0, 10, 30, 14);
  layer(10, 2, 13, '#7ad05a', '#4f9a3d');
  layer(12, 2, 12, '#ffd050', '#d99a2a');
  layer(14, 4, 12, '#7a4428', '#54301c');
  layer(18, 4, 12, '#f0a04c', '#b8702c');
  for (let x = 4; x < 27; x += 5) p.rect(x, 12, 3, 1, '#7ad05a');
  p.rect(4, 22, 22, 1, K);
});

/** Seen from the side, its lens points down; that ends 34 below the hook. */
export const camera = art(48, 36, 24, 1, (p) => {
  // The flash on an arm beside it points down too.
  p.rect(36, 9, 9, 3, K);
  p.round(37, 11, 10, 11, 2, K);
  p.round(38, 12, 8, 9, 1, '#5a5468');
  p.rect(38, 19, 8, 2, '#fff0a8');
  // Shoe, body with a grip, and a stripe.
  p.round(17, 0, 14, 6, 2, K);
  p.round(18, 1, 12, 4, 1, '#8d93a6');
  p.round(4, 4, 34, 17, 4, K);
  p.round(5, 5, 32, 15, 3, '#4a4260');
  p.rect(7, 5, 28, 1, '#a8a2bc');
  p.round(6, 7, 7, 11, 2, '#2c2438');
  for (const y of [9, 12, 15]) p.rect(7, y, 5, 1, '#5a5468');
  p.rect(14, 9, 23, 3, '#e07a30');
  p.rect(33, 14, 2, 2, '#8ff0a8');
  // Rings of the lens, each wider, and glass at the very bottom.
  for (const [y, h, half, mid, light] of [
    [20, 4, 7, '#6a6480', '#a8a2bc'],
    [23, 5, 9, '#3a3248', '#6a6480'],
    [27, 5, 11, '#6a6480', '#d7dbe6'],
  ] as const) {
    p.round(22 - half, y, half * 2, h, 1, K);
    p.rect(23 - half, y + 1, half * 2 - 2, h - 2, mid);
    p.rect(24 - half, y + 1, 2, h - 2, light);
  }
  p.ellipse(22, 32, 10, 3, K);
  p.ellipse(22, 32, 8, 2, '#5a9af0');
  p.rect(16, 31, 5, 1, '#d8ecff');
});
