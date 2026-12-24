/* Ordinary cave, for what lies between the rooms. It changes with the depth. */
import { caves } from './generate.ts';
import { regionById } from './regions.ts';
import type { Region } from './types.ts';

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
  },
];
for (const region of list) regionById.set(region.id, region);
