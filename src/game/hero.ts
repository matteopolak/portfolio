/*
 * The hero is a little digging robot in a hard hat. Every part of it is a pixel
 * sprite of its own; the parts turn around their joints and move smoothly from
 * one pose to the next. It looks right; the game mirrors it.
 */
import { K } from './parts.ts';
import { makeSprite, rgb, type Palette, type Pen } from './pix.ts';

export type Pose = 'stand' | 'run' | 'jump' | 'fall' | 'climb' | 'hurt';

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
  // Hat and lamp, gloves and boots.
  y: '#ffc53a',
  Y: '#fff0a0',
  o: '#e08a24',
  O: '#a85a1c',
  w: '#ffffff',
  // Shell, light and round; dark joints; a screen for a face.
  a: '#f6f2ea',
  b: '#cfd3e0',
  c: '#98a0b8',
  d: '#6a7390',
  D: '#4a5270',
  k: '#1b2440',
  K: '#2c3a62',
  e: '#7affe0',
  r: '#ff6a5a',
  // Dungarees.
  t: '#3f86c8',
  T: '#2c5f9c',
  l: '#7cc0ee',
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

const hat = [
  '...yyyyy...',
  '..yYYyyyy..',
  '.yYYyyyywwo',
  '.yYyyyyywwo',
  'ooooooooooo',
];
const face = (...rows: string[]) =>
  piece([...hat, ...rows, '..bbbbbbb..'], metal);
const parts = {
  head: face('.aaKKKKKKb.', '.aakekkekb.', '.aakekkekb.', '.bakkkkkkb.'),
  blink: face('.aaKKKKKKb.', '.aakkkkkkb.', '.aakekkekb.', '.bakkkkkkb.'),
  ouch: face('.aaKKKKKKb.', '.aarkrrkrb.', '.aakrkkrkb.', '.barkrrkrb.'),
  behind: piece(
    [
      '...yyyyy...',
      '..yYYyyyy..',
      '.yYYyyyyyo.',
      '.yYyyyyyyo.',
      'ooooooooooo',
      '.aaaaaaaab.',
      '.aabddddbb.',
      '.aabbbbbbb.',
      '.babddddbb.',
      '..bbbbbbb..',
    ],
    metal
  ),
  trunk: piece(
    ['.aabab.', 'atatatb', 'tlttttT', 'tlyyttT', 'tlttttT', '.ttttT.'],
    metal
  ),
  trunkBehind: piece(
    ['.aabab.', 'atabatb', 'tlttttT', 'tltttTT', 'tlttttT', '.ttttT.'],
    metal
  ),
  arm: piece(['ab', 'ab', 'bc', 'cc'], metal),
  fore: piece(['ab', 'bc', 'yoo', 'ooO'], metal),
  leg: piece(['ttT', 'ttT', 'ttT'], metal),
  shin: piece(['ttT.', 'abb.', 'yooo', 'OOOO'], metal),
};
const pack = piece(['aab', 'abb', 'obb', 'abb', 'bbc'], metal);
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

export class Doll {
  private now?: Joints;
  private pose: Pose = 'stand';

  /** How high up the ladder, in pixels. */
  private rung = 0;

  /**
   * Moves the joints a little closer to the pose. Once a tick. On a ladder
   * `step` is the height, so that hands and feet stay where they hold on.
   * With `reach` both arms go there, whatever the legs are doing.
   */
  step(pose: Pose, step: number, t: number, reach?: number) {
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
      const rate = arm || pose === 'hurt' ? 0.7 : 0.38;
      this.now[key] += (want[key] - this.now[key]) * rate;
    }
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
    const j = this.now ?? target('stand', 0, 0);
    g.save();
    g.translate(x, y - j.lift);
    if (flip) g.scale(-1, 1);
    const hip: Point = [0, -7];
    const neck = from(hip, Math.PI - j.lean, 6.5);
    const leg = (thigh: number, knee: number, side: number) => {
      const top: Point = [hip[0] + side, hip[1]];
      const dim = side < 0 && !back;
      hang(p, parts.leg(), top, thigh, 1.5, 0.5, dim);
      hang(p, parts.shin(), from(top, thigh, 3), thigh - knee, 1.5, 0, dim);
    };
    const arm = (angle: number, elbow: number, side: number) => {
      const top: Point = [neck[0] + side, neck[1] + 1.4];
      const dim = side < 0 && !back;
      hang(p, parts.fore(), from(top, angle, 3.2), angle + elbow, 1, 0, dim);
      hang(p, parts.arm(), top, angle, 1, 0.5, dim);
    };
    if (this.pose === 'climb') {
      this.climb(p);
      flush(p);
      g.restore();
      return;
    }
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
    hang(p, head, top, j.lean * 0.5, 5, 10);
    if (spaced) hang(p, dome(), top, j.lean * 0.5, 5.6, 11);
    // The near arm has a line of its own, so that it stands out.
    flush(p);
    arm(j.fa, j.fe, back ? 4 : 1);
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
      lower: Piece,
      ox: number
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
      hang(p, lower, mid, last, ox, 0);
      hang(p, upper, top, first, ox, 0.5);
    };
    // Knees come towards the ladder, so from here a leg only gets shorter.
    const leg = (side: number, lift: number) => {
      const { g } = p;
      g.save();
      g.translate(side * 2 + sway * 0.4, -7.4);
      g.scale(1, 1 - lift * 0.55);
      hang(p, parts.shin(), [0, 3], 0, side < 0 ? 2.5 : 1.5, 0);
      hang(p, parts.leg(), [0, 0], 0, 1.5, 0.5);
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
        [side * 3.6 + sway, high + 1.6],
        [side * 6.4, high - 7 + hand * 8],
        4.4,
        4.4,
        side,
        ...arms,
        1
      );
    }
    hang(p, parts.trunkBehind(), [sway, high], 0, 3.5, 0);
    hang(p, parts.behind(), [sway * 1.4, high + 0.6], sway * 0.05, 5, 10);
  }
}
