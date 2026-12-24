/*
 * The halls of fame, under the last row of the cave: one for the jobs, one for
 * the projects and one for the hackathon wins, each with a display for every
 * entry. Shrines in the rooms and at the camp lead to them.
 */
import { hackathonWins } from '../data/hackathon-wins.ts';
import { HALL_ROWS, REGION_H, ROWS, SKY, MAP_W, strata } from './generate.ts';
import {
  CREAM,
  ease,
  inside,
  K,
  art,
  figure,
  span,
  spinner,
  panel,
} from './parts.ts';
import { context, hash, makeCanvas, Pen, random, rgb, T } from './pix.ts';
import { lettering, MARGIN, RISE } from './lettering.ts';
import { moonBall, moonQuake } from './machines-more.ts';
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

function decorate(
  p: Pen,
  [dark, mid, light]: readonly [string, string, string]
) {
  for (let x = 0; x < 640; x += 128) {
    // Tall niches between half columns.
    p.poly(
      [
        [x + 24, 224],
        [x + 24, 84],
        [x + 44, 62],
        [x + 84, 62],
        [x + 104, 84],
        [x + 104, 224],
      ],
      'rgba(10,7,14,0.28)'
    );
    p.rect(x - 7, 46, 14, 178, dark);
    p.rect(x - 5, 46, 2, 178, mid);
    p.rect(x + 1, 46, 1, 178, 'rgba(255,255,255,0.25)');
    p.rect(x - 11, 42, 22, 8, mid);
    p.rect(x - 11, 42, 22, 2, light);
    p.rect(x - 11, 214, 22, 10, mid);
    p.rect(x - 11, 214, 22, 2, light);
    p.poly(
      [
        [x + 56, 34],
        [x + 72, 34],
        [x + 72, 58],
        [x + 64, 50],
        [x + 56, 58],
      ],
      mid
    );
    p.rect(x + 63, 38, 2, 10, light);
  }
  p.rect(0, 32, 640, 4, mid);
  p.rect(0, 32, 640, 1, light);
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
    scene: (p) => decorate(p, hallColors.jobs),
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
    scene: (p) => decorate(p, hallColors.projects),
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
    scene: (p) => decorate(p, hallColors.wins),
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
  plate = makeCanvas(w + 8, 26);
  const p = new Pen(context(plate));
  const [r, g, b] = rgb(back);
  const tone = (by: number) =>
    `rgb(${[r, g, b].map((v) => Math.min(255, Math.round(v * by))).join()})`;
  // Folds, and an edge that swings a little lower towards the sides.
  for (let i = 0; i < w; i++) {
    const far = Math.abs((i + 0.5) / w - 0.5) * 2;
    const drop = 20 + Math.round(far * far * 3);
    const fold = Math.sin(i / 5.5) * (0.35 + far * 0.65);
    p.rect(4 + i, 1, 1, drop + 1, K);
    p.rect(4 + i, 2, 1, drop - 1, tone(1 + fold * 0.13));
    if (i > 1 && i < w - 2) p.rect(4 + i, drop - 2, 1, 1, ink);
    if (i === 0 || i === w - 1) p.rect(4 + i, 1, 1, drop + 1, K);
  }
  // The rod it hangs from.
  p.box(1, 0, w + 6, 4, '#b98a52', K, '#f0c890');
  p.box(0, 0, 4, 5, '#ffc93d', K);
  p.box(w + 4, 0, 4, 5, '#ffc93d', K);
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
  const [dark, mid, light] = hallColors[kind];
  const w = e.w;
  const foot = 36;
  const h = e.region ? HIGH * e.scale : 126;
  const left = x - w / 2;
  const top = y - foot - h;
  // Frame.
  p.box(left - 4, top - 4, w + 8, h + 6, dark, K, light);
  p.rect(left - 2, top - 2, w + 4, h + 2, mid);
  p.rect(left - 1, top - 1, w + 2, h + 1, K);
  if (e.region) {
    const { region } = e;
    const { g } = p;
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
    p.g.drawImage(cloth(w, h), left, top);
    p.g.save();
    p.g.globalAlpha = 0.16 + (near ? 0.12 : 0);
    p.poly(
      [
        [x - 12, top],
        [x + 12, top],
        [x + 46, y - foot],
        [x - 46, y - foot],
      ],
      light
    );
    p.g.restore();
    p.at(x, top + 80, () => emblems[e.id]?.(p, t));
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
          y - foot - 5,
          3,
          2,
          i === n ? light : dark
        )
      );
  }
  panel(
    p,
    left - 8,
    y - foot,
    w + 16,
    foot,
    ['#2b2436', '#4a4452', '#a8a2b4'],
    false
  );
  // A sunken field, with the name hanging in it.
  p.rect(left - 3, y - foot + 5, w + 6, 25, '#241d30');
  p.rect(left - 2, y - foot + 6, w + 5, 24, '#8a8498');
  p.rect(left - 2, y - foot + 6, w + 4, 23, '#332e3e');
  p.box(left - 11, y - 4, w + 22, 4, '#5a5464', K, '#a8a2b4');
  p.box(left - 10, y - foot - 2, w + 20, 4, near ? light : mid, K, light);
  const plate = nameplate(e, kind);
  p.g.drawImage(plate, p.snap(x - plate.width / 2), p.snap(y - foot + 5));
}

let velvet: HTMLCanvasElement | undefined;
function cloth(w: number, h: number) {
  if (velvet) return velvet;
  velvet = makeCanvas(w, h);
  const p = new Pen(context(velvet));
  for (let x = 0; x < w; x++) {
    const fold = Math.sin(x / 4.2) + Math.sin(x / 9.5) * 0.6;
    p.rect(
      x,
      0,
      1,
      h,
      fold > 0.8 ? '#8a2440' : fold > -0.4 ? '#701c36' : '#56142a'
    );
  }
  for (let x = 0; x < w; x += 12) {
    p.ellipse(x + 6, 0, 7, 9, '#a83050');
    p.ellipse(x + 6, 0, 7, 7, '#8a2440');
    p.rect(x + 5, 8, 2, 4, '#ffd050');
  }
  return velvet;
}

type Emblem = (p: Pen, t: number) => void;
/** A circle, or a part of one, in whole pixels. */
function ring(
  p: Pen,
  cx: number,
  cy: number,
  r: number,
  size: number,
  color: string,
  part: (x: number, y: number) => boolean = () => true
) {
  const far = Math.ceil(r + size);
  for (let y = -far; y <= far; y++)
    for (let x = -far; x <= far; x++)
      if (Math.abs(Math.hypot(x, y) - r) < size / 2 && part(x, y))
        p.rect(cx + x, cy + y, 1, 1, color);
}
/** A bowl that looks up to the right, with what listens in front of it. */
const dish = art(30, 30, 11, 19, (p) => {
  for (let y = 0; y < 30; y++)
    for (let x = 0; x < 30; x++) {
      const [dx, dy] = [x - 13, y - 16];
      const d = Math.hypot(dx, dy);
      const open = dx - dy;
      if (d > 12 || open > 3) continue;
      p.rect(
        x,
        y,
        1,
        1,
        d > 11 || open > 1
          ? K
          : open > -1
            ? '#ffffff'
            : d > 9
              ? '#8d93a6'
              : open > -7
                ? '#d7dbe6'
                : '#b4bac8'
      );
    }
  p.line(12, 17, 21, 8, K, 3);
  p.line(12, 17, 21, 8, '#8d93a6');
  p.box(19, 5, 6, 6, '#ff9a3c', K, '#ffd9a0');
});
/** A mouse pointer, whose tip is at 0, for everyone in the document. */
const pointer = ['#f0508e', '#3f8ae0'].map((c) =>
  art(11, 15, 1, 1, (p) => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 5, 5, 2, 2];
    const from = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 4];
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      rows.forEach((w, y) =>
        p.rect(1 + from[y] + dx, 1 + y + dy, Math.min(w, 9), 1, K)
      );
    rows.forEach((w, y) => p.rect(1 + from[y], 1 + y, w, 1, c));
    for (let y = 1; y < 8; y++) p.rect(1, 1 + y, 1, 1, '#ffffff');
  })
);
const lens = art(36, 36, 13, 13, (p) => {
  p.line(21, 21, 32, 32, K, 6);
  p.line(21, 21, 32, 32, '#a9713f', 4);
  p.line(21, 20, 31, 30, '#dba566', 1);
  p.disc(13, 13, 10, 'rgba(143,220,244,0.22)');
  ring(p, 13, 13, 11, 5, K);
  ring(p, 13, 13, 11, 3, '#ffd050');
  p.rect(8, 7, 4, 2, '#ffffff');
});
const visitor = ['#8ff0a8', '#ff6a5a'].map((c, bot) =>
  art(12, 12, 6, 7, (p) => {
    if (bot) {
      p.rect(5, 0, 2, 4, K);
      p.rect(4, 0, 4, 2, '#ffd050');
    }
    p.box(0, 3, 12, 9, c, K, bot ? '#ffb0a0' : '#d8ffe0');
    p.rect(3, 6, 2, 2, K);
    p.rect(7, 6, 2, 2, K);
    p.rect(4, 9, 4, 1, K);
  })
);
const shield = art(40, 52, 20, 50, (p) => {
  const layer = (grow: number, c: string) =>
    p.poly(
      [
        [4 - grow, 4 - grow],
        [36 + grow, 4 - grow],
        [35 + grow, 30],
        [20, 49 + grow],
        [5 - grow, 30],
      ],
      c
    );
  layer(2, K);
  layer(0, '#5a9af0');
  p.g.save();
  p.g.beginPath();
  p.g.rect(20, 0, 20, 52);
  p.g.clip();
  layer(0, '#3f78c8');
  layer(-4, '#1c4078');
  p.g.restore();
  p.g.save();
  p.g.beginPath();
  p.g.rect(0, 0, 20, 52);
  p.g.clip();
  layer(-4, '#24508c');
  p.g.restore();
  p.rect(4, 4, 32, 1, '#c0dcff');
  for (const [c, d] of [
    [K, 1],
    ['#ffd050', 0],
  ] as const) {
    p.line(12, 24 + d, 18, 30 + d, c, 3);
    p.line(18, 30 + d, 28, 17 + d, c, 3);
  }
});
const burrow = art(26, 18, 13, 15, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, '#7a4c2e'],
  ] as const)
    for (let y = -grow; y < 14 + grow; y++) {
      const half = Math.round(
        12 * Math.sqrt(1 - ((13 - y) / (14 + grow)) ** 2)
      );
      p.rect(13 - half - grow, 2 + y, (half + grow) * 2, 1, c);
    }
  for (let y = 0; y < 12; y++) {
    const half = Math.round(11 * Math.sqrt(1 - ((13 - y) / 14) ** 2));
    p.rect(13 - half, 2 + y, half + 2, 1, y < 5 ? '#c4915a' : '#a06a40');
  }
  for (const [x, y] of [
    [6, 9],
    [18, 7],
    [20, 12],
    [9, 5],
  ])
    p.rect(x, y, 2, 1, '#5a3620');
  // Grass on top.
  p.rect(8, 2, 10, 2, '#6ab04a');
  p.rect(6, 3, 14, 1, '#4f8c3a');
  for (const x of [8, 12, 16]) p.rect(x, 0, 1, 3, '#8fe06a');
  p.disc(13, 12, 4, K);
  p.rect(9, 12, 8, 4, K);
});
const burger = art(30, 24, 15, 23, (p) => {
  const layer = (y: number, h: number, half: number, c: string, d: string) => {
    p.rect(15 - half - 1, y, half * 2 + 2, h, K);
    p.rect(15 - half, y, half * 2, h, c);
    p.rect(15 - half, y + h - 1, half * 2, 1, d);
  };
  p.ellipse(15, 10, 13, 10, K);
  p.ellipse(15, 10, 12, 9, '#e08a3a');
  p.ellipse(13, 8, 9, 6, '#f4ac5a');
  for (const [x, y] of [
    [9, 5],
    [14, 3],
    [19, 5],
    [12, 7],
    [17, 8],
  ])
    p.rect(x, y, 2, 1, '#fff0c8');
  p.g.clearRect(0, 10, 30, 14);
  layer(10, 2, 13, '#7ad05a', '#4f9a3d');
  layer(12, 2, 12, '#ffd050', '#d99a2a');
  layer(14, 4, 12, '#7a4428', '#54301c');
  layer(18, 4, 12, '#f0a04c', '#b8702c');
  for (let x = 4; x < 27; x += 5) p.rect(x, 12, 3, 1, '#7ad05a');
  p.rect(4, 22, 22, 1, K);
});
const letter = art(16, 12, 8, 6, (p) => {
  p.box(0, 0, 16, 12, CREAM, K, '#ffffff', '#c8b89a');
  p.rect(3, 3, 9, 1, '#e07a30');
  p.rect(3, 5, 10, 1, '#8d8478');
  p.rect(3, 7, 7, 1, '#8d8478');
});
const TURN = Math.PI * 2;
/** One moving thing per win, about 80 by 50 pixels, standing on 0. */
const emblems: Record<string, Emblem> = {
  // Guard: a shield that lets people through and turns bots away.
  'guard-uottahack-8'(p, t) {
    let push = 0;
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.35 + i / 4) % 1;
      const bot = i % 2 === 1;
      // The front of a bot is at the shield by then.
      const v = bot ? Math.max(0, u - 0.31) : 0;
      if (v) push = Math.max(push, 1 - v / 0.12);
      const x = v ? -22 - v * 80 : -58 + u * 116;
      const y = -24 + (i - 1.5) * 7 - v * 70 + v * v * 190;
      const seen = bot ? (0.75 - u) * 8 : (1 - u) * 6;
      if (seen <= 0) continue;
      p.g.save();
      p.g.globalAlpha = Math.min(1, u * 8, seen);
      visitor[+bot](p, x, y, -v * 9);
      p.g.restore();
    }
    shield(p, push * 2, 0);
  },
  // uOttaType: two carets write in the same document.
  'uottatype-uottahack-7'(p, t) {
    p.box(-32, -50, 64, 50, CREAM, K, '#ffffff', '#c8b89a');
    // They take the lines in turn, and the page moves up under them.
    const now = t / 2;
    const width = (k: number) => 26 + Math.round(hash(k, 3) * 24);
    const top = (k: number) => -20 + (k - now) * 8;
    inside(p, -31, -49, 62, 48, () => {
      for (let k = Math.max(0, Math.floor(now) - 5); k <= now; k++) {
        const done = Math.min(1, (now - k) / 1.4) * width(k);
        // Words, with a gap after each.
        let x = 0;
        while (x < done) {
          const w = 4 + Math.floor(hash(k, x, 7) * 8);
          const c = k % 2 ? '#7aa4d0' : '#d888a8';
          p.rect(-26 + x, top(k), Math.min(w, done - x), 3, c);
          x += w + 2;
        }
      }
    });
    for (const who of [0, 1]) {
      const k = Math.floor((now - who) / 2) * 2 + who;
      const u = now - k;
      // To the start of the next line, once this one is full.
      const go = ease((u - 1.4) / 0.6);
      const x = -25 + Math.min(1, u / 1.4) * width(k) * (1 - go);
      const y = top(k) + go * 16;
      pointer[who](p, x + 1, y + 1);
    }
  },
  // Mound: chunks of a file go from burrow to burrow.
  'mound-hack-the-hill-2'(p, t) {
    const nodes = [
      [-38, -4],
      [0, -4],
      [38, -4],
      [-19, -36],
      [19, -36],
    ] as const;
    const links = [
      [0, 3],
      [3, 1],
      [1, 4],
      [4, 2],
      [3, 4],
      [0, 1],
      [1, 2],
    ] as const;
    // Every now and then one goes dark, and nothing is sent there.
    const turn = t / 2.5;
    const awake = nodes.map((_, i) => {
      const at = i === Math.floor(turn) % 5 ? turn % 1 : 0;
      return 1 - span(at, 0.05, 0.2) + span(at, 0.8, 0.95);
    });
    for (const [a, b] of links)
      p.line(nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1], '#c89a6a');
    links.forEach(([a, b], i) => {
      const u = (t * 0.6 + i * 0.29) % 1;
      const x = nodes[a][0] + (nodes[b][0] - nodes[a][0]) * u;
      const y = nodes[a][1] + (nodes[b][1] - nodes[a][1]) * u;
      const c = i % 2 ? '#ffd050' : '#8ff0a8';
      p.g.save();
      p.g.globalAlpha = Math.min(awake[a], awake[b]);
      p.box(x - 3, y - 3, 7, 7, c, K, '#ffffff');
      p.g.restore();
    });
    nodes.forEach(([x, y], i) => {
      burrow(p, x, y + 5);
      p.g.save();
      p.g.globalAlpha = awake[i];
      p.disc(x, y + 2, 3, '#ffb84a');
      p.rect(x - 3, y + 2, 6, 3, '#ffb84a');
      p.rect(x - 1, y + 1, 2, 4, '#fff0a8');
      p.g.restore();
    });
  },
  // Wonderbyte: a camera looks at a plate and the recipe comes out.
  'wonderbyte-alicehacks'(p, t) {
    const u = (t * 0.4) % 1;
    // One stand carries the camera and the printer.
    p.box(23, -48, 5, 46, '#5a5468', K, '#8d93a6');
    p.box(-20, -51, 34, 5, '#5a5468', K, '#8d93a6');
    p.ellipse(-16, -3, 23, 4, K);
    p.ellipse(-16, -4, 22, 3, '#c8b89a');
    p.ellipse(-16, -5, 22, 3, CREAM);
    burger(p, -16, -4);
    const flash = Math.max(0, 1 - u / 0.14);
    if (flash) {
      p.g.save();
      p.g.globalAlpha = flash * 0.6;
      p.poly(
        [
          [-20, -35],
          [-12, -35],
          [6, -3],
          [-38, -3],
        ],
        '#ffffff'
      );
      p.g.restore();
    }
    p.box(-30, -53, 28, 18, '#3a3248', K, '#8d93a6');
    p.box(-26, -57, 9, 5, '#3a3248', K, '#8d93a6');
    p.rect(-7, -50, 3, 3, flash ? '#ffffff' : '#ffd050');
    p.disc(-16, -43, 7, K);
    p.disc(-16, -43, 6, '#8d93a6');
    p.disc(-16, -43, 5, flash > 0.3 ? '#ffffff' : '#5a9af0');
    p.rect(-19, -46, 2, 2, '#ffffff');
    // The recipe comes down line by line, and drops into the tray.
    const out = Math.min(1, Math.max(0, (u - 0.16) / 0.44));
    const off = Math.max(0, (u - 0.82) / 0.16);
    inside(p, 12, -45, 27, 42, () =>
      p.at(0, -82 + out * 37 + off * off * 42, () => {
        p.box(12, 0, 27, 36, CREAM, K, '#ffffff', '#c8b89a');
        p.rect(16, 4, 17, 2, '#e07a30');
        for (let i = 0; i < 5; i++) {
          p.rect(16, 9 + i * 5, 2, 2, '#8ac07a');
          p.rect(20, 9 + i * 5, i % 2 ? 9 : 14, 2, '#9a8a7a');
        }
      })
    );
    p.box(9, -53, 33, 10, '#8d93a6', K, '#d7dbe6', '#5a5468');
    p.rect(13, -46, 25, 2, K);
    p.rect(35, -50, 3, 2, out > 0 && out < 1 ? '#8ff0a8' : '#5a5468');
    p.box(8, -7, 35, 7, '#8d93a6', K, '#d7dbe6', '#5a5468');
  },
  // Moonqwake: the moon turns, and rings spread from where it shook.
  'moonqwake-space-apps'(p, t) {
    const turn = t * 0.06;
    moonBall(p, 0, -25, 25, turn);
    // It shakes where somebody looks at it, and that place turns along.
    for (const k of [0, 1]) {
      const at = t * 0.4 + k / 2;
      const n = Math.floor(at);
      const place = hash(n, k, 5) * 0.2 - 0.02;
      const from = ((n - k / 2) / 0.4) * 0.06;
      const lat = hash(n, k, 6) - 0.5;
      moonQuake(p, 0, -25, 25, [from + place, lat], turn, at - n);
    }
  },
  // LocalEyes: a map pin that looks around.
  'localeyes-maphacks-2'(p, t) {
    p.poly(
      [
        [-44, 0],
        [-30, -16],
        [32, -16],
        [44, 0],
      ],
      K
    );
    p.poly(
      [
        [-41, -1],
        [-29, -15],
        [31, -15],
        [41, -1],
      ],
      '#8fc48a'
    );
    p.line(-34, -8, 38, -5, CREAM, 2);
    p.line(4, -15, -8, -1, CREAM, 2);
    p.poly(
      [
        [16, -14],
        [28, -14],
        [32, -9],
        [18, -9],
      ],
      '#7ac0e8'
    );
    const hop = Math.abs(Math.sin(t * 2)) * 7;
    p.ellipse(0, -6, 9 - hop * 0.5, 2, 'rgba(23,17,31,0.4)');
    const y = -hop;
    for (const [grow, c] of [
      [1.5, K],
      [0, '#f04a44'],
    ] as const) {
      p.disc(0, -36 + y, 15 + grow, c);
      p.poly(
        [
          [-13 - grow, -31 + y],
          [13 + grow, -31 + y],
          [0, -6 + y + grow],
        ],
        c
      );
    }
    p.disc(0, -36 + y, 10, '#ffffff');
    const a = Math.sin(t * 0.9) * 4;
    p.disc(a, -36 + y + Math.cos(t * 1.4) * 2, 5, '#3f8ae0');
    p.disc(a, -36 + y + Math.cos(t * 1.4) * 2, 2.5, K);
    // Lids that meet in the middle.
    const shut = Math.max(0, 1 - Math.abs((t % 3) - 0.12) / 0.12) * 10;
    inside(p, -11, -46 + y, 22, shut, () => p.disc(0, -36 + y, 10, '#c83048'));
    inside(p, -11, -26 + y - shut, 22, shut, () =>
      p.disc(0, -36 + y, 10, '#c83048')
    );
    for (const [a, b] of [
      [-9, -46],
      [-11, -44],
      [-12, -42],
    ])
      p.rect(a, b + y, 3, 2, '#ff9a8a');
  },
  // DataDefender: a magnifying glass goes over a page and finds the trackers.
  'datadefender-all-in'(p, t) {
    p.box(-38, -48, 76, 48, CREAM, K, '#ffffff', '#c8b89a');
    p.rect(-37, -47, 74, 8, '#5a5468');
    for (let i = 0; i < 3; i++)
      p.disc(-32 + i * 6, -43, 2, ['#ff6a5a', '#ffd050', '#8ff0a8'][i]);
    const gx = Math.sin(t * 0.9) * 24;
    const gy = -22 + Math.sin(t * 1.8) * 8;
    /** Only what is behind the glass, row by row. */
    const seen = (x: number, y: number, w: number, h: number, c: string) => {
      for (let j = 0; j < h; j++) {
        const dy = y + j + 0.5 - gy;
        const half = Math.sqrt(Math.max(0, 100 - dy * dy));
        const from = Math.max(x, gx - half);
        const to = Math.min(x + w, gx + half);
        if (to > from) p.rect(from, y + j, to - from, 1, c);
      }
    };
    for (let i = 0; i < 12; i++) {
      const x = -31 + (i % 4) * 17;
      const y = -34 + Math.floor(i / 4) * 11;
      p.rect(x, y, 12, 5, '#c8bca8');
      // Trackers show themselves there: two eyes in a red face.
      if (![0, 2, 5, 7, 11].includes(i)) continue;
      seen(x - 1, y - 2, 14, 9, '#e23d3d');
      seen(x + 2, y, 3, 3, '#ffffff');
      seen(x + 7, y, 3, 3, '#ffffff');
      seen(x + 3, y + 1, 1, 2, K);
      seen(x + 8, y + 1, 1, 2, K);
      seen(x + 3, y + 5, 6, 1, K);
    }
    p.g.save();
    p.g.translate(gx, gy);
    lens(p, 0, 0);
    p.g.restore();
  },
  // HackTheFeed: a dish pulls in the headlines and they get locked away.
  'hackthefeed-hack-the-hill'(p, t) {
    // It comes in from up there, and that is where the dish looks.
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.55 + k / 3) % 1;
      p.g.globalAlpha = Math.sin(u * Math.PI);
      ring(
        p,
        -26,
        -20,
        44 - u * 30,
        3,
        '#ff9a3c',
        (x, y) => x > 0 && y < 0 && Math.abs(x + y) < Math.hypot(x, y) * 0.62
      );
    }
    p.g.globalAlpha = 1;
    p.poly(
      [
        [-29, -14],
        [-23, -14],
        [-17, 0],
        [-35, 0],
      ],
      K
    );
    p.poly(
      [
        [-28, -13],
        [-24, -13],
        [-19, -1],
        [-33, -1],
      ],
      '#5a5468'
    );
    // What it hears flies over as a story, and into the box.
    let landed = 0;
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.45 + i / 2) % 1;
      const v = Math.min(1, u / 0.8);
      if (v < 1)
        letter(p, -26 + v * 51, -19 - 128 * v * (1 - v) + v * 6, v * TURN);
      landed = Math.max(landed, Math.sin(span(u, 0.76, 0.96) * Math.PI));
    }
    dish(p, -26, -20, Math.sin(t * 0.8) * 0.1);
    p.g.save();
    p.g.translate(0, Math.round(landed * 2));
    p.box(6, -22, 38, 22, '#3f8a5a', K, '#8ff0a8', '#1f5a38');
    p.disc(25, -13, 4, '#ffd050');
    p.rect(24, -13, 2, 6, K);
    for (const x of [9, 38]) p.rect(x, -20, 3, 17, '#2c6a44');
    p.g.restore();
    p.rect(6, -1, 38, 1, K);
  },
};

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
