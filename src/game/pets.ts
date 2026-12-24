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
  /** On a ladder, and how upright it is by now. */
  climb: boolean;
  up: number;
  /** The place on the trail it goes to next. */
  next: number;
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
  climb: false,
  up: 0,
  next: -1,
});

/** Returns true when that has won it over. */
export function stroke(pet: Pet) {
  pet.joy = 80;
  pet.idle = 100;
  if (pet.tame || ++pet.love < shy[pet.kind]) return false;
  pet.tame = true;
  return true;
}

type How = 'walk' | 'air' | 'climb';
interface Ride {
  x: number;
  y: number;
  w: number;
  /** How far it went this tick. */
  dx: number;
}
interface Step {
  x: number;
  y: number;
  how: How;
  /** What moves under it. */
  on?: Ride;
}

/**
 * Where the hero went, a few pixels at a time. Following it needs no search
 * for a way: every ladder, jump and tunnel in it has been taken already.
 */
export class Trail {
  private steps: Step[] = [];
  /** How many have been forgotten: a place on the trail keeps its number. */
  private first = 0;

  clear() {
    this.first += this.steps.length;
    this.steps = [];
  }

  add(x: number, y: number, how: How, on?: Ride) {
    const step = on ? { x: x - on.x, y: y - on.y, how, on } : { x, y, how };
    const last = this.steps.at(-1);
    if (
      last &&
      last.on === on &&
      Math.hypot(last.x - step.x, last.y - step.y) < 3
    ) {
      // Landed, or let go, in the same place.
      if (last.how !== how) Object.assign(last, step);
      return;
    }
    this.steps.push(step);
    if (this.steps.length > 900) this.first += this.steps.splice(0, 300).length;
  }

  get end() {
    return this.first + this.steps.length - 1;
  }

  at(i: number) {
    const step = this.steps[i - this.first];
    if (!step) return;
    const { x, y, how, on } = step;
    return { x: x + (on?.x ?? 0), y: y + (on?.y ?? 0), how, rides: on };
  }

  /** Where to join in from (x, y): as far along as can be. */
  join(x: number, y: number, by: number) {
    for (let i = this.end; i >= this.first; i--) {
      const step = this.at(i);
      if (
        step &&
        step.how !== 'air' &&
        Math.abs(step.x - x) <= by &&
        Math.abs(step.y - y) <= (step.how === 'climb' ? 4 : 2)
      )
        return i;
    }
    return -1;
  }

  /** The last place to stop that is `gap` behind him, or the nearest to that. */
  behind(gap: number) {
    let far = 0;
    let best = this.end;
    let last = this.at(this.end);
    // On a ladder only while he is on one.
    const climbs = last?.how === 'climb';
    for (let i = this.end; i >= this.first; i--) {
      const step = this.at(i);
      if (!step || !last) break;
      far += Math.hypot(step.x - last.x, step.y - last.y);
      last = step;
      if (step.how === 'walk' || (climbs && step.how === 'climb')) best = i;
      if (far >= gap) break;
    }
    return best;
  }
}

/** Along the trail; false if it has lost it. */
function track(pet: Pet, on: Around, gap: number) {
  const { trail, me } = on;
  // Cuts off every detour that ends where it is.
  const here = trail.join(pet.x, pet.y, pet.climb ? 4 : 7);
  if (here > pet.next && !pet.air) pet.next = here;
  if (pet.next < 0) pet.next = trail.join(pet.x, pet.y, 60);
  if (pet.next < 0 || !trail.at(pet.next)) return false;
  const goal = trail.behind(gap);
  let far = 0;
  let last: { x: number; y: number } = pet;
  for (let i = pet.next; i <= goal; i++) {
    const step = trail.at(i);
    if (!step) break;
    far += Math.hypot(step.x - last.x, step.y - last.y);
    last = step;
  }
  // Rests until he is a few steps ahead, then runs as fast as it takes.
  // Beside him already is as good.
  const beside =
    !pet.air &&
    !pet.climb &&
    Math.abs(me.y - pet.y) < 2 &&
    Math.abs(me.x - pet.x) < gap;
  // Never halfway onto the floor.
  const level = Math.abs(last.y - pet.y) < 1;
  const rests = beside || (level && (far < 5 || (pet.idle > 0 && far < 14)));
  const { x, y } = pet;
  if (rests) {
    const step = trail.at(pet.next);
    const under = beside ? trail.at(trail.end)?.rides : undefined;
    // Rides along with what moves, and not over its edge.
    if (under) {
      pet.x += under.dx;
      const inside = Math.max(
        under.x + 6,
        Math.min(under.x + under.w - 6, pet.x)
      );
      pet.x += Math.max(-0.8, Math.min(0.8, inside - pet.x));
      pet.y = me.y;
    } else if (step?.rides && !beside) {
      pet.x += Math.max(-4, Math.min(4, step.x - pet.x));
      pet.y += Math.max(-4, Math.min(4, step.y - pet.y));
    }
    if (beside && !under && me.air === 0)
      pet.y += Math.max(-0.5, Math.min(0.5, me.y - pet.y));
    // Makes room if it ended up right where he is.
    if (beside && !under && Math.abs(me.x - pet.x) < 11 && me.air === 0) {
      const way = pet.x === me.x ? -me.facing : Math.sign(pet.x - me.x);
      const ahead = pet.x + way * 6;
      if (on.floor(ahead, pet.y + 1) && !on.solid(ahead, pet.y - 4))
        pet.x += way * 0.7;
    }
    pet.air = false;
    pet.idle++;
  } else {
    pet.idle = 0;
    let left = Math.min(pet.climb ? 3.4 : 5.4, 1 + far * 0.045);
    while (left > 0 && pet.next <= goal) {
      const step = trail.at(pet.next);
      if (!step) break;
      const [dx, dy] = [step.x - pet.x, step.y - pet.y];
      const by = Math.hypot(dx, dy);
      pet.climb = step.how === 'climb';
      pet.air = step.how === 'air';
      if (by > left) {
        pet.x += (dx / by) * left;
        pet.y += (dy / by) * left;
        break;
      }
      pet.x = step.x;
      pet.y = step.y;
      left -= by;
      if (pet.next === goal) break;
      pet.next++;
    }
  }
  pet.vx += (pet.x - x - pet.vx) * 0.4;
  pet.vy = pet.y - y;
  if (!rests && Math.abs(pet.x - x) > 0.4) pet.facing = Math.sign(pet.x - x);
  return true;
}

export interface Around {
  trail: Trail;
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
      Object.assign(pet, { vx: 0, vy: 0, lost: 0, idle: 0, next: -1 });
      pet.y = me.y;
    }
    return;
  }
  const far = Math.hypot(me.x - pet.x, me.y - pet.y);
  pet.up += ((pet.climb ? 1 : 0) - pet.up) * 0.2;
  if (pet.tame && !on.prey && far < 420) {
    if (track(pet, on, 20 + on.n * 13)) {
      if (pet.idle > 30 && pet.idle < 34 && !pet.climb)
        pet.facing = Math.sign(me.x - pet.x) || pet.facing;
      pet.lost = 0;
      return;
    }
  } else pet.next = -1;
  pet.climb = false;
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
  const going =
    Math.abs(pet.vx) > 0.25 || (pet.climb && Math.abs(pet.vy) > 0.25);
  const sleeps = pet.idle > 900 && !pet.climb;
  const sits = pet.idle > 150 && !sleeps && kind !== 'duck' && !pet.climb;
  /** From standing to sitting. */
  const u = sits ? Math.min(1, (pet.idle - 150) / 14) : 0;
  const down = u * u * (3 - 2 * u);
  const low = sleeps ? look.leg : look.leg * 0.5 * down;
  const stride = t * (Math.abs(pet.vx) > 2 ? 0.55 : 0.36);
  const bob = going && !pet.air ? Math.abs(Math.sin(stride)) * 1.4 : 0;
  const breath = Math.sin(t / (sleeps ? 26 : 15)) * 0.5;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.scale(pet.facing, 1);
  // Paws to the rungs, nose to where it is going.
  if (pet.up > 0.02) {
    g.translate(3 * pet.up, -7 * pet.up);
    g.rotate(-1.35 * pet.up);
  }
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
  const upright = kind === 'cat' ? down : 0;
  const sit = down * (kind === 'cat' ? -0.85 : -0.32);
  look.body(
    p,
    upright * 2,
    -look.leg + 1 - bob + low - upright * 3.5,
    lean + sit,
    1,
    1 + breath * 0.04
  );
  if (upright > 0.5) {
    // On its haunches, front paws together.
    p.round(-6, -6, 9, 7, 3, K);
    p.round(-5, -5, 7, 5, 2, '#5c586e');
    p.rect(-3, -5, 3, 1, '#8a869c');
    p.box(3, -3, 5, 4, '#fff4ec', K);
  }
  if (kind === 'duck' && pet.air) {
    // Flaps all the way down.
    const flap = Math.sin(t * 0.9) * 4;
    p.line(-1, base, -8, base - 3 - flap, K, 4);
    p.line(-1, base, -8, base - 3 - flap, '#fff0a0', 2);
  }
  const [hx, hy] = look.at;
  look.head(
    p,
    hx - down,
    hy - bob + low * (sleeps ? 1.6 : 0.4) + breath - down * 2 - upright * 3,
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
