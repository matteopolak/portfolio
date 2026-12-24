/*
 * The hero is a little digging robot in a hard hat. Every part of it is a pixel
 * sprite of its own; the parts turn around their joints and move smoothly from
 * one pose to the next. It looks right; the game mirrors it.
 */
import { figure } from './parts.ts';
import type { Palette, Pen } from './pix.ts';

export type Pose = 'stand' | 'run' | 'jump' | 'fall' | 'climb' | 'dig' | 'hurt';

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
}

const metal: Palette = {
  // Hat and lamp.
  y: '#f2b632',
  Y: '#ffdf80',
  o: '#b8761c',
  w: '#fffbe0',
  // Shell, screen, joints.
  a: '#e4e8ee',
  b: '#b4bcc8',
  c: '#7c8696',
  d: '#4c5464',
  t: '#3f9c94',
  T: '#2a6e6c',
  k: '#16202c',
  e: '#7affe0',
  r: '#e8643c',
};
const parts = {
  head: figure(
    [
      '..yYYyyy..',
      '.yYYyyyyw.',
      '.yyyyyyyww',
      'ooooooooo.',
      '.babbbbbc.',
      '.bakkkkkk.',
      '.bakekkek.',
      '.bakekkek.',
      '.bckkkkkk.',
      '..ccccccc.',
    ],
    metal
  ),
  blink: figure(
    [
      '..yYYyyy..',
      '.yYYyyyyw.',
      '.yyyyyyyww',
      'ooooooooo.',
      '.babbbbbc.',
      '.bakkkkkk.',
      '.bakkkkkk.',
      '.bakekkek.',
      '.bckkkkkk.',
      '..ccccccc.',
    ],
    metal
  ),
  ouch: figure(
    [
      '..yYYyyy..',
      '.yYYyyyyw.',
      '.yyyyyyyww',
      'ooooooooo.',
      '.babbbbbc.',
      '.barkkrkr.',
      '.bakrkkrk.',
      '.barkkrkr.',
      '.bckkkkkk.',
      '..ccccccc.',
    ],
    metal
  ),
  behind: figure(
    [
      '..yYYyyy..',
      '.yYYyyyyo.',
      '.yyyyyyyo.',
      '.oooooooo.',
      '.babbbbbc.',
      '.babddbbc.',
      '.babbbbbc.',
      '.babddbbc.',
      '.bbbbbbcc.',
      '..ccccccc.',
    ],
    metal
  ),
  trunk: figure(
    ['.ttttt.', 'tattttT', 'tttrrtT', 'tttrrtT', 'tttttTT', '.ddddd.'],
    metal
  ),
  trunkBehind: figure(
    ['.ttttt.', 'tacccaT', 'tcdddcT', 'tcdddcT', 'tacccaT', '.ddddd.'],
    metal
  ),
  arm: figure(['ab', 'bc', 'bc', 'dd'], metal),
  fore: figure(['bb', 'bc', 'ooo', 'o.o'], metal),
  leg: figure(['bbc', 'bbc', 'ddd'], metal),
  shin: figure(['bbc.', 'bbc.', 'oooo', 'dddd'], metal),
};
const pack = figure(['aab', 'abb', 'rbb', 'abb', 'bbc'], metal);
const dome = figure(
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
  { w: '#e8fbff', e: '#8fdcf4', b: '#b4bcc8' }
);

function target(pose: Pose, step: number, t: number, reach: number): Joints {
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
      fa: 2.3,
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
      fa: 2.2 + Math.sin(t * 16) * 0.18,
      fe: 0.3,
      ba: -2.2 - Math.sin(t * 16) * 0.18,
      be: -0.3,
      lean: -0.06,
      lift: 0,
    };
  if (pose === 'climb') {
    const a = Math.sin(step * Math.PI);
    return {
      ...base,
      ft: 0.25 + a * 0.25,
      fk: 0.5 + a * 0.5,
      bt: -0.25 + a * 0.25,
      bk: -0.5 + a * 0.5,
      fa: 2.75,
      fe: 0.1 - a * 0.5,
      ba: -2.75,
      be: -0.1 - a * 0.5,
      lean: 0,
      lift: 0,
      nod: 0,
    };
  }
  if (pose === 'dig')
    return {
      ...base,
      fa: reach,
      fe: 0.15,
      ba: reach - 0.5,
      be: 0.5,
      lean: 0.1,
    };
  if (pose === 'hurt')
    return {
      ...base,
      ft: 0.9,
      fk: 0.3,
      bt: 0.5,
      bk: 0.2,
      fa: 1.9,
      fe: 0.2,
      ba: -1.9,
      be: -0.2,
      lean: -0.35,
      lift: 0,
    };
  return base;
}

type Point = [number, number];
const from = ([x, y]: Point, angle: number, length: number): Point => [
  x + Math.sin(angle) * length,
  y + Math.cos(angle) * length,
];

/** Draws a part with the pixel (ox, oy) of its art on the joint. */
function hang(
  p: Pen,
  part: HTMLCanvasElement,
  [x, y]: Point,
  angle: number,
  ox: number,
  oy: number
) {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.rotate(-angle);
  // One more for the outline.
  g.drawImage(part, -ox - 1, -oy - 1);
  g.restore();
}

export class Doll {
  private now?: Joints;
  private pose: Pose = 'stand';

  /** Moves the joints a little closer to the pose. Once a tick. */
  step(pose: Pose, step: number, t: number, reach = 0) {
    this.pose = pose;
    const want = target(pose, step, t, reach);
    if (!this.now) this.now = want;
    const rate = pose === 'dig' || pose === 'hurt' ? 0.7 : 0.38;
    for (const key of Object.keys(want) as (keyof Joints)[])
      this.now[key] += (want[key] - this.now[key]) * rate;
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
    }: {
      flip?: boolean;
      spaced?: boolean;
      back?: boolean;
      blink?: boolean;
    } = {}
  ) {
    const { g } = p;
    const j = this.now ?? target('stand', 0, 0, 0);
    g.save();
    g.translate(x, y - j.lift);
    if (flip) g.scale(-1, 1);
    const hip: Point = [0, -7];
    const neck = from(hip, Math.PI - j.lean, 6.5);
    const leg = (thigh: number, knee: number, side: number) => {
      const top: Point = [hip[0] + side, hip[1]];
      hang(p, parts.leg(), top, thigh, 1.5, 0.5);
      hang(p, parts.shin(), from(top, thigh, 3), thigh - knee, 1.5, 0);
    };
    const arm = (angle: number, elbow: number, side: number) => {
      const top: Point = [neck[0] + side, neck[1] + 1.4];
      hang(p, parts.fore(), from(top, angle, 3.2), angle + elbow, 1, 0);
      hang(p, parts.arm(), top, angle, 1, 0.5);
    };
    const wide = back ? 2 : 1.2;
    arm(j.ba, j.be, back ? -4 : -1.5);
    leg(j.bt, j.bk, -wide);
    leg(j.ft, j.fk, wide);
    if (spaced && !back) hang(p, pack(), neck, j.lean, 6, 0);
    hang(p, back ? parts.trunkBehind() : parts.trunk(), neck, j.lean, 3.5, 0);
    if (spaced && back) hang(p, pack(), neck, j.lean, 1.5, 0);
    const head = back
      ? parts.behind()
      : this.pose === 'hurt'
        ? parts.ouch()
        : blink
          ? parts.blink()
          : parts.head();
    const top: Point = [neck[0], neck[1] + 0.6 + j.nod];
    hang(p, head, top, j.lean * 0.5, 4.6, 10);
    if (spaced) hang(p, dome(), top, j.lean * 0.5, 5.6, 11);
    arm(j.fa, j.fe, back ? 4 : 1);
    g.restore();
  }
}
