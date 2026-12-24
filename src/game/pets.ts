/*
 * Animals that can be made friends with. A tame one follows the hero: it walks
 * and jumps as far as it can, and turns into a light for the rest of the way.
 */
import { art, K } from './parts.ts';
import type { Pen } from './pix.ts';

export const petKinds = ['dog', 'cat', 'rabbit', 'duck'] as const;
export type PetKind = (typeof petKinds)[number];

/** How often each wants to be petted before it trusts anyone. */
const shy: Record<PetKind, number> = { dog: 1, cat: 3, rabbit: 2, duck: 1 };
/** The room each lives in; without one, at the camp. */
export const petHomes: Record<PetKind, string | undefined> = {
  dog: undefined,
  cat: undefined,
  rabbit: 'moonqwake',
  duck: 'uoplan',
};

export interface Pet {
  kind: PetKind;
  x: number;
  /** Feet. */
  y: number;
  vx: number;
  vy: number;
  facing: number;
  home: number;
  tame: boolean;
  love: number;
  t: number;
  /** Ticks with nothing to do: sits down, and then falls asleep. */
  idle: number;
  /** Ticks it has been stuck, and of its flight as a light. */
  lost: number;
  light: number;
  from: { x: number; y: number };
  /** Ticks left of being happy, and until it helps again. */
  joy: number;
  work: number;
  air: boolean;
}

export const makePet = (
  kind: PetKind,
  x: number,
  y: number,
  tame: boolean
): Pet => ({
  kind,
  x,
  y,
  vx: 0,
  vy: 0,
  facing: 1,
  home: x,
  tame,
  love: 0,
  t: x % 100,
  idle: 0,
  lost: 0,
  light: 0,
  from: { x, y },
  joy: 0,
  work: 400,
  air: false,
});

/** Returns true when that has won it over. */
export function stroke(pet: Pet) {
  pet.joy = 80;
  pet.idle = 100;
  if (pet.tame || ++pet.love < shy[pet.kind]) return false;
  pet.tame = true;
  return true;
}

export interface Around {
  me: { x: number; y: number; air: number; facing: number };
  /** Which one it is, so that they do not all stand in one place. */
  n: number;
  gravity: number;
  solid(x: number, y: number): boolean;
  floor(x: number, y: number): boolean;
  /** Something small to pounce on. */
  prey?: { x: number; y: number };
}

const FLIGHT = 40;

export function stepPet(pet: Pet, on: Around) {
  const { me } = on;
  pet.t++;
  if (pet.joy > 0) pet.joy--;
  if (pet.work > 0) pet.work--;
  if (pet.light > 0) {
    // On its way through the air, to where he is by then.
    pet.light--;
    const u = 1 - pet.light / FLIGHT;
    const soft = u * u * (3 - 2 * u);
    pet.x = pet.from.x + (me.x - me.facing * 6 - pet.from.x) * soft;
    pet.y =
      pet.from.y + (me.y - pet.from.y) * soft - Math.sin(u * Math.PI) * 18;
    if (pet.light === 0) {
      Object.assign(pet, { vx: 0, vy: 0, lost: 0, idle: 0 });
      pet.y = me.y;
    }
    return;
  }
  const far = Math.hypot(me.x - pet.x, me.y - pet.y);
  const side = pet.x < me.x ? -1 : 1;
  let goal = pet.home + Math.sin(pet.t / 210) * 26;
  let speed = 0.5;
  if (pet.tame) {
    goal = me.x + side * (20 + on.n * 13);
    speed = far > 70 ? 2.7 : 1.7;
    if (on.prey) {
      goal = on.prey.x;
      speed = 3.1;
    }
  } else if (far < 60) goal = pet.x;
  const dx = goal - pet.x;
  const go = Math.abs(dx) > (on.prey ? 4 : pet.tame ? 9 : 5);
  const standing = pet.vy >= 0 && on.floor(pet.x, pet.y + 1);
  pet.air = !standing;
  const way = Math.sign(dx);
  pet.vx += ((go ? way * speed : 0) - pet.vx) * (standing ? 0.2 : 0.08);
  if (Math.abs(pet.vx) < 0.05) pet.vx = 0;
  if (Math.abs(pet.vx) > 0.25) pet.facing = Math.sign(pet.vx);
  else if (!pet.tame && far < 60) pet.facing = -side;
  pet.idle = go ? 0 : pet.idle + 1;

  if (standing) {
    pet.vy = 0;
    pet.y = Math.floor((pet.y + 1) / 16) * 16;
    const ahead = pet.x + way * 9;
    const wall = go && on.solid(ahead, pet.y - 4);
    const gap =
      go && !on.floor(ahead, pet.y + 3) && !on.floor(ahead, pet.y + 19);
    const above =
      pet.tame && me.y < pet.y - 20 && me.air < 3 && Math.abs(dx) < 60;
    if (wall || (gap && pet.tame) || above) pet.vy = above ? -5.2 : -4.4;
    // Rabbits only know one way to walk.
    else if (pet.kind === 'rabbit' && go) pet.vy = -2.2;
    if (gap && !pet.tame) pet.vx = 0;
  }
  pet.vy = Math.min(5, pet.vy + 0.27 * on.gravity);
  if (pet.kind === 'duck' && pet.vy > 1.2) pet.vy = 1.2;
  if (on.solid(pet.x + pet.vx + Math.sign(pet.vx) * 5, pet.y - 4)) pet.vx = 0;
  pet.x += pet.vx;
  if (pet.vy < 0 && on.solid(pet.x, pet.y - 10 + pet.vy)) pet.vy = 0;
  pet.y += pet.vy;
  if (pet.vy > 0 && on.floor(pet.x, pet.y)) pet.y = Math.floor(pet.y / 16) * 16;

  if (!pet.tame) return;
  pet.lost = far > 90 ? pet.lost + 1 : Math.max(0, pet.lost - 2);
  if (far > 260 || pet.lost > 100) {
    pet.light = FLIGHT;
    pet.from = { x: pet.x, y: pet.y };
  }
}

// --- Looks -----------------------------------------------------------------

interface Look {
  body: ReturnType<typeof art>;
  /** Where the head is on the body, from its feet. */
  head: ReturnType<typeof art>;
  at: readonly [number, number];
  legs: string;
  /** How far apart they are, and how long. */
  span: number;
  leg: number;
  /** Small enough for thin legs. */
  thin?: boolean;
}

const looks: Record<PetKind, Look> = {
  dog: {
    legs: '#c87a3c',
    span: 4,
    leg: 4,
    at: [6, -9],
    body: art(18, 11, 9, 10, (p) => {
      p.round(1, 1, 16, 9, 4, K);
      p.round(2, 2, 14, 7, 3, '#d98a48');
      p.round(3, 2, 10, 3, 1, '#f0ac6a');
      p.rect(5, 7, 9, 2, '#fff0d8');
      // A collar with a tag.
      p.rect(13, 2, 2, 6, '#e23d3d');
      p.rect(13, 7, 2, 2, '#ffc93d');
    }),
    head: art(17, 14, 6, 10, (p) => {
      p.round(2, 1, 11, 11, 4, K);
      p.round(3, 2, 9, 9, 3, '#e89a56');
      p.round(9, 5, 7, 6, 2, K);
      p.round(9, 6, 6, 4, 1, '#fff0d8');
      p.rect(14, 5, 2, 2, K);
      p.rect(8, 4, 2, 3, K);
      p.rect(8, 4, 1, 1, '#ffffff');
      p.round(1, 1, 5, 9, 2, K);
      p.round(2, 2, 3, 7, 1, '#8a4a24');
    }),
  },
  cat: {
    legs: '#6a667e',
    span: 3,
    leg: 3,
    thin: true,
    at: [4, -6],
    body: art(12, 7, 6, 6, (p) => {
      p.round(0, 0, 12, 7, 3, K);
      p.round(1, 1, 10, 5, 2, '#5c586e');
      p.rect(3, 1, 6, 1, '#8a869c');
      for (const x of [3, 5, 7]) p.rect(x, 1, 1, 2, '#3a3648');
      p.rect(8, 4, 3, 2, '#fff4ec');
    }),
    head: art(11, 11, 5, 8, (p) => {
      // Two pointed ears.
      for (const x of [0, 6]) {
        p.rect(x + 1, 0, 2, 5, K);
        p.rect(x, 1, 4, 5, K);
        p.rect(x + 1, 1, 1, 3, '#6a667e');
        p.rect(x + 2, 2, 1, 2, '#f0a0b0');
      }
      p.round(0, 3, 10, 8, 3, K);
      p.round(1, 4, 8, 6, 2, '#6a667e');
      p.rect(3, 4, 4, 1, '#a09cb2');
      p.rect(4, 8, 4, 2, '#fff4ec');
      for (const x of [3, 7]) {
        p.rect(x, 6, 1, 2, '#b8f07a');
        p.rect(x + 1, 6, 1, 2, K);
      }
      p.rect(6, 8, 1, 1, '#f08a9a');
    }),
  },
  rabbit: {
    legs: '#d8d0dc',
    span: 3,
    leg: 2,
    at: [4, -7],
    body: art(15, 11, 7.5, 10, (p) => {
      p.disc(2, 6, 3, K);
      p.disc(2, 6, 2, '#ffffff');
      p.round(2, 1, 12, 10, 5, K);
      p.round(3, 2, 10, 8, 4, '#efe8f2');
      p.round(4, 6, 6, 4, 2, '#cfc4d8');
      p.rect(5, 2, 5, 1, '#ffffff');
    }),
    head: art(12, 17, 5, 13, (p) => {
      for (const x of [1, 5]) {
        p.round(x, 0, 4, 10, 2, K);
        p.rect(x + 1, 1, 2, 8, '#efe8f2');
        p.rect(x + 2, 2, 1, 6, '#f4a8b8');
      }
      p.round(0, 7, 11, 9, 4, K);
      p.round(1, 8, 9, 7, 3, '#f8f2fa');
      p.rect(6, 10, 2, 3, K);
      p.rect(6, 10, 1, 1, '#ffffff');
      p.rect(9, 11, 1, 1, '#f08a9a');
      p.rect(4, 13, 2, 1, '#f8c0cc');
    }),
  },
  duck: {
    legs: '#f0802c',
    span: 2,
    leg: 3,
    at: [4, -8],
    body: art(18, 11, 9, 10, (p) => {
      p.poly(
        [
          [0, 1],
          [6, 5],
          [3, 9],
        ],
        K
      );
      p.round(1, 3, 16, 8, 4, K);
      p.round(2, 4, 14, 6, 3, '#ffd23d');
      p.rect(2, 3, 2, 3, '#ffd23d');
      p.round(5, 4, 7, 4, 2, '#e8a42c');
      p.rect(6, 4, 5, 1, '#fff0a0');
      p.rect(12, 4, 3, 2, '#fff0a0');
    }),
    head: art(15, 11, 4, 8, (p) => {
      p.round(0, 0, 10, 10, 4, K);
      p.round(1, 1, 8, 8, 3, '#ffdc50');
      p.rect(2, 1, 4, 1, '#fff4b0');
      p.round(8, 4, 7, 4, 1, K);
      p.rect(8, 5, 6, 1, '#ff9a3c');
      p.rect(8, 6, 5, 1, '#d86a1c');
      p.rect(5, 3, 2, 3, K);
      p.rect(5, 3, 1, 1, '#ffffff');
    }),
  },
};
const heart = art(9, 8, 4.5, 4, (p) => {
  for (const [x, y, w] of [
    [1, 0, 3],
    [5, 0, 3],
    [0, 1, 9],
    [0, 2, 9],
    [0, 3, 9],
    [1, 4, 7],
    [2, 5, 5],
    [3, 6, 3],
  ])
    p.rect(x, y, w, 2, K);
  for (const [x, y, w] of [
    [2, 1, 2],
    [5, 1, 2],
    [1, 2, 7],
    [2, 3, 5],
    [3, 4, 3],
    [4, 5, 1],
  ])
    p.rect(x, y, w, 1, '#ff6a88');
  p.rect(2, 2, 1, 1, '#ffffff');
});

export function drawPet(p: Pen, pet: Pet, x: number, y: number) {
  const { g } = p;
  const { t, kind } = pet;
  if (pet.light > 0) {
    p.disc(x, y - 6, 4 + (t % 6 < 3 ? 1 : 0), '#8fffe0');
    p.disc(x, y - 6, 2, '#ffffff');
    return;
  }
  const look = looks[kind];
  const going = Math.abs(pet.vx) > 0.25;
  const sleeps = pet.idle > 900;
  const sits = pet.idle > 150 && !sleeps && kind !== 'duck';
  const low = sleeps ? look.leg : sits ? look.leg * 0.5 : 0;
  const stride = t * (Math.abs(pet.vx) > 2 ? 0.55 : 0.36);
  const bob = going && !pet.air ? Math.abs(Math.sin(stride)) * 1.4 : 0;
  const breath = Math.sin(t / (sleeps ? 26 : 15)) * 0.5;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.scale(pet.facing, 1);
  // Tail first: it is behind everything.
  const wag =
    kind === 'dog'
      ? Math.sin(t * (pet.joy || pet.tame ? 0.5 : 0.2)) * (pet.joy ? 5 : 3)
      : Math.sin(t / 17) * 3;
  const base = -look.leg - 4 - bob + low;
  if (kind === 'dog') {
    p.line(-7, base, -12 + wag * 0.3, base - 6 + Math.abs(wag) * 0.4, K, 4);
    p.line(
      -7,
      base,
      -12 + wag * 0.3,
      base - 6 + Math.abs(wag) * 0.4,
      '#f0ac6a',
      2
    );
  } else if (kind === 'cat')
    for (const [w, c] of [
      [3, K],
      [1, '#8a869c'],
    ] as const)
      for (let i = 0; i < 9; i++)
        p.rect(
          -4 - Math.sin(i / 3) * 4 - w / 2 + (wag * i) / 16,
          base + 1 - i * 0.8 - w / 2,
          w,
          w,
          c
        );
  // Four legs, or two.
  const pairs = kind === 'duck' ? [0] : [-look.span, look.span];
  if (!sleeps)
    for (const back of [true, false])
      for (const lx of pairs) {
        const turn = stride + (lx < 0 ? 0 : 1.9) + (back ? Math.PI : 0);
        const swing = pet.air
          ? lx < 0
            ? -3
            : 3
          : going
            ? Math.sin(turn) * 3
            : 0;
        const up = going && !pet.air ? Math.max(0, Math.cos(turn)) * 2 : 0;
        const from = -look.leg - bob + low;
        p.line(
          lx + (back ? 1 : -1),
          from,
          lx + swing + (back ? 1 : -1),
          -1 - up,
          K,
          look.thin ? 3 : 4
        );
        p.line(
          lx + (back ? 1 : -1),
          from,
          lx + swing + (back ? 1 : -1),
          -1 - up,
          look.legs,
          look.thin ? 1 : 2
        );
      }
  const lean = pet.air ? Math.max(-0.3, Math.min(0.3, pet.vy * 0.07)) : 0;
  // A cat sits upright.
  const sit = sits ? (kind === 'cat' ? -0.85 : -0.32) : 0;
  const upright = sits && kind === 'cat' ? 1 : 0;
  look.body(
    p,
    upright * 2,
    -look.leg + 1 - bob + low,
    lean + sit,
    1,
    1 + breath * 0.04
  );
  if (kind === 'duck' && pet.air) {
    // Flaps all the way down.
    const flap = Math.sin(t * 0.9) * 4;
    p.line(-1, base, -8, base - 3 - flap, K, 4);
    p.line(-1, base, -8, base - 3 - flap, '#fff0a0', 2);
  }
  const [hx, hy] = look.at;
  look.head(
    p,
    hx + (sits ? -1 : 0),
    hy - bob + low * (sleeps ? 1.6 : 0.4) + breath - (sits ? 2 + upright : 0),
    sleeps
      ? 0.35
      : pet.joy
        ? Math.sin(t * 0.35) * 0.16
        : (going ? Math.sin(stride * 2) * 0.05 : 0) + lean * 0.5
  );
  if (sleeps && kind !== 'duck')
    p.rect(hx + 1, hy + low * 1.6 - 3 + breath, 5, 2, K);
  g.restore();
  if (sleeps) {
    const u = (t % 90) / 90;
    p.text('z', x + pet.facing * 8 + u * 6, y - 22 - u * 10, '#d8d0ec', {
      alpha: 1 - u,
      outline: K,
    });
  }
  // Hearts go up when it is happy.
  if (pet.joy > 0)
    for (let i = 0; i < 3; i++) {
      const u = (80 - pet.joy) / 50 - i * 0.28;
      if (u <= 0 || u >= 1) continue;
      g.save();
      g.globalAlpha = Math.min(1, (1 - u) * 3);
      heart(
        p,
        x + Math.sin(u * 6 + i * 2) * 6,
        y - 20 - u * 18,
        0,
        0.6 + u * 0.5
      );
      g.restore();
    }
}
