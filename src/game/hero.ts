/*
 * The hero, put together from a head, a body and legs so that every pose exists
 * in every outfit. All parts look right; the game mirrors them.
 */
import { makeSprite, type Palette, type Sprite } from './pix.ts';

const W = 18;
const H = 21;

const cloth: Palette = {
  // Hair, skin, eyes.
  H: '#9a5c34',
  h: '#6e3c24',
  d: '#472418',
  s: '#ffcf9f',
  S: '#e09a6c',
  z: '#f08c78',
  e: '#17111f',
  w: '#ffffff',
  m: '#8a3038',
  // Scarf, jacket, pack, trousers, boots.
  r: '#f04a44',
  R: '#a82440',
  a: '#74aaf4',
  b: '#3f74d6',
  B: '#28499a',
  n: '#b07a44',
  N: '#74482c',
  y: '#ffc93d',
  u: '#5a4a72',
  U: '#3c3052',
  o: '#94603a',
  O: '#5c3823',
  f: '#ffcf9f',
};

/** The same poses in a space suit: other cloth, gloves, and a helmet. */
const suit: Palette = {
  ...cloth,
  a: '#ffffff',
  b: '#e6eaf4',
  B: '#a4acc4',
  n: '#c2c8d8',
  N: '#7c84a0',
  u: '#e6eaf4',
  U: '#a4acc4',
  o: '#f07f2e',
  O: '#a8481c',
  f: '#f07f2e',
  g: '#a4acc4',
  G: '#ffffff',
  c: '#8fdcf4',
  C: '#3c7fae',
};

const heads = {
  face: [
    '....hhhh.hh.',
    '..hhHHHhhh..',
    '.hhHHhhhhhh.',
    'hhHhhhhhhhhh',
    'hhhhhhhshhsh',
    'dhhhshssssss',
    'ddhssesssess',
    '.dhssesssess',
    '..dszsssssz.',
    '....SssssS..',
  ],
  blink: [
    '....hhhh.hh.',
    '..hhHHHhhh..',
    '.hhHHhhhhhh.',
    'hhHhhhhhhhhh',
    'hhhhhhhshhsh',
    'dhhhshssssss',
    'ddhsssssssss',
    '.dhsseesseSs',
    '..dszsssssz.',
    '....SssssS..',
  ],
  ouch: [
    '..h.hhhh..h.',
    '..hhHHHhhhh.',
    '.hhHHhhhhhh.',
    'hhHhhhhhhhhh',
    'hhhhhhhshhsh',
    'dhhhsessesss',
    'ddhssseessse',
    '.dhssesseSss',
    '..dszsmmssz.',
    '....SsmmsS..',
  ],
  back: [
    '...hhhhhh...',
    '..hhHHHhhh..',
    '.hhHHhhhhhh.',
    '.hHhhhhhhhh.',
    'shhhhhhhhhhs',
    'Shhhhhhhhhhs',
    '.dhhhhhhhhd.',
    '.ddhhhhhhdd.',
    '..dddhhddd..',
    '....SSSS....',
  ],
};

/** Laid over the head: glass in front of the face, shell around it. */
const helmet = [
  '....GGGGGG....',
  '..GGGGGGGGgg..',
  '.GGGCCCCCCCgg.',
  '.GGC.......Cg.',
  'GGC........cCg',
  'GGC........cCg',
  'GGC.........Cg',
  'GGC.........Cg',
  '.GGC.......Cg.',
  '.gGGCCCCCCCgg.',
  '..ggggggggg...',
];
const helmetBack = [
  '....GGGGGG....',
  '..GGGGGGGGgg..',
  '.GGGGGGGGGGgg.',
  '.GGGGGGGGGGgg.',
  'GGGGGGGGGGGggg',
  'GGGGGGGGGGGggg',
  'GGGGGGGGGGGggg',
  'gGGGGGGGGGgggg',
  '.gGGGGGGGgggg.',
  '.gggGGGGggggg.',
  '..ggggggggg...',
];

const bodies = {
  stand: [
    '..r.rrrrrrrR......',
    '.rrrRrrrrrRB......',
    '..nnbbaabbbB......',
    '..nNbbaabbBB......',
    '..NNBbffbyBB......',
  ],
  still: [
    '....rrrrrrrR......',
    '..rrRrrrrrRB......',
    '.r.nbbaabbbB......',
    '..nNbbaabbBB......',
    '..NNBbffbyBB......',
  ],
  ahead: [
    'rr..rrrrrrrR......',
    '.rrrRrrrrrRB......',
    '..nnbbbaaaaff.....',
    '..nNbbbbbbBff.....',
    '..NNBBBBByBB......',
  ],
  behind: [
    '.r..rrrrrrrR......',
    'r.rrRrrrrrRB......',
    '..naabbbbbbBB.....',
    '.ffaNbbbbbBBff....',
    '.ffNNBBBByBB......',
  ],
  reach: [
    'rr..rrrrrrrR..ff..',
    '.rrrRrrrrrRBaaff..',
    '..nnbbbbaaaaa.....',
    '..nNbbbbbbBB......',
    '..NNBBBBByBB......',
  ],
  flung: [
    'ffr.rrrrrrrR..ff..',
    'ffaaRrrrrrRBaaff..',
    '..aabbbbbbbaa.....',
    '..nNbbbbbbBB......',
    '..NNBBBBByBB......',
  ],
  back: [
    '....rrrrrrrR..ff..',
    '...bRrrrrrRB..aa..',
    '..aabnnnnnbbaa....',
    '..a.bnNNNnBB......',
    '..ffBnnnnnBB......',
  ],
};

const legs = {
  stand: [
    '....uuuuuuUU......',
    '....uuU..uUU......',
    '....ooO..oOO......',
    '....oooo.oooO.....',
  ],
  wide: [
    '....uuuuuuUU......',
    '...uuuU..uuUU.....',
    '.OUUU.....uuoo....',
    '.OO........ooo....',
  ],
  wideDark: [
    '....uuuuuuUU......',
    '...UUUu..UUUU.....',
    '.ouuu.....UUOO....',
    '.oo........OOO....',
  ],
  pass: [
    '....uuuuuuUU......',
    '....uuuuuUU.......',
    '...UUUuuU.........',
    '..OOO.uuU.........',
    '......oooo........',
  ],
  passDark: [
    '....uuuuuuUU......',
    '....UUuuuUU.......',
    '...uuuUUU.........',
    '..ooo.UUU.........',
    '......OOOO........',
  ],
  tuck: [
    '....uuuuuuUU......',
    '...uuuU..uuuU.....',
    '..OUU....uuo......',
    '..OO.....ooo......',
  ],
  climb: [
    '....uuuuuuUU......',
    '....uuU..uUU......',
    '....ooO..uUU......',
    '....oo...oOO......',
    '.........oOO......',
  ],
};

type Outfit = [
  head: keyof typeof heads,
  body: keyof typeof bodies,
  legs: keyof typeof legs,
  /** How far the head is sunk into the scarf. */
  nod?: number,
];

const poses = {
  stand: ['face', 'still', 'stand'],
  breathe: ['face', 'stand', 'stand', 1],
  blink: ['blink', 'still', 'stand'],
  run1: ['face', 'ahead', 'wide', 1],
  run2: ['face', 'stand', 'pass'],
  run3: ['face', 'behind', 'wideDark', 1],
  run4: ['face', 'still', 'passDark'],
  jump: ['face', 'reach', 'tuck'],
  fall: ['face', 'flung', 'wide'],
  climb: ['back', 'back', 'climb'],
  dig: ['face', 'ahead', 'stand', 1],
  hurt: ['ouch', 'flung', 'tuck'],
} satisfies Record<string, Outfit>;

export type Pose = keyof typeof poses;

function build([head, body, leg, nod = 0]: Outfit, spaced: boolean) {
  const grid = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  const stamp = (rows: readonly string[], x0: number, y0: number) =>
    rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c !== '.' && grid[y0 + y]?.[x0 + x]) grid[y0 + y][x0 + x] = c;
      })
    );
  const hip = H - legs[leg].length;
  stamp(legs[leg], 0, hip);
  const neck = hip - bodies[body].length + 1;
  stamp(bodies[body], 0, neck);
  const top = neck - 10 + nod;
  stamp(heads[head], 2, top);
  if (spaced) stamp(head === 'back' ? helmetBack : helmet, 1, top - 1);
  return grid.map((row) => row.join(''));
}

export function loadHero(spaced: boolean): Record<Pose, Sprite> {
  return Object.fromEntries(
    Object.entries(poses).map(([name, outfit]) => [
      name,
      makeSprite(build(outfit as Outfit, spaced), spaced ? suit : cloth),
    ])
  ) as Record<Pose, Sprite>;
}
