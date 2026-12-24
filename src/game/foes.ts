/* Everything that wants to hurt you, and the two halves at the bottom. */
import type { Pen } from './pix.ts';
import type { Sprites } from './sprites.ts';
import type { FoeSprite } from './types.ts';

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
  y: number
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
    hp: look === 'bull' ? 2 : 1,
    facing: x % 2 ? 1 : -1,
    t: Math.floor(x * 7) % 90,
    flash: 0,
    fuse: 0,
    dead: false,
  };
}

export interface Ground {
  solid(x: number, y: number): boolean;
  /** Safe to walk on: solid, or a ledge. */
  floor(x: number, y: number): boolean;
}

/** One tick. Returns true when a fuse has burnt down. */
export function stepFoe(
  f: Foe,
  ground: Ground,
  px: number,
  py: number,
  gravity: number
): boolean {
  f.t++;
  if (f.flash > 0) f.flash--;
  const dx = px - f.x;
  const dy = py - f.y;
  if (f.kind === 'fly') {
    const near = Math.hypot(dx, dy) < 105;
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
    return false;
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
        f.vy = Math.abs(dx) < 130 ? -4.4 : -3;
        f.facing = Math.abs(dx) < 130 ? Math.sign(dx) || 1 : -f.facing;
        f.vx = f.facing * 1;
      }
    }
  } else if (standing) {
    let speed = f.look === 'crab' ? 0.7 : 0.42;
    if (
      f.look === 'bull' &&
      Math.abs(dy) < 20 &&
      Math.abs(dx) < 110 &&
      Math.sign(dx) === f.facing
    )
      speed = 1.7;
    if (f.look === 'fuse') {
      if (Math.hypot(dx, dy) < 44) f.fuse++;
      else if (f.fuse > 0) f.fuse--;
      if (f.fuse > 0) speed = 0;
      if (f.fuse > 55) return true;
    }
    const ahead = f.x + f.facing * (f.w / 2 + 2);
    if (ground.solid(ahead, f.y - 4) || !ground.floor(ahead, f.y + 2))
      f.facing = -f.facing;
    f.vx = f.facing * speed;
  }
  if (ground.solid(f.x + f.vx + Math.sign(f.vx) * (f.w / 2), f.y - 4)) f.vx = 0;
  f.x += f.vx;
  if (f.vy < 0 && ground.solid(f.x, f.y - f.h + f.vy)) f.vy = 0;
  f.y += f.vy;
  if (f.vy > 0 && ground.floor(f.x, f.y)) f.y = Math.floor(f.y / 16) * 16;
  return false;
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
  const set = (white ? art.white : art) as Sprites;
  const x = f.x - camX;
  let y = f.y - 1 - camY;
  const t = f.t;
  const flip = f.facing < 0;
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
        g.drawImage(set.wing, 0, -5);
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

/** The two sides of the merge conflict. */
export interface Half {
  x: number;
  y: number;
  vx: number;
  side: -1 | 1;
}

export class Conflict {
  halves: [Half, Half];
  hits = 0;
  state: 'asleep' | 'aim' | 'warn' | 'dash' | 'stunned' | 'done' = 'asleep';
  t = 0;
  flash = 0;
  readonly left: number;
  readonly right: number;
  readonly floor: number;

  constructor(left: number, right: number, floor: number) {
    this.left = left;
    this.right = right;
    this.floor = floor;
    this.halves = [
      { x: left + 30, y: floor - 70, vx: 0, side: -1 },
      { x: right - 30, y: floor - 70, vx: 0, side: 1 },
    ];
  }

  /** Returns 'crash' when they hit each other, 'merged' the last time. */
  step(px: number, py: number): 'crash' | 'merged' | undefined {
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.state === 'asleep' || this.state === 'done') return;
    const [a, b] = this.halves;
    if (this.state === 'aim') {
      const reach = 104 - this.hits * 8;
      const mid = Math.max(
        this.left + reach + 16,
        Math.min(this.right - reach - 16, px)
      );
      for (const h of this.halves) {
        h.x += (mid + h.side * reach - h.x) * 0.06;
        h.y +=
          (Math.min(this.floor, py + 4) - h.y) * 0.07 +
          Math.sin(this.t / 14 + h.side) * 0.25;
      }
      if (this.t > 130 - this.hits * 22) this.set('warn');
    } else if (this.state === 'warn') {
      for (const h of this.halves)
        h.x += h.side * 0.5 + (this.t % 4 < 2 ? 1 : -1);
      if (this.t > 34) {
        this.set('dash');
        const y = (a.y + b.y) / 2;
        a.y = b.y = y;
      }
    } else if (this.state === 'dash') {
      for (const h of this.halves) {
        h.vx = Math.min(5.4, h.vx + 0.32);
        h.x -= h.side * h.vx;
      }
      if (b.x - a.x < 28) {
        this.hits++;
        this.flash = 20;
        a.vx = b.vx = 0;
        this.set(this.hits >= 3 ? 'done' : 'stunned');
        return this.hits >= 3 ? 'merged' : 'crash';
      }
    } else if (this.state === 'stunned') {
      for (const h of this.halves)
        h.x += h.side * Math.max(0, 2.4 - this.t * 0.05);
      if (this.t > 80) this.set('aim');
    }
    return;
  }

  private set(state: Conflict['state']) {
    this.state = state;
    this.t = 0;
    if (state !== 'dash') for (const h of this.halves) h.vx = 0;
  }

  wake() {
    if (this.state === 'asleep') this.set('aim');
  }

  sleep() {
    if (this.state === 'done') return;
    this.hits = 0;
    this.set('asleep');
    this.halves[0].x = this.left + 30;
    this.halves[1].x = this.right - 30;
  }

  draw(p: Pen, camX: number, camY: number, px: number) {
    if (this.state === 'done') return;
    for (const h of this.halves) {
      const x = h.x - camX;
      const y = h.y - camY;
      const mine = h.side < 0;
      const [light, mid, dark] =
        this.flash > 0
          ? ['#ffffff', '#ffffff', '#ffffff']
          : mine
            ? ['#b8ffb0', '#3cae5c', '#14502c']
            : ['#ffc0b0', '#d8443c', '#6a1420'];
      p.box(x - 15, y - 34, 30, 34, mid, '#17111f', light, dark);
      for (let i = 0; i < 4; i++)
        p.rect(x - 12, y - 14 + i * 3, [22, 14, 19, 9][i], 1, dark);
      // Torn edge, facing the other half.
      for (let i = 0; i < 6; i++)
        p.poly(
          [
            [x - h.side * 15, y - 34 + i * 6],
            [x - h.side * 21, y - 31 + i * 6],
            [x - h.side * 15, y - 28 + i * 6],
          ],
          mid
        );
      const look = Math.sign(px - h.x);
      const angry = this.state === 'warn' || this.state === 'dash';
      for (const e of [-6, 5]) {
        p.rect(x + e - 2, y - 28, 6, 7, '#fff4dc');
        if (this.state === 'stunned') p.text('x', x + e - 2, y - 30, '#17111f');
        else p.rect(x + e + look, y - 26, 2, 4, '#17111f');
        if (angry)
          p.line(
            x + e - 3,
            y - (e < 0 ? 31 : 28),
            x + e + 4,
            y - (e < 0 ? 28 : 31),
            '#17111f',
            2
          );
      }
      p.text(mine ? '<<<' : '>>>', x, y - 47, light, {
        align: 'center',
        outline: '#17111f',
      });
    }
  }
}
