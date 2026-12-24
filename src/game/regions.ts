/*
 * The regions: one for every job and project (docs/game.md lists what a new
 * one needs). `scene` paints the back wall once, `machine` is drawn every
 * frame with its bottom middle at (0, 0) and may use about 200 by 130 pixels.
 */
import type { Pen } from './pix.ts';
import { hash } from './pix.ts';
import type { MachineState, Region } from './types.ts';

const K = '#17111f';
const CREAM = '#fff4dc';
/** Lines of text that scroll through something `h` pixels high. */
function scroll(
  p: Pen,
  lines: readonly string[],
  x: number,
  y: number,
  rows: number,
  t: number,
  color: string,
  w: number
) {
  p.g.save();
  p.g.beginPath();
  p.g.rect(x, y, w, rows * 10);
  p.g.clip();
  const off = (t * 8) % (lines.length * 10);
  for (let i = 0; i <= rows; i++) {
    const n = (Math.floor(off / 10) + i) % lines.length;
    p.text(lines[n], x + 2, y + i * 10 - Math.floor(off % 10), color);
  }
  p.g.restore();
}
const blink = (t: number, hz = 1) => Math.floor(t * hz * 2) % 2 === 0;
/** 0 to 1 while a machine that takes `seconds` is running, else -1. */
const running = (s: MachineState, seconds: number) =>
  s.run < seconds ? s.run / seconds : -1;
/**
 * How far things have moved: `rate` pixels a second, and while the machine runs
 * `laps` whole laps of `lap` pixels on top, so nothing jumps when it slows down.
 */
const moved = (s: MachineState, rate: number, lap: number, laps = 2) =>
  s.t * rate + (Math.min(s.run, 6) / 6) * lap * laps;
/** Draws inside a box only: things slide in and out from behind its edges. */
function inside(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  draw: () => void
) {
  p.g.save();
  p.g.beginPath();
  p.g.rect(x, y, w, h);
  p.g.clip();
  draw();
  p.g.restore();
}
/** The box a belt comes out of or runs into. */
function hatch(p: Pen, x: number, top: number, c: string, light: string) {
  p.box(x - 9, top, 18, -top, c, K, light);
  p.rect(x - 5, top + 5, 10, 2, K);
  p.rect(x - 5, top + 9, 10, 2, K);
  p.rect(x - 8, -5, 16, 4, 'rgba(23,17,31,0.35)');
}
/** The lever that shows a machine can be hit. */
function lever(p: Pen, x: number, s: MachineState) {
  p.box(x - 5, -8, 10, 8, '#5a5468', K, '#8d93a6');
  const down = s.run < 0.5;
  p.line(x, -8, x + (down ? 9 : -5), down ? -14 : -21, '#d7dbe6', 2);
  p.disc(x + (down ? 10 : -5), down ? -15 : -23, 3, '#e23d3d');
}
function belt(p: Pen, x: number, y: number, w: number, t: number) {
  p.box(x, y, w, 8, '#3a3248', K, '#8d93a6');
  for (let i = 0; i < w - 8; i += 8)
    p.rect(x + 2 + ((i + t * 24) % (w - 6)), y + 3, 3, 2, '#8d93a6');
  for (let i = 6; i < w; i += 24) {
    p.disc(x + i, y + 10, 3, '#8d93a6');
    p.disc(x + i, y + 10, 1, K);
  }
  p.rect(x + 6, y + 13, 4, -y - 13, '#241d33');
  p.rect(x + w - 10, y + 13, 4, -y - 13, '#241d33');
}
function shelf(p: Pen, x: number, y: number, w: number, c: string, d: string) {
  p.rect(x, y, w, 3, c);
  p.rect(x, y + 3, w, 2, d);
}
function windowGrid(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  sky: readonly string[],
  frame: string
) {
  p.rect(x - 2, y - 2, w + 4, h + 4, frame);
  sky.forEach((c, i) =>
    p.rect(x, y + (h / sky.length) * i, w, Math.ceil(h / sky.length), c)
  );
  p.rect(x + w / 2 - 1, y, 2, h, frame);
  p.rect(x, y + h / 2 - 1, w, 2, frame);
}
function crate(p: Pen, x: number, y: number, s = 16, c = '#b57a42') {
  p.box(x, y - s, s, s, c, '#5c3823', '#dba566');
  p.rect(x + 2, y - s + 3, s - 4, 1, '#8a5a34');
  p.rect(x + 2, y - 4, s - 4, 1, '#8a5a34');
  p.rect(x + s / 2 - 2, y - s + 1, 4, 5, '#e6d2a6');
}
function monitor(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  screen = '#1f3a3f'
) {
  p.box(x, y, w, h, '#3a3248', K, '#5a5468');
  p.rect(x + 3, y + 3, w - 6, h - 6, screen);
}

const cave = ['#1c1426', '#261a30', '#2e2038', '#37283f', '#45324b'];

export const regions: readonly Region[] = [
  {
    id: 'mai-swe',
    kind: 'job',
    name: 'Microsoft AI',
    line: 'Software Engineer Intern, 2026',
    rock: ['#26324a', '#44587a', '#5d7699', '#7d97b5', '#b9cbdc'],
    rockTexture: 'panels',
    edge: ['#f3f7fb', '#9fb4cb'],
    square: true,
    back: ['#1b2438', '#232f48', '#2a3854', '#324262', '#3d5075'],
    backTexture: 'concrete',
    dark: [0.62, 0.62, 0.72],
    glow: '#a8d8ff',
    cloth: ['#2f6fc4', CREAM],
    gimmick: 'carrier',
    platform: ['#e8f1f8', '#8fb0d0', '#45617f'],
    walk: 'bug',
    fly: 'drone',
    item: 'bot',
    signs: [
      {
        medium: 'screen',
        lines: [
          'Fixed 2 segfaults that crashed',
          'Cowork dozens of times a day',
        ],
      },
      { medium: 'screen', lines: ['False failures', 'cut from 80% to 1-2%'] },
    ],
    scene(p, r) {
      for (let x = 20; x < 640; x += 100) {
        windowGrid(
          p,
          x,
          60,
          64,
          72,
          ['#3d6fa8', '#5a92c4', '#8dbbd9'],
          '#1b2438'
        );
        for (let i = 0; i < 5; i++) {
          const h = 12 + r() * 34;
          p.rect(x + 2 + i * 13, 132 - h, 10, h, '#2c5077');
          for (let k = 0; k < h - 6; k += 5)
            if (r() > 0.4) p.rect(x + 4 + i * 13, 134 - h + k, 2, 2, '#ffe9a8');
        }
      }
      for (let x = 0; x < 640; x += 92) {
        p.rect(x + 10, 198, 60, 4, '#7d8fa8');
        p.rect(x + 14, 202, 3, 22, '#4a5b75');
        p.rect(x + 63, 202, 3, 22, '#4a5b75');
        monitor(p, x + 26, 178, 28, 18, r() > 0.5 ? '#244f6b' : '#1f4f45');
        p.rect(x + 37, 196, 6, 2, '#5a5468');
        p.rect(x + 74, 204, 12, 3, '#54698a');
        p.rect(x + 79, 207, 2, 17, '#54698a');
      }
      for (let x = 60; x < 640; x += 160) {
        p.rect(x, 32, 40, 4, '#e8f6ff');
      }
    },
    // The eval line: answers roll past a judge that stamps them.
    machine(p, s) {
      belt(p, -100, -30, 200, s.t);
      const gone = moved(s, 24, 216);
      inside(p, -100, -60, 200, 60, () => {
        for (let i = 0; i < 6; i++) {
          const far = i * 36 + gone;
          const x = -108 + (far % 216);
          const ok = hash(Math.floor(far / 216), i, 3) > 0.25;
          p.box(x - 7, -46, 15, 16, CREAM, K);
          p.rect(x - 4, -42, 9, 1, '#8d93a6');
          p.rect(x - 4, -39, 7, 1, '#8d93a6');
          if (x > -4)
            p.text(ok ? 'ok' : 'x', x - 4, -41, ok ? '#2e7d4f' : '#e23d3d');
        }
      });
      hatch(p, -104, -54, '#5d7699', '#b9cbdc');
      hatch(p, 104, -54, '#5d7699', '#b9cbdc');
      p.box(-26, -112, 52, 54, '#5d7699', K, '#b9cbdc', '#44587a');
      p.rect(-18, -104, 36, 20, '#122');
      p.rect(-11, -98, 6, 7, '#7ad3e8');
      p.rect(5, -98, 6, 7, '#7ad3e8');
      if (blink(s.t, 0.3)) p.rect(-6, -88, 12, 2, '#7ad3e8');
      p.rect(-10, -78, 20, 3, '#26324a');
      p.text('judge', 0, -73, CREAM, { align: 'center' });
      const press = Math.max(0, Math.sin(s.t * 4.4)) * 9;
      p.rect(-3, -58, 6, 3 + press, '#8d93a6');
      p.box(-9, -56 + press, 18, 6, '#e23d3d', K);
      monitor(p, 44, -108, 56, 44, '#10243a');
      [18, 23, 27, 30].forEach((h, i) =>
        p.rect(
          50 + i * 11,
          -70 - h * (s.run < 6 ? 1 : 0.7),
          8,
          h * (s.run < 6 ? 1 : 0.7),
          i === 3 ? '#5ec26a' : '#3c8fb5'
        )
      );
      p.text('215', -84, -104, '#a8d8ff');
      p.text('paired evals', -98, -92, '#a8d8ff');
      p.rect(-100, -80, 62, 1, '#5d7699');
      lever(p, -88, s);
    },
    output: { glyphs: ['ok', 'pass', '+1'], color: '#5ec26a' },
  },
  {
    id: 'minecraft',
    kind: 'project',
    name: 'Lodestone',
    line: 'Minecraft from scratch, in Rust',
    rock: ['#4b3323', '#6f4a30', '#87593a', '#9b6b46', '#b98558'],
    rockTexture: 'blocks',
    edge: ['#8fe06a', '#4f9a3d'],
    square: true,
    back: ['#4d8fb8', '#5fa6cf', '#69b3da', '#76bfe2', '#8dcdea'],
    backTexture: 'blocks',
    dark: [0.85, 0.85, 0.9],
    glow: '#ffd890',
    cloth: ['#4f9a3d', CREAM],
    gimmick: 'ledge',
    platform: ['#cfa268', '#b98a52', '#7d5830'],
    liquid: 'lava',
    build: true,
    walk: 'fuse',
    hop: 'slime',
    fly: 'bat',
    signs: [
      { medium: 'wood', lines: ['Dig blocks here,', 'and put them back down'] },
      {
        medium: 'wood',
        lines: ['Every byte of the protocol', 'and renderer, rebuilt'],
      },
    ],
    scene(p, r) {
      p.rect(500, 48, 26, 26, '#fff6c8');
      p.rect(504, 52, 18, 18, '#ffffff');
      for (let i = 0; i < 7; i++) {
        const x = r() * 600;
        const y = 44 + r() * 40;
        const w = 32 + Math.floor(r() * 4) * 8;
        p.rect(x, y, w, 8, '#ffffff');
        p.rect(x + 8, y - 8, w - 20, 8, '#ffffff');
        p.rect(x, y + 8, w, 2, '#d3eaf6');
      }
      for (const [base, amp, c, d, k] of [
        [168, 40, '#83bfc4', '#98d0ce', 3],
        [196, 34, '#5f9f78', '#74b387', 9],
      ] as const)
        for (let x = 0; x < 640; x += 8) {
          const y =
            Math.round(
              (base -
                amp *
                  (0.5 +
                    0.5 * Math.sin(x / 47 + k) * Math.cos(x / 83 + k * 2))) /
                8
            ) * 8;
          p.rect(x, y, 8, 256 - y, c);
          p.rect(x, y, 8, 3, d);
        }
      for (let x = 24; x < 640; x += 90 + Math.floor(r() * 4) * 16) {
        p.rect(x + 16, 176, 12, 48, '#5a3d24');
        p.rect(x + 18, 176, 3, 48, '#7a5634');
        for (const [a, b, w] of [
          [-8, 144, 60],
          [-8, 160, 60],
          [4, 128, 36],
        ] as const)
          for (let i = 0; i < w; i += 4)
            for (let j = 0; j < 16; j += 4)
              p.rect(
                x + a + i,
                b + j,
                4,
                4,
                ['#2f7d3b', '#3f9a48', '#58b558'][Math.floor(r() * 3)]
              );
      }
    },
    // A crafting table that puts a pickaxe together.
    machine(p, s) {
      p.box(-30, -32, 60, 32, '#87593a', '#3b2618', '#cfa268', '#5a3d24');
      for (let i = 0; i < 4; i++) p.rect(-26 + i * 15, -26, 10, 20, '#6f4a30');
      p.box(-34, -40, 68, 9, '#b98a52', '#3b2618', '#e2bd86');
      const t = running(s, 5);
      const step = t < 0 ? Math.floor(s.t * 1.2) % 12 : Math.floor(t * 12);
      p.box(-34, -106, 68, 62, '#8d8d95', '#3b3b45', '#c6c6cc', '#5c5c66');
      const recipe = ['g', 'g', 'g', '', 'n', '', '', 'n', ''];
      recipe.forEach((c, i) => {
        const x = -30 + (i % 3) * 14;
        const y = -101 + Math.floor(i / 3) * 14;
        p.rect(x, y, 13, 13, '#5c5c66');
        if (c && i < step) {
          p.rect(x + 2, y + 2, 9, 9, c === 'g' ? '#62d9e2' : '#8a5a34');
          p.rect(x + 2, y + 2, 9, 2, c === 'g' ? '#d5ffff' : '#b98a52');
        }
      });
      p.poly(
        [
          [14, -84],
          [20, -80],
          [14, -76],
        ],
        CREAM
      );
      if (step > 8) {
        p.line(22, -70, 30, -84, '#8a5a34', 2);
        p.cable(20, -86, 32, -76, -4, '#62d9e2', 3);
      }
      for (const x of [-70, 58]) {
        p.rect(x + 4, -34, 4, 34, '#8a5a34');
        p.rect(x + 3, -40, 6, 7, '#ffc93d');
        p.rect(x + 4, -40 - (blink(s.t, 3) ? 3 : 1), 4, 4, '#fff4dc');
      }
      p.box(72, -26, 26, 26, '#7d8292', '#3b3b45', '#a9aebb');
      p.rect(77, -14, 16, 10, '#241d33');
      p.rect(79, -10, 12, 6, blink(s.t, 4) ? '#ffc93d' : '#f0662e');
      p.rect(78, -22, 14, 4, '#565a69');
      lever(p, -48, s);
    },
    output: { glyphs: ['◆', '◆', '◆'], color: '#62d9e2' },
  },
  {
    id: 'jai',
    kind: 'project',
    name: 'Jacket',
    line: 'A toolchain for the Jai language',
    rock: ['#2b1b3d', '#4b2f63', '#65407f', '#83579c', '#b28ac4'],
    rockTexture: 'velvet',
    edge: ['#ffd98a', '#c98f3a'],
    back: ['#241630', '#2f1d3e', '#38244a', '#432c57', '#533968'],
    backTexture: 'velvet',
    dark: [0.56, 0.5, 0.62],
    glow: '#ffd9a0',
    cloth: ['#83579c', CREAM],
    gimmick: 'conveyor',
    platform: ['#d7dbe6', '#8d93a6', '#3a3248'],
    walk: 'bug',
    fly: 'moth',
    signs: [
      {
        medium: 'neon',
        lines: ['Compiler, language server,', 'formatter, linter'],
      },
      {
        medium: 'paper',
        lines: ['Runs in the browser:', 'try the playground'],
      },
    ],
    scene(p, r) {
      const cs = ['#a8485a', '#3c6fa0', '#4d8a62', '#c08a3c', '#7a5aa8'];
      p.rect(0, 58, 640, 3, '#8d7a4a');
      for (let x = 8; x < 640; x += 22) {
        const c = cs[Math.floor(r() * cs.length)];
        p.line(x + 8, 60, x + 8, 66, '#8d93a6');
        p.poly(
          [
            [x + 1, 72],
            [x + 8, 66],
            [x + 15, 72],
            [x + 18, 98],
            [x + 13, 98],
            [x + 13, 112],
            [x + 3, 112],
            [x + 3, 98],
            [x - 2, 98],
          ],
          c
        );
        p.line(x + 8, 70, x + 8, 111, '#241630');
        p.rect(x + 9, 80, 1, 1, '#ffd98a');
        p.rect(x + 9, 90, 1, 1, '#ffd98a');
      }
      for (let x = 40; x < 640; x += 118) {
        p.rect(x + 8, 196, 3, 28, '#8a5a34');
        p.rect(x, 222, 20, 2, '#8a5a34');
        p.ellipse(x + 10, 176, 11, 14, '#b89a72');
        p.rect(x + 2, 180, 16, 16, '#b89a72');
        p.disc(x + 10, 158, 3, '#8a5a34');
        p.cable(x + 1, 170, x + 19, 190, 3, '#ffd98a');
      }
      for (let i = 0; i < 26; i++) {
        const x = r() * 640;
        p.box(x, 210 - Math.floor(r() * 2) * 12, 9, 12, cs[i % 5], '#241630');
      }
    },
    // A sewing machine that stitches source code into a jacket.
    machine(p, s) {
      const t = running(s, 6);
      const fast = t >= 0 ? 14 : 5;
      p.box(-84, -26, 168, 9, '#8a5a34', K, '#dba566', '#5c3823');
      p.rect(-76, -17, 5, 17, '#3a3248');
      p.rect(70, -17, 5, 17, '#3a3248');
      p.box(-58, -40, 116, 14, '#2b2436', K, '#5a5468');
      p.box(34, -92, 24, 54, '#2b2436', K, '#5a5468');
      p.box(-50, -102, 108, 22, '#2b2436', K, '#5a5468');
      p.box(-50, -88, 20, 24, '#2b2436', K);
      p.text('JACKET', 2, -97, '#ffc93d', { align: 'center' });
      const n = Math.abs(Math.sin(s.t * fast)) * 10;
      p.rect(-41, -66, 2, 16 + n, '#d7dbe6');
      p.disc(66, -72, 10, '#8d93a6');
      p.disc(66, -72, 7, '#5a5468');
      p.line(
        66,
        -72,
        66 + Math.cos(s.t * fast) * 8,
        -72 + Math.sin(s.t * fast) * 8,
        CREAM,
        2
      );
      p.box(6, -116, 12, 12, '#e23d3d', K, '#ff8a80');
      p.cable(12, -112, -40, -66, 4, '#e23d3d');
      const gone = moved(s, 14, 240, 1);
      const off = gone % 60;
      const cell = Math.floor(gone / 60);
      p.g.save();
      p.g.beginPath();
      p.g.rect(-84, -56, 168, 18);
      p.g.clip();
      p.rect(-84, -44, 46, 5, CREAM);
      for (let i = -1; i < 3; i++)
        p.text(
          ['#run', 'main()', 'using', '::'][(((i - cell) % 4) + 4) % 4],
          -84 + i * 60 + off,
          -54,
          '#ffd98a'
        );
      p.rect(-38, -44, 122, 5, '#a8485a');
      for (let i = 0; i < 122; i += 6)
        p.rect(-38 + ((i + off) % 122), -42, 3, 1, '#ffd98a');
      p.g.restore();
      lever(p, -96, s);
    },
    output: { glyphs: ['.exe', '.wasm', '0 errors'], color: '#ffd98a' },
  },
  {
    id: 'shopify-swe',
    kind: 'job',
    name: 'Shopify',
    line: 'Software Engineer Intern, 2025',
    rock: ['#3b2a1c', '#6b4d30', '#8b683f', '#ab8553', '#d2b07c'],
    rockTexture: 'crates',
    edge: ['#9adf8a', '#4f9f55'],
    square: true,
    back: ['#22301f', '#2b3b28', '#334630', '#3d5239', '#4c6447'],
    backTexture: 'brick',
    dark: [0.6, 0.6, 0.6],
    glow: '#ffe6a8',
    cloth: ['#2e7d4f', CREAM],
    gimmick: 'conveyor',
    platform: ['#d7dbe6', '#5a5468', '#2b2436'],
    walk: 'spam',
    fly: 'drone',
    signs: [
      {
        medium: 'stencil',
        lines: ['AI tools that move stock', 'for thousands of merchants'],
      },
      {
        medium: 'stencil',
        lines: ['Fixed: 30% of workflows', 'broken in the mobile app'],
      },
    ],
    scene(p, r) {
      for (let x = 6; x < 640; x += 86) {
        for (const y of [96, 140, 184]) {
          shelf(p, x, y, 74, '#c0702c', '#7c431b');
          for (let i = 0; i < 4; i++)
            if (r() > 0.25) {
              const z = 12 + Math.floor(r() * 3) * 3;
              crate(
                p,
                x + 3 + i * 18,
                y,
                z,
                ['#a9713f', '#b98a52', '#94643a'][Math.floor(r() * 3)]
              );
            }
        }
        p.rect(x - 2, 58, 4, 166, '#2f5a7a');
        p.rect(x + 74, 58, 4, 166, '#2f5a7a');
        p.text(
          `${'ABCDEFGH'[Math.floor(x / 86)]}${1 + Math.floor(r() * 8)}`,
          x + 37,
          60,
          '#8fa888',
          { align: 'center' }
        );
      }
      for (let x = 44; x < 640; x += 172) {
        p.line(x, 32, x, 46, '#17111f');
        p.poly(
          [
            [x - 14, 54],
            [x - 6, 46],
            [x + 6, 46],
            [x + 14, 54],
          ],
          '#6fae7a'
        );
        p.rect(x - 8, 54, 16, 2, '#fff0b8');
      }
    },
    // Boxes in, a scanner that counts them, and the number on the board.
    machine(p, s) {
      belt(p, -104, -32, 208, s.t * 1.4);
      const gone = moved(s, 34, 228);
      inside(p, -100, -60, 200, 60, () => {
        for (let i = 0; i < 6; i++) {
          const x = -118 + ((i * 38 + gone) % 228);
          crate(
            p,
            x,
            -32,
            14 + (i % 3) * 2,
            ['#b57a42', '#c98f52', '#a56a38'][i % 3]
          );
          // Counted while it is behind the second post.
          if (x > 33) p.rect(x + 3, -41, 6, 5, '#5ec26a');
        }
      });
      hatch(p, -104, -56, '#4a6b52', '#7fae8a');
      hatch(p, 104, -56, '#4a6b52', '#7fae8a');
      p.box(-16, -96, 12, 64, '#4a6b52', K, '#7fae8a');
      p.box(36, -96, 12, 64, '#4a6b52', K, '#7fae8a');
      p.box(-20, -112, 72, 20, '#2e7d4f', K, '#5ec26a', '#1f5a38');
      if (blink(s.t, 6)) p.rect(-4, -60 + ((s.t * 40) % 24), 40, 1, '#ff5a5a');
      p.text(
        String(1204 + s.count * 12 + Math.floor(s.t * 0.9)),
        16,
        -108,
        '#c8ffce',
        { align: 'center' }
      );
      p.box(56, -92, 34, 34, CREAM, K);
      p.text('PO', 73, -88, '#2e7d4f', { align: 'center' });
      for (let i = 0; i < 4; i++)
        p.rect(60, -76 + i * 4, i === 3 ? 14 : 26, 1, '#8d93a6');
      lever(p, -74, s);
    },
    output: { glyphs: ['+12', '+30', 'SKU'], color: '#9adf8a' },
  },
  {
    id: 'uoplan',
    kind: 'project',
    name: 'uoplan.party',
    line: 'Course schedules that fit',
    rock: ['#4a1f26', '#7a2f38', '#96434a', '#b05c5c', '#d99a8c'],
    rockTexture: 'brick',
    edge: ['#e9dfc8', '#b0a184'],
    back: ['#3a3528', '#4a4433', '#575040', '#655d4b', '#7a715c'],
    backTexture: 'marble',
    dark: [0.62, 0.58, 0.58],
    glow: '#ffe9c0',
    cloth: ['#96434a', CREAM],
    gimmick: 'unroll',
    platform: ['#fff4dc', '#d9b36a', '#8a5a34'],
    walk: 'spam',
    fly: 'moth',
    trophy: 'localeyes-maphacks-2',
    signs: [
      {
        medium: 'paper',
        lines: ['uOttawa, computer science', '4.0 GPA, class of 2026'],
      },
      { medium: 'stone', lines: ['Take 1 before 2,', '2 before 3'] },
    ],
    scene(p, r) {
      for (let x = 14; x < 640; x += 78) {
        p.rect(x, 58, 14, 166, '#8a806a');
        p.rect(x + 2, 58, 3, 166, '#a49a82');
        p.rect(x + 10, 58, 2, 166, '#6a614e');
        p.rect(x - 4, 52, 22, 7, '#a49a82');
        p.rect(x - 4, 216, 22, 8, '#a49a82');
        if (r() > 0.35) {
          p.ellipse(x + 46, 104, 19, 20, '#2f2a20');
          p.rect(x + 27, 104, 38, 62, '#2f2a20');
          p.ellipse(x + 46, 106, 15, 16, '#8fb0c0');
          p.rect(x + 31, 106, 30, 56, '#7fa0b4');
          p.rect(x + 45, 90, 2, 72, '#2f2a20');
          p.rect(x + 31, 128, 30, 2, '#2f2a20');
        } else {
          for (let k = 0; k < 4; k++) {
            shelf(p, x + 24, 110 + k * 26, 44, '#6b4a2c', '#4a3220');
            for (let i = 0; i < 9; i++)
              p.rect(
                x + 25 + i * 5,
                96 + k * 26 + Math.floor(r() * 4),
                4,
                14,
                ['#96434a', '#4d6a8a', '#5a7a4a', '#b08a3c'][
                  Math.floor(r() * 4)
                ]
              );
          }
        }
      }
    },
    // A timetable that shuffles its courses until nothing overlaps.
    machine(p, s) {
      p.box(-84, -118, 168, 104, '#3f5a48', '#5c3823', '#5a7a62');
      p.box(-88, -122, 176, 5, '#8a5a34', K, '#dba566');
      p.rect(-88, -14, 176, 4, '#8a5a34');
      p.rect(-70, -10, 5, 10, '#5c3823');
      p.rect(65, -10, 5, 10, '#5c3823');
      ['M', 'T', 'W', 'T', 'F'].forEach((d, i) =>
        p.text(d, -56 + i * 30, -115, '#c8e0c8', { align: 'center' })
      );
      for (let i = 1; i < 5; i++) p.rect(-72 + i * 30, -104, 1, 86, '#5a7a62');
      const done = s.run < 7;
      const round = done ? 99 : Math.floor(s.t / 1.3);
      [
        '#e0855a',
        '#e3b84d',
        '#6fb4d8',
        '#c98ad0',
        '#8fce7a',
        '#e8848f',
        '#7ad0b0',
      ].forEach((c, i) => {
        const home: [number, number, number][] = [
          [0, 0, 26],
          [2, 0, 26],
          [1, 14, 38],
          [3, 8, 32],
          [4, 30, 24],
          [0, 44, 30],
          [2, 46, 30],
        ];
        const [d, y, h] = home[i];
        const jitter = done ? 0 : Math.floor(hash(i, round, 5) * 3) - 1;
        const col = Math.max(0, Math.min(4, d + jitter));
        const clash = !done && jitter !== 0;
        p.box(
          -70 + col * 30,
          -102 + y,
          27,
          h,
          c,
          clash ? '#ff3b30' : K,
          '#fff4dc'
        );
      });
      if (done) p.text('fits!', 0, -30, CREAM, { align: 'center', outline: K });
      lever(p, 98, s);
    },
    output: { glyphs: ['A+', '3 cr', 'A+'], color: '#ffd98a' },
  },
  {
    id: 'bronify',
    kind: 'project',
    name: 'Bronify',
    line: 'All the music about LeBron',
    rock: ['#4a2410', '#8a4a20', '#b4672c', '#d08540', '#f0b070'],
    rockTexture: 'planks',
    edge: ['#ffd98a', '#f07f2e'],
    back: ['#2a1420', '#381a2a', '#442034', '#52283f', '#64344e'],
    backTexture: 'velvet',
    dark: [0.55, 0.46, 0.55],
    glow: '#ffd070',
    cloth: ['#f07f2e', K],
    gimmick: 'beat',
    platform: ['#ffc93d', '#f07f2e', '#8a3a1c'],
    walk: 'tomato',
    hop: 'crab',
    fly: 'bat',
    signs: [
      {
        medium: 'neon',
        lines: ['Lyrics, karaoke, queue', 'web, desktop and phone'],
      },
      { medium: 'neon', lines: ['Jump on the beat'] },
    ],
    scene(p, r, mx) {
      for (let row = 0; row < 4; row++)
        for (let x = (row % 2) * 6; x < 640; x += 13) {
          const y = 118 + row * 16;
          const c = ['#5b3a56', '#6a4258', '#4e3658', '#744a50'][
            Math.floor(r() * 4)
          ];
          p.disc(x + 4, y, 4, c);
          p.rect(x - 1, y + 4, 11, 12, c);
          if (r() > 0.86) p.rect(x + 9, y - 6, 2, 9, c);
        }
      p.rect(0, 180, 640, 6, '#7c2f48');
      p.rect(0, 186, 640, 38, '#5c2238');
      for (let x = 12; x < 640; x += 120)
        if (Math.abs(x + 40 - mx) > 120)
          p.text(
            ['KING', '23', 'BRON', '6', 'GOAT'][Math.floor(x / 120) % 5],
            x + 40,
            198,
            '#d08540',
            { align: 'center' }
          );
      for (let x = 40; x < 640; x += 130)
        p.poly(
          [
            [x, 40],
            [x + 10, 40],
            [x + 60, 180],
            [x - 40, 180],
          ],
          'rgba(255,220,150,0.09)'
        );
      for (let x = 30; x < 640; x += 65) p.box(x, 34, 18, 9, '#8d93a6', K);
    },
    // A hoop between two speakers, with the karaoke on its backboard.
    machine(p, s) {
      const thump = Math.max(0, 1 - (s.beat % 1) * 3);
      for (const x of [-80, 80]) {
        p.box(x - 17, -72, 34, 72, '#3a1f33', K, '#7a4a5c', '#241320');
        for (const e of [-14, 13])
          for (const y of [-69, -5])
            p.rect(x + e - (e > 0 ? 1 : 0), y, 2, 2, '#d98a1f');
        for (const [y, r] of [
          [-55, 8],
          [-25, 13],
        ] as const) {
          p.disc(x, y, r + 1, K);
          p.disc(x, y, r, '#8a5a68');
          p.disc(x, y, r - 2, '#241320');
          p.disc(x, y, r - 4 + Math.round(thump * 2), '#4a2a42');
          p.disc(x, y, Math.max(2, r / 3 + thump), '#ffc93d');
        }
      }
      // Post and padded foot.
      p.box(-6, -66, 12, 52, '#5a5468', K);
      p.rect(-4, -66, 2, 52, '#8d93a6');
      p.poly(
        [
          [-24, -19],
          [24, -19],
          [32, 0],
          [-32, 0],
        ],
        K
      );
      p.poly(
        [
          [-23, -18],
          [23, -18],
          [30, 0],
          [-30, 0],
        ],
        '#9e2440'
      );
      p.rect(-23, -18, 46, 2, '#e2606a');
      p.rect(-29, -3, 58, 3, '#64152c');
      p.text('23', 0, -14, '#ffc93d', { align: 'center' });
      // Backboard.
      p.box(-50, -114, 100, 56, CREAM, K, '#ffffff', '#c8b0a0');
      p.rect(-47, -111, 94, 50, '#34183c');
      for (let k = 0; k < 3; k++)
        p.line(24 + k * 5, -64, 34 + k * 5, -74, '#4a2552', 2);
      const lines = ['all hail', 'the king', 'of the', 'whole court'];
      const line = lines[Math.floor(s.beat / 2) % lines.length];
      const w = p.width(line);
      p.text(line, 0, -109, '#8a6a92', { align: 'center' });
      p.g.save();
      p.g.beginPath();
      p.g.rect(
        -Math.round(w / 2) - 1,
        -111,
        Math.round(((s.beat % 2) / 1.6) * w) + 1,
        14
      );
      p.g.clip();
      p.text(line, 0, -109, '#ffc93d', { align: 'center' });
      p.g.restore();
      p.rect(-17, -95, 34, 2, CREAM);
      p.rect(-17, -95, 2, 25, CREAM);
      p.rect(15, -95, 2, 25, CREAM);
      p.rect(-17, -72, 34, 2, CREAM);
      // Crown.
      const crown = [
        [-13, -115],
        [-15, -127],
        [-8, -121],
        [0, -131],
        [8, -121],
        [15, -127],
        [13, -115],
      ] as const;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
      ])
        p.poly(
          crown.map(([x, y]) => [x + dx, y + dy] as const),
          K
        );
      p.poly(crown, '#ffc93d');
      p.rect(-13, -118, 26, 3, '#d98a1f');
      for (const [x, c] of [
        [-9, '#e23d3d'],
        [-1, '#7ad3e8'],
        [7, '#e23d3d'],
      ] as const)
        p.rect(x, -118, 2, 2, c);

      // The ball bounces to the beat; a hit sends it up and through the net.
      const shot = s.run < 2 ? s.run / 2 : -1;
      const bounce = Math.abs(Math.sin(s.beat * Math.PI));
      let x = -46;
      let y = -9 - bounce * 24;
      if (shot >= 0 && shot < 0.5) {
        const u = shot * 2;
        x = -46 + 46 * u;
        y = -9 - 61 * u - 172 * u * (1 - u);
      } else if (shot >= 0.5 && shot < 0.72) {
        const u = (shot - 0.5) / 0.22;
        x = 0;
        y = -70 + 61 * u * u;
      } else if (shot >= 0.72) {
        const u = (shot - 0.72) / 0.28;
        x = -46 * u;
        y = -9 - Math.abs(Math.sin(u * Math.PI * 2)) * 18 * (1 - u / 2);
      }
      const through = shot >= 0.44 && shot < 0.66;
      const ball = () => {
        const angle = x / 9 + s.beat * 0.4;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        p.disc(x, y, 9, K);
        for (let dy = -8; dy < 8; dy++)
          for (let dx = -8; dx < 8; dx++) {
            const a = dx + 0.5;
            const b = dy + 0.5;
            if (a * a + b * b > 62) continue;
            const u = a * cos + b * sin;
            const v = b * cos - a * sin;
            const seam =
              Math.abs(u) < 0.6 ||
              Math.abs(v) < 0.6 ||
              Math.abs(Math.hypot(Math.abs(u) - 10.5, v) - 6.2) < 0.6;
            const light = a + b;
            p.rect(
              x + dx,
              y + dy,
              1,
              1,
              seam
                ? '#6a2a18'
                : light < -5
                  ? '#ffb46a'
                  : light > 5
                    ? '#c85a20'
                    : '#f07f2e'
            );
          }
      };
      if (x < -34)
        p.ellipse(
          x,
          -1,
          4 + 5 * Math.max(0, 1 + (y + 9) / 60),
          2,
          'rgba(23,17,31,0.5)'
        );
      // Back of the rim, then the ball if it is dropping in, then the front.
      p.ellipse(0, -66, 17, 5, K);
      p.ellipse(0, -66, 16, 4, '#8f2a20');
      p.ellipse(0, -66, 13, 2, '#34183c');
      if (through) ball();
      const swish =
        shot > 0.5 && shot < 0.85 ? Math.round(Math.sin(shot * 50) * 2) : 0;
      const half = (k: number) => 14 - k * 1.7 + (through ? 1.5 : 0);
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 6; i++) {
          const at = (n: number, row: number) =>
            -half(row) + (n / 6) * half(row) * 2 + (row / 4) * swish;
          const top = -63 + k * 5;
          p.line(at(i, k), top, at(i + 1, k + 1), top + 5, '#f0e6dc');
          p.line(at(i + 1, k), top, at(i, k + 1), top + 5, '#c8bcc8');
        }
      for (let i = -16; i < 16; i++) {
        const drop = Math.round(4 * Math.sqrt(1 - ((i + 0.5) / 16.5) ** 2));
        p.rect(i, -67 + drop, 1, 4, K);
        p.rect(i, -67 + drop, 1, 3, '#f0503c');
        p.rect(i, -67 + drop, 1, 1, '#ff9a70');
      }
      if (!through) ball();
      lever(p, 46, s);
    },
    output: { glyphs: ['♪', '♫', '+3'], color: '#ffc93d' },
  },
  {
    id: 'solace-swe',
    kind: 'job',
    name: 'Solace',
    line: 'Software Engineer Intern, 2025',
    rock: ['#0f3038', '#1f5560', '#2f7078', '#4a9090', '#8fcabc'],
    rockTexture: 'panels',
    edge: ['#c8fff0', '#4fc0a4'],
    square: true,
    back: ['#0f2430', '#152f3c', '#1a3947', '#214454', '#2b5566'],
    backTexture: 'tiles',
    dark: [0.56, 0.62, 0.66],
    glow: '#8fffe0',
    cloth: ['#1f8a78', CREAM],
    gimmick: 'carrier',
    platform: ['#fff4dc', '#d7dbe6', '#4a9090'],
    walk: 'spam',
    fly: 'moth',
    item: 'limiter',
    trophy: 'uottatype-uottahack-7',
    signs: [
      {
        medium: 'screen',
        lines: ['Event broker auditing:', '400% more throughput'],
      },
      {
        medium: 'screen',
        lines: ['Rate limits, so one loud', 'neighbour slows nobody'],
      },
    ],
    scene(p, r) {
      for (const [y, c, l] of [
        [70, '#2b6f78', '#56a8a4'],
        [104, '#2a5f74', '#5090a8'],
        [150, '#2b6f78', '#56a8a4'],
      ] as const) {
        p.rect(0, y, 640, 12, c);
        p.rect(0, y + 2, 640, 2, l);
        p.rect(0, y + 11, 640, 1, '#0b1c24');
        for (let x = 20; x < 640; x += 74) {
          p.rect(x, y - 2, 6, 16, '#8a9aa0');
          p.rect(x, y - 2, 2, 16, '#c8d4d4');
        }
        for (let x = r() * 60; x < 640; x += 50 + r() * 50) {
          p.box(x, y + 3, 10, 7, CREAM, '#0b1c24');
          p.line(x + 2, y + 5, x + 5, y + 7, '#8d93a6');
        }
      }
      for (let x = 60; x < 640; x += 140) {
        p.rect(x, 32, 14, 192, '#245a68');
        p.rect(x + 3, 32, 2, 192, '#56a8a4');
        p.rect(x - 2, 90, 18, 5, '#8a9aa0');
        p.rect(x - 2, 178, 18, 5, '#8a9aa0');
      }
      for (let x = 16; x < 640; x += 60) {
        p.box(x, 196, 34, 28, '#1c4a58', '#0b1c24', '#2f7078');
        p.rect(x + 5, 202, 24, 4, '#0b1c24');
        p.text(
          ['orders', 'audit', 'stock', 'chat', 'email'][Math.floor(r() * 5)],
          x + 17,
          210,
          '#7fc0b8',
          { align: 'center' }
        );
      }
    },
    // The broker: one queue in, every subscriber gets a copy. Mail rides inside
    // the pipes, and only ever starts or ends behind a box or the hub.
    machine(p, s) {
      // Whole laps extra while it runs fast, so nothing jumps when it slows.
      const lap = (s.t / 3 + Math.min(s.run, 6)) % 1;
      const pipe = (x: number, y: number, w: number) => {
        p.rect(x, y - 8, w, 16, K);
        p.rect(x, y - 7, w, 14, '#2f7078');
        p.rect(x, y - 5, w, 10, '#123a46');
      };
      const glass = (x: number, y: number, w: number) => {
        p.rect(x, y - 5, w, 1, 'rgba(200,255,240,0.55)');
        p.rect(x, y - 3, w, 1, 'rgba(200,255,240,0.2)');
        for (const at of [0.3, 0.72]) {
          p.box(
            x + Math.round(w * at) - 2,
            y - 9,
            5,
            18,
            '#4a9090',
            K,
            '#8fcabc'
          );
        }
      };
      const mail = (x: number, y: number) => {
        const l = Math.round(x) - 6;
        p.rect(l, y - 4, 12, 8, K);
        p.rect(l + 1, y - 3, 10, 6, CREAM);
        p.line(l + 1, y - 3, l + 5, y, '#c0a894');
        p.line(l + 10, y - 3, l + 6, y, '#c0a894');
        p.rect(l + 5, y - 1, 2, 2, '#e23d3d');
      };
      const rows = [-90, -60, -30];
      pipe(-98, -60, 98);
      for (let k = 0; k < 3; k++) mail(-98 + ((k + lap) / 3) * 98, -60);
      glass(-94, -60, 56);
      p.rect(95, -96, 6, 96, K);
      p.rect(96, -96, 4, 96, '#4a9090');
      for (const y of rows) {
        pipe(0, y, 98);
        for (let k = 0; k < 3; k++) mail(((k + lap) / 3) * 98, y);
        glass(34, y, 56);
        const got = lap < 0.35;
        p.box(87, y - 12, 23, 24, '#1c4a58', K, '#4a9090', '#0f3038');
        p.rect(87, y - 6, 2, 12, '#0b1c24');
        p.rect(92, y - 7, 13, 4, got ? '#8fffe0' : '#0b1c24');
        p.rect(92, y + 4, 13, 1, '#2f7078');
      }
      // The outbox everything is posted from.
      p.box(-111, -74, 24, 74, '#1c4a58', K, '#4a9090', '#0f3038');
      p.rect(-107, -66, 16, 3, '#0b1c24');
      p.box(-106, -40, 14, 10, CREAM, K);
      p.line(-104, -38, -100, -35, '#c0a894');
      p.line(-95, -38, -99, -35, '#c0a894');
      p.disc(0, -60, 40, K);
      p.disc(0, -60, 38, '#1f8a78');
      p.disc(0, -60, 31, '#0f3038');
      for (let i = 0; i < 8; i++) {
        const a = ((lap + i) * Math.PI) / 4;
        p.disc(Math.cos(a) * 24, -60 + Math.sin(a) * 24, 4, '#8fffe0');
      }
      p.disc(0, -60, 13, '#8fffe0');
      p.text('hub', 0, -64, '#0f3038', { align: 'center' });
      p.poly(
        [
          [-26, -26],
          [26, -26],
          [36, 0],
          [-36, 0],
        ],
        '#1f5560'
      );
      p.rect(-30, -4, 60, 4, '#4a9090');
      p.text(s.run < 6 ? '4x' : '1x', 0, -18, '#c8fff0', { align: 'center' });
      lever(p, -60, s);
    },
    output: { glyphs: ['ack', 'msg', 'ack'], color: '#8fffe0' },
  },
  {
    id: 'owl',
    kind: 'project',
    name: 'Owl',
    line: 'A compiled language on LLVM',
    rock: ['#3a1f33', '#5a3448', '#7c4a5c', '#a06a72', '#c98f86'],
    rockTexture: 'brick',
    edge: ['#f0b27a', '#c47c60'],
    back: ['#241628', '#2f1d34', '#38233c', '#432b48', '#523658'],
    backTexture: 'circuit',
    dark: [0.52, 0.46, 0.56],
    glow: '#ffd090',
    cloth: ['#f28a3c', K],
    gimmick: 'unroll',
    platform: ['#ffc48a', '#f28a3c', '#a8541c'],
    walk: 'bug',
    fly: 'ghost',
    signs: [
      { medium: 'neon', lines: ['150,000 lines', 'compiled every second'] },
      { medium: 'paper', lines: ['Loops unroll.', 'Dead code goes away.'] },
    ],
    scene(p, r) {
      const node = (x: number, y: number, d: number) => {
        if (d < 3)
          for (const k of [-1, 1]) {
            const nx = x + k * (66 >> d);
            const ny = y + 46;
            p.rect(Math.min(x, nx), y + 22, Math.abs(nx - x) + 2, 2, '#5a3d60');
            p.rect(nx, y + 22, 2, 24, '#5a3d60');
            p.rect(x, y, 2, 24, '#5a3d60');
            if (r() > 0.12) node(nx, ny, d + 1);
          }
        p.disc(x + 1, y, 14, '#5a3d60');
        p.disc(x + 1, y, 12, '#38233c');
        p.text(
          ['if', '<', '{}', 'x', '10', '=', 'fn', '*', 'ret'][
            Math.floor(r() * 9)
          ],
          x + 2,
          y - 5,
          '#8a6490',
          { align: 'center' }
        );
      };
      for (let x = 90; x < 640; x += 200) node(x, 66, 0);
      for (let x = 10; x < 640; x += 34) {
        const w = 22 + r() * 10;
        for (let k = 0; k < 3; k++)
          p.rect(
            x,
            214 - k * 7,
            w - k * 4,
            5,
            ['#6d4054', '#7c4a5c', '#5a3448'][k]
          );
      }
    },
    // Text goes in, ones and zeros come out; the optimizer turns them to gold.
    machine(p, s) {
      const hot = s.run < 8;
      const u = hot ? 3 : 1;
      const fall = moved(s, 16, 56);
      ['let', 'fn', 'x*7', '{ }'].forEach((w, i) =>
        p.text(
          w,
          -83 + ((i * 13) % 16) - 8,
          -149 + ((i * 14 + fall) % 56),
          '#ffe9c4',
          { align: 'center' }
        )
      );
      p.box(-106, -152, 46, 14, '#5a3448', K, '#c98f86');
      p.poly(
        [
          [-108, -112],
          [-58, -112],
          [-70, -88],
          [-96, -88],
        ],
        '#8a5a34'
      );
      p.rect(-108, -114, 50, 3, '#dba566');
      // The bits ride out from behind the compiler and into the bin.
      belt(p, -60, -30, 164, s.t * u);
      const gone = moved(s, 24, 176);
      for (let i = 0; i < 11; i++) {
        const x = -68 + ((i * 16 + gone) % 176);
        const gold = x > 20 && hot;
        p.text(
          hash(i, 2) > 0.5 ? '1' : '0',
          x,
          -41,
          gold ? '#ffc93d' : x > 20 ? '#c8b090' : '#d7dbe6',
          gold ? { outline: '#8a4a10' } : {}
        );
      }
      hatch(p, 109, -48, '#7c4a5c', '#c98f86');
      p.rect(-100, -26, 6, 26, '#3a1f33');
      p.rect(-68, -26, 6, 26, '#3a1f33');
      p.rect(-8, -32, 6, 32, '#5a3410');
      p.rect(36, -32, 6, 32, '#5a3410');
      p.box(-104, -88, 46, 62, '#7c4a5c', K, '#c98f86', '#5a3448');
      p.text('owlc', -81, -82, CREAM, { align: 'center' });
      p.disc(-81, -56, 11, K);
      p.disc(-81, -56, 9, '#a06a72');
      for (let i = 0; i < 6; i++) {
        const a = s.t * 2 * u + (i * Math.PI) / 3;
        p.rect(-82 + Math.cos(a) * 9, -57 + Math.sin(a) * 9, 4, 4, '#d7dbe6');
      }
      p.disc(-81, -56, 4, K);
      for (let i = 0; i < 3; i++)
        p.rect(
          -98 + i * 7,
          -38,
          4,
          4,
          blink(s.t + i * 0.2, 3) ? '#5ec26a' : '#2e4a34'
        );
      p.box(-12, -94, 58, 62, '#d98a1f', K, '#ffe08a', '#8a4a10');
      p.text('-O2', 17, -88, K, { align: 'center' });
      p.box(-6, -72, 46, 14, K, K);
      for (let i = 0; i < 7; i++)
        p.rect(
          -4 + i * 6,
          -60 - Math.abs(Math.sin(s.t * 5 * u + i)) * 9,
          4,
          Math.abs(Math.sin(s.t * 5 * u + i)) * 9,
          hot ? '#ffc93d' : '#5ec26a'
        );
      const puff = (s.t * u) % 1;
      p.disc(
        17,
        -99 - puff * 28,
        4 + puff * 5,
        `rgba(255,233,196,${(0.5 * (1 - puff)).toFixed(2)})`
      );
      p.rect(10, -104, 14, 11, '#5a5468');
      lever(p, 60, s);
    },
    output: { glyphs: ['1', '0', '1', '1', '0'], color: '#ffc93d' },
  },
  {
    id: 'wary',
    kind: 'project',
    name: 'wary',
    line: 'Validation for Rust, no allocator needed',
    rock: ['#33363b', '#54585e', '#6e7378', '#8b9094', '#c0c4c4'],
    rockTexture: 'concrete',
    edge: ['#ffc93d', '#3a3a3a'],
    square: true,
    back: ['#20262b', '#293036', '#313a40', '#3b454b', '#48545a'],
    backTexture: 'tiles',
    dark: [0.58, 0.58, 0.6],
    glow: '#fff0c0',
    cloth: ['#ffc93d', K],
    gimmick: 'laser',
    platform: ['#ffe08a', '#c8a23c', '#4a4a4a'],
    walk: 'crab',
    fly: 'eye',
    item: 'shield',
    trophy: 'guard-uottahack-8',
    signs: [
      {
        medium: 'stencil',
        lines: ['Nothing gets past', 'without being checked'],
      },
      {
        medium: 'stencil',
        lines: ['Works without std,', 'or even an allocator'],
      },
    ],
    scene(p, r) {
      for (let x = 0; x < 640; x += 16)
        p.poly(
          [
            [x, 210],
            [x + 8, 210],
            [x, 224],
            [x - 8, 224],
          ],
          '#c8a23c'
        );
      for (let x = 24; x < 640; x += 104) {
        p.box(x, 84, 60, 84, '#39434a', '#15191c', '#54606a');
        p.rect(x + 6, 92, 48, 30, '#20282d');
        for (let i = 0; i < 6; i++) p.rect(x + 6 + i * 9, 92, 2, 30, '#6e7378');
        p.disc(x + 30, 142, 9, '#8b2f2f');
        p.disc(x + 30, 142, 6, '#c84a3c');
        p.rect(x + 28, 137, 4, 10, CREAM);
        p.text(
          ['len', 'range', 'email', 'url', 'alphanumeric'][Math.floor(r() * 4)],
          x + 30,
          154,
          '#a8b0b4',
          { align: 'center' }
        );
      }
      for (let x = 90; x < 640; x += 150) {
        p.rect(x, 32, 3, 16, '#54606a');
        p.box(x - 10, 46, 24, 10, '#54606a', '#15191c');
        p.rect(x + 14, 48, 3, 6, '#7ad3e8');
      }
    },
    // Passport control: values get stamped valid or invalid.
    machine(p, s) {
      belt(p, -100, -28, 200, s.t);
      p.box(-34, -108, 12, 80, '#54585e', K, '#8b9094');
      p.box(28, -108, 12, 80, '#54585e', K, '#8b9094');
      p.box(-40, -120, 86, 18, '#ffc93d', K, '#fff0a8', '#c8a23c');
      p.text('wary', 3, -116, K, { align: 'center' });
      const items: [string, boolean][] = [
        ['"me@x"', true],
        ['-1', false],
        ['42', true],
        ['""', false],
        ['[1,2]', true],
      ];
      const gone = moved(s, 24, 240);
      inside(p, -100, -70, 200, 70, () =>
        items.forEach(([v, ok], i) => {
          const x = -120 + ((i * 48 + gone) % 240);
          const y = !ok && x > 44 ? -46 + (x - 44) * 1.5 : -46;
          if (y > -16) return;
          // The verdict slides up from behind the card.
          if (x > 6) {
            const up = y + 2 - Math.min(11, (x - 6) * 1.2);
            p.box(x - 14, up, 28, 11, ok ? '#5ec26a' : '#e23d3d', K);
            p.text(ok ? 'valid' : 'nope', x, up, CREAM, { align: 'center' });
          }
          p.box(x - 16, y, 32, 18, CREAM, K);
          p.text(v, x, y + 4, K, { align: 'center' });
        })
      );
      hatch(p, -104, -58, '#54585e', '#8b9094');
      hatch(p, 104, -58, '#54585e', '#8b9094');
      p.box(44, -20, 48, 20, '#7a2020', K, '#e23d3d');
      p.text('nope', 68, -14, CREAM, { align: 'center' });
      const y = -96 + ((s.t * 50) % 64);
      p.rect(-22, y, 50, 1, '#ff5a5a');
      p.rect(-22, y + 1, 50, 1, 'rgba(255,90,90,0.4)');
      p.disc(3, -128, 5, blink(s.t, s.run < 5 ? 6 : 1) ? '#e23d3d' : '#7a2020');
      lever(p, -84, s);
    },
    output: { glyphs: ['Ok(())', 'valid', 'Ok(())'], color: '#5ec26a' },
  },
  {
    id: 'splat',
    kind: 'project',
    name: 'splat',
    line: 'Pictures made of blurry ellipses',
    rock: ['#5a3a6a', '#c85a8a', '#4a9ad0', '#f0b040', '#f8f0dc'],
    rockTexture: 'paint',
    edge: ['#ffffff', '#e0d8c8'],
    back: ['#cdbfa6', '#d8cbb2', '#e2d6be', '#eae0ca', '#f3ebd8'],
    backTexture: 'paper',
    dark: [0.72, 0.68, 0.72],
    glow: '#fff0e0',
    cloth: ['#c85a8a', CREAM],
    gimmick: 'bounce',
    platform: ['#ff9ac0', '#e0508a', '#8a2c5a'],
    hop: 'slime',
    fly: 'moth',
    item: 'paint',
    signs: [
      {
        medium: 'paper',
        lines: ['Guess, compare, keep', 'whatever looks closer'],
      },
      {
        medium: 'paper',
        lines: ['The GPU tries thousands', 'of ellipses for you'],
      },
    ],
    scene(p, r) {
      const cs = ['#d0608a', '#5a9ac8', '#e0a848', '#7ab87a', '#9a78c0'];
      for (let i = 0; i < 46; i++) {
        const x = r() * 640;
        const y = 50 + r() * 160;
        const c = cs[Math.floor(r() * 5)];
        p.g.globalAlpha = 0.45;
        p.ellipse(x, y, 4 + r() * 16, 3 + r() * 9, c);
        p.g.globalAlpha = 1;
        if (r() > 0.6) p.rect(x, y, 2, 10 + r() * 24, c);
      }
      for (let x = 30; x < 640; x += 112) {
        p.box(x, 92, 54, 44, CREAM, '#7a5634', '#ffffff');
        for (let k = 0; k < 7; k++)
          p.ellipse(
            x + 10 + r() * 34,
            102 + r() * 24,
            3 + r() * 9,
            2 + r() * 6,
            cs[Math.floor(r() * 5)]
          );
        p.line(x + 10, 136, x, 224, '#7a5634', 2);
        p.line(x + 44, 136, x + 54, 224, '#7a5634', 2);
        p.line(x + 27, 136, x + 27, 210, '#7a5634', 2);
      }
    },
    // The canvas gets closer to the painting with every pass.
    machine(p, s) {
      const t = s.run < 7 ? 1 - s.run / 9 : (Math.sin(s.t * 0.35) + 1) / 2;
      const n = Math.floor(10 + (1 - t) * 170);
      p.line(-70, -120, -84, 0, '#7a5634', 4);
      p.line(30, -120, 44, 0, '#7a5634', 4);
      p.box(-78, -118, 116, 92, '#f8f0dc', '#5c3823', '#ffffff');
      p.rect(-86, -26, 132, 5, '#8a5a34');
      p.g.save();
      p.g.beginPath();
      p.g.rect(-76, -116, 112, 88);
      p.g.clip();
      p.rect(-76, -116, 112, 88, '#8fb8d0');
      for (let i = 0; i < n; i++) {
        const x = hash(i, 1, 7) * 112;
        const y = hash(i, 2, 7) * 88;
        const big = 26 / (1 + i / 9) + 2;
        let c = y < 44 ? '#f0b07a' : '#3c6a8a';
        if (Math.hypot(x - 76, y - 34) < 15) c = '#fff0b0';
        else if (y > 48 - 24 * Math.max(0, 1 - Math.abs(x - 34) / 36) && y < 56)
          c = '#6a4a7a';
        else if (y < 20) c = '#c86a8a';
        else if (y > 66 && Math.abs(x - 76) < 12) c = '#ffd890';
        p.ellipse(-76 + x, -116 + y, big * 1.4, big, c);
      }
      p.g.restore();
      p.box(56, -72, 48, 26, K, '#5c3823');
      p.text('error', 60, -70, '#e0d8c8');
      p.text(`${(t * 9 + 0.4).toFixed(1)}%`, 60, -60, '#ff9ac0');
      p.rect(78, -46, 4, 46, '#7a5634');
      p.line(40, -40, 40 + Math.sin(s.t * 7) * 6, -78, '#8a5a34', 2);
      p.disc(40 + Math.sin(s.t * 7) * 6, -80, 4, '#e0508a');
      lever(p, 62, s);
    },
    output: { glyphs: ['●', '●', '●', '●'], color: '#e0508a' },
  },
  {
    id: 'grill',
    kind: 'project',
    name: 'grill',
    line: 'Names the ingredients in a photo',
    rock: ['#2a1a18', '#4a2e2a', '#64403a', '#80564c', '#b0806a'],
    rockTexture: 'brick',
    edge: ['#ff9a4a', '#a83a20'],
    back: ['#d8c8b0', '#c8b498', '#dccab0', '#e6d8c2', '#f0e6d4'],
    backTexture: 'tiles',
    dark: [0.58, 0.5, 0.5],
    glow: '#ffb070',
    cloth: ['#c8402c', CREAM],
    gimmick: 'flame',
    platform: ['#8d93a6', '#4a4452', '#241d2c'],
    liquid: 'oil',
    walk: 'tomato',
    hop: 'slime',
    trophy: 'wonderbyte-alicehacks',
    signs: [
      {
        medium: 'neon',
        lines: ['Show it a plate,', 'it lists what is inside'],
      },
      {
        medium: 'paper',
        lines: ['EfficientNet, trained', 'on photos of food'],
      },
    ],
    scene(p, r) {
      p.rect(0, 62, 640, 5, '#5a5468');
      for (let x = 12; x < 640; x += 26) {
        const k = Math.floor(r() * 3);
        p.line(x, 66, x, 76, '#5a5468');
        if (k === 0) {
          p.disc(x, 86, 10, '#4a4452');
          p.disc(x, 86, 7, '#6a6472');
        } else if (k === 1) {
          p.rect(x - 1, 74, 3, 16, '#8a5a34');
          p.rect(x - 4, 88, 9, 14, '#a8adb8');
        } else {
          p.rect(x - 1, 74, 3, 24, '#a8adb8');
          p.ellipse(x, 100, 5, 6, '#a8adb8');
        }
      }
      for (let x = 10; x < 640; x += 96) {
        p.box(x, 172, 80, 52, '#8a8f9c', '#2a1a18', '#c0c4cc');
        p.rect(x + 8, 186, 30, 32, '#2a1a18');
        p.rect(x + 11, 200, 24, 14, '#a84a20');
        p.rect(x + 11, 206, 24, 8, '#e88a30');
        for (let i = 0; i < 4; i++) p.disc(x + 48 + i * 7, 180, 2, '#c8402c');
        p.rect(x + 46, 190, 28, 2, '#5a5f6c');
        if (r() > 0.4) {
          p.box(x + 14, 156, 34, 16, '#a84a3c', '#2a1a18', '#d87a5c');
          p.rect(x + 10, 160, 4, 3, '#2a1a18');
          p.rect(x + 48, 160, 4, 3, '#2a1a18');
        }
      }
    },
    // A camera over a pizza that calls out the ingredients.
    machine(p, s) {
      p.box(-76, -30, 152, 30, '#4a4452', K, '#8d93a6', '#241d2c');
      for (let i = 0; i < 12; i++) p.rect(-70 + i * 12, -34, 7, 4, '#241d2c');
      for (let i = 0; i < 11; i++) {
        const h =
          3 + Math.abs(Math.sin(s.t * 9 + i * 2)) * (s.run < 6 ? 11 : 5);
        p.rect(-66 + i * 12, -24, 6, 14, '#2a1a18');
        p.rect(-65 + i * 12, -11 - h, 4, h, i % 2 ? '#ffc93d' : '#f07f2e');
      }
      p.ellipse(0, -40, 46, 9, '#8a5a34');
      p.ellipse(0, -43, 46, 9, '#e0a050');
      p.ellipse(0, -44, 40, 7, '#f0c860');
      [
        ['#c8402c', -22, -46],
        ['#c8402c', 14, -42],
        ['#4a9a4a', -4, -47],
        ['#4a9a4a', 24, -46],
        ['#f8f0dc', -10, -42],
        ['#c8402c', 2, -44],
      ].forEach(([c, x, y]) =>
        p.ellipse(x as number, y as number, 6, 2, c as string)
      );
      p.box(-18, -122, 36, 22, '#3a3248', K, '#8d93a6');
      p.disc(0, -99, 8, K);
      p.disc(0, -99, 5, '#7ad3e8');
      p.disc(-2, -101, 1, '#ffffff');
      p.rect(-2, -138, 4, 16, '#5a5468');
      if (blink(s.t, 1.5))
        p.poly(
          [
            [-6, -92],
            [6, -92],
            [44, -50],
            [-44, -50],
          ],
          'rgba(122,211,232,0.16)'
        );
      const names = ['tomato 0.98', 'cheese 0.97', 'basil 0.91', 'olive 0.40'];
      const n = Math.floor(s.t / 1.2) % 4;
      p.box(46, -112, 66, 48, '#122420', K, '#4a4452');
      for (let i = 0; i <= n; i++)
        p.text(names[i], 50, -110 + i * 11, i === 3 ? '#8d93a6' : '#8fe06a');
      p.rect(76, -64, 4, 34, '#5a5468');
      lever(p, -92, s);
    },
    output: { glyphs: ['basil', 'tomato', 'cheese'], color: '#8fe06a' },
  },
  {
    id: 'axum-codec',
    kind: 'project',
    name: 'axum-codec',
    line: 'One handler, every wire format',
    rock: ['#14213f', '#26407a', '#345a9c', '#5080c0', '#9ac0e8'],
    rockTexture: 'tiles',
    edge: ['#ffe08a', '#c8963c'],
    back: ['#1a1c38', '#222547', '#292d54', '#323762', '#414778'],
    backTexture: 'circuit',
    dark: [0.54, 0.54, 0.66],
    glow: '#ffe0a0',
    cloth: ['#345a9c', CREAM],
    gimmick: 'beat',
    platform: ['#ffe08a', '#e0a040', '#7a4a1c'],
    walk: 'spam',
    fly: 'bat',
    signs: [
      {
        medium: 'screen',
        lines: ['JSON, CBOR, YAML, TOML:', 'ask, and it answers in kind'],
      },
      {
        medium: 'screen',
        lines: ['Borrows straight from', 'the request when it can'],
      },
    ],
    scene(p, r, mx) {
      // One banner per format, each saying the same thing its own way.
      type Line = readonly (readonly [string, string])[];
      const banners: [
        string,
        string,
        string,
        'v' | 'tail' | 'teeth',
        Line[],
      ][] = [
        [
          'json',
          '#c8963c',
          '#2a2032',
          'tail',
          [
            [['{', '#ffe08a']],
            [
              ['  "n"', '#8fd0ff'],
              [': ', CREAM],
              ['7', '#ff9a8a'],
            ],
            [['}', '#ffe08a']],
          ],
        ],
        [
          'yaml',
          '#4aa070',
          '#14342c',
          'v',
          [
            [
              ['n', '#9adf8a'],
              [': ', CREAM],
              ['7', '#ffe08a'],
            ],
            [
              ['to', '#9adf8a'],
              [':', CREAM],
            ],
            [
              ['  - ', CREAM],
              ['you', '#ffe08a'],
            ],
          ],
        ],
        [
          'toml',
          '#c84a4a',
          '#3a1626',
          'teeth',
          [
            [['[msg]', '#ff9a8a']],
            [
              ['n', CREAM],
              [' = ', '#ff9a8a'],
              ['7', '#ffe08a'],
            ],
            [['# hi', '#9a7080']],
          ],
        ],
        [
          'cbor',
          '#4a8ac8',
          '#12284a',
          'v',
          [
            [
              ['a1', '#ffe08a'],
              [' 61', '#8fd0ff'],
            ],
            [
              ['6e', '#8fd0ff'],
              [' 07', '#ff9a8a'],
            ],
          ],
        ],
        [
          'bitcode',
          '#a05ac0',
          '#2a1a40',
          'teeth',
          [[['0110', '#d8a8ff']], [['0111', '#d8a8ff']]],
        ],
      ];
      p.cable(0, 88, 640, 88, 0, '#8d93a6');
      // Two on each side of the machine, below its sign, then on along the wall.
      const spots = [-146, -89, 33, 90].map((x) => mx + x);
      for (let x = mx + 164; x < 640; x += 66) spots.push(x);
      for (let x = mx - 222; x > -60; x -= 66) spots.push(x);
      spots.forEach((x, n) => {
        const [name, rim, cloth, cut, lines] = banners[n % banners.length];
        const end =
          cut === 'v'
            ? [
                [56, 54],
                [28, 66],
                [0, 54],
              ]
            : cut === 'tail'
              ? [
                  [56, 66],
                  [28, 54],
                  [0, 66],
                ]
              : [
                  [56, 56],
                  [46, 65],
                  [37, 56],
                  [28, 65],
                  [19, 56],
                  [10, 65],
                  [0, 56],
                ];
        const shape = (inset: number) =>
          [[0, 0], [56, 0], ...end].map(
            ([a, b]) =>
              [
                x + Math.max(inset, Math.min(56 - inset, a)),
                90 + Math.max(inset, b ? b - inset * 1.4 : 0),
              ] as const
          );
        p.poly(shape(-1), K);
        p.poly(shape(0), rim);
        p.poly(shape(3), cloth);
        p.rect(x, 90, 56, 13, rim);
        p.text(name, x + 28, 91, K, { align: 'center' });
        for (const hook of [7, 47]) p.rect(x + hook, 86, 2, 6, '#d7dbe6');
        const widest = Math.max(
          ...lines.map((line) => p.width(line.map(([t]) => t).join('')))
        );
        lines.forEach((line, i) => {
          let at = x + 28 - Math.round(widest / 2);
          for (const [t, c] of line) {
            p.text(t, at, 104 + i * 11 + (lines.length < 3 ? 5 : 0), c);
            at += p.width(t);
          }
        });
      });
      // Interpreters at their desks.
      for (let x = 22; x < 640; x += 76) {
        const hair = Math.floor(r() * 3);
        p.disc(x + 16, 186, 7, '#141631');
        p.rect(x + 7, 193, 18, 9, '#141631');
        p.cable(x + 8, 184, x + 24, 184, -5 - hair, '#c8963c', 2);
        p.box(x - 4, 200, 40, 24, '#2c3a6a', '#10122a', '#4a5c98');
        p.rect(x + 3, 207, 26, 3, '#22305c');
      }
    },
    // One message, translated into whatever the header asked for.
    machine(p, s) {
      const kinds: [string, string, string][] = [
        ['json', '{"n":7}', '#ffe08a'],
        ['cbor', 'a1 61 6e 07', '#8fd0ff'],
        ['yaml', 'n: 7', '#9adf8a'],
        ['toml', 'n = 7', '#ff9a8a'],
        ['msgpack', '81 a1 6e 07', '#d8a8ff'],
      ];
      const n = Math.floor(s.run < 6 ? s.t * 3 : s.t / 1.8) % kinds.length;
      const [name, body, c] = kinds[n];
      p.box(-104, -70, 52, 40, '#26407a', K, '#5080c0');
      p.text('struct', -78, -64, '#9ac0e8', { align: 'center' });
      p.text('n: 7', -78, -50, CREAM, { align: 'center' });
      p.rect(-52, -54, 22, 8, '#8d93a6');
      p.rect(-50 + ((s.t * 24) % 16), -52, 4, 4, '#ffe08a');
      p.rect(-94, -30, 6, 30, '#26407a');
      p.rect(-70, -30, 6, 30, '#26407a');
      p.box(-30, -104, 60, 104, '#345a9c', K, '#9ac0e8', '#14213f');
      p.disc(0, -72, 23, K);
      p.disc(0, -72, 21, '#f8f0dc');
      kinds.forEach((_, i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        p.disc(Math.cos(a) * 16, -72 + Math.sin(a) * 16, 3, kinds[i][2]);
      });
      const a = (n / 5) * Math.PI * 2 - Math.PI / 2;
      p.line(0, -72, Math.cos(a) * 12, -72 + Math.sin(a) * 12, '#e23d3d', 2);
      p.text('Accept', 0, -44, '#9ac0e8', { align: 'center' });
      p.box(-25, -32, 50, 14, K, K);
      p.text(name, 0, -30, c, { align: 'center' });
      p.rect(30, -58, 18, 8, '#8d93a6');
      p.box(48, -74, 62, 28, CREAM, K, '#ffffff');
      p.rect(48, -74, 62, 6, c);
      p.text(body, 79, -62, K, { align: 'center' });
      p.rect(76, -46, 6, 46, '#26407a');
      lever(p, 48, s);
    },
    output: { glyphs: ['{ }', '0xa1', '---'], color: '#ffe08a' },
  },
  {
    id: 'miner',
    kind: 'project',
    name: 'Bitcoin miner',
    line: 'Hashing on CPU and GPU, in Rust',
    rock: ['#241a16', '#43301f', '#5d442a', '#7a5c38', '#b08a50'],
    rockTexture: 'cobble',
    edge: ['#c8a870', '#7a5c38'],
    back: cave,
    backTexture: 'cobble',
    dark: [0.4, 0.36, 0.42],
    glow: '#ffc070',
    cloth: ['#e08a20', K],
    gimmick: 'crumble',
    platform: ['#dba566', '#a9713f', '#6b4128'],
    walk: 'crab',
    fly: 'bat',
    signs: [
      {
        medium: 'wood',
        lines: ['Keep guessing until the hash', 'starts with enough zeros'],
      },
      { medium: 'wood', lines: ['Rotten planks!', 'Keep moving'] },
    ],
    scene(p, r) {
      for (let x = 20; x < 640; x += 104) {
        p.rect(x, 44, 9, 180, '#6b4128');
        p.rect(x + 1, 44, 2, 180, '#a9713f');
        p.rect(x + 78, 44, 9, 180, '#6b4128');
        p.rect(x + 79, 44, 2, 180, '#a9713f');
        p.rect(x - 6, 40, 100, 9, '#7a4c2e');
        p.rect(x - 6, 40, 100, 2, '#a9713f');
        p.poly(
          [
            [x + 9, 49],
            [x + 26, 49],
            [x + 9, 68],
          ],
          '#5a3622'
        );
        p.poly(
          [
            [x + 78, 49],
            [x + 61, 49],
            [x + 78, 68],
          ],
          '#5a3622'
        );
      }
      for (let i = 0; i < 60; i++) {
        const x = r() * 640;
        const y = 54 + r() * 150;
        p.rect(x, y, 3, 2, '#e0a030');
        p.rect(x, y, 1, 1, '#ffe08a');
      }
      p.rect(0, 219, 640, 2, '#8d93a6');
      for (let x = 0; x < 640; x += 12) p.rect(x, 221, 7, 3, '#5a3622');
      for (const x of [90, 390, 560]) {
        p.poly(
          [
            [x, 200],
            [x + 36, 200],
            [x + 31, 217],
            [x + 5, 217],
          ],
          '#5a5468'
        );
        p.rect(x - 1, 198, 38, 3, '#8d93a6');
        p.disc(x + 9, 218, 3, K);
        p.disc(x + 27, 218, 3, K);
        for (let i = 0; i < 8; i++)
          p.disc(
            x + 5 + i * 4,
            197 - (i % 3) * 2,
            3,
            i % 2 ? '#e0a030' : '#ffc93d'
          );
      }
    },
    // A slot machine for hashes: it wins on leading zeros.
    machine(p, s) {
      const t = running(s, 3);
      const win = s.run < 6;
      p.box(-72, -108, 144, 108, '#7a4c2e', K, '#dba566', '#43301f');
      p.box(-62, -100, 124, 20, '#e08a20', K, '#ffd070');
      p.text('nonce', -54, -95, K);
      p.text(
        String(
          win && t < 0 ? 2083236893 : Math.floor(s.t * 91273) % 4294967295
        ),
        56,
        -95,
        K,
        { align: 'right' }
      );
      const hex = '0123456789abcdef';
      for (let i = 0; i < 8; i++) {
        const x = -60 + i * 15;
        p.box(x, -74, 14, 24, CREAM, K, '#ffffff', '#c8b89a');
        const locked = win && (t < 0 || t * 9 > i);
        const c = locked
          ? i < 5
            ? '0'
            : hex[(i * 7) % 16]
          : hex[Math.floor(hash(i, Math.floor(s.t * 14)) * 16)];
        p.text(c, x + 7, -67, locked && i < 5 ? '#e08a20' : K, {
          align: 'center',
        });
      }
      p.box(-54, -40, 108, 14, K, K);
      for (let i = 0; i < 12; i++)
        p.rect(
          -51 + i * 9,
          -37,
          6,
          8,
          win || i / 12 < (Math.sin(s.t * 3) + 1.4) / 3 ? '#5ec26a' : '#2e4a34'
        );
      p.text('block found!', 0, -20, win && t < 0 ? '#ffc93d' : '#5a3622', {
        align: 'center',
      });
      for (const x of [-92, 84]) {
        p.box(x - 6, -56, 24, 56, '#3a3248', K, '#5a5468');
        for (let i = 0; i < 3; i++) {
          p.disc(x + 6, -46 + i * 17, 7, K);
          p.line(
            x + 6,
            -46 + i * 17,
            x + 6 + Math.cos(s.t * 16 + i) * 6,
            -46 + i * 17 + Math.sin(s.t * 16 + i) * 6,
            '#8d93a6',
            2
          );
          p.line(
            x + 6,
            -46 + i * 17,
            x + 6 - Math.cos(s.t * 16 + i) * 6,
            -46 + i * 17 - Math.sin(s.t * 16 + i) * 6,
            '#8d93a6',
            2
          );
        }
      }
      lever(p, 110, s);
    },
    output: { glyphs: ['₿', '000000', '₿'], color: '#ffc93d' },
  },
  {
    id: 'ira',
    kind: 'project',
    name: 'ira',
    line: 'A 3D game engine on wgpu',
    rock: ['#0b1a2c', '#12385a', '#1a5080', '#38b0d8', '#c0f4ff'],
    rockTexture: 'wire',
    edge: ['#c0f4ff', '#38b0d8'],
    square: true,
    back: ['#0a0f1c', '#0c1424', '#0e182a', '#111d33', '#1a4058'],
    backTexture: 'wire',
    dark: [0.6, 0.6, 0.68],
    glow: '#80f0ff',
    cloth: ['#1a5080', '#c0f4ff'],
    gimmick: 'cull',
    platform: ['#c0f4ff', '#38b0d8', '#12385a'],
    walk: 'imp',
    fly: 'eye',
    signs: [
      { medium: 'neon', lines: ['100,000+ objects,', 'real-time physics'] },
      { medium: 'neon', lines: ['Not looking at it?', 'Then it is not drawn'] },
    ],
    scene(p, r) {
      p.disc(480, 104, 46, '#c8407a');
      p.disc(480, 104, 43, '#f0785a');
      for (let i = 0; i < 7; i++)
        p.rect(430, 104 + i * 7, 100, 1 + i * 0.6, '#0e182a');
      for (let i = 0; i < 60; i++)
        p.rect(r() * 640, 36 + r() * 100, 1, 1, '#80c0d8');
      for (let x = 0; x < 640; x += 4) {
        const h = 26 + Math.abs(Math.sin(x / 37) * 34 + Math.sin(x / 13) * 14);
        p.rect(x, 184 - h, 4, 1, '#38b0d8');
        if (x % 16 === 0) p.line(x, 184 - h, x, 184, '#14506c');
      }
      p.rect(0, 184, 640, 40, '#0c1424');
      for (let i = 0; i < 7; i++)
        p.rect(0, 184 + i * i * 0.9, 640, 1, '#1f7a98');
      for (let i = -20; i < 21; i++)
        p.line(320 + i * 14, 184, 320 + i * 52, 224, '#1a5f7a');
    },
    // The same cube as wires, then faces, then lit.
    machine(p, s) {
      p.poly(
        [
          [-40, -14],
          [40, -14],
          [56, 0],
          [-56, 0],
        ],
        '#12385a'
      );
      p.rect(-40, -15, 80, 2, '#38b0d8');
      p.poly(
        [
          [-34, -16],
          [34, -16],
          [58, -122],
          [-58, -122],
        ],
        'rgba(128,240,255,0.08)'
      );
      const a = s.t * (s.run < 6 ? 2.4 : 0.8);
      const stage =
        s.run < 6 ? Math.min(2, Math.floor(s.run)) : Math.floor(s.t / 3) % 3;
      const pts = [-1, 1].flatMap((x) =>
        [-1, 1].flatMap((y) =>
          [-1, 1].map((z) => {
            const u = x * Math.cos(a) - z * Math.sin(a);
            const w = x * Math.sin(a) + z * Math.cos(a);
            const v = y * 0.88 - w * 0.47;
            const d = 3.4 + w * 0.88 + y * 0.47;
            return [(u * 92) / d, -72 + (v * 92) / d, d] as const;
          })
        )
      );
      const faces = [
        [0, 1, 3, 2],
        [4, 6, 7, 5],
        [0, 4, 5, 1],
        [2, 3, 7, 6],
        [0, 2, 6, 4],
        [1, 5, 7, 3],
      ];
      const tone = [
        '#1a5080',
        '#38b0d8',
        '#c0f4ff',
        '#2a80a8',
        '#f0785a',
        '#c8407a',
      ];
      if (stage)
        faces
          .map((f, i) => ({ f, i, z: f.reduce((n, k) => n + pts[k][2], 0) }))
          .sort((q, w) => w.z - q.z)
          .forEach(({ f, i }) =>
            p.poly(
              f.map((k) => [pts[k][0], pts[k][1]] as const),
              stage === 2 ? tone[i] : '#1a5080'
            )
          );
      if (stage < 2)
        for (let i = 0; i < 8; i++)
          for (const b of [1, 2, 4])
            if (!(i & b))
              p.line(
                pts[i][0],
                pts[i][1],
                pts[i | b][0],
                pts[i | b][1],
                '#80f0ff'
              );
      p.box(62, -100, 46, 40, '#0b1a2c', '#38b0d8');
      p.text(['wires', 'faces', 'light'][stage], 66, -96, '#80f0ff');
      p.text(
        `${208 + Math.floor(hash(Math.floor(s.t * 3), 1) * 9)} fps`,
        66,
        -84,
        '#5ec26a'
      );
      for (let i = 0; i < 12; i++)
        p.rect(
          66 + i * 3,
          -64 - hash(i, Math.floor(s.t * 3)) * 6,
          2,
          6,
          '#5ec26a'
        );
      p.rect(83, -60, 4, 60, '#12385a');
      lever(p, -72, s);
    },
    output: { glyphs: ['▲', '▲', '▲'], color: '#80f0ff' },
  },
  {
    id: 'basket',
    kind: 'project',
    name: 'basket',
    line: 'An HTTP/1.1 stack from nothing',
    rock: ['#5a3a1c', '#8a5e30', '#a87a42', '#c89a5c', '#ecc88c'],
    rockTexture: 'wicker',
    edge: ['#f8f0dc', '#c84a4a'],
    back: ['#5a7a4a', '#658852', '#70955c', '#7da268', '#93b47c'],
    backTexture: 'sand',
    dark: [0.7, 0.68, 0.64],
    glow: '#fff0c0',
    cloth: ['#c84a4a', CREAM],
    gimmick: 'carrier',
    platform: ['#ecc88c', '#a87a42', '#5a3a1c'],
    walk: 'crab',
    fly: 'moth',
    signs: [
      { medium: 'wood', lines: ['GET /lunch', '200 OK'] },
      { medium: 'wood', lines: ['Client and server,', 'parser and all'] },
    ],
    scene(p, r) {
      p.ellipse(120, 224, 190, 70, '#557a4a');
      p.ellipse(470, 224, 240, 88, '#4d7044');
      for (let x = 20; x < 640; x += 92) {
        p.rect(x + 18, 150, 10, 74, '#5a3a1c');
        p.disc(x + 23, 128, 30, '#3f6a3a');
        p.disc(x + 16, 118, 22, '#4f7f46');
        p.disc(x + 32, 124, 16, '#5a8c4e');
        for (let i = 0; i < 6; i++)
          p.disc(x + 6 + r() * 36, 108 + r() * 36, 2, '#e0503c');
      }
      for (let x = 50; x < 640; x += 150) {
        p.poly(
          [
            [x, 212],
            [x + 62, 212],
            [x + 74, 224],
            [x - 12, 224],
          ],
          '#f0e6d4'
        );
        for (let i = 0; i < 6; i += 2) {
          p.rect(x + i * 11, 212, 11, 6, '#c84a4a');
          p.rect(x + 5 + i * 11, 218, 12, 6, '#c84a4a');
        }
        p.box(x + 20, 196, 26, 16, '#a87a42', '#5a3a1c', '#ecc88c');
        p.cable(x + 21, 197, x + 45, 197, -9, '#5a3a1c', 2);
      }
      for (let i = 0; i < 90; i++)
        p.rect(r() * 640, 214 + r() * 8, 1, 4, '#8fc070');
    },
    // A cable car of requests: empty baskets go out and come back full.
    machine(p, s) {
      const box = (x: number, a: string, b: string) => {
        p.box(x - 24, -74, 48, 74, '#a87a42', K, '#ecc88c', '#5a3a1c');
        for (let i = 0; i < 10; i++)
          for (let k = 0; k < 6; k++)
            if ((i + k) % 2)
              p.rect(x - 21 + k * 7, -48 + i * 4, 6, 3, '#8a5e30');
        p.box(x - 20, -70, 40, 16, CREAM, K);
        p.text(a, x, -67, b, { align: 'center' });
        p.poly(
          [
            [x - 30, -74],
            [x, -96],
            [x + 30, -74],
          ],
          '#c84a4a'
        );
        p.poly(
          [
            [x, -96],
            [x + 30, -74],
            [x + 8, -74],
          ],
          '#8f3030'
        );
      };
      p.cable(-80, -110, 80, -110, 4, '#3a3248');
      p.cable(-80, -122, 80, -122, 4, '#3a3248');
      p.rect(-84, -128, 5, 60, '#5a3a1c');
      p.rect(80, -128, 5, 60, '#5a3a1c');
      box(-82, 'client', '#3568c8');
      box(82, 'server', '#2e7d4f');
      // Two baskets on a loop, changing over inside the boxes at the ends.
      const lap = moved(s, 0.2, 1, 3);
      inside(p, -78, -140, 156, 80, () => {
        for (const back of [false, true]) {
          const u = lap % 1;
          const x = back ? 96 - u * 192 : -96 + u * 192;
          const y = (back ? -110 : -122) + 16 * u * (1 - u);
          p.rect(x, y, 1, 10, K);
          p.poly(
            [
              [x - 12, y + 10],
              [x + 13, y + 10],
              [x + 9, y + 24],
              [x - 8, y + 24],
            ],
            '#c89a5c'
          );
          p.rect(x - 12, y + 10, 25, 2, '#ecc88c');
          if (back) {
            p.disc(x - 5, y + 8, 4, '#e0503c');
            p.disc(x + 4, y + 7, 5, '#f0c860');
          }
          p.text(back ? '200' : 'GET', x, y + 13, K, { align: 'center' });
        }
      });
      for (const x of [-92, 92]) {
        p.box(x - 16, -126, 32, 42, '#5a3a1c', K, '#a87a42');
        p.poly(
          [
            [x - 21, -125],
            [x, -137],
            [x + 21, -125],
          ],
          '#c84a4a'
        );
        p.rect(x - 8, -112, 16, 3, K);
      }
      p.text(s.run < 6 ? 'keep-alive' : 'HTTP/1.1', 0, -58, CREAM, {
        align: 'center',
        outline: '#3f5a34',
      });
      lever(p, 0, s);
    },
    output: { glyphs: ['200', '304', '200'], color: '#ecc88c' },
  },
  {
    id: 'ciena-swe',
    kind: 'job',
    name: 'Ciena',
    line: 'Software Engineer Intern, 2023-2024',
    rock: ['#1c1a2e', '#343050', '#4a4468', '#645d84', '#9c94b8'],
    rockTexture: 'panels',
    edge: ['#ff9ab0', '#c03a5c'],
    square: true,
    back: ['#12101f', '#1a1729', '#201d32', '#28243e', '#352f50'],
    backTexture: 'panels',
    dark: [0.46, 0.44, 0.56],
    glow: '#ff9ab0',
    cloth: ['#c03a5c', CREAM],
    gimmick: 'laser',
    platform: ['#9c94b8', '#4a4468', '#1c1a2e'],
    walk: 'bug',
    fly: 'drone',
    item: 'lamp',
    trophy: 'mound-hack-the-hill-2',
    signs: [
      {
        medium: 'screen',
        lines: ['Terabytes of logs a day,', 'sorted by a Rust service'],
      },
      { medium: 'screen', lines: ['On-call fixes', 'landed 30% faster'] },
    ],
    scene(p, r) {
      for (let x = 6; x < 640; x += 58) {
        p.box(x, 78, 44, 146, '#262139', '#0c0a16', '#4a4468');
        for (let y = 84; y < 214; y += 11) {
          p.rect(x + 4, y, 36, 8, '#171326');
          for (let i = 0; i < 5; i++)
            if (r() > 0.35)
              p.rect(
                x + 7 + i * 5,
                y + 3,
                2,
                2,
                ['#5ec26a', '#ffc93d', '#7ad3e8', '#e23d3d'][
                  Math.floor(r() * 3.3)
                ]
              );
          p.rect(x + 33, y + 2, 5, 4, '#343050');
        }
      }
      const cs = ['#ff7a9a', '#ffc070', '#7ad3e8', '#b08aff'];
      for (let i = 0; i < 18; i++) {
        const x = r() * 600;
        p.cable(
          x,
          40 + r() * 20,
          x + 60 + r() * 140,
          40 + r() * 20,
          10 + r() * 16,
          cs[i % 4]
        );
      }
    },
    // Endless logs printed out; errors get picked and filed.
    machine(p, s) {
      const u = s.run < 6 ? 3 : 1;
      p.box(-104, -104, 86, 104, '#343050', K, '#9c94b8', '#1c1a2e');
      monitor(p, -98, -98, 74, 52, '#0c1420');
      scroll(
        p,
        [
          'INFO  link up',
          'INFO  synced',
          'ERROR timeout',
          'INFO  ack',
          'WARN  retry',
          'ERROR no route',
        ],
        -95,
        -95,
        4,
        s.t * u,
        '#7ad3e8',
        68
      );
      const feed = moved(s, 10, 45);
      inside(p, -94, -34, 66, 29, () => {
        for (let i = 0; i < 5; i++) {
          const y = -43 + ((i * 9 + feed) % 45);
          p.rect(-88, y, 54, 8, i % 2 ? '#f8f0dc' : '#dfe8dc');
          const err = i === 2;
          p.rect(
            -84,
            y + 3,
            err ? 40 : 28 + i * 4,
            1,
            err ? '#e23d3d' : '#8d93a6'
          );
        }
      });
      p.rect(-94, -38, 66, 5, K);
      p.box(-94, -8, 66, 8, '#4a4468', K, '#9c94b8');
      // Sorted lines fly from behind the classifier into the bins.
      const sorted = moved(s, 0.6, 1, 6);
      for (let i = 0; i < 3; i++) {
        const v = (sorted + i / 3) % 1;
        p.rect(
          10 + (32 + i * 26) * v,
          -74 + 42 * v * v - Math.sin(v * Math.PI) * 18,
          9,
          7,
          '#ff8a80'
        );
      }
      p.box(-14, -86, 40, 86, '#c03a5c', K, '#ff9ab0', '#7a2038');
      p.text('class', 6, -80, CREAM, { align: 'center' });
      p.disc(6, -54, 12, K);
      p.disc(6, -54, 10, '#201d32');
      const a = s.t * 5 * u;
      p.line(6, -54, 6 + Math.cos(a) * 9, -54 + Math.sin(a) * 9, '#ff9ab0', 2);
      p.rect(-6, -34, 24, 3, K);
      ['net', 'disk', 'code'].forEach((n, i) => {
        const x = 34 + i * 26;
        p.box(x, -40, 24, 40, '#4a4468', K, '#9c94b8');
        p.rect(x + 3, -36, 18, 9, CREAM);
        p.text(n, x + 12, -37, K, { align: 'center' });
        p.rect(x + 8, -18, 8, 3, '#1c1a2e');
      });
      lever(p, 112, s);
    },
    output: { glyphs: ['ERR', 'net', 'code'], color: '#ff8a80' },
  },
  {
    id: 'crave',
    kind: 'project',
    name: 'crave',
    line: 'A million recipes, ranked for you',
    rock: ['#6a3a3a', '#d08a5a', '#e8b078', '#f4cc98', '#fff0d8'],
    rockTexture: 'cake',
    edge: ['#ffb0c8', '#e07a9a'],
    back: ['#7a4a5a', '#8c566a', '#9a6076', '#a86c84', '#bc8098'],
    backTexture: 'tiles',
    dark: [0.68, 0.6, 0.64],
    glow: '#ffe0d0',
    cloth: ['#e07a9a', CREAM],
    gimmick: 'bounce',
    platform: ['#ffc0d8', '#f07aa8', '#a83c6c'],
    walk: 'tomato',
    hop: 'slime',
    signs: [
      {
        medium: 'paper',
        lines: ['100+ users, and a million', 'recipes to match them with'],
      },
      { medium: 'paper', lines: ['Jelly holds your weight.', 'Briefly.'] },
    ],
    scene(p, r) {
      for (let x = 8; x < 640; x += 92)
        for (const y of [96, 136, 176]) {
          shelf(p, x, y, 80, '#fff0d8', '#d08a5a');
          for (let i = 0; i < 5; i++) {
            const k = Math.floor(r() * 4);
            const q = x + 8 + i * 15;
            if (k === 0) {
              p.box(
                q - 5,
                y - 16,
                11,
                16,
                ['#e8b078', '#c86a5a', '#8fb870'][Math.floor(r() * 3)],
                '#5a3040',
                '#fff0d8'
              );
              p.rect(q - 5, y - 18, 11, 3, '#c84a4a');
            } else if (k === 1) {
              p.poly(
                [
                  [q - 5, y - 6],
                  [q + 6, y - 6],
                  [q + 4, y],
                  [q - 3, y],
                ],
                '#c86a5a'
              );
              p.disc(q, y - 9, 5, '#ffc0d8');
              p.disc(q, y - 14, 2, '#e23d3d');
            } else if (k === 2) {
              p.ellipse(q, y - 5, 7, 5, '#d08a4a');
              p.rect(q - 3, y - 8, 1, 3, '#f4cc98');
              p.rect(q + 1, y - 8, 1, 3, '#f4cc98');
            }
          }
        }
      for (let x = 30; x < 640; x += 120) {
        p.box(x, 196, 90, 28, '#c86a8a', '#5a3040', '#ffb0c8');
        p.rect(x - 4, 192, 98, 5, '#fff0d8');
      }
    },
    // A pot of recipes: the ones nearest to your taste float up.
    machine(p, s) {
      const u = s.run < 6 ? 2.5 : 1;
      p.rect(-52, -8, 104, 8, '#5a3040');
      for (let i = 0; i < 8; i++) {
        const h = 4 + Math.abs(Math.sin(s.t * 8 + i)) * 6;
        p.rect(-44 + i * 12, -8 - h, 6, h, i % 2 ? '#ffc93d' : '#f07f2e');
      }
      // Back of the rim and the soup, then whatever is rising out of it, then
      // the front of the pot over the top.
      p.ellipse(0, -64, 62, 8, K);
      p.ellipse(0, -64, 60, 7, '#6a6478');
      p.ellipse(0, -62, 55, 5, '#e07a4a');
      for (let i = 0; i < 5; i++) {
        const v = (s.t * 0.9 + i * 0.37) % 1;
        p.disc(
          Math.sin(i * 9.1) * 40,
          -63,
          Math.sin(v * Math.PI) * 4,
          '#ffb27a'
        );
      }
      p.line(16, -56, 30 + Math.sin(s.t * 3 * u) * 10, -112, '#8a5a34', 3);
      const rise = moved(s, 0.12, 1, 1);
      for (let i = 0; i < 9; i++) {
        const v = (i / 9 + rise) % 1;
        const x = Math.sin(i * 2.4 + s.t * 0.7) * (18 + v * 46);
        const y = -46 - v * 88;
        const near = i % 3 === 0;
        p.g.save();
        p.g.globalAlpha = Math.min(1, (1 - v) * 5);
        p.box(x - 8, y - 6, 16, 12, near ? '#fff0d8' : '#c89aa8', '#5a3040');
        p.rect(x - 5, y - 3, 10, 1, '#c86a5a');
        p.rect(x - 5, y, 7, 1, '#c86a5a');
        if (near) {
          p.g.globalAlpha *= Math.max(0, Math.min(1, (v - 0.35) * 8));
          p.text(`.9${i % 9}`, x, y - 17, CREAM, {
            align: 'center',
            outline: '#5a3040',
          });
        }
        p.g.restore();
      }
      p.poly(
        [
          [-60, -62],
          [60, -62],
          [48, -16],
          [-48, -16],
        ],
        '#5a5468'
      );
      for (let x = -62; x < 62; x++) {
        const dip = Math.round(5 * Math.sqrt(1 - ((x + 0.5) / 62.5) ** 2));
        p.rect(x, -65 + dip, 1, 7, K);
        p.rect(x, -64 + dip, 1, 5, '#8d93a6');
        p.rect(x, -64 + dip, 1, 1, '#d7dbe6');
      }
      p.rect(-49, -48, 5, 26, '#8d93a6');
      p.rect(-76, -56, 16, 5, '#8d93a6');
      p.rect(60, -56, 16, 5, '#8d93a6');
      p.box(76, -92, 30, 34, CREAM, K);
      p.text('you', 91, -90, K, { align: 'center' });
      p.poly(
        [
          [86, -72],
          [91, -77],
          [96, -72],
          [91, -65],
        ],
        '#e23d3d'
      );
      p.rect(89, -58, 4, 58, '#5a3040');
      lever(p, -86, s);
    },
    output: { glyphs: ['♥', '.98', '♥'], color: '#ffb0c8' },
  },
  {
    id: 'quasi',
    kind: 'project',
    name: 'quasi',
    line: 'A slightly off-putting language',
    rock: ['#2a2030', '#4a4048', '#645a5e', '#807672', '#b0a898'],
    rockTexture: 'cobble',
    edge: ['#b0c87a', '#6a7a3c'],
    grass: '#8aa050',
    back: ['#201c22', '#2a262c', '#322d33', '#3b363b', '#484247'],
    backTexture: 'planks',
    dark: [0.44, 0.44, 0.44],
    glow: '#d8ff9a',
    cloth: ['#6a7a3c', CREAM],
    gimmick: 'reveal',
    platform: ['#d8d0b8', '#a09880', '#5a5448'],
    walk: 'imp',
    fly: 'eye',
    signs: [
      {
        medium: 'paper',
        lines: ['Interpreted: the next line', 'only exists once you get there'],
      },
      { medium: 'paper', lines: ['it is watching'] },
    ],
    scene(p, r) {
      for (let i = 0; i < 9; i++) {
        const x = 20 + i * 70;
        const y = 74 + r() * 60;
        const w = 36 + r() * 14;
        const h = 30 + r() * 16;
        const k = (r() - 0.5) * 14;
        p.poly(
          [
            [x, y + k],
            [x + w, y - k],
            [x + w, y + h - k],
            [x, y + h + k],
          ],
          '#6a5a3c'
        );
        p.poly(
          [
            [x + 4, y + 4 + k],
            [x + w - 4, y + 4 - k],
            [x + w - 4, y + h - 4 - k],
            [x + 4, y + h - 4 + k],
          ],
          '#1c181e'
        );
        p.ellipse(x + w / 2, y + h / 2, 11, 7, '#d8d0b8');
        p.disc(x + w / 2 + (r() - 0.5) * 8, y + h / 2, 4, '#4a7a4a');
        p.disc(x + w / 2, y + h / 2, 2, K);
      }
      for (let x = 30; x < 640; x += 128) {
        p.poly(
          [
            [x, 224],
            [x + 6, 172],
            [x + 50, 164],
            [x + 46, 224],
          ],
          '#3f3634'
        );
        p.poly(
          [
            [x + 5, 224],
            [x + 11, 178],
            [x + 45, 171],
            [x + 41, 224],
          ],
          '#201c22'
        );
        p.disc(x + 36, 200, 2, '#c8a23c');
      }
      for (let i = 0; i < 14; i++)
        p.text(
          [';', '??', 'nil', '=>', '~'][i % 5],
          r() * 620,
          60 + r() * 130,
          '#4a4448'
        );
    },
    // It chews a line into tokens, one bite at a time, and looks at you.
    machine(p, s) {
      const open = Math.abs(Math.sin(s.t * (s.run < 6 ? 8 : 2.4))) * 12;
      const look = Math.max(-4, Math.min(4, s.dx / 14));
      const lookY = Math.max(-3, Math.min(3, s.dy / 20));
      // Tokens come out from behind the head and drop into the tray.
      const out = moved(s, 0.22, 1);
      ['let', 'a', '=', '(', '1'].forEach((c, i) => {
        const u = (i / 5 + out) % 1;
        const x = 30 + u * 70;
        p.box(x - 9, -54 + u * u * 40, 18, 13, '#d8d0b8', K);
        p.text(c, x, -53 + u * u * 40, '#5a3a5a', { align: 'center' });
      });
      p.box(82, -20, 34, 20, '#645a5e', K, '#9a9084');
      p.ellipse(0, -66, 52, 46, K);
      p.ellipse(0, -66, 50, 44, '#807672');
      p.ellipse(-4, -72, 40, 32, '#9a9084');
      for (const [x, r] of [
        [-20, 12],
        [16, 15],
        [0, 7],
      ] as const) {
        const y = x === 0 ? -104 : -78;
        p.disc(x, y, r + 1, K);
        p.disc(x, y, r, '#f0ead0');
        if (Math.sin(s.t * 0.9 + x) > -0.96) {
          p.disc(x + look * (r / 15), y + lookY, r * 0.45, '#5a8a3c');
          p.disc(x + look * (r / 15), y + lookY, r * 0.22, K);
        } else p.rect(x - r, y - 1, r * 2, 2, K);
      }
      p.ellipse(0, -44, 30, 6 + open, K);
      for (let i = 0; i < 7; i++) {
        p.rect(-25 + i * 8, -50 - open * 0.7, 5, 6, '#f0ead0');
        p.rect(-22 + i * 7, -44 + open * 0.6, 5, 5, '#f0ead0');
      }
      p.rect(-34, -24, 10, 24, '#645a5e');
      p.rect(24, -24, 10, 24, '#645a5e');
      const src = 'let a = (1 + 2)';
      const lap = p.width(src) + 16;
      const off = (s.t * 18) % lap;
      p.g.save();
      p.g.beginPath();
      p.g.rect(-112, -60, 90, 20);
      p.g.clip();
      for (let k = -1; k < 3; k++)
        p.text(src, -112 + (k - 1) * lap + off, -48, '#d8ff9a');
      p.g.restore();
      p.box(-118, -64, 12, 64, '#645a5e', K, '#9a9084');
      p.rect(-114, -54, 4, 18, K);
      lever(p, -56, s);
    },
    output: { glyphs: ['tok', '??', ';'], color: '#d8ff9a' },
  },
  {
    id: 'moonqwake',
    kind: 'win',
    name: 'MoonQwake',
    line: '1st place, NASA Space Apps Ottawa 2023',
    rock: ['#3e4260', '#6a6f8c', '#8c91ab', '#aeb3c6', '#dfe2ea'],
    rockTexture: 'moon',
    edge: ['#ffffff', '#dfe2ea'],
    back: ['#0a0b18', '#0c0d1c', '#0d0f20', '#0f1124', '#12142a'],
    backTexture: 'moon',
    dark: [0.62, 0.62, 0.72],
    glow: '#c8d8ff',
    cloth: ['#5d6590', CREAM],
    gimmick: 'ledge',
    platform: ['#dfe2ea', '#8c91ab', '#3e4260'],
    gravity: 0.38,
    quakes: true,
    hop: 'imp',
    walk: 'imp',
    trophy: 'moonqwake-space-apps',
    signs: [
      {
        medium: 'stone',
        lines: ['Real moonquakes, on a globe', 'you can scrub through time'],
      },
      { medium: 'stone', lines: ['Mind the ceiling'] },
    ],
    scene(p, r) {
      for (let i = 0; i < 220; i++)
        p.rect(
          r() * 640,
          34 + r() * 150,
          1,
          1,
          ['#ffffff', '#9aa4d0', '#5d6590'][Math.floor(r() * 3)]
        );
      const ex = 330;
      p.disc(ex, 92, 37, '#7ab6f0');
      p.disc(ex, 92, 35, '#2f6fc4');
      for (const [x, y, a, b] of [
        [-14, -12, 14, 9],
        [-8, 8, 8, 13],
        [16, -6, 11, 8],
        [12, 14, 7, 5],
      ])
        p.ellipse(ex + x, 92 + y, a, b, '#58b06a');
      for (const [x, y, a] of [
        [-10, -20, 16],
        [6, 2, 20],
        [-6, 20, 15],
      ])
        p.ellipse(ex + x, 92 + y, a, 2, '#ffffff');
      p.poly(
        [
          [ex + 14, 60],
          [ex + 34, 78],
          [ex + 36, 98],
          [ex + 24, 118],
          [ex + 10, 127],
          [ex + 24, 100],
        ],
        'rgba(10,20,60,0.45)'
      );
      for (const [b, a, c, k] of [
        [176, 18, '#1b1d34', 1],
        [198, 14, '#282b46', 5],
      ] as const)
        for (let x = 0; x < 640; x++) {
          const y = b - a * Math.sin(x / 50 + k) * Math.cos(x / 31 + k);
          p.rect(x, y, 1, 224 - y, c);
        }
      for (let i = 0; i < 9; i++)
        p.ellipse(r() * 640, 208 + r() * 10, 10 + r() * 14, 3, '#1b1d34');
    },
    // A lander with a seismograph; hitting it starts a quake.
    machine(p, s) {
      p.line(-34, -26, -56, 0, '#8d93a6', 3);
      p.line(34, -26, 56, 0, '#8d93a6', 3);
      p.rect(-64, -3, 18, 3, '#d7dbe6');
      p.rect(46, -3, 18, 3, '#d7dbe6');
      p.rect(-6, -22, 12, 14, '#5a5468');
      p.box(-40, -52, 80, 30, '#d98a1f', K, '#ffe08a', '#8a4a10');
      for (let i = 0; i < 5; i++)
        p.line(-36 + i * 16, -50, -30 + i * 16, -24, '#ffc93d');
      p.poly(
        [
          [-26, -52],
          [-34, -84],
          [-16, -102],
          [16, -102],
          [34, -84],
          [26, -52],
        ],
        '#d7dbe6'
      );
      p.poly(
        [
          [10, -102],
          [16, -102],
          [34, -84],
          [26, -52],
          [14, -52],
        ],
        '#8d93a6'
      );
      p.poly(
        [
          [-24, -78],
          [-14, -90],
          [2, -90],
          [2, -70],
          [-20, -70],
        ],
        K
      );
      p.poly(
        [
          [-20, -78],
          [-12, -87],
          [-6, -87],
          [-14, -74],
        ],
        '#7ad3e8'
      );
      p.line(0, -102, 0, -116, '#8d93a6');
      p.disc(0, -118, 4, '#d7dbe6');
      p.box(58, -84, 54, 40, K, '#8d93a6');
      let last = -64;
      for (let i = 0; i < 48; i++) {
        const amp = s.run < 4 ? 14 * Math.exp(-s.run / 2) + 1 : 2;
        const y = -64 + (hash(Math.floor(s.t * 24) + i, 4) - 0.5) * 2 * amp;
        p.line(61 + i, last, 62 + i, y, '#ff8a4a');
        last = y;
      }
      p.rect(83, -44, 4, 44, '#8d93a6');
      p.rect(-94, -58, 2, 58, '#d7dbe6');
      p.rect(-92, -58, 26, 16, '#c84a4a');
      p.poly(
        [
          [-83, -46],
          [-79, -56],
          [-75, -46],
        ],
        CREAM
      );
      lever(p, -76, s);
    },
    output: { glyphs: ['M 4.2', 'M 5.5', 'M 3.1'], color: '#ffb48a' },
  },
  {
    id: 'noteboard',
    kind: 'project',
    name: 'noteboard',
    line: 'Write a song together, live',
    rock: ['#1c1c2c', '#30304a', '#f0ece0', '#d8d4c8', '#ffffff'],
    rockTexture: 'tiles',
    edge: ['#ffffff', '#c8c4d8'],
    square: true,
    back: ['#241c44', '#2e2456', '#362b64', '#403374', '#50428c'],
    backTexture: 'tiles',
    dark: [0.58, 0.54, 0.68],
    glow: '#e0c8ff',
    cloth: ['#6a4ac0', CREAM],
    gimmick: 'beat',
    platform: ['#ff9ae0', '#c85ad0', '#5a2c8a'],
    hop: 'slime',
    fly: 'moth',
    signs: [
      {
        medium: 'neon',
        lines: ['Colours are notes.', 'Everyone paints at once'],
      },
      { medium: 'neon', lines: ['Listen, then jump'] },
    ],
    scene(p, r) {
      for (const y of [84, 148]) {
        for (let i = 0; i < 5; i++)
          p.cable(0, y + i * 8, 640, y + i * 8, 6, '#8070b8');
        for (let x = 24; x < 640; x += 38 + r() * 30) {
          const n = y + Math.floor(r() * 8) * 4;
          p.ellipse(x, n + 6, 5, 4, '#e0c8ff');
          p.rect(x + 4, n - 16, 2, 22, '#e0c8ff');
          if (r() > 0.5) {
            p.rect(x + 4, n - 16, 20, 4, '#e0c8ff');
            p.rect(x + 22, n - 16, 2, 22, '#e0c8ff');
            p.ellipse(x + 18, n + 6, 5, 4, '#e0c8ff');
          }
        }
      }
      for (let x = 0; x < 640; x += 14) {
        p.box(x, 196, 14, 28, '#f0ece0', '#1c1c2c', '#ffffff');
        if ([1, 2, 4, 5, 6].includes((x / 14) % 7))
          p.rect(x - 4, 196, 8, 17, '#1c1c2c');
      }
    },
    // A sequencer: the bar sweeps over the tiles and they light up.
    machine(p, s) {
      p.box(-98, -122, 196, 106, '#1c1c2c', K, '#6a5aa8');
      const col = Math.floor(s.beat * 4) % 16;
      const cs = [
        '#ff6a8a',
        '#ffb04a',
        '#ffe06a',
        '#7ae08a',
        '#6ac8ff',
        '#b08aff',
        '#ff9ae0',
        '#8affd8',
      ];
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 16; x++) {
          const on =
            hash(x % 8, y, 11 + Math.floor(s.count % 4)) > 0.8 ||
            (y === 7 && x % 4 === 0);
          const hit = on && x === col;
          p.rect(-93 + x * 12, -117 + y * 12, 10, 10, on ? cs[y] : '#2e2a48');
          if (on) {
            p.rect(-93 + x * 12, -117 + y * 12, 10, 2, '#ffffff');
            if (!hit) p.rect(-92 + x * 12, -115 + y * 12, 8, 7, cs[y]);
          }
          if (hit) p.rect(-95 + x * 12, -119 + y * 12, 14, 14, '#ffffff');
        }
      p.rect(-94 + col * 12, -120, 1, 100, 'rgba(255,255,255,0.6)');
      [
        [30, 40, '#ff6a8a'],
        [-40, 60, '#6ac8ff'],
        [70, 80, '#ffe06a'],
      ].forEach(([x, y, c], i) => {
        const a = (x as number) + Math.sin(s.t * 0.9 + i * 2) * 24;
        const b = -(y as number) + Math.cos(s.t * 1.1 + i) * 16;
        p.poly(
          [
            [a, b],
            [a + 8, b + 6],
            [a + 3, b + 7],
            [a, b + 11],
          ],
          c as string
        );
      });
      p.rect(-70, -16, 6, 16, '#50428c');
      p.rect(64, -16, 6, 16, '#50428c');
      lever(p, 0, s);
    },
    output: { glyphs: ['♪', '♫', '♪'], color: '#ff9ae0' },
  },
  {
    id: 'statpixel',
    kind: 'project',
    name: 'StatPixel',
    line: 'Stats for the Hypixel Minecraft server',
    rock: ['#3a1a10', '#7a3a1c', '#a0522a', '#c4703c', '#f0a868'],
    rockTexture: 'blocks',
    edge: ['#ffd98a', '#c8963c'],
    square: true,
    back: ['#1c2030', '#24293c', '#2b3148', '#343b56', '#424b6c'],
    backTexture: 'blocks',
    dark: [0.56, 0.54, 0.6],
    glow: '#ffd8a0',
    cloth: ['#c4703c', CREAM],
    gimmick: 'columns',
    platform: ['#ffe08a', '#e0a040', '#8a4a10'],
    walk: 'imp',
    fly: 'drone',
    signs: [
      {
        medium: 'screen',
        lines: ['Keeps the history of Hypixel', 'players, charts what changed'],
      },
      { medium: 'screen', lines: ['Rust, Skia', 'and a Discord bot'] },
    ],
    scene(p, r) {
      for (let x = 16; x < 640; x += 76) {
        p.box(x, 74, 56, 74, '#30364e', '#11131e', '#5a648c');
        p.rect(
          x + 5,
          80,
          14,
          14,
          ['#c8966a', '#8a5a3c', '#e8c098'][Math.floor(r() * 3)]
        );
        p.rect(
          x + 5,
          80,
          14,
          4,
          ['#4a2a1c', '#c8963c', '#2a2a34'][Math.floor(r() * 3)]
        );
        p.rect(x + 8, 87, 2, 2, K);
        p.rect(x + 14, 87, 2, 2, K);
        for (let i = 0; i < 3; i++)
          p.rect(x + 23, 81 + i * 5, 12 + r() * 16, 2, '#8a96c0');
        let y = 132;
        for (let i = 0; i < 11; i++) {
          const n = 106 + r() * 32 - i * 1.4;
          p.line(x + 5 + i * 4, y, x + 9 + i * 4, n, '#ffc93d');
          y = n;
        }
      }
      for (let x = 0; x < 640; x += 16) {
        const h = Math.floor(1 + r() * 4) * 10;
        p.rect(x + 2, 224 - h, 12, h, '#3f4868');
        p.rect(x + 2, 224 - h, 12, 2, '#6a76a4');
      }
    },
    // The renderer: numbers in, a card out of the slot.
    machine(p, s) {
      const u = s.run < 5 ? s.run / 5 : (s.t * 0.2) % 1;
      p.box(-62, -122, 124, 58, '#a0522a', K, '#f0a868', '#3a1a10');
      monitor(p, -56, -117, 112, 34, '#141826');
      for (let i = 0; i < 13; i++) {
        const h = 4 + ((Math.sin(s.t * 1.4 + i * 0.8) + 1) / 2) * 20 + i * 0.3;
        p.rect(-51 + i * 8, -88 - h, 6, h, i === 12 ? '#ffc93d' : '#5a8ac8');
      }
      p.rect(-50, -76, 100, 5, K);
      for (let i = 0; i < 4; i++)
        p.disc(
          -46 + i * 8,
          -80,
          2,
          blink(s.t + i * 0.25, 2) ? '#5ec26a' : '#2e4a34'
        );
      const h = Math.min(1, u * 1.5) * 62;
      p.g.save();
      p.g.beginPath();
      p.g.rect(-46, -73, 92, 73);
      p.g.clip();
      // Out of the slot, held up for a while, then down and away.
      const leave = Math.max(0, u - 0.86) / 0.14;
      p.at(0, -73 + h - 62 + leave * leave * 74, () => {
        p.box(-44, 0, 88, 60, '#343b56', '#11131e', '#8a96c0');
        p.rect(-38, 6, 18, 18, '#c8966a');
        p.rect(-38, 6, 18, 5, '#4a2a1c');
        p.rect(-34, 14, 3, 3, K);
        p.rect(-26, 14, 3, 3, K);
        p.text('Wins', -14, 5, '#8a96c0');
        p.text('+128', 38, 5, '#5ec26a', { align: 'right' });
        p.text('K/D', -14, 16, '#8a96c0');
        p.text('+0.4', 38, 16, '#5ec26a', { align: 'right' });
        for (let i = 0; i < 15; i++)
          p.rect(
            -38 + i * 5,
            54 - i * 1.4 - hash(i, 3) * 8,
            4,
            i * 1.4 + hash(i, 3) * 8,
            '#e0a040'
          );
      });
      p.g.restore();
      p.rect(-74, -64, 8, 64, '#7a3a1c');
      p.rect(66, -64, 8, 64, '#7a3a1c');
      p.box(-80, -122, 18, 60, '#7a3a1c', K, '#c4703c');
      p.box(62, -122, 18, 60, '#7a3a1c', K, '#c4703c');
      lever(p, 92, s);
    },
    output: { glyphs: ['+128', '+0.4', 'GG'], color: '#ffd98a' },
  },
  {
    id: 'baerscript',
    kind: 'project',
    name: 'baerscript',
    line: 'Code that runs on the Collatz sequence',
    rock: ['#5a4420', '#8a6c34', '#a88848', '#c8a862', '#f0d898'],
    rockTexture: 'marble',
    edge: ['#fff0c0', '#c8a862'],
    back: ['#3a2c1c', '#4a3a24', '#57442c', '#645034', '#786242'],
    backTexture: 'sand',
    dark: [0.54, 0.48, 0.44],
    glow: '#ffd890',
    cloth: ['#a87830', CREAM],
    gimmick: 'columns',
    platform: ['#f0d898', '#c8a862', '#5a4420'],
    walk: 'crab',
    fly: 'bat',
    signs: [
      {
        medium: 'stone',
        lines: ['Even? Halve it.', 'Odd? Triple it, add one.'],
      },
      {
        medium: 'stone',
        lines: ['A two-dimensional language', 'nobody should use'],
      },
    ],
    scene(p, r) {
      for (let x = 24; x < 640; x += 88) {
        p.rect(x, 64, 26, 160, '#a08450');
        for (let i = 0; i < 4; i++) {
          p.rect(x + 2 + i * 6, 64, 3, 160, '#c0a268');
          p.rect(x + 5 + i * 6, 64, 1, 160, '#7a6238');
        }
        p.rect(x - 6, 54, 38, 11, '#c0a268');
        p.rect(x - 6, 54, 38, 2, '#f0d898');
        p.rect(x - 6, 212, 38, 12, '#c0a268');
        let n = 7 + Math.floor(r() * 30);
        for (let k = 0; k < 6; k++) {
          p.text(String(n), x + 57, 72 + k * 20, '#96784a', {
            align: 'center',
          });
          n = n % 2 ? n * 3 + 1 : n / 2;
        }
      }
      for (let x = 60; x < 640; x += 176) {
        p.rect(x - 4, 196, 3, 28, '#5a4420');
        p.poly(
          [
            [x - 10, 190],
            [x + 5, 190],
            [x + 1, 198],
            [x - 6, 198],
          ],
          '#8a6c34'
        );
        p.poly(
          [
            [x - 7, 190],
            [x - 3, 176],
            [x + 2, 190],
          ],
          '#ffb04a'
        );
      }
    },
    // The sequence itself, carved in rising and falling pillars.
    machine(p, s) {
      const seq = [
        27, 82, 41, 124, 62, 31, 94, 47, 142, 71, 214, 107, 322, 161, 484, 242,
        121, 364, 182, 91, 274, 137, 412, 206, 103,
      ];
      const step = Math.floor(s.t * (s.run < 6 ? 5 : 1.1));
      p.box(-108, -10, 216, 10, '#8a6c34', K, '#f0d898', '#5a4420');
      for (let i = 0; i < 8; i++) {
        const n = seq[(step + i) % seq.length];
        const h = 16 + Math.log2(n) * 9;
        const x = -104 + i * 26;
        const now = i === 4;
        p.box(x, -10 - h, 24, h, now ? '#e0b050' : '#a88848', K, '#f0d898');
        p.rect(x + 5, -4 - h, 2, h - 10, '#c8a862');
        p.rect(x + 17, -4 - h, 2, h - 10, '#8a6c34');
        p.box(x - 1, -20 - h, 26, 12, now ? '#fff0c0' : '#c8a862', K);
        p.text(String(n), x + 12, -19 - h, K, { align: 'center' });
      }
      p.text(
        seq[(step + 4) % seq.length] % 2 ? 'x3 +1' : '/2',
        12,
        -128,
        '#fff0c0',
        { align: 'center', outline: '#3a2c1c' }
      );
      lever(p, 118, s);
    },
    output: { glyphs: ['4', '2', '1'], color: '#f0d898' },
  },
  {
    id: 'name-index',
    kind: 'project',
    name: 'Minecraft name index',
    line: '400,000 words checked for free names',
    rock: ['#2c1c14', '#54362a', '#6e4a36', '#8a6246', '#c09a6c'],
    rockTexture: 'drawers',
    edge: ['#e8d0a0', '#a07a4c'],
    square: true,
    back: ['#241a1a', '#302222', '#3a2a28', '#463430', '#58423a'],
    backTexture: 'drawers',
    dark: [0.5, 0.45, 0.46],
    glow: '#ffe0a8',
    cloth: ['#54362a', '#ffe0a8'],
    gimmick: 'crumble',
    platform: ['#fff4dc', '#e0cca0', '#8a6c44'],
    walk: 'spam',
    fly: 'moth',
    trophy: 'datadefender-all-in',
    signs: [
      {
        medium: 'paper',
        lines: ['Is "lamp" taken?', 'It checks, all day long'],
      },
      { medium: 'paper', lines: ['Good names', "don't last"] },
    ],
    scene(p, r) {
      const cs = ['#8a3a3a', '#3a5a7a', '#4a6a44', '#8a6a34', '#5a4470'];
      for (let x = 10; x < 640; x += 104) {
        p.box(x, 56, 84, 168, '#2a1c18', '#120c0c', '#6e4a36');
        for (let k = 0; k < 6; k++) {
          const y = 82 + k * 27;
          let q = x + 4;
          while (q < x + 76) {
            const w = 3 + Math.floor(r() * 4);
            const h = 14 + Math.floor(r() * 7);
            p.rect(q, y - h, w, h, cs[Math.floor(r() * 5)]);
            p.rect(q, y - h + 3, w, 1, '#c8a862');
            q += w + (r() > 0.9 ? 6 : 1);
          }
          p.rect(x + 2, y, 80, 3, '#6e4a36');
        }
      }
      for (let x = 96; x < 640; x += 208) {
        p.rect(x + 4, 58, 3, 166, '#a07a4c');
        p.rect(x + 18, 58, 3, 166, '#a07a4c');
        for (let y = 66; y < 224; y += 12) p.rect(x + 4, y, 16, 2, '#a07a4c');
      }
    },
    // A flap board that spells a word and says if it is free.
    machine(p, s) {
      const words = [
        'LAMP',
        'OWL',
        'BASKET',
        'MOON',
        'PICKAXE',
        'JACKET',
        'BREAD',
        'RUST',
      ];
      const lucky = s.run < 5;
      const t = s.t / 2.4;
      const i = Math.floor(t) % words.length;
      const word = lucky ? 'MATTHEW' : words[i];
      const free = lucky || i === 6;
      const u = lucky ? 1 : t % 1;
      p.box(-90, -116, 180, 70, '#241d2c', K, '#8a6246');
      for (let k = 0; k < 8; k++) {
        const x = -84 + k * 21;
        p.box(x, -108, 19, 28, '#3a3248', K, '#5a5468');
        const c =
          u * 14 > k + 2
            ? (word[k] ?? '')
            : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[
                Math.floor(hash(k, Math.floor(s.t * 16)) * 26)
              ];
        p.head(c, x + 10, -100, CREAM, { align: 'center' });
        p.rect(x + 1, -94, 17, 1, K);
      }
      const show = u > 0.7;
      p.box(-84, -74, 78, 20, show && !free ? '#c84a3c' : '#4a2420', K);
      p.text('taken', -45, -70, show && !free ? CREAM : '#8a5a50', {
        align: 'center',
      });
      p.box(5, -74, 79, 20, show && free ? '#5ec26a' : '#1f3a28', K);
      p.text('free', 44, -70, show && free ? K : '#4a7a58', {
        align: 'center',
      });
      p.rect(-70, -46, 8, 46, '#54362a');
      p.rect(62, -46, 8, 46, '#54362a');
      p.box(-28, -26, 56, 26, '#6e4a36', K, '#c09a6c');
      for (let k = 0; k < 3; k++) {
        const o = k === i % 3 ? 5 : 0;
        p.box(-24 + k * 17, -20 + o, 15, 12, '#8a6246', K, '#c09a6c');
        p.rect(-19 + k * 17, -14 + o, 5, 2, '#ffe0a8');
      }
      lever(p, 104, s);
    },
    output: { glyphs: ['free', 'taken', 'free'], color: '#fff4dc' },
  },
  {
    id: 'jukebox',
    kind: 'project',
    name: 'jukebox',
    line: 'A music bot for Discord',
    rock: ['#2c1430', '#5a2450', '#8a3468', '#b84a80', '#f08ab0'],
    rockTexture: 'tiles',
    edge: ['#8affd8', '#2ca88a'],
    back: ['#142a34', '#1a3642', '#20414e', '#284e5c', '#346472'],
    backTexture: 'tiles',
    dark: [0.56, 0.52, 0.62],
    glow: '#ff9ad0',
    cloth: ['#b84a80', CREAM],
    gimmick: 'beat',
    platform: ['#8affd8', '#2ca88a', '#14503c'],
    walk: 'crab',
    hop: 'slime',
    fly: 'bat',
    signs: [
      {
        medium: 'neon',
        lines: ['Songs and playlists from', 'several streaming services'],
      },
      { medium: 'neon', lines: ['ffmpeg in the back,', 'effects up front'] },
    ],
    scene(p, r) {
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 640; x += 16)
          p.rect(
            x + (y % 2) * 8,
            200 + y * 8,
            8,
            8,
            y === 0 ? '#e8e0d0' : (x / 16 + y) % 2 ? '#e8e0d0' : '#20262c'
          );
      for (let x = 30; x < 640; x += 84) {
        const c = ['#e0508a', '#ffb04a', '#6ac8ff', '#9adf8a'][
          Math.floor(r() * 4)
        ];
        p.disc(x + 16, 92, 20, '#14181c');
        p.disc(x + 16, 92, 14, '#20262c');
        p.disc(x + 16, 92, 6, c);
        p.disc(x + 16, 92, 1, K);
      }
      for (let x = 14; x < 640; x += 108) {
        p.box(x, 160, 34, 64, '#b84a5a', '#2c1420', '#f08a90');
        p.rect(x + 34, 184, 30, 5, '#e8e0d0');
        p.rect(x + 47, 189, 4, 35, '#8d93a6');
        p.box(x + 64, 160, 34, 64, '#b84a5a', '#2c1420', '#f08a90');
        p.rect(x + 46, 174, 6, 10, '#ffc0d8');
        p.rect(x + 49, 167, 1, 8, '#e23d3d');
      }
      p.rect(0, 58, 640, 2, '#ff6ab0');
      p.rect(0, 62, 640, 1, '#8affd8');
    },
    // The jukebox: bubbles, a spinning record and a queue.
    machine(p, s) {
      const cs = [
        '#ff6a8a',
        '#ffb04a',
        '#ffe06a',
        '#7ae08a',
        '#6ac8ff',
        '#b08aff',
      ];
      // Notes drift out from behind the case and fade.
      for (let i = 0; i < 4; i++) {
        const v = (i / 4 + s.t * 0.2) % 1;
        p.g.save();
        p.g.globalAlpha = Math.min(1, (1 - v) * 3);
        p.text(
          i % 2 ? '♪' : '♫',
          (i % 2 ? 1 : -1) * (32 + 34 * Math.min(1, v * 2.5)) +
            Math.sin(v * 7) * 6,
          -50 - v * 60,
          cs[i]
        );
        p.g.restore();
      }
      p.ellipse(0, -84, 46, 44, K);
      p.rect(-46, -84, 92, 84, K);
      const n = Math.floor(s.beat * 2);
      for (let i = 0; i < 3; i++) {
        p.ellipse(0, -84, 44 - i * 5, 42 - i * 5, cs[(i + n) % 6]);
        p.rect(-44 + i * 5, -84, 88 - i * 10, 84, cs[(i + n) % 6]);
      }
      p.ellipse(0, -84, 29, 27, '#5a2450');
      p.rect(-29, -84, 58, 84, '#5a2450');
      p.disc(0, -84, 19, K);
      p.disc(0, -84, 17, '#2a2632');
      const a = s.t * (s.run < 6 ? 8 : 3);
      p.line(
        Math.cos(a) * 8,
        -84 + Math.sin(a) * 8,
        Math.cos(a) * 15,
        -84 + Math.sin(a) * 15,
        '#8d93a6'
      );
      p.disc(0, -84, 6, '#ffc93d');
      p.disc(0, -84, 1, K);
      p.line(20, -104, 9, -92, '#d7dbe6', 2);
      p.box(-26, -58, 52, 24, K, '#ffc93d');
      ['never gonna', 'space jam', 'all star'].forEach((w, i) => {
        if (i === Math.floor(s.t / 3) % 3)
          p.text(w, 0, -55, '#8affd8', { align: 'center' });
      });
      for (let i = 0; i < 12; i++) {
        const h = Math.abs(Math.sin(s.t * 6 + i * 1.7)) * 7;
        p.rect(-23 + i * 4, -36 - h, 3, h, '#ff6ab0');
      }
      for (let i = 0; i < 6; i++) p.rect(-24, -26 + i * 4, 48, 2, '#8a3468');
      for (let i = 0; i < 6; i++) {
        const v = (i / 6 + s.t * 0.3) % 1;
        p.disc(
          i % 2 ? 36 : -37,
          -8 - v * 72,
          Math.sin(v * Math.PI) * 2.4,
          '#ffffff'
        );
      }
      lever(p, 68, s);
    },
    output: { glyphs: ['♪', '♫', '♪'], color: '#ff9ad0' },
  },
  {
    id: 'stock-predict',
    kind: 'project',
    name: 'stock-predict',
    line: "Tomorrow's price, guessed by an LSTM",
    rock: ['#14201c', '#243a30', '#345044', '#4a6a58', '#88a890'],
    rockTexture: 'marble',
    edge: ['#e0c878', '#94783c'],
    back: ['#0c1614', '#101e1a', '#142621', '#1a2f28', '#244038'],
    backTexture: 'concrete',
    dark: [0.52, 0.54, 0.52],
    glow: '#a0ffc0',
    cloth: ['#24583c', '#e0c878'],
    gimmick: 'columns',
    platform: ['#9affb0', '#3cae5c', '#14502c'],
    walk: 'bull',
    fly: 'bat',
    trophy: 'hackthefeed-hack-the-hill',
    signs: [
      {
        medium: 'screen',
        lines: ['Sliding windows of prices', 'into a stacked LSTM'],
      },
      { medium: 'screen', lines: ['Past performance', 'is just a platform'] },
    ],
    scene(p, r) {
      let v = 130;
      for (let i = 0; i < 74; i++) {
        const n = Math.max(84, Math.min(184, v + (r() - 0.52) * 26));
        const up = n < v;
        const x = 6 + i * 8.6;
        p.rect(
          x + 2,
          Math.min(v, n) - r() * 9,
          1,
          Math.abs(n - v) + 12,
          up ? '#2c7a48' : '#8a3a3a'
        );
        p.rect(
          x,
          Math.min(v, n),
          5,
          Math.max(2, Math.abs(n - v)),
          up ? '#3cae5c' : '#c84a4a'
        );
        v = n;
      }
      for (let y = 80; y < 200; y += 24)
        for (let x = 0; x < 640; x += 6) p.rect(x, y, 2, 1, '#28443a');
      p.rect(0, 50, 640, 14, K);
      const ticks = [
        'MSFT +1.2',
        'SHOP +4.0',
        'CIEN +0.8',
        'OWL +9.9',
        'LAMP -0.3',
        'BRON +23',
      ];
      for (let i = 0; i < 8; i++)
        p.text(
          ticks[i % 6],
          10 + i * 80,
          52,
          ticks[i % 6].includes('-') ? '#ff8a80' : '#9affb0'
        );
      for (let x = 10; x < 640; x += 90) {
        p.box(x, 200, 70, 24, '#3a2c1c', '#0a0f0d', '#94783c');
        monitor(p, x + 6, 182, 26, 19, '#123024');
        monitor(p, x + 36, 182, 26, 19, '#301c1c');
      }
    },
    // The model: price goes in, a dotted line comes out.
    machine(p, s) {
      monitor(p, -106, -112, 86, 60, '#0c1a14');
      let last = 0;
      for (let i = 0; i < 40; i++) {
        const k = i + Math.floor(s.t * 8);
        const y = -82 + Math.sin(k / 6) * 9 + Math.sin(k / 2.3) * 5;
        if (i) p.line(-103 + i * 2 - 2, last, -103 + i * 2, y, '#9affb0');
        last = y;
      }
      p.rect(-66, -52, 6, 52, '#345044');
      const grid = [-10, 6, 22];
      grid.forEach((x, l) => {
        for (let i = 0; i < 4; i++) {
          if (l < 2)
            for (let k = 0; k < 4; k++)
              p.line(x, -104 + i * 18, x + 16, -104 + k * 18, '#2c5040');
        }
      });
      grid.forEach((x, l) => {
        for (let i = 0; i < 4; i++) {
          const hot = Math.sin(s.t * (s.run < 6 ? 9 : 3) - l * 1.2 + i) > 0.3;
          p.disc(x, -104 + i * 18, 6, K);
          p.disc(x, -104 + i * 18, 5, hot ? '#e0c878' : '#4a6a58');
        }
      });
      p.box(-16, -40, 44, 14, '#24583c', K, '#88a890');
      p.text('lstm', 6, -38, '#e0c878', { align: 'center' });
      p.rect(2, -26, 8, 26, '#345044');
      monitor(p, 34, -112, 74, 60, '#0c1a14');
      for (let i = 0; i < 16; i++) {
        const y =
          -76 -
          i * (s.run < 6 ? 1.7 : 0.4) +
          Math.sin(i / 2 + Math.floor(s.t)) * 4;
        if (i < 9 || i % 2)
          p.rect(39 + i * 4, y, 3, 2, i < 9 ? '#9affb0' : '#e0c878');
      }
      p.text('?', 98, -108, '#e0c878');
      p.rect(68, -52, 6, 52, '#345044');
      lever(p, 44, s);
    },
    output: { glyphs: ['+4.0%', '$$', '+9.9%'], color: '#9affb0' },
  },
  {
    id: 'core',
    kind: 'core',
    name: 'Merge conflict',
    line: 'Both sides changed the same line',
    rock: ['#1a0c14', '#3a1822', '#5a2430', '#7c3440', '#c06a5c'],
    rockTexture: 'cobble',
    edge: ['#ffb070', '#c8503c'],
    back: ['#12080f', '#1c0c16', '#24101c', '#2e1524', '#3d1c30'],
    backTexture: 'cobble',
    dark: [0.5, 0.42, 0.48],
    glow: '#ff9a60',
    cloth: ['#7c3440', '#ffe0a8'],
    gimmick: 'ledge',
    platform: ['#ffb070', '#c8503c', '#5a2430'],
    signs: [{ medium: 'stone', lines: ['Make them run', 'into each other'] }],
    scene(p, r) {
      const cs = ['#e0508a', '#4a9ad0', '#e0a848', '#5ec26a'];
      for (let i = 0; i < 4; i++) {
        let x = 80 + i * 150 + r() * 40;
        let y = 34;
        while (y < 220) {
          const nx = Math.max(10, Math.min(630, x + (r() - 0.5) * 60));
          const ny = y + 22;
          p.g.globalAlpha = 0.5;
          p.line(x, y, x, y + 11, cs[i], 3);
          p.line(x, y + 11, nx, ny, cs[i], 3);
          p.disc(nx, ny, 6, cs[i]);
          p.g.globalAlpha = 1;
          p.disc(nx, ny, 3, '#24101c');
          x = nx;
          y = ny;
        }
      }
    },
    // The way out: contact, once the conflict is resolved.
    machine(p, s) {
      p.box(-46, -92, 92, 92, '#5a2430', K, '#c06a5c', '#3a1822');
      p.ellipse(0, -92, 46, 26, K);
      p.ellipse(0, -92, 44, 24, '#7c3440');
      const open = s.count > 0;
      p.ellipse(0, -72, 28, 24, K);
      p.rect(-28, -72, 56, 72, open ? '#ffe9a8' : K);
      if (open) {
        p.ellipse(0, -72, 26, 22, '#fff4dc');
        p.rect(-26, -72, 52, 72, '#fff4dc');
        p.disc(0, -44, 14 + Math.sin(s.t * 3) * 2, '#ffc93d');
        p.text('say hi', 0, -20, '#7c3440', { align: 'center' });
      } else {
        for (let i = 0; i < 5; i++) p.rect(-24 + i * 11, -88, 4, 88, '#8d93a6');
        p.box(-10, -50, 20, 16, '#d98a1f', K, '#ffe08a');
        p.rect(-1, -45, 3, 6, K);
      }
      p.head('main', 0, -118, '#ffb070', { align: 'center' });
    },
    output: { glyphs: ['merged', 'main', '✓'], color: '#ffc93d' },
  },
];

export const regionById = new Map(regions.map((region) => [region.id, region]));
