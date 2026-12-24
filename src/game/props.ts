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

type Ramp = readonly [string, string, string, string, string, string];
const TUBE: Ramp = [
  '#a8e4ec',
  '#4fb0c0',
  '#2f8298',
  '#235f78',
  '#1a4258',
  '#2c6478',
];
const BRASS: Ramp = [
  '#fff4c0',
  '#ffcf50',
  '#e09c30',
  '#b06c24',
  '#743c20',
  '#a86830',
];
/** Half as thick as this, from its back to its mouth. */
const bore = (x: number) =>
  x < 13
    ? 4 + 8 * Math.sin((x / 13) * 1.9)
    : x < 46
      ? 11.4 - (x - 13) * 0.115
      : 8 + ((x - 46) / 8) ** 1.6 * 5;
const barrel = art(66, 32, 22, 16, (p) => {
  const ring = (x: number) =>
    (x > 11 && x < 16) || (x > 28 && x < 31) || x > 51;
  const half = (x: number) => Math.round(bore(x) + (ring(x) ? 1 : 0));
  // The knob at its back.
  p.disc(4, 16, 4.6, K);
  p.disc(4, 16, 3.6, BRASS[2]);
  p.disc(3, 15, 1.8, BRASS[0]);
  for (let x = 0; x < 55; x++)
    for (const d of [-1, 0, 1]) {
      const h = half(Math.max(0, Math.min(54, x + d))) + (d ? 0 : 1);
      p.rect(8 + x, 16 - h, 1, h * 2, K);
    }
  p.rect(62, 5, 2, 22, K);
  for (let x = 0; x < 55; x++) {
    const h = half(x);
    const tones = ring(x) ? BRASS : TUBE;
    for (let y = -h; y < h; y++) {
      const v = (y + h) / (h * 2);
      p.rect(
        8 + x,
        16 + y,
        1,
        1,
        tones[
          v < 0.1
            ? 1
            : v < 0.24
              ? 0
              : v < 0.42
                ? 1
                : v < 0.62
                  ? 2
                  : v < 0.8
                    ? 3
                    : v < 0.93
                      ? 4
                      : 5
        ]
      );
    }
  }
  // Rivets on the thick part.
  for (const y of [11, 16, 21]) {
    p.rect(27, y, 2, 2, TUBE[4]);
    p.rect(27, y, 1, 1, TUBE[0]);
  }
});
const wheel = art(29, 29, 14.5, 14.5, (p) => {
  const c = 14.5;
  p.disc(c, c, 14.5, K);
  p.disc(c, c, 13.5, '#7c86a0');
  p.disc(c - 0.5, c - 0.5, 12.5, '#b98452');
  p.disc(c, c, 10, K);
  // What is between the spokes is open.
  for (let y = 5; y < 24; y++)
    for (let x = 5; x < 24; x++)
      if (Math.hypot(x + 0.5 - c, y + 0.5 - c) < 9) p.g.clearRect(x, y, 1, 1);
  for (let i = 0; i < 4; i++) {
    const [x, y] = [Math.cos(i * 0.785) * 10, Math.sin(i * 0.785) * 10];
    p.line(c - x, c - y, c + x, c + y, K, 4);
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = [Math.cos(i * 0.785) * 10.5, Math.sin(i * 0.785) * 10.5];
    p.line(c - x, c - y, c + x, c + y, '#dcae74', 2);
  }
  p.disc(c, c, 4.5, K);
  p.disc(c, c, 3.5, BRASS[2]);
  p.disc(c - 1, c - 1, 1.6, BRASS[0]);
});
/** Two cheeks of wood with a long tail, pointing right. */
const carriage = art(74, 34, 44, 33, (p) => {
  const shape = (d: number) =>
    [
      [2 - d, 31 + d],
      [6 - d, 25 - d],
      [30, 10 - d],
      [38, 2 - d],
      [52 + d, 2 - d],
      [60 + d, 18],
      [60 + d, 24 + d],
      [28, 25 + d],
      [12, 32 + d],
    ] as const;
  p.poly(shape(1), K);
  p.poly(shape(0), '#8f6040');
  p.line(8, 25, 31, 11, '#dcae74', 2);
  p.line(31, 11, 39, 3, '#dcae74', 2);
  p.line(13, 30, 29, 23, '#5c3823', 2);
  p.rect(29, 22, 30, 2, '#5c3823');
  // Iron straps.
  for (const [x, y, h] of [
    [21, 16, 11],
    [51, 3, 20],
  ]) {
    p.rect(x, y, 4, h, K);
    p.rect(x + 1, y, 2, h, '#8e98b0');
    p.rect(x + 1, y + 3, 1, 1, '#ffffff');
  }
});

/** The glass it is loaded from: round, with a wave in it when it is shaken. */
function flask(
  p: Pen,
  x: number,
  y: number,
  load: string,
  full: number,
  wave: number
) {
  p.rect(x - 4, y - 14, 8, 6, K);
  p.rect(x - 3, y - 13, 6, 4, BRASS[2]);
  p.rect(x - 3, y - 13, 6, 1, BRASS[0]);
  p.disc(x, y, 10, K);
  p.disc(x, y, 9, '#33465a');
  for (let dx = -8; dx < 8; dx++) {
    const h = Math.sqrt(64 - (dx + 0.5) ** 2);
    const top = Math.max(
      -h,
      8 - full * 14 + Math.sin(dx * 0.6 + wave * 9) * wave * 2.4
    );
    if (top >= h) continue;
    p.rect(x + dx, y + top, 1, h - top, load);
    p.rect(x + dx, y + top, 1, 1, 'rgba(255,255,255,0.55)');
    if (dx > 3) p.rect(x + dx, y + top, 1, h - top, 'rgba(20,10,40,0.25)');
  }
  p.line(x - 6, y - 2, x - 3, y - 6, '#ffffff', 2);
  p.rect(x - 6, y + 2, 1, 2, 'rgba(255,255,255,0.7)');
}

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
  full = 1,
  /** The colour it fired last. */
  fired = load
) {
  const way = Math.cos(turn) < 0 ? -1 : 1;
  const { g } = p;
  // Jumps back at once, and rolls to where it was.
  const after = (u: number, fast: number) =>
    u >= 1 ? 0 : u < fast ? u / fast : (1 - (u - fast) / (1 - fast)) ** 2;
  const kick = after(shot, 0.12);
  const roll = after(shot, 0.3) * 5;
  const nose = Math.sin(kick * Math.PI) * 0.05;
  g.save();
  g.translate(p.snap(x - roll * way), y);
  if (way < 0) g.scale(-1, 1);
  const aim = way < 0 ? Math.PI - turn : turn;
  flask(p, -23, -31 - kick * 2, load, full, kick);
  carriage(p, 0, -2);
  // A hose from the glass to its back.
  const [bx, by] = [-Math.cos(aim) * (12 + kick * 8), -31 - Math.sin(aim) * 12];
  p.line(-21, -23, -15, -20, K, 5);
  p.line(-15, -20, bx, by, K, 5);
  p.line(-21, -23, -15, -20, load, 3);
  p.line(-15, -20, bx, by, load, 3);
  g.save();
  g.translate(0, -31);
  g.rotate(aim - nose);
  // Swells and gets shorter, then longer, as the paint goes through.
  const push = shot < 1 ? Math.sin(shot * 14) * (1 - shot) ** 3 : 0;
  barrel(p, -kick * 9, 0, 0, 1 - push * 0.1, 1 + push * 0.16);
  // Wet paint around its mouth.
  const lip = 41 - kick * 9;
  for (const [dy, long] of [
    [-10, 3],
    [-5, 2],
    [1, 4],
    [6, 5],
  ])
    p.rect(lip - 2, dy, long, 4, fired);
  if (shot < 1) {
    // A crown of paint, thrown forwards.
    const out = 1 - (1 - shot) ** 3;
    const thin = (1 - shot) ** 0.7;
    const drops = Array.from({ length: 9 }, (_, i) => {
      const a = (i - 4) * 0.27;
      const far = out * (18 + ((i * 7) % 5) * 5);
      return [
        lip + 2 + Math.cos(a) * far,
        Math.sin(a) * (6 + far) + shot * shot * 12,
        (i % 2 ? 3.4 : 5) * thin,
      ];
    });
    for (const [dx, dy, r] of drops) p.disc(dx, dy, r + 1, K);
    if (shot < 0.45)
      p.ellipse(lip + 3 + out * 6, 0, 8 * thin + 1, 11 * thin + 1, K);
    for (const [dx, dy, r] of drops) p.disc(dx, dy, r, fired);
    if (shot < 0.45) {
      p.ellipse(lip + 3 + out * 6, 0, 8 * thin, 11 * thin, fired);
      p.ellipse(lip + 3 + out * 6, -2, 4 * thin, 6 * thin, '#ffffff');
    }
  }
  g.restore();
  p.disc(0, -31, 4, K);
  p.disc(0, -31, 3, BRASS[2]);
  p.rect(-2, -33, 2, 2, BRASS[0]);
  wheel(p, 4, -14.5, -roll / 13);
  g.restore();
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
    it = art(35, 35, 17.5, 17.5, (q) => {
      // Only rings and a cross: what is painted already shows between them.
      const ring = (out: number, into: number, c: string) => {
        for (let i = 0; i < 35 * 35; i++) {
          const [px, py] = [i % 35, Math.floor(i / 35)];
          const d = Math.hypot(px - 17, py - 17);
          if (d <= out && d > into) q.rect(px, py, 1, 1, c);
        }
      };
      ring(16.4, 10.6, K);
      ring(15.4, 14.4, '#ffffff');
      ring(14.4, 11.6, color);
      ring(6.4, -1, K);
      ring(5.4, -1, '#ffffff');
      ring(4.2, -1, color);
      for (const [px, py, w, h] of [
        [16, 0, 3, 5],
        [16, 30, 3, 5],
        [0, 16, 5, 3],
        [30, 16, 5, 3],
      ])
        q.rect(px, py, w, h, K);
      for (const [px, py, w, h] of [
        [17, 1, 1, 3],
        [17, 31, 1, 3],
        [1, 17, 3, 1],
        [31, 17, 3, 1],
      ])
        q.rect(px, py, w, h, '#ffffff');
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
