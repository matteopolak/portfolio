/*
 * The `X` runs of the rooms, turned into platforms that behave the way their
 * region does (`Gimmick` in types.ts). All of them can be jumped through from
 * below.
 */
import { hash, T, type Pen } from './pix.ts';
import type { Run } from './generate.ts';
import type { Gimmick, Region } from './types.ts';

export interface Platform {
  kind: Gimmick;
  region: Region;
  x: number;
  y: number;
  w: number;
  /** How far it moved this tick; it carries whoever stands on it. */
  dx: number;
  dy: number;
  /** Can be stood on right now. */
  on: boolean;
  /** 0 is gone, 1 is there; for drawing. */
  shown: number;
  /** Speed of a belt. */
  belt: number;
  home: number;
  homeY: number;
  range: number;
  index: number;
  group: number;
  /** Ticks, meaning depends on the kind. */
  timer: number;
  ridden: boolean;
}

export const BEAT = 1.15;

export function makePlatforms(run: Run, region: Region): Platform[] {
  const x = run.x * T;
  const y = run.y * T;
  const w = run.length * T;
  const make = (
    from: number,
    width: number,
    index: number,
    more: Partial<Platform> = {}
  ): Platform => ({
    kind: region.gimmick,
    region,
    x: from,
    y,
    w: width,
    dx: 0,
    dy: 0,
    on: true,
    shown: 1,
    belt: 0,
    home: from,
    homeY: y,
    range: 0,
    index,
    group: run.index,
    timer: 0,
    ridden: false,
    ...more,
  });
  switch (region.gimmick) {
    case 'conveyor':
      return [make(x, w, 0, { belt: run.index % 2 ? 0.55 : -0.55 })];
    case 'carrier': {
      const width = 38;
      return [
        make(x + w / 2 - width / 2, width, 0, {
          range: Math.max(20, w / 2 - width / 2 + 14),
        }),
      ];
    }
    case 'columns':
    case 'unroll':
    case 'reveal':
    case 'crumble':
      return Array.from({ length: run.length }, (_, i) =>
        make(x + i * T, T, i, { timer: 0 })
      );
    case 'beat':
    case 'cull': {
      const size = 2 * T;
      const count = Math.max(2, Math.round(w / size));
      return Array.from({ length: count }, (_, i) =>
        make(x + (i * w) / count, w / count - 2, i)
      );
    }
    default:
      return [make(x, w, 0)];
  }
}

export interface Around {
  t: number;
  x: number;
  y: number;
  facing: number;
}

/** Where the flames and beams are, for hurting the player. */
export const hot = (platform: Platform, t: number) =>
  (t + platform.group * 0.7) % 3 > 1.9;
const warning = (platform: Platform, t: number) => {
  const u = (t + platform.group * 0.7) % 3;
  return u > 1.4 && u <= 1.9;
};

export function stepPlatform(
  p: Platform,
  all: readonly Platform[],
  me: Around
) {
  const px = p.x;
  const py = p.y;
  if (p.kind === 'carrier')
    p.x = p.home + Math.sin(me.t * 0.8 + p.group) * p.range;
  else if (p.kind === 'columns')
    p.y = p.homeY + Math.sin(me.t * 0.9 + p.index * 0.9 + p.group) * 13;
  else if (p.kind === 'beat') {
    const u = me.t / BEAT;
    p.on = (Math.floor(u) + p.index) % 2 === 0;
    // Blinks shortly before it goes, and shows faintly before it comes.
    const left = 1 - (u % 1);
    p.shown = p.on
      ? left < 0.28 && Math.floor(left * 28) % 2
        ? 0.5
        : 1
      : 0.18;
  } else if (p.kind === 'unroll') {
    const run = all.filter((o) => o.group === p.group);
    const anchor = p.index === 0 || p.index === run.length - 1;
    if (anchor && p.ridden)
      for (const o of run)
        if (o.timer <= 270) o.timer = 330 + Math.abs(o.index - p.index) * 7;
    if (p.timer > 0) p.timer--;
    if (p.ridden && !anchor) p.timer = Math.max(p.timer, 50);
    p.on = anchor || (p.timer > 0 && p.timer <= 330);
    p.shown = p.on
      ? p.timer > 0 && p.timer < 60 && !anchor && p.timer % 10 < 5
        ? 0.5
        : 1
      : 0;
  } else if (p.kind === 'reveal') {
    const d = Math.hypot(me.x - p.x - T / 2, (me.y - p.y) * 0.8);
    p.shown += ((d < 50 ? 1 : 0) - p.shown) * 0.2;
    p.on = p.shown > 0.5;
  } else if (p.kind === 'cull') {
    const ahead = (p.x + p.w / 2 - me.x) * me.facing > -10;
    p.on = p.ridden || ahead;
    p.shown += ((p.on ? 1 : 0.12) - p.shown) * 0.3;
  } else if (p.kind === 'crumble') {
    if (p.ridden && p.timer === 0) p.timer = 1;
    if (p.timer > 0) p.timer++;
    if (p.timer > 32) {
      p.on = false;
      p.shown = Math.max(0, 1 - (p.timer - 32) / 18);
      p.y = p.homeY + (p.timer - 32) ** 2 / 14;
    }
    if (p.timer > 200) {
      p.timer = 0;
      p.y = p.homeY;
      p.on = true;
      p.shown = 1;
    }
  }
  p.dx = p.x - px;
  p.dy = p.kind === 'crumble' ? 0 : p.y - py;
  p.ridden = false;
}

/**
 * Slow movers are drawn between pixels, or they would visibly tick along one
 * big pixel at a time.
 */
export const glides = (p: Platform) =>
  p.kind === 'carrier' || p.kind === 'columns';

export function drawPlatform(
  pen: Pen,
  p: Platform,
  camX: number,
  camY: number,
  t: number
) {
  if (p.shown < 0.05) return;
  const [light, mid, dark] = p.region.platform;
  const shake =
    p.kind === 'crumble' && p.timer > 0 && p.timer <= 32
      ? p.timer % 4 < 2
        ? 1
        : -1
      : 0;
  const x = Math.round(p.x) - camX + shake;
  const y = Math.round(p.y) - camY;
  const { w } = p;
  pen.g.save();
  pen.g.globalAlpha = p.shown;
  if (glides(p)) pen.g.translate(p.x - Math.round(p.x), p.y - Math.round(p.y));
  const slab = (h: number) => {
    pen.rect(x - 1, y - 1, w + 2, h + 2, '#17111f');
    pen.rect(x, y, w, h, mid);
    pen.rect(x, y, w, 1, light);
    pen.rect(x, y + h - 2, w, 2, dark);
  };
  if (p.kind === 'conveyor') {
    slab(8);
    pen.rect(x, y + 2, w, 4, dark);
    for (let i = 0; i < w / 8; i++) {
      const u = (((i * 8 + t * p.belt * 60) % w) + w) % w;
      pen.rect(x + u, y + 3, 3, 2, light);
    }
    for (let i = 5; i < w; i += 14) pen.disc(x + i, y + 9, 3, mid);
  } else if (p.kind === 'carrier') {
    pen.rect(x + w / 2, y - 22, 1, 22, '#17111f');
    pen.line(x + 2, y, x + w / 2, y - 14, dark);
    pen.line(x + w - 3, y, x + w / 2, y - 14, dark);
    slab(8);
  } else if (p.kind === 'columns') {
    pen.rect(x + 3, y + 6, w - 6, 26, dark);
    pen.rect(x + 4, y + 6, 2, 26, mid);
    slab(8);
  } else if (p.kind === 'beat') {
    slab(9);
    if (p.on)
      for (let i = 4; i < w - 4; i += 7) pen.rect(x + i, y + 3, 4, 2, light);
  } else if (p.kind === 'unroll') {
    slab(10);
    pen.text(String(p.index), x + w / 2 + 1, y, '#17111f', { align: 'center' });
  } else if (p.kind === 'reveal' || p.kind === 'crumble') {
    slab(8);
    pen.rect(x + 4, y + 3, 3, 1, dark);
    pen.rect(x + 9, y + 4, 4, 1, dark);
    if (p.kind === 'crumble')
      pen.text(
        'ABCDEFGHIJKLMNOPQRST'[Math.floor(hash(p.home, p.homeY) * 20)],
        x + 9,
        y - 1,
        dark,
        { align: 'center' }
      );
  } else if (p.kind === 'cull') {
    pen.rect(x, y, w, 1, light);
    pen.rect(x, y + 8, w, 1, mid);
    for (let i = 0; i <= w; i += 8)
      pen.rect(x + Math.min(i, w - 1), y, 1, 9, mid);
    if (p.on) {
      pen.g.globalAlpha = p.shown * 0.65;
      pen.rect(x, y, w, 9, mid);
      pen.g.globalAlpha = p.shown;
      pen.rect(x, y, w, 2, light);
    }
  } else if (p.kind === 'bounce') {
    const s =
      p.timer > 0
        ? Math.round(p.timer / 3)
        : Math.round(Math.sin(t * 3 + p.group));
    if (p.timer > 0) p.timer--;
    pen.rect(x - 1, y + s - 1, w + 2, 11 - s, '#17111f');
    pen.rect(x, y + s, w, 9 - s, mid);
    pen.rect(x + 2, y + s, w - 4, 2, light);
    pen.rect(x, y + 7, w, 2, dark);
    for (let i = 6; i < w - 4; i += 13) pen.rect(x + i, y + s + 4, 2, 1, light);
  } else if (p.kind === 'laser') {
    slab(8);
    for (let i = 0; i < w; i += 8)
      pen.poly(
        [
          [x + i, y + 6],
          [x + i + 4, y + 6],
          [x + i + 7, y + 2],
          [x + i + 3, y + 2],
        ],
        '#17111f'
      );
    const bx = x + w / 2;
    pen.box(bx - 5, y - 4, 10, 5, '#5a5468');
    if (hot(p, t)) {
      pen.rect(bx - 2, y - 60, 4, 56, '#ff5a5a');
      pen.rect(bx - 1, y - 60, 2, 56, '#ffe0e0');
    } else if (warning(p, t) && Math.floor(t * 20) % 2)
      pen.rect(bx, y - 60, 1, 56, '#ff5a5a');
    pen.box(bx - 5, y - 66, 10, 6, '#5a5468');
  } else if (p.kind === 'flame') {
    slab(8);
    for (let i = 24; i < w - 8; i += 36) {
      pen.box(x + i - 5, y - 3, 10, 4, '#5a5468');
      if (hot(p, t)) {
        const h = 26 + (Math.floor(t * 20 + i) % 3) * 3;
        pen.poly(
          [
            [x + i - 6, y - 3],
            [x + i, y - 3 - h],
            [x + i + 6, y - 3],
          ],
          '#f07f2e'
        );
        pen.poly(
          [
            [x + i - 3, y - 3],
            [x + i, y - h * 0.6],
            [x + i + 3, y - 3],
          ],
          '#ffe08a'
        );
      } else if (warning(p, t))
        pen.rect(x + i - 1, y - 6 - (Math.floor(t * 16) % 3), 2, 3, '#ffc93d');
    }
  } else slab(7);
  pen.g.restore();
}
