/*
 * Animals that can be made friends with. A tame one follows the hero: it walks
 * and jumps as far as it can, and turns into a light for the rest of the way.
 */
import { art, K } from '../engine/parts.ts';
import {
  makeSprite,
  type Palette,
  type Pen,
  type Sprite,
} from '../engine/pix.ts';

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
  /** The place on the trail it goes to next, and how fast it runs there. */
  next: number;
  pace: number;
  /** How much of its space suit it wears, and how hard its rockets push. */
  suit: number;
  push: number;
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
  pace: 0,
  suit: 0,
  push: 0,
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
  /** Where he really was, when he hopped over this part. */
  high?: number;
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
  /** The floor he is hopping over. Nobody has to hop along with that. */
  hop?: number;

  clear() {
    this.hop = undefined;
    this.first += this.steps.length;
    this.steps = [];
  }

  /** `under` is the floor right below him. */
  add(x: number, y: number, how: How, on?: Ride, under?: number) {
    const from = this.steps.at(-1);
    if (how !== 'air' || on) {
      if (how === 'climb') this.leap();
      this.hop = undefined;
    } else {
      if (this.hop === undefined && from?.how === 'walk' && !from.on)
        this.hop = from.y;
      if (this.hop !== undefined && this.hop === under) {
        // Still over the same floor: as good as walking on it.
        if (from && Math.abs(from.x - x) >= 3)
          this.push({ x, y: under, how: 'walk', high: y });
        else if (from?.high !== undefined) from.high = y;
        return;
      }
      this.leap();
      this.hop = undefined;
    }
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
    this.push(step);
  }

  private push(step: Step) {
    this.steps.push(step);
    if (this.steps.length > 900) this.first += this.steps.splice(0, 300).length;
  }

  /** He went on to somewhere else: that takes a run-up and a jump after all. */
  private leap() {
    const { steps, hop } = this;
    const edge = steps.at(-1);
    if (hop === undefined || edge?.high === undefined) return;
    const up = hop - edge.high;
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      const u = 1 - Math.abs(step.x - edge.x) / 26;
      if (step.high === undefined || u <= 0) break;
      step.y = Math.max(step.high, hop - up * u * (2 - u));
      step.how = 'air';
    }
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
  // Where he is, or will be when this hop is over.
  const foot = trail.hop ?? me.y;
  const stands = trail.hop !== undefined || me.air === 0;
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
    Math.abs(foot - pet.y) < 2 &&
    Math.abs(me.x - pet.x) < gap;
  // Never halfway onto the floor.
  const level = Math.abs(last.y - pet.y) < 1;
  const rests = beside || (level && (far < 3 || (pet.idle > 0 && far < 14)));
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
      pet.y = foot;
    } else if (step?.rides && !beside) {
      pet.x += Math.max(-4, Math.min(4, step.x - pet.x));
      pet.y += Math.max(-4, Math.min(4, step.y - pet.y));
    }
    if (beside && !under && stands)
      pet.y += Math.max(-0.5, Math.min(0.5, foot - pet.y));
    // Makes room if it ended up right where he is.
    if (beside && !under && Math.abs(me.x - pet.x) < 11 && stands) {
      const way = pet.x === me.x ? -me.facing : Math.sign(pet.x - me.x);
      const ahead = pet.x + way * 6;
      if (on.floor(ahead, pet.y + 1) && !on.solid(ahead, pet.y - 4))
        pet.x += way * 0.7;
    }
    pet.air = false;
    pet.pace = 0;
    pet.idle++;
  } else {
    pet.idle = 0;
    // Picks up speed and slows down like something that weighs a little.
    const want = Math.min(pet.climb ? 3.4 : 5.4, 0.3 + far * 0.1);
    pet.pace += Math.max(-0.4, Math.min(0.3, (want - pet.pace) * 0.15));
    if (pet.air) pet.pace = Math.max(2.4, pet.pace);
    let left = pet.pace;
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

/** Where they float around him, from his feet. */
const SLOTS = [
  [-34, 4],
  [34, -4],
  [-52, -20],
  [52, -24],
  // The helper has a place of its own.
  [8, -48],
] as const;
/** Something that keeps up with him where there is no ground. */
export function float(
  it: { x: number; y: number; vx: number; vy: number },
  { x, y, vx, vy }: { x: number; y: number; vx: number; vy: number },
  n: number,
  t: number
) {
  const [sx, sy] = SLOTS[n % SLOTS.length];
  const dx = x + sx + Math.sin(t / 47 + n * 2) * 7 - it.x;
  const dy = y + sy + Math.sin(t / 33 + n) * 6 - it.y;
  // Slows down to his speed, not to a stop.
  const ax = dx * 0.005 - (it.vx - vx) * 0.09;
  const ay = dy * 0.005 - (it.vy - vy) * 0.09;
  it.vx += ax;
  it.vy += ay;
  it.x += it.vx;
  it.y += it.vy;
  // Never out of the picture, however fast he goes.
  const far = Math.hypot(it.x - x, it.y - y);
  if (far > 260) {
    it.x = x + ((it.x - x) / far) * 260;
    it.y = y + ((it.y - y) / far) * 260;
  }
  return Math.min(1, Math.hypot(dx * 0.005, dy * 0.005) * 5);
}
export function floatPet(pet: Pet, me: Parameters<typeof float>[1], n: number) {
  pet.t++;
  if (pet.joy > 0) pet.joy--;
  const push = float(pet, me, n, pet.t);
  pet.push += (push - pet.push) * 0.15;
  pet.suit = Math.min(1, pet.suit + 0.04);
  const look = Math.abs(pet.vx) > 0.5 ? pet.vx : me.x - pet.x;
  if (Math.abs(look) > 0.5) pet.facing = Math.sign(look);
  Object.assign(pet, { air: true, climb: false, up: 0, idle: 0, light: 0 });
  Object.assign(pet, { lost: 0, next: -1, pace: 0 });
}

const FLIGHT = 40;

export function stepPet(pet: Pet, on: Around) {
  const { me } = on;
  pet.t++;
  // Takes it off once it is back.
  if (pet.suit > 0) pet.suit = Math.max(0, pet.suit - 0.02);
  pet.push *= 0.94;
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
  // Goes somewhere, and then has a rest there.
  let goal = pet.home + Math.sin(Math.floor(pet.t / 420) * 2.4) * 26;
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
  if (pet.vx) pet.facing = Math.sign(pet.vx);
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
  body: () => Sprite;
  /** With its eyes closed as well. */
  head: (closed: boolean) => Sprite;
  /** The middle of the body over its legs, and where the neck is on the head. */
  mid: readonly [number, number];
  neck: readonly [number, number];
  /** Where the neck is on the animal, from its feet. */
  at: readonly [number, number];
  legs: string;
  paws: string;
  /** How far apart they are, and how long. */
  span: number;
  leg: number;
}

/** The outline is part of these. */
const drawn = (rows: readonly string[], palette: Palette) => {
  let made: Sprite | undefined;
  return () => (made ??= makeSprite(rows, palette, null));
};
/** `K` and `e` are the eyes; closed, only the lower lid is left. */
const head = (rows: readonly string[], palette: Palette, fur = 'w') => {
  const open = drawn(rows, palette);
  const lid = rows.findLastIndex((row) => row.includes('K'));
  const shut = drawn(
    rows.map((row, y) => (y === lid ? row : row.replace(/[Ke]/gu, fur))),
    palette
  );
  return (closed: boolean) => (closed ? shut() : open());
};

const looks: Record<PetKind, Look> = {
  dog: {
    legs: '#d98a48',
    paws: '#fff0d8',
    span: 3.5,
    leg: 3,
    mid: [6, 6],
    neck: [4, 5],
    at: [4, -7],
    // A beagle: a dark saddle, a white chest and belly, and a red collar.
    body: drawn(
      [
        '..kkkkkkkk..',
        '.kbmbbbmlrk.',
        'kobbbbbbolrk',
        'koobbbooowyk',
        'kddoooowwwwk',
        '.kkkkkkkkkk.',
      ],
      {
        k: K,
        b: '#54301f',
        m: '#7c4a2c',
        o: '#d98a48',
        l: '#f4b878',
        d: '#a8602e',
        w: '#fff0d8',
        s: '#dcc09c',
        r: '#e23d3d',
        y: '#ffc93d',
      }
    ),
    head: head(
      [
        '..kkkkk...',
        '.kmollwk..',
        'kmbkolwok.',
        'kbbkoKwkkk',
        'kbbkoKwwnn',
        'kdbkowwwsk',
        '.kkkkkkkk.',
      ],
      {
        k: K,
        K: '#17111f',
        b: '#6a3a22',
        m: '#8f5634',
        o: '#d98a48',
        l: '#f4b878',
        d: '#54301f',
        w: '#fff0d8',
        s: '#dcc09c',
        n: '#17111f',
      }
    ),
  },
  cat: {
    legs: '#6a667e',
    paws: '#fff4ec',
    span: 3,
    leg: 3,
    mid: [5.5, 5],
    neck: [4, 6],
    at: [4, -6],
    body: drawn(
      [
        '..kkkkkkk..',
        '.kltltltgk.',
        'kggtgtgtggk',
        'kgggggggwwk',
        '.kdddggwwk.',
        '..kkkkkkk..',
      ],
      {
        k: K,
        l: '#9a96ac',
        g: '#6a667e',
        t: '#3a3648',
        d: '#4e4a60',
        w: '#fff4ec',
      }
    ),
    head: head(
      [
        '.k...k...',
        'kpk.kpk..',
        'kgkkkgkk.',
        'kgtltggk.',
        'kgeggegk.',
        'kgKwgKwpk',
        '.kwwwwwk.',
        '..kkkkk..',
      ],
      {
        k: K,
        K: '#17111f',
        p: '#f0a0b0',
        g: '#6a667e',
        l: '#9a96ac',
        t: '#3a3648',
        e: '#b8f07a',
        w: '#fff4ec',
      },
      'g'
    ),
  },
  rabbit: {
    legs: '#d8d0dc',
    paws: '#ffffff',
    span: 2,
    leg: 3,
    mid: [5.5, 6],
    neck: [3, 9],
    at: [3, -6],
    body: drawn(
      [
        '....kkkk...',
        '..kkhhwwkk.',
        'kkwhwwwwwwk',
        'kwkwwwwwwwk',
        '.kkswwwswwk',
        '..kssssswk.',
        '...kkkkkk..',
      ],
      { k: K, h: '#ffffff', w: '#efe8f2', s: '#cfc4d8' }
    ),
    head: head(
      [
        '.k..k...',
        'kwkkwk..',
        'kpwkpwk.',
        'kpwkpwk.',
        'kwwkwwk.',
        'kwwwwwwk',
        'kwwwwKwk',
        'kswwwKwp',
        '.kswbwwk',
        '..kkkkk.',
      ],
      {
        k: K,
        K: '#17111f',
        w: '#f8f2fa',
        s: '#cfc4d8',
        p: '#f4a8b8',
        b: '#f8c0cc',
      }
    ),
  },
  duck: {
    legs: '#f0802c',
    paws: '#f0802c',
    span: 1,
    leg: 3,
    mid: [5, 6],
    neck: [3, 5],
    at: [3, -7],
    body: drawn(
      [
        'kk....kkk.',
        'kykkkkyyyk',
        'kyyhhhhyyk',
        '.kyohhyyyk',
        '.kyyooyyyk',
        '..koyyyok.',
        '...kkkkk..',
      ],
      { k: K, y: '#ffd23d', h: '#fff0a0', o: '#e8a42c' }
    ),
    head: head(
      [
        '.kkkk...',
        'khhyyk..',
        'khyKykk.',
        'kyyKyeek',
        'koyyyffk',
        '.koyykk.',
        '..kkk...',
      ],
      {
        k: K,
        K: '#17111f',
        h: '#fff4b0',
        y: '#ffdc50',
        o: '#e8a42c',
        e: '#ff9a3c',
        f: '#d86a1c',
      },
      'y'
    ),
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

/** A bowl of glass with a collar, for a head that big. */
const bowls = new Map<number, ReturnType<typeof art>>();
export function helmet(p: Pen, x: number, y: number, r: number, turn = 0) {
  let bowl = bowls.get(r);
  if (!bowl) {
    const c = Math.ceil(r) + 2;
    bowl = art(c * 2, c * 2, c, c, (q) => {
      for (let j = 0; j < c * 2; j++)
        for (let i = 0; i < c * 2; i++) {
          const [dx, dy] = [i + 0.5 - c, j + 0.5 - c];
          const d = Math.hypot(dx, dy);
          if (d > r + 1) continue;
          const lit = dx + dy < -r * 0.2;
          if (d > r) q.rect(i, j, 1, 1, K);
          else if (d > r - 1) q.rect(i, j, 1, 1, lit ? '#e8fbff' : '#8fdcf4');
          else
            q.rect(
              i,
              j,
              1,
              1,
              d > r - 2.6 && dx < -1 && dy < -1
                ? 'rgba(255,255,255,0.75)'
                : 'rgba(150,225,255,0.16)'
            );
        }
      const w = Math.round(r * 0.75);
      q.box(c - w, c + Math.round(r) - 2, w * 2, 3, '#b4bcc8', K);
      q.rect(c - w + 1, c + Math.round(r) - 1, w, 1, '#f0f4ff');
    });
    bowls.set(r, bowl);
  }
  bowl(p, x, y, turn);
}
/** Two bottles and a nozzle, lying on its back. */
const rocket = art(13, 9, 6, 7, (p) => {
  p.box(1, 1, 9, 6, '#d8e0ee', K);
  p.rect(2, 2, 7, 1, '#ffffff');
  p.rect(2, 4, 7, 1, '#8791ab');
  p.rect(2, 5, 7, 1, '#b4bed2');
  p.rect(5, 1, 2, 6, '#e2443e');
  p.rect(5, 2, 2, 1, '#ff8a6a');
  p.box(0, 2, 2, 4, '#5d6683', K);
  p.disc(10, 4, 1.4, '#ffc93d');
});

export function drawPet(p: Pen, pet: Pet, x: number, y: number) {
  const { g } = p;
  const { t, kind } = pet;
  if (pet.light > 0) {
    p.disc(x, y - 6, 3 + (t % 6 < 3 ? 1 : 0), '#8fffe0');
    p.disc(x, y - 6, 2, '#ffffff');
    return;
  }
  const look = looks[kind];
  const going =
    Math.abs(pet.vx) > 0.1 || (pet.climb && Math.abs(pet.vy) > 0.25);
  const sleeps = pet.idle > 900 && !pet.climb;
  const sits = pet.idle > 150 && !sleeps && kind !== 'duck' && !pet.climb;
  /** From standing to sitting. */
  const u = sits ? Math.min(1, (pet.idle - 150) / 14) : 0;
  const down = u * u * (3 - 2 * u);
  const low = sleeps ? look.leg : look.leg * 0.5 * down;
  const stride = t * (Math.abs(pet.vx) > 2 ? 0.6 : 0.42);
  const bob = going && !pet.air ? Math.abs(Math.sin(stride)) * 1.1 : 0;
  const breath = Math.sin(t / (sleeps ? 26 : 15)) * 0.4;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.scale(pet.facing, 1);
  // Leans into where it flies.
  if (pet.suit) {
    const { vx, vy } = pet;
    g.translate(0, -8);
    g.rotate(
      Math.max(-0.7, Math.min(0.7, vy * 0.12)) * pet.suit +
        Math.min(0.25, Math.abs(vx) * 0.06) * pet.suit +
        Math.sin(t / 40) * 0.1 * pet.suit
    );
    g.translate(0, 8);
  }
  // Paws to the rungs, nose to where it is going.
  if (pet.up > 0.02) {
    g.translate(2 * pet.up, -5 * pet.up);
    g.rotate(-1.35 * pet.up);
  }
  // Tail first: it is behind everything.
  const base = -look.leg - 3 - bob + low;
  if (kind === 'dog') {
    // Up like a flag, with a white tip.
    const wag =
      Math.sin(t * (pet.joy || pet.tame ? 0.5 : 0.2)) * (pet.joy ? 3 : 1.6);
    const at = (i: number) =>
      [-5 - i * 0.55 + (wag * i * i) / 36, base - 1 - i] as const;
    for (const [w, colors] of [
      [3, [K, K]],
      [1, ['#7c4a2c', '#fff0d8']],
    ] as const)
      for (let i = 0; i < 6; i++) {
        const [tx, ty] = at(i);
        p.rect(tx - w / 2, ty - w / 2, w, w, colors[i > 3 ? 1 : 0]);
      }
  } else if (kind === 'cat') {
    const wag = Math.sin(t / 17) * 3;
    for (const [w, c] of [
      [3, K],
      [1, '#9a96ac'],
    ] as const)
      for (let i = 0; i < 9; i++)
        p.rect(
          -4 - Math.sin(i / 3) * 3 - w / 2 + (wag * i) / 16,
          base + 1 - i * 0.8 - w / 2,
          w,
          w,
          i > 6 && w === 1 ? '#3a3648' : c
        );
  }
  // Four legs, or two.
  const pairs = kind === 'duck' ? [0] : [-look.span, look.span];
  const paw = kind === 'duck' ? 3 : 2;
  if (!sleeps)
    for (const back of [true, false])
      for (const lx of pairs) {
        const turn = stride + (lx < 0 ? 0 : 1.9) + (back ? Math.PI : 0);
        const swing = pet.air
          ? lx < 0
            ? -2
            : 2
          : going
            ? Math.sin(turn) * 2.2
            : 0;
        const up = going && !pet.air ? Math.max(0, Math.cos(turn)) * 1.6 : 0;
        const from = -look.leg - bob + low;
        const hip = lx + (back ? look.span / 4 : -look.span / 4);
        const foot = hip + swing;
        p.line(hip, from, foot, -1 - up, K, 3);
        p.rect(foot - 1.5, -2 - up, paw + 2, 2, K);
        p.line(hip, from, foot, -1 - up, look.legs, 1);
        p.rect(foot - 0.5, -1 - up, paw, 1, look.paws);
      }
  const lean = pet.suit
    ? 0
    : pet.air
      ? Math.max(-0.3, Math.min(0.3, pet.vy * 0.07))
      : 0;
  const piece = (
    made: Sprite,
    [ox, oy]: readonly [number, number],
    px: number,
    py: number,
    turn: number,
    tall = 1
  ) => {
    g.save();
    g.translate(p.snap(px), p.snap(py));
    if (turn) g.rotate(turn);
    if (tall !== 1) g.scale(1, tall);
    // There is a pixel of nothing around every sprite.
    g.drawImage(made, -ox - 1, -oy - 1);
    g.restore();
  };
  // A cat sits upright.
  const upright = kind === 'cat' ? down : 0;
  piece(
    look.body(),
    look.mid,
    upright * 2,
    -look.leg + 1 - bob + low - upright * 3,
    lean - down * (kind === 'cat' ? 0.85 : 0.3),
    1 + breath * 0.05
  );
  if (pet.suit > 0) {
    // Straps itself in; the fire comes out at the back.
    const at = -look.leg - 6 - (1 - pet.suit) * 22;
    const long = pet.push * 9 + (pet.push > 0.05 ? Math.sin(t * 1.3) * 1.5 : 0);
    for (let i = 0; i < long; i++) {
      const wide = 4 * (1 - i / long);
      const hot = i / long;
      p.rect(
        -8 - i,
        at - 2 - wide / 2,
        1,
        Math.max(1, wide),
        hot < 0.35 ? '#fffbe0' : hot < 0.7 ? '#ffc848' : '#f07f2e'
      );
    }
    g.save();
    g.globalAlpha = Math.min(1, pet.suit * 3);
    rocket(p, -1, at + 1);
    g.restore();
  }
  if (upright > 0.5) {
    // On its haunches, front paws together.
    p.round(-5, -5, 8, 6, 2, K);
    p.round(-4, -4, 6, 4, 1, '#6a667e');
    p.rect(-3, -4, 3, 1, '#9a96ac');
    p.box(2, -2, 5, 3, '#fff4ec', K);
  }
  if (kind === 'duck') {
    // The wing: folded, and flapping all the way down.
    const flap = pet.air ? Math.sin(t * 0.9) * 3 - 1 : 0;
    const w = base - 1;
    if (pet.air) {
      p.line(0, w, -5, w - 1 - flap, K, 4);
      p.line(0, w, -5, w - 1 - flap, '#fff0a0', 2);
    }
  }
  const [hx, hy] = look.at;
  const headY =
    hy - bob + low * (sleeps ? 0.8 : 0.3) + breath - down * 1.5 - upright * 3;
  piece(
    look.head(sleeps),
    look.neck,
    hx - down,
    headY,
    sleeps
      ? 0.2
      : pet.joy
        ? Math.sin(t * 0.35) * 0.16
        : (going ? Math.sin(stride * 2) * 0.05 : 0) + lean * 0.5
  );
  if (pet.suit > 0) {
    // Around all of its head, ears too.
    const { width, height } = look.head(false);
    const [ox, oy] = look.neck;
    g.save();
    g.globalAlpha = Math.min(1, pet.suit * 3);
    helmet(
      p,
      hx + width / 2 - ox - 1,
      headY + height / 2 - oy - 1 - (1 - pet.suit) * 26,
      Math.round(Math.max(width, height) / 2 + 1)
    );
    g.restore();
  }
  g.restore();
  if (sleeps) {
    const u = (t % 90) / 90;
    p.text('z', x + pet.facing * 7 + u * 6, y - 14 - u * 10, '#d8d0ec', {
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
        y - 15 - u * 18,
        0,
        0.6 + u * 0.5
      );
      g.restore();
    }
}
