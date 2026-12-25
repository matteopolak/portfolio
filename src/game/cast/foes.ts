/* The small creatures: tame near the surface, and out to get you further down. */
import { K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import type { Sprites } from '../art/sprites.ts';
import type { FoeSprite } from '../world/types.ts';

export interface Foe {
  kind: 'walk' | 'fly' | 'hop';
  look: FoeSprite;
  x: number;
  /** Feet. */
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  home: number;
  homeY: number;
  hp: number;
  facing: number;
  t: number;
  flash: number;
  fuse: number;
  dead: boolean;
  /** One from the deep: takes more, and attacks. The others only bump. */
  tough: boolean;
  /** Ticks until the attack it is getting ready for, and of a charge. */
  wind: number;
  rush: number;
  /** Ticks until it does anything like that again. */
  rest: number;
}

const sizes: Partial<Record<FoeSprite, [number, number]>> = {
  bug: [13, 9],
  tomato: [10, 11],
  slime: [9, 6],
  spam: [11, 9],
  imp: [10, 10],
  fuse: [9, 12],
  drone: [12, 7],
  moth: [12, 7],
  eye: [9, 9],
  fish: [12, 5],
  bull: [13, 10],
  crab: [11, 7],
  bat: [11, 6],
  ghost: [9, 9],
};

export function makeFoe(
  kind: Foe['kind'],
  look: FoeSprite,
  x: number,
  y: number,
  tough = false
): Foe {
  const [w, h] = sizes[look] ?? [10, 10];
  return {
    kind,
    look,
    x,
    y,
    vx: 0,
    vy: 0,
    w,
    h,
    home: x,
    homeY: y,
    hp: (look === 'bull' ? 2 : 1) * (tough ? 3 : 1),
    facing: x % 2 ? 1 : -1,
    t: Math.floor(x * 7) % 90,
    flash: 0,
    fuse: 0,
    dead: false,
    tough,
    wind: 0,
    rush: 0,
    rest: 60,
  };
}

export interface Ground {
  solid(x: number, y: number): boolean;
  /** Safe to walk on: solid, or a ledge. */
  floor(x: number, y: number): boolean;
}

/** How long it shows what it is about to do. */
const WIND = 40;
/** Those that throw things; the others run at you. */
const shoots = (f: Foe) => f.kind === 'fly' || f.look === 'spam';

/** One tick. Says when a fuse has burnt down, or when it fires. */
export function stepFoe(
  f: Foe,
  ground: Ground,
  px: number,
  py: number,
  gravity: number
): 'burnt' | 'shot' | undefined {
  f.t++;
  if (f.flash > 0) f.flash--;
  const dx = px - f.x;
  const dy = py - f.y;
  if (f.rest > 0) f.rest--;
  if (f.tough && f.look !== 'fuse' && f.kind !== 'hop') {
    const far = Math.hypot(dx, dy);
    if (f.wind > 0) {
      f.vx *= 0.8;
      f.facing = Math.sign(dx) || 1;
      if (--f.wind === 0) {
        f.rest = 130;
        if (shoots(f)) return 'shot';
        f.rush = 44;
      }
      if (f.kind === 'fly') return;
    } else if (
      f.rest === 0 &&
      !f.rush &&
      (shoots(f) ? far < 170 && far > 40 : Math.abs(dy) < 24 && far < 130)
    )
      f.wind = WIND;
  }
  if (f.kind === 'fly') {
    const near = f.tough && Math.hypot(dx, dy) < 125;
    const speed = f.look === 'fish' ? 0.45 : 0.62;
    const tx = near ? px : f.home + Math.sin(f.t / 60) * 30;
    const ty = near ? py - 6 : f.homeY + Math.sin(f.t / 23) * 7;
    const d = Math.max(1, Math.hypot(tx - f.x, ty - f.y));
    f.vx += (((tx - f.x) / d) * speed - f.vx) * 0.05;
    f.vy += (((ty - f.y) / d) * speed - f.vy) * 0.05;
    if (!ground.solid(f.x + f.vx + Math.sign(f.vx) * 6, f.y - 4)) f.x += f.vx;
    else f.vx = -f.vx;
    if (!ground.solid(f.x, f.y + f.vy - (f.vy < 0 ? f.h : 0))) f.y += f.vy;
    else f.vy = -f.vy;
    if (Math.abs(f.vx) > 0.1) f.facing = Math.sign(f.vx);
    return;
  }
  const standing = ground.floor(f.x, f.y + 1) && f.vy >= 0;
  if (standing) {
    f.vy = 0;
    f.y = Math.floor((f.y + 1) / 16) * 16;
  } else f.vy = Math.min(5, f.vy + gravity);
  if (f.kind === 'hop') {
    if (standing) {
      f.vx = 0;
      if (f.t > 75) {
        f.t = Math.floor(Math.random() * 20);
        const after = f.tough && Math.abs(dx) < 150;
        f.vy = after ? -4.8 : -3;
        f.facing = after ? Math.sign(dx) || 1 : -f.facing;
        f.vx = f.facing * (after ? 1.8 : 1);
      }
    }
  } else if (standing) {
    let speed = f.look === 'crab' ? 0.7 : 0.42;
    if (f.wind > 0) speed = 0;
    else if (f.rush > 0) {
      f.rush--;
      speed = f.look === 'bull' ? 3.2 : 2.5;
    }
    if (f.look === 'fuse') {
      if (Math.hypot(dx, dy) < 44) f.fuse++;
      else if (f.fuse > 0) f.fuse--;
      if (f.fuse > 0) speed = 0;
      if (f.fuse > 55) return 'burnt';
    }
    const ahead = f.x + f.facing * (f.w / 2 + 2);
    if (ground.solid(ahead, f.y - 4) || !ground.floor(ahead, f.y + 2)) {
      f.facing = -f.facing;
      f.rush = 0;
    }
    f.vx = f.facing * speed;
  }
  if (ground.solid(f.x + f.vx + Math.sign(f.vx) * (f.w / 2), f.y - 4)) f.vx = 0;
  f.x += f.vx;
  if (f.vy < 0 && ground.solid(f.x, f.y - f.h + f.vy)) f.vy = 0;
  f.y += f.vy;
  if (f.vy > 0 && ground.floor(f.x, f.y)) f.y = Math.floor(f.y / 16) * 16;
  return;
}

/** An exclamation mark that grows until it happens. */
function warn(p: Pen, x: number, y: number, u: number) {
  const high = 5 + Math.round(u * 5);
  const c = u > 0.6 ? '#ff4a34' : '#ffd23d';
  p.rect(x - 2, y - high - 4, 4, high + 1, K);
  p.rect(x - 1, y - high - 3, 2, high - 1, c);
  p.rect(x - 2, y - 3, 4, 4, K);
  p.rect(x - 1, y - 2, 2, 2, c);
}

export function drawFoe(
  p: Pen,
  art: Sprites,
  f: Foe,
  camX: number,
  camY: number
) {
  const { look } = f;
  const { g } = p;
  const white = f.flash > 0 || (f.fuse > 0 && Math.floor(f.fuse / 6) % 2 === 1);
  const set = (white ? art.white : f.tough ? art.mean : art) as Sprites;
  const x = f.x - camX;
  let y = f.y - 1 - camY;
  const t = f.t;
  const flip = f.facing < 0;
  if (f.wind > 0) warn(p, x, y - f.h - 6, 1 - f.wind / WIND);
  // How the body leans and gives, about its feet.
  let tilt = 0;
  let sx = 1;
  let sy = 1;
  const walking = f.kind === 'walk' && Math.abs(f.vx) > 0.05;
  const stride = Math.sin(t / 5);
  if (walking) {
    tilt = stride * 0.07;
    y -= Math.abs(stride) * 1.2;
  } else if (f.kind === 'fly') y -= Math.sin(t / 9) * 2;
  else if (f.kind === 'hop') {
    if (Math.abs(f.vy) > 0.3) sy = 1 + Math.min(0.28, Math.abs(f.vy) * 0.07);
    // Crouches before the jump, breathes until then.
    else if (t > 62) sy = 1 - Math.min(1, (t - 62) / 10) * 0.32;
    else sy = 1 + Math.sin(t / 7) * 0.06;
    sx = 1 / sy;
  }
  if (look === 'fuse' && f.fuse > 0) sx = sy = 1 + f.fuse / 260;
  if (f.wind > 0 && f.kind === 'walk') {
    // Paws the ground, and leans back.
    tilt = -f.facing * 0.2 + Math.sin(t * 0.9) * 0.06;
    sy = 0.9;
  } else if (f.rush > 0) tilt = f.facing * 0.22;

  if (look === 'moth') {
    // Two pairs of wings that close and open around the body.
    const beat = Math.sin(t * 0.55);
    y -= beat * 1.4;
    for (const side of [-1, 1])
      for (const [size, up, late] of [
        [0.7, 1, 0.5],
        [1, -3, 0],
      ] as const) {
        const open = 0.55 + 0.45 * Math.sin(t * 0.55 - late);
        g.save();
        g.translate(x + side * 1.5, y - 6 + up);
        g.scale(side * (0.18 + open * 0.95) * size, size);
        g.rotate(-0.35 + open * 0.55 + (up > 0 ? 0.6 : 0));
        g.drawImage(set.wing, 0, -6);
        g.restore();
      }
    p.sprite(set.moth, x, y, { flip });
    return;
  }
  if (look === 'drone') {
    tilt = Math.max(-0.25, Math.min(0.25, f.vx * 0.16));
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    p.sprite(set.drone, 0, 0, { flip });
    // Rotors.
    for (const side of [-1, 1]) {
      const w = Math.abs(Math.cos(t * 0.9 + side)) * 5 + 1;
      p.rect(side * 5 - w, -10, w * 2, 1, white ? '#ffffff' : '#d7dbe6');
    }
    g.restore();
    return;
  }
  if (look === 'bat') {
    const beat = Math.sin(t * 0.45);
    const wing = beat > 0 ? set.bat1 : set.bat2;
    p.sprite(wing, x, y - beat * 1.5, { flip });
    return;
  }
  if (look === 'eye') {
    // Trails a nerve, and blinks.
    for (let i = 0; i < 7; i++)
      p.rect(
        x - f.vx * i * 1.5 + Math.sin(t / 7 - i * 0.7) * (1 + i * 0.35) - 1,
        y - 2 + i * 1.4,
        2,
        2,
        white ? '#ffffff' : i % 2 ? '#e23d3d' : '#9e2440'
      );
    if (t % 150 < 9) sy = Math.max(0.25, Math.abs((t % 150) - 4.5) / 4.5);
  }
  if (look === 'ghost') sx = 1 + Math.sin(t / 8) * 0.07;
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(sx, sy);
  p.sprite(set[look as 'bug'], 0, 0, { flip });
  g.restore();
  // Feet of their own, one step after the other.
  if (walking && look !== 'bull')
    for (const side of [-1, 1]) {
      const swing = side * stride;
      p.rect(
        f.x - camX + side * f.w * 0.22 + swing * 2 * f.facing - 1.5,
        f.y - camY - 2 - Math.max(0, -Math.cos(t / 5) * side) * 2,
        4,
        2,
        white ? '#ffffff' : '#17111f'
      );
    }
}
