/* Ordinary cave, for what lies between the rooms. It changes with the depth. */
import { caves } from './generate.ts';
import type { Pen } from './pix.ts';
import { regionById } from './regions.ts';
import type { Region } from './types.ts';

/** Stalactites, pillars and boulders, faint enough to stay behind. */
function rocks(p: Pen, r: () => number, dark: string, light: string) {
  for (let i = 0; i < 26; i++) {
    const x = r() * 640;
    const y = r() * 220;
    const w = 6 + r() * 14;
    const h = 16 + r() * 46;
    const down = r() < 0.6;
    p.poly(
      [
        [x - w, down ? y : y + h],
        [x + w, down ? y : y + h],
        [x + w * 0.2, down ? y + h : y],
      ],
      dark
    );
    p.line(
      x - w * 0.5,
      down ? y + 2 : y + h - 2,
      x,
      down ? y + h * 0.7 : y + h * 0.3,
      light
    );
  }
}

const base = {
  kind: 'cave' as const,
  name: 'The cave',
  line: '',
  gimmick: 'ledge' as const,
  signs: [],
  machine: () => {},
  output: { glyphs: [], color: '#ffffff' },
  cloth: ['#6b4a3c', '#fff4dc'] as const,
};

const list: Region[] = [
  {
    ...base,
    id: caves[0],
    rock: ['#2c1e1c', '#4a322a', '#64453a', '#80604c', '#a88868'],
    rockTexture: 'cobble',
    edge: ['#8fae54', '#5f7a3c'],
    grass: '#7a9a48',
    back: ['#1c1416', '#241a1b', '#2d2121', '#382a28', '#443430'],
    backTexture: 'cobble',
    dark: [0.46, 0.42, 0.46],
    glow: '#ffd9a0',
    platform: ['#c8a070', '#8a6242', '#54382a'],
    walk: 'crab',
    fly: 'bat',
    hop: 'slime',
    scene(p, r) {
      rocks(p, r, '#1a1214', '#3a2a28');
      // Roots come through from the surface.
      for (let i = 0; i < 16; i++) {
        let x = r() * 640;
        const y = r() * 60;
        for (let k = 0; k < 40 + r() * 50; k++) {
          x += (r() - 0.5) * 2.4;
          p.rect(
            x,
            y + k * 1.6,
            Math.max(1, 3 - k / 24),
            2,
            k % 7 ? '#5a4030' : '#75563e'
          );
        }
      }
      for (let i = 0; i < 22; i++) {
        const x = r() * 640;
        const y = 60 + r() * 180;
        p.rect(x, y, 1, 4, '#d8c8a0');
        p.ellipse(x, y, 3, 2, r() < 0.5 ? '#c86a4a' : '#d8a860');
      }
    },
  },
  {
    ...base,
    id: caves[1],
    rock: ['#1c1c30', '#2c2e4a', '#404266', '#5a5c84', '#8890b4'],
    rockTexture: 'cobble',
    edge: ['#8fb0d8', '#5a6c9c'],
    back: ['#12121f', '#181829', '#1f2034', '#272942', '#313452'],
    backTexture: 'cobble',
    dark: [0.42, 0.44, 0.56],
    glow: '#9ad8ff',
    platform: ['#a8c0e0', '#64769c', '#3a4464'],
    walk: 'crab',
    fly: 'bat',
    hop: 'slime',
    scene(p, r) {
      rocks(p, r, '#101020', '#2c2e48');
      for (let i = 0; i < 16; i++) {
        const x = r() * 640;
        const y = 30 + r() * 200;
        const [a, b, c] =
          r() < 0.6
            ? ['#2f6a8c', '#5ab4d8', '#c0f0ff']
            : ['#5a3a8c', '#9a70d8', '#e4ccff'];
        for (let k = 0; k < 4; k++) {
          const dx = (k - 1.5) * 7;
          const h = 12 + r() * 16;
          const lean = dx * 0.6;
          p.poly(
            [
              [x + dx - 3, y],
              [x + dx + 3, y],
              [x + dx + 3 + lean, y - h + 4],
              [x + dx + lean, y - h],
              [x + dx - 3 + lean, y - h + 4],
            ],
            k % 2 ? a : b
          );
          p.line(x + dx - 1, y - 2, x + dx - 1 + lean, y - h + 4, c);
        }
      }
    },
  },
  {
    ...base,
    id: caves[2],
    rock: ['#241418', '#40242a', '#5c343a', '#7a4a4a', '#a87868'],
    rockTexture: 'cobble',
    edge: ['#d88a5a', '#94503c'],
    back: ['#170c10', '#1f1116', '#28171c', '#331e23', '#40282a'],
    backTexture: 'cobble',
    dark: [0.48, 0.38, 0.4],
    glow: '#ffb080',
    platform: ['#d89a78', '#945a4a', '#54302c'],
    walk: 'imp',
    fly: 'bat',
    hop: 'imp',
    scene(p, r) {
      rocks(p, r, '#14090d', '#3c2026');
      // Glowing cracks.
      for (let i = 0; i < 18; i++) {
        let x = r() * 640;
        let y = r() * 230;
        for (let k = 0; k < 9; k++) {
          const nx = x + (r() - 0.4) * 14;
          const ny = y + (r() - 0.3) * 10;
          p.line(x, y, nx, ny, '#8a3420', 3);
          p.line(x, y, nx, ny, k % 3 ? '#e0682c' : '#ffc06a');
          x = nx;
          y = ny;
        }
      }
    },
  },
];
for (const region of list) regionById.set(region.id, region);
