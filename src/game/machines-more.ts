/* The last of the machines, by the same rules as machines.ts. */
import { land } from './machines-projects.ts';
import {
  column,
  art,
  blink,
  CREAM,
  ease,
  figure,
  inside,
  K,
  lever,
  monitor,
  moved,
  span,
  ticker,
  panel,
} from './parts.ts';
import { context, hash, makeCanvas, type Pen } from './pix.ts';
import { songs } from './songs.ts';
import type { MachineState } from './types.ts';

const TAU = Math.PI * 2;
const lap = (v: number, n: number) => ((v % n) + n) % n;

/* --- Ciena: log lines drop through a chute; the errors get a bin each. ----- */

const LINES: [string, number][] = [
  ['no answer', 0],
  ['all synced', -1],
  ['disk full', 1],
  ['got it', -1],
  ['gave up', 2],
  ['no route', 0],
];
const BINS = ['net', 'disk', 'code'];
const TINTS = ['#ff8a80', '#ffd35c', '#c89aff'];
/** `w` wide: it is folded up before it goes down. `known` colours its tag. */
const slip = (p: Pen, text: string, bin: number, w: number, known: number) => {
  const c = bin < 0 ? '#6ad08a' : TINTS[bin];
  p.box(-w / 2, -6, w, 12, CREAM, K, '#ffffff', '#c8b8a8');
  p.rect(-w / 2 + 1, -5, 4, 10, '#c8b8a8');
  if (known) p.rect(-w / 2 + 1, 5 - known * 10, 4, known * 10, c);
  // Nothing gives it away before it has been read.
  const ink = known < 0.5 ? '#3a3048' : bin < 0 ? '#3a6a4a' : '#a02c3c';
  if (w < 40) {
    p.rect(-w / 2 + 7, -3, w - 11, 1, ink);
    p.rect(-w / 2 + 7, 0, w - 13, 1, ink);
    return;
  }
  inside(p, -w / 2 + 6, -5, w - 7, 10, () => p.text(text, -w / 2 + 8, -6, ink));
};
/** How many of the first `n` lines went to `bin`. */
const sorted = (n: number, bin: number) => {
  const all = LINES.filter(([, b]) => b === bin).length;
  const rest = LINES.slice(0, lap(n, 6)).filter(([, b]) => b === bin).length;
  return Math.floor(n / 6) * all + rest;
};

export function ciena(p: Pen, s: MachineState) {
  const loop = moved(s, 0.42, 6, 1);
  const n = Math.floor(loop);
  const u = loop % 1;
  const [text, bin] = LINES[lap(n, 6)];
  const last = LINES[lap(n - 1, 6)][1];
  const x4 = (i: number) => -44 + i * 42;
  const target = (i: number) => x4(i < 0 ? 0 : i + 1);
  // Along the rail, read under the eye, folded, then down its own way.
  const read = span(u, 0.24, 0.3) - span(u, 0.44, 0.48);
  const known = span(u, 0.32, 0.4);
  const fold = span(u, 0.44, 0.52);
  const fall = Math.max(0, Math.min(1, (u - 0.5) / 0.22));
  const flapFrom = target(last) - 19;
  const flap = flapFrom + (target(bin) - 19 - flapFrom) * span(u, 0.3, 0.44);
  // A trolley brings the lines and goes back for the next one.
  const long = p.width(text) + 14;
  const ride =
    u < 0.5 ? -112 + span(u, 0, 0.24) * 131 : 19 - span(u, 0.55, 0.97) * 131;
  p.box(-66, -122, 172, 7, '#4a4468', K, '#9c94b8');
  // Fan of the four ways it can go.
  for (let i = 0; i < 4; i++) p.line(19, -72, x4(i), -44, K, 14);
  for (let i = 0; i < 4; i++) p.line(19, -72, x4(i), -44, '#6a6494', 12);
  for (let i = 0; i < 4; i++) p.line(19, -72, x4(i), -44, '#2a2744', 9);
  p.g.save();
  p.g.globalAlpha = span(u, 0.4, 0.46) - span(u, 0.76, 0.9);
  if (p.g.globalAlpha) p.line(19, -72, target(bin), -42, '#5a5488', 10);
  p.g.restore();
  inside(p, -66, -124, 172, 82, () => {
    // The grips let go once it is known where it belongs.
    const grip = 14 + fold * 4;
    for (const side of [-1, 1]) {
      p.rect(ride + side * grip - 1, -116, 2, 13, '#9c94b8');
      p.box(ride + side * grip - 3, -104, 6, 4, '#c03a5c', K);
    }
    p.box(ride - 22, -119, 44, 5, '#6a6494', K, '#c8c0e0');
    if (fall >= 1) return;
    const down = Math.min(1, fall / 0.4);
    const along = Math.max(0, (fall - 0.4) / 0.6);
    p.at(
      ride + (u < 0.5 ? 0 : 19 - ride) + (target(bin) - 19) * along,
      -96 + down * down * 24 + along * 38,
      () => slip(p, text, bin, long + (22 - long) * fold, known)
    );
  });
  // Rack the logs come from.
  panel(p, -114, -112, 48, 112, ['#1c1a2e', '#343050', '#9c94b8'], false);
  for (let i = 0; i < 6; i++) {
    p.box(-109, -106 + i * 17, 38, 13, '#1c1a2e', K, '#4a4468');
    for (let k = 0; k < 4; k++)
      p.rect(
        -105 + k * 5,
        -101 + i * 17,
        3,
        3,
        hash(i * 9 + k, Math.floor(s.t * 3 + i)) > 0.4 ? '#5ec26a' : '#2c4438'
      );
    const spin = s.t * 6 + i;
    p.disc(-79, -99.5 + i * 17, 4, '#4a4468');
    p.line(
      -79 - Math.cos(spin) * 3,
      -99.5 + i * 17 - Math.sin(spin) * 3,
      -79 + Math.cos(spin) * 3,
      -99.5 + i * 17 + Math.sin(spin) * 3,
      '#9c94b8'
    );
  }
  // The slot they leave it by.
  p.box(-70, -106, 5, 20, '#1c1a2e', K, '#9c94b8');
  // The classifier: an eye over the rail and a pointer that picks the way.
  panel(p, -1, -130, 40, 18, ['#7a2038', '#c03a5c', '#ff9ab0']);
  for (let i = 0; i < 3; i++)
    p.rect(
      13 + i * 5,
      -126,
      3,
      2,
      read > 0.3 && Math.floor(s.t * 12) % 3 === i ? '#fff4b0' : '#5a1830'
    );
  p.disc(19, -111, 9, K);
  p.disc(19, -111, 8, '#8d87a0');
  p.disc(19, -111, 6, '#241d33');
  p.disc(19, -111, 5, read > 0.3 ? '#fff4b0' : '#c03a5c');
  p.disc(19 + read, -110, 2, read > 0.3 ? '#ff9a3c' : '#5a1830');
  p.rect(16, -114, 2, 2, '#ffffff');
  if (read > 0.05) {
    p.g.save();
    p.g.globalAlpha = read * 0.4;
    p.poly(
      [
        [16, -102],
        [22, -102],
        [19 + long / 2, -90],
        [19 - long / 2, -90],
      ],
      '#fff4b0'
    );
    p.g.restore();
  }
  p.g.save();
  p.g.translate(19, -74);
  p.g.rotate(-Math.atan2(flap, 30));
  pointer(p, 0, 0);
  p.g.restore();
  p.disc(19, -74, 5, K);
  p.disc(19, -74, 4, '#ff9ab0');
  p.disc(19, -74, 1, '#7a2038');
  // Bins, and the shredder for all that is fine.
  for (let i = 0; i < 4; i++) {
    const x = x4(i);
    const mine = i === (bin < 0 ? 0 : bin + 1);
    const bump = mine ? Math.sin(span(u, 0.7, 0.86) * Math.PI) * 2 : 0;
    panel(
      p,
      x - 18,
      -42 + bump,
      36,
      42 - bump,
      ['#2c2844', '#4a4468', '#9c94b8'],
      false
    );
    // A funnel on top, where its way ends.
    p.box(x - 13, -47 + bump, 26, 6, '#6a6494', K, '#c8c0e0', '#2c2844');
    p.rect(x - 9, -45 + bump, 18, 2, '#1c1a2e');
    if (i === 0) {
      shredder(p, x, s.t, n, u);
      continue;
    }
    const c = TINTS[i - 1];
    p.rect(x - 15, -38 + bump, 30, 3, c);
    p.text(BINS[i - 1], x, -34 + bump, c, { align: 'center' });
    p.rect(x - 12, -19 + bump, 24, 13, '#1c1a2e');
    // The new one drops onto the pile, which sinks under it.
    const come = mine ? span(u, 0.72, 0.86) : 0;
    const count = sorted(n, i - 1);
    inside(p, x - 12, -19 + bump, 24, 13, () => {
      const sheet = (q: number, y: number) =>
        p.rect(x - 11 + (q % 3), y + bump, 20, 1, q % 2 ? CREAM : c);
      for (let k = 1; k < 7; k++)
        sheet(count - k + 60, -17 + (k - 1 + come) * 2);
      if (come) sheet(count + 60, -17 - (1 - come) * 8);
    });
  }
  lever(p, 107, s);
}
const pointer = art(7, 26, 3, 0, (p) => {
  p.box(0, 0, 7, 20, '#c03a5c', K, '#ff9ab0');
  p.rect(1, 1, 2, 18, '#ff9ab0');
  p.poly(
    [
      [0, 19],
      [7, 19],
      [3.5, 26],
    ],
    K
  );
  p.rect(2, 18, 3, 4, '#c03a5c');
});
const wheel = art(13, 13, 6.5, 6.5, (p) => {
  for (const [x, y] of [
    [5, 0],
    [5, 10],
    [0, 5],
    [10, 5],
    [1, 1],
    [9, 1],
    [1, 9],
    [9, 9],
  ])
    p.rect(x, y, 3, 3, '#a8adbe');
  p.disc(6.5, 6.5, 4, '#6a6f82');
  p.rect(5, 5, 3, 3, K);
});
function shredder(p: Pen, x: number, t: number, n: number, u: number) {
  // Strips come out below for a while after a line went in on top.
  let since = -1;
  for (let k = 0; k < 6 && since < 0; k++)
    if (LINES[lap(n - k, 6)][1] < 0 && (k || u > 0.7)) since = k + u - 0.7;
  for (const side of [-1, 1]) wheel(p, x + side * 7, -31, t * 5 * -side);
  p.rect(x - 14, -20, 28, 15, '#1c1a2e');
  inside(p, x - 14, -20, 28, 15, () => {
    for (let k = 0; k < 13; k++) {
      const y = -26 + Math.max(0, since - hash(k, 9) * 0.4) * 60;
      if (since >= 0) p.rect(x - 13 + ((k * 7) % 26), y, 2, 5, CREAM);
      p.rect(x - 13 + k * 2, -7 - Math.round(hash(k, 4) * 3), 1, 5, '#c8b8a8');
      p.rect(x - 12 + k * 2, -6 - Math.round(hash(k, 5) * 2), 1, 5, CREAM);
    }
  });
}

/* --- Moonqwake: a turning moon, and a drum that draws every shake. --------- */

let moonMap: HTMLCanvasElement | undefined;
const MOON = 256;
/** A strip of moon, a bit longer than once around. */
function paintMoon() {
  const map = makeCanvas(MOON + 72, 80);
  const g = context(map);
  g.fillStyle = '#b0b5c0';
  g.fillRect(0, 0, map.width, 80);
  const blob = (x: number, y: number, a: number, b: number, c: string) => {
    g.fillStyle = c;
    for (let dy = -Math.ceil(b); dy < b; dy++) {
      const t = (dy + 0.5) / b;
      if (Math.abs(t) >= 1) continue;
      const half = Math.round(a * Math.sqrt(1 - t * t));
      for (const lapped of [-MOON, 0, MOON])
        g.fillRect(
          Math.round(x + lapped - half),
          Math.round(y + dy),
          half * 2,
          1
        );
    }
  };
  // Seas are a few round spots that run into each other.
  for (const [from, c] of [
    [1.5, '#9ea4b2'],
    [0, '#8a90a2'],
  ] as const)
    for (let i = 0; i < 8; i++) {
      const [x, y] = [hash(i, 1) * MOON, 20 + hash(i, 2) * 40];
      for (let k = 0; k < 5; k++)
        blob(
          x + (hash(i, 10 + k) - 0.5) * 34,
          y + (hash(i, 20 + k) - 0.5) * 18,
          6 + hash(i, 30 + k) * 7 + from,
          4 + hash(i, 40 + k) * 5 + from,
          c
        );
    }
  for (let i = 0; i < 26; i++) {
    const [x, y] = [hash(i, 5) * MOON, 10 + hash(i, 6) * 60];
    const a = 4 + hash(i, 7) ** 2 * 4;
    blob(x, y, a + 1, a, '#dde1ea');
    blob(x + 1, y + 1, a, a - 1, '#747a8e');
    if (a > 4) blob(x + 2, y + 2, a - 2, a - 3, '#8a90a2');
  }
  return map;
}
/** The strip wrapped around a ball row by row; `turn` counts laps. */
export function moonBall(
  p: Pen,
  mx: number,
  my: number,
  r: number,
  turn: number
) {
  const strip = (moonMap ??= paintMoon());
  const { g } = p;
  p.disc(mx, my, r + 1, K);
  for (let dy = -r; dy < r; dy++) {
    const half = Math.sqrt(r * r - (dy + 0.5) ** 2);
    const v = 40 + (Math.asin((dy + 0.5) / r) / Math.PI) * 79;
    // Eight columns are enough to see it bulge.
    for (let k = -4; k < 4; k++) {
      const a = Math.asin(k / 4);
      const b = Math.asin((k + 1) / 4);
      const x = p.snap(mx + (k / 4) * half);
      const to = p.snap(mx + ((k + 1) / 4) * half);
      g.drawImage(
        strip,
        lap(turn * MOON + (a / Math.PI) * 128, MOON),
        Math.floor(v),
        ((b - a) / Math.PI) * 128,
        1,
        x,
        p.snap(my + dy),
        to - x,
        1
      );
    }
  }
  // It gets darker towards the night side in two steps.
  g.save();
  g.globalAlpha = 0.34;
  for (const edge of [0.28, 0.46])
    for (let dy = -r; dy < r; dy++) {
      const half = Math.sqrt(r * r - (dy + 0.5) ** 2);
      const x = Math.round(half * edge);
      p.rect(mx + x, my + dy, half - x, 1, '#1c1a30');
    }
  g.restore();
}
/** Rings around a place on that moon, `u` from 0 to 1 through the quake. */
export function moonQuake(
  p: Pen,
  mx: number,
  my: number,
  r: number,
  [long, lat]: readonly [number, number],
  turn: number,
  u: number
) {
  const { g } = p;
  const a = (lap(long - turn + 0.5, 1) - 0.5) * TAU;
  // It goes behind the edge little by little.
  const seen = Math.min(1, Math.max(0, Math.cos(a) * 4));
  if (!seen || u >= 1) return;
  const x = mx + Math.sin(a) * r * Math.cos(lat);
  const y = my + Math.sin(lat) * r;
  const flat = 0.35 + Math.cos(a) * 0.65;
  g.save();
  for (let k = 0; k < 2; k++) {
    const w = lap(u * 2 + k / 2, 1);
    if (u * 2 + k / 2 < 0.5) continue;
    const m = 2 + w * r * 0.4;
    g.globalAlpha = Math.min(1, (1 - w) * (1 - u) * 2) * seen;
    let [px, py] = [NaN, NaN];
    for (let q = 0; q < 56; q++) {
      const b = (q / 56) * TAU;
      const qx = Math.round(Math.cos(b) * m * flat);
      const qy = Math.round(Math.sin(b) * m);
      if (qx === px && qy === py) continue;
      [px, py] = [qx, qy];
      if (Math.hypot(x + qx - mx, y + qy - my) < r - 2)
        p.rect(x + qx - 1, y + qy - 1, 2, 2, '#ff7a3a');
    }
  }
  g.globalAlpha = Math.min(1, (1 - u) * 4) * seen;
  p.disc(x, y, 3, '#ff8a4a');
  p.disc(x, y, 2, '#fff0a0');
  g.restore();
}
const QUAKES = [
  [0.12, -0.3, 0],
  [0.48, 0.35, 0.37],
  [0.8, 0.05, 0.7],
];
export function moonqwake(p: Pen, s: MachineState) {
  const [r, mx, my] = [40, -34, -74];
  const turn = moved(s, 0.045, 1, 1);
  moonBall(p, mx, my, r, turn);
  // A quake lights up where it happens, if that side is in view.
  let shake = s.run < 3 ? 1 - s.run / 3 : 0;
  for (const [long, lat, when] of QUAKES) {
    const u = lap(s.t * 0.16 - when, 1) / 0.4;
    if (u > 1) continue;
    shake = Math.max(shake, (1 - u) ** 2);
    moonQuake(p, mx, my, r, [long, lat], turn, u);
  }
  // It floats over a ring of light.
  for (const [i, c] of ['#2a5a78', '#4a9ac0', '#c0f0ff'].entries())
    p.ellipse(mx, -18, 30 - i * 7, 5 - i * 1.4, c);
  p.box(mx - 38, -16, 76, 16, '#5a5468', K, '#a8adb8', '#34303f');
  for (let i = 0; i < 5; i++)
    p.rect(
      mx - 30 + i * 13,
      -10,
      7,
      4,
      blink(s.t + i * 0.2, 1) ? '#ff8a4a' : '#7a4a34'
    );
  // The drum: paper goes round, a pen on an arm writes on it.
  const wave = (k: number) => {
    let a = 0;
    for (const [, , when] of QUAKES) {
      const u = lap(k * 0.16 - when, 1);
      if (u < 0.4) a = Math.max(a, (1 - u / 0.4) ** 2);
    }
    if (k > s.t - s.run && s.run < 3)
      a = Math.max(a, 1 - (k - s.t + s.run) / 3);
    return (Math.sin(k * 47) + Math.sin(k * 31 + 1) * 0.6) * (0.6 + a * 13);
  };
  const step = Math.floor(s.t * 14);
  const part = (s.t * 14) % 1;
  const was = -55 + wave(step / 14);
  const ny = was + (-55 + wave((step + 1) / 14) - was) * part;
  p.box(24, -92, 86, 10, '#5a5468', K, '#a8adb8');
  p.box(24, -28, 86, 10, '#5a5468', K, '#a8adb8');
  p.box(34, -18, 66, 18, '#d98a1f', K, '#ffe08a', '#8a4a10');
  for (let i = 0; i < 4; i++) p.rect(42 + i * 14, -12, 8, 6, '#8a4a10');
  p.rect(30, -83, 74, 56, K);
  p.rect(31, -82, 72, 54, '#f4ecd8');
  p.rect(31, -82, 7, 54, '#c8bca4');
  p.rect(93, -82, 10, 54, '#c8bca4');
  inside(p, 31, -82, 72, 54, () => {
    const off = lap(s.t * 14, 12);
    for (let x = 0; x < 8; x++)
      p.rect(97 - x * 12 - off, -82, 1, 54, '#dccfb4');
    for (let y = 0; y < 5; y++) p.rect(31, -77 + y * 11, 72, 1, '#dccfb4');
    // Drawn once and carried away: only the newest bit still changes.
    p.line(91 - part, was, 91, ny, '#c8402c');
    for (let x = 0; x < 58; x++)
      p.line(
        90 - part - x,
        -55 + wave((step - x - 1) / 14),
        91 - part - x,
        -55 + wave((step - x) / 14),
        '#c8402c'
      );
  });
  p.line(112, -40, 92, ny, K, 4);
  p.line(112, -40, 92, ny, '#8d93a6', 2);
  p.disc(91, ny, 2, '#c8402c');
  p.disc(112, -40, 4, K);
  p.disc(112, -40, 3, '#ffc93d');
  const jolt = shake * Math.sin(s.t * 60) * 1.5;
  p.at(jolt, 0, () => {
    p.rect(66, -108, 3, 16, '#8d93a6');
    p.disc(67.5, -110, 5, K);
    p.disc(
      67.5,
      -110,
      4,
      shake > 0.25 && blink(s.t, 5) ? '#ff5a3c' : '#6a3a34'
    );
  });
  lever(p, -100, s);
}

/* --- noteboard: several people click a tune together. ----------------------- */

const NOTE_COLORS = [
  '#ff6a8a',
  '#ffb04a',
  '#ffe06a',
  '#7ae08a',
  '#6ac8ff',
  '#b08aff',
  '#ff9ae0',
];
const hand = (c: string) =>
  figure(
    [
      'c........',
      'cc.......',
      'cCc......',
      'cCCc.....',
      'cCCCc....',
      'cCCCCc...',
      'cCCCCCc..',
      'cCCCcccc.',
      'cCcCc....',
      'cc.cCc...',
      '....cc...',
    ],
    { c: '#ffffff', C: c }
  );
const PEOPLE = [
  {
    hand: hand('#ff6a8a'),
    c: '#ff6a8a',
    at: [
      [2, 1],
      [5, 3],
      [9, 2],
      [12, 4],
    ],
  },
  {
    hand: hand('#6ac8ff'),
    c: '#6ac8ff',
    at: [
      [14, 5],
      [10, 6],
      [6, 5],
      [3, 6],
    ],
  },
  {
    hand: hand('#ffe06a'),
    c: '#ffe06a',
    at: [
      [7, 0],
      [13, 1],
      [11, 3],
      [0, 4],
    ],
  },
];
export function noteboard(p: Pen, s: MachineState) {
  p.box(-102, -124, 204, 104, '#1c1c2c', K, '#6a5aa8', '#0e0e18');
  p.box(-106, -22, 212, 8, '#50428c', K, '#8a7ad0');
  for (const x of [-84, 74]) p.box(x, -14, 10, 14, '#50428c', K);
  const head = lap(s.beat * 4, 16);
  // Every person goes to four tiles in turn, and presses each on and later off.
  const time = moved(s, 0.42, 8, 1);
  const pressed = new Map<number, number>();
  const leaving = new Map<number, number>();
  const spots = PEOPLE.map(({ at, hand, c }, i) => {
    const now = time + i * 0.37;
    const n = Math.floor(now);
    const u = now % 1;
    const from = at[lap(n, 4)];
    const to = at[lap(n + 1, 4)];
    const go = span(u, 0.1, 0.72);
    at.forEach(([x, y], k) => {
      // On for one round of four, off for the next.
      const due = Math.floor((now - 0.78 - k + 1) / 4);
      if (lap(due, 2) === 0)
        pressed.set(y * 16 + x, now - 0.78 - k + 1 - due * 4);
      else leaving.set(y * 16 + x, now - 0.78 - k + 1 - due * 4);
    });
    return {
      hand,
      c,
      x: -92 + (from[0] + (to[0] - from[0]) * go) * 12 + 6,
      y:
        -118 +
        (from[1] + (to[1] - from[1]) * go) * 13 +
        6 -
        Math.sin(go * Math.PI) * 6,
      click: Math.max(0, Math.min(1, (u - 0.74) / 0.2)),
    };
  });
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 16; x++) {
      const own = pressed.get(y * 16 + x);
      const on =
        own !== undefined ||
        (hash(x % 8, y, 11) > 0.87 && y < 6) ||
        (y === 6 && x % 4 === 0);
      const since = lap(head - x, 16);
      const hit = on ? Math.max(0, 1 - since / 2.2) : 0;
      const grow = (own === undefined ? 1 : land(own * 3)) + hit * 0.3;
      const [cx, cy] = [-92 + x * 12 + 5, -118 + y * 13 + 5];
      p.rect(cx - 5, cy - 5, 10, 11, x % 4 ? '#2a2740' : '#353052');
      // Pressed off, it shrinks away.
      const left = 1 - (leaving.get(y * 16 + x) ?? 1) * 5;
      if (!on && left > 0) {
        p.rect(cx - 5 * left, cy - 5 * left, 10 * left, 10 * left, '#ffffff');
        p.rect(
          cx - 4 * left,
          cy - 4 * left,
          8 * left,
          8 * left,
          NOTE_COLORS[y]
        );
      }
      if (!on) continue;
      const half = 5 * grow;
      p.rect(
        cx - half,
        cy - half,
        half * 2,
        half * 2.1,
        hit > 0.4 ? '#ffffff' : NOTE_COLORS[y]
      );
      p.rect(cx - half, cy - half, half * 2, 2, '#ffffff');
      if (hit > 0.02) {
        p.g.save();
        p.g.globalAlpha = hit;
        p.text(
          y % 2 ? '♪' : '♫',
          cx,
          cy - 12 - (1 - hit) * 14,
          NOTE_COLORS[y],
          { align: 'center', outline: K }
        );
        p.g.restore();
      }
    }
  inside(p, -94, -120, 192, 96, () => {
    p.rect(-93 + head * 12, -120, 2, 96, 'rgba(255,255,255,0.75)');
    for (let k = 1; k < 7; k++)
      p.rect(
        -93 + head * 12 - k * 3,
        -120,
        3,
        96,
        `rgba(176,138,255,${0.16 - k * 0.02})`
      );
  });
  for (const { hand, c, x, y, click } of spots) {
    // Four sparks fly off where it clicks.
    if (click > 0 && click < 1)
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        p.rect(
          x + a * (4 + click * 6) - 1,
          y + b * (4 + click * 6) - 1,
          3 - click * 2,
          3 - click * 2,
          '#ffffff'
        );
    const push = Math.sin(click * Math.PI);
    const made = hand();
    p.g.drawImage(made, p.snap(x - 1), p.snap(y - 1 + push * 2));
    p.box(x + 8, y + 9 + push * 2, 9, 5, c, K);
  }
  lever(p, 0, s);
}

/* --- StatPixel: a round is played, and its numbers come out as a card. ------ */

const fighter = (skin: string, hair: string, shirt: string, legs: string) => ({
  body: figure(
    [
      'hhhhhhh',
      'hhhhhhh',
      'hssssss',
      'hswksks',
      'sssssss',
      '.tttt..',
      '.ttttt.',
      '.ttttt.',
      '.ttttt.',
      '.ttttt.',
    ],
    { h: hair, s: skin, w: '#ffffff', k: '#3a2a4a', t: shirt }
  ),
  leg: art(5, 9, 2.5, 1, (p) => {
    p.rect(0, 0, 5, 9, K);
    p.rect(1, 0, 3, 8, legs);
    p.rect(1, 6, 3, 2, '#4a4452');
  }),
  arm: art(5, 9, 2.5, 1, (p) => {
    p.rect(0, 0, 5, 9, K);
    p.rect(1, 1, 3, 4, shirt);
    p.rect(1, 5, 3, 3, skin);
  }),
});
const RED = fighter('#d8a078', '#6a3a24', '#d84a3c', '#3a4a8a');
const BLUE = fighter('#c08a64', '#2a2430', '#3c7ad8', '#4a4a58');
const sword = art(7, 19, 3.5, 17, (p) => {
  p.rect(2, 0, 3, 14, K);
  p.rect(1, 1, 5, 12, K);
  p.rect(2, 1, 3, 12, '#62d9e2');
  p.rect(2, 1, 1, 12, '#d5ffff');
  p.rect(0, 12, 7, 3, K);
  p.rect(1, 13, 5, 1, '#2a8a9a');
  p.rect(2, 14, 3, 5, '#6b4128');
});
export function statpixel(p: Pen, s: MachineState) {
  const loop = moved(s, 0.17, 4, 1);
  const u = loop % 1;
  const n = lap(Math.floor(loop), 4);
  // An island in the air for the duel, held by chains.
  for (const x of [-108, -34]) {
    for (let y = -130; y < -44; y += 6) {
      p.box(x - 1, y, 4, 5, '#4a4f62', '#8d93a6');
      p.rect(x, y + 4, 2, 3, '#c8ccd8');
    }
    p.box(x - 2, -45, 6, 5, '#8d93a6', K, '#d7dbe6');
  }
  p.box(-116, -40, 92, 8, '#6ab04a', K, '#a0e070');
  p.poly(
    [
      [-114, -32],
      [-26, -32],
      [-42, -18],
      [-62, -20],
      [-76, -10],
      [-98, -20],
    ],
    '#8a5a38'
  );
  p.poly(
    [
      [-110, -32],
      [-70, -32],
      [-80, -22],
      [-94, -26],
    ],
    '#a87048'
  );
  // Grass hangs over the edge, and there are stones in the earth.
  for (let i = 0; i < 22; i++) {
    const h = 2 + Math.floor(hash(i, 8) * 4);
    p.rect(-114 + i * 4, -33, 4, h, i % 2 ? '#6ab04a' : '#4f8c3a');
  }
  for (const [x, y] of [
    [-88, -22],
    [-60, -26],
    [-74, -16],
    [-46, -25],
  ]) {
    p.rect(x, y, 5, 3, '#6a452c');
    p.rect(x, y, 4, 1, '#c08a5c');
  }
  const swing = lap(s.t * 1.5, 1);
  const hit = swing > 0.42 && swing < 0.6;
  const player = (
    who: typeof RED,
    x: number,
    flip: number,
    phase: number,
    push: number
  ) => {
    const w = lap(s.t * 1.5 + phase, 1);
    const cut =
      w < 0.42 ? ease(w / 0.42) * -2.2 : -2.2 + ease((w - 0.42) / 0.12) * 3.2;
    const back = w > 0.54 ? 1 - ease((w - 0.54) / 0.46) : 1;
    const walk = Math.sin(s.t * 9 + phase * 6) * 0.45;
    p.g.save();
    p.g.translate(p.snap(x + push), -41);
    p.g.scale(flip, 1);
    who.leg(p, -1, -8, walk);
    who.leg(p, 1, -8, -walk);
    who.arm(p, -2, -15, walk * 0.8);
    p.sprite(who.body(), 0, -7);
    p.g.translate(2, -15);
    p.g.rotate(w < 0.54 ? cut : cut * back);
    sword(p, 0, 7, 1.9);
    who.arm(p, 0, 0);
    p.g.restore();
  };
  const knock = hit ? Math.sin(((swing - 0.42) / 0.18) * Math.PI) * 4 : 0;
  player(RED, -86 + Math.sin(s.t * 0.8) * 4, 1, 0, 0);
  player(BLUE, -54 + Math.sin(s.t * 0.8) * 4, -1, 0.5, knock);
  if (hit)
    for (let k = 0; k < 5; k++) {
      const v = (swing - 0.42) / 0.18;
      p.rect(
        -66 + Math.cos(k * 1.3) * v * 11,
        -56 + Math.sin(k * 1.3) * v * 9,
        3 - v * 3,
        3 - v * 3,
        '#fff4b0'
      );
    }
  // What happens there runs down a wire into the press.
  p.cable(-26, -36, 12, -96, 8, K, 3);
  p.cable(-26, -36, 12, -96, 8, '#ff8a4a');
  const spark = lap(swing - 0.45, 1);
  if (spark < 0.5) {
    const v = spark * 2;
    p.disc(
      -26 + 38 * v,
      -36 - 60 * v + Math.sin(v * Math.PI) * 8,
      2,
      '#fff4b0'
    );
  }
  p.box(8, -128, 100, 58, '#a0522a', K, '#f0a868', '#3a1a10');
  monitor(p, 13, -123, 76, 40, '#141826');
  for (let i = 0; i < 11; i++) {
    const tall = (k: number) =>
      5 + ((Math.sin(i * 1.7 + lap(k, 4) * 1.6) + 1) / 2) * 14 + i * 1.1;
    const [from, h] = [tall(n - 1), tall(n)];
    const now = from + (h - from) * span(u, 0.02 + i * 0.015, 0.16 + i * 0.015);
    p.rect(18 + i * 6, -86 - now, 4, now, i === 10 ? '#ffc93d' : '#5a8ac8');
    p.rect(18 + i * 6, -86 - now, 4, 1, i === 10 ? '#fff4b0' : '#a8d0ff');
  }
  for (const [i, y] of [-118, -106, -94].entries()) {
    p.disc(98, y, 4, K);
    p.disc(98, y, 3, Math.floor(s.t * 2) % 3 === i ? '#ffc93d' : '#6a3a1c');
  }
  p.box(12, -76, 92, 7, '#3a1a10', K);
  for (const x of [10, 98])
    column(p, x + 4.5, -70, 70, ['#5a2810', '#8a4420', '#c4703c'], 8);
  // Down out of the slot while it is printed, then off into the box.
  const out = span(u, 0.1, 0.62);
  const drop = span(u, 0.84, 0.97);
  inside(p, 18, -70, 80, 57, () => {
    p.at(58, -70 - 52 + out * 53 + drop * 62, () => {
      p.box(-36, 0, 72, 50, '#343b56', '#11131e', '#8a96c0', '#1c2136');
      p.rect(-31, 5, 16, 16, '#d8a078');
      p.rect(-31, 5, 16, 5, '#6a3a24');
      p.rect(-28, 13, 3, 3, K);
      p.rect(-21, 13, 3, 3, K);
      p.text('Wins', -10, 3, '#8a96c0');
      p.text(`+${3 + (n % 5)}`, 32, 3, '#5ec26a', { align: 'right' });
      p.text('K/D', -10, 13, '#8a96c0');
      p.text('+0.4', 32, 13, '#5ec26a', { align: 'right' });
      for (let i = 0; i < 12; i++) {
        const h = 4 + i * 1.1 + hash(i, n) * 7;
        p.rect(-31 + i * 5.3, 45 - h, 4, h, '#e0a040');
        p.rect(-31 + i * 5.3, 45 - h, 4, 1, '#ffe0a0');
      }
    });
  });
  p.box(12, -14, 92, 14, '#a0522a', K, '#f0a868', '#3a1a10');
  p.rect(20, -16, 76, 3, K);
  lever(p, -8, s);
}

/* --- baerscript: a scarab walks from pillar to pillar and does the maths. --- */

/** From 17 down to 1, by the rule on the sign. */
const SEQ = [17, 52, 26, 13, 40, 20, 10, 5, 16, 8, 4, 2, 1];
const pillar = art(26, 110, 0, 12, (p) => {
  p.box(2, 8, 21, 104, '#c8a862', K, '#f0d898');
  for (const [x, c] of [
    [6, '#e8cc84'],
    [10, '#a88848'],
    [14, '#e0c078'],
    [18, '#8a6c34'],
  ] as const)
    p.rect(x, 12, 2, 100, c);
  for (let i = 0; i < 6; i++)
    p.rect(3, 24 + i * 17 + (i % 2) * 3, 19, 1, '#a88848');
  p.box(0, 0, 26, 12, '#e0c078', K, '#fff0c0', '#a88848');
});
const scarab = figure(
  [
    '..yy.yy..',
    '...kbk...',
    '.kbbbbbk.',
    'kbBbkbbbk',
    'kbbbkbbbk',
    'kbbbkbbbk',
    '.kbbkbbk.',
    'k.k...k.k',
  ],
  { y: '#ffd35c', b: '#2a9a9c', B: '#a0f0e8', k: '#143c48' }
);
const flying = figure(
  [
    '.ww..yy.yy..ww.',
    'wwww..kbk..wwww',
    '.wwwwbbbbbwwww.',
    '..wwbBbkbbbww..',
    '...kbbbkbbbk...',
    '....kbbkbbk....',
    '.....k.k.k.....',
  ],
  { y: '#ffd35c', b: '#2a9a9c', B: '#a0f0e8', k: '#143c48', w: '#d8f8f0' }
);
export function baerscript(p: Pen, s: MachineState) {
  const loop = moved(s, 0.55, SEQ.length, 1);
  const n = Math.floor(loop);
  const u = loop % 1;
  const slide = span(u, 0.62, 0.98);
  const height = (v: number) => 37 + Math.log2(v) * 9.5;
  const at = (i: number) => SEQ[lap(n + i, SEQ.length)];
  const x = (i: number) => -117 + (i - slide + 1) * 29;
  // The next pillar starts as a copy and is worked up or down to its number.
  const work = span(u, 0.08, 0.5);
  const dust = span(u, 0.06, 0.12) - span(u, 0.46, 0.56);
  inside(p, -112, -140, 224, 130, () => {
    for (let i = -1; i < 8; i++) {
      const value = at(i);
      let h = height(value);
      let label = String(value);
      if (i === 4) {
        h = height(at(3)) + (h - height(at(3))) * work;
        label = String(Math.round(at(3) + (value - at(3)) * work));
      }
      if (i > 4) h = 8 + (i === 5 ? slide * (height(at(4)) - 8) : 0);
      pillar(p, x(i), -10 - h);
      // The copy is carved in as it comes up.
      const deep = i === 5 ? span(slide, 0.5, 1) : 1;
      if (i === 5) label = String(at(4));
      if (i < 6 && deep)
        p.text(label, x(i) + 13, -22 - h, '#4a3a1c', {
          align: 'center',
          alpha: deep,
        });
      if (i === 4 && u > 0.06 && u < 0.56)
        for (let k = 0; k < 9; k++) {
          const v = lap(s.t * 2 + k / 9, 1);
          p.rect(
            x(i) - 4 + hash(k, 3) * 32,
            -12 - v * 14,
            2,
            2,
            `rgba(255,232,168,${(1 - v) * dust})`
          );
        }
    }
  });
  // It hops on once the work is done.
  const hop = span(u, 0.52, 0.66);
  const foot = (i: number) => -22 - height(at(i));
  const y = foot(3) + (foot(4) - foot(3)) * hop - Math.sin(hop * Math.PI) * 12;
  // It opens its wings on the way, and they beat.
  const air = hop > 0.04 && hop < 0.94;
  const wobble = air ? Math.round(Math.sin(s.t * 40)) : 0;
  p.sprite((air ? flying : scarab)(), x(3) + 13 + hop * 29, y + wobble);
  const fresh = at(3) === 1;
  const up = at(3) % 2;
  if (u < 0.6) {
    const show = Math.min(1, u * 9, (0.6 - u) * 9);
    p.g.save();
    p.g.globalAlpha = show;
    p.box(
      x(4) - 4,
      -44,
      34,
      14,
      fresh ? '#8a5ab0' : up ? '#e07a3c' : '#2a9a9c',
      K,
      '#fff0c0'
    );
    p.text(fresh ? 'new' : up ? 'x3 +1' : '/ 2', x(4) + 13, -43, '#fff8e0', {
      align: 'center',
    });
    p.g.restore();
  }
  p.box(-114, -11, 228, 11, '#a88848', K, '#f0d898', '#5a4420');
  for (let i = 0; i < 14; i++) p.rect(-108 + i * 16, -6, 9, 2, '#6e5628');
  lever(p, 119, s);
}

/* --- name index: a split-flap board tries a word, and stamps the answer. ---- */

const WORDS = [
  'LAMP',
  'OWL',
  'BASKET',
  'MOON',
  'PICKAXE',
  'JACKET',
  'BREAD',
  'RUST',
];
const ABC = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function nameIndex(p: Pen, s: MachineState) {
  const loop = moved(s, 0.3, 8, 1);
  const n = Math.floor(loop);
  const u = loop % 1;
  const word = WORDS[lap(n, 8)];
  const before = WORDS[lap(n - 1, 8)];
  const free = lap(n, 8) === 6 || lap(n, 8) === 1;
  p.box(-94, -124, 188, 58, '#6e4a36', K, '#c09a6c', '#3c261a');
  p.box(-89, -119, 178, 42, '#1c1622', K);
  for (let k = 0; k < 8; k++) {
    const x = -86 + k * 22;
    // Clicks through a few letters and stops on the right one.
    const total = 5 + k * 1.5;
    const at = Math.min(total, (u / 0.5) * 12.5);
    const step = Math.min(Math.floor(at), Math.floor(total));
    const last = Math.floor(total);
    const glyph = (i: number) =>
      i <= 0
        ? (before[k] ?? ' ')
        : i >= last
          ? (word[k] ?? ' ')
          : ABC[1 + Math.floor(hash(k * 31 + i, lap(n, 8)) * 26)];
    const fold = step >= last ? 1 : at % 1;
    const [now, next] = [glyph(step), glyph(step + 1)];
    const half = (c: string, top: boolean, scale: number, shade: number) => {
      p.g.save();
      p.g.translate(x, -98);
      p.g.scale(1, scale);
      inside(p, 0, top ? -17 : 0, 21, 17, () => {
        p.box(0, -17, 20, 34, '#3a3248', K, '#5a5468', '#241d33');
        p.head(c, 11, -6, CREAM, { align: 'center' });
        if (shade) p.rect(1, -16, 18, 32, `rgba(0,0,0,${shade})`);
      });
      p.g.restore();
    };
    if (step >= last) {
      half(now, true, 1, 0);
      half(now, false, 1, 0);
    } else {
      half(next, true, 1, 0);
      half(now, false, 1, 0);
      if (fold < 0.5) half(now, true, Math.max(0.03, 1 - fold * 2), fold * 0.7);
      else half(next, false, Math.max(0.03, fold * 2 - 1), (1 - fold) * 0.7);
    }
    p.rect(x, -99, 20, 1, 'rgba(23,17,31,0.5)');
    p.rect(x - 1, -101, 2, 5, '#8d93a6');
    p.rect(x + 19, -101, 2, 5, '#8d93a6');
  }
  for (const x of [-84, 74])
    column(p, x + 5, -66, 66, ['#3a241a', '#5e3e30', '#8a6246'], 9);
  // Its card comes out of the drawers, is stamped, and goes back in.
  const out = span(u, 0.5, 0.6) - span(u, 0.88, 0.97);
  const down = span(u, 0.62, 0.68) - span(u, 0.74, 0.82);
  inside(p, -60, -66, 120, 37, () => {
    const y = -28 - out * 32;
    p.box(-38, y, 76, 40, CREAM, K, '#ffffff', '#d0c0a0');
    p.rect(-37, y + 11, 74, 1, '#e08a80');
    p.text(word.toLowerCase(), -33, y + 1, '#4a3a4a');
    if (u > 0.68) {
      const x = free ? -18 : 18;
      p.rect(x - 16, y + 13, 32, 11, free ? '#2f9a4a' : '#c83a34');
      p.text(free ? 'free' : 'taken', x, y + 12, CREAM, { align: 'center' });
    }
  });
  // One stamp for each answer; the right one comes down on the card.
  for (const [x, c, light, mine] of [
    [-18, '#2f9a4a', '#8ae0a0', free],
    [18, '#c83a34', '#ff9a90', !free],
  ] as const) {
    const y = -65 + (mine ? down * 30 : 0);
    p.rect(x - 4, -78, 8, y + 66, K);
    p.rect(x - 3, -78, 6, y + 66, '#8d93a6');
    p.rect(x - 3, -78, 2, y + 66, '#d7dbe6');
    p.box(x - 12, y - 14, 24, 8, '#a9713f', K, '#dba566', '#6b4128');
    p.box(x - 17, y - 7, 34, 8, c, K, light);
  }
  p.box(-46, -32, 92, 32, '#8a6246', K, '#c09a6c', '#54362a');
  for (let k = 0; k < 6; k++) {
    const x = -42 + (k % 3) * 29;
    const y = -28 + Math.floor(k / 3) * 13;
    p.box(x, y, 26, 11, '#6e4a36', K, '#a87c56');
    p.rect(x + 9, y + 5, 8, 2, '#ffe0a8');
  }
  p.box(-42, -36, 84, 5, '#54362a', K, '#c09a6c');
  lever(p, 62, s);
}

/* --- jukebox: an arm picks a record and lays it on the turntable. ----------- */

const DISCS = [
  '#ff6a8a',
  '#ffc93d',
  '#6ac8ff',
  '#7ae08a',
  '#b08aff',
  '#ffa05a',
];
const records = DISCS.map((c) =>
  art(41, 41, 20.5, 20.5, (p) => {
    p.disc(20, 20, 20, K);
    p.disc(20, 20, 19, '#2a2632');
    for (const r of [16, 12]) {
      p.disc(20, 20, r, '#3c3746');
      p.disc(20, 20, r - 1, '#2a2632');
    }
    // Light on the grooves, so that it can be seen turning.
    for (let r = 9; r < 19; r++)
      for (const a of [0.7, 0.95, 3.84, 4.09])
        p.rect(20 + Math.cos(a) * r, 20 + Math.sin(a) * r, 1, 1, '#8d86a0');
    p.disc(20, 20, 7, c);
    p.rect(16, 17, 8, 1, K);
    p.rect(17, 23, 6, 1, K);
    p.disc(20, 20, 1, K);
  })
);
export function jukebox(p: Pen, s: MachineState) {
  const loop = moved(s, 0.075, 6, 1);
  const n = lap(Math.floor(loop), 6);
  const u = loop % 1;
  // Tubes of light around an arch.
  p.ellipse(0, -82, 58, 52, K);
  p.rect(-58, -82, 116, 82, K);
  const wave = s.beat * 0.8;
  for (let i = 0; i < 3; i++) {
    const c = DISCS[lap(i * 2 + Math.floor(wave), 6)];
    p.ellipse(0, -82, 56 - i * 5, 50 - i * 5, c);
    p.rect(-56 + i * 5, -82, 112 - i * 10, 82, c);
  }
  p.ellipse(0, -82, 41, 35, K);
  p.rect(-41, -82, 82, 82, K);
  p.ellipse(0, -82, 40, 34, '#4a1c42');
  p.rect(-40, -82, 80, 81, '#4a1c42');
  for (let i = 0; i < 9; i++) {
    const v = lap(i / 9 + s.t * 0.14, 1);
    for (const x of [-49, 49]) {
      p.g.save();
      p.g.globalAlpha = Math.min(1, v * 5, (1 - v) * 5) * 0.9;
      p.disc(x + Math.sin(v * 14 + i) * 2, -6 - v * 78, 2.2, '#fff4dc');
      p.g.restore();
    }
  }
  // The window with the mechanism.
  const played = span(u, 0.12, 0.2) - span(u, 0.92, 0.99);
  // It gathers speed once it lies there, and runs out before it goes.
  const ramp = (a: number, b: number) =>
    u < a ? 0 : u < b ? (u - a) ** 2 / (b - a) / 2 : u - (a + b) / 2;
  const spin = (ramp(0.18, 0.26) - ramp(0.86, 0.92)) * 48;
  // The rest move up a place in the rack when the next one is taken.
  const moves = span(u, 0, 0.08);
  inside(p, -40, -116, 80, 60, () => {
    for (let i = 0; i < 6; i++) {
      const slot = lap(i - n, 6);
      const from = slot === 5 ? 5 : slot + 1;
      const x = -37 + (from + (slot - from) * moves) * 11;
      const sunk = slot === 0 ? moves : slot === 5 ? 1 - moves : 0;
      if (sunk < 1)
        p.box(x + 3, -65 + sunk * 11, 9, 10, DISCS[i], K, '#ffffff');
    }
    // Out of the rack from below, up onto the spindle, and back the same way.
    const y = -34 - played * 50;
    records[n](p, 0, y, spin);
    p.box(-2, y + 19, 5, 40, '#8d93a6', K, '#ffffff');
    p.box(-9, y + 17, 19, 4, '#d98a1f', K, '#ffe08a');
  });
  // The needle waits at the side, and follows the groove inwards.
  const arm =
    (span(u, 0.2, 0.26) - span(u, 0.86, 0.92)) *
    (0.48 + Math.max(0, u - 0.26) * 0.55);
  p.g.save();
  p.g.translate(31, -103);
  p.g.rotate(arm);
  p.box(-2, 0, 4, 25, '#d7dbe6', K, '#ffffff');
  p.box(-3, 22, 6, 7, '#d98a1f', K, '#ffe08a');
  p.g.restore();
  p.disc(31, -103, 5, K);
  p.disc(31, -103, 4, '#ffc93d');
  // Title, equalizer, speaker.
  p.box(-37, -56, 74, 17, '#1c1024', K, '#ffc93d', '#b8761c');
  // The new title pushes the old one out.
  const turn = Math.round(moves * 14);
  inside(p, -34, -54, 68, 13, () => {
    if (turn < 14) {
      const old = songs[lap(n - 1, 6)].title;
      ticker(p, old, -34, -54 - turn, 68, 1 / 0.075, '#8affd8');
    }
    ticker(p, songs[n].title, -34, -40 - turn, 68, u / 0.075, '#8affd8');
  });
  const loud = span(played, 0.6, 1);
  for (let i = 0; i < 14; i++) {
    const beat = 1 - lap(s.beat * 2, 1);
    const h =
      1 + loud * (1 + Math.abs(Math.sin(s.t * 5 + i * 1.7)) * 7 + beat * 3);
    p.rect(-35 + i * 5, -26 - h, 4, h, DISCS[Math.floor(i / 3)]);
  }
  p.box(-37, -24, 74, 22, '#8a3468', K, '#c85a98', '#4a1c42');
  const thump = loud * (1 - lap(s.beat * 2, 1)) ** 2;
  for (const x of [-18, 18]) {
    p.disc(x, -13, 9, K);
    p.disc(x, -13, 8, '#5a2450');
    p.disc(x, -13, 5 + thump * 1.5, '#2a1024');
    p.disc(x, -13, 2 + thump, '#ffc93d');
  }
  for (const i of [-1, 0, 1])
    p.rect(i * 4 - 1, -20 + ((i + 1) % 2) * 4, 2, 14, '#5a2450');
  p.box(-62, -4, 124, 4, '#c85a98', K);
  lever(p, 76, s);
}

/* --- stock-predict: past prices go through three gates, a guess comes out. -- */

/** They repeat after a day of them, so a push of the lever can skip one. */
const DAY = 24;
const price = (k: number) =>
  Math.sin((k * TAU) / DAY) * 9 +
  Math.sin((k * TAU) / 8) * 3 +
  (hash(lap(k, DAY), 6) - 0.5) * 16;
export function stock(p: Pen, s: MachineState) {
  const run = moved(s, 1.6, DAY, 1);
  const k0 = Math.floor(run);
  const off = run % 1;
  const candle = (x: number, k: number, my: number, w: number) => {
    const [a, b] = [price(k - 1), price(k)];
    const up = b > a;
    const c = up ? '#5ee08a' : '#ff6a5c';
    const top = my - Math.max(a, b);
    const wick = my - Math.min(a, b) + 2 + hash(lap(k, DAY), 2) * 3;
    const over = top - 2 - hash(lap(k, DAY), 1) * 3;
    p.rect(x + w / 2 - 0.5, over, 1, wick - over, c);
    p.rect(x, top, w, Math.max(2, Math.abs(a - b)), c);
    p.rect(x, top, 1, Math.max(2, Math.abs(a - b)), up ? '#c0ffd0' : '#ffc0b0');
  };
  // The tape of candles runs in from the left.
  panel(p, -116, -108, 70, 64, ['#0e1812', '#1c2c24', '#5a7a68'], false);
  p.rect(-113, -105, 64, 58, '#0c1a14');
  inside(p, -113, -105, 64, 58, () => {
    for (let y = 0; y < 5; y++) p.rect(-113, -100 + y * 12, 64, 1, '#173026');
    for (let i = -1; i < 9; i++)
      candle(-115 + (i + 1 - off) * 8, k0 + i - 8, -76, 5);
  });
  panel(p, -92, -44, 22, 44, ['#12301f', '#24583c', '#5a9a78'], false);
  for (let i = 0; i < 3; i++) p.rect(-87, -36 + i * 9, 12, 3, '#12301f');
  // Three cells; each has a gate that opens as much as it wants to remember.
  p.rect(-46, -81, 88, 12, K);
  p.rect(-46, -79, 88, 8, '#173026');
  inside(p, -46, -79, 92, 8, () => {
    for (let i = 0; i < 9; i++) {
      const v = lap(run * 0.25 + i / 9, 1);
      p.rect(-50 + v * 96, -76, 4, 2, i % 2 ? '#ffe08a' : '#5ee08a');
    }
  });
  for (let i = 0; i < 3; i++) {
    const x = -30 + i * 28;
    const phase = lap(run * 0.5 - i * 0.28, 1);
    const open = Math.sin(phase * Math.PI) ** 2;
    panel(p, x - 12, -100, 24, 50, ['#12301f', '#24583c', '#6ab088'], false);
    p.rect(x - 8, -90, 16, 28, '#0c1a14');
    p.rect(x - 8, -76, 16, 2, '#ffe08a');
    p.box(x - 8, -90 - open * 7, 16, 14, '#8a9a90', K, '#d8e8dc');
    p.box(x - 8, -75 + open * 7, 16, 14, '#8a9a90', K, '#d8e8dc');
    p.box(x - 13, -104, 26, 14, '#3a7a58', K, '#8ad0a8', '#1c4a34');
    p.text(['old', 'new', 'out'][i], x, -103, '#eafff0', { align: 'center' });
    p.box(x - 13, -60, 26, 11, '#3a7a58', K, '#8ad0a8', '#1c4a34');
    p.rect(x - 7, -56, 14 * open, 2, '#ffe08a');
    p.box(x - 4, -50, 8, 38, '#3a7a58', K, '#8ad0a8');
    p.rect(x - 2, -49 + ((s.t * 14 + i * 9) % 32), 3, 3, '#ffe08a');
  }
  // The memory they share goes round below.
  panel(p, -46, -16, 88, 16, ['#12301f', '#24583c', '#5a9a78'], false);
  p.text('memory', -2, -14, '#ffe08a', { align: 'center' });
  // The guess hangs in a ball of glass and settles before every close.
  const [bx, by] = [78, -72];
  p.disc(bx, by, 33, K);
  p.disc(bx, by, 32, '#1c3a34');
  p.disc(bx - 3, by - 3, 27, '#28524a');
  inside(p, bx - 27, by - 25, 54, 50, () => {
    for (let i = -1; i < 4; i++)
      candle(bx - 24 + (i - off) * 9 + 4, k0 + i - 3, by, 6);
    // Sets off from the last candle, looks for its place, and has become the
    // next candle by the time that one starts to move.
    const [from, to] = [price(k0), price(k0 + 1)];
    const doubt = Math.sin(off * Math.PI) ** 2;
    const x = bx + 10 + doubt * 7;
    const y =
      by - from - (to - from) * ease(off) - doubt * Math.sin(s.t * 6) * 5;
    const grown = span(off, 0.78, 0.98);
    if (grown) {
      // The candle opens from its middle, wicks last.
      const [high, low] = [by - Math.max(from, to), by - Math.min(from, to)];
      const mid = (high + low) / 2;
      const tall = Math.max(120 * grown ** 3, 1);
      inside(p, bx + 7, mid - tall / 2, 6, tall, () =>
        candle(bx + 7, k0 + 1, by, 6)
      );
    }
    const x0 = bx + 10 - off * 9;
    for (let d = 1; d < 5; d++)
      p.rect(
        x0 + ((x - x0) * d) / 5,
        by - from + ((y - by + from) * d) / 5,
        2,
        1,
        '#ffe08a'
      );
    p.disc(x, y, 3, '#ffe08a');
    p.disc(x, y, 1, '#ffffff');
  });
  p.disc(bx - 15, by - 17, 5, 'rgba(255,255,255,0.35)');
  p.disc(bx - 19, by - 11, 2, 'rgba(255,255,255,0.35)');
  p.box(bx - 18, -42, 36, 8, '#d98a1f', K, '#ffe08a', '#8a4a10');
  p.poly(
    [
      [bx - 14, -34],
      [bx + 14, -34],
      [bx + 24, 0],
      [bx - 24, 0],
    ],
    K
  );
  p.poly(
    [
      [bx - 13, -34],
      [bx + 13, -34],
      [bx + 22, -1],
      [bx - 22, -1],
    ],
    '#24583c'
  );
  const up = price(k0 + 1) > price(k0);
  p.text(up ? '▲' : '▼', bx, -26, up ? '#5ee08a' : '#ff6a5c', {
    align: 'center',
  });
  lever(p, 48, s);
}

/* --- The way into main. ------------------------------------------------------ */

/** A flame in three colours, licking to and fro. */
function flame(p: Pen, x: number, y: number, t: number, seed: number) {
  for (const [high, wide, c] of [
    [16, 5, '#e0502a'],
    [12, 3.6, '#ff9a34'],
    [7, 2.2, '#ffe89a'],
  ] as const) {
    const h =
      high + Math.sin(t * 7 + seed) * 1.5 + Math.sin(t * 11 + seed) * 1.5;
    for (let k = 0; k < h; k++) {
      const v = k / h;
      const w = wide * Math.sin(Math.PI * (0.3 + v * 0.7)) ** 0.8;
      const off = Math.sin(t * 8 + seed - k * 0.5) * v * 2.4;
      if (w > 0.4)
        p.rect(Math.round(x + off - w), y - k - 1, Math.round(w * 2), 1, c);
    }
  }
}
/** Draws inside the doorway only: an arch in whole pixels. */
function doorway(p: Pen, draw: () => void) {
  p.g.save();
  p.g.beginPath();
  p.g.rect(-33, -62, 66, 62);
  for (let y = -29; y < 0; y++) {
    const half = Math.round(33 * Math.sqrt(1 - ((y + 0.5) / 29) ** 2));
    p.g.rect(-half, -62 + y, half * 2, 1);
  }
  p.g.clip();
  draw();
  p.g.restore();
}
const lock = art(24, 32, 12, 0, (p) => {
  p.box(4, 0, 16, 18, '#8d93a6', K, '#d7dbe6');
  p.box(8, 4, 8, 14, K, K);
  p.rect(5, 1, 2, 16, '#d7dbe6');
  p.box(0, 12, 24, 20, '#d98a1f', K, '#ffe08a', '#8a4a10');
  p.rect(2, 14, 2, 14, '#f0b040');
  p.disc(12, 20, 3, K);
  p.rect(11, 20, 3, 7, K);
});
/** One beam of the light behind the door, drawn at angle `a`. */
const beam = (p: Pen, a: number, far: number, c: string) => {
  const end = (angle: number): [number, number] => [
    Math.cos(angle) * far,
    -44 + Math.sin(angle) * far,
  ];
  p.poly([[0, -44], end(a), end(a + 0.3)], c);
};

export function core(p: Pen, s: MachineState) {
  const open = s.count > 0 ? span(s.run, 0.5, 2.9) : 0;
  const beams = Array.from({ length: 8 }, (_, k) => s.t * 0.25 + (k * TAU) / 8);
  // Two towers and an arch between them.
  for (const side of [-1, 1]) {
    const x = side * 62;
    p.box(x - 17, -104, 34, 104, '#5a2430', K, '#a85a58', '#3a1822');
    for (let i = 0; i < 11; i++) {
      const y = -98 + i * 9;
      p.rect(x - 16, y, 32, 1, '#43182a');
      for (let k = 0; k < 3; k++) {
        const bx = x - 12 + k * 11 - (i % 2) * 5;
        if (bx > x - 16) p.rect(bx, y, 1, 9, '#43182a');
        if (hash(i, k, side + 3) > 0.66 && bx + 9 < x + 16)
          p.rect(bx + 2, y + 2, 7, 1, '#8a4450');
      }
    }
    p.rect(x - 16, -2, 32, 1, '#3a1822');
    for (let k = 0; k < 3; k++)
      p.box(x - 19 + k * 14, -114, 10, 11, '#7c3440', K, '#c06a5c');
    // A slit of light, and a torch under it.
    p.box(x - 5, -94, 10, 18, K, '#c06a5c');
    p.rect(x - 3, -92, 6, 14, '#f0902c');
    p.rect(x - 3, -92, 6, 7 + Math.sin(s.t * 2 + side) * 2, '#ffc93d');
    p.rect(x - 1, -38, 3, 12, K);
    p.rect(x - 1, -38, 1, 11, '#8d93a6');
    p.box(x - 7, -42, 15, 5, '#8d93a6', K, '#d7dbe6');
    flame(p, x + 0.5, -42, s.t, side * 2 + 5);
  }
  p.box(-46, -110, 92, 110, '#7c3440', K, '#c06a5c', '#3a1822');
  // Cut stones follow the arch.
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1 + (i + 0.5) / 11);
    const [x, y] = [Math.cos(a) * 38, -62 + Math.sin(a) * 34];
    p.box(x - 5, y - 4, 10, 8, i % 2 ? '#94424a' : '#a85a58', K, '#d08a78');
  }
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++)
      p.box(side * 39 - 5, -60 + k * 12, 10, 12, '#94424a', K, '#c06a5c');
  // Its light falls on the walls, weaker with every step.
  if (open) {
    p.g.save();
    p.g.globalAlpha = open * 0.085;
    inside(p, -150, -170, 300, 170, () => {
      for (let far = 56; far <= 140; far += 14)
        for (const a of beams) beam(p, a, far, '#fff0b0');
    });
    p.g.restore();
  }
  p.ellipse(0, -62, 34, 30, K);
  p.rect(-34, -62, 68, 62, K);
  const lift = open * 72;
  doorway(p, () => {
    if (open) {
      p.g.save();
      p.g.globalAlpha = open;
      p.rect(-33, -92, 66, 92, '#ffe9a8');
      for (const a of beams) beam(p, a, 62, '#fff6d4');
      p.disc(0, -44, 15 + Math.sin(s.t * 3) * 1.5, '#ffc93d');
      p.disc(0, -44, 11, '#fff0a8');
      p.text('say hi', 0, -24, '#7c3440', { align: 'center' });
      p.g.restore();
    }
    for (let i = 0; i < 6; i++) {
      const x = -29.5 + i * 11;
      p.rect(x - 1, -94 - lift, 6, 91, K);
      p.rect(x, -94 - lift, 4, 92, '#8d93a6');
      p.rect(x, -94 - lift, 1, 92, '#d7dbe6');
      p.poly(
        [
          [x, -3 - lift],
          [x + 4, -3 - lift],
          [x + 2, 1 - lift],
        ],
        '#d7dbe6'
      );
    }
    for (let k = 0; k < 5; k++) {
      p.rect(-34, -84 + k * 19 - lift, 68, 4, '#5a5f72');
      p.rect(-34, -84 + k * 19 - lift, 68, 1, '#a8adbe');
    }
    // The lock springs open and drops before the gate moves.
    const drop = s.count > 0 ? s.run / 0.5 : 0;
    if (drop < 1.2) lock(p, 0, -66 + drop * drop * 68, drop * 0.5);
  });
  // Chains run over wheels while it moves.
  for (const side of [-1, 1]) {
    p.disc(side * 40, -100, 7, K);
    p.disc(side * 40, -100, 6, '#8d93a6');
    const a = open * 9 * side;
    p.line(
      side * 40 - Math.cos(a) * 5,
      -100 - Math.sin(a) * 5,
      side * 40 + Math.cos(a) * 5,
      -100 + Math.sin(a) * 5,
      '#3a3248',
      2
    );
  }
  for (const x of [-26, 23]) p.rect(x, -113, 3, 4, K);
  p.box(-32, -130, 64, 19, '#3a1822', K, '#ffb070');
  p.head('main', 0, -126, '#ffc93d', { align: 'center' });
}
