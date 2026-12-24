/*
 * The halls of fame, under the last row of the cave: one for the jobs, one for
 * the projects and one for the hackathon wins, each with a display for every
 * entry. Shrines in the rooms and at the camp lead to them.
 */
import { hackathonWins } from '../data/hackathon-wins.ts';
import { HALL_ROWS, REGION_H, ROWS, SKY, MAP_W, strata } from './generate.ts';
import { art, CREAM, ease, figure, inside, K, span, spinner } from './parts.ts';
import {
  column,
  cornice,
  emblems,
  frame,
  pennant,
  plinth,
  STAGE,
  theatre,
} from './art-halls.ts';
import { BAYER, context, makeCanvas, Pen, random, rgb, T } from './pix.ts';
import { lettering, MARGIN, RISE } from './lettering.ts';
import { drawLogo, logos } from './logos.ts';
import { regionById } from './regions.ts';
import { texture } from './textures.ts';
import type { HallKind } from './generate.ts';
import type { Region } from './types.ts';

export interface Exhibit {
  id: string;
  title: string;
  /** Middle of its foot, in world pixels. */
  x: number;
  y: number;
  w: number;
  scale: number;
  /** Job and project displays run the region's own machine. */
  region?: Region;
  /** Under a win: where it was, and its awards, which take turns. */
  event?: string;
  awards?: readonly string[];
}

export const hallNames: Record<HallKind, string> = {
  jobs: 'Experience',
  projects: 'Projects',
  wins: 'Hackathon wins',
};
export const hallColors: Record<HallKind, readonly [string, string, string]> = {
  jobs: ['#24508c', '#6ab0ff', '#d4ecff'],
  projects: ['#1f6a48', '#62d890', '#d8ffe0'],
  wins: ['#94601a', '#ffd050', '#fff6cc'],
};

export const hallOf = (region: Region): HallKind | undefined =>
  region.kind === 'job'
    ? 'jobs'
    : region.kind === 'win'
      ? 'wins'
      : region.kind === 'project'
        ? 'projects'
        : undefined;

const MID = (MAP_W * T) / 2;
/** The floor of a hall's row. */
const floorOf = (row: number) => (SKY + (ROWS + row) * REGION_H + 14) * T;

/** Both ways from the middle, which stays free for the way out. */
function lay<Item>(
  items: readonly Item[],
  gap: number,
  aside: number,
  make: (item: Item, x: number) => Exhibit
) {
  const left = Math.ceil(items.length / 2);
  return items.map((item, i) =>
    make(
      item,
      i < left
        ? MID - aside - gap * (left - 1 - i + 0.5)
        : MID + aside + gap * (i - left + 0.5)
    )
  );
}

const order = strata.flat();
const shown = (kind: HallKind) =>
  order
    .map((id) => regionById.get(id) as Region)
    .filter((region) => hallOf(region) === kind);

const machine =
  (row: number, scale: number) => (region: Region, x: number) => ({
    id: region.id,
    title: region.name,
    x,
    y: floorOf(row),
    w: Math.round(228 * scale) + 8,
    scale,
    region,
    lines: [],
  });
const projects = shown('projects');

export const exhibits: Record<HallKind, readonly Exhibit[]> = {
  jobs: lay(shown('jobs'), 262, 34, machine(HALL_ROWS.jobs[0], 1)),
  projects: [
    ...lay(
      projects.slice(0, 10),
      170,
      34,
      machine(HALL_ROWS.projects[0], 0.65)
    ),
    ...lay(projects.slice(10), 170, 34, machine(HALL_ROWS.projects[1], 0.65)),
  ],
  wins: lay(hackathonWins, 150, 34, (win, x) => ({
    id: win.id,
    title: win.project.toLowerCase(),
    x,
    y: floorOf(HALL_ROWS.wins[0]),
    w: 132,
    scale: 1,
    // Without the place, and short enough for the curtain.
    event: win.hackathon.split(' — ')[0].replace(/ Challenge$/, ''),
    awards: win.awards,
  })),
};

/** Where the way out stands, on the top floor. */
export const wayOut = (kind: HallKind) => ({
  x: MID,
  y: floorOf(HALL_ROWS[kind][0]),
});

// --- Looks ----------------------------------------------------------------

function decorate(p: Pen, kind: HallKind) {
  for (let x = 0; x < 640; x += 128) {
    // Tall niches between half columns, darker the deeper.
    for (const [k, alpha] of [0.12, 0.12, 0.12].entries()) {
      p.g.fillStyle = `rgba(10,7,14,${alpha})`;
      p.g.beginPath();
      p.g.rect(x + 26 + k * 3, 98, 76 - k * 6, 126);
      p.g.arc(x + 64, 98, 38 - k * 3, Math.PI, 0);
      p.g.fill();
    }
    p.g.drawImage(column(kind), x - 17, 40);
    p.g.drawImage(cornice(kind), x, 31);
    p.g.drawImage(pennant(kind), x + 51, 41);
  }
  p.g.drawImage(column(kind), 623, 40);
}

const base = {
  kind: 'hall' as const,
  square: true,
  gimmick: 'ledge' as const,
  signs: [],
  machine: () => {},
  output: { glyphs: [], color: CREAM },
};
export const halls: Record<HallKind, Region> = {
  jobs: {
    ...base,
    id: 'hall-jobs',
    name: 'Experience',
    line: 'Where I have worked',
    rock: ['#1c2438', '#303c58', '#435374', '#5d7094', '#93a9c8'],
    rockTexture: 'marble',
    edge: ['#ffd968', '#b07a2c'],
    back: ['#141a2c', '#1a2238', '#202a44', '#283452', '#324062'],
    backTexture: 'marble',
    dark: [0.72, 0.72, 0.82],
    glow: '#a8d0ff',
    cloth: ['#24508c', CREAM],
    platform: ['#d4ecff', '#6ab0ff', '#24508c'],
    scene: (p) => decorate(p, 'jobs'),
  },
  projects: {
    ...base,
    id: 'hall-projects',
    name: 'Projects',
    line: 'Things I have made',
    rock: ['#182a22', '#284236', '#3a5a48', '#52785e', '#88ac88'],
    rockTexture: 'marble',
    edge: ['#ffd968', '#b07a2c'],
    back: ['#101e1a', '#152822', '#1b322a', '#223e34', '#2c4c40'],
    backTexture: 'marble',
    dark: [0.72, 0.78, 0.74],
    glow: '#b0ffd0',
    cloth: ['#1f6a48', CREAM],
    platform: ['#d8ffe0', '#62d890', '#1f6a48'],
    scene: (p) => decorate(p, 'projects'),
  },
  wins: {
    ...base,
    id: 'hall-wins',
    name: 'Hackathon wins',
    line: 'Eight weekends without much sleep',
    rock: ['#30202c', '#4c3340', '#6b4a52', '#8f6a62', '#c4a082'],
    rockTexture: 'marble',
    edge: ['#ffe08a', '#c8842c'],
    back: ['#24121e', '#301828', '#3c2032', '#4a283c', '#5a3448'],
    backTexture: 'velvet',
    dark: [0.8, 0.72, 0.72],
    glow: '#ffe0a0',
    cloth: ['#c8842c', K],
    platform: ['#fff6cc', '#ffd050', '#94601a'],
    scene: (p) => decorate(p, 'wins'),
  },
};
for (const hall of Object.values(halls)) regionById.set(hall.id, hall);

/** A piece of the region's own back wall, to stand its machine in front of. */
const backdrops = new Map<string, HTMLCanvasElement>();
export const WIDE = 236;
export const HIGH = 142;
export function backdrop(region: Region) {
  let canvas = backdrops.get(region.id);
  if (canvas) return canvas;
  canvas = makeCanvas(WIDE, HIGH);
  const g = context(canvas, true);
  const image = g.createImageData(WIDE, HIGH);
  const ramp = region.back.map(rgb);
  const wall = texture(region.backTexture);
  const x0 = 304 - WIDE / 2;
  const y0 = 224 - HIGH;
  for (let y = 0; y < HIGH; y++)
    for (let x = 0; x < WIDE; x++) {
      const step = Math.round(wall(x + x0, y + y0));
      image.data.set(
        [...ramp[Math.max(0, Math.min(4, step))], 255],
        (y * WIDE + x) * 4
      );
    }
  g.putImageData(image, 0, 0);
  const scene = makeCanvas(640, 256);
  let seed = 7;
  for (const c of region.id) seed = seed * 31 + c.charCodeAt(0);
  region.scene?.(new Pen(context(scene)), random(seed), 304);
  g.drawImage(scene, -x0, -y0);
  // The room is dark, the display is lit from above.
  g.fillStyle = 'rgba(10,7,14,0.22)';
  g.fillRect(0, 0, WIDE, HIGH);
  backdrops.set(region.id, canvas);
  return canvas;
}

const plates = new Map<string, HTMLCanvasElement>();
/** The name in big letters on a cloth in the colours of its room. */
function nameplate(e: Exhibit, kind: HallKind) {
  const key = `${kind} ${e.id}`;
  let plate = plates.get(key);
  if (plate) return plate;
  const [back, ink] = e.region?.cloth ?? ['#8a2440', '#fff0a8'];
  const name = lettering(e.id, e.title, ink, 1);
  const logo = logos[e.id]?.();
  const side = logo ? logo.width + 12 : 0;
  const w = Math.max(56, name.width - MARGIN * 2 + 26 + side);
  plate = makeCanvas(w + 8, 28);
  const p = new Pen(context(plate));
  const [r, g, b] = rgb(back);
  const tone = (by: number) =>
    `rgb(${[r, g, b].map((v) => Math.min(255, Math.round(v * by))).join()})`;
  // Folds, a shadow under the rod, and a fringe along its hem, which hangs a
  // little lower towards the sides.
  for (let i = 0; i < w; i++) {
    const far = Math.abs((i + 0.5) / w - 0.5) * 2;
    const drop = 18 + Math.round(far * far * 3);
    const fold = Math.sin(i / 5.5) * (0.35 + far * 0.65);
    p.rect(4 + i, 1, 1, drop + 4, K);
    if (i === 0 || i === w - 1) continue;
    for (let y = 2; y < drop; y++) {
      const wave = fold * 1.5 - Math.max(0, 6 - y) * 0.5;
      const step = Math.round(wave + BAYER[(y % 4) * 4 + (i % 4)] - 0.5);
      p.rect(4 + i, y, 1, 1, tone(1 + step * 0.11));
    }
    p.rect(4 + i, drop, 1, 1, ink);
    if (i % 3) p.rect(4 + i, drop + 1, 1, 2, i % 3 > 1 ? '#b06c24' : '#ffcf50');
  }
  // The rod it hangs from.
  p.box(1, 0, w + 6, 4, '#b98a52', K, '#f0c890');
  for (const x of [0, w + 3]) {
    p.disc(x + 2.5, 2.5, 2.5, K);
    p.rect(x + 1, 1, 3, 3, '#ffc93d');
    p.rect(x + 1, 1, 1, 1, '#fff4c0');
  }
  p.g.drawImage(
    name,
    Math.round(4 + w / 2 - name.width / 2 + side / 2),
    (e.region ? 16 : 17) - RISE
  );
  if (logo) drawLogo(p, logo, 12 + logo.width / 2, 11.5);
  plates.set(key, plate);
  return plate;
}

/** One line, or two that are about as long if it does not fit on one. */
function halves(p: Pen, text: string, w: number) {
  if (p.width(text) + 2 <= w) return [text];
  const words = text.split(' ');
  const split = (n: number) => [
    words.slice(0, n).join(' '),
    words.slice(n).join(' '),
  ];
  const longest = (n: number) => Math.max(...split(n).map((v) => p.width(v)));
  const at = words.slice(1).map((_, i) => i + 1);
  return split(at.reduce((a, b) => (longest(b) < longest(a) ? b : a)));
}

const AWARD = ['#8ff0a8', '#ffb060', '#8fdcf4', '#ff9ad0'];

export function drawExhibit(
  p: Pen,
  kind: HallKind,
  e: Exhibit,
  x: number,
  y: number,
  t: number,
  near: boolean,
  dx: number
) {
  const [dark, , light] = hallColors[kind];
  const w = e.w;
  const foot = 36;
  const h = e.region ? Math.round(HIGH * e.scale) : 126;
  const left = x - w / 2;
  const top = y - foot - h;
  const { g } = p;
  p.rect(left - 1, top - 1, w + 2, h + 1, K);
  if (e.region) {
    const { region } = e;
    const { fine } = p;
    g.save();
    g.beginPath();
    g.rect(p.snap(left), p.snap(top), w, h + 1);
    g.clip();
    g.translate(p.snap(x), p.snap(y - foot + 1));
    g.scale(e.scale, e.scale);
    p.fine = fine * e.scale;
    g.drawImage(backdrop(region), -WIDE / 2, -HIGH);
    region.machine(p, { t, run: 1e6, count: 1, beat: t / 0.5, dx, dy: 0 });
    p.fine = fine;
    g.restore();
  } else {
    g.drawImage(theatre(w, h), p.snap(left), p.snap(top));
    // A spotlight, and where it falls on the boards.
    g.save();
    g.globalAlpha = 0.15 + (near ? 0.12 : 0) + Math.sin(t * 1.7) * 0.015;
    p.poly(
      [
        [x - 10, top],
        [x + 10, top],
        [x + 50, top + STAGE],
        [x - 50, top + STAGE],
      ],
      light
    );
    p.ellipse(x, top + STAGE, 50, 2, light);
    g.restore();
    p.at(x, top + STAGE, () => emblems[e.id]?.(p, t));
    const { event = '', awards = [] } = e;
    const turn = t / 4.5;
    const n = Math.floor(turn) % awards.length;

    const within = turn % 1;
    const wide = w - 10;
    // The event goes to and fro if it is too long for the curtain.
    const spare = Math.max(0, p.width(event) + 2 - wide);
    inside(p, left + 5, y - foot - 45, wide, 15, () =>
      p.text(
        event,
        spare ? left + 6 - spare * ease(0.5 - Math.cos(t * 0.8) * 0.8) : x,
        y - foot - 43,
        light,
        { align: spare ? 'left' : 'center', outline: K }
      )
    );
    // Awards roll past, one after the other.
    const roll = awards.length > 1 ? span(within, 0.9, 1) * 28 : 0;
    inside(p, left + 2, y - foot - 29, w - 4, 23, () => {
      for (const k of roll ? [0, 1] : [0]) {
        const i = (n + k) % awards.length;
        const rows = halves(p, awards[i], wide);
        rows.forEach((row, j) =>
          p.text(
            row,
            x,
            y - foot - (rows.length > 1 ? 29 - j * 11 : 24) + k * 28 - roll,
            AWARD[i % AWARD.length],
            { align: 'center', outline: K }
          )
        );
      }
    });
    if (awards.length > 1)
      awards.forEach((_, i) =>
        p.rect(
          x + (i - (awards.length - 1) / 2) * 6 - 1,
          y - foot - 7,
          3,
          2,
          i === n ? light : dark
        )
      );
  }
  g.drawImage(frame(kind, w, h), p.snap(left - 6), p.snap(top - 6));
  g.drawImage(plinth(kind, w), p.snap(left - 7), p.snap(y - 40));
  // Its ledge shines while somebody stands in front of it.
  if (near) p.rect(left - 4, y - 37, w + 8, 1, '#ffffff');
  const plate = nameplate(e, kind);
  p.g.drawImage(plate, p.snap(x - plate.width / 2), p.snap(y - foot + 5));
}

/** A stone with the sign of its hall over it; `out` is the way back. */
const stone = (kind: HallKind) => {
  const [dark, mid] = hallColors[kind];
  const sprite = figure(
    [
      '....llllllll....',
      '...lssssssssd...',
      '...sddddddddd...',
      '....lsssssdd....',
      '....lsbbbsdd....',
      '....lbaaabdd....',
      '....lbaccbdd....',
      '....lbaacbdd....',
      '....lbaaabdd....',
      '....lsbbbsdd....',
      '....lsssssdd....',
      '...lssssssddd...',
      '...lssdsssddd...',
      '...lssssssddd...',
      '..lllllllllldd..',
      '..sssssssssddd..',
      '.llllllllllllld.',
      '.sssssssssssddd.',
      '.dddddddddddddd.',
    ],
    {
      l: '#c4bece',
      s: '#8a8498',
      d: '#5a5468',
      b: '#2c2638',
      a: dark,
      c: mid,
    }
  );
  return (p: Pen, x: number, y: number) => {
    const made = sprite();
    p.g.drawImage(
      made,
      p.snap(x - made.width / 2),
      p.snap(y - made.height + 1)
    );
  };
};
const shrines = {
  jobs: stone('jobs'),
  projects: stone('projects'),
  wins: stone('wins'),
};
const gem = art(6, 7, 3.5, 3, (p) => {
  p.rect(1, 0, 3, 5, '#ffffff');
  p.rect(0, 1, 5, 3, '#ffffff');
});
const icons = {
  jobs: spinner(
    [
      '.....ddddd.....',
      '....dd...dd....',
      '....d.....d....',
      '.lllllllllllll.',
      '.mmmmmmmmmmmmm.',
      '.mmmmmmmmmmmmm.',
      '.mmmmmmmmmmmmm.',
      '.dddddyyyddddd.',
      '.mmmmmyyymmmmm.',
      '.mmmmmmymmmmmm.',
      '.mmmmmmmmmmmmm.',
      '.ddddddddddddd.',
    ],
    { l: '#d4ecff', m: '#6ab0ff', d: '#2c5a9c', y: '#ffd050' }
  ),
  projects: spinner(
    [
      '...lllllll.....',
      '..lmmmmmmmll...',
      '.lmd..bh.dmml..',
      '.md...bh...dml.',
      '.d....bh....dm.',
      '......bh.....d.',
      '......bh.......',
      '......bh.......',
      '......bh.......',
      '......bh.......',
      '......bh.......',
      '......bh.......',
      '......bb.......',
    ],
    { l: '#d8ffe0', m: '#62d890', d: '#2a7a4c', b: '#7a4c2e', h: '#b98a52' }
  ),
  wins: spinner(
    [
      '...lllllllll...',
      '.mmmyymmmmmmmm.',
      '.m.myymmmmmd.m.',
      '.m.myymmmmmd.m.',
      '.mmmyymmmmmdmm.',
      '....mymmmmd....',
      '.....mmmmd.....',
      '......mmd......',
      '.......m.......',
      '.......m.......',
      '.....mmmmd.....',
      '....bbbbbbb....',
      '....bbbbbbb....',
    ],
    { l: '#fff6cc', y: '#fff6cc', m: '#ffd050', d: '#b8761c', b: '#6b4128' }
  ),
};
const arrow = spinner(
  [
    '......l......',
    '.....lll.....',
    '....lmmml....',
    '...lmmmmml...',
    '..lmmmmmmml..',
    '.lmmmmmmmmml.',
    '....lmmmd....',
    '....lmmmd....',
    '....lmmmd....',
    '....lmmmd....',
    '....ddddd....',
  ],
  { l: '#ffffff', m: '#c8f4ff', d: '#5a9cc0' }
);

export function drawShrine(
  p: Pen,
  kind: HallKind,
  x: number,
  y: number,
  t: number,
  /** 0 to 1: how much it has woken up for the hero, and how far it turned. */
  near: number,
  turn: number,
  out = false
) {
  const [, mid] = hallColors[kind];
  const pulse = 0.5 + Math.sin(t * 3) * 0.5;
  shrines[kind](p, x, y);
  p.g.save();
  p.g.globalAlpha = pulse * 0.6;
  gem(p, x, y - 14);
  p.g.restore();
  const cy = y - 35 - Math.sin(t * 2) * 2 - near * 2;
  p.g.save();
  p.g.globalAlpha = 0.18 + pulse * 0.1 + near * 0.15;
  p.disc(x, cy, 14, mid);
  p.g.restore();
  (out ? arrow : icons[kind])(p, x, cy, turn);
}
