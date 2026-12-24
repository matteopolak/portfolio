/*
 * The halls of fame, under the last row of the cave: one for the jobs, one for
 * the projects and one for the hackathon wins, each with a display for every
 * entry. Shrines in the rooms and at the camp lead to them.
 */
import { hackathonWins } from '../data/hackathon-wins.ts';
import { HALL_ROWS, REGION_H, ROWS, SKY, MAP_W, strata } from './generate.ts';
import { CREAM, K, art, ball, figure, spinner } from './parts.ts';
import { context, makeCanvas, Pen, random, rgb, T } from './pix.ts';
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

function wrap(text: string, size: number) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines.length - 1;
    if (lines[last] && `${lines[last]} ${word}`.length > size) lines.push(word);
    else lines[last] = `${lines[last]} ${word}`.trim();
  }
  return lines;
}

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
    title: win.project,
    x,
    y: floorOf(HALL_ROWS.wins[0]),
    w: 132,
    scale: 1,
    event: win.hackathon.split(' — ')[0],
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
const WIDE = 236;
const HIGH = 142;
function backdrop(region: Region) {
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
  const measure = new Pen(context(makeCanvas(1, 1)));
  const big = measure.width(e.title, 2) <= e.w + 4;
  const w = Math.max(56, measure.width(e.title, big ? 2 : 1) + 26);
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
  if (big) p.head(e.title, 4 + w / 2, 6, ink, { align: 'center' });
  else p.text(e.title, 4 + w / 2, 6, ink, { align: 'center' });
  plates.set(key, plate);
  return plate;
}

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
  const foot = 27;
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
    const turn = t / 3;
    const n = Math.floor(turn) % awards.length;
    const lines = wrap(awards[n], 24);
    const high = y - foot - 38 + (lines.length < 2 ? 6 : 0);
    p.text(event, x, high, light, { align: 'center', outline: K });
    p.g.save();
    if (awards.length > 1)
      p.g.globalAlpha = Math.min(1, (turn % 1) * 9, (1 - (turn % 1)) * 9);
    lines.forEach((line, i) =>
      p.text(line, x, high + 11 + i * 11, CREAM, {
        align: 'center',
        outline: K,
      })
    );
    p.g.restore();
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
  // Foot, a lamp over the frame, and the name on a cloth over its front.
  p.box(left - 8, y - foot, w + 16, foot, '#4a4452', K, '#a8a2b4', '#2b2436');
  p.box(left - 10, y - foot - 2, w + 20, 4, near ? light : mid, K, light);
  const plate = nameplate(e, kind);
  p.g.drawImage(plate, p.snap(x - plate.width / 2), p.snap(y - foot + 1));
  p.rect(x - 1, top - 13, 2, 8, K);
  p.box(x - 12, top - 9, 24, 5, mid, K, light);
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
const spin = (p: Pen, angle: number, draw: () => void) => {
  p.g.save();
  p.g.rotate(angle);
  draw();
  p.g.restore();
};
/** One moving thing per win, about 80 by 50 pixels, standing on 0. */
const emblems: Record<string, Emblem> = {
  // Guard: a shield that lets people through and turns bots away.
  'guard-uottahack-8'(p, t) {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.35 + i / 4) % 1;
      const bot = i % 2;
      const hit = bot && u > 0.42;
      const v = hit ? u - 0.42 : 0;
      const x = hit ? -14 - v * 60 : -58 + u * 116;
      const y = -24 + (i - 1.5) * 7 - (hit ? Math.sin(v * 5) * 16 : 0);
      p.g.save();
      p.g.globalAlpha = Math.min(1, u * 8, (1 - u) * 5);
      p.g.translate(x, y);
      if (hit) p.g.rotate(-v * 9);
      p.box(-5, -4, 10, 8, bot ? '#ff6a5a' : '#8ff0a8', K);
      p.rect(-3, -1, 2, 2, K);
      p.rect(1, -1, 2, 2, K);
      p.g.restore();
    }
    const push = Math.max(0, Math.sin(t * 0.7 * Math.PI)) * 1.5;
    for (const [grow, c] of [
      [2, K],
      [0, '#5a9af0'],
      [-4, '#24508c'],
    ] as const)
      p.poly(
        [
          [-16 - grow + push, -46 - grow],
          [16 + grow + push, -46 - grow],
          [15 + grow + push, -20],
          [push, 0 + grow],
          [-15 - grow + push, -20],
        ],
        c
      );
    p.line(-7 + push, -26, -2 + push, -20, '#ffd050', 3);
    p.line(-2 + push, -20, 8 + push, -33, '#ffd050', 3);
  },
  // uOttaType: two carets write in the same document.
  'uottatype-uottahack-7'(p, t) {
    p.box(-32, -50, 64, 50, CREAM, K, '#ffffff', '#c8b89a');
    const rows = [44, 52, 36, 48, 28];
    const at = (t * 34) % 330;
    let gone = 0;
    rows.forEach((w, i) => {
      const done = Math.max(0, Math.min(w, at - gone));
      p.rect(-26, -43 + i * 8, done, 3, i % 2 ? '#9a94a8' : '#6a6478');
      if (at >= gone && at < gone + w) {
        p.rect(-25 + done, -46 + i * 8, 1, 9, '#e0508a');
        p.box(-25 + done, -52 + i * 8, 14, 7, '#e0508a', K);
      }
      gone += w;
    });
    const other = 20 + Math.sin(t * 1.3) * 12;
    const row = Math.floor(t / 3) % 3;
    p.rect(-26 + other, -46 + row * 8, 1, 9, '#3f8ae0');
    p.box(-26 + other, -52 + row * 8, 12, 7, '#3f8ae0', K);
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
    for (const [a, b] of links)
      p.line(nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1], '#c89a6a');
    links.forEach(([a, b], i) => {
      const u = (t * 0.6 + i * 0.29) % 1;
      const x = nodes[a][0] + (nodes[b][0] - nodes[a][0]) * u;
      const y = nodes[a][1] + (nodes[b][1] - nodes[a][1]) * u;
      p.box(x - 3, y - 3, 7, 7, i % 2 ? '#ffd050' : '#8ff0a8', K);
    });
    nodes.forEach(([x, y], i) => {
      const down = i === Math.floor(t / 2.5) % 5;
      ball(
        p,
        x,
        y,
        10,
        7,
        down
          ? ['#4a3a3a', '#5a4848', '#6a5656']
          : ['#6b4128', '#94603a', '#b98a52']
      );
      p.ellipse(x, y + 2, 4, 3, down ? '#2a1a1a' : '#ffe08a');
    });
  },
  // Wonderbyte: a camera looks at a plate and the recipe comes out.
  'wonderbyte-alicehacks'(p, t) {
    const u = (t * 0.4) % 1;
    p.ellipse(-16, -4, 22, 5, K);
    p.ellipse(-16, -5, 21, 4, CREAM);
    ball(p, -16, -12, 12, 7, ['#a8481c', '#e07a30', '#ffb060']);
    for (let i = 0; i < 3; i++)
      p.rect(
        -22 + i * 5 + Math.sin(t * 3 + i) * 1.5,
        -24 - ((t * 9 + i * 4) % 10),
        1,
        4,
        '#e8d8c8'
      );
    if (u < 0.12) p.disc(-16, -14, 26 * (1 - u * 4), 'rgba(255,255,255,0.4)');
    p.box(-30, -52, 28, 18, '#3a3248', K, '#8d93a6');
    p.disc(-16, -42, 7, K);
    p.disc(-16, -42, 5, u < 0.12 ? '#ffffff' : '#5a9af0');
    p.rect(-19, -45, 2, 2, '#ffffff');
    const out = Math.min(1, Math.max(0, (u - 0.15) * 2.2));
    p.box(12, -46, 26, 40 * out + 2, CREAM, K);
    for (let i = 0; i < 6 * out - 0.5; i++)
      p.rect(16, -40 + i * 6, i % 2 ? 12 : 17, 2, i ? '#9a8a7a' : '#e07a30');
    p.box(9, -52, 32, 8, '#8d93a6', K, '#d7dbe6');
  },
  // MoonQwake: the moon turns, and rings spread from where it shook.
  'moonqwake-space-apps'(p, t) {
    p.disc(0, -25, 26, K);
    p.disc(0, -25, 25, '#8d93a6');
    p.g.save();
    p.g.beginPath();
    p.g.arc(0, -25, 25, 0, 7);
    p.g.clip();
    for (let i = 0; i < 9; i++) {
      const x = ((i * 23 + t * 7) % 74) - 37;
      const y = -46 + ((i * 17) % 42);
      p.disc(x, y, 3 + (i % 3) * 2, '#747a90');
      p.disc(x + 1, y + 1, 2 + (i % 3) * 2, '#a4aabc');
    }
    p.g.strokeStyle = '#ff7a4a';
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.5 + k / 3) % 1;
      p.g.globalAlpha = 1 - u;
      p.g.lineWidth = 2;
      p.g.beginPath();
      p.g.arc(-6, -28, u * 30, 0, 7);
      p.g.stroke();
    }
    p.g.globalAlpha = 0.35;
    p.disc(16, -15, 30, 'rgba(20,16,40,0.4)');
    p.g.restore();
    p.disc(-6, -28, 2, '#ffe08a');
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
    if (t % 3 < 0.13) p.disc(0, -36 + y, 10, '#c83048');
  },
  // DataDefender: a magnifying glass goes over a page and finds the trackers.
  'datadefender-all-in'(p, t) {
    p.box(-38, -48, 76, 48, CREAM, K, '#ffffff', '#c8b89a');
    p.rect(-37, -47, 74, 8, '#5a5468');
    for (let i = 0; i < 3; i++)
      p.disc(-32 + i * 6, -43, 2, ['#ff6a5a', '#ffd050', '#8ff0a8'][i]);
    const gx = Math.sin(t * 0.9) * 24;
    const gy = -22 + Math.sin(t * 1.8) * 8;
    for (let i = 0; i < 12; i++) {
      const x = -31 + (i % 4) * 17;
      const y = -34 + Math.floor(i / 4) * 11;
      const bad = i % 5 === 2;
      const found = Math.hypot(x + 5 - gx, y + 3 - gy) < 13;
      p.rect(x, y, 12, 5, bad && found ? '#e23d3d' : '#c8bca8');
      if (bad && found)
        p.text('!', x + 6, y - 2, '#ffffff', { align: 'center' });
    }
    p.g.save();
    p.g.translate(gx, gy);
    p.g.lineCap = 'round';
    for (const [w, c] of [
      [5, K],
      [3, '#ffd050'],
    ] as const) {
      p.g.strokeStyle = c;
      p.g.lineWidth = w;
      p.g.beginPath();
      p.g.arc(0, 0, 11, 0, 7);
      p.g.moveTo(8, 8);
      p.g.lineTo(18, 18);
      p.g.stroke();
    }
    p.g.fillStyle = 'rgba(143,220,244,0.25)';
    p.g.beginPath();
    p.g.arc(0, 0, 10, 0, 7);
    p.g.fill();
    p.g.restore();
  },
  // HackTheFeed: a dish pulls in the headlines and they get locked away.
  'hackthefeed-hack-the-hill'(p, t) {
    p.g.lineCap = 'butt';
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.7 + k / 3) % 1;
      p.g.strokeStyle = '#ff9a3c';
      p.g.lineWidth = 3;
      p.g.globalAlpha = Math.sin(u * Math.PI);
      p.g.beginPath();
      p.g.arc(-26, -18, 34 - u * 26, -Math.PI / 2, 0);
      p.g.stroke();
    }
    p.g.globalAlpha = 1;
    p.g.save();
    p.g.translate(-26, -18);
    spin(p, Math.sin(t * 0.8) * 0.12, () => {
      p.ellipse(0, 0, 8, 12, K);
      p.ellipse(0, 0, 6, 10, '#d7dbe6');
      p.rect(0, -1, 9, 2, '#8d93a6');
      p.disc(10, 0, 2, '#ff9a3c');
    });
    p.g.restore();
    p.rect(-29, -9, 5, 9, '#5a5468');
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.3 + i / 3) % 1;
      const y = -52 + u * 34;
      p.g.globalAlpha = Math.min(1, u * 5);
      if (u < 0.9) p.box(10, y, 30, 9, CREAM, K);
      if (u < 0.9) p.rect(13, y + 3, 20 - i * 4, 2, '#5a5468');
      p.g.globalAlpha = 1;
    }
    p.box(6, -22, 38, 22, '#3f8a5a', K, '#8ff0a8', '#1f5a38');
    p.disc(25, -13, 4, '#ffd050');
    p.rect(24, -12, 2, 6, K);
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
