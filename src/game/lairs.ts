/*
 * Where the big ones live: their lairs, and the gates in the cave that lead
 * there. Nobody has to go; whoever does gets a heart and a lot of commits.
 */
import { lairs, type Lair, type Place } from './generate.ts';
import { art, fire, K, CREAM } from './parts.ts';
import { hash, T, type Pen } from './pix.ts';
import { regionById } from './regions.ts';
import { pipe, valve, gauge, pillar } from './scenery.ts';
import type { Region } from './types.ts';

/** The room each gate is in, and what stands over it. */
export const gates: Record<Lair, { room: string; hint: string; hue: string }> =
  {
    bug: { room: 'solace-swe', hint: 'Fight the bug', hue: '#ff6a5a' },
    leak: { room: 'ciena-swe', hint: 'Fight the memory leak', hue: '#5ad8f8' },
    daemon: { room: 'baerscript', hint: 'Fight the daemon', hue: '#ff9a4a' },
  };

/** The way out is by the left wall. */
export const wayBack = (place: Place) => ({
  x: (place.x + 5) * T,
  y: place.floor * T,
});

const base = {
  kind: 'lair' as const,
  line: '',
  square: true,
  gimmick: 'ledge' as const,
  signs: [],
  machine: () => {},
  output: { glyphs: [], color: CREAM },
};

/** Racks with little lights, and holes something has eaten into them. */
function racks(p: Pen, r: () => number) {
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 72;
    p.box(x, 58, 48, 166, '#241c30', '#120c1a', '#3a3048', '#181020');
    for (let y = 66; y < 214; y += 15) {
      p.box(x + 4, y, 40, 12, '#32283f', '#120c1a', '#473a58');
      for (let k = 0; k < 6; k++)
        p.rect(
          x + 8 + k * 4,
          y + 5,
          2,
          2,
          r() < 0.3 ? '#e0584a' : r() < 0.5 ? '#5ec26a' : '#4a3e5c'
        );
      p.rect(x + 34, y + 4, 7, 4, '#1c1426');
    }
    for (let k = 0; k < 2; k++) {
      const [hx, hy, hr] = [x + 6 + r() * 34, 80 + r() * 120, 5 + r() * 8];
      p.disc(hx, hy, hr + 1, '#120c1a');
      p.disc(hx, hy, hr, '#0c0812');
      for (let a = 0; a < 7; a++)
        p.disc(hx + Math.cos(a) * hr, hy + Math.sin(a) * hr, 2, '#0c0812');
    }
  }
  // Cobwebs between them, and cables that hang down.
  for (let i = 0; i < 8; i++) {
    const x = 58 + i * 72;
    for (let k = 0; k < 4; k++)
      p.cable(x, 60 + k * 9, x + 24, 60 + k * 9, 3 + k, '#4a4058');
    p.line(x, 60, x + 12, 104, '#4a4058');
    p.line(x + 24, 60, x + 12, 104, '#4a4058');
  }
  for (let i = 0; i < 12; i++)
    p.cable(r() * 640, 32, r() * 640, 32, 12 + r() * 22, '#1a1222', 2);
}

/** Pipes that have had enough. */
function pipes(p: Pen, r: () => number) {
  const tones = ['#0e2a38', '#1c4a5c', '#6ab0bc'] as const;
  for (let i = 0; i < 7; i++) {
    const x = 40 + i * 92;
    p.box(x, 78, 58, 120, '#123040', '#081820', '#2a5a6c', '#0c2430');
    // Memory, all of it in use.
    for (let y = 0; y < 9; y++)
      for (let k = 0; k < 6; k++)
        p.box(
          x + 5 + k * 8,
          84 + y * 12,
          7,
          9,
          r() < 0.86 ? '#2a8ca8' : '#163c4c',
          '#081820',
          '#5ac0d8'
        );
  }
  for (const [y, w] of [
    [44, 12],
    [66, 7],
    [204, 9],
  ])
    pipe(p, 0, y, 640, w, tones);
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 72 + r() * 20;
    pipe(p, x, 40, 174, 6, tones, true);
    if (i % 3 === 0) valve(p, x, 120 + r() * 40, '#b8443c', '#ff9a80');
    if (i % 3 === 1) gauge(p, x, 110 + r() * 40, 0.95);
    for (let k = 0; k < 14; k++)
      p.rect(x + 4 + hash(i, k) * 3, 70 + k * 9, 2, 3 + r() * 5, '#4ac8e8');
  }
}

/** Under the terminal: pillars, chains, and candles that never go out. */
function shrine(p: Pen, r: () => number) {
  for (let i = 0; i < 5; i++) {
    const x = 64 + i * 128;
    p.ellipse(x + 64, 150, 40, 84, '#1c0c1a');
    p.ellipse(x + 64, 150, 36, 80, '#2c1022');
    p.ellipse(x + 64, 160, 26, 62, '#4a1626');
    p.ellipse(x + 64, 170, 15, 42, '#7a2a2a');
    pillar(p, x, 34, 224, 26, ['#1c121e', '#32202f', '#5a3c4c'], i);
  }
  for (let i = 0; i < 14; i++) {
    const x = 20 + i * 46 + r() * 14;
    const long = 30 + r() * 60;
    for (let y = 0; y < long; y += 6) {
      p.round(x - 2, 30 + y, 5, 7, 2, '#120a14');
      p.rect(x - 1, 32 + y, 3, 3, '#5a4454');
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * 640;
    const h = 5 + r() * 13;
    p.box(x, 224 - h, 5, h + 1, '#d8c8a8', '#120a14', '#fff4dc');
    p.rect(x + 2, 221 - h, 1, 3, '#ffc93d');
    p.rect(x + 1, 219 - h, 3, 2, '#f07f2e');
    p.rect(x + 2, 217 - h, 1, 2, '#ffe08a');
  }
}

export const homes: Record<Lair, Region> = {
  bug: {
    ...base,
    id: 'lair-bug',
    name: 'Production',
    rock: ['#1e1420', '#33222f', '#4a3040', '#684454', '#a87888'],
    rockTexture: 'cobble',
    edge: ['#e0584a', '#7a2430'],
    back: ['#160e1a', '#1c1222', '#22162a', '#2a1c32', '#36243e'],
    backTexture: 'cobble',
    dark: [0.86, 0.78, 0.84],
    glow: '#ff8a7a',
    cloth: ['#8a1c2c', CREAM],
    platform: ['#d8a0a8', '#8a5060', '#4a2838'],
    scene: racks,
  },
  leak: {
    ...base,
    id: 'lair-leak',
    name: 'Swap space',
    rock: ['#0e2230', '#1a3a4c', '#28566a', '#3a7688', '#8ac8d0'],
    rockTexture: 'cobble',
    edge: ['#5ad8f8', '#1c6a88'],
    back: ['#0a1a24', '#0e2230', '#132c3c', '#1a384a', '#24485c'],
    backTexture: 'cobble',
    dark: [0.72, 0.82, 0.88],
    glow: '#7ae0ff',
    cloth: ['#1c6a88', CREAM],
    platform: ['#c0f0ff', '#4a9ab8', '#1c5068'],
    scene: pipes,
  },
  daemon: {
    ...base,
    id: 'lair-daemon',
    name: 'Background',
    rock: ['#1c0c16', '#321622', '#4c2230', '#6c3440', '#b07060'],
    rockTexture: 'cobble',
    edge: ['#ffa04a', '#a8402c'],
    back: ['#12080f', '#190b14', '#210f1a', '#2b1420', '#3a1c2a'],
    backTexture: 'cobble',
    dark: [0.86, 0.74, 0.74],
    glow: '#ffa060',
    cloth: ['#4a1c62', CREAM],
    platform: ['#ffc890', '#a85a3c', '#54281f'],
    scene: shrine,
  },
};
for (const lair of lairs) regionById.set(homes[lair].id, homes[lair]);

/** A skull big enough to walk into. */
const skull = art(40, 44, 20, 43, (p) => {
  for (const way of [-1, 1])
    for (let k = 0; k < 14; k++) {
      const x = 20 + way * (13 + Math.sin(k / 7) * 5);
      p.disc(x, 15 - k, 4.4 - k * 0.27, K);
      p.disc(
        x,
        15 - k,
        Math.max(0.7, 3.4 - k * 0.27),
        k % 4 ? '#d8c4a0' : '#a08860'
      );
    }
  p.round(3, 7, 34, 28, 12, K);
  p.round(4, 8, 32, 26, 11, '#c8b898');
  p.round(4, 8, 29, 22, 10, '#ece0c4');
  p.round(9, 10, 12, 3, 1, '#ffffff');
  p.round(6, 28, 28, 16, 3, K);
  p.round(7, 29, 26, 15, 2, '#d8c8a8');
  // The way in is its mouth.
  p.round(11, 27, 18, 17, 6, K);
  for (const x of [12, 16, 20, 24]) {
    p.rect(x, 26, 4, 5, K);
    p.rect(x + 1, 26, 2, 4, '#fff8e8');
  }
  for (const x of [8, 22]) p.round(x, 15, 10, 9, 4, K);
  p.poly(
    [
      [20, 21],
      [23, 26],
      [17, 26],
    ],
    K
  );
  p.line(28, 9, 31, 14, '#8a7a60');
  p.line(31, 14, 29, 17, '#8a7a60');
});
const crown = art(18, 11, 9, 10, (p) => {
  for (const [x, h] of [
    [1, 7],
    [7, 10],
    [13, 7],
  ])
    p.poly(
      [
        [x - 1, 11],
        [x + 5, 11],
        [x + 2, 11 - h],
      ],
      K
    );
  for (const [x, h] of [
    [2, 5],
    [8, 8],
    [14, 5],
  ])
    p.poly(
      [
        [x - 1, 10],
        [x + 3, 10],
        [x + 1, 10 - h],
      ],
      '#ffc93d'
    );
  p.rect(0, 7, 18, 4, K);
  p.rect(1, 8, 16, 2, '#ffc93d');
  p.rect(1, 8, 16, 1, '#fff0a8');
  p.rect(8, 8, 2, 2, '#e23d3d');
});

export function drawGate(
  p: Pen,
  kind: Lair,
  x: number,
  y: number,
  t: number,
  /** 0 to 1: how much it has noticed the hero. */
  near: number,
  /** The way back, or its owner has been beaten. */
  { out, beaten }: { out: boolean; beaten: boolean }
) {
  const { hue } = gates[kind];
  const { g } = p;
  skull(p, x, y);
  // Light swirls in the mouth.
  g.save();
  g.beginPath();
  g.rect(p.snap(x - 8), p.snap(y - 12), 16, 12);
  g.clip();
  for (let i = 0; i < 7; i++) {
    const a = t * (1.4 + near * 2) + (i / 7) * Math.PI * 2;
    const r = 3 + (i % 3) * 2;
    g.globalAlpha = 0.45 + near * 0.4;
    p.disc(x + Math.cos(a) * r, y - 4 + Math.sin(a) * r * 0.7, 2.4, hue);
  }
  g.restore();
  for (const ex of [-7, 7]) {
    if (out || beaten) p.rect(x + ex - 2, y - 24, 4, 2, '#8a7a60');
    else {
      fire(p, x + ex, y - 21, 3 + near, 8 + near * 5, t, ex);
      p.rect(x + ex - 1, y - 25, 2, 2, '#fff4b0');
    }
  }
  if (beaten) crown(p, x + 1, y - 35 - Math.abs(Math.sin(t * 2)) * 1.5, 0.06);
  if (out) {
    const lift = Math.sin(t * 4) * 2;
    for (let k = 0; k < 5; k++) {
      p.rect(x - k - 1, y - 51 + k + lift, k * 2 + 2, 1, K);
      if (k) p.rect(x - k, y - 51 + k + lift, k * 2, 1, CREAM);
    }
    p.rect(x - 3, y - 46 + lift, 6, 7, K);
    p.rect(x - 2, y - 47 + lift, 4, 7, CREAM);
  }
}
