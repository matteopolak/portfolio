/*
 * The `X` runs of the rooms, turned into platforms that behave the way their
 * region does (`Gimmick` in types.ts). All of them can be jumped through from
 * below.
 */
import { hash, T, type Pen } from '../engine/pix.ts';
import type { Run } from './generate.ts';
import type { Gimmick, Region } from './types.ts';
import { column, fire, K } from '../engine/parts.ts';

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
/** Flames and beams grow and die down instead of being there at once. */
const glow = (platform: Platform, t: number) => {
  const u = (t + platform.group * 0.7) % 3;
  return Math.max(0.1, Math.min(1, (u - 1.9) / 0.14, (3 - u) / 0.22));
};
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
  const x = p.x - camX + shake;
  const y = p.y - camY;
  const { w } = p;
  pen.g.save();
  pen.g.globalAlpha = p.shown;
  const slab = (h: number) => {
    const r = h > 8 ? 3 : 2;
    pen.round(x - 1, y - 1, w + 2, h + 2, r, K);
    pen.round(x, y, w, h, r - 1, dark);
    pen.round(x, y, w, h - 2, r - 1, mid);
    pen.rect(x + 2, y, w - 4, 1, light);
  };
  const rivets = (at: number) => {
    for (const rx of [x + 3, x + w - 5]) {
      pen.rect(rx, y + at, 2, 2, dark);
      pen.rect(rx, y + at, 1, 1, light);
    }
  };
  if (p.kind === 'conveyor') {
    pen.round(x - 2, y - 1, w + 4, 11, 5, K);
    pen.round(x - 1, y, w + 2, 9, 4, dark);
    pen.rect(x + 3, y, w - 6, 1, light);
    pen.rect(x + 3, y + 1, w - 6, 1, mid);
    for (let i = 0; i < w / 8; i++) {
      const u = (((i * 8 + t * p.belt * 60) % w) + w) % w;
      if (u > 2 && u < w - 5) pen.rect(x + u, y, 3, 2, K);
    }
    for (let i = 5; i < w; i += 11) {
      pen.disc(x + i, y + 5, 3, K);
      pen.disc(x + i, y + 5, 2, mid);
      const a = t * p.belt * 9 + i;
      pen.rect(
        x + i + Math.cos(a) - 0.5,
        y + 5 + Math.sin(a) - 0.5,
        1,
        1,
        light
      );
    }
  } else if (p.kind === 'carrier') {
    // Flies: a rotor on an arm at either end, and air that rushes down.
    const mx = x + w / 2;
    for (const side of [-1, 1]) {
      const rx = mx + side * (w / 2 + 7);
      for (let i = 0; i < 3; i++) {
        const u = (t * 2.6 + i / 3 + (side > 0 ? 0.17 : 0)) % 1;
        pen.g.globalAlpha = p.shown * (1 - u) * 0.5;
        pen.rect(rx - 5 + i * 4, y + 9 + u * 16, 1, 5, light);
      }
      pen.g.globalAlpha = p.shown;
      pen.line(mx + side * (w / 2 - 3), y + 5, rx, y + 2, K, 5);
      pen.line(mx + side * (w / 2 - 3), y + 5, rx, y + 2, mid, 3);
      pen.round(rx - 4, y - 2, 8, 9, 2, K);
      pen.round(rx - 3, y - 1, 6, 7, 1, mid);
      pen.rect(rx - 2, y - 1, 2, 6, light);
      pen.rect(rx - 2, y - 7, 4, 6, K);
      pen.rect(rx - 1, y - 6, 2, 5, light);
      // Two blades seen from the side.
      const blade = Math.abs(Math.cos(t * 23 + side)) * 8 + 2;
      pen.g.globalAlpha = p.shown * 0.35;
      pen.rect(rx - 10, y - 8, 20, 2, light);
      pen.g.globalAlpha = p.shown;
      pen.rect(rx - blade - 1, y - 9, blade * 2 + 2, 4, K);
      pen.rect(rx - blade, y - 8, blade * 2, 2, mid);
      pen.rect(rx - blade, y - 8, blade * 2, 1, light);
    }
    slab(9);
    rivets(3);
    pen.round(mx - 7, y + 3, 14, 3, 1, dark);
    pen.rect(mx - 5, y + 4, 2, 1, Math.floor(t * 2) % 2 ? '#8ff0a8' : K);
  } else if (p.kind === 'columns') {
    column(pen, x + w / 2, y + 7, 26, [dark, mid, light], w - 7);
    slab(8);
  } else if (p.kind === 'beat') {
    slab(9);
    for (let i = 5; i < w - 6; i += 7) {
      pen.round(x + i - 1, y + 2, 6, 4, 1, K);
      pen.rect(x + i, y + 3, 4, 2, p.on ? light : dark);
    }
  } else if (p.kind === 'unroll') {
    slab(10);
    pen.text(String(p.index), x + w / 2 + 1, y - 1, K, { align: 'center' });
  } else if (p.kind === 'reveal' || p.kind === 'crumble') {
    // Stone, no two alike.
    const cut = Math.floor(hash(p.home, 3) * 3);
    slab(9);
    if (p.kind === 'reveal') {
      pen.rect(x + 3, y + 3 + cut, 4, 1, dark);
      pen.rect(x + 9 - cut, y + 6, 4, 1, dark);
      pen.rect(x + 10, y + 2, 1, 2, dark);
    }
    pen.rect(x + 3 + cut * 2, y + 10, 4, 1 + (cut % 2), K);
    if (p.kind === 'crumble') {
      if (p.timer > 0) pen.line(x + 5, y + 1, x + 9, y + 8, K);
      pen.text(
        'ABCDEFGHIJKLMNOPQRST'[Math.floor(hash(p.home, p.homeY) * 20)],
        x + 9,
        y - 1,
        K,
        { align: 'center' }
      );
    }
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
    const s = p.timer > 0 ? p.timer / 3 : Math.sin(t * 3 + p.group);
    if (p.timer > 0) p.timer--;
    pen.round(x - 1, y + s - 1, w + 2, 12 - s, 5, K);
    pen.round(x, y + s, w, 10 - s, 4, dark);
    pen.round(x, y + s, w, 7 - s * 0.7, 3, mid);
    pen.round(x + 4, y + s + 1, w - 8, 2, 1, light);
    for (let i = 9; i < w - 6; i += 13) pen.disc(x + i, y + s + 5, 1.5, light);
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
        K
      );
    const bx = x + w / 2;
    pen.round(bx - 6, y - 5, 12, 7, 3, K);
    pen.round(bx - 5, y - 4, 10, 5, 2, '#5a5468');
    pen.rect(bx - 3, y - 4, 5, 1, '#a8a2bc');
    if (hot(p, t)) {
      const far = glow(p, t);
      pen.g.globalAlpha = 0.3;
      pen.rect(bx - 4 * far, y - 60, 8 * far, 56, '#ff5a5a');
      pen.g.globalAlpha = p.shown;
      pen.rect(bx - 2 * far, y - 60, 4 * far, 56, '#ff5a5a');
      pen.rect(bx - far, y - 60, 2 * far, 56, '#ffe0e0');
    } else if (warning(p, t) && Math.floor(t * 20) % 2)
      pen.rect(bx, y - 60, 1, 56, '#ff5a5a');
    pen.round(bx - 6, y - 67, 12, 9, 3, K);
    pen.round(bx - 5, y - 66, 10, 7, 2, '#5a5468');
    pen.rect(bx - 3, y - 66, 5, 1, '#a8a2bc');
  } else if (p.kind === 'flame') {
    slab(8);
    for (let i = 24; i < w - 8; i += 36) {
      const bx = x + i;
      const grow = hot(p, t) ? glow(p, t) : warning(p, t) ? 0.22 : 0;
      if (grow) fire(pen, bx, y - 5, 4 + grow * 3, 34 * grow, t, i);
      // The burner: a pipe with a crown of holes.
      pen.rect(bx - 3, y - 2, 6, 3, K);
      pen.round(bx - 7, y - 6, 14, 5, 2, K);
      pen.round(bx - 6, y - 5, 12, 3, 1, '#6a6480');
      pen.rect(bx - 4, y - 5, 7, 1, '#b8b2cc');
      for (let k = -4; k < 5; k += 3) pen.rect(bx + k, y - 4, 1, 1, K);
    }
  } else slab(7);
  pen.g.restore();
}
