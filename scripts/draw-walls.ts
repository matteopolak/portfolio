/*
 * Draws what the pages around the game are made of (src/assets/site): the rock
 * behind them and at their sides, boards, a ladder and a lantern. Run it by
 * hand after a change here; the pictures are kept in the repository.
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { hash, rgb } from '../src/game/engine/pix.ts';

const out = resolve(import.meta.dirname, '../src/assets/site');
await mkdir(out, { recursive: true });

const K = '#17111f';
type Color = string | undefined;

/** One colour for every pixel, or nothing. */
async function draw(
  name: string,
  w: number,
  h: number,
  at: (x: number, y: number) => Color
) {
  const data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const color = at(x, y);
      if (color) data.set([...rgb(color), 255], (y * w + x) * 4);
    }
  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(`${out}/${name}.png`);
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Stones that go on at the other edge of a tile of `cols` by `rows` of them:
 * how far a pixel is from the gap between two, which way it faces, and whose
 * it is.
 */
function stones(cell: number, cols: number, rows: number, seed: number) {
  return (x: number, y: number) => {
    const cx = Math.floor(x / (cell * 1.35));
    const cy = Math.floor(y / cell);
    let best = { far: 1e9, dx: 0, dy: 0, id: 0 };
    let next = 1e9;
    for (let j = cy - 1; j <= cy + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const [u, v] = [mod(i, cols), mod(j, rows)];
        const dx = x / (cell * 1.35) - i - 0.15 - hash(u, v, seed) * 0.7;
        const dy = y / cell - j - 0.15 - hash(u, v, seed + 1) * 0.7;
        const far = Math.hypot(dx, dy);
        if (far < best.far) {
          next = best.far;
          best = { far, dx, dy, id: hash(u, v, seed + 2) };
        } else next = Math.min(next, far);
      }
    return {
      gap: next - best.far,
      lit: -best.dx - best.dy * 1.5,
      id: best.id,
      /** How far its middle is to the right. */
      mid: -best.dx * cell * 1.35,
    };
  };
}
const pick = (ramp: readonly string[], step: number) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(step)))];

// The wall at the back, dark enough to read on.
const BACK = ['#150e1d', '#1a1224', '#1d1428', '#20172c', '#241a31'];
const far = stones(24, 8, 10, 3);
await draw('back', 259, 240, (x, y) => {
  const { gap, lit, id } = far(x * ((24 * 1.35 * 8) / 259), y);
  if (gap < 0.05) return BACK[0];
  return pick(
    BACK,
    2 + lit * 1.4 + (id - 0.5) * 1.6 + hash(x, y, 9) * 0.5 - 0.3
  );
});

// The same in front of it, and the rock at the sides of the shaft. What is lit faces the middle.
const ROCK = [K, '#33232f', '#4c3338', '#6b4632', '#8a5f42', '#b98560'];
const wide = (16 * 1.35 * 10) | 0;
const rock = stones(16, 10, 12, 13);
await draw('rock', wide, 192, (x, y) => {
  const { gap, lit, id } = rock(x * ((16 * 1.35 * 10) / wide), y);
  if (gap < 0.09) return ROCK[1];
  return pick(ROCK, 2.7 + lit * 1.3 + (id - 0.5) * 1.2 + hash(x, y, 2) * 0.5);
});
const SIDE = 64;
const near = stones(16, 6, 16, 21);
const edge = (y: number) => {
  // Bulges, and small steps on top of those.
  const u = (y / 256) * Math.PI * 2;
  return (
    50 +
    Math.sin(u * 2 + 1) * 4 +
    Math.sin(u * 5) * 3 +
    Math.floor(hash(Math.floor(y / 5), 4, 6) * 5) -
    (hash(Math.floor(y / 11), 4, 7) > 0.7 ? 4 : 0)
  );
};
/** What a pixel of rock is like, and how far the middle of its stone is. */
type Grain = (
  x: number,
  y: number
) => { gap: number; lit: number; id: number; mid: number };
/** Beds of slate on top of each other, instead of stones. */
const slate: Grain = (x, y) => {
  const turn = (x / 216) * Math.PI * 2;
  const bent = y + Math.sin(turn * 2) * 3 + Math.sin(turn * 5 + 1) * 1.2;
  const row = mod(Math.floor(bent / 8), 32);
  const v = Math.floor(mod(bent, 8));
  const at = mod(x + Math.floor(hash(row, 2, 61) * 216), 216);
  const u = at % 27;
  const block = Math.floor(at / 27);
  const seam = v === 0 && hash(Math.floor(at / 6), row, 62) > 0.15;
  return {
    gap: seam || u === 0 ? 0 : 1,
    lit: v === 1 ? 0.6 : v > 5 ? -0.5 : 0,
    id: hash(row, block, 63) * 1.4 - 0.2,
    mid: 13 - u,
  };
};
/** Facets that catch the light. */
const facets: Grain = (x, y) => {
  const stone = near(x, y);
  const cut = mod(x * 1.1 + y * 0.6 + Math.floor(stone.id * 9) * 5, 17);
  // The stripes have to go on in the next tile.
  const edge = Math.min(1, Math.min(y, 255 - y) / 6);
  return {
    ...stone,
    lit: stone.lit + (cut < 1.4 ? 1.1 : cut < 7 ? 0.35 : -0.25) * edge,
  };
};
/** The shaft on the way down: how it looks, and in which colours. */
const LAYERS: [name: string, grain: Grain, ramp: readonly string[]][] = [
  ['', near, ROCK],
  [
    '-stone',
    near,
    [K, '#23252f', '#3d4250', '#5a6070', '#7c8492', '#a6aeba'],
  ],
  [
    '-crystal',
    facets,
    [K, '#251b46', '#3f3278', '#5c4ca2', '#8474cc', '#c0b2ff'],
  ],
  [
    '-slate',
    slate,
    [K, '#12282f', '#1f444b', '#33666a', '#4f8c86', '#8cc6b4'],
  ],
];
for (const [layer, grain, ramp] of LAYERS)
  for (const [name, flip] of [
    ['left', false],
    ['right', true],
  ] as const) {
    await draw(name + layer, SIDE, 256, (x, y) => {
      const from = flip ? SIDE - 1 - x : x;
      const end = Math.round(edge(y));
      if (from > end) return;
      const near2 = Math.min(
        end,
        Math.round(edge(y - 1)),
        Math.round(edge(y + 1))
      );
      if (from >= near2) return K;
      const { gap, lit, id } = grain(x + (flip ? 40 : 0), y);
      if (gap < 0.09) return ramp[1];
      // It gets darker away from the light.
      const depth = (near2 - from) / 14;
      return pick(
        ramp,
        4.1 + lit * 1.3 + (id - 0.5) * 1.2 - depth * 0.75 + hash(x, y, 2) * 0.5
      );
    });
    // Where one layer begins: more and more of its stones, as a mask.
    if (!layer)
      await draw(`seam-${name}`, SIDE, 256, (x, y) => {
        const { id } = near(x + (flip ? 40 : 0), y);
        return hash(id * 977, 3, 1) * 0.92 + 0.04 < y / 230 ? '#000000' : undefined;
      });
  }

/*
 * The roof of the shaft: a tile for the middle, and a corner that runs into the
 * rock at each side. The corners end between two stones, so that they fit on
 * the middle wherever that is.
 */
const [CORNER_W, CORNER_H, ROOF_H] = [104, 120, 64];
const SPAN = 216;
const roofAt = (x: number) => {
  const u = (x / SPAN) * Math.PI * 2;
  return (
    50 +
    Math.sin(u * 2 + 2) * 3 +
    Math.sin(u * 5) * 2 +
    Math.floor(hash(Math.floor(mod(x, SPAN) / 6), 5, 6) * 4)
  );
};
/** Two edges with a round corner in between. */
const join = (a: number, b: number) =>
  Math.min(a, b) - (Math.max(72 - Math.abs(a - b), 0) / 72) ** 2 * 18;
const rockColor = (
  solid: (x: number, y: number) => boolean,
  x: number,
  y: number,
  { gap, lit, id }: { gap: number; lit: number; id: number },
  ramp: readonly string[] = ROCK
) => {
  if (!solid(x, y)) return;
  // How far it is from the open.
  let depth = 15;
  for (let j = -15; j <= 15; j++)
    for (let i = -15; i <= 15; i++)
      if (!solid(x + i, y + j)) depth = Math.min(depth, Math.hypot(i, j));
  if (depth <= 1) return K;
  if (gap < 0.09) return ramp[1];
  return pick(
    ramp,
    4.1 + lit * 1.3 + (id - 0.5) * 1.2 - depth * 0.125 + hash(x, y, 2) * 0.5
  );
};
await draw('roof', SPAN, ROOF_H, (x, y) =>
  rockColor((a, b) => b <= roofAt(a), x, y, rock(x, y))
);
for (const [name, flip] of [
  ['corner-left', false],
  ['corner-right', true],
] as const) {
  const solid = (from: number, y: number) =>
    join(from - Math.round(edge(y)), y - roofAt(from)) <= 0;
  await draw(name, CORNER_W, CORNER_H, (x, y) => {
    const from = flip ? CORNER_W - 1 - x : x;
    const stone = near(flip ? SIDE - 1 - from + 40 : x, y);
    // Whole stones, up to here.
    if (from + stone.mid * (flip ? -1 : 1) > CORNER_W - 16) return;
    return rockColor(solid, from, y, stone);
  });
}

/*
 * The ground at the bottom, and a bank of rock at each end of it that leans
 * against the side; whatever grows on the ground ends behind that.
 */
const [BANK_H, GROUND_H] = [60, 36];
const DEEPEST = LAYERS[3][2];
const flat = (_: number, y: number) => y >= BANK_H;
await draw('ground', SPAN, GROUND_H, (x, y) =>
  rockColor(flat, x, y + BANK_H, slate(x, y + BANK_H), DEEPEST)
);
for (const [layer, grain, ramp] of [LAYERS[0], LAYERS[3]])
  for (const [name, flip] of [
    ['bank-left', false],
    ['bank-right', true],
  ] as const) {
    const solid = (from: number, y: number) => {
      const rise = BANK_H - y;
      const out =
        52 - rise * 0.3 + Math.floor(hash(Math.floor(y / 6), 3, 6) * 5);
      return join(from - out, rise) <= 0;
    };
    await draw(name + layer, CORNER_W, BANK_H + GROUND_H, (x, y) => {
      const from = flip ? CORNER_W - 1 - x : x;
      const stone = grain(flip ? SIDE - 1 - from + 40 : x, y);
      if (y > BANK_H && from + stone.mid * (flip ? -1 : 1) > CORNER_W - 16)
        return;
      const color = rockColor(solid, from, y, stone, ramp);
      // It leans on the rock behind it there.
      return color === K && from < 46 ? ramp[1] : color;
    });
  }
// A ledge that goes from one side to the other, in the first of them.
await draw('ledge', SPAN, 16, (x, y) =>
  rockColor(
    (a, b) => b >= 0 && b < 15 - (roofAt(a) & 1),
    x,
    y,
    rock(x, y + 30)
  )
);

// A board: its ends and edges stay, the middle repeats.
const WOOD = ['#5c3823', '#8a5a34', '#b98048', '#dba566', '#f0c98a'];
const [BW, BH] = [96, 40];
await draw('board', BW, BH, (x, y) => {
  const [l, r] = [x, BW - 1 - x];
  const [t, b] = [y, BH - 1 - y];
  const side = Math.min(l, r);
  const flat = Math.min(t, b);
  // Worn corners, and a notch in both ends.
  if (side + flat < 2) return;
  const chip = (side === 0 && y > 12 && y < 16) || (side === 0 && y === 25);
  if (chip) return;
  if (!side || !flat || side + flat === 2) return K;
  if (side === 1 && ((y > 11 && y < 17) || (y > 23 && y < 27))) return K;
  if (t === 1) return WOOD[4];
  if (b === 1) return WOOD[1];
  if (b === 2) return WOOD[2];
  // Nails.
  if (side > 3 && side < 7 && t > 5 && t < 9)
    return side === 5 && t === 6
      ? '#fff4dc'
      : side === 4 || t === 8
        ? K
        : '#8d8aa6';
  const row = Math.floor(y / 4);
  const run = hash(Math.floor((x + row * 13) / 17) % 6, row, 8);
  // Hardly any grain where the text goes.
  if (y % 4 === 2 && run > 0.62 && side > 8)
    return flat < 9 ? WOOD[2] : '#d8a062';
  return WOOD[3];
});

// The ladder that the journey goes down.
await draw('ladder', 22, 12, (x, y) => {
  const side = Math.min(x, 21 - x);
  const rung = y > 2 && y < 7;
  if (side === 0 || side === 4) return rung && side === 4 ? WOOD[0] : K;
  if (side < 4)
    return [WOOD[3], WOOD[2], WOOD[1]][x < 11 ? side - 1 : 3 - side];
  if (!rung) return;
  return [K, WOOD[3], WOOD[2], K][y - 3];
});

// The bar while the game loads: a trough of steel and wood let into the rock.
await draw('bar', 140, 26, (x, y) => {
  const side = Math.min(x, 139 - x);
  const flat = Math.min(y, 25 - y);
  if (side + flat < 3) return;
  if (!side || !flat || side + flat < 5) return K;
  const inside = side - 8 >= 0 && flat - 8 >= 0;
  if (inside) {
    if (side === 8 || flat === 8) return K;
    // Dark, and darker under its upper edge.
    return y < 11 ? '#120c18' : hash(x >> 1, y, 3) > 0.8 ? '#2a1c2c' : '#1d1420';
  }
  // Bands of brass with a rivet hold it.
  const band = side < 7 || (x > 66 && x < 73);
  if (band) {
    const from = side < 7 ? side : x - 66;
    if (from === 6) return K;
    const rivet = from > 1 && from < 5 && flat > 2 && flat < 6;
    if (rivet) return from === 2 && flat === 3 ? '#fff4c0' : '#743c20';
    return y < 3 ? '#fff4c0' : y > 22 ? '#b06c24' : from < 3 ? '#ffcf50' : '#e09c30';
  }
  if (flat === 7) return K;
  if (y === 1) return WOOD[4];
  if (y === 24) return WOOD[1];
  return hash(x >> 3, y, 5) > 0.72 ? WOOD[2] : WOOD[3];
});
// What fills it: ore that glows.
const vein = stones(5, 7, 2, 5);
await draw('ore', 48, 8, (x, y) => {
  const { gap, lit, id } = vein(x * ((5 * 1.35 * 7) / 48), y * (10 / 8));
  if (gap < 0.12) return '#1f7c78';
  return pick(
    ['#1f7c78', '#2ea48f', '#4fd0a8', '#8fffd0', '#e2fff0'],
    1.9 + lit * 1.9 + (id - 0.5) * 1.6 - (y > 5 ? 0.7 : 0)
  );
});

// A rope: two strands around each other.
await draw('rope', 4, 6, (x, y) => {
  if (x === 0 || x === 3) return K;
  return (x + y) % 3 === 0 ? '#8a6a48' : '#d8bfa0';
});

// Four moments of a lantern's flame.
const LAMP = [
  '....kkkk....',
  '...k....k...',
  '...k....k...',
  '..kkkkkkkk..',
  '.kssssssssk.',
  '.kkkkkkkkkk.',
  '..kaaaaaak..',
  '..kaaaaaak..',
  '..kaaaaaak..',
  '..kaaaaaak..',
  '..kaaaaaak..',
  '..kaaaaaak..',
  '.kkkkkkkkkk.',
  '.kmmmmmmmmk.',
  '..kkkkkkkk..',
];
const FLAMES = [
  ['......', '..w...', '..ww..', '.wwyy.', '.ywwy.', '.yyyy.'],
  ['......', '...w..', '..ww..', '..wwy.', '.yywy.', '.yyyy.'],
  ['..w...', '..w...', '.wwy..', '.wwyy.', '.ywwy.', '.yyyy.'],
  ['......', '......', '..ww..', '.yww..', '.ywwy.', '.yyyy.'],
];
const PAINT: Record<string, Color> = {
  k: K,
  s: '#8d8aa6',
  m: '#6d6a86',
  a: '#7a4a2c',
  w: '#fff6d6',
  y: '#ffc93d',
};
await draw('lantern', 48, 15, (x, y) => {
  const letter = LAMP[y][x % 12];
  if (letter !== 'a') return PAINT[letter];
  const flame = FLAMES[Math.floor(x / 12)][y - 6][(x % 12) - 3];
  return PAINT[flame] ?? PAINT.a;
});

/*
 * The log book: leather with a seam and brass corners around the edges of the
 * pages; its corners stay and the middle of each side repeats.
 */
const HIDE = ['#3e1d18', '#562a20', '#6e3a2c', '#844a36', '#9c5e44'];
const BRASS = ['#7a4a18', '#b8761c', '#ffc93d', '#fff0a0'];
const hide = (x: number, y: number) => {
  const grain = hash(x >> 1, y >> 1, 21) * 0.5 + hash(x, y, 22) * 0.5;
  return HIDE[grain > 0.8 ? 3 : grain < 0.16 ? 1 : 2];
};
const [CORNER, SIDE_L] = [22, 24];
const FRAME = CORNER * 2 + SIDE_L;
await draw('book', FRAME, FRAME, (x, y) => {
  const [l, t] = [Math.min(x, FRAME - 1 - x), Math.min(y, FRAME - 1 - y)];
  const lit = x + y < FRAME;
  const d = Math.min(l, t);
  const along = l < t ? y : x;
  // Round corners.
  if (l + t < 3) return;
  if (d === 0 || l + t === 3) return K;
  // Brass over the corners, with a rivet.
  const out = l + t;
  if (d < 11 && out < 22) {
    if (out === 21 || d === 10) return K;
    if (Math.hypot(l - 6, t - 6) < 2.4)
      return l + t < 12
        ? BRASS[3]
        : Math.hypot(l - 6, t - 6) < 1.5
          ? BRASS[1]
          : K;
    if (d === 1) return lit ? BRASS[3] : BRASS[1];
    if (out > 18 || d === 9) return BRASS[1];
    return hash(x, y, 5) > 0.93 ? BRASS[3] : BRASS[2];
  }
  if (d < 10) {
    if (d === 1) return HIDE[lit ? 4 : 1];
    if (d === 9) return HIDE[lit ? 1 : 0];
    if (d === 5) return along % 6 < 4 ? '#d8a868' : HIDE[1];
    if (d === 6 && along % 6 < 4) return HIDE[1];
    return hide(x, y);
  }
  if (d === 10) return K;
  // The edges of all the pages under this one.
  if (d < 14) return ['#cdb48a', '#fff4dc', '#cdb48a'][d - 11];
  if (d === 14) return '#a88a68';
});
/** The leather by itself, for the cover. */
await draw('leather', 64, 64, hide);

// Ruled paper that is not new any more. The lines are thirteen pixels apart.
await draw('paper', 128, 104, (x, y) => {
  const spot = hash(x, y, 31);
  if (y % 13 === 12) return hash(x >> 1, y, 32) > 0.1 ? '#e0cba0' : '#eedcb6';
  // Fibres, and paler and darker patches in between.
  if (hash(x >> 2, y, 33) > 0.985) return '#e6d3aa';
  if (spot > 0.992) return '#d8c094';
  const patch =
    Math.sin((x / 128) * Math.PI * 4) + Math.cos((y / 104) * Math.PI * 4);
  return patch > 1.1 + ((x ^ y) & 1) * 0.35 ? '#f7ebd0' : '#f3e4c4';
});

// Stamps for what was found, and a star where the machine runs.
const STAMPS = [
  [
    '.........',
    '........g',
    '.......gg',
    'g.....gg.',
    'gg...gg..',
    '.gg.gg...',
    '..ggg....',
    '...g.....',
    '.........',
  ],
  [
    '....o....',
    '...oyo...',
    '...oyo...',
    'ooooyoooo',
    '.oyyyyyo.',
    '..oyyyo..',
    '..oyoyo..',
    '.oyo.oyo.',
    '.oo...oo.',
  ],
];
await draw(
  'stamps',
  18,
  9,
  (x, y) =>
    ({ g: '#2e8a4e', o: '#a8641c', y: '#ffc93d' })[
      STAMPS[Math.floor(x / 9)][y][x % 9]
    ]
);

// A bat that sleeps under the roof: asleep, one eye open, and a stretch.
const BATS = [
  [
    '......kk.kk.....',
    '......kk.kk.....',
    '.....kaaaaak....',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kbbaaabbk...',
    '.....kaaaaak....',
    '.....kcccck.....',
    '.....kakkak.....',
    '.....kaaaak.....',
    '.....kkaakk.....',
    '.....kk..kk.....',
  ],
  [
    '......kk.kk.....',
    '......kk.kk.....',
    '.....kaaaaak....',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kabbabbak...',
    '....kbbaaabbk...',
    '.....kaaaaak....',
    '.....kcccck.....',
    '.....kykyak.....',
    '.....kaaaak.....',
    '.....kkaakk.....',
    '.....kk..kk.....',
  ],
  [
    '......kk.kk.....',
    '......kk.kk.....',
    '......kaaak.....',
    '.kk..kaaaaak.kk.',
    'kbbkkaaaaaaakbbk',
    'kbabbaaaaaabbabk',
    'kbabbaaaaaabbabk',
    '.kbabkaaaakbabk.',
    '.kbkk.kaak.kkbk.',
    '..k..kcccck..k..',
    '.....kykyak.....',
    '.....kaaaak.....',
    '.....kkaakk.....',
    '.....kk..kk.....',
  ],
];
const FUR: Record<string, Color> = {
  k: K,
  a: '#6a4a78',
  b: '#8d68a0',
  c: '#d8a8c0',
  y: '#ffe08a',
};
await draw('bat', 48, 14, (x, y) => FUR[BATS[Math.floor(x / 16)][y][x % 16]]);

// Crystals that grow out of the roof; the second picture has a glint.
await draw('crystals', 60, 20, (px, y) => {
  const x = px % 30;
  for (const [cx, high, wide, lean] of [
    [15, 18, 4.5, 0.05],
    [8, 12, 3.5, -0.25],
    [22, 13, 3.5, 0.3],
    [27, 7, 2.5, 0.5],
  ]) {
    const at = x + 0.5 - cx - y * lean;
    const half = wide * Math.min(1, (high - y) / 5);
    if (y > high || Math.abs(at) > half) continue;
    if (Math.abs(at) > half - 1 || y === high) return K;
    const glint = px >= 30 && Math.abs(y - 5 - at) < 1.6;
    if (glint) return '#f4fffa';
    return at < -wide * 0.25 ? '#a8fff0' : at < wide * 0.3 ? '#4fc8c0' : '#2a8490';
  }
});
