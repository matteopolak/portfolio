/* Every name in letters of its own: painted, shaken, and with some letters
 * swapped for a thing it is about. Made up here; the logos are in logos.ts. */
import { figure, K } from '../engine/parts.ts';
import { context, hash, makeCanvas, Pen } from '../engine/pix.ts';

/** Drawn around 0; at size 1 it is about 10 pixels wide, a letter is 7. */
type Icon = (p: Pen, s: number) => void;

interface Style {
  /**
   * The colour of a pixel: `u` and `v` go from 0 to 1 along the name and down
   * it, `i` counts letters, and `x` and `y` are in pixels of size 1.
   */
  paint?: (at: {
    u: number;
    v: number;
    i: number;
    x: number;
    y: number;
    edge: boolean;
  }) => string | undefined;
  /** Moves a letter down. */
  drop?: (i: number) => number;
  /** Things in place of letters. */
  swap?: Record<number, Icon>;
  /** A scrap of paper behind each letter. */
  scrap?: (i: number) => string;
  /** On top; `at` tells the middle of a letter. */
  over?: (p: Pen, s: number, at: (i: number) => number, w: number) => void;
}

const disc = (p: Pen, r: number, s: number, c: string, x = 0, y = 0) =>
  p.disc(x * s, y * s, r * s, c);
const eye =
  (white: string, iris: string, look = 0): Icon =>
  (p, s) => {
    p.ellipse(0, 0, 5.5 * s, 4.6 * s, K);
    p.ellipse(0, 0, 4.6 * s, 3.7 * s, white);
    disc(p, 2.4, s, iris, look);
    disc(p, 1.2, s, K, look);
    p.rect((look + 0.4) * s, -1.6 * s, s, s, '#ffffff');
  };
const round =
  (rim: string, face: string, more: Icon): Icon =>
  (p, s) => {
    disc(p, 5.2, s, K);
    disc(p, 4.4, s, rim);
    disc(p, 3.4, s, face);
    more(p, s);
  };
const box =
  (p: Pen, s: number) =>
  (x: number, y: number, w: number, h: number, c: string) =>
    p.rect(x * s, y * s, w * s, h * s, c);

const moon = round('#e8e6f0', '#c4c4d4', (p, s) => {
  disc(p, 1.3, s, '#8d8fa6', -1.4, -1);
  disc(p, 0.9, s, '#8d8fa6', 1.8, 1.4);
  disc(p, 0.7, s, '#8d8fa6', 1.2, -2.2);
});
const earth = round('#3a7ad8', '#3a7ad8', (p, s) => {
  disc(p, 1.7, s, '#5ea83e', -1.4, -1);
  disc(p, 1.4, s, '#5ea83e', 1.8, 1.6);
  p.rect(-1 * s, -4 * s, 3 * s, s, '#ffffff');
});
const PAPERS = ['#fff4dc', '#ffd35c', '#8fdcf4', '#ff9a8a', '#b8f0a0'];
const PARTY = ['#ffd35c', '#8ff0a8', '#8fdcf4', '#ff9ad0', '#ffb060'];
const mix = (colors: readonly string[], u: number) =>
  colors[
    Math.max(0, Math.min(colors.length - 1, Math.floor(u * colors.length)))
  ];

const moonqwake: Style = {
  paint: ({ v }) => (v < 0.5 ? '#ffffff' : '#c4c4d4'),
  drop: (i) => (i < 4 ? 0 : i % 2 ? 1 : -1),
  swap: { 1: moon, 2: earth },
};

/** Round and lit from the top left, with its seams on the ball itself. */
function basketball(s: number) {
  const d = s === 1 ? 9 : 19;
  const canvas = makeCanvas(d + 2, d + 2);
  const p = new Pen(context(canvas));
  const r = d / 2;
  for (let y = 0; y < d + 2; y++)
    for (let x = 0; x < d + 2; x++)
      if (Math.hypot(x - 0.5 - r, y - 0.5 - r) < r + 0.9) p.rect(x, y, 1, 1, K);
  const [cos, sin] = [Math.cos(0.5), Math.sin(0.5)];
  const width = s === 1 ? 0.11 : 0.065;
  for (let y = 0; y < d; y++)
    for (let x = 0; x < d; x++) {
      const [u, v] = [(x + 0.5 - r) / r, (y + 0.5 - r) / r];
      const far = u * u + v * v;
      if (far > 1) continue;
      const z = Math.sqrt(1 - far);
      // Turned a little, so that it looks round.
      const a = u * cos - v * sin;
      const b = u * sin + v * cos;
      const side = a * 0.94 - z * 0.34;
      const up = b * 0.94 + z * 0.2;
      const seam =
        Math.abs(side) < width ||
        Math.abs(up) < width ||
        (s > 1 && Math.abs(Math.abs(side) - 0.66) < width * 0.9);
      const light = -u * 0.5 - v * 0.6 + z * 0.62;
      const tone = light > 0.92 ? 3 : light > 0.55 ? 2 : light > 0.05 ? 1 : 0;
      p.rect(
        x + 1,
        y + 1,
        1,
        1,
        (seam
          ? ['#4a1c14', '#5c2416', '#70301a', '#8a3c1e']
          : ['#b04a1c', '#e0702a', '#f79440', '#ffc888'])[tone]
      );
    }
  return canvas;
}
const gold = {
  y: '#ffc53a',
  Y: '#fff0a0',
  o: '#c8801c',
  O: '#8a5214',
  r: '#e8384a',
  R: '#ff9aa0',
  b: '#3a86e0',
  B: '#a4d0ff',
  w: '#ffffff',
};
const smallCrown = figure(
  [
    'w....w....w',
    'y...yYy...y',
    'yy..yYy..yo',
    'yYyyYYyyyyo',
    'yYbYYryybyo',
    'ooooooooooO',
  ],
  gold
);
const bigCrown = figure(
  [
    '..........w..........',
    '.........wrr.........',
    'w.........r.........w',
    'bb.......yYy.......bb',
    'yy.......yYy.......yo',
    'yYy.....yYYyy.....yyo',
    'yYyy....yYYyy....yyyo',
    'yYYyy..yYYYyyy..yyyyo',
    'yYYYyyyYYYYyyyyyyyyyo',
    'yYYBbYYYYRryyyyBbyyyo',
    'yYYbbYYYYrryyyybbyyyo',
    'yYYYYYYYYYyyyyyyyyyyo',
    'ooooooooooooooooooooO',
    'yYYYYYYYYYyyyyyyyyyyo',
    'OOOOOOOOOOOOOOOOOOOOO',
  ],
  gold
);

const styles: Record<string, Style> = {
  'mai-swe': {
    paint: ({ i, v }) =>
      i < 9 ? '#ffffff' : mix(['#c8fff4', '#8ff0e0', '#5ad8d0'], v),
    over(p, s, at) {
      const x = at(11) + 7 * s;
      p.rect(x, -11 * s, s, 5 * s, '#fff4b0');
      p.rect(x - 2 * s, -9 * s, 5 * s, s, '#fff4b0');
    },
  },
  'shopify-swe': {
    paint: ({ v }) => (v < 0.6 ? '#fff4dc' : '#d8f0c0'),
    swap: {
      2(p, s) {
        const b = box(p, s);
        b(-5, -4, 10, 9, K);
        b(-4, -3, 8, 7, '#c98a4a');
        b(-4, -3, 8, 2, '#e0aa6a');
        b(-1, -3, 2, 4, '#fff0c0');
      },
    },
  },
  'solace-swe': {
    paint: ({ v }) => mix(['#ffffff', '#c8fff0', '#8af0d8'], v),
    swap: {
      1(p, s) {
        const b = box(p, s);
        b(-5, -4, 11, 8, K);
        b(-4, -3, 9, 6, '#fff4dc');
        for (let i = 0; i < 4; i++) {
          b(-4 + i, -3 + i, 1, 1, '#d8584a');
          b(4 - i, -3 + i, 1, 1, '#d8584a');
        }
      },
    },
  },
  'ciena-swe': {
    // Many colours of light down one fibre.
    paint: ({ u }) =>
      mix(
        ['#ff8a7a', '#ffb45c', '#ffe45c', '#a0f08a', '#7ae0f0', '#b8a8ff'],
        u
      ),
  },
  minecraft: {
    paint: ({ x, y, v }) =>
      hash(Math.floor(x / 2), Math.floor(y / 2), 5) > 0.7
        ? '#b8bcc4'
        : v > 0.8
          ? '#a0a4b0'
          : '#e8eaf0',
    swap: {
      1(p, s) {
        const b = box(p, s);
        b(-5, -5, 10, 10, K);
        b(-4, -4, 8, 8, '#94603a');
        b(-4, -4, 8, 3, '#7ad05a');
        b(-3, -1, 1, 1, '#7ad05a');
        b(1, -1, 2, 1, '#7ad05a');
        b(-2, 1, 1, 1, '#6b4128');
        b(2, 2, 1, 1, '#6b4128');
      },
      // A compass that points at it.
      6: round('#d7dbe6', '#2c3040', (p, s) => {
        p.line(0, 0, 2 * s, -2 * s, '#ff5a4a', s);
        p.line(0, 0, -2 * s, 2 * s, '#ffffff', s);
      }),
    },
  },
  uoplan: {
    paint: ({ i }) => (i < 7 ? undefined : PARTY[i % 5]),
    drop: (i) => (i < 7 ? 0 : i % 2 ? -1 : 1),
    swap: {
      1: round('#e0b060', '#fffaf0', (p, s) => {
        p.rect(0, -2.6 * s, s, 3 * s, K);
        p.rect(0, 0, 2.6 * s, s, '#d8584a');
      }),
    },
  },
  bronify: {
    swap: {
      2(p, s) {
        const it = basketball(s);
        p.g.drawImage(it, s / 2 - it.width / 2, s / 2 - it.height / 2);
      },
    },
    over(p, s, at) {
      const it = (s === 1 ? smallCrown : bigCrown)();
      p.g.drawImage(
        it,
        Math.round(at(3) + s / 2 - it.width / 2),
        -7 * s - it.height
      );
    },
  },
  owl: { swap: { 0: eye('#ffe45c', '#d9541a') } },
  wary: {
    // Hazard tape.
    paint: ({ x, y }) => ((x + y) % 8 < 4 ? K : '#8a5a00'),
  },
  splat: {
    paint: ({ i }) =>
      ['#ffffff', '#ffe45c', '#8ff0e0', '#ffb060', '#c8ff9a'][i],
    over(p, s, at) {
      const c = ['#ffffff', '#ffe45c', '#8ff0e0', '#ffb060', '#c8ff9a'];
      [3, 0, 5, 2, 4].forEach((long, i) => {
        p.rect(at(i) + ((i % 2) * 4 - 3) * s, 0, 2 * s, long * s, c[i]);
      });
    },
  },
  grill: {
    // Marks of the grate.
    paint: ({ x, y }) => ((x + y) % 5 < 1 ? '#8a2418' : '#fff0d0'),
    swap: {
      2(p, s) {
        const rows = [1, 2, 3, 4, 5, 5, 5, 4];
        rows.forEach((w, y) =>
          p.rect((-w / 2 - 1) * s, (y - 5) * s, (w + 2) * s, 2 * s, K)
        );
        rows.forEach((w, y) =>
          p.rect((-w / 2) * s, (y - 5) * s, w * s, s, '#ffb04a')
        );
        p.rect(-s, 0, 2 * s, 3 * s, '#fff0a0');
      },
    },
  },
  'axum-codec': {
    paint: ({ i }) =>
      ({ 5: '#ffd35c', 7: '#8ff0a8', 8: '#ff9a8a', 9: '#8fdcf4' })[i],
    swap: {
      6: round('#ffc93d', '#fff4dc', (p, s) =>
        p.line(0, 0, 2 * s, -2 * s, '#d83a3a', s)
      ),
    },
  },
  miner: {
    paint: ({ v }) => mix(['#fff6c8', '#ffe45c', '#ffd23c', '#ffb82c'], v),
    swap: {
      4: round('#ffe45c', '#ffb02c', (p, s) => {
        const b = box(p, s);
        b(-1, -2, 1, 5, '#7a4208');
        b(0, -2, 2, 1, '#7a4208');
        b(0, 0, 2, 1, '#7a4208');
        b(0, 2, 2, 1, '#7a4208');
        b(2, -1, 1, 1, '#7a4208');
        b(2, 1, 1, 1, '#7a4208');
      }),
    },
  },
  ira: { paint: ({ edge }) => (edge ? '#7af4ff' : '#1c5a94') },
  basket: {
    paint: ({ x, y }) =>
      (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? '#ffe0a0' : '#d8a050',
  },
  crave: {
    swap: {
      3(p, s) {
        const rows = [
          [2, 3],
          [1, 9],
          [1, 9],
          [1, 9],
          [2, 7],
          [3, 5],
          [4, 3],
          [5, 1],
        ];
        for (const [c, g] of [
          [K, 1],
          ['#d8203c', 0],
        ] as const)
          rows.forEach(([x, w], y) => {
            p.rect(
              (x - 5.5 - g) * s,
              (y - 4 - g) * s,
              (w + g * 2) * s,
              (1 + g * 2) * s,
              c
            );
            if (!y)
              p.rect(
                (6 - 5.5 - g) * s,
                (y - 4 - g) * s,
                (3 + g * 2) * s,
                (1 + g * 2) * s,
                c
              );
          });
        p.rect(-3.5 * s, -2 * s, 2 * s, s, '#ffb0c0');
      },
    },
  },
  quasi: {
    drop: (i) => [0, 1, 0, -2, 1][i],
    paint: ({ v }) => (v < 0.6 ? '#f0f0d0' : '#c8d88a'),
    swap: { 2: eye('#fff4dc', '#9a4ad8', 1) },
  },
  moonqwake,
  noteboard: {
    paint: ({ i }) => PARTY[(i * 2) % 5],
    swap: {
      1(p, s) {
        p.ellipse(-s, 2 * s, 4 * s, 3 * s, K);
        p.rect(s, -8 * s, 3 * s, 10 * s, K);
        p.rect(3 * s, -8 * s, 4 * s, 4 * s, K);
        p.ellipse(-s, 2 * s, 3 * s, 2 * s, '#ffffff');
        p.rect(1.5 * s, -7 * s, s, 9 * s, '#ffffff');
        p.rect(3 * s, -7 * s, 3 * s, 2 * s, '#ffffff');
      },
    },
  },
  statpixel: {
    // Bars of a chart.
    paint: ({ i, v }) =>
      1 - v < [0.3, 0.5, 0.4, 0.7, 0.5, 0.8, 0.6, 0.8, 1][i]
        ? '#ffe45c'
        : '#fff4dc',
    swap: {
      6(p, s) {
        for (const [g, c] of [
          [1, K],
          [0, '#2ec46a'],
        ] as const)
          p.poly(
            [
              [0, (-5 - g) * s],
              [(4 + g) * s, 0],
              [0, (5 + g) * s],
              [(-4 - g) * s, 0],
            ],
            c
          );
        p.rect(-s, -2 * s, 2 * s, 3 * s, '#b0ffc8');
      },
    },
  },
  baerscript: {
    // Pillars, as high as the numbers go.
    paint: ({ x, v }) => (v < 0.3 ? '#fff6d8' : x % 2 ? '#ffe0a0' : '#d8b068'),
    drop: (i) => [0, -2, 0, -2, -1, 1, -1, 0, 1, 1][i],
  },
  'name-index': {
    // Spines on a shelf.
    paint: ({ i, v }) =>
      v > 0.62 && v < 0.75 ? '#fff4dc' : [...PARTY, '#ff8a7a'][(i * 5) % 6],
  },
  jukebox: {
    paint: ({ v }) => mix(['#8ffff0', '#c8f0ff', '#ffffff', '#ffd0f0'], v),
    swap: {
      5(p, s) {
        disc(p, 5.4, s, K);
        disc(p, 4, s, '#3a3248');
        disc(p, 3.2, s, K);
        disc(p, 1.8, s, '#ffc93d');
        p.rect(0, 0, s, s, K);
        p.rect(-3 * s, -3 * s, s, s, '#ffffff');
      },
    },
  },
  'stock-predict': {
    swap: {
      2(p, s) {
        disc(p, 5, s, K);
        disc(p, 4.2, s, '#5ad8b0');
        disc(p, 2.6, s, '#a0ffe0', -0.6, -0.6);
        p.rect(-2 * s, -2 * s, s, s, '#ffffff');
        p.rect(-3 * s, 4 * s, 7 * s, 2 * s, '#ffc93d');
      },
      10(p, s) {
        p.rect(-0.5 * s, -7 * s, s, 12 * s, '#8ff0a8');
        p.rect(-1.5 * s, -4 * s, 3 * s, 7 * s, '#4ad87a');
      },
    },
  },
  core: {
    // Theirs and ours, which do not quite meet.
    paint: ({ u }) => (u < 0.42 ? '#7ab8ff' : '#ffc93d'),
    drop: (i) => (i < 6 ? -1 : 1),
  },
  'guard-uottahack-8': {
    swap: {
      2(p, s) {
        for (const [g, c] of [
          [1, K],
          [0, '#5a9af0'],
        ] as const)
          p.poly(
            [
              [(-4 - g) * s, (-4 - g) * s],
              [(4 + g) * s, (-4 - g) * s],
              [(4 + g) * s, s],
              [0, (5 + g) * s],
              [(-4 - g) * s, s],
            ],
            c
          );
        p.line(-2 * s, 0, -0.5 * s, 1.5 * s, '#ffffff', s);
        p.line(-0.5 * s, 1.5 * s, 2 * s, -2 * s, '#ffffff', s);
      },
    },
  },
  'uottatype-uottahack-7': {
    paint: ({ i }) => (i < 5 ? '#ffb0d0' : '#a0d0ff'),
    over(p, s, at) {
      for (const [i, c] of [
        [4, '#f0508e'],
        [8, '#3f8ae0'],
      ] as const)
        p.rect(at(i) + 4 * s, -10 * s, s, 11 * s, c);
    },
  },
  'mound-hack-the-hill-2': {
    paint: ({ v, x, y }) =>
      hash(x, y, 3) > 0.85 ? '#a87848' : v < 0.45 ? '#ffe8c0' : '#e0b478',
    swap: {
      1(p, s) {
        p.ellipse(0, 0, 6 * s, 5 * s, K);
        p.ellipse(0, 0, 5 * s, 4 * s, '#94603a');
        p.ellipse(0, s, 3 * s, 2.4 * s, K);
        p.ellipse(0, s, 2 * s, 1.4 * s, '#ffe08a');
      },
    },
  },
  'wonderbyte-alicehacks': {
    swap: {
      // Bitten into.
      1: round('#e0a050', '#f0b860', (p, s) => {
        for (const [x, y] of [
          [-2, 0],
          [0, 2],
          [-1, -2],
        ])
          p.rect(x * s, y * s, s, s, '#6b3a20');
        disc(p, 1.8, s, K, 3.6, -3);
      }),
    },
  },
  'moonqwake-space-apps': moonqwake,
  'localeyes-maphacks-2': {
    swap: { 5: eye('#ffffff', '#3f8ae0', -1), 7: eye('#ffffff', '#3f8ae0', 1) },
  },
  'datadefender-all-in': {
    paint: ({ i }) => (i < 4 ? '#ff9a8a' : undefined),
    over(p, s, at) {
      const x = at(1);
      for (let a = 0; a < 40; a++)
        p.rect(
          x + Math.cos((a / 40) * Math.PI * 2) * 5.5 * s,
          (-4 + Math.sin((a / 40) * Math.PI * 2) * 5.5) * s,
          s,
          s,
          '#ffd050'
        );
      p.line(x + 4 * s, 0, x + 7 * s, 3 * s, '#ffd050', 2 * s);
    },
  },
  // Cut out of the news.
  'hackthefeed-hack-the-hill': {
    paint: () => K,
    scrap: (i) => PAPERS[(i * 3) % 5],
    drop: (i) => (i * 5) % 2,
  },
};

/** How far a name's canvas goes beyond its letters, at size 1. */
export const MARGIN = 8;
/** From the top of the canvas to the line the letters stand on, at size 1. */
export const RISE = 18;

const made = new Map<string, HTMLCanvasElement>();
/** Letters of more than one colour have a dark line around them. */
const hasEdge = (id: string) =>
  !!styles[id]?.paint && !styles[id].scrap && id !== 'wary';
/** The colour for the plain letters of a name on something light. */
export const inkOn = (id: string, dark: string) =>
  hasEdge(id) || styles[id]?.scrap ? '#fff4dc' : dark;

export function lettering(
  id: string,
  text: string,
  ink: string,
  size: 1 | 2
): HTMLCanvasElement {
  const key = `${id} ${text} ${ink} ${size}`;
  const known = made.get(key);
  if (known) return known;
  const s = size;
  const style = styles[id] ?? {};
  const measure = new Pen(context(makeCanvas(1, 1)));
  const letters = [...text];
  let w = 0;
  const from = letters.map((letter, i) => {
    const icon = style.swap?.[i];
    const x = w;
    w += icon ? 11 * s : measure.width(letter, s) + (style.scrap ? 2 * s : 0);
    return x;
  });
  const canvas = makeCanvas(w + MARGIN * 2 * s, (RISE + 8) * s);
  const g = context(canvas);
  const p = new Pen(g);
  const small = makeCanvas(16 * s, 26 * s);
  const pad = context(small, true);
  g.translate(MARGIN * s, RISE * s);
  // Letters of one colour that the cloth was made for need no edge.
  const edged = hasEdge(id);
  const middle = (i: number) =>
    from[i] + ((from[i + 1] ?? w) - from[i]) / 2 - s;
  const shapes = letters.map((letter, i) => {
    if (style.swap?.[i]) return [];
    pad.clearRect(0, 0, small.width, small.height);
    new Pen(pad).head(letter, 0, 6 * s, '#ffffff', { scale: s });
    const { data } = pad.getImageData(0, 0, small.width, small.height);
    const on = (x: number, y: number) =>
      x >= 0 &&
      y >= 0 &&
      x < small.width &&
      y < small.height &&
      data[(y * small.width + x) * 4 + 3] > 127;
    const found: { x: number; y: number; edge: boolean }[] = [];
    for (let y = 0; y < small.height; y++)
      for (let x = 0; x < small.width; x++)
        if (on(x, y))
          found.push({
            x,
            y: y - 16 * s,
            edge:
              !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1),
          });
    return found;
  });
  const drop = (i: number) => (style.drop?.(i) ?? 0) * s;
  letters.forEach((letter, i) => {
    if (style.scrap && letter !== ' ')
      p.box(
        from[i] - s,
        -11 * s + drop(i),
        measure.width(letter, s) + 2 * s,
        13 * s,
        style.scrap(i),
        K
      );
    if (edged)
      for (const { x, y } of shapes[i])
        p.rect(from[i] + x - 1, y + drop(i) - 1, 3, 3, K);
  });
  letters.forEach((_, i) => {
    for (const { x, y, edge } of shapes[i])
      p.rect(
        from[i] + x,
        y + drop(i),
        1,
        1,
        style.paint?.({
          u: (from[i] + x) / w,
          v: 1 + y / (10 * s),
          i,
          x: Math.floor((from[i] + x) / s),
          y: Math.floor(y / s) + 40,
          edge,
        }) ?? ink
      );
    const icon = style.swap?.[i];
    if (icon) p.at(from[i] + 5 * s, -4 * s + drop(i), () => icon(p, s));
  });
  style.over?.(p, s, middle, w);
  made.set(key, canvas);
  return canvas;
}
