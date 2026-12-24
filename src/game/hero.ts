/*
 * The hero is a paper doll: a head, a trunk and jointed limbs that move
 * smoothly from one pose to the next. He looks right; the game mirrors him.
 * A miner: hard hat with a lamp, beard, work shirt and dungarees.
 */
import { figure, K } from './parts.ts';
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

const colors = {
  cave: {
    shirt: '#d8d2c0',
    shirtDark: '#a59d8a',
    trousers: '#a0673c',
    trousersDark: '#74462a',
    boot: '#4c3a34',
    hand: '#e8aa7c',
    pack: '#a0673c',
    packLight: '#c08450',
  },
  space: {
    shirt: '#eef1f8',
    shirtDark: '#b4bccf',
    trousers: '#e2e6f0',
    trousersDark: '#a4acc4',
    boot: '#e07a30',
    hand: '#e07a30',
    pack: '#8d96ae',
    packLight: '#c8cedd',
  },
};

const face: Palette = {
  y: '#f2b632',
  Y: '#ffd968',
  o: '#c07f1e',
  h: '#5c3823',
  H: '#7a4c2e',
  b: '#8a4f2a',
  B: '#6b3a20',
  s: '#f6c79a',
  S: '#d99a6c',
  e: K,
  w: '#fffbe0',
  g: '#7d8296',
};
const heads = {
  side: figure(
    [
      '..yYYyy...',
      '.yYYyyyyg.',
      '.yyyyyygww',
      'oooooooog.',
      '.hhssssss.',
      '.hhssesse.',
      '.hbbssssSS',
      '..bbbbbbb.',
      '...bbBbb..',
      '....bbb...',
    ],
    face
  ),
  blink: figure(
    [
      '..yYYyy...',
      '.yYYyyyyg.',
      '.yyyyyygww',
      'oooooooog.',
      '.hhssssss.',
      '.hhssSssS.',
      '.hbbssssSS',
      '..bbbbbbb.',
      '...bbBbb..',
      '....bbb...',
    ],
    face
  ),
  back: figure(
    [
      '..yYYyy...',
      '.yYYyyyy..',
      '.yyyyyyy..',
      '.ooooooo..',
      '.hhhhhhh..',
      '.hHhhhhh..',
      '..hhhhh...',
      '...sss....',
    ],
    face
  ),
};
const bubble: Palette = {
  G: '#ffffff',
  g: '#b4bccf',
  c: '#4a88b8',
  C: '#8fdcf4',
  v: '#2f5f8c',
};
const helmets = {
  side: figure(
    [
      '...GGGGG...',
      '..GGGGGGgg.',
      '.GGGcccccg.',
      '.GGcCCcccvg',
      '.GGcCccccvg',
      '.GGccccccvg',
      '.gGGccccvg.',
      '..ggGGggg..',
      '...ggggg...',
    ],
    bubble
  ),
  back: figure(
    [
      '...GGGGG...',
      '..GGGGGGgg.',
      '.GGGGGGGgg.',
      '.GGGGGGGGgg',
      '.GGGGGGGGgg',
      '.GGGGGGGggg',
      '.gGGGGGggg.',
      '..ggggggg..',
      '...ggggg...',
    ],
    bubble
  ),
};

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

/** A round-ended piece of an arm or leg. */
function piece(p: Pen, a: Point, b: Point, width: number, color: string) {
  const { g } = p;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.stroke();
}

export class Doll {
  private now?: Joints;

  /** Moves the joints a little closer to the pose. Once a tick. */
  step(pose: Pose, step: number, t: number, reach = 0) {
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
    const c = spaced ? colors.space : colors.cave;
    const bulk = spaced ? 0.6 : 0;
    g.save();
    g.translate(x, y - j.lift);
    if (flip) g.scale(-1, 1);
    const hip: Point = [0, -8.2];
    const neck = from(hip, Math.PI - j.lean, 6.6);
    const leg = (thigh: number, knee: number, side: number) => {
      const top: Point = [hip[0] + side, hip[1]];
      const mid = from(top, thigh, 3.7);
      const end = from(mid, thigh - knee, 3.3);
      return { top, mid, end };
    };
    const arm = (angle: number, elbow: number, side: number) => {
      const top: Point = [neck[0] + side, neck[1] + 1.3];
      const mid = from(top, angle, 3);
      const end = from(mid, angle + elbow, 2.9);
      return { top, mid, end };
    };
    const wide = back ? 1.7 : 1;
    const fl = leg(j.ft, j.fk, wide);
    const bl = leg(j.bt, j.bk, -wide);
    const fa = arm(j.fa, j.fe, back ? 2.6 : 0.4);
    const ba = arm(j.ba, j.be, back ? -2.6 : -0.6);

    const foot = (l: typeof fl, color: string, grow: number) => {
      p.g.fillStyle = color;
      p.g.fillRect(
        l.end[0] - 1.6 - grow,
        l.end[1] - 0.4 - grow,
        (back ? 3.2 : 4.4) + grow * 2,
        2 + grow * 2
      );
    };
    const limbLeg = (l: typeof fl, dark: boolean) => {
      for (const grow of [1, 0]) {
        const color = grow ? K : dark ? c.trousersDark : c.trousers;
        piece(p, l.top, l.mid, 2.8 + bulk + grow * 2, color);
        piece(p, l.mid, l.end, 2.5 + bulk + grow * 2, color);
        foot(l, grow ? K : c.boot, grow);
      }
    };
    const limbArm = (a: typeof fa, dark: boolean) => {
      for (const grow of [0.9, 0]) {
        const color = grow ? K : dark ? c.shirtDark : c.shirt;
        piece(p, a.top, a.mid, 2.3 + bulk + grow * 2, color);
        piece(p, a.mid, a.end, 2 + bulk + grow * 2, color);
        piece(p, a.end, a.end, 2.3 + bulk + grow * 2, grow ? K : c.hand);
      }
    };

    limbArm(ba, true);
    limbLeg(bl, true);
    // The pack hangs from the shoulders, on the side of the viewer in back.
    const pack = (px: number, w: number) => {
      p.g.save();
      p.g.translate(neck[0], neck[1]);
      p.g.rotate(j.lean);
      p.g.fillStyle = K;
      p.g.fillRect(px - 1, 0, w + 2, 7.4);
      p.g.fillStyle = c.pack;
      p.g.fillRect(px, 1, w, 5.4);
      p.g.fillStyle = c.packLight;
      p.g.fillRect(px, 1, w, 1.6);
      p.g.restore();
    };
    if (!back && spaced) pack(-5.6, 3.4);
    limbLeg(fl, false);
    // Trunk.
    for (const grow of [1, 0]) {
      piece(p, hip, neck, 4.6 + bulk + grow * 2, grow ? K : c.shirt);
      if (!grow) {
        piece(
          p,
          [hip[0] - 1.4, hip[1]],
          [neck[0] - 1.4, neck[1] + 0.8],
          1.4,
          c.shirtDark
        );
        // The bib of the dungarees and its strap, or the suit's controls.
        const bib = from(hip, Math.PI - j.lean, 2.8);
        if (!spaced) {
          piece(p, hip, bib, 4.8, c.trousers);
          piece(
            p,
            [bib[0] + 0.6, bib[1]],
            [neck[0] - 0.6, neck[1]],
            1.3,
            c.packLight
          );
          p.g.fillStyle = '#ffd968';
          p.g.fillRect(bib[0] + 0.6, bib[1] - 1.6, 1.1, 1.1);
        }
        if (!back && spaced) {
          p.g.fillStyle = '#4a88b8';
          p.g.fillRect(neck[0] - 0.4, neck[1] + 2.4, 2.2, 1.6);
        }
      }
    }
    if (back) pack(-2.6, 5.2);
    const head = spaced
      ? back
        ? helmets.back()
        : helmets.side()
      : back
        ? heads.back()
        : blink
          ? heads.blink()
          : heads.side();
    g.save();
    g.translate(neck[0], neck[1] + 0.8 + j.nod);
    g.rotate(j.lean * 0.4);
    const chin = back || spaced ? 1 : 3;
    g.drawImage(
      head,
      -head.width / 2 + (back ? 0.5 : 0.4),
      -head.height + chin
    );
    g.restore();
    limbArm(fa, false);
    g.restore();
    return j.lean;
  }
}
