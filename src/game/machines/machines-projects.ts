/* More machines, by the same rules as machines.ts. */
import { feeder } from '../art/freight.ts';
import { basketBall } from '../art/basketball.ts';
import { drawMouth, drawStrips, pushed, type Mouth } from '../art/strips.ts';
import {
  answer,
  backboard,
  beltFrame,
  block,
  bracket,
  brassName,
  camRail,
  cheese,
  cones,
  crown,
  drumCurve,
  drumFace,
  easel,
  easelClip,
  emitter,
  errorPole,
  errorScreen,
  evalScreens,
  flange,
  funnel,
  furnace,
  haze,
  hood,
  hoopStand,
  hubStand,
  inboxPole,
  inboxes,
  ingots,
  links,
  lintel,
  log,
  marks,
  menuPole,
  menuScreen,
  meter,
  portal,
  projector,
  rail,
  reader,
  rig,
  slate,
  speaker,
  stem,
  tile,
  track,
  trolley,
  workbench,
} from '../art/art-rooms.ts';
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
  moved,
  span,
  panel,
  roller,
} from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { drawCannon } from '../art/props.ts';
import type { MachineState } from '../world/types.ts';

const TAU = Math.PI * 2;
/** Bounces a little as it settles: 0 to 1. */
const land = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return 1 - Math.abs(Math.cos(c * Math.PI * 2.5)) * (1 - c) ** 2;
};

/* --- Lodestone: blocks fall out of a dropper and add up to a world. ------ */

const cube = (top: string, light: string, dark: string, speck: string) =>
  art(18, 19, 9, 14, (p) => {
    // A cube seen from above a corner: two wide pixels for every one down.
    for (let i = 0; i < 9; i++) {
      const h = i < 5 ? i : 8 - i;
      p.rect(9 - h * 2 - 1, i, h * 4 + 2, 1, top);
    }
    for (let x = 0; x < 8; x++) {
      const y = 5 + Math.floor(x / 2);
      p.rect(1 + x, y, 1, 10, light);
      p.rect(16 - x, y, 1, 10, dark);
    }
    p.rect(1, 5, 1, 1, top);
    p.rect(16, 5, 1, 1, top);
    for (const [x, y] of [
      [3, 9],
      [6, 13],
      [12, 11],
      [15, 8],
      [8, 3],
      [11, 5],
    ])
      p.rect(x, y, 2, 1, speck);
  });
const blocks = {
  s: cube('#a8a8b0', '#8a8a94', '#6a6a74', '#5a5a64'),
  d: cube('#a06e48', '#8a5a38', '#6e452a', '#5a3820'),
  g: cube('#7ac04a', '#8a5a38', '#6e452a', '#5a9a38'),
  w: cube('#6ab4f0', '#4a8ad8', '#3a70b8', '#a0dcff'),
  o: cube('#a8a8b0', '#8a8a94', '#6a6a74', '#62d9e2'),
  l: cube('#4a8a3a', '#3c7430', '#2c5a24', '#6aac4a'),
  t: cube('#c09a60', '#7a5634', '#5c3f26', '#4a3220'),
};
/** Bottom layer first, each from the back corner to the front one. */
const chunk: [number, number, number, keyof typeof blocks][] = [];
{
  const layers = [
    ['ssos', 'soss', 'ssss', 'osso'],
    ['dddd', 'dddw', 'ddww', 'dwww'],
    ['gggg', 'ggg.', 'gg..', 'g...'],
    ['.t..', '....', '....', '....'],
    ['lll.', 'lll.', '....', '....'],
    ['.l..', '....', '....', '....'],
  ];
  layers.forEach((layer, z) =>
    layer.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c !== '.') chunk.push([x, y, z, c as keyof typeof blocks]);
      })
    )
  );
}
const sheep = figure(
  [
    '.wwwwww....',
    'wwwwwwwwkk.',
    'wwwwwwwwsks',
    'wwwwwwwwsss',
    '.wwwwwww...',
    '.k.k.k.k...',
  ],
  { w: '#f4f0ea', k: '#4a4048', s: '#d8b8a0' }
);

/** A dropper, stone by stone, with a face as they have. */
const dropper = art(34, 26, 17, 6, (p) => {
  p.rect(0, 0, 34, 26, K);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 11; x++) {
      const v = hash(x, y, 12);
      const edge = x < 1 || y < 1 || x > 9 || y > 6;
      p.rect(
        1 + x * 3,
        1 + y * 3,
        Math.min(3, 32 - x * 3),
        3,
        edge
          ? ['#5c5c66', '#6a6a74', '#767680'][Math.floor(v * 3)]
          : ['#84848e', '#92929c', '#a2a2ac'][Math.floor(v * 3)]
      );
    }
  p.rect(1, 1, 32, 1, '#c6c6cc');
  for (const x of [8, 21]) {
    p.rect(x, 6, 5, 4, '#3c3c46');
    p.rect(x, 9, 5, 1, '#c6c6cc');
  }
  p.rect(9, 12, 16, 10, '#3c3c46');
  p.rect(9, 21, 16, 1, '#c6c6cc');
});
export function minecraft(p: Pen, s: MachineState) {
  const u = moved(s, 0.085, 1, 1) % 1;
  // Falls into place, stays a while, then sinks into the table.
  const n = (u / 0.62) * chunk.length;
  const sink = span(u, 0.88, 0.99) * 92;
  // Dropper on its frame.
  for (const x of [-43, 43]) stem(p, x, -18);
  inside(p, -48, -120, 96, 101, () => {
    // Out of the dropper in the middle, and sideways on the way down.
    const drop = (x: number, y: number, age: number): [number, number] => [
      x * ease(age),
      -116 + (y + 116) * land(age / 5),
    ];
    chunk.forEach(([x, y, z, c], i) => {
      if (i > n) return;
      const by = -40 + (x + y) * 4 - z * 9;
      const [dx, dy] = drop((x - y) * 8, by, n - i);
      blocks[c](p, dx, dy + sink);
    });
    // Somebody comes to live on the grass.
    const age = n - chunk.length - 1;
    if (age > 0) {
      const [dx, dy] = drop(-16, -59, age);
      const walks = span(age, 5, 7);
      const hop = Math.abs(Math.sin(s.t * 5)) * 2 * walks;
      const walk = Math.sin(s.t * 0.9) * 5 * walks;
      p.sprite(sheep(), dx + walk, dy - hop + sink, {
        flip: walks > 0 && Math.cos(s.t * 0.9) < 0,
      });
    }
  });
  lintel(p, 0, -126);
  // It opens its mouth for every block, and gives a jolt.
  const spit = n < chunk.length ? Math.max(0, 1 - (n % 1) * 3) : 0;
  dropper(p, 0, -121 - spit * 2);
  p.rect(-6, -114 - spit * 2, 12, 4 + spit * 3, '#17111f');
  // The table it stands on, and the bytes that come in at its side.
  workbench(p, 0, 0);
  reader(p, -87, 0);
  inside(p, -109, -39, 40, 22, () => {
    const off = moved(s, 9, 40);
    for (let i = 0; i < 4; i++)
      p.text(
        ['1f 8b', '08 00', 'c0 de', 'ff 0a'][i],
        -105,
        -39 + ((i * 10 + off) % 40) - 10,
        '#7ae08a'
      );
  });
  for (let i = 0; i < 4; i++)
    p.rect(
      -105 + i * 9,
      -11,
      5,
      3,
      blink(s.t + i * 0.3, 1.5) ? '#ffc93d' : '#3c3f4c'
    );
  // Furnace, for warmth.
  furnace(p, 83, 0);
  flames[Math.floor(s.t * 9) % 4](p, 83, -4, 0, 1.1);
  for (let i = 0; i < 4; i++) p.rect(76 + i * 4, -7, 2, 3, '#565a69');
  lever(p, 110, s);
}

/* --- Fire, for whoever needs it. ----------------------------------------- */

const flames = (
  [
    [
      '......r.......',
      '...r..rr......',
      '...rr.ror..r..',
      '..rorrroor.rr.',
      '..roorrooorror',
      '.rooyoooyoooor',
      '.royyyoyyyooor',
      'rooywyyywyyoor',
      'royywwywwwyyor',
      'rooywwwwwwyoor',
    ],
    [
      '.........r....',
      '....r...rr....',
      '.r..rr..ror...',
      '.rr.rorrroor..',
      '.rorroorroorr.',
      'rooooyooyyooor',
      'rooyyyooyyyoor',
      'royywyyywyyyor',
      'royywwywwwyyor',
      'rooywwwwwwyoor',
    ],
    [
      '..r......r....',
      '..rr..r..r....',
      '..ror.rr.rr...',
      '.rroorrorror..',
      '.roooroooroor.',
      'rooyooooyyooor',
      'royyyoyoyyyoor',
      'royywyyyywyyor',
      'royywwywwwyyor',
      'rooywwwwwwyoor',
    ],
    [
      '.....r........',
      '.r...rr...r...',
      '.rr..ror..rr..',
      '.rorroor.rror.',
      'rroorooorroor.',
      'rooyoyyooyooor',
      'royyyyyooyyyor',
      'rooywyyyywyyor',
      'royywwywwwyyor',
      'rooywwwwwwyoor',
    ],
  ] as const
).map((rows) =>
  art(14, 10, 7, 10, (p) =>
    rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        const color = {
          r: '#c8402c',
          o: '#f07f2e',
          y: '#ffc93d',
          w: '#fff4b0',
        }[c];
        if (color) p.rect(x, y, 1, 1, color);
      })
    )
  )
);

/* --- crave: whatever you like rises out of the pot. ----------------------- */

const pot = art(112, 74, 56, 74, (p) => {
  // Legs behind the belly.
  for (const [x, w] of [
    [14, -4],
    [92, 4],
  ]) {
    p.poly(
      [
        [x, 50],
        [x + 9, 50],
        [x + 7 + w, 74],
        [x + 1 + w, 74],
      ],
      K
    );
    p.poly(
      [
        [x + 1, 50],
        [x + 7, 50],
        [x + 5 + w, 73],
        [x + 2 + w, 73],
      ],
      '#3a3546'
    );
  }
  // A round belly, darker towards the lower right.
  p.ellipse(56, 32, 53, 34, K);
  for (const [dx, dy, rx, ry, c] of [
    [0, 0, 52, 33, '#2f2b3a'],
    [-2, -2, 48, 30, '#403b4e'],
    [-6, -4, 41, 25, '#544e64'],
    [-14, -7, 27, 16, '#6a647c'],
    [-22, -9, 11, 8, '#8a849c'],
  ] as const)
    p.ellipse(56 + dx, 32 + dy, rx, ry, c);
  p.rect(25, 23, 6, 3, '#c4bece');
  p.rect(23, 27, 3, 6, '#c4bece');
  // Open at the top, down to the front of the rim.
  for (let x = -49; x < 49; x++)
    p.g.clearRect(
      56 + x,
      0,
      1,
      10 + Math.round(8 * Math.sqrt(1 - ((x + 0.5) / 49.5) ** 2))
    );
  // A heart hammered into it.
  ['.hh.hh.', 'hhhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'].forEach(
    (row, y) =>
      [...row].forEach(
        (c, x) => c === 'h' && p.rect(60 + x * 2, 30 + y * 2, 2, 2, '#c84a5c')
      )
  );
  // Glow of the fire from below.
  for (let x = -34; x < 34; x++)
    if (x % 3)
      p.rect(
        56 + x,
        32 + 32 * Math.sqrt(1 - (x / 53) ** 2) - 2,
        1,
        2,
        '#a8543a'
      );
  // Handles.
  for (const x of [0, 104]) {
    p.box(x, 16, 8, 14, '#5a5468', K, '#8a849c');
    p.rect(x + 3, 20, 2, 6, K);
  }
});
const rimBack = art(100, 20, 50, 10, (p) => {
  p.ellipse(50, 10, 49, 9, K);
  p.ellipse(50, 10, 48, 8, '#6a647c');
  p.ellipse(50, 10, 43, 6, '#8a3a2c');
  p.ellipse(50, 11, 41, 5, '#e07a4a');
  p.ellipse(44, 11, 26, 3, '#f09a62');
});
const rimFront = art(100, 22, 50, 10, (p) => {
  for (let x = -48; x < 48; x++) {
    const dip = Math.round(8 * Math.sqrt(1 - ((x + 0.5) / 49) ** 2));
    p.rect(50 + x, 8 + dip, 1, 7, K);
    p.rect(50 + x, 9 + dip, 1, 5, x > 20 ? '#544e64' : '#6a647c');
    p.rect(50 + x, 9 + dip, 1, 1, '#c4bece');
  }
});
const card = art(30, 34, 15, 17, (p) => {
  p.box(0, 0, 30, 34, CREAM, K, '#ffffff', '#d8c4a8');
  p.rect(3, 3, 24, 13, '#f0c8a0');
  for (let i = 0; i < 4; i++)
    p.rect(4, 19 + i * 3, [22, 7, 5, 7][i], 1, '#c89a88');
});
const dishes = [
  figure(
    [
      '...ooooo...',
      '..obboboo..',
      '.ggrgggrgg.',
      'wwwwwwwwwww',
      '.wwwwwwwww.',
      '...wwwww...',
    ],
    { o: '#f0a050', b: '#c8702c', g: '#5ea84a', r: '#e0503c', w: '#7ab4d8' }
  ),
  figure(
    [
      '..bbbbbbb..',
      '.bbbwbbwbb.',
      'ggrggggrggg',
      '.mmmmmmmmm.',
      '.yyyyyyyyy.',
      '..bbbbbbb..',
    ],
    {
      b: '#dc9a4c',
      w: CREAM,
      g: '#5ea84a',
      r: '#e0503c',
      m: '#6b3a28',
      y: '#ffc93d',
    }
  ),
  figure(
    [
      '.....p.....',
      '..pppppppp.',
      '.pwpwpwpwpw',
      '.cccccccccc',
      '.ccrccccrcc',
      '.cccccccccc',
    ],
    { p: '#ff9ac0', w: '#ffffff', c: '#8a5638', r: '#e0503c' }
  ),
];

export function crave(p: Pen, s: MachineState) {
  // The cards leave through a hood.
  hood(p, 0, 0);

  // The fire: a heap of logs with flames behind and in front.
  const f = Math.floor(s.t * 9);
  for (const [x, k, z] of [
    [-22, 0, 1.5],
    [22, 2, 1.5],
    [0, 1, 1.8],
  ])
    flames[(f + k) % 4](p, x, -4, 0, k === 2 ? -z : z, z);

  rimBack(p, 0, -66);
  // Bubbles on the soup.
  for (let i = 0; i < 5; i++) {
    const v = (s.t * 0.8 + i * 0.37) % 1;
    const x = Math.sin(i * 9.1) * 33;
    if (v < 0.85) p.ellipse(x, -65, 1 + v * 4, 1 + v * 2, '#ffc08a');
    else p.ellipse(x, -65, 6, 2, '#c8603a');
  }
  // One card after another: out of the soup, a turn in the light, up the hood.
  const loop = moved(s, 0.24, 3, 1);
  for (const back of [0, 1]) {
    const n = Math.floor(loop) - back;
    const u = ((loop % 1) + back) / 1.35;
    if (u > 1) continue;
    const rise = span(u, 0, 0.36) * 38 + span(u, 0.66, 1) * 62;
    const tilt = Math.sin(u * 9) * 0.09 * (1 - span(u, 0.6, 0.8));
    const big = 1 - span(u, 0.7, 0.95) * 0.45;
    const y = -46 - rise;
    // It leaves a ring in the soup for as long as it is in it.
    const wet = y > -84 && rise > 1;
    if (wet) p.ellipse(0, -64, 23, 4, '#ffc08a');
    if (wet) p.ellipse(0, -64, 20, 3, '#c8603a');
    inside(p, -60, -101, 120, 37, () => {
      p.g.save();
      p.g.translate(Math.sin(u * 5) * 4 * (1 - u), p.snap(y));
      p.g.rotate(tilt);
      p.g.scale(big, big);
      card(p, 0, 0);
      p.sprite(dishes[((n % 3) + 3) % 3](), 0, -1);
      p.text(['.98', '.94', '.91'][((n % 3) + 3) % 3], 12, 5, '#c84a5c', {
        align: 'right',
      });
      p.g.restore();
    });
  }
  pot(p, 0, -2);
  rimFront(p, 0, -66);
  for (const [x, y, w] of [
    [-34, -6, 30],
    [6, -6, 30],
    [-16, -10, 32],
  ]) {
    log(p, x, y, 0, w / 32, 1);
  }
  for (const [x, k] of [
    [-34, 3],
    [34, 1],
  ])
    flames[(f + k) % 4](p, x, 0, 0, k === 1 ? -0.9 : 0.9, 0.9);

  // Tasting table: every heart makes the next card fit better.
  block(p, 88, 0);
  cheese(p, 104, -39);
  const taste = (loop + 0.4) % 1;
  const chew = Math.abs(Math.sin(s.t * 8)) * (taste < 0.5 ? 1.5 : 0);
  p.sprite(mouse(), 85, -38 + chew);
  if (taste < 0.6) {
    const v = taste / 0.6;
    heart(
      p,
      85 + Math.sin(v * 7) * 4,
      -62 - v * 22,
      0,
      land(v * 3) * (1 - span(v, 0.75, 1))
    );
  }
  lever(p, -84, s);
}
const mouse = figure(
  [
    '.pp......pp.',
    'pPPp....pPPp',
    'pPPpgggggPPp',
    '.ppggggggpp.',
    '..gkggggkg..',
    '..ggggggggg.',
    '..gggppggg..',
    '...gggggg...',
    '..rrrrrrrr..',
    '.gggrrrrggg.',
    '.gwwggggwwg.',
    '..gwwwwwwg..',
    '..gggggggg..',
  ],
  { g: '#a89aa8', p: '#c0b2c0', P: '#ffb0c8', k: K, w: '#e8e0e8', r: '#c84a5c' }
);
const heart = art(11, 10, 5.5, 9, (p) => {
  [
    '.kk...kk.',
    'krrk.krrk',
    'krwrkrrrk',
    'krrrrrrrk',
    '.krrrrrk.',
    '..krrrk..',
    '...krk...',
    '....k....',
  ].forEach((row, y) =>
    [...row].forEach((c, x) => {
      const color = { k: K, r: '#f0506c', w: '#ffffff' }[c];
      if (color) p.rect(1 + x, 1 + y, 1, 1, color);
    })
  );
});

/* --- grill: a dish comes out of the oven, the camera names what is in it. - */

const plate = (rows: readonly string[]) => ({
  rows: rows.length,
  art: figure(rows, {
    c: '#dc9a4c',
    C: '#a86428',
    y: '#ffd35c',
    Y: '#f0b030',
    r: '#d8402c',
    R: '#a02c20',
    g: '#4fa83e',
    G: '#2f7a2c',
    w: '#fff8ec',
    W: '#d0c4b4',
    b: '#6b3a28',
    k: '#2a1a18',
    s: '#ff9a6a',
    n: '#f4e0a0',
    d: '#7ab4d8',
    D: '#4a80a8',
  }),
});
/** What is found: its name, how sure, and the pixel of the dish it is at. */
const meals = [
  {
    ...plate([
      '.........cccccccccccccccc.........',
      '.....ccccyyyyyyyyyyyyyyyycccc.....',
      '...ccyyyrrryyyyggyyyyyrrryyyycc...',
      '..cyyyyrrRrryyggyyyrryrRrryyyyyc..',
      '..cyggyyrrryyyyyyyrrRryyyyyggyyc..',
      '..cyyggyyyyyrrryyyyrryyyyyyyggyc..',
      '..CcyyyyyyyrrRrryyyyyyyrrryyyycC..',
      '...CccyyyyyyrrryyyggyyrrRryyccC...',
      '.....CCccccyyyyyyyyyyyccccccCC....',
      '........CCCCcccccccccCCCCC........',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      '...WWWWWWWWWWWWWWWWWWWWWWWWWWWW...',
    ]),
    found: [
      ['tomato', 0.98, 8, 3],
      ['cheese', 0.97, 15, 5],
      ['basil', 0.91, 28, 4],
    ],
  },
  {
    ...plate([
      '...........cccccccccccc...........',
      '........ccccwcccccwcccccc.........',
      '.......cccwcccwcccccwccccc........',
      '......cccccccccccccccccccccc......',
      '......CCCCCCCCCCCCCCCCCCCCCC......',
      '.....gggGgggggGgggggGgggggGgg.....',
      '......rrrrrrrrRrrrrrrrrRrrr.......',
      '......yyyyyyyyyyyyyyyyyyyyyy......',
      '......bbbbbybbbbbbybbbbbbybb......',
      '......bbbbbbbbbbbbbbbbbbbbbb......',
      '......cccccccccccccccccccccc......',
      '.......CCCCCCCCCCCCCCCCCCCC.......',
      'WwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwW',
      '...WWWWWWWWWWWWWWWWWWWWWWWWWWWW...',
    ]),
    found: [
      ['bread', 0.99, 17, 2],
      ['lettuce', 0.95, 9, 5],
      ['beef', 0.93, 23, 8],
    ],
  },
  {
    ...plate([
      '..............wwww................',
      '....GG......wwwwwwww....kkkk......',
      '...GggG...wwwyyyywww...kkkkkk.....',
      '..nnggnnnnnwyyYYyywnnnnnkkkkkk....',
      '.dnnnnbbbnnwwyyywwnnbbbnnkkkkknd..',
      '.ddnnbsssbnnnwwnnnnbsssbnnnnnndd..',
      '.dDddnnbbnnnnnnnnnnnbbnnnnnnddDd..',
      '..dDDdddddddddddddddddddddddDDd...',
      '...dDwwDDwwDDwwDDwwDDwwDDwwDDd....',
      '....dDDDDDDDDDDDDDDDDDDDDDDDd.....',
      '......dDDDDDDDDDDDDDDDDDDDd.......',
      '.........dddddddddddddd...........',
    ]),
    found: [
      ['egg', 0.98, 15, 3],
      ['nori', 0.94, 26, 3],
      ['pork', 0.9, 7, 6],
    ],
  },
] as const;

/** A camera that looks straight down: its body, and the lens that comes out. */
const camera = art(48, 22, 24, 1, (p) => {
  p.box(14, 0, 20, 5, '#5a5468', K, '#a8a2bc');
  panel(p, 3, 3, 42, 18, ['#1e1a28', '#3a3448', '#8d87a0'], false);
  p.rect(5, 14, 38, 3, '#e2574a');
  p.rect(5, 14, 38, 1, '#ff9a8a');
  // The screen at the back, and a grip on either side.
  p.box(15, 6, 18, 8, '#122420', K);
  p.rect(17, 8, 6, 1, '#5ec26a');
  p.rect(17, 10, 10, 1, '#5ec26a');
  p.rect(36, 6, 4, 2, '#ffc93d');
  for (const x of [0, 44]) p.box(x, 7, 4, 10, '#5a5468', K, '#a8a2bc');
});
const lens = art(34, 19, 17, 0, (p) => {
  p.box(5, 0, 24, 12, '#4a4458', K);
  for (let x = 6; x < 28; x += 2) p.rect(x, 3, 1, 5, '#241d33');
  p.rect(6, 1, 22, 1, '#8d87a0');
  p.box(2, 9, 30, 6, '#8d93a6', K, '#e8ecf4', '#5a6078');
  // The glass bulges out below.
  p.ellipse(17, 14, 12, 4, K);
  p.ellipse(17, 14, 11, 3, '#1c5a80');
  p.ellipse(14, 14, 6, 2, '#5ab8e0');
  p.rect(10, 14, 3, 1, '#e0f8ff');
});
/** A dome of brick with a round chimney; the mouth is left dark. */
const oven = art(68, 96, 34, 96, (p) => {
  // The flue first, with a cap to keep the rain out.
  p.round(24, 8, 20, 34, 3, K);
  p.round(25, 9, 18, 32, 2, '#6e2c26');
  p.round(25, 9, 14, 32, 2, '#94423a');
  for (let k = 0; k < 5; k++)
    p.rect(26 + (k % 2) * 6, 15 + k * 6, 8, 1, '#5a201c');
  p.round(20, 3, 28, 7, 3, K);
  p.round(21, 4, 26, 5, 2, '#b85c48');
  p.rect(24, 4, 18, 1, '#e89a7c');
  for (let y = 0; y < 66; y++) {
    const half =
      y < 34 ? Math.round(30 * Math.sqrt(1 - ((34 - y) / 35) ** 2)) : 30;
    const row = Math.floor(y / 6);
    for (let x = -half; x < half; x++) {
      const edge = x === -half || x === half - 1 || y === 0;
      const joint = y % 6 === 0 || (x + 60 + (row % 2) * 6) % 12 === 0;
      const v = hash(Math.floor((x + 60 + (row % 2) * 6) / 12), row, 3);
      const lit = x / 30 + y / 90 < -0.42;
      p.rect(
        34 + x,
        30 + y,
        1,
        1,
        edge
          ? K
          : joint
            ? '#6e2c26'
            : x > half - 8
              ? '#8a3a30'
              : lit
                ? '#e08a68'
                : v > 0.66
                  ? '#bc5a46'
                  : '#a84a3c'
      );
    }
  }
  // Stones around the mouth, and the mouth.
  for (let y = -21; y < 22; y++)
    for (let x = -23; x < 23; x++) {
      const [a, b] = [x + 0.5, y + 0.5];
      const d = b < 0 ? Math.hypot(a, b * 1.08) : Math.abs(a);
      if (d > 23) continue;
      const stone = Math.floor((b < 0 ? Math.atan2(b, a) * 3.6 : b / 7) + 40);
      const c =
        d > 22 || (d < 18 && d > 17)
          ? K
          : d < 17
            ? '#3c1210'
            : hash(stone, a < 0 && b >= 0 ? 1 : 2) > 0.5
              ? '#c8a888'
              : '#a88868';
      p.rect(34 + x, 60 + y, 1, 1, c);
    }
  p.round(6, 76, 56, 5, 2, K);
  p.round(7, 77, 54, 3, 1, '#c8a888');
  p.rect(9, 77, 48, 1, '#ecd4b8');
  p.round(1, 90, 66, 6, 2, K);
  p.round(2, 91, 64, 4, 1, '#6e2c26');
});
/** Where dishes are picked up: a rounded counter with doors and a marble top. */
const counter = art(56, 44, 28, 44, (p) => {
  p.round(3, 6, 50, 38, 4, K);
  p.round(4, 7, 48, 36, 3, '#5a5f6c');
  p.round(4, 7, 45, 34, 3, '#8a8f9c');
  for (const x of [8, 29]) {
    p.round(x, 13, 19, 25, 4, '#5a5f6c');
    p.round(x + 1, 14, 17, 23, 3, '#a4a9b6');
    p.round(x + 3, 16, 13, 19, 2, '#7a7f8c');
    p.rect(x + 4, 16, 9, 1, '#d0d4dc');
  }
  for (const x of [25, 30]) p.round(x, 22, 2, 8, 1, '#ffc93d');
  p.round(0, 2, 56, 7, 3, K);
  p.round(1, 3, 54, 5, 2, '#f0e6d8');
  p.rect(3, 6, 50, 1, '#c0b4a4');
  for (const [x, w] of [
    [8, 6],
    [24, 9],
    [43, 5],
  ])
    p.rect(x, 4 + (x % 2), w, 1, '#d0c4b4');
});
export const bell = art(18, 16, 9, 15, (p) => {
  p.round(7, 0, 4, 4, 1, K);
  p.rect(8, 1, 2, 2, '#ffe08a');
  for (let k = 0; k < 11; k++) {
    const half = Math.round(8 * Math.sqrt(1 - ((10.5 - k) / 11.5) ** 2));
    p.rect(9 - half, 3 + k, half * 2, 1, K);
    if (!k) continue;
    p.rect(10 - half, 3 + k, half * 2 - 2, 1, '#ffc93d');
    p.rect(
      9 + Math.round(half * 0.4),
      3 + k,
      Math.max(1, Math.round(half * 0.5)),
      1,
      '#d98a1f'
    );
    if (k > 1 && k < 9) p.rect(11 - half, 3 + k, 2, 1, '#fff4b0');
  }
});
export function grill(p: Pen, s: MachineState) {
  const loop = moved(s, 0.13, 3, 1);
  const n = Math.floor(loop) % 3;
  const u = loop % 1;
  const meal = meals[n];
  // From behind the bricks of the oven to behind the pass.
  const x = -150 + span(u, 0, 0.24) * 150 + span(u, 0.82, 1) * 102;
  // The oven on the left, brick with a mouth of fire.
  oven(p, -93, 0);
  // The belt, and the dish on it.
  p.box(-70, -22, 142, 9, '#3a3248', K, '#8d93a6');
  inside(p, -69, -20, 140, 6, () => {
    for (let i = -1; i < 14; i++)
      p.rect(
        -69 + ((((i * 12 + x) % 156) + 156) % 156) - 8,
        -18,
        5,
        2,
        '#8d93a6'
      );
  });
  for (const lx of [-54, 0, 56])
    column(p, lx, -14, 14, ['#332e3c', '#4a4452', '#8d87a0'], 7);
  // The fire is at the back; what is baked stands in front of its middle.
  const f = Math.floor(s.t * 9);
  flames[f % 4](p, -101, -21, 0, 1.2);
  flames[(f + 2) % 4](p, -85, -21, 0, -1.2, 1.2);
  inside(p, -111, -90, 182, 90, () => p.sprite(meal.art(), x, -22));
  flames[(f + 1) % 4](p, -103, -20, 0, 0.7);
  flames[(f + 3) % 4](p, -91, -20, 0, -0.7, 0.6);
  flames[f % 4](p, -80, -20, 0, 0.7);
  // The camera comes down on its arm, zooms in, flashes with a jolt, and finds
  // one thing after another.
  const lean = span(u, 0.2, 0.28) - span(u, 0.74, 0.84);
  const zoom = span(u, 0.27, 0.32) - span(u, 0.72, 0.78);
  const jolt =
    u > 0.33 && u < 0.4 ? Math.sin(((u - 0.33) / 0.07) * Math.PI) * 2 : 0;
  const cy = -116 + lean * 13 - jolt;
  camRail(p, 0, -127);
  for (const [w, c, d] of [
    [10, '#6a6480', '#a8a2bc'],
    [6, '#a8adbe', '#e8ecf4'],
  ] as const) {
    p.box(-w / 2, -124, w, w > 8 ? 7 : cy + 126, c, K);
    p.rect(-w / 2 + 1, -123, 1, w > 8 ? 5 : cy + 124, d);
  }
  lens(p, 0, cy + 15 + zoom * 5);
  camera(p, 0, cy);
  p.rect(-15, cy + 6, 3, 3, u > 0.27 && u < 0.74 ? '#ff4a3c' : '#6a2a28');
  if (u > 0.27 && u < 0.74) p.rect(-15, cy + 6, 1, 1, '#ffd0c8');
  const flash = u > 0.33 && u < 0.42 ? 1 - (u - 0.33) / 0.09 : 0;
  if (flash) {
    p.g.save();
    p.g.globalAlpha = flash * 0.75;
    p.poly(
      [
        [-8, cy + 32],
        [8, cy + 32],
        [36, -24],
        [-36, -24],
      ],
      '#ffffff'
    );
    p.g.restore();
  }
  menuPole(p, 77, -40);
  menuScreen(p, 38, -122);
  // The list scrolls off once the dish is served, and the next one is awaited.
  const clear = span(u, 0.9, 0.99) * 54;
  meal.found.forEach(([name, sure, col, row], i) => {
    const v = span(u, 0.44 + i * 0.09, 0.5 + i * 0.09);
    if (!v) return;
    const c = ['#ff9a6a', '#ffd35c', '#8fe06a'][i];
    if (u < 0.82) {
      // A frame that closes in on it.
      const r = 6 + (1 - v) * 12;
      const [bx, by] = [x + col - 16.5, -22 - meal.rows + row];
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        p.rect(bx + a * r - (a > 0 ? 3 : 0), by + b * r, 4, 1, c);
        p.rect(bx + a * r, by + b * r - (b > 0 ? 3 : 0), 1, 4, c);
      }
    }
    inside(p, 43, -117, 68, 52, () => {
      const y = -117 + i * 17 - clear;
      p.text(name, 45, y, c);
      p.text(sure.toFixed(2), 109, y, '#d8f0e0', { align: 'right' });
      p.rect(46, y + 11, 62, 2, '#24443c');
      p.rect(46, y + 11, 62 * sure * v, 2, c);
    });
  });
  // Until it knows more, a line goes up and down the screen.
  if (u < 0.44 || clear)
    inside(p, 43, -117, 68, 52, () => {
      const y = u < 0.44 ? 0 : 54 - clear;
      const line = -92 + Math.sin(s.t * 3) * 22 + y;
      p.rect(43, line - 2, 68, 5, '#18342c');
      p.rect(43, line, 68, 1, '#2c5a4c');
      p.text('?', 77, -98 + y, '#5a9a86', { align: 'center' });
    });
  // The pass at the other end, with a bell.
  counter(p, 93, 0);
  const ding = u > 0.95 ? (u - 0.95) * 20 : u < 0.04 ? 1 + u * 25 : 0;
  const shake = ding ? Math.sin(s.t * 50) * (1 - ding / 2) * 1.5 : 0;
  bell(p, 93 + shake, -42);
  p.round(83, -44, 20, 4, 1, K);
  p.rect(84, -43, 18, 1, '#d98a1f');
  if (ding)
    for (const side of [-1, 1])
      for (let i = 0; i < 2; i++)
        p.rect(92 + side * (10 + ding * 2 + i), -50 - i * 3, 2, 3, '#ffc93d');
  lever(p, -28, s);
}

/* --- miner: the reels spin until they start with enough zeros. ------------ */

const HEX = '0123456789abcdef';
const pick = art(30, 30, 25, 25, (p) => {
  for (let i = 0; i < 20; i++) {
    p.rect(7 + i, 7 + i, 4, 3, K);
  }
  for (let i = 0; i < 20; i++)
    p.rect(8 + i, 8 + i, 2, 1, i % 3 ? '#a9713f' : '#dba566');
  const head: [number, number][] = [
    [0, 13],
    [1, 10],
    [2, 7],
    [4, 5],
    [6, 3],
    [9, 1],
    [12, 0],
  ];
  for (const [x, y] of head) p.rect(x, y, 5, 5, K);
  for (const [x, y] of head) p.rect(x + 1, y + 1, 3, 3, '#a8adb8');
  for (const [x, y] of head) p.rect(x + 1, y + 1, 1, 1, '#f0f4ff');
});
const coin = figure(
  [
    '..yyyy..',
    '.yYYYYo.',
    'yYbbbYYo',
    'yYbYYbYo',
    'yYbbbYYo',
    'yYbYYbYo',
    'yYbbbYYo',
    '.oYYYYo.',
    '..oooo..',
  ],
  { y: '#fff0a0', Y: '#ffc93d', o: '#c8801c', b: '#94601a' }
);

/** How far in from the outside the rock reaches, `y` pixels from its top. */
const face = (y: number) => {
  const rough = Math.round(Math.sin(y / 9) * 1.5 + hash(0, y >> 2) * 2);
  // Slim where the pick works, and with a foot wide enough to tunnel through.
  return y < 74 ? 20 + rough : Math.max(5, 20 - (y - 74) * 3) + (rough >> 1);
};
const ore = art(50, 114, 32, 114, (p) => {
  for (let y = 0; y < 114; y++) {
    const from = face(y);
    const to =
      (y < 74 ? 46 : Math.min(50, 46 + ((y - 74) >> 1))) -
      Math.round(hash(1, y >> 3) * 2) -
      (y < 6 ? 6 - y : 0);
    p.rect(from, y, to - from, 1, K);
    p.rect(from + 1, y, to - from - 2, 1, '#6a5a50');
    p.rect(from + 1, y, 2, 1, '#94806e');
    p.rect(to - 7 + (y % 2), y, 6 - (y % 2), 1, '#584a42');
    if (y > 74 && y < 80) p.rect(from + 1, y, 6, 1, '#94806e');
  }
  // Cracks, and gold between them.
  for (let i = 0; i < 24; i++) {
    const y = 5 + i * 4.5;
    const x = face(Math.round(y)) + 5 + hash(i, 2) * (y > 80 ? 26 : 13);
    const gold = i % 3 === 0;
    p.rect(x, y, 4, gold ? 3 : 2, gold ? '#c8801c' : '#4e4038');
    p.rect(x, y, gold ? 3 : 2, gold ? 2 : 1, gold ? '#ffc93d' : '#80705f');
    if (gold) p.rect(x, y, 1, 1, '#fff0a8');
  }
  p.rect(5, 113, 44, 1, K);
});
/** Where reel `i` stands: spins, stops, and gets going again without a jump. */
function reel(i: number, u: number, n: number) {
  const speed = 62;
  const stop = 0.28 + i * 0.065;
  const target = (k: number) => (i < 4 ? 0 : 3 + ((k * 7 + i * 5) % 12));
  if (u < 0.9) return target(n) + Math.max(0, stop - u) * speed;
  const v = (u - 0.9) * 10;
  const next = target(n + 1) + stop * speed;
  const far = ((((target(n) - next - 6) % 16) + 16) % 16) + 6;
  return target(n) - far * v * v * (3 - 2 * v) - speed * 0.1 * v * v * (v - 1);
}

export function miner(p: Pen, s: MachineState) {
  const loop = moved(s, 0.11, 1, 2);
  const u = loop % 1;
  const n = Math.floor(loop);
  const found = u > 0.62;
  const step = span(u, 0.72, 0.88);
  // The chain comes out of one rock and goes into the other; every find
  // pushes it along by one.
  inside(p, -112, -34, 224, 34, () => {
    for (let i = -1; i < 5; i++) {
      const x = 66 - i * 44 - step * 44;
      links(p, x - 22, -20);
      // Still hot when it is new.
      const heat = i < 0 || (!i && u < 0.06) ? 2 : !i && u < 0.12 ? 1 : 0;
      ingots[heat](p, x, -4);
      p.text(String((n - i + 940) % 1000), x, -25, '#5a3010', {
        align: 'center',
      });
    }
  });
  track(p, 0, 0);
  // What was inside the rock flies out of it and into the funnel on top.
  if (u > 0.62 && u < 0.82) {
    const v = (u - 0.62) / 0.2;
    for (const side of [-1, 1])
      p.sprite(
        coin(),
        side * 106 * (1 - v),
        -63 - 37 * v - Math.sin(v * Math.PI) * 42
      );
  }
  // The machine over it.
  funnel(p, 0, -112);
  rig(p, 0, -34);
  if (found)
    p.text('block found!', 0, -106, blink(s.t, 3) ? '#fff4b0' : '#ffb04a', {
      align: 'center',
    });
  else {
    p.text('nonce', -35, -106, '#c07a34');
    const nonce = Math.floor(s.t * 9127) % 1000000;
    p.text(String(nonce).padStart(6, '0'), 0, -106, '#ffb04a');
  }
  for (let i = 0; i < 6; i++) {
    const x = -55 + i * 19;
    drumFace(p, x, -86);
    const at = ((reel(i, u, n) % 16) + 16) % 16;
    inside(p, x, -86, 17, 32, () => {
      for (const d of [0, 1]) {
        const c = Math.floor(at) + d;
        const zero = i < 4 && u > 0.28 + i * 0.065 && u < 0.9;
        p.head(
          HEX[c % 16],
          x + 9,
          -75 + (d - (at % 1)) * 26,
          zero ? '#e07a18' : K,
          { align: 'center' }
        );
      }
    });
    drumCurve(p, x, -86);
  }
  const full = found ? 1 - span(u, 0.9, 1) : u / 0.62;
  for (let i = 0; i < 18; i++) {
    const on = i / 18 < full;
    const x = -53 + i * 6;
    p.rect(x, -46, 4, 4, on ? (found ? '#f0a02c' : '#3c9a50') : '#2c2a36');
    p.rect(x, -46, 4, 1, on ? (found ? '#fff0a0' : '#a8f0a8') : '#3e3b4c');
  }
  // Picks at both sides break ore out of the rock while it searches.
  const rest = span(u, 0.6, 0.66) - span(u, 0.94, 1);
  for (const side of [-1, 1]) {
    const beat = (s.t * 1.7 + (side > 0 ? 0.5 : 0)) % 1;
    const hit = !rest && beat > 0.72 && beat < 0.94 ? (beat - 0.72) / 0.22 : 0;
    const work =
      beat < 0.55
        ? ease(beat / 0.55) * 1.15
        : (1 - ease((beat - 0.55) / 0.17)) * 1.15;
    const swing = work + (0.5 - work) * rest;
    p.g.save();
    p.g.translate(side * 110, 0);
    p.g.scale(side, 1);
    ore(p, hit ? Math.sin(hit * 20) * (1 - hit) : 0, 0);
    // The place it works on opens up until the find, and closes after it.
    const deep = Math.min(1, u / 0.62) * 5 * (1 - span(u, 0.86, 1));
    if (deep > 0.3) p.rect(-12, -70 - deep, 5 + deep, deep * 2, K);
    const nugget = found ? 0 : span(u, 0.15, 0.55) * 3;
    if (nugget > 0.5) {
      p.rect(-9, -70 - nugget, 2 + nugget, nugget * 2, '#ffc93d');
      p.rect(-9, -70 - nugget, 2, 1, '#fff0a8');
    }
    p.g.restore();
    bracket(p, side * 73, -57);
    p.g.save();
    p.g.translate(side * 76, -58);
    p.g.scale(-side, 1);
    pick(p, 0, 0, swing - 0.55);
    p.disc(0, 0, 4, K);
    p.disc(0, 0, 3, '#ffc93d');
    p.g.restore();
    if (hit) {
      if (hit < 0.3) {
        p.rect(side * 101 - 5, -70, 10, 1, '#fff4b0');
        p.rect(side * 101 - 1, -75, 2, 11, '#ffffff');
      }
      for (let i = 0; i < 7; i++) {
        const far = 3 + hash(i, 4) * 22;
        p.rect(
          side * (99 - far * hit),
          -70 - Math.sin(hit * 2.6) * (4 + hash(i, 5) * 15) + hit * hit * 24,
          i % 3 ? 2 : 3,
          2,
          ['#94806e', '#6a5a50', '#ffc93d'][i % 3]
        );
      }
    }
  }
  lever(p, 108, s);
}

/* --- ira: a scanner turns a wire frame into a lit thing, and back. -------- */

const RING: [number, number, number][] = [];
const SIDES: [number, number, number, number][] = [];
{
  const [A, B] = [14, 7];
  for (let i = 0; i < A; i++)
    for (let k = 0; k < B; k++) {
      const a = (i / A) * TAU;
      const b = (k / B) * TAU;
      const r = 1 + Math.cos(b) * 0.42;
      RING.push([Math.cos(a) * r, Math.sin(b) * 0.42, Math.sin(a) * r]);
      const at = (x: number, y: number) => (x % A) * B + (y % B);
      SIDES.push([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]);
    }
}
const GLOW = ['#102a44', '#154a6c', '#1f7a98', '#38b0d8', '#80e0f0', '#e0fcff'];

export function ira(p: Pen, s: MachineState) {
  const a = moved(s, 0.7, TAU, 1);
  const tip = 1 + Math.sin(s.t * 0.4) * 0.22;
  const [ca, sa, ct, st] = [
    Math.cos(a),
    Math.sin(a),
    Math.cos(tip),
    Math.sin(tip),
  ];
  const cy = -70;
  const lean = Math.sin(s.t * 0.33) * 0.4;
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  const points = RING.map(([x, y, z]) => {
    // Spins like a wheel, is tipped towards us, and leans to and fro.
    const [x1, z0] = [x * ca - z * sa, x * sa + z * ca];
    const y0 = y * ct - z0 * st;
    const z1 = y * st + z0 * ct;
    const u = x1 * cl - y0 * sl;
    const y1 = x1 * sl + y0 * cl;
    const d = 118 / (4 + z1);
    return [u * d, cy + y1 * d, z1, u, y1] as const;
  });
  const plane = cy + Math.sin(s.t * 0.9) * 40;
  projector(p, 0, 0);
  haze(p, -61, -124);
  // Above the light only wires, below it the finished thing.
  inside(p, -61, -125, 123, plane + 125, () => {
    SIDES.forEach(([q, , , w], i) => {
      const e = SIDES[i][1];
      for (const to of [e, w])
        p.line(
          points[q][0],
          points[q][1],
          points[to][0],
          points[to][1],
          points[q][2] > 0 ? '#1f5a78' : '#5ad0f0'
        );
    });
  });
  inside(p, -61, plane, 123, -20 - plane, () => {
    SIDES.map((side) => ({
      side,
      z: side.reduce((sum, i) => sum + points[i][2], 0),
    }))
      .sort((q, w) => w.z - q.z)
      .forEach(({ side }) => {
        const [q, w, e] = side.map((i) => points[i]);
        const flat =
          (w[0] - q[0]) * (e[1] - q[1]) - (w[1] - q[1]) * (e[0] - q[0]);
        if (flat > 0) return;
        // How much the face looks at the lamp up on the left.
        const [ux, uy, uz] = [w[3] - q[3], w[4] - q[4], w[2] - q[2]];
        const [vx, vy, vz] = [e[3] - q[3], e[4] - q[4], e[2] - q[2]];
        const [nx, ny, nz] = [
          uy * vz - uz * vy,
          uz * vx - ux * vz,
          ux * vy - uy * vx,
        ];
        const long = Math.hypot(nx, ny, nz) || 1;
        const facing = (nx * -0.5 + ny * -0.65 + nz * -0.57) / long;
        const tone = Math.max(0, Math.min(5, Math.round(1.8 + facing * 3.2)));
        // A little larger than it is, so that no gaps show between them.
        const mx = side.reduce((sum, i) => sum + points[i][0], 0) / 4;
        const my = side.reduce((sum, i) => sum + points[i][1], 0) / 4;
        p.poly(
          side.map(
            (i) =>
              [
                points[i][0] + Math.sign(points[i][0] - mx),
                points[i][1] + Math.sign(points[i][1] - my),
              ] as const
          ),
          GLOW[tone]
        );
      });
  });
  p.g.save();
  p.g.globalAlpha = 0.35;
  p.rect(-58, plane - 2, 117, 4, '#80f0ff');
  p.g.restore();
  p.rect(-58, plane, 117, 1, '#ffffff');
  for (const side of [-1, 1]) emitter(p, side * 66, plane, 0, -side, 1);
  // What it costs.
  meter(p, 97, 0);
  p.text(
    `${238 + Math.floor(hash(Math.floor(s.t * 2), 1) * 6)}`,
    79,
    -82,
    '#e0fcff'
  );
  p.text('fps', 98, -82, '#5ad0f0');
  const off = s.t * 12;
  inside(p, 77, -68, 36, 32, () => {
    for (let i = 0; i < 14; i++) {
      const k = Math.floor(off / 3) + i;
      const h = 9 + hash(k, 3) * 11 + (s.run < 3 ? 9 : 0);
      p.rect(
        77 + i * 3 - (off % 3),
        -37 - h,
        2,
        h,
        h > 24 ? '#f0785a' : '#3fae78'
      );
      p.rect(
        77 + i * 3 - (off % 3),
        -37 - h,
        2,
        1,
        h > 24 ? '#ffd0b0' : '#b8ffd8'
      );
    }
  });
  lever(p, -84, s);
}

/* --- splat: a cannon paints with blobs; the bad ones come off again. ------- */

const PAINT = Array.from({ length: 150 }, (_, i) => {
  const x = hash(i, 1, 7) * 104;
  const y = hash(i, 2, 7) * 82;
  let c = y < 40 ? '#f0b07a' : '#3c6a8a';
  if (Math.hypot(x - 72, y - 32) < 14) c = '#fff0b0';
  else if (y > 44 - 24 * Math.max(0, 1 - Math.abs(x - 30) / 34) && y < 52)
    c = '#6a4a7a';
  else if (y < 18) c = '#c86a8a';
  else if (y > 58 && Math.abs(x - 72) < 12) c = '#ffd890';
  return { x, y, c, r: 24 / (1 + i / 9) + 2.5 };
});
/** What the cannon fires: the big ones, then a spread of the finer ones. */
const SHOTS = PAINT.filter(
  (_, i) => i < 34 || i % Math.ceil((PAINT.length - 34) / 44) === 0
);
export function splat(p: Pen, s: MachineState) {
  const loop = moved(s, 0.055, 1, 1) % 1;
  const shots = SHOTS.length;
  const time = (loop / 0.8) * shots;
  const at = Math.min(shots, time);
  const n = Math.floor(at);
  const u = at - n;

  const roll = span(loop, 0.9, 1);
  // Easel.
  easel(p, -21, 0);
  p.box(-76, -118, 110, 88, '#f8f0dc', K, '#ffffff', '#c8b89a');
  inside(p, -74, -116, 106, 84, () => {
    // The finished sheet is pulled up, with a new one behind it.
    const lift = -roll * 88;
    p.rect(-74, -116 + lift, 106, 84, '#8fb8d0');
    p.rect(-74, -28 + lift, 106, 84, '#8fb8d0');
    // One splat for every shot, where it hit.
    for (let i = 0; i < n; i++) {
      const { x, y, c, r } = SHOTS[i];
      const age = time - i - 1;
      const size = age < 1 ? land(0.4 + age * 1.6) : 1;
      p.ellipse(-74 + x, -115 + y + lift, r * 1.4 * size, r * size, c);
      // Drops fly off to all sides.
      if (age < 2.5)
        for (let k = 0; k < 7; k++) {
          const far = r * 1.1 + 2 + age * (2 + hash(k, i) * 5);
          p.rect(
            -74 + x + Math.cos(k * 0.9 + i) * far * 1.3,
            -115 + y + Math.sin(k * 0.9 + i) * far + age * age,
            age < 1.2 ? 2 : 1,
            age < 1.2 ? 2 : 1,
            c
          );
        }
    }
  });
  easelClip(p, -21, -117);
  // The cannon follows its next target.
  const next = SHOTS[n % shots];
  const last = SHOTS[Math.max(0, n - 1)];
  const e = n < shots ? ease(u * 2) : roll;
  const tx = -74 + last.x + (next.x - last.x) * e;
  const ty = -115 + last.y + (next.y - last.y) * e;
  const [mx, my] = [84, -31];
  const turn = Math.atan2(ty - 16 - my, tx - mx);
  errorPole(p, 98, 0);
  if (n < shots && u > 0.5) {
    const v = (u - 0.5) * 2;
    const [sx, sy] = [mx + Math.cos(turn) * 34, my + Math.sin(turn) * 34];
    const x = sx + (tx - sx) * v;
    const y = sy + (ty - sy) * v - Math.sin(v * Math.PI) * 14;
    p.ellipse(x, y, 6, 5, K);
    p.ellipse(x, y, 5, 4, next.c);
    p.rect(x - 2, y - 2, 2, 1, '#ffffff');
  }
  const fired = n < shots && u > 0.5 ? (u - 0.5) * 2.4 : 1;
  drawCannon(
    p,
    mx,
    0,
    turn,
    Math.min(1, fired),
    next.c,
    1 - span(u, 0.5, 0.6) * 0.7,
    n < shots && u > 0.5 ? next.c : last.c
  );
  // How far off it still is.
  errorScreen(p, 54, -123);
  p.text('error', 61, -119, '#d0c4d8');
  p.text(
    `${(9.4 * Math.max(roll, 1 - at / shots) ** 1.5 + 0.4).toFixed(1)}%`,
    108,
    -108,
    '#8fe06a',
    { align: 'right' }
  );
  lever(p, -100, s);
}

/* --- uoplan: an arm moves the courses that clash. ------------------------- */

const COURSES: [string, string, number, number, number][] = [
  ['CSI', '#e0855a', 0, 0, 24],
  ['MAT', '#e3b84d', 0, 34, 26],
  ['ITI', '#6fb4d8', 1, 8, 32],
  ['PHY', '#c98ad0', 2, 0, 24],
  ['SEG', '#8fce7a', 3, 32, 28],
  ['ENG', '#e8848f', 4, 4, 24],
  // The two that have to go somewhere else.
  ['CEG', '#7ad0b0', 1, 32, 24],
  ['HIS', '#f0a860', 3, 14, 24],
];
const TILES = COURSES.map(([, c, , , h]) => tile(c, h));
const CLASHING = COURSES.map(([, c, , , h]) => tile(c, h, '#ff3b30'));
/** Which course goes to which day and hour. */
const MOVES = [
  [6, 2, 36],
  [7, 4, 36],
] as const;

/** Its tip is what it turns around. */
const chalk = art(12, 14, 1.5, 12.5, (p) => {
  for (let i = 0; i < 10; i++) p.rect(i >> 1, 9 - i, 5, 5, K);
  for (let i = 0; i < 10; i++) p.rect(1 + (i >> 1), 10 - i, 3, 3, '#fff4dc');
  for (let i = 0; i < 10; i++) p.rect(3 + (i >> 1), 11 - i, 1, 2, '#d0c4a8');
});

/** Runs down the right edge of a course that starts at (0, 0), 24 high. */
const clampJaw = art(12, 36, 5, 9, (p) => {
  // The arm, and a lip that goes under the course.
  p.rect(5, 1, 6, 35, K);
  p.rect(1, 31, 10, 5, K);
  p.rect(6, 1, 4, 33, '#8d93a6');
  p.rect(6, 1, 1, 32, '#eef2fa');
  p.rect(9, 3, 1, 31, '#5a6078');
  p.rect(2, 32, 8, 3, '#8d93a6');
  p.rect(2, 32, 7, 1, '#eef2fa');
  // Rubber where it touches.
  p.rect(4, 13, 3, 16, K);
  p.rect(5, 14, 2, 14, '#d8564a');
  p.rect(5, 14, 1, 14, '#ff9a8a');
  for (let y = 16; y < 28; y += 3) p.rect(5, y, 2, 1, '#7a1c24');
});
/** The beam they slide in, over the top of the course. */
const clampHead = art(48, 13, 24, 14, (p) => {
  p.round(0, 1, 48, 11, 4, K);
  p.round(1, 2, 46, 9, 3, '#a83034');
  p.rect(4, 2, 40, 2, '#f0866c');
  p.rect(3, 9, 42, 2, '#7a1c24');
  // The slot, with the screw that drives them.
  p.rect(5, 5, 38, 4, K);
  for (let x = 6; x < 42; x++)
    p.rect(x, 6, 1, 2, x % 3 ? '#b0b6d0' : '#5a6078');
  p.round(17, 0, 14, 12, 3, K);
  p.round(18, 1, 12, 10, 2, '#d8564a');
  p.rect(19, 1, 10, 1, '#ffc8ac');
  p.disc(24, 6, 3, K);
  p.disc(24, 6, 2, '#ffc93d');
  p.rect(23, 5, 1, 1, '#ffffff');
});

export function uoplan(p: Pen, s: MachineState) {
  const u = moved(s, 0.12, 1, 1) % 1;
  slate(p, 0, 0);
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((d, i) =>
    p.text(d, -64 + i * 32, -115, '#d8ecd8', { align: 'center' })
  );
  // A new term wipes everything off the top and brings the next in below.
  const wipe = span(u, 0.86, 1);
  const spot = (i: number) => {
    const [, , day, hour] = COURSES[i];
    const move = MOVES.findIndex(([k]) => k === i);
    let [x, y] = [-78 + day * 32, -104 + hour];
    let held = 0;
    if (move >= 0) {
      const from = 0.12 + move * 0.33;
      const go = span(u, from, from + 0.2);
      const [, to, at] = MOVES[move];
      x += (to - day) * 32 * go;
      y += (at - hour) * go;
      held =
        u > from - 0.02 && u < from + 0.21 ? Math.sin(go * Math.PI) * 5 + 1 : 0;
    }
    return { x, y, held, moved: move >= 0 && u > 0.32 + move * 0.33 };
  };
  const draw = (i: number, off: number, fresh = false) => {
    const [name, , day, hour, h] = COURSES[i];
    const {
      x,
      y,
      held,
      moved: done,
    } = fresh
      ? { x: -78 + day * 32, y: -104 + hour, held: 0, moved: false }
      : spot(i);
    const clash = i > 5 && !done && !held && blink(s.t, 2);
    // The higher it is held, the farther away its shadow falls.
    if (held) p.round(x + held, y + held + 1, 28, h, 4, 'rgba(14,24,20,0.45)');
    (clash ? CLASHING : TILES)[i](p, x - held / 2, y - held + off);
    p.text(name, x + 14 - held / 2, y + off - held + h / 2 - 4, K, {
      align: 'center',
    });
  };
  // The verdict: seven letters and a tick, written by a piece of chalk.
  const wide = p.width('it fits', 2);
  const left = -(wide + 32) / 2;
  const wrote = Math.max(0, Math.min(1, (u - 0.74) / 0.06));
  const ticked = Math.max(0, Math.min(1, (u - 0.805) / 0.03));
  const tick = [
    [left + wide + 9, -31],
    [left + wide + 16, -24],
    [left + wide + 30, -38],
  ];
  inside(p, -84, -105, 168, 88, () => {
    for (let i = 0; i < COURSES.length; i++) {
      draw(i, -wipe * 92);
      if (wipe) draw(i, (1 - wipe) * 92, true);
    }
    // Underneath, in chalk; it leaves with the rest.
    if (u > 0.74) {
      const y = -41 - wipe * 92;
      inside(p, left - 2, y, (wide + 4) * wrote, 24, () =>
        p.head('it fits', left, y, '#fff4dc', { scale: 2 })
      );
      const [a, b, c] = tick.map(([x, z]) => [x, z - wipe * 92]);
      const mark = (q: number[], w: number[], v: number) => {
        if (v > 0)
          p.line(
            q[0],
            q[1],
            q[0] + (w[0] - q[0]) * v,
            q[1] + (w[1] - q[1]) * v,
            '#8fe06a',
            4
          );
      };
      mark(a, b, Math.min(1, ticked * 3));
      mark(b, c, (ticked - 1 / 3) * 1.5);
    }
  });
  rail(p, 0, -122);
  // The arm: a carriage on the top rail, with a clamp just as wide as a course.
  let [ax, ay] = [70, -104];
  let grab = 1;
  MOVES.forEach(([i], k) => {
    const from = 0.12 + k * 0.33;
    const near =
      span(u, from - 0.1, from - 0.01) - span(u, from + 0.22, from + 0.32);
    const { x, y, held } = spot(i);
    ax += (x + 14 - held / 2 - ax) * near;
    ay += (y - held - ay) * near;
    grab -=
      span(u, from - 0.03, from - 0.01) - span(u, from + 0.21, from + 0.23);
  });
  // A mast in three parts that slide into each other.
  const reach = ay - 12 + 122;
  for (const [n, wide] of [3, 5, 7].entries()) {
    const low = -122 + reach * (1 - n * 0.33);
    p.rect(ax - wide / 2 - 1, -122, wide + 2, low + 122, K);
    p.rect(ax - wide / 2, -122, wide, low + 121, '#8d93a6');
    p.rect(ax - wide / 2, -122, 1, low + 121, '#eef2fa');
    p.rect(ax + wide / 2 - 1, -122, 1, low + 121, '#5a6078');
  }
  // Its jaws slide in until they touch the edges, with a lip underneath.
  for (const side of [-1, 1]) {
    p.g.save();
    p.g.translate(p.snap(ax + side * (14 + grab * 5)), p.snap(ay));
    p.g.scale(side, 1);
    clampJaw(p, 0, 0);
    p.g.restore();
  }
  clampHead(p, ax, ay);
  trolley(p, ax, -122);
  const lamp = grab < 0.5 ? '#8fe06a' : '#ffd35c';
  p.rect(ax - 4, -128, 8, 2, lamp);
  // The chalk lies on the ledge until it is needed.
  const up = span(u, 0.7, 0.74) - span(u, 0.84, 0.88);
  let [cx, cz] = [left + wide * wrote, -32 + Math.sin(wrote * 40) * 7];
  if (ticked) {
    const v = ticked < 1 / 3 ? ticked * 3 : (ticked - 1 / 3) * 1.5;
    const [a, b] = ticked < 1 / 3 ? tick : [tick[1], tick[2]];
    cx = a[0] + (b[0] - a[0]) * v;
    cz = a[1] + (b[1] - a[1]) * v;
  }
  if (up > 0)
    chalk(p, 40 + (cx - 40) * up, -17 + (cz + 17) * up, (1 - up) * 1.05);
  else p.box(39, -20, 13, 5, '#fff4dc', K, undefined, '#d0c4a8');
  lever(p, 100, s);
}

/* --- Solace: one hub, and everybody gets just the mail they asked for. ----- */

const TOPICS = ['#ff8a6a', '#ffd35c', '#8fe0ff'];
const INBOXES = inboxes(TOPICS);
const envelopes = TOPICS.map((c) =>
  art(16, 12, 8, 6, (p) => {
    p.box(0, 0, 16, 12, CREAM, K, '#ffffff', '#d0c4b0');
    for (let i = 0; i < 6; i++) {
      p.rect(2 + i, 2 + i * 0.8, 1, 1, '#a89a90');
      p.rect(13 - i, 2 + i * 0.8, 1, 1, '#a89a90');
    }
    p.rect(6, 5, 4, 4, c);
  })
);
const rotor = art(66, 66, 33, 33, (p) => {
  p.disc(33, 33, 32, K);
  p.disc(33, 33, 31, '#2f7078');
  p.disc(33, 33, 30, '#4a9a98');
  p.disc(33, 33, 28, '#2f7078');
  p.disc(33, 33, 27, K);
  p.disc(33, 33, 26, '#143c48');
  p.disc(33, 33, 18, '#1c4a58');
  for (let i = 0; i < 6; i++) {
    const [x, y] = [Math.cos((i / 6) * TAU), Math.sin((i / 6) * TAU)];
    p.line(33, 33, 33 + x * 28, 33 + y * 28, K, 7);
    p.line(33, 33, 33 + x * 28, 33 + y * 28, '#3a8a8c', 5);
    p.line(33, 33, 33 + x * 28, 33 + y * 28, '#8fdcd0', 1);
    p.disc(33 + x * 28, 33 + y * 28, 3, K);
    p.disc(33 + x * 28, 33 + y * 28, 2, '#d7e8e4');
  }
  p.disc(33, 33, 13, K);
  p.disc(33, 33, 12, '#d9a040');
  p.disc(33, 33, 11, '#8a5a1c');
  p.disc(33, 33, 9, '#3ac8a8');
  p.disc(32.5, 32.5, 7, '#8fffe0');
  p.disc(30, 30, 3, '#ffffff');
});
/** An old red post box: a cap, a round body, a slot and a plate. */
const postbox = art(40, 96, 20, 96, (p) => {
  const shades = [
    '#ff9a7a',
    '#e87058',
    '#d85a46',
    '#c8503c',
    '#a83c30',
    '#7a2a24',
  ];
  const round = (x: number, y: number, w: number, h: number) => {
    p.rect(x - 1, y - 1, w + 2, h + 2, K);
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const n =
        u < 0.06
          ? 3
          : u < 0.2
            ? 0
            : u < 0.3
              ? 1
              : u < 0.45
                ? 2
                : u < 0.7
                  ? 3
                  : u < 0.88
                    ? 4
                    : 5;
      p.rect(x + i, y, 1, h, shades[n]);
    }
  };
  p.ellipse(20, 11, 16, 11, K);
  p.ellipse(20, 11, 15, 10, '#c8503c');
  p.ellipse(17, 9, 11, 6, '#e87058');
  p.ellipse(14, 7, 5, 2, '#ffb8a0');
  p.disc(20, 2, 3, K);
  p.disc(20, 2, 2, '#ffc93d');
  round(6, 18, 28, 70);
  round(2, 13, 36, 6);
  round(4, 88, 32, 7);
  p.box(9, 25, 22, 7, '#7a2a24', K, '#ff9a7a');
  p.rect(11, 28, 18, 2, K);
  p.box(8, 42, 24, 15, CREAM, K, '#ffffff', '#c8b89a');
  p.rect(9, 66, 22, 1, '#7a2a24');
  p.rect(9, 67, 22, 1, '#e87058');
  p.rect(27, 72, 2, 4, '#ffc93d');
});

export function solace(p: Pen, s: MachineState) {
  const rows = [-100, -64, -28];
  const tube = (x: number, y: number, w: number) => {
    p.rect(x, y - 9, w, 18, K);
    p.rect(x, y - 8, w, 16, '#2f7078');
    p.rect(x, y - 8, w, 1, '#7ac0b8');
    p.rect(x, y - 6, w, 12, '#123a46');
    p.rect(x, y + 3, w, 3, '#1c4a58');
  };
  tube(-90, -64, 90);
  for (const y of rows) {
    tube(-9, y, 99);
    p.rect(-9, Math.min(y, -64), 18, Math.abs(y + 64) + 1, K);
    p.rect(-7, Math.min(y, -64), 14, Math.abs(y + 64) + 1, '#123a46');
  }
  const loop = moved(s, 0.5, 6, 2);
  const flags = [0, 0, 0];
  // One is posted every beat; each takes four beats to get there.
  for (let i = 0; i < 5; i++) {
    const n = Math.floor(loop) - i;
    const v = ((loop % 1) + i) / 4;
    const topic = (((n * 2) % 3) + 3) % 3;
    if (v > 1) {
      const up = span(v, 1, 1.04) - span(v, 1.14, 1.25);
      flags[topic] = Math.max(flags[topic], up);
      continue;
    }
    const y = rows[topic];
    let [x, z] = [0, -64];
    if (v < 0.42) x = -100 + 100 * (v / 0.42);
    else if (v < 0.58) z = -64 + (y + 64) * ease((v - 0.42) / 0.16);
    else {
      x = 104 * ((v - 0.58) / 0.42);
      z = y;
    }
    envelopes[topic](p, x, z, Math.sin(v * 22) * 0.08);
  }
  // Glass over it.
  for (const [x, y, w] of [[-90, -64, 56], ...rows.map((y) => [34, y, 52])]) {
    p.rect(x, y - 6, w, 1, 'rgba(210,255,244,0.6)');
    p.rect(x, y - 4, w, 1, 'rgba(210,255,244,0.22)');
    for (const f of [0.22, 0.74]) flange(p, x + w * f + 2, y);
  }
  // The hub turns by a sixth for every letter.
  const turn = (Math.floor(loop) + ease((loop % 1) * 1.6)) * (TAU / 6);
  hubStand(p, 0, 0);
  p.disc(0, -64, 36, K);
  p.disc(0, -64, 35, '#1f8a78');
  rotor(p, 0, -64, turn);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.5;
    p.disc(Math.cos(a) * 33.5, -64 + Math.sin(a) * 33.5, 2, TOPICS[i]);
  }
  // Post box that everything goes into.
  // It gives a little when something goes in.
  const gulp = Math.exp(-(loop % 1) * 7) * Math.sin((loop % 1) * 26) * 0.04;
  p.g.save();
  p.g.translate(-101, 0);
  p.g.scale(1 + gulp, 1 - gulp);
  postbox(p, 0, 0);
  p.text('pub', 0, -53, '#7a2a24', { align: 'center' });
  p.g.restore();
  // Everybody has one topic, and a flag that goes up for it.
  inboxPole(p, 101, 0);
  rows.forEach((y, i) => {
    INBOXES[i](p, 101, y);
    p.g.save();
    p.g.translate(112, y + 6);
    p.g.rotate((1 - flags[i]) * (Math.PI / 2));
    p.rect(0, -18, 2, 18, '#d7dbe6');
    p.rect(2, -18, 7, 6, TOPICS[i]);
    p.g.restore();
  });
  lever(p, -48, s);
}

/* --- bronify: a hoop between two speakers, with karaoke on its backboard. --- */

const basketball = basketBall(8);

export function bronify(p: Pen, s: MachineState) {
  const thump = Math.max(0, 1 - (s.beat % 1) * 3);
  for (const x of [-80, 80]) {
    speaker(p, x, 0);
    // The paper jumps out with every beat.
    cones.small(p, x, -58, 0, 1 + thump * 0.08);
    cones.large(p, x, -33, 0, 1 + thump * 0.09);
  }
  hoopStand(p, 0, 0);
  backboard(p, 0, -114);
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
      else if (i === 0 || up) p.text(line, 0, y, color, { align: 'center' });
    }
  });
  // It sits a little loose and nods along.
  crown(p, 0, -114, Math.sin(s.beat * Math.PI) * 0.035);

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
    basketball(p, x, y + flat * 9, x / 9 + s.beat * 1.4, 1 + flat, 1 - flat);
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
  p.ellipse(0, -66, 13, 2, '#2a1236');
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
}

/* --- Microsoft AI: answers roll past a judge that stamps them. ------------- */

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

// The eval line: answers roll past a judge that stamps them.
export function judge(p: Pen, s: MachineState) {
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
  beltFrame(p, 0, 0);
  for (let i = 0; i < 17; i++)
    p.rect(-100 + ((i * 12 + gone) % 200), -28, 6, 1, '#5a5470');
  for (let i = 0; i < 8; i++) roller(p, -87 + i * 25, -21, gone / 4 + i);
  // The papers come and go through curtains at both ends.
  const papers = Array.from({ length: 6 }, (_, i) => {
    const x = Math.round(-108 + ((i * 36 + gone) % 216));
    return [x - 13, x + 13] as const;
  });
  const doors = ([-1, 1] as const).map((side) => {
    const door: Mouth = {
      x: side * 88,
      y: -27,
      high: 26,
      way: side < 0 ? 1 : -1,
      colors: ['#1c3f7a', '#2f6fc0', '#8ec6ff'],
    };
    return { door, lean: pushed(door, papers) };
  });
  for (const { door, lean } of doors) drawMouth(p, door, lean, s.t);
  inside(p, -100, -60, 200, 60, () => {
    for (let i = 0; i < 6; i++) {
      const far = i * 36 + gone;
      const x = Math.round(-108 + (far % 216));
      const ok = hash(Math.floor(far / 216), i, 3) > 0.25;
      answer(p, x, -30);
      // The mark is left while the stamp still covers the paper.
      if (x > 0 || (x === 0 && part > 0.7)) {
        (ok ? marks.ok : marks.no)(p, x, -38);
        p.text(ok ? 'ok' : 'x', x, -43, CREAM, { align: 'center' });
      }
    }
  });
  // Everything hangs from a beam between the two hatches.
  portal(p, 0, 0);
  for (const { door, lean } of doors) drawStrips(p, door, lean, s.t);
  feeder(p, -104, 0, 1);
  feeder(p, 104, 0, -1);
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
  brassName(p, 0, -78);
  p.text('judge', 0, -82, '#4a2f1e', { align: 'center' });
  evalScreens[0](p, 40, -112);
  for (let k = 0; k < 3; k++) p.rect(46, -99 + k * 10, 48, 1, '#1a3450');
  const push = Math.min(1, s.run / 0.5, Math.max(0, 6.5 - s.run) / 0.5);
  const tall = 0.7 + 0.3 * push * push * (3 - 2 * push);
  [18, 23, 27, 30].forEach((h, i) => {
    const y = -71 - h * tall;
    p.rect(49 + i * 11, y, 8, -71 - y, i === 3 ? '#5ec26a' : '#3c8fb5');
    p.rect(49 + i * 11, y, 8, 1, i === 3 ? '#c0f0c0' : '#a8d8ff');
  });
  evalScreens[1](p, -101, -112);
  p.text('is the AI', -66, -106, '#a8d8ff', { align: 'center' });
  p.text('right?', -66, -94, '#ffffff', { align: 'center' });
  lever(p, -88, s);
}
export { flames, land };
