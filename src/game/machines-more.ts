/* The last of the machines, by the same rules as machines.ts. */
import { land } from './machines-projects.ts';
import {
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
} from './parts.ts';
import { context, hash, makeCanvas, type Pen } from './pix.ts';
import { songs } from './songs.ts';
import type { MachineState } from './types.ts';

const TAU = Math.PI * 2;
const lap = (v: number, n: number) => ((v % n) + n) % n;

/* --- Ciena: log lines drop through a chute; the errors get a bin each. ----- */

const LINES: [string, number][] = [
  ['ERR timeout', 0],
  ['ok synced', -1],
  ['ERR disk', 1],
  ['ok ack', -1],
  ['ERR panic', 2],
  ['ERR route', 0],
];
const BINS = ['net', 'disk', 'code'];
const TINTS = ['#ff8a80', '#ffd35c', '#c89aff'];
const slip = (p: Pen, text: string, bin: number, w = 60) => {
  p.box(-w / 2, -6, w, 12, CREAM, K, '#ffffff', '#c8b8a8');
  p.rect(-w / 2 + 1, -5, 3, 10, bin < 0 ? '#6ad08a' : TINTS[bin]);
  p.text(text, -w / 2 + 6, -6, bin < 0 ? '#3a6a4a' : '#a02c3c');
};

export function ciena(p: Pen, s: MachineState) {
  const loop = moved(s, 0.42, 6, 1);
  const n = Math.floor(loop);
  const u = loop % 1;
  const [text, bin] = LINES[lap(n, 6)];
  const last = LINES[lap(n - 1, 6)][1];
  // Rack the logs come from.
  p.box(-114, -112, 48, 112, '#343050', K, '#9c94b8', '#1c1a2e');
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
  // Bins, and the shredder for all that is fine.
  const x4 = (i: number) => -44 + i * 42;
  const target = (i: number) => x4(i < 0 ? 0 : i + 1);
  // The slip: along the rail, read under the eye, then down its own way.
  const read = span(u, 0.24, 0.3) - span(u, 0.44, 0.48);
  const flapFrom = target(last) - 19;
  const flapTo = target(bin) - 19;
  const aim = flapFrom + (flapTo - flapFrom) * span(u, 0.3, 0.44);
  const tilt = Math.atan2(aim - 19, 52);
  p.box(-66, -122, 172, 7, '#4a4468', K, '#9c94b8');
  // Fan of the four ways it can go.
  for (let i = 0; i < 4; i++) {
    const on = i === (bin < 0 ? 0 : bin + 1) && u > 0.4;
    p.line(19, -72, x4(i), -42, K, 12);
    p.line(19, -72, x4(i), -42, on ? '#5a5488' : '#2a2744', 10);
  }
  if (u >= 0.46) {
    const v = ease((u - 0.46) / 0.4);
    const x = 19 + (target(bin) - 19) * Math.min(1, v * 1.5);
    const y = -80 + v * 66;
    inside(p, -64, -120, 174, 92, () => {
      p.g.save();
      p.g.translate(x, y);
      p.g.rotate((target(bin) - 19) * -0.006 * Math.sin(v * Math.PI));
      p.g.scale(0.55, 1);
      slip(p, text, bin);
      p.g.restore();
    });
  } else {
    const x = -96 + span(u, 0, 0.24) * 115;
    inside(p, -66, -120, 170, 60, () => p.at(x, -96, () => slip(p, text, bin)));
  }
  // The classifier: an eye over the rail and a pointer that picks the way.
  p.box(3, -122, 32, 12, '#c03a5c', K, '#ff9ab0', '#7a2038');
  p.disc(19, -108, 6, K);
  p.disc(19, -108, 4, read > 0.3 ? '#fff4b0' : '#ff9ab0');
  if (read > 0.05) {
    p.g.save();
    p.g.globalAlpha = read * 0.4;
    p.poly(
      [
        [16, -103],
        [22, -103],
        [48, -89],
        [-10, -89],
      ],
      '#fff4b0'
    );
    p.g.restore();
  }
  p.g.save();
  p.g.translate(19, -74);
  p.g.rotate(-tilt);
  p.box(-2, 0, 5, 24, '#c03a5c', K, '#ff9ab0');
  p.g.restore();
  p.disc(19, -74, 5, K);
  p.disc(19, -74, 4, '#ff9ab0');
  for (let i = 0; i < 4; i++) {
    const x = x4(i);
    const mine = i === (bin < 0 ? 0 : bin + 1);
    const bump =
      mine && u > 0.84 ? Math.sin(((u - 0.84) / 0.16) * Math.PI) * 2 : 0;
    p.box(
      x - 18,
      -42 + bump,
      36,
      42 - bump,
      '#4a4468',
      K,
      '#9c94b8',
      '#2c2844'
    );
    if (i === 0) {
      // Teeth that turn.
      for (let k = 0; k < 2; k++)
        for (let q = 0; q < 6; q++) {
          const a = s.t * 5 * (k ? -1 : 1) + (q * TAU) / 6;
          p.rect(
            x - 7 + k * 14 + Math.cos(a) * 5 - 1,
            -31 + Math.sin(a) * 5 - 1,
            3,
            3,
            '#a8adbe'
          );
        }
      p.disc(x - 7, -31, 4, '#6a6f82');
      p.disc(x + 7, -31, 4, '#6a6f82');
      p.rect(x - 14, -20, 28, 15, '#1c1a2e');
      inside(p, x - 14, -20, 28, 15, () => {
        for (let k = 0; k < 12; k++) {
          const v = lap(s.t * 1.1 + k * 0.083, 1);
          p.rect(x - 13 + ((k * 7) % 26), -22 + v * 18, 2, 5, CREAM);
        }
      });
      continue;
    }
    const c = TINTS[i - 1];
    p.rect(x - 15, -38 + bump, 30, 3, c);
    p.text(BINS[i - 1], x, -34 + bump, c, { align: 'center' });
    p.rect(x - 12, -19 + bump, 24, 13, '#1c1a2e');
    const full = 3 + (lap(n * 3 + i * 2, 5) + (mine ? span(u, 0.86, 1) : 0));
    for (let k = 0; k < full; k++)
      p.rect(x - 11, -8 - k * 1.5 + bump, 22, 1, k % 2 ? CREAM : c);
  }
  lever(p, 107, s);
}

/* --- Moonqwake: a turning moon, and a drum that draws every shake. --------- */

let moonMap: HTMLCanvasElement | undefined;
const QUAKES = [
  [0.12, -0.3, 0],
  [0.48, 0.35, 0.37],
  [0.8, 0.05, 0.7],
];
export function moonqwake(p: Pen, s: MachineState) {
  const [r, mx, my] = [40, -34, -74];
  const turn = moved(s, 0.045, 1, 1);
  // A strip of moon, wrapped around a ball row by row.
  if (!moonMap) {
    moonMap = makeCanvas(256, 80);
    const g = context(moonMap);
    g.fillStyle = '#a8adb8';
    g.fillRect(0, 0, 256, 80);
    const blob = (x: number, y: number, a: number, b: number, c: string) => {
      g.fillStyle = c;
      for (let dy = -b; dy <= b; dy++) {
        const half = Math.round(a * Math.sqrt(Math.max(0, 1 - (dy / b) ** 2)));
        for (const lapped of [-256, 0, 256])
          g.fillRect(
            Math.round(x + lapped - half),
            Math.round(y + dy),
            half * 2,
            1
          );
      }
    };
    for (let i = 0; i < 9; i++)
      blob(
        hash(i, 1) * 256,
        12 + hash(i, 2) * 56,
        12 + hash(i, 3) * 20,
        5 + hash(i, 4) * 10,
        '#8d93a4'
      );
    for (let i = 0; i < 34; i++) {
      const [x, y] = [hash(i, 5) * 256, 6 + hash(i, 6) * 68];
      const a = 2 + hash(i, 7) * 6;
      blob(x, y, a + 1, a, '#d7dbe6');
      blob(x + 1, y + 1, a, a - 1, '#7a8092');
    }
  }
  p.disc(mx, my, r + 1, K);
  const { g } = p;
  const strip = moonMap;
  for (let dy = -r; dy < r; dy++) {
    const half = Math.sqrt(r * r - (dy + 0.5) ** 2);
    const v = 40 + (Math.asin((dy + 0.5) / r) / Math.PI) * 79;
    // Six columns are enough to see it bulge.
    for (let k = -4; k < 4; k++) {
      const a = Math.asin(k / 4);
      const b = Math.asin((k + 1) / 4);
      const from = lap(turn * 256 + (a / Math.PI) * 128, 256);
      const wide = ((b - a) / Math.PI) * 128;
      const x = p.snap(mx + (k / 4) * half);
      const to = p.snap(mx + ((k + 1) / 4) * half);
      g.drawImage(
        strip,
        from,
        Math.floor(v),
        Math.min(wide, 256 - from),
        1,
        x,
        p.snap(my + dy),
        to - x,
        1
      );
    }
  }
  // Night side.
  g.save();
  g.globalAlpha = 0.5;
  inside(p, mx - r, my - r, r * 2, r * 2, () => {
    for (let dy = -r; dy < r; dy++) {
      const half = Math.sqrt(r * r - (dy + 0.5) ** 2);
      const x = Math.round(half * 0.35);
      p.rect(mx + x, my + dy, half - x, 1, '#1c1a30');
    }
  });
  g.restore();
  // A quake lights up where it happens, if that side is in view.
  let shake = s.run < 3 ? 1 - s.run / 3 : 0;
  for (const [long, lat, when] of QUAKES) {
    const u = lap(s.t * 0.16 - when, 1);
    if (u > 0.4) continue;
    const power = 1 - u / 0.4;
    shake = Math.max(shake, power ** 2);
    const a = lap(long - turn + 0.5, 1) - 0.5;
    if (Math.abs(a) > 0.23) continue;
    const x = mx + Math.sin(a * TAU) * r * Math.cos(lat);
    const y = my + Math.sin(lat) * r;
    for (let k = 0; k < 2; k++) {
      const w = lap(u * 5 + k / 2, 1);
      const m = 2 + w * 13;
      g.save();
      g.globalAlpha = (1 - w) * power;
      for (let q = 0; q < 20; q++) {
        const b = (q / 20) * TAU;
        p.rect(
          x + Math.cos(b) * m - 1,
          y + Math.sin(b) * m * 0.8 - 1,
          2,
          2,
          '#ff8a4a'
        );
      }
      g.restore();
    }
    p.disc(x, y, 2, '#fff0a0');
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
    let before = -55 + wave(s.t);
    for (let x = 1; x < 58; x++) {
      const y = -55 + wave(s.t - x / 14);
      p.line(90 - x, y, 91 - x, before, '#c8402c');
      before = y;
    }
  });
  const ny = -55 + wave(s.t);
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
      click: u > 0.72 && u < 0.86,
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
    if (click) {
      p.disc(x, y, 7, 'rgba(255,255,255,0.35)');
    }
    const made = hand();
    p.g.drawImage(made, p.snap(x - 1), p.snap(y - 1 + (click ? 1 : 0)));
    p.box(x + 8, y + 9, 9, 5, c, K);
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
  const loop = moved(s, 0.17, 1, 2);
  const u = loop % 1;
  const n = Math.floor(loop);
  // An island in the air for the duel, held by chains.
  for (const x of [-104, -36]) {
    for (let y = -130; y < -62; y += 5) p.rect(x, y, 2, 3, '#6a6f82');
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
        2,
        2,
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
    const h = 5 + ((Math.sin(i * 1.7 + n) + 1) / 2) * 14 + i * 1.1;
    const from = 5 + ((Math.sin(i * 1.7 + n - 1) + 1) / 2) * 14 + i * 1.1;
    const now = from + (h - from) * span(u, 0.02 + i * 0.015, 0.16 + i * 0.015);
    p.rect(18 + i * 6, -86 - now, 4, now, i === 10 ? '#ffc93d' : '#5a8ac8');
    p.rect(18 + i * 6, -86 - now, 4, 1, i === 10 ? '#fff4b0' : '#a8d0ff');
  }
  for (const [i, y] of [-118, -106, -94].entries()) {
    p.disc(98, y, 4, K);
    p.disc(98, y, 3, Math.floor(s.t * 2) % 3 === i ? '#ffc93d' : '#6a3a1c');
  }
  p.box(12, -76, 92, 7, '#3a1a10', K);
  for (const x of [10, 98]) p.box(x, -70, 9, 70, '#7a3a1c', K, '#c4703c');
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

const SEQ = [
  27, 82, 41, 124, 62, 31, 94, 47, 142, 71, 214, 107, 322, 161, 484, 242, 121,
  364, 182, 91, 274, 137, 412, 206, 103, 310, 155, 466, 233, 700, 350, 175, 526,
  263,
];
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
export function baerscript(p: Pen, s: MachineState) {
  const loop = moved(s, 0.55, 8, 1);
  const n = Math.floor(loop);
  const u = loop % 1;
  const slide = span(u, 0.62, 0.98);
  const height = (v: number) => 14 + Math.log2(v) * 8.4;
  const at = (i: number) => SEQ[lap(n + i, SEQ.length)];
  const x = (i: number) => -117 + (i - slide + 1) * 29;
  // The next pillar starts as a copy and is worked up or down to its number.
  const work = span(u, 0.08, 0.5);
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
      if (i < 5)
        p.text(label, x(i) + 13, -22 - h, i === 4 ? '#7a3a10' : '#4a3a1c', {
          align: 'center',
        });
      if (i === 4 && u > 0.06 && u < 0.56)
        for (let k = 0; k < 6; k++) {
          const v = lap(s.t * 2 + k / 6, 1);
          p.rect(
            x(i) + hash(k, 3) * 26,
            -12 - v * 14,
            2,
            2,
            `rgba(240,216,152,${1 - v})`
          );
        }
    }
  });
  // It hops on once the work is done.
  const hop = span(u, 0.52, 0.66);
  const foot = (i: number) => -22 - height(at(i));
  const y = foot(3) + (foot(4) - foot(3)) * hop - Math.sin(hop * Math.PI) * 12;
  p.sprite(scarab(), x(3) + 13 + hop * 29, y);
  const up = at(3) % 2;
  if (u < 0.6) {
    const show = Math.min(1, u * 9, (0.6 - u) * 9);
    p.g.save();
    p.g.globalAlpha = show;
    p.box(x(4) - 4, -44, 34, 14, up ? '#e07a3c' : '#2a9a9c', K, '#fff0c0');
    p.text(up ? 'x3 +1' : '/ 2', x(4) + 13, -43, '#fff8e0', {
      align: 'center',
    });
    p.g.restore();
  }
  p.box(-114, -11, 228, 11, '#a88848', K, '#f0d898', '#5a4420');
  for (let i = 0; i < 14; i++) p.rect(-108 + i * 16, -6, 9, 2, '#6e5628');
  lever(p, 106, s);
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
          : ABC[1 + Math.floor(hash(k * 31 + i, lap(n, 97)) * 26)];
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
    p.rect(x, -99, 20, 1, K);
    p.rect(x - 1, -101, 2, 5, '#8d93a6');
    p.rect(x + 19, -101, 2, 5, '#8d93a6');
  }
  for (const x of [-84, 74]) p.box(x, -66, 10, 66, '#54362a', K, '#8a6246');
  // Its card comes out of the drawers, is stamped, and goes back in.
  const out = span(u, 0.5, 0.6) - span(u, 0.88, 0.97);
  const down = span(u, 0.62, 0.68) - span(u, 0.74, 0.82);
  inside(p, -60, -66, 120, 37, () => {
    const y = -28 - out * 32;
    p.box(-38, y, 76, 40, CREAM, K, '#ffffff', '#d0c0a0');
    p.rect(-37, y + 11, 74, 1, '#e08a80');
    p.text(word.toLowerCase(), -33, y + 1, '#4a3a4a');
    if (u > 0.68) {
      p.rect(-14, y + 12, 46, 12, free ? '#2f9a4a' : '#c83a34');
      p.text(free ? 'free' : 'taken', 9, y + 11, CREAM, { align: 'center' });
    }
  });
  // Its face ends where the mark is.
  const sy = -68 + down * 36;
  p.rect(6, -68, 6, sy + 58, '#8d93a6');
  p.rect(6, -68, 2, sy + 58, '#d7dbe6');
  p.box(-15, sy - 12, 48, 8, free ? '#2f9a4a' : '#c83a34', K, '#ffffff');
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
/** Text in a window: too long, it waits, goes past like on a radio, repeats. */
export function ticker(
  p: Pen,
  text: string,
  x: number,
  y: number,
  w: number,
  t: number,
  c: string
) {
  const long = p.width(text);
  inside(p, x, y, w, 13, () => {
    if (long <= w) return p.text(text, x + w / 2, y, c, { align: 'center' });
    const gap = 22;
    const go = Math.max(0, lap(t, 1.4 + (long + gap) / 26) - 1.4) * 26;
    p.text(text, x + 1 - go, y, c);
    p.text(text, x + 1 - go + long + gap, y, c);
  });
}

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
  const spin = s.t * 3.4 * (s.run < 6 ? 1.6 : 1);
  inside(p, -40, -116, 80, 60, () => {
    for (let i = 0; i < 6; i++) {
      const slot = lap(i - n, 6);
      if (slot === 0) continue;
      p.box(-37 + slot * 11, -65, 9, 10, DISCS[i], K, '#ffffff');
    }
    // Out of the rack from below, up onto the spindle, and back the same way.
    const y = -34 - played * 50;
    records[n](p, 0, y, played > 0.95 ? spin : 0);
    p.box(-2, y + 19, 5, 40, '#8d93a6', K, '#ffffff');
    p.box(-9, y + 17, 19, 4, '#d98a1f', K, '#ffe08a');
  });
  const arm =
    0.95 -
    (span(u, 0.2, 0.26) - span(u, 0.86, 0.92)) * 0.62 +
    (u > 0.26 && u < 0.86 ? -u * 0.16 : 0);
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
  ticker(p, songs[n].title, -34, -54, 68, u / 0.075, '#8affd8');
  for (let i = 0; i < 14; i++) {
    const beat = 1 - lap(s.beat * 2, 1);
    const h =
      played > 0.9
        ? 2 + Math.abs(Math.sin(s.t * 5 + i * 1.7)) * 7 + beat * 3
        : 1;
    p.rect(-35 + i * 5, -26 - h, 4, h, DISCS[Math.floor(i / 3)]);
  }
  p.box(-37, -24, 74, 22, '#8a3468', K, '#c85a98', '#4a1c42');
  const thump = played > 0.9 ? (1 - lap(s.beat * 2, 1)) ** 2 : 0;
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

const price = (k: number) =>
  Math.sin(k / 3.1) * 9 + Math.sin(k / 1.3 + 2) * 5 + Math.sin(k / 9) * 6;
export function stock(p: Pen, s: MachineState) {
  const run = moved(s, 1.6, 12, 1);
  const k0 = Math.floor(run);
  const off = run % 1;
  const candle = (
    x: number,
    k: number,
    my: number,
    w: number,
    ghost = false
  ) => {
    const [a, b] = [price(k - 1), price(k)];
    const up = b > a;
    const c = ghost ? '#ffe08a' : up ? '#5ee08a' : '#ff6a5c';
    const top = my - Math.max(a, b);
    p.rect(
      x + w / 2 - 0.5,
      top - 3 - hash(k, 1) * 4,
      1,
      Math.abs(a - b) + 7 + hash(k, 2) * 5,
      c
    );
    p.rect(x, top, w, Math.max(2, Math.abs(a - b)), c);
  };
  // The tape of candles runs in from the left.
  p.box(-116, -108, 70, 64, '#1c2c24', K, '#5a7a68', '#0e1812');
  p.rect(-113, -105, 64, 58, '#0c1a14');
  inside(p, -113, -105, 64, 58, () => {
    for (let y = 0; y < 5; y++) p.rect(-113, -100 + y * 12, 64, 1, '#173026');
    for (let i = -1; i < 9; i++)
      candle(-115 + (i + 1 - off) * 8, k0 + i - 8, -76, 5);
  });
  p.box(-92, -44, 22, 44, '#24583c', K, '#5a9a78', '#12301f');
  for (let i = 0; i < 3; i++) p.rect(-87, -36 + i * 9, 12, 3, '#12301f');
  // Three cells; each has a gate that opens as much as it wants to remember.
  p.rect(-46, -81, 88, 12, K);
  p.rect(-46, -79, 88, 8, '#173026');
  for (let i = 0; i < 9; i++) {
    const v = lap(run * 0.25 + i / 9, 1);
    p.rect(-46 + v * 88, -76, 4, 2, i % 2 ? '#ffe08a' : '#5ee08a');
  }
  for (let i = 0; i < 3; i++) {
    const x = -30 + i * 28;
    const phase = lap(run * 0.5 - i * 0.28, 1);
    const open = Math.sin(phase * Math.PI);
    p.box(x - 11, -100, 22, 50, '#24583c', K, '#6ab088', '#12301f');
    p.rect(x - 8, -90, 16, 28, '#0c1a14');
    p.rect(x - 8, -76, 16, 2, '#ffe08a');
    p.box(x - 8, -90 - open * 7, 16, 14, '#8a9a90', K, '#d8e8dc');
    p.box(x - 8, -75 + open * 7, 16, 14, '#8a9a90', K, '#d8e8dc');
    p.box(x - 11, -100, 22, 9, '#3a7a58', K, '#8ad0a8');
    p.text(['f', 'i', 'o'][i], x, -101, '#eafff0', { align: 'center' });
    p.box(x - 11, -60, 22, 10, '#3a7a58', K, '#8ad0a8');
    p.rect(x - 7, -56, 14 * open, 2, '#ffe08a');
    p.rect(x - 2, -50, 4, 38, '#24583c');
  }
  // The memory they share goes round below.
  p.box(-42, -14, 80, 14, '#24583c', K, '#5a9a78', '#12301f');
  p.text('lstm', -2, -13, '#ffe08a', { align: 'center' });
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
    const doubt = Math.sin(off * Math.PI);
    const x = bx + 10 + doubt * 7;
    const y =
      by - from - (to - from) * ease(off) - doubt * Math.sin(s.t * 6) * 5;
    const grown = span(off, 0.8, 1);
    if (grown) {
      const high = Math.max(2, Math.abs(to - from));
      p.rect(
        bx + 7,
        by - (to > from ? from + high * grown : from),
        6,
        high * grown,
        to > from ? '#5ee08a' : '#ff6a5c'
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

export function core(p: Pen, s: MachineState) {
  const open = s.count > 0 ? span(s.run, 0.2, 2.6) : 0;
  // Two towers and an arch between them.
  for (const side of [-1, 1]) {
    const x = side * 62;
    p.box(x - 17, -104, 34, 104, '#5a2430', K, '#a85a58', '#3a1822');
    for (let i = 0; i < 9; i++)
      for (let k = 0; k < 3; k++)
        p.rect(
          x - 15 + k * 11 + (i % 2) * 4,
          -98 + i * 11,
          7,
          1,
          i % 3 ? '#43182a' : '#8a4450'
        );
    for (let k = 0; k < 3; k++)
      p.box(x - 19 + k * 14, -114, 10, 11, '#7c3440', K, '#c06a5c');
    p.box(x - 5, -80, 10, 18, K, '#c06a5c');
    p.rect(x - 3, -78, 6, 14, blink(s.t + side, 0.4) ? '#ffc93d' : '#f0902c');
    // Braziers.
    p.box(x - 6, -50, 12, 5, '#8d93a6', K);
    for (let k = 0; k < 3; k++) {
      const h = 6 + Math.sin(s.t * 9 + k * 2 + side) * 3 + (k === 1 ? 5 : 0);
      p.rect(x - 5 + k * 4, -50 - h, 3, h, k === 1 ? '#ffe08a' : '#f07f2e');
    }
  }
  p.box(-46, -110, 92, 110, '#7c3440', K, '#c06a5c', '#3a1822');
  p.ellipse(0, -62, 34, 30, K);
  p.rect(-34, -62, 68, 62, K);
  // Light behind it grows as the gate goes up.
  inside(p, -34, -92, 68, 92, () => {
    if (open) {
      p.g.save();
      p.g.globalAlpha = open;
      p.ellipse(0, -62, 33, 29, '#ffe9a8');
      p.rect(-33, -62, 66, 62, '#ffe9a8');
      for (let k = 0; k < 8; k++) {
        const a = s.t * 0.25 + (k * TAU) / 8;
        p.poly(
          [
            [0, -44],
            [Math.cos(a) * 60, -44 + Math.sin(a) * 60],
            [Math.cos(a + 0.3) * 60, -44 + Math.sin(a + 0.3) * 60],
          ],
          '#fff6d4'
        );
      }
      p.disc(0, -44, 15 + Math.sin(s.t * 3) * 1.5, '#ffc93d');
      p.disc(0, -44, 11, '#fff0a8');
      p.text('say hi', 0, -22, '#7c3440', { align: 'center' });
      p.g.restore();
    }
  });
  const lift = open * 70;
  inside(p, -34, -92, 68, 92, () => {
    for (let i = 0; i < 6; i++) {
      const x = -29 + i * 11;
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
    for (let k = 0; k < 5; k++)
      p.rect(-34, -84 + k * 19 - lift, 68, 3, '#6a6f82');
    if (open < 0.05) {
      p.box(-12, -54, 24, 20, '#d98a1f', K, '#ffe08a', '#8a4a10');
      p.rect(-2, -48, 4, 8, K);
    }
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
  // The light comes out of the door and gets weaker with every step.
  if (open) {
    p.g.save();
    for (let r = 30; r < 150; r += 5) {
      p.g.globalAlpha = open * 0.5 * (1 - (r - 30) / 120) ** 2;
      for (let k = 0; k < 8; k++) {
        const a = s.t * 0.25 + (k * TAU) / 8;
        const at = (angle: number, far: number): [number, number] => [
          Math.cos(angle) * far,
          Math.min(0, -44 + Math.sin(angle) * far),
        ];
        p.poly(
          [at(a, r), at(a, r + 5), at(a + 0.3, r + 5), at(a + 0.3, r)],
          '#fff0b0'
        );
      }
    }
    p.g.restore();
  }
  p.box(-32, -130, 64, 19, '#3a1822', K, '#ffb070');
  p.head('main', 0, -126, '#ffc93d', { align: 'center' });
}
