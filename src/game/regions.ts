/*
 * The regions: one for every job and project (docs/game.md lists what a new
 * one needs). `scene` paints the back wall once, `machine` is drawn every
 * frame with its bottom middle at (0, 0) and may use about 200 by 130 pixels.
 */
import * as last from './machines-more.ts';
import * as more from './machines-projects.ts';
import { hash } from './pix.ts';
import { axum, basket, owl, quasi, shopify, wary } from './machines.ts';
import {
  CREAM,
  K,
  art,
  belt,
  column,
  crate,
  hatch,
  inside,
  lever,
  monitor,
  moved,
  shelf,
  windowGrid,
} from './parts.ts';
import type { Region } from './types.ts';

const cave = ['#1c1426', '#261a30', '#2e2038', '#37283f', '#45324b'];

const basketball = art(18, 18, 9, 9, (p) => {
  p.disc(9, 9, 9, K);
  for (let y = -8; y < 8; y++)
    for (let x = -8; x < 8; x++) {
      const [a, b] = [x + 0.5, y + 0.5];
      if (a * a + b * b > 62) continue;
      const seam =
        x === 0 ||
        y === 0 ||
        Math.abs(Math.hypot(Math.abs(a) - 10.5, b) - 6.4) < 0.55;
      const light = a + b;
      const skin = light < -5 ? '#ffb46a' : light > 5 ? '#c85a20' : '#f07f2e';
      p.rect(9 + x, 9 + y, 1, 1, seam ? '#7a3018' : skin);
    }
});

/** The judge: a screen for a face, brass for a name, and a wig in curls. */
const judgeHead = art(72, 64, 36, 60, (p) => {
  // Shoulders of a black robe, with a white collar.
  p.round(8, 42, 56, 22, 10, K);
  p.round(9, 43, 54, 24, 9, '#3a2c50');
  p.rect(18, 44, 36, 1, '#6a5488');
  for (const x of [14, 20, 51, 57]) p.rect(x, 50, 1, 14, '#241a36');
  p.poly(
    [
      [28, 44],
      [44, 44],
      [40, 60],
      [32, 60],
    ],
    '#fff4dc'
  );
  p.rect(35, 46, 2, 14, '#c8b89a');
  // A round head with a visor.
  p.round(14, 6, 44, 42, 15, K);
  p.round(15, 7, 42, 40, 14, '#3c5070');
  p.round(15, 7, 38, 36, 14, '#5d7699');
  p.round(19, 9, 18, 5, 2, '#b9cbdc');
  p.round(19, 16, 34, 21, 9, K);
  p.round(20, 17, 32, 19, 8, '#16283c');
  p.round(23, 18, 14, 2, 1, '#34506e');
  p.round(30, 40, 12, 3, 1, '#26324a');
  const curl = (x: number, y: number, r: number) => {
    p.disc(x, y, r + 1, K);
    p.disc(x, y, r, '#c8c4d4');
    p.disc(x - 0.5, y - 1, r - 1, '#f4f0fa');
    p.rect(x - 1, y, 2, 1, '#a8a2b8');
  };
  for (const side of [-1, 1])
    for (let i = 3; i >= 0; i--)
      curl(36 + side * (26 - (i === 0 ? 2 : 0)), 15 + i * 9, 5);
  for (const x of [17, 24, 48, 55]) curl(x, 9, 5);
  for (const x of [30, 42, 36]) curl(x, 7, 6);
});
/** A stamp of turned wood; it stands on its rubber. */
const gavel = art(28, 22, 14, 22, (p) => {
  p.round(8, 0, 12, 7, 3, K);
  p.round(9, 1, 10, 5, 2, '#d9a040');
  p.rect(11, 1, 5, 1, '#ffe08a');
  p.rect(10, 7, 8, 3, K);
  p.rect(11, 7, 6, 3, '#a86a3c');
  p.round(2, 9, 24, 9, 4, K);
  p.round(3, 10, 22, 8, 3, '#8a5432');
  p.rect(6, 11, 13, 1, '#d8a068');
  p.rect(4, 14, 20, 1, '#6e4128');
  p.box(4, 16, 20, 6, '#c42a30', K, '#ff8078', '#7a1420');
});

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
          'Found the 2 bugs that crashed',
          'Cowork dozens of times a day',
        ],
      },
      {
        medium: 'screen',
        lines: ['8 in 10 failed tests were fine.', 'Now it is 1 or 2 in 100'],
      },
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
      // The belt moves one paper on, stops, and the judge stamps what is there.
      const steps = moved(s, 24, 216) / 36;
      const part = steps % 1;
      const go = Math.min(1, part / 0.5);
      const gone = 36 * (Math.floor(steps) + go * go * (3 - 2 * go));
      const drop =
        part < 0.56
          ? 0
          : part < 0.66
            ? ((part - 0.56) / 0.1) ** 2
            : part < 0.76
              ? 1
              : Math.max(0, 1 - (part - 0.76) / 0.2);
      belt(p, -100, -30, 200, gone / 24);
      inside(p, -100, -60, 200, 60, () => {
        for (let i = 0; i < 6; i++) {
          const far = i * 36 + gone;
          const x = Math.round(-108 + (far % 216));
          const ok = hash(Math.floor(far / 216), i, 3) > 0.25;
          p.box(x - 8, -46, 16, 16, CREAM, K);
          for (let k = 0; k < 4; k++)
            p.rect(x - 5, -43 + k * 3, k % 2 ? 7 : 10, 1, '#b8b0a8');
          // The mark is left while the stamp still covers the paper.
          if (x > 0 || (x === 0 && part > 0.7)) {
            p.rect(x - 7, -44, 14, 12, ok ? '#5ec26a' : '#e23d3d');
            p.text(ok ? 'ok' : 'x', x, -43, CREAM, { align: 'center' });
          }
        }
      });
      // Everything hangs from a beam between the two hatches.
      for (const x of [-104, 104]) {
        column(p, x, -119, 68, ['#2f4060', '#5d7699', '#b9cbdc'], 8);
      }
      p.box(-110, -126, 220, 9, '#5d7699', K, '#b9cbdc', '#44587a');
      for (let x = -104; x < 108; x += 16) p.rect(x, -122, 2, 2, '#26324a');
      for (const x of [-90, -44, -14, 12, 54, 88])
        p.rect(x, -117, 3, 13, '#8d93a6');
      hatch(p, -104, -54, '#5d7699', '#b9cbdc');
      hatch(p, 104, -54, '#5d7699', '#b9cbdc');
      const y = Math.round(drop * 17);
      for (const [w, c] of [
        [10, K],
        [8, '#8d93a6'],
      ] as const)
        p.rect(-w / 2, -76, w, 16 + y, c);
      p.rect(-3, -76, 2, 16 + y, '#d7dbe6');
      gavel(p, 0, -49 + y);
      if (drop === 1)
        for (const [a, b] of [
          [-15, -40],
          [14, -40],
          [-17, -33],
          [16, -33],
        ])
          p.rect(a, b, 2, 2, '#fff4dc');
      judgeHead(p, 0, -68);
      // Looks down at the paper as the stamp falls.
      const eye = Math.min(1, drop * 3) * 3;
      const shut = drop > 0.6 || s.t % 4 < 0.12;
      for (const side of [-11, 5]) {
        p.rect(side, -103 + eye + (shut ? 3 : 0), 6, shut ? 2 : 7, '#7ad3e8');
        if (!shut) p.rect(side + 1, -102 + eye, 2, 2, '#e8fbff');
      }
      p.box(-20, -84, 40, 13, '#d9a040', K, '#ffe08a', '#8a5a1c');
      p.text('judge', 0, -82, '#4a2f1e', { align: 'center' });
      monitor(p, 42, -110, 56, 44, '#10243a');
      for (let k = 0; k < 3; k++) p.rect(45, -99 + k * 10, 50, 1, '#1a3450');
      const push = Math.min(1, s.run / 0.5, Math.max(0, 6.5 - s.run) / 0.5);
      const tall = 0.7 + 0.3 * push * push * (3 - 2 * push);
      [18, 23, 27, 30].forEach((h, i) => {
        const y = -71 - h * tall;
        p.rect(49 + i * 11, y, 8, -71 - y, i === 3 ? '#5ec26a' : '#3c8fb5');
        p.rect(49 + i * 11, y, 8, 1, i === 3 ? '#c0f0c0' : '#a8d8ff');
      });
      monitor(p, -99, -110, 66, 34, '#10243a');
      p.text('is the AI', -66, -106, '#a8d8ff', { align: 'center' });
      p.text('right?', -66, -94, '#ffffff', { align: 'center' });
      lever(p, -88, s);
    },
    output: { glyphs: ['ok', 'pass', '+1'], color: '#5ec26a' },
  },
  {
    id: 'minecraft',
    kind: 'project',
    name: 'lodestone',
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
        lines: ['Graphics and multiplayer,', 'all built from scratch'],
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
    machine: more.minecraft,
    output: { glyphs: ['◆', '◆', '◆'], color: '#62d9e2' },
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
        medium: 'wood',
        lines: ['Thousands of shops order', 'stock by asking an AI'],
      },
      {
        medium: 'wood',
        lines: ['3 in 10 shop workflows broke', 'on phones. Now they work'],
      },
    ],
    scene(p, r) {
      for (let x = 6; x < 640; x += 86) {
        for (const y of [96, 140, 184]) {
          shelf(p, x, y, 74, '#c0702c', '#7c431b');
          for (let i = 0; i < 4; i++)
            if (r() > 0.25) {
              const z = 12 + Math.floor(r() * 3) * 3;
              crate(p, x + 3 + i * 18, y, z, Math.floor(r() * 8));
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
    machine: shopify,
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
    machine: more.uoplan,
    output: { glyphs: ['A+', '3 cr', 'A+'], color: '#ffd98a' },
  },
  {
    id: 'bronify',
    item: 'dash',
    kind: 'project',
    name: 'bronify',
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
        // Squashed a little where it touches the ground.
        const flat = shot < 0 ? Math.max(0, 1 - bounce * 5) * 0.16 : 0;
        p.g.save();
        p.g.translate(x, p.snap(y + flat * 9));
        p.g.scale(1 + flat, 1 - flat);
        basketball(p, 0, 0, x / 9 + s.beat * 1.4);
        p.g.restore();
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
        lines: ['It logs who sent what,', '5 times as fast as before'],
      },
      {
        medium: 'screen',
        lines: ['One noisy customer', "can't slow the others"],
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
    machine: more.solace,
    output: { glyphs: ['ack', 'msg', 'ack'], color: '#8fffe0' },
  },
  {
    id: 'owl',
    kind: 'project',
    name: 'owl',
    line: 'A programming language of its own',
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
      {
        medium: 'paper',
        lines: ['Work that changes nothing', 'gets thrown out'],
      },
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
    machine: owl,
    output: { glyphs: ['1', '0', '1', '1', '0'], color: '#ffc93d' },
  },
  {
    id: 'wary',
    kind: 'project',
    name: 'wary',
    line: 'Checks data before your program trusts it',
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
        lines: ['Small enough for chips', 'with hardly any memory'],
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
    machine: wary,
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
    machine: more.splat,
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
        medium: 'wood',
        lines: ['Show it a plate,', 'it lists what is inside'],
      },
      {
        medium: 'paper',
        lines: ['It learned by looking', 'at photos of food'],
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
    machine: more.grill,
    output: { glyphs: ['basil', 'tomato', 'cheese'], color: '#8fe06a' },
  },
  {
    id: 'axum-codec',
    kind: 'project',
    name: 'axum-codec',
    line: 'One web server, many formats',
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
        lines: ['Ask in any of these, and', 'it answers in the same one'],
      },
      {
        medium: 'screen',
        lines: ['Reads the message where', 'it lies, without a copy'],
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
    machine: axum,
    output: { glyphs: ['{ }', '0xa1', '---'], color: '#ffe08a' },
  },
  {
    id: 'miner',
    kind: 'project',
    name: 'bitcoin miner',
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
      for (const x of [66, 540]) {
        // The heap first, then the side of the cart in front of it.
        const coins = Array.from({ length: 34 }, () => {
          const u = r() * 2 - 1;
          const top = 13 * (1 - u * u);
          return { u, up: r() * top, flat: 0.35 + r() * 0.65 };
        }).sort((a, b) => b.up - a.up);
        p.poly(
          [
            [x + 1, 201],
            [x + 10, 190],
            [x + 24, 188],
            [x + 36, 201],
          ],
          '#a86a14'
        );
        for (const { u, up, flat } of coins) {
          const cx = x + 18 + u * 16;
          const cy = 200 - up;
          p.ellipse(cx, cy + 1, 4, 4 * flat + 1, '#8a4a10');
          p.ellipse(cx, cy, 4, 4 * flat, up > 7 ? '#ffd45a' : '#e8a82c');
          p.ellipse(cx, cy, 2, 2 * flat, up > 7 ? '#fff0b0' : '#ffc93d');
        }
        p.poly(
          [
            [x - 1, 200],
            [x + 38, 200],
            [x + 32, 218],
            [x + 5, 218],
          ],
          K
        );
        p.poly(
          [
            [x + 1, 201],
            [x + 36, 201],
            [x + 31, 217],
            [x + 6, 217],
          ],
          '#5a5468'
        );
        for (const q of [9, 18, 27]) p.rect(x + q, 203, 1, 13, '#3a3248');
        p.rect(x - 2, 199, 41, 3, '#8d93a6');
        p.rect(x - 2, 199, 41, 1, '#d7dbe6');
        for (const q of [10, 27]) {
          p.disc(x + q, 218, 4, K);
          p.disc(x + q, 218, 2, '#8d93a6');
        }
        // Two that fell off.
        p.ellipse(x + 46, 217, 4, 2, '#8a4a10');
        p.ellipse(x + 46, 216, 4, 2, '#ffc93d');
        p.ellipse(x - 9, 217, 3, 2, '#e8a82c');
      }
    },
    // A slot machine for hashes: it wins on leading zeros.
    machine: more.miner,
    output: { glyphs: ['₿', '000000', '₿'], color: '#ffc93d' },
  },
  {
    id: 'ira',
    kind: 'project',
    name: 'ira',
    line: 'A 3D game engine',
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
      {
        medium: 'neon',
        lines: ['100,000+ things at once,', 'and all of them can fall'],
      },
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
    machine: more.ira,
    output: { glyphs: ['▲', '▲', '▲'], color: '#80f0ff' },
  },
  {
    id: 'basket',
    kind: 'project',
    name: 'basket',
    line: 'The language of the web, from nothing',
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
      {
        medium: 'wood',
        lines: ['Asks for pages, serves them,', 'all written from scratch'],
      },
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
    machine: basket,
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
        lines: ['Reads terabytes of logs a day', 'and finds what went wrong'],
      },
      { medium: 'screen', lines: ['Broken things get', 'fixed 30% sooner'] },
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
    machine: last.ciena,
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
    machine: more.crave,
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
    machine: quasi,
    output: { glyphs: ['tok', '??', ';'], color: '#d8ff9a' },
  },
  {
    id: 'moonqwake',
    item: 'jets',
    kind: 'win',
    name: 'moonqwake',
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
    machine: last.moonqwake,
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
    machine: last.noteboard,
    output: { glyphs: ['♪', '♫', '♪'], color: '#ff9ae0' },
  },
  {
    id: 'statpixel',
    kind: 'project',
    name: 'statpixel',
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
      {
        medium: 'screen',
        lines: ['Ask for your stats', 'right inside Discord'],
      },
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
    machine: last.statpixel,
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
    machine: last.baerscript,
    output: { glyphs: ['4', '2', '1'], color: '#f0d898' },
  },
  {
    id: 'name-index',
    kind: 'project',
    name: 'minecraft name index',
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
    machine: last.nameIndex,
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
      {
        medium: 'neon',
        lines: ['Ask in Discord, and it', 'plays, with effects'],
      },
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
    machine: last.jukebox,
    output: { glyphs: ['♪', '♫', '♪'], color: '#ff9ad0' },
  },
  {
    id: 'stock-predict',
    kind: 'project',
    name: 'stock-predict',
    line: "Tomorrow's price, guessed",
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
        lines: ['Looks at past prices', 'and guesses the next one'],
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
    machine: last.stock,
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
    machine: last.core,
    output: { glyphs: ['merged', 'main', '✓'], color: '#ffc93d' },
  },
];

export const regionById = new Map(regions.map((region) => [region.id, region]));
