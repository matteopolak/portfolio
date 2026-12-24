/*
 * The regions: one for every job and project (docs/game.md lists what a new
 * one needs). `scene` paints the back wall once, `machine` is drawn every
 * frame with its bottom middle at (0, 0) and may use about 200 by 130 pixels.
 */
import * as last from './machines-more.ts';
import * as scenes from './scenes.ts';
import * as more from './machines-projects.ts';
import { hash } from './pix.ts';
import { axum, basket, owl, quasi, shopify, wary } from './machines.ts';
import {
  CREAM,
  K,
  art,
  belt,
  column,
  hatch,
  inside,
  lever,
  monitor,
  moved,
  span,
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
    scene: scenes.microsoft,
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
    scene: scenes.minecraft,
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
    scene: scenes.shopify,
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
    scene: scenes.uoplan,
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
    scene: scenes.bronify,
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
      const lines = ['step back', 'one more', 'from deep', 'at the horn'];
      const at = Math.floor(s.beat / 2) % lines.length;
      const u = (s.beat % 2) / 2;
      // The next line pushes the sung one up behind the edge of the board.
      const up = Math.round(span(u, 0.88, 1) * 15);
      inside(p, -47, -111, 94, 15, () => {
        for (const [i, color] of [
          [0, '#8a6a92'],
          [0, '#ffc93d'],
          [1, '#8a6a92'],
        ] as const) {
          const line = lines[(at + i) % lines.length];
          const y = -109 - up + i * 15;
          const w = p.width(line);
          if (color === '#ffc93d')
            inside(
              p,
              -Math.round(w / 2) - 1,
              -111,
              Math.min(w + 2, Math.round((u / 0.8) * w) + 1),
              15,
              () => p.text(line, 0, y, color, { align: 'center' })
            );
          else if (i === 0 || up)
            p.text(line, 0, y, color, { align: 'center' });
        }
      });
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
    scene: scenes.solace,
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
    scene: scenes.owl,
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
    backTexture: 'concrete',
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
    scene: scenes.wary,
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
    scene: scenes.splat,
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
    scene: scenes.grill,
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
    scene: scenes.axumCodec,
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
    scene: scenes.miner,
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
    scene: scenes.ira,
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
    scene: scenes.basket,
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
        lines: ['Reads terabytes of build logs', 'a day, and finds the errors'],
      },
      { medium: 'screen', lines: ['Broken things get', 'fixed 30% sooner'] },
    ],
    scene: scenes.ciena,
    // Endless logs printed out; errors get picked and filed.
    machine: last.ciena,
    output: { glyphs: ['test', 'deps', 'code'], color: '#ff8a80' },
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
    scene: scenes.crave,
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
    scene: scenes.quasi,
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
    scene: scenes.moonqwake,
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
    scene: scenes.noteboard,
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
    scene: scenes.statpixel,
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
    scene: scenes.baerscript,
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
    scene: scenes.nameIndex,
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
    scene: scenes.jukebox,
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
    scene: scenes.stockPredict,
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
    scene: scenes.core,
    // The way out: contact, once the conflict is resolved.
    machine: last.core,
    output: { glyphs: ['merged', 'main', '✓'], color: '#ffc93d' },
  },
];

export const regionById = new Map(regions.map((region) => [region.id, region]));
