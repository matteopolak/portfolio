/*
 * The hero is a little digging robot in a hard hat. Every part of it is a pixel
 * sprite of its own; the parts turn around their joints and move smoothly from
 * one pose to the next. It looks right; the game mirrors it.
 */
import { K } from '../engine/parts.ts';
import {
  context,
  makeCanvas,
  makeSprite,
  Pen,
  rgb,
  type Palette,
} from '../engine/pix.ts';

export type Pose =
  | 'stand'
  | 'run'
  | 'jump'
  | 'fall'
  | 'climb'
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
}

const metal: Palette = {
  // Hat and lamp.
  y: '#ffc53a',
  Y: '#fff0a0',
  o: '#e08a24',
  O: '#a85a1c',
  w: '#ffffff',
  // Painted steel, light and dark, and the bare metal of the joints.
  a: '#f2f4fa',
  b: '#c2cadc',
  c: '#8c98b4',
  d: '#5a6684',
  D: '#3c4664',
  k: '#141c34',
  K: '#26345a',
  // What glows.
  e: '#7affe0',
  E: '#2ec4b0',
  r: '#ff6a5a',
};

/** A part with its outline, without, and in the shade of the body. */
interface Piece {
  edged: HTMLCanvasElement;
  plain: HTMLCanvasElement;
  shade: HTMLCanvasElement;
}
function piece(rows: readonly string[], palette: Palette) {
  let made: Piece | undefined;
  const dark = Object.fromEntries(
    Object.entries(palette).map(([key, color]) => [
      key,
      `rgb(${rgb(color)
        .map((v, i) => Math.round(v * [0.66, 0.68, 0.78][i]))
        .join()})`,
    ])
  );
  return () =>
    (made ??= {
      edged: makeSprite(rows, palette, K),
      plain: makeSprite(rows, palette, 'transparent'),
      shade: makeSprite(rows, dark, 'transparent'),
    });
}

const hat = ['..yyyyy..', '.yYYyyyy.', '.yYyyyyww', 'ooooooooo'];
/** A box with a screen on it, and a bolt for an ear. */
const face = (...rows: string[]) =>
  piece([...hat, ...rows, '.abbbbbc.', '...dDd...'], metal);
const parts = {
  head: face('.adkkkkkk', '.crkekekk', '.bdkekekk'),
  blink: face('.adkkkkkk', '.crkkkkkk', '.bdkekekk'),
  ouch: face('.adkkkkkk', '.crkrkrkk', '.bdkkrkkk'),
  behind: piece(
    [
      '..yyyyy..',
      '.yYYyyyy.',
      '.yYyyyyo.',
      'ooooooooo',
      '.aaaaaab.',
      'rbdDdDdbr',
      '.bdDdDdb.',
      '.bbbbbbc.',
      '...dDd...',
    ],
    metal
  ),
  // A chest plate with a light in it, on a spine that can be seen.
  trunk: piece(
    ['abbbc', 'abeEc', 'abEEc', '.bbc.', '..d..', '.dDd.', '.bcc.'],
    metal
  ),
  trunkBehind: piece(
    ['abbbc', 'adDdc', 'adDdc', '.bbc.', '..d..', '.dDd.', '.bcc.'],
    metal
  ),
  // Thin rods between round joints, and a claw at the end.
  arm: piece(['b', 'd', 'D', 'd'], metal),
  fore: piece(['.c.', '.d.', 'obo', 'y.y'], metal),
  leg: piece(['c', 'd', 'D', 'd'], metal),
  shin: piece(['.b..', '.b..', '.bc.', 'ooyo'], metal),
};
const pack = piece(['aab', 'abb', 'obb', 'bbc'], metal);
const dome = piece(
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
  if (pose === 'crouch')
    return {
      ...base,
      ft: 1.15,
      fk: 1.95,
      bt: 0.55,
      bk: 1.9,
      fa: 0.9,
      fe: 0.7,
      ba: -0.5,
      be: 0.4,
      lean: 0.32,
      lift: -1.6,
      nod: 0.4,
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
      fa: 2.7,
      fe: 0.2,
      ba: -2.7,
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
      fa: 2.1,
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

const quick = new Set<Pose>(['roll', 'dive', 'dash', 'slam', 'crouch']);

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

type Point = [number, number];
const from = ([x, y]: Point, angle: number, length: number): Point => [
  x + Math.sin(angle) * length,
  y + Math.cos(angle) * length,
];

type Hung = { part: Piece; at: DOMMatrix; dim: boolean };
let queue: Hung[] = [];
/** Puts a part up with the pixel (ox, oy) of its art on the joint. */
function hang(
  p: Pen,
  part: Piece,
  [x, y]: Point,
  angle: number,
  ox: number,
  oy: number,
  /** On the far side of the body. */
  dim = false
) {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.rotate(-angle);
  // One more for the outline.
  g.translate(-ox - 1, -oy - 1);
  queue.push({ part, at: g.getTransform(), dim });
  g.restore();
}
/** Draws what hangs there as one figure, with a single line around it. */
function flush({ g }: Pen) {
  g.save();
  for (const { part, at } of queue) {
    g.setTransform(at);
    g.drawImage(part.edged, 0, 0);
  }
  for (const { part, at, dim } of queue) {
    g.setTransform(at);
    g.drawImage(dim ? part.shade : part.plain, 0, 0);
  }
  g.restore();
  queue = [];
}

/** Room around him in a silhouette. */
export const ROOM = 24;

export class Doll {
  private now?: Joints;
  private readonly raised = [false, false];
  /** Which foot came down in this tick, if one did. */
  planted?: number;
  private pose: Pose = 'stand';

  /** How high up the ladder, in pixels. */
  private rung = 0;

  /**
   * Moves the joints a little closer to the pose. Once a tick. On a ladder
   * `step` is the height, so that hands and feet stay where they hold on.
   * With `reach` both arms go there, whatever the legs are doing.
   */
  step(pose: Pose, step: number, t: number, reach?: number) {
    this.planted = undefined;
    this.pose = pose;
    if (pose === 'climb') this.rung = -step;
    const want = target(pose, step, t);
    if (reach !== undefined)
      Object.assign(want, {
        fa: reach,
        fe: 0.15,
        ba: reach - 0.5,
        be: 0.5,
        lean: Math.max(want.lean, 0.1),
      });
    if (!this.now) this.now = want;
    for (const key of Object.keys(want) as (keyof Joints)[]) {
      const arm = reach !== undefined && /^[fb][ae]$/.test(key);
      const rate = arm || pose === 'hurt' ? 0.7 : quick.has(pose) ? 0.55 : 0.38;
      this.now[key] += (want[key] - this.now[key]) * rate;
    }
    // A foot that has been in the air comes down again.
    const { ft, fk, bt, bk, lift } = this.now;
    [ft - fk, bt - bk].forEach((shin, i) => {
      const thigh = i ? bt : ft;
      const high = 7 - 3.4 * Math.cos(thigh) - 3.5 * Math.cos(shin) + lift;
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
    const { g } = p;
    const off = 1 - Number(spaced);
    const j = this.now ?? target('stand', 0, 0);
    g.save();
    g.translate(x, y - j.lift);
    if (flip) g.scale(-1, 1);
    if (spin) {
      g.translate(0, -8);
      g.rotate(spin);
      g.translate(0, 8);
    }
    const hip: Point = [0, -7];
    const neck = from(hip, Math.PI - j.lean, 6.5);
    const leg = (thigh: number, knee: number, side: number) => {
      const top: Point = [hip[0] + side, hip[1]];
      const dim = side < 0 && !back;
      hang(p, parts.shin(), from(top, thigh, 3.4), thigh - knee, 1.5, 0, dim);
      hang(p, parts.leg(), top, thigh, 0.5, 0.5, dim);
    };
    const arm = (angle: number, elbow: number, side: number) => {
      const top: Point = [neck[0] + side, neck[1] + 1.4];
      const dim = side < 0 && !back;
      hang(p, parts.fore(), from(top, angle, 3.2), angle + elbow, 1.5, 0, dim);
      hang(p, parts.arm(), top, angle, 0.5, 0.5, dim);
    };
    if (this.pose === 'climb') {
      this.climb(p);
      flush(p);
      g.restore();
      return;
    }
    const wide = back ? 1.6 : 0.9;
    arm(j.ba, j.be, back ? -3 : -1.4);
    leg(j.bt, j.bk, -wide);
    leg(j.ft, j.fk, wide);
    // The pack comes from the side, the helmet from above.
    if (spaced && !back)
      hang(p, pack(), [neck[0] - off * 22, neck[1]], j.lean, 5, 0);
    hang(p, back ? parts.trunkBehind() : parts.trunk(), neck, j.lean, 2.5, 0);
    if (spaced && back) hang(p, pack(), neck, j.lean, 1.5, 0);
    const head = back
      ? parts.behind()
      : this.pose === 'hurt'
        ? parts.ouch()
        : blink
          ? parts.blink()
          : parts.head();
    const top: Point = [neck[0], neck[1] + 0.6 + j.nod];
    hang(p, head, top, j.lean * 0.5, 4.5, 9);
    if (spaced)
      hang(p, dome(), [top[0], top[1] - off * 28], j.lean * 0.5, 5.8, 10.5);
    // The near arm has a line of its own, so that it stands out.
    flush(p);
    arm(j.fa, j.fe, back ? 3 : 0.8);
    flush(p);
    g.restore();
  }

  /**
   * Seen from behind, hand over hand. Each hand holds a rung for half of the
   * way while the body passes it, then reaches for the next one; the foot of
   * the other side goes with it. Going down runs the same thing backwards.
   */
  private climb(p: Pen) {
    const lap = (((this.rung / 16) % 1) + 1) % 1;
    /** 0 is as high as it reaches, 1 as low as it lets go. */
    const hold = (off: number) => {
      const f = (lap + off) % 1;
      if (f < 0.5) return f * 2;
      const u = (f - 0.5) * 2;
      return 1 - u * u * (3 - 2 * u);
    };
    const [one, two] = [hold(0), hold(0.5)];
    const sway = (one - two) * 0.7;
    // Two bones from `top` to `end`, the joint bent outwards.
    const limb = (
      top: Point,
      end: Point,
      a: number,
      b: number,
      side: number,
      upper: Piece,
      lower: Piece
    ) => {
      const dx = end[0] - top[0];
      const dy = end[1] - top[1];
      const far = Math.max(0.5, Math.min(a + b - 0.01, Math.hypot(dx, dy)));
      const aim = Math.atan2(dx, dy);
      const bend = Math.acos(
        Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far)))
      );
      const first = aim + bend * side;
      const mid = from(top, first, a);
      const last = Math.atan2(end[0] - mid[0], end[1] - mid[1]);
      hang(p, lower, mid, last, 1.5, 0);
      hang(p, upper, top, first, 0.5, 0.5);
    };
    // Knees come towards the ladder, so from here a leg only gets shorter.
    const leg = (side: number, lift: number) => {
      const { g } = p;
      g.save();
      g.translate(side * 1.6 + sway * 0.4, -7.4);
      g.scale(1, 1 - lift * 0.55);
      hang(p, parts.shin(), [0, 3.4], 0, side < 0 ? 2 : 1.5, 0);
      hang(p, parts.leg(), [0, 0], 0, 0.5, 0.5);
      g.restore();
    };
    const arms = [parts.arm(), parts.fore()] as const;
    const high = -13.4;
    for (const [side, foot, hand] of [
      [-1, two, one],
      [1, one, two],
    ]) {
      leg(side, 1 - foot);
      limb(
        [side * 2.8 + sway, high + 1.6],
        [side * 5.4, high - 7 + hand * 8],
        4.4,
        4.4,
        side,
        ...arms
      );
    }
    hang(p, parts.trunkBehind(), [sway, high], 0, 2.5, 0);
    hang(p, parts.behind(), [sway * 1.4, high + 0.6], sway * 0.05, 4.5, 9);
  }
}
