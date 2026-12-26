/*
 * The hero is a little digging robot in a hard hat. His skeleton has three
 * dimensions; on its bones hang small pictures, which move and turn as finely
 * as the screen can show while their own pixels stay sharp. What is on his head
 * and chest slides around them as he turns.
 */
import { K } from '../engine/parts.ts';
import { Joint } from '../engine/solid.ts';
import {
  around,
  bone,
  flush,
  hang,
  paint,
  part,
  piece,
  SIDE,
  skull,
  slide,
} from './puppet.ts';
import { context, makeCanvas, makeSprite, Pen } from '../engine/pix.ts';

export type Pose =
  | 'stand'
  | 'run'
  | 'jump'
  | 'fall'
  | 'climb'
  | 'float'
  | 'soar'
  | 'stoop'
  | 'stretch'
  | 'hurt'
  /** Ducks, for as long as it lasts, or when landing hard. */
  | 'crouch'
  /** Tucked in; the game turns him around his middle. */
  | 'roll'
  | 'dive'
  /** Flies ahead, one fist in front. */
  | 'dash'
  | 'slam'
  /** Slides down a wall in front of him. */
  | 'wall'
  /** Sits on the back of an animal and holds on. */
  | 'ride';

/** Angles from hanging straight down, forward is positive. */
interface Joints {
  /** Front and back thigh, and how far the knees are bent. */
  ft: number;
  fk: number;
  bt: number;
  bk: number;
  /** Front and back arm, and the elbows. */
  fa: number;
  fe: number;
  ba: number;
  be: number;
  lean: number;
  lift: number;
  nod: number;
  /** Leans to his own side, and arms that reach further: on a ladder. */
  tilt: number;
  long: number;
}

const parts = {
  hat: piece(['..yyyyy..', '.yYYyyyo.', 'yYyyyyyoo', 'yyyyyyooo'], 4.5, 4),
  brim: piece(['yyyoooooooO'], 5.5, 0),
  chest: piece(['aabbc', 'abbbc', 'abbcc', '.bcc.'], 2.5, 0),
  spine: piece(['d', 'D', 'd', 'D'], 0.5, 0),
  pelvis: piece(['bbc', 'ccc'], 1.5, 1),
  // Thin rods in between round joints.
  arm: piece(['b', 'd', 'D', 'd', 'D'], 0.5, 0.5),
  fore: piece(['dD', 'ab', 'bc', 'bc', 'bc'], 1, 0.5),
  claw: piece(['yoo', 'o.O'], 1.5, 0.8),
  leg: piece(['c', 'd', 'D', 'd', 'D'], 0.5, 0.5),
  shin: piece(['bb', 'ab', 'ab', 'bc', 'bc'], 1, 0.6),
  boot: piece(['.yo.', 'ooOO'], 2, 1.2),
  pack: piece(['aab', 'abb', 'obb', 'bbc'], 1.5, 0),
};

const heart = around([
  '............',
  '..eE....DD..',
  '..EE....DD..',
  '............',
]);
let lampArt: HTMLCanvasElement | undefined;
const lamp = () => (lampArt ??= makeSprite(['aeE', 'eEE'], paint, null));

/** Of glass, so it has no line. */
let glass: HTMLCanvasElement | undefined;
const dome = () =>
  (glass ??= makeSprite(
    [
      '...wwwwww...',
      '.wwe....eww.',
      '.we......ew.',
      'we........ew',
      'w..........e',
      'w..........e',
      'w..........e',
      'w..........e',
      'we........ew',
      '.w........w.',
      '.wwbbbbbbww.',
      '..bbbbbbbb..',
    ],
    { w: '#e8fbff', e: '#8fdcf4', b: '#b4bcc8' },
    K
  ));

function target(pose: Pose, step: number, t: number): Joints {
  const idle = Math.sin(t * 2.2);
  const base: Joints = {
    ft: 0.1,
    fk: 0.05,
    bt: -0.12,
    bk: 0.05,
    fa: 0.12 + idle * 0.05,
    fe: 0.25,
    ba: -0.18 - idle * 0.05,
    be: 0.2,
    lean: 0,
    lift: idle * 0.35 - 0.35,
    nod: idle * 0.2,
    tilt: 0,
    long: 0,
  };
  if (pose === 'run') {
    const a = (step * Math.PI) / 2;
    const swing = Math.sin(a);
    return {
      ...base,
      ft: swing * 0.85 + 0.08,
      fk: 0.25 + Math.max(0, Math.cos(a)) * 1.15,
      bt: -swing * 0.85 + 0.08,
      bk: 0.25 + Math.max(0, -Math.cos(a)) * 1.15,
      fa: -swing * 0.95,
      fe: 1,
      ba: swing * 0.95,
      be: 1,
      lean: 0.13,
      lift: Math.abs(Math.cos(a)) * 1.3 - 0.3,
      nod: 0,
    };
  }
  if (pose === 'jump')
    return {
      ...base,
      ft: 1.05,
      fk: 1.35,
      bt: -0.35,
      bk: 0.6,
      fa: 1.25,
      fe: 0.35,
      ba: -0.9,
      be: 0.5,
      lean: 0.08,
      lift: 0,
    };
  if (pose === 'fall')
    return {
      ...base,
      ft: 0.6,
      fk: 0.7,
      bt: -0.55,
      bk: 0.8,
      fa: 1.2 + Math.sin(t * 16) * 0.2,
      fe: 0.3,
      ba: -1.4 - Math.sin(t * 16) * 0.2,
      be: -0.3,
      lean: -0.06,
      lift: 0,
    };
  // Nothing pulls at him: everything hangs loosely, and sways slowly.
  if (pose === 'float')
    return {
      ...base,
      ft: 0.62 + Math.sin(t * 1.1) * 0.12,
      fk: 0.9 + Math.sin(t * 1.3) * 0.15,
      bt: -0.15 + Math.sin(t * 0.9 + 1) * 0.12,
      bk: 0.75,
      fa: 1.25 + Math.sin(t * 1.2 + 2) * 0.2,
      fe: 0.5,
      ba: -0.95 + Math.sin(t) * 0.2,
      be: -0.35,
      lean: 0.12,
      lift: 0,
      nod: -0.3,
    };
  if (pose === 'soar')
    return { ...base, ft: 0.12, fk: 0.2, bt: -0.1, bk: 0.3, lift: 0 };
  if (pose === 'crouch')
    return {
      ...base,
      // Down on his heels: knees up, both feet flat, hands on his knees.
      ft: 1.75,
      fk: 2.4,
      bt: 1.55,
      bk: 2.42,
      fa: 0.95,
      fe: 0.5 + idle * 0.05,
      ba: 0.75,
      be: 0.6,
      lean: 0.42 + idle * 0.02,
      lift: -4.75,
      nod: 0.4,
    };
  // Digs straight down or up; `step` is how far the blow has come.
  if (pose === 'stoop')
    return {
      ...base,
      ft: 0.7,
      fk: 0.6,
      bt: -0.25,
      bk: 0.4,
      lean: 0.05 + step * 0.6,
      lift: -0.92,
      nod: step,
    };
  if (pose === 'stretch')
    return {
      ...base,
      ft: 0.5,
      fk: 0.3 - step * 0.2,
      bt: -0.55,
      bk: 0.1,
      lean: -0.2 + step * 0.12,
      lift: step * 1.6 - 0.5,
      nod: -0.8,
    };
  if (pose === 'roll')
    return {
      ...base,
      ft: 2.1,
      fk: 2.3,
      bt: 1.7,
      bk: 2.2,
      fa: 1.5,
      fe: 0.9,
      ba: 1.2,
      be: 1,
      lean: 0.75,
      lift: -1,
      nod: 2,
    };
  if (pose === 'dive')
    return {
      ...base,
      ft: -1.25,
      fk: 0.15,
      bt: -1.55,
      bk: 0.3,
      fa: 1.75,
      fe: 0.1,
      ba: 1.5,
      be: 0.15,
      lean: 1.2,
      lift: -1,
      nod: -0.6,
    };
  if (pose === 'dash')
    return {
      ...base,
      ft: -0.75 + Math.sin(t * 34) * 0.2,
      fk: 0.95,
      bt: -1.5 - Math.sin(t * 34) * 0.2,
      bk: 0.12,
      fa: 1.62,
      fe: 0,
      ba: -1.15,
      be: -0.2,
      lean: 1.05,
      lift: 0,
      nod: -0.4,
    };
  if (pose === 'slam')
    return {
      ...base,
      ft: 0.5,
      fk: 0.35,
      bt: -0.4,
      bk: -0.1,
      fa: 1.25,
      fe: 0.2,
      ba: -1.6,
      be: -0.2,
      lean: 0,
      lift: 0,
      nod: 0.6,
    };
  if (pose === 'wall')
    return {
      ...base,
      ft: 0.9,
      fk: 1.3,
      bt: 0.2,
      bk: 0.9,
      fa: 1.35,
      fe: 0.2,
      ba: 1.1,
      be: 0.9,
      lean: 0.06,
      lift: 0,
    };
  if (pose === 'ride')
    return {
      ...base,
      ft: 0.95,
      fk: 1.25,
      bt: 0.8,
      bk: 1.1,
      fa: 1.15,
      fe: 0.35,
      ba: 0.95,
      be: 0.4,
      lean: 0.2,
    };
  if (pose === 'climb') return { ...base, ...climb(step) };
  if (pose === 'hurt')
    return {
      ...base,
      ft: 0.9,
      fk: 0.3,
      bt: 0.5,
      bk: 0.2,
      fa: 1.25,
      fe: 0.2,
      ba: -1.5,
      be: -0.2,
      lean: -0.35,
      lift: 0,
    };
  return base;
}

const quick = new Set<Pose>([
  'roll',
  'dive',
  'dash',
  'slam',
  'stoop',
  'stretch',
]);

/** Out of his feet in a dash; the end that burns is on the right. */
const jet = [
  ['....rrrr..', '..rroooyy.', '.rooyyywww', '..rroooyy.', '....rrrr..'],
  ['......rrr.', '...rrooyy.', 'rrooyyywww', '...rrooyy.', '......rrr.'],
  ['...r..rr..', '....rooyy.', '..rooyywww', '.r.rrooyy.', '.....rrr..'],
].map((rows) => {
  let made: HTMLCanvasElement | undefined;
  return () =>
    (made ??= makeSprite(
      rows,
      { r: '#e0508a', o: '#ff8a3d', y: '#ffd95a', w: '#ffffff' },
      'transparent'
    ));
});
/** The flame of a dash, for a hero with his feet at (x, y). */
export function drawJet(
  p: Pen,
  x: number,
  y: number,
  flip: boolean,
  tick: number,
  /** 1 is all of it. */
  power: number
) {
  const { g } = p;
  const art = jet[Math.floor(tick / 2) % jet.length]();
  // Shorter by sliding into his feet, not by squeezing its pixels.
  const long = Math.ceil(art.width * power);
  if (long <= 0) return;
  g.save();
  g.translate(x, y - 6);
  if (flip) g.scale(-1, 1);
  g.drawImage(
    art,
    art.width - long,
    0,
    long,
    art.height,
    -7 - long,
    -art.height / 2,
    long,
    art.height
  );
  g.restore();
}

/** Two flames under his feet, which are at `y`; `power` goes up to 1. */
export function bootFire(p: Pen, y: number, power: number, t: number) {
  for (const side of [-2.5, 1.5]) {
    const long =
      power * (6 + Math.sin(t * 55 + side) * 2 + Math.sin(t * 31) * 1.5);
    for (let i = 0; i < long; i++) {
      const wide = 4 * (1 - i / long);
      const c =
        i < long * 0.35 ? '#fffbe0' : i < long * 0.7 ? '#ffc848' : '#f07f2e';
      p.rect(side + 0.5 - wide / 2, y + i, Math.max(1, wide), 1.2, c);
    }
  }
}

/** Two bones that reach from a joint to a place `down` and `ahead` of it. */
function bent(
  down: number,
  ahead: number,
  a: number,
  b: number,
  /** 1 bends it like a knee, -1 like an elbow. */
  way: number
) {
  const far = Math.min(a + b - 0.01, Math.hypot(down, ahead));
  const bend = Math.acos((a * a + far * far - b * b) / (2 * a * far));
  const first = Math.atan2(ahead, down) + bend * way;
  const last = Math.atan2(
    ahead - Math.sin(first) * a,
    down - Math.cos(first) * a
  );
  return [first, last - first] as const;
}

/** How long his arms are, above and below the elbow; and on a ladder. */
const ARM = [3.2, 3.1] as const;
const LEG = [3.4, 3.5] as const;
const LONG = 4.6;
/** How much further apart his hands are for each pixel up or down. */
const SPREAD = 0.055;

/** His legs on a ladder, where they stretch like his arms do. */
const TALL = 4.1;

/**
 * How far he climbs from one hand to the other: three rungs. With every rung
 * he would change hands eleven times a second.
 */
export const REACH = 24;
/** The height, modulo the reach, at which a hand takes hold on the way up. */
export const GRAB = 0.9;
/** For how much of the way it stays there, and a foot; and when that lands. */
export const HELD = 14;
const STOOD = 7;
const TREAD = 8;

/**
 * Seen from behind, hand over hand. A hand holds a rung while the body passes
 * it, then reaches for the one six further up; the foot of the other side
 * lands a little later. Going down runs the same thing backwards. It fits
 * rungs that are 8 apart, with their middle 4.5 below the edge of a tile.
 */
function climb(height: number): Partial<Joints> {
  const lap = REACH * 2;
  /** How far down something is that rests for `rest` of the way, from 0. */
  const hold = (from: number, rest: number) => {
    const way = (((GRAB - height - from) % lap) + lap) % lap;
    if (way < rest) return way;
    const u = (way - rest) / (lap - rest);
    return rest * (1 - u * u * (3 - 2 * u));
  };
  const hand = (from: number) => {
    const down = hold(from, HELD) - 7.8;
    // They are held apart, which costs some of the length.
    let long = down;
    for (let i = 0; i < 4; i++) long = down / Math.cos(long * SPREAD);
    return bent(long, 2.4, LONG, LONG, -1);
  };
  const foot = (from: number) =>
    bent(hold(from + TREAD, STOOD) + 1.1, 1.6, TALL, TALL, 1);
  const [fa, fe] = hand(0);
  const [ba, be] = hand(REACH);
  const [ft, fk] = foot(REACH);
  const [bt, bk] = foot(0);
  return {
    fa,
    fe,
    ba,
    be,
    ft,
    fk: -fk,
    bt,
    bk: -bk,
    lean: 0,
    tilt: ((hold(0, HELD) - hold(REACH, HELD)) / HELD) * 0.05,
    long: 1,
    lift: 0,
    nod: -0.4,
  };
}

const slow = new Set<Pose>(['float', 'soar']);
const chops = new Set<Pose>(['stoop', 'stretch']);

/** Room around him in a silhouette. */
export const ROOM = 24;

/** The middle that he turns around, up from his feet. */
const MID = 8;

const root = new Joint();

export class Doll {
  private now?: Joints;
  private readonly raised = [false, false];
  /** Which foot came down in this tick, if one did. */
  planted?: number;
  private pose: Pose = 'stand';

  /** Where he looks: 0 is at us, a quarter turn to the right or to the left. */
  private view?: number;
  private aim = SIDE;
  /** In between his claws, from his feet, as if he looked right. */
  hand: readonly [number, number] = [4, -8];

  /** For how many ticks he has been on a ladder. */
  private gripped = 0;

  /**
   * Moves the joints a little closer to the pose. Once a tick. On a ladder
   * `step` is the height, so that hands and feet stay on their rungs.
   * With `reach` both arms go there, whatever the legs are doing.
   */
  step(pose: Pose, step: number, t: number, reach?: number) {
    this.planted = undefined;
    this.pose = pose;
    const want = target(pose, step, t);
    if (reach !== undefined)
      Object.assign(want, {
        fa: reach,
        fe: 0.15,
        // Up or down it takes both hands.
        ba: reach - (chops.has(pose) ? 0.12 : 0.5),
        be: chops.has(pose) ? 0.2 : 0.5,
        lean: chops.has(pose) ? want.lean : Math.max(want.lean, 0.1),
      });
    if (!this.now) this.now = want;
    this.gripped = pose === 'climb' ? this.gripped + 1 : 0;
    for (const key of Object.keys(want) as (keyof Joints)[]) {
      const arm = reach !== undefined && /^[fb][ae]$/.test(key);
      const rate =
        arm || pose === 'hurt'
          ? 0.7
          : // Lagging behind, his hands would slip off the rungs.
            pose === 'climb'
            ? Math.min(1, 0.3 + this.gripped * 0.07)
            : quick.has(pose)
              ? 0.55
              : slow.has(pose)
                ? 0.06
                : 0.38;
      this.now[key] += (want[key] - this.now[key]) * rate;
    }
    // Around the shorter way; from one side to the other that is past us.
    if (this.view !== undefined) {
      const off = this.aim - this.view;
      this.view += Math.atan2(Math.sin(off), Math.cos(off)) * 0.3;
    }
    // A foot that has been in the air comes down again.
    const { ft, fk, bt, bk, lift } = this.now;
    [ft - fk, bt - bk].forEach((shin, i) => {
      const thigh = i ? bt : ft;
      const high =
        7 - LEG[0] * Math.cos(thigh) - LEG[1] * Math.cos(shin) + lift;
      if (high > 2.6) this.raised[i] = true;
      else if (high < 1.4 && this.raised[i]) {
        this.raised[i] = false;
        if (pose === 'run') this.planted = i;
      }
    });
  }

  /** What he looks like now in one colour, to leave behind. */
  silhouette(fine: number, flip: boolean, color: string) {
    const canvas = makeCanvas(ROOM * 2 * fine, ROOM * 2 * fine);
    const g = context(canvas);
    g.imageSmoothingEnabled = false;
    g.scale(fine, fine);
    const p = new Pen(g);
    p.fine = fine;
    this.draw(p, ROOM, ROOM + 8, { flip });
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, ROOM * 2, ROOM * 2);
    return canvas;
  }

  /** Feet at (x, y). */
  draw(
    p: Pen,
    x: number,
    y: number,
    {
      flip = false,
      spaced = false,
      back = false,
      blink = false,
      spin = 0,
    }: {
      flip?: boolean;
      /** In between 0 and 1 the suit is on its way to him. */
      spaced?: boolean | number;
      back?: boolean;
      blink?: boolean;
      /** Around his middle, in radians; forward is positive. */
      spin?: number;
    } = {}
  ) {
    const off = 1 - Number(spaced);
    const j = this.now ?? target('stand', 0, 0);
    this.aim = back ? Math.PI : flip ? -SIDE : SIDE;
    const turned = (this.view ??= this.aim);
    const view = Math.atan2(Math.sin(turned), Math.cos(turned));
    const side = Math.sin(view);
    const roll = flip ? -spin : spin;
    const { g } = p;
    g.save();
    g.translate(p.snap(x), p.snap(y - MID));

    const hip = root
      .roll(roll)
      .move(0, MID - 7 - j.lift, 0)
      .yaw(view);
    const waist = hip.roll(j.tilt);
    const body = waist.pitch(j.lean);
    const neck = body.move(0, -6.6, 0);
    /** What leans forward by an angle turns by this much on the screen. */
    const flat = (angle: number) => roll + angle * side;

    let hx = 0;
    let hy = -MID;
    /** Arms that are in front of him come last, with a line of their own. */
    const arms = (front: boolean) => {
      for (const k of [-1, 1]) {
        const near = k < 0;
        const a = near ? j.fa : j.ba;
        const e = near ? j.fe : j.be;
        // Held up they go around his head, not through it.
        const up = Math.max(0, Math.min(0.9, Math.abs(a) - 1.4));
        const low = LONG * (Math.cos(a) + Math.cos(a + e));
        const out = 0.85 * up - 0.14;
        const arm = body
          .move(k * 2.9, -5.6, 0)
          .roll(k * (out + (-SPREAD * low - out) * j.long))
          .pitch(-a);
        const before = arm.at[2] - body.at[2] > 0.4;
        // One that is up does not hide his face.
        if ((before && Math.abs(a) < 1.7) !== front) continue;
        const dark = !before && !back;
        const elbow = arm
          .move(0, ARM[0] + (LONG - ARM[0]) * j.long, 0)
          .pitch(-e);
        const palm = elbow.move(0, ARM[1] + (LONG - ARM[1]) * j.long, 0);
        bone(parts.fore, elbow, palm, dark);
        bone(parts.arm, arm, elbow, dark);
        hang(parts.claw, palm.at, flat(-a - e), dark);
        hx += palm.at[0] / 2;
        hy += palm.at[1] / 2;
        if (front) flush(g);
      }
    };
    arms(false);
    const packed = () =>
      hang(parts.pack, body.move(0, -6.4, -2.8 - off * 20).at, flat(j.lean));
    // The pack comes from behind, the helmet from above.
    if (spaced && !back) packed();
    for (const k of [1, -1]) {
      const near = k < 0;
      const a = near ? j.ft : j.bt;
      const b = near ? j.fk : j.bk;
      const dark = !near && !back;
      const thigh = waist.move(k * 1.3, 0, 0).pitch(-a);
      const knee = thigh.move(0, LEG[0] + (TALL - LEG[0]) * j.long, 0).pitch(b);
      const heel = knee.move(0, LEG[1] + (TALL - LEG[1]) * j.long, 0);
      bone(parts.leg, thigh, knee, dark);
      bone(parts.shin, knee, heel, dark);
      hang(parts.boot, heel.move(0, 0, 0.9).at, flat(b - a), dark);
    }
    hang(parts.pelvis, waist.at, roll + j.tilt);
    hang(parts.spine, body.move(0, -3, 0).at, flat(j.lean));
    hang(parts.chest, neck.at, flat(j.lean) + j.tilt);
    if (spaced && back) packed();
    flush(g);

    const by = slide(view);
    const half = heart().width / 2;
    if (!spaced || !back)
      part(g, neck.at, flat(j.lean) + j.tilt, () => {
        const at = by * 0.6;
        g.drawImage(heart(), half + 0.5 - at, 1, 5, 4, -2.5, 0, 5, 4);
      });

    const chin = neck.move(0, 0.3 + j.nod, 0);
    const nod = flat(j.lean * 0.5) + j.tilt;
    const look = this.pose === 'hurt' ? 'ouch' : blink ? 'shut' : 'open';
    part(g, chin.at, nod, () => {
      hang(parts.hat, [0, -6, 0], 0);
      hang(parts.brim, [side * 0.8, -6, 0], 0);
      skull(g, by, look);
      const ahead = by * 1.7;
      if (Math.abs(ahead) < 5) g.drawImage(lamp(), ahead - 2.5, -9.6);
    });
    arms(true);
    g.restore();
    this.hand = [flip ? -hx : hx, hy];

    if (!spaced) return;
    const top = chin.move(0, -off * 26, 0);
    g.save();
    g.translate(p.snap(x + top.at[0]), p.snap(y - MID + top.at[1]));
    g.rotate(nod);
    g.drawImage(dome(), -7, -11);
    g.restore();
  }
}
