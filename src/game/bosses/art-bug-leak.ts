/* What the bug and the memory leak are made of. */
import { painted } from '../engine/easel.ts';
import { art, K } from '../engine/parts.ts';
import { context, hash, makeCanvas, Pen } from '../engine/pix.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Art that gets its dark line around it by itself. */
const lined = (
  w: number,
  h: number,
  ox: number,
  oy: number,
  draw: (p: Pen) => void
) =>
  art(w, h, ox, oy, (p) => {
    const flat = painted(w, h, draw);
    const dark = makeCanvas(w, h);
    const g = context(dark);
    g.drawImage(flat, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = K;
    g.fillRect(0, 0, w, h);
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      p.g.drawImage(dark, x, y);
    p.g.drawImage(flat, 0, 0);
  });

/**
 * A round thing, lit from the upper left, in as many tones as there are, the
 * darkest first. `mark` may leave a pixel out, or give it a colour or a shade.
 */
function orb(
  p: Pen,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tones: readonly string[],
  mark?: (x: number, y: number) => string | number | false | undefined
) {
  for (let y = -Math.ceil(ry); y < ry; y++)
    for (let x = -Math.ceil(rx); x < rx; x++) {
      const [u, v] = [(x + 0.5) / rx, (y + 0.5) / ry];
      const far = u * u + v * v;
      if (far > 1) continue;
      const own = mark?.(x, y);
      if (own === false) continue;
      if (typeof own === 'string') {
        p.rect(cx + x, cy + y, 1, 1, own);
        continue;
      }
      const light =
        0.36 - u * 0.36 - v * 0.52 + Math.sqrt(1 - far) * 0.3 + (own ?? 0);
      const n = light * tones.length + (((x + y) & 1) - 0.5) * 0.4;
      p.rect(
        cx + x,
        cy + y,
        1,
        1,
        tones[clamp(Math.floor(n), 0, tones.length - 1)]
      );
    }
}

/* --- Pieces that fly off, bounce and fade. -------------------------------- */

type Art = ReturnType<typeof art>;
interface Piece {
  art: Art;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  spin: number;
  t: number;
  life: number;
  /** Half of it, for the floor and the walls. */
  size: number;
}
export class Debris {
  private list: Piece[] = [];
  private readonly room: { left: number; right: number; floor: number };
  constructor(room: { left: number; right: number; floor: number }) {
    this.room = room;
  }
  clear() {
    this.list = [];
  }
  throw(
    piece: Art,
    x: number,
    y: number,
    vx: number,
    vy: number,
    life = 80,
    a = 0,
    size = 5
  ) {
    this.list.push({
      art: piece,
      x,
      y,
      vx,
      vy,
      a,
      size,
      spin: vx * 0.05 + 0.03,
      t: 0,
      life,
    });
  }
  step() {
    const { left, right, floor } = this.room;
    for (const it of this.list) {
      it.t++;
      it.vy += 0.2;
      it.x += it.vx;
      it.y += it.vy;
      it.a += it.spin;
      const { size } = it;
      if (it.x < left + size || it.x > right - size) {
        it.x = Math.max(left + size, Math.min(right - size, it.x));
        it.vx *= -0.5;
      }
      if (it.y > floor - size && it.vy > 0) {
        it.y = floor - size;
        it.vy *= -0.45;
        it.vx *= 0.7;
        it.spin *= 0.6;
      }
    }
    this.list = this.list.filter(({ t, life }) => t < life);
  }
  draw(p: Pen, camX: number, camY: number) {
    for (const it of this.list)
      it.art(
        p,
        it.x - camX,
        it.y - camY,
        it.a,
        Math.min(1, (it.life - it.t) / 16)
      );
  }
}

/* --- The bug. It looks to the left. --------------------------------------- */

const RED = ['#3c0c20', '#6e142c', '#a01c34', '#d0303a', '#f0584a', '#ff9674'];
const RAGE = ['#2c0818', '#5a0c28', '#8c1230', '#bc1c34', '#e83c34', '#ff7c4c'];
const HIDE = ['#1c0e22', '#341a3a', '#54305a', '#7c4c7c', '#ac78a4', '#e4b4d0'];
const BONE = ['#6a4028', '#a86c3c', '#dca45c', '#f8d890', '#fff6d0'];

const SPOTS = [
  [-24, -8, 7.5, 7],
  [-4, -19, 9, 6],
  [2, 0, 9.5, 8.5],
  [22, -13, 6.5, 7],
  [27, 4, 6, 5.5],
  [-20, 9, 5, 3.6],
];
/** The edge below: it curves up to both ends. */
const hem = (x: number) => 13 - (x / 42) ** 2 * 5;
const caseArt = (tones: readonly string[], broken: boolean, far: boolean) =>
  lined(92, 62, 18, 20, (p) => {
    orb(p, 46, 33, 42, 31, tones, (x, y) => {
      if (y > hem(x)) return false;
      // A piece of its edge is gone.
      if (
        broken &&
        (Math.hypot(x - 24, y - 16) < 9 + hash(x >> 1, 3) * 2 ||
          Math.hypot(x + 6, y + 32) < 6 + hash(y >> 1, 4) * 2)
      )
        return false;
      const low = hem(x) - y;
      if (low < 1.5) return tones[0];
      if (low < 4) return low < 3 ? 0.24 : 0.08;
      if (low < 5) return -0.4;
      for (const [sx, sy, a, b] of SPOTS) {
        const d = Math.hypot((x - sx) / a, (y - sy) / b);
        if (d < 1) {
          const v = (x - sx) / a + (y - sy) / b;
          return d > 0.8 && v < 0
            ? '#0e0610'
            : v < -0.7
              ? '#4a2440'
              : '#26101f';
        }
        if (d < 1.16) return -0.2;
      }
      // Fine grooves run along it.
      const groove = Math.round(Math.sqrt((x + 60) ** 2 * 0.1 + (y - 30) ** 2));
      return (far ? -0.3 : 0) + (groove % 7 === 0 ? -0.09 : 0);
    });
    if (far) return;
    // The shine.
    for (const [x, y, w] of [
      [24, 11, 13],
      [20, 13, 8],
      [18, 15, 4],
      [43, 6, 5],
    ])
      p.rect(x, y, w, 1, '#ffe0c8');
    p.rect(26, 12, 8, 1, '#ffffff');
  });
/** Worn and whole, near and far; the hinge is where they turn. */
const cases = [
  [caseArt(RED, false, false), caseArt(RED, false, true)],
  [caseArt(RAGE, true, false), caseArt(RAGE, false, true)],
];
const CRACKS = [
  [
    [30, 30, 36, 24, 34, 19, 41, 13],
    [36, 24, 44, 27, 47, 33],
  ],
  [
    [60, 12, 57, 20, 64, 25, 61, 33, 68, 38],
    [64, 25, 72, 23],
    [47, 33, 45, 40],
  ],
  [
    [18, 34, 24, 37, 27, 43],
    [76, 20, 72, 23, 77, 31, 74, 36],
    [41, 13, 48, 10, 57, 20],
  ],
];
const cracks = CRACKS.map((lines) =>
  [K, '#ff8a2c'].map((c, hot) =>
    art(92, 62, 18, 20, (p) => {
      for (const line of lines)
        for (let i = 0; i + 3 < line.length; i += 2) {
          const [ax, ay, bx, by] = line.slice(i, i + 4);
          p.line(ax, ay, bx, by, c, hot ? 3 : 2);
          p.line(
            ax + (hot ? 0 : 1),
            ay + (hot ? 0 : 1),
            bx,
            by,
            hot ? '#fff0a0' : '#ff8a6a'
          );
        }
    })
  )
);
const belly = lined(84, 42, 42, 21, (p) =>
  orb(p, 42, 21, 38, 17, HIDE, (x, y) => {
    const ring = (((x + (y * y) / 26) % 11) + 11) % 11;
    return ring < 1.4 ? HIDE[0] : ring < 3 ? 0.22 : 0;
  })
);
/** Light from inside, between the rings of it. */
const furnace = art(84, 42, 42, 21, (p) => {
  for (let x = -27; x < 32; x += 11)
    for (let y = -11; y < 9; y++) {
      const at = 42 + x - (y * y) / 26;
      p.rect(at - 1, 21 + y, 3, 1, '#ff7a2c');
      p.rect(at, 21 + y, 1, 1, '#ffe890');
    }
});
const collar = lined(50, 56, 25, 32, (p) => {
  // Spikes along its back.
  for (const [x, y, h, lean] of [
    [15, 14, 10, -3],
    [24, 10, 13, 0],
    [33, 13, 11, 4],
  ])
    for (let i = 0; i < h; i++) {
      const w = (1 - i / h) * 7;
      p.rect(
        x + (lean * i) / h - w / 2,
        y - i,
        w,
        1,
        BONE[i < h * 0.4 ? 2 : 3]
      );
      p.rect(x + (lean * i) / h, y - i, w / 2, 1, BONE[1]);
    }
  orb(p, 25, 31, 18, 21, HIDE, (x, y) => {
    if (y > 15) return false;
    const rim = Math.hypot(x / 18, y / 21);
    if (rim > 0.86) return x < 4 ? '#e8705a' : '#8c2438';
    if (rim > 0.79) return -0.5;
    return hash(x >> 1, y >> 1, 7) > 0.86 ? 0.16 : 0;
  });
  // Pale marks, like a second pair of eyes.
  p.ellipse(18, 23, 4, 5, '#f8dcc0');
  p.ellipse(19, 24, 2, 3, '#a85a5c');
  p.rect(16, 20, 2, 1, '#ffffff');
});
const face = lined(40, 38, 22, 20, (p) => {
  orb(p, 21, 20, 15, 14, HIDE, (x, y) =>
    hash(x >> 1, y >> 1, 11) > 0.88 ? 0.14 : 0
  );
  // Cheek, and the plate over its mouth.
  orb(p, 12, 26, 8, 7, HIDE.slice(1));
  for (const y of [25, 28, 31]) p.rect(7, y, 6, 1, HIDE[0]);
  for (let i = 0; i < 5; i++) p.rect(24 + i * 2, 30 - i, 1, 3, HIDE[4]);
});
/** One half of its pincers; it turns at the root. */
const pincer = (far: boolean) =>
  lined(40, 26, 35, 7, (p) => {
    const tone = far ? BONE : BONE.slice(1);
    for (let i = 0; i <= 44; i++) {
      const u = i / 44;
      // Out in front, and then curving up to a point.
      const x = 34 - Math.sin(u * 1.75) * 30;
      const y = 7 + Math.sin(u * 2.5) * 11 - Math.max(0, u - 0.6) * 22;
      const r = 5 * (1 - u * 0.86);
      p.disc(x, y, r, tone[0]);
      p.disc(x - 0.5, y - 0.8, r * 0.8, tone[1]);
      p.disc(x - 0.8, y - 1.6, r * 0.5, tone[2]);
      if (!far && i % 3 === 0) p.rect(x - 1, y - r * 0.8, 1, 1, '#ffffff');
    }
    for (const [x, y] of [
      [22, 9],
      [15, 10],
    ])
      for (let i = 0; i < 5; i++) p.rect(x + i * 0.4, y - i, 5 - i, 1, tone[2]);
  });
const pincers = [pincer(false), pincer(true)];
const brow = lined(24, 12, 12, 7, (p) => {
  for (let x = 0; x < 20; x++) {
    const h = 5 + Math.sin((x / 20) * Math.PI) * 2;
    p.rect(2 + x, 9 - h, 1, h, HIDE[2]);
    p.rect(2 + x, 9 - h, 1, 2, HIDE[4]);
  }
  p.rect(3, 9, 17, 1, HIDE[0]);
});
const lens = (tones: readonly string[], r: number) =>
  lined(r * 2 + 4, r * 2 + 4, r + 2, r + 2, (p) =>
    orb(p, r + 2, r + 2, r, r, tones, (x, y) =>
      (x + ((y >> 1) & 1) * 2) % 4 === 0 || y % 3 === 0 ? -0.1 : 0.06
    )
  );
const CALM = ['#7a3a0c', '#c87414', '#f8b428', '#ffe070', '#fffbd0'];
const MAD = ['#5c0418', '#a80c1c', '#f02c24', '#ff7a3c', '#ffe8a0'];
const eyes = [CALM, MAD].map((tones) => [lens(tones, 8), lens(tones, 6)]);
const legArt = (
  w: number,
  r: number,
  tones: readonly string[],
  spikes: boolean
) =>
  lined(w + 8, 16, 4, 8, (p) => {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const half = spikes
        ? r * (1 - u * 0.75)
        : r * (0.65 + Math.sin(u * 2.8) * 0.45);
      for (let y = -Math.round(half); y < half; y++) {
        const n = 0.55 - (y / half) * 0.42 - u * 0.1;
        p.rect(
          4 + x,
          8 + y,
          1,
          1,
          tones[clamp(Math.floor(n * tones.length), 0, tones.length - 1)]
        );
      }
      if (spikes && x % 7 === 4 && x < w - 5) {
        p.rect(4 + x, 8 + half, 2, 3, BONE[2]);
        p.rect(4 + x, 8 + half + 2, 1, 2, BONE[3]);
      }
    }
    if (spikes) p.rect(w + 1, 7, 4, 2, BONE[3]);
    else p.disc(4, 8, r * 0.8, tones[2]);
  });
const [UPPER, LOWER] = [19, 25];
const limbs = [HIDE, HIDE.slice(0, 3)].map((tones) => [
  legArt(UPPER, 4.4, tones, false),
  legArt(LOWER, 3.6, tones, true),
]);
const knees = [HIDE, HIDE.slice(0, 3)].map((tones) =>
  lined(12, 12, 6, 6, (p) => orb(p, 6, 6, 4, 4, tones.slice(1)))
);
const wing = lined(78, 34, 4, 28, (p) => {
  p.g.globalAlpha = 0.62;
  for (let x = 0; x < 70; x++) {
    const u = x / 70;
    const top = 20 * Math.sin(u ** 0.75 * Math.PI) ** 0.6;
    const low = 6 * Math.sin(u * Math.PI) ** 0.8;
    p.rect(
      4 + x,
      26 - top - u * 3,
      1,
      top + low,
      u < 0.5 ? '#ffd8a0' : '#ffeccc'
    );
    p.rect(4 + x, 26 - top - u * 3, 1, 2, '#fffaf0');
  }
  p.g.globalAlpha = 0.9;
  for (const [x, y] of [
    [68, 13],
    [72, 22],
    [54, 7],
    [58, 29],
    [34, 8],
  ])
    p.line(4, 26, x, y, '#b86c3c');
  p.line(38, 17, 44, 26, '#b86c3c');
  p.line(54, 13, 57, 25, '#b86c3c');
});

/** What moves on it; all of it from 0 to 1 unless it says otherwise. */
export interface BugPose {
  /** How far it has walked. */
  legs: number;
  bite: number;
  /** The cases stand open, and the wings beat. */
  open: number;
  fly: number;
  /** Lies on its back. */
  over: number;
  nod: number;
  look: { x: number; y: number };
  dazed: boolean;
  /** The second stage: broken, hot and angry. */
  rage: number;
  hurt: number;
  /** Legs curl up. */
  curl: number;
  brow: number;
}

/** Hip, knee and foot; the knee always points up. */
function leg(
  p: Pen,
  back: number,
  hx: number,
  hy: number,
  fx: number,
  fy: number,
  way: number
) {
  const far = clamp(Math.hypot(fx - hx, fy - hy), 6, UPPER + LOWER - 1);
  const to = Math.atan2(fy - hy, fx - hx);
  const bend = Math.acos(
    clamp((UPPER ** 2 + far ** 2 - LOWER ** 2) / (2 * UPPER * far), -1, 1)
  );
  const a = to + bend * way;
  const [kx, ky] = [hx + Math.cos(a) * UPPER, hy + Math.sin(a) * UPPER];
  const [tx, ty] = [hx + Math.cos(to) * far, hy + Math.sin(to) * far];
  limbs[back][1](p, kx, ky, Math.atan2(ty - ky, tx - kx));
  limbs[back][0](p, hx, hy, a);
  knees[back](p, kx, ky);
}

export function drawBug(p: Pen, t: number, pose: BugPose) {
  const { g } = p;
  const { legs, bite, open, fly, over, look, dazed, rage, curl } = pose;
  const mad = rage > 0.5 ? 1 : 0;
  const breath = Math.sin(t * 2.6) * 0.8;
  g.save();
  if (over) {
    // Turns around its middle, and lies on its shell.
    g.translate(0, -28 + over * 5);
    g.rotate(over * Math.PI);
    g.translate(0, 28);
  }
  const walk = (i: number, back: number) => {
    const a = legs + (i + back) * Math.PI + i * 0.35;
    const [hx, hy] = [-15 + i * 18 + back * 7, -18 - back * 2];
    const spread = [-25, 15, 27][i];
    const loose = Math.max(over, fly * 0.9, curl);
    const kick = Math.sin(t * (over ? 17 : 5) + i * 2.3 + back * 1.7);
    const foot = {
      x: hx + spread + Math.sin(a) * 7,
      y: -2 - Math.max(0, Math.cos(a)) * 6 - back * 2,
    };
    const hang = {
      x: hx + spread * 0.6 + kick * (over ? 8 : 2) * (1 - curl),
      y: -4 + (over ? 14 + kick * 6 : 4) * (1 - curl) - curl * 10,
    };
    leg(
      p,
      back,
      hx,
      hy,
      foot.x + (hang.x - foot.x) * loose,
      foot.y + (hang.y - foot.y) * loose,
      i === 0 ? 1 : -1
    );
  };
  for (const i of [0, 1, 2]) walk(i, 1);
  belly(p, 18, -25 + breath * 0.4);
  if (mad) {
    g.save();
    g.globalAlpha = 0.55 + Math.sin(t * 6) * 0.35;
    furnace(p, 18, -25 + breath * 0.4);
    g.restore();
  }
  const [hingeX, hingeY] = [-8, -41 + breath * 0.5];
  const lift = open * 0.95 + (over ? Math.sin(t * 15) * 0.02 : 0);
  cases[mad][1](p, hingeX + 3, hingeY - 2, -lift * 1.28, 0.97);
  if (fly > 0.02) {
    // So fast that there are three of each.
    const beat = Math.sin(t * 74);
    for (const [ghost, turn, size] of [
      [0.34, 0.5, 1],
      [0.5, 0, 1],
      [0.85, -0.34, 1],
    ]) {
      g.save();
      g.globalAlpha = ghost;
      for (const side of [0, 1])
        wing(
          p,
          hingeX + 3 + side * 5,
          hingeY + 3,
          -0.62 + side * 0.36 + (turn + beat * 0.36) * fly,
          size * (0.55 + fly * 0.45) * (side ? 0.86 : 1),
          fly * (side ? 0.8 : 1)
        );
      g.restore();
    }
  }
  cases[mad][0](p, hingeX, hingeY, -lift);
  cracks.forEach((crack, i) => {
    if (pose.hurt <= i) return;
    if (!mad) return crack[0](p, hingeX, hingeY, -lift);
    g.save();
    g.globalAlpha = 0.72 + Math.sin(t * 7 + i) * 0.28;
    crack[1](p, hingeX, hingeY, -lift);
    g.restore();
  });
  for (const i of [2, 1, 0]) walk(i, 0);

  // Everything in front hangs on the neck.
  g.save();
  g.translate(-24, -26);
  g.rotate(pose.nod * 0.3);
  g.translate(0, breath * 0.4);
  // Feelers: the far one, and in front the near one.
  const feeler = (x: number, y: number, side: number) => {
    let [ax, ay] = [x, y];
    let a = -1.9 - side * 0.35 + bite * 0.3;
    const stop = mad && side ? 5 : 9;
    for (let i = 0; i < stop; i++) {
      a -= 0.16 + Math.sin(t * 4 - i * 0.5 + side) * 0.09 - pose.brow * 0.05;
      const [bx, by] = [ax + Math.cos(a) * 4, ay + Math.sin(a) * 4];
      p.line(ax, ay, bx, by, K, 4);
      p.line(ax, ay, bx, by, side ? HIDE[2] : HIDE[4], 2);
      [ax, ay] = [bx, by];
    }
    if (stop < 9) return;
    p.disc(ax, ay, 4, K);
    p.disc(ax, ay, 3, '#e08a24');
    p.disc(ax - 0.5, ay - 0.7, 1.6, '#ffe890');
  };
  feeler(-20, -10, 1);
  pincers[1](p, -28, 4, bite * 0.55 - 0.05, 0.92);
  face(p, -16, -1);
  collar(p, 1, 0);
  feeler(-13, -11, 0);
  const seen = (x: number, y: number, size: 0 | 1) => {
    const r = size ? 6 : 8;
    eyes[mad][size](p, x, y);
    if (dazed) {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.8 + t * 8;
        p.rect(x + Math.cos(a) * i * 0.62, y + Math.sin(a) * i * 0.62, 2, 2, K);
      }
      return;
    }
    const [lx, ly] = [x + look.x * r * 0.42, y + look.y * r * 0.36];
    p.ellipse(lx, ly, r * 0.34, r * 0.52, K);
    p.rect(lx - 2, ly - r * 0.4, 2, 2, '#ffffff');
  };
  seen(-27, -6, 1);
  seen(-13, -6, 0);
  brow(p, -28, -11 + (1 - pose.brow) * -3, 0.12 + pose.brow * 0.4, 0.7);
  brow(p, -13, -13 + (1 - pose.brow) * -3, -0.05 - pose.brow * 0.38);
  pincers[0](p, -23, 7, -bite * 0.75 + 0.1);
  g.restore();
  g.restore();
}

/** What comes off it when it bursts. */
export const bugBits: readonly Art[] = [
  cases[1][0],
  cases[1][1],
  collar,
  face,
  pincers[0],
  limbs[0][0],
  limbs[0][1],
  limbs[0][1],
  eyes[1][0],
];
const shard = [0, 1, 2].map((n) =>
  lined(16, 14, 8, 7, (p) =>
    orb(p, 8, 7, 7 - n, 5 - n * 0.6, RED, (x, y) =>
      hash(x >> 1, y >> 1, n + 20) > 0.8 ? false : undefined
    )
  )
);
export const shellBits: readonly Art[] = shard;

/** An egg with something in it that wants out. */
const eggArt = lined(24, 28, 12, 14, (p) => {
  orb(
    p,
    12,
    14,
    9,
    11,
    ['#3c5a18', '#5e8a24', '#90bc3c', '#c4e868', '#f4ffc0'],
    (x, y) =>
      Math.hypot(x - 1, y - 2) < 4.4
        ? '#36501c'
        : hash(x >> 1, y >> 1, 3) > 0.85
          ? -0.25
          : 0
  );
  for (const x of [10, 14]) p.rect(x, 15, 2, 2, '#ff6a4a');
  p.line(5, 21, 10, 24, '#5e8a24');
  p.rect(8, 6, 4, 2, '#ffffff');
});
export const drawEgg = (p: Pen, x: number, y: number, t: number) =>
  eggArt(
    p,
    x,
    y,
    t * 0.12,
    1 + Math.sin(t / 3) * 0.08,
    1 - Math.sin(t / 3) * 0.08
  );
/** A coal, with fire behind it. */
const coal = lined(20, 20, 10, 10, (p) =>
  orb(
    p,
    10,
    10,
    8,
    8,
    ['#5a1420', '#a82c1c', '#f06a24', '#ffc040', '#fff8c8'],
    (x, y) => (hash(x >> 1, y >> 1, 5) > 0.72 ? '#4a1420' : undefined)
  )
);
export function drawCoal(p: Pen, x: number, y: number, t: number) {
  for (let i = 6; i > 0; i--)
    p.disc(
      x + Math.sin(t * 0.7 + i) * i * 0.5,
      y - i * 5,
      7 - i,
      i > 4 ? '#c8352c' : i > 2 ? '#f07f2e' : '#ffc93d'
    );
  coal(p, x, y, t * 0.2);
}
const slabs = [0, 1, 2].map((n) =>
  lined(18, 26, 9, 25, (p) => {
    for (let y = 0; y < 22; y++) {
      const w = 5 + (y / 22) * 8;
      const x = 9 - w / 2 + (n - 1) * (1 - y / 22) * 5;
      p.rect(x, 3 + y, w, 1, '#684454');
      p.rect(x, 3 + y, w * 0.4, 1, y < 4 ? '#ffd8a0' : '#a87888');
      p.rect(x + w * 0.75, 3 + y, w * 0.25, 1, '#33222f');
    }
    p.rect(6 + n, 14, 3, 1, '#33222f');
  })
);
/** The floor breaks up where it runs along; `u` is how far it is out. */
export function drawQuake(
  p: Pen,
  x: number,
  y: number,
  way: number,
  u: number,
  t: number
) {
  for (const [i, dx, high] of [
    [0, -10, 0.5],
    [2, 8, 0.62],
    [1, 0, 1],
  ]) {
    const beat = 0.8 + Math.abs(Math.sin(t * 0.7 + i * 2)) * 0.25;
    slabs[i](
      p,
      x + dx * way,
      y + 1,
      way * (0.24 - i * 0.05),
      0.9,
      0.78 * high * u * beat
    );
  }
  for (let i = 0; i < 4; i++) {
    const v = ((t + i * 5) % 20) / 20;
    p.disc(
      x - way * (6 + v * 20),
      y - 3 - v * 9 - i,
      (1 - v) * 4,
      i % 2 ? '#d8b0a8' : '#8a6470'
    );
  }
}

/* --- The memory leak. ----------------------------------------------------- */

/** One for each stage: from its deepest colour to where it shines. */
export const SLIME = [
  ['#08304a', '#0f5474', '#1c86ac', '#3cbcdc', '#8cecfa', '#f0ffff'],
  ['#20164e', '#3a2a86', '#5e4cc0', '#8c7cec', '#c4b8ff', '#faf6ff'],
  ['#480c30', '#7c1648', '#b82a68', '#ec5490', '#ffa0c0', '#fff0f6'],
] as const;
const [SW, SH] = [132, 84];
/** Its outline at `u` from -1 to 1. */
export const dome = (u: number) => (1 - Math.abs(u) ** 2.5) ** 0.58;
/** Painted once: the inside of it, and the skin over what floats in there. */
const skins = new Map<string, HTMLCanvasElement>();
function skin(stage: number, front: boolean) {
  const key = `${stage}${front}`;
  let made = skins.get(key);
  if (made) return made;
  made = makeCanvas(SW, SH);
  const p = new Pen(context(made));
  const c = SLIME[stage];
  const { g } = p;
  for (let x = 0; x < SW; x++) {
    const u = (x + 0.5 - SW / 2) / (SW / 2);
    const high = dome(u) * (SH - 2);
    const top = SH - high;
    for (let y = Math.floor(top); y < SH; y++) {
      const v = (y - top) / high;
      const down = SH - y;
      // How far inside: from the skin, whichever is nearest.
      const deep = Math.min(y - top, (1 - Math.abs(u)) * 66);
      const grain = ((x + y) & 1) * 0.6;
      if (!front) {
        const n =
          deep < 1.5
            ? -1
            : clamp(
                2.6 -
                  v * 1.8 -
                  Math.max(0, u) * 1.2 +
                  (deep < 9 ? 0.7 : 0) +
                  grain,
                0,
                3
              );
        p.rect(x, y, 1, 1, n < 0 ? K : c[Math.floor(n)]);
        continue;
      }
      if (deep < 1.5) {
        p.rect(x, y, 1, 1, K);
        continue;
      }
      const lit = -u * 0.8 - v * 0.7 + 0.5;
      g.globalAlpha =
        deep < 4 ? 0.95 : deep < 9 ? 0.55 : 0.2 + Math.max(0, v - 0.6) * 0.9;
      const tone =
        deep < 4
          ? lit > 0.2
            ? 4
            : lit > -0.4
              ? 3
              : 1
          : deep < 9
            ? lit > 0
              ? 3
              : 1
            : 1;
      p.rect(x, y, 1, 1, c[tone]);
      g.globalAlpha = 1;
      // Folds where it sags onto the floor.
      const fold = 6 + Math.sin(x * 0.22) * 4 + Math.sin(x * 0.51 + 2) * 2.5;
      if (Math.abs(down - fold) < 1) p.rect(x, y, 1, 1, c[4]);
      else if (down < fold && deep > 3)
        p.rect(x, y, 1, 1, down < fold - 4 ? c[1] : c[2]);
    }
  }
  if (front) {
    // Shine, and bubbles caught under the skin.
    for (const [x, y, w] of [
      [32, 14, 21],
      [26, 17, 15],
      [22, 20, 9],
      [19, 23, 5],
      [17, 27, 3],
      [15, 33, 2],
    ])
      p.round(x, y, w, 3, 1, c[5]);
    for (let i = 0; i < 9; i++) {
      const [x, y] = [
        30 + hash(i, stage + 1) * 78,
        30 + hash(i, stage + 2) * 34,
      ];
      const r = 1.5 + hash(i, stage + 3) * 2;
      p.disc(x, y, r + 1, c[4]);
      p.disc(x, y, r, c[2]);
      p.rect(x - 1, y - r + 1, 1, 1, c[5]);
    }
    for (const [x, y, w] of [
      [104, 34, 2],
      [108, 42, 2],
      [111, 50, 2],
    ])
      p.rect(x, y, w, 6, c[4]);
  }
  skins.set(key, made);
  return made;
}

const chip = (body: string, light: string, ink: string) =>
  lined(22, 18, 11, 9, (p) => {
    for (let x = 5; x < 18; x += 3) {
      p.rect(x, 2, 1, 14, '#e8d8a0');
    }
    p.rect(3, 4, 16, 10, body);
    p.rect(3, 4, 16, 1, light);
    p.rect(3, 4, 1, 10, light);
    p.rect(17, 5, 2, 9, K);
    p.rect(6, 7, 1, 4, ink);
    p.round(9, 7, 4, 4, 1, ink);
    p.rect(10, 8, 2, 2, body);
    p.rect(15, 7, 1, 4, ink);
  });
/** What it never gave back. */
export const junk: readonly Art[] = [
  chip('#2c3a44', '#6c8494', '#b8f0c8'),
  // A block with its number of bytes.
  lined(18, 18, 9, 9, (p) => {
    p.rect(2, 5, 11, 11, '#e8a02c');
    p.poly(
      [
        [2, 5],
        [5, 2],
        [16, 2],
        [13, 5],
      ],
      '#ffe08a'
    );
    p.poly(
      [
        [13, 5],
        [16, 2],
        [16, 13],
        [13, 16],
      ],
      '#a8601c'
    );
    p.rect(2, 5, 11, 1, '#fff4c0');
    p.rect(5, 8, 1, 5, '#6a3410');
    p.rect(8, 8, 3, 5, '#6a3410');
    p.rect(9, 9, 1, 3, '#e8a02c');
  }),
  // A disk.
  lined(18, 18, 9, 9, (p) => {
    p.rect(2, 2, 14, 14, '#3c4c9c');
    p.rect(2, 2, 14, 1, '#8c9cec');
    p.rect(5, 2, 8, 5, '#c8d0dc');
    p.rect(10, 3, 2, 3, '#3c4c9c');
    p.rect(4, 9, 10, 7, '#fff4dc');
    p.rect(6, 11, 6, 1, '#d8604a');
    p.rect(6, 13, 4, 1, '#8a8a9c');
  }),
  // A key.
  lined(22, 12, 11, 6, (p) => {
    p.disc(6, 6, 4, '#f0c03c');
    p.disc(5, 5, 2, '#fff0a0');
    p.disc(6, 6, 1.4, '#6a3410');
    p.rect(10, 5, 10, 2, '#f0c03c');
    p.rect(10, 5, 10, 1, '#fff0a0');
    p.rect(15, 7, 2, 3, '#c08a20');
    p.rect(18, 7, 2, 2, '#c08a20');
  }),
  // A stick of memory.
  lined(32, 14, 16, 7, (p) => {
    p.rect(2, 2, 28, 9, '#2f8a54');
    p.rect(2, 2, 28, 1, '#8ce0a0');
    for (let x = 4; x < 28; x += 6) {
      p.rect(x, 4, 4, 5, '#1c2430');
      p.rect(x, 4, 4, 1, '#5c6c7c');
    }
    for (let x = 3; x < 29; x += 2) p.rect(x, 11, 1, 2, '#ffd860');
  }),
  chip('#7c2c54', '#d87ca0', '#ffe0a0'),
];
const eyeball = (r: number) =>
  lined(r * 2 + 4, r * 2 + 4, r + 2, r + 2, (p) =>
    orb(
      p,
      r + 2,
      r + 2,
      r,
      r,
      ['#8a94b4', '#c0c8dc', '#e8ecf6', '#ffffff', '#ffffff'],
      (x, y) =>
        Math.hypot(x, y) > r * 0.7 && hash(x, y, r) > 0.86
          ? '#f0909c'
          : undefined
    )
  );
const balls = new Map([10, 8, 6, 5].map((r) => [r, eyeball(r)] as const));
const fang = lined(9, 12, 4.5, 1, (p) => {
  for (let i = 0; i < 9; i++) {
    const w = 6 - i * 0.6;
    p.rect(4.5 - w / 2, 1 + i, w, 1, '#f4ecd0');
    p.rect(4.5 + w / 6, 1 + i, w / 3, 1, '#c8b890');
  }
});

export interface LeakPose {
  w: number;
  h: number;
  stage: number;
  wobble: number;
  gape: number;
  look: { x: number; y: number };
  dazed: boolean;
  /** Its eyes narrow. */
  mad: number;
  seed: number;
  /** How much it has in it. */
  load: number;
}
const EYES = [
  [
    [-17, -45, 10],
    [16, -48, 8],
  ],
  [
    [-21, -44, 10],
    [17, -46, 10],
    [-2, -60, 6],
  ],
  [
    [-25, -43, 10],
    [21, -45, 10],
    [-7, -58, 8],
    [13, -63, 6],
    [36, -34, 5],
  ],
] as const;

export function drawLeak(p: Pen, t: number, pose: LeakPose) {
  const { g } = p;
  const { w, h, stage, wobble, gape, look, dazed, mad, seed } = pose;
  const c = SLIME[stage];
  const [sx, sy] = [w / SW, h / SH];
  const wave = (u: number) =>
    1 +
    (Math.sin(u * 6 + t * 4.4 + seed) * (0.022 + wobble * 0.075) +
      Math.sin(u * 10 - t * 7) * wobble * 0.03) *
      (1 - u * u * 0.5);
  const arms = stage ? stage * 2 + 1 : 2;
  /** Arms grow out of the top, one more with every stage. */
  if (h > 26)
    for (let i = 0; i < arms; i++) {
      const u = ((i / (arms - 1)) * 2 - 1) * (stage ? 0.62 : 0.4);
      const long =
        (9 + stage * 7) * sy * (0.8 + hash(i, stage) * 0.5) * (1 + gape * 0.3);
      const [x, y] = [(u * w) / 2, -dome(u) * h * wave(u) + 5];
      for (const [grow, tone] of [
        [1, K],
        [0, c[2]],
        [-1.6, c[4]],
      ] as const)
        for (let k = 0; k <= 9; k++) {
          const v = k / 9;
          const bend =
            Math.sin(t * 3 + i * 1.8 - v * 2.4) * v * (4 + wobble * 8);
          const r =
            (6.4 - v * 3.4 + (k === 9 ? 1.6 : 0)) * Math.min(1, sy) + grow;
          if (r > 0.4)
            p.disc(
              x + bend + u * v * 9 + (grow < 0 ? -1 : 0),
              y - v * long + (grow < 0 ? -1 : 0),
              r,
              tone
            );
        }
    }
  /** In upright strips, so that waves can run through it. */
  const strips = (front: boolean) => {
    const from = skin(stage, front);
    for (let x = 0; x < SW; x += 3) {
      const [a, b] = [p.snap((x - SW / 2) * sx), p.snap((x + 3 - SW / 2) * sx)];
      const high = p.snap(h * wave((x + 1.5) / (SW / 2) - 1));
      if (b > a) g.drawImage(from, x, 0, 3, SH, a, -high, b - a, high);
    }
  };
  strips(false);
  // A dark heart that beats, and all that it has swallowed.
  const beat = 1 + Math.max(0, Math.sin(t * 5)) * 0.14;
  p.ellipse(0, -h * 0.34, w * 0.2 * beat, h * 0.2 * beat, c[0]);
  p.ellipse(-2, -h * 0.36, w * 0.13 * beat, h * 0.13 * beat, c[1]);
  const many = Math.round(4 + pose.load * 7);
  for (let i = 0; i < many; i++) {
    const a = t * (0.35 + hash(i, 1) * 0.5) + i * 2.4 + seed;
    const x = Math.cos(a) * w * (0.2 + hash(i, 2) * 0.16);
    const y = -h * (0.22 + (0.5 + 0.5 * Math.sin(a * 1.3 + i)) * 0.4);
    junk[i % junk.length](
      p,
      x,
      y,
      Math.sin(a) * 0.7,
      clamp(Math.min(sx, sy * 1.4), 0.35, 1.05)
    );
  }
  strips(true);
  // Drips run down its skin.
  for (let i = 0; i < 4; i++) {
    const v = (t * (0.25 + hash(i, 8) * 0.2) + hash(i, 9)) % 1;
    const u = -0.72 + i * 0.48;
    const y = -dome(u) * h * (0.93 - v * v * 0.8);
    p.ellipse((u * w) / 2, y, 2.4, 3.6, c[4]);
    p.rect((u * w) / 2 - 1, y - 2, 1, 2, c[5]);
  }

  const face = Math.min(1.15, Math.max(0.2, Math.min(sx * 1.1, sy * 1.5)));
  const dy = (y: number) => (y / SH) * h * 1.02;
  // The mouth, and teeth that keep their place in the lips.
  const wide = (13 + stage * 6 + gape * 5) * face;
  const high = (2 + gape * 13 + stage * 1.5) * Math.min(face, sy * 1.6);
  const my = dy(-24);
  p.ellipse(0, my, wide + 2, high + 2, K);
  p.ellipse(0, my, wide, high, '#4a0c28');
  if (high > 4) {
    p.ellipse(0, my + high * 0.55, wide * 0.62, high * 0.36, '#d8486c');
    p.ellipse(
      -wide * 0.15,
      my + high * 0.45,
      wide * 0.3,
      high * 0.14,
      '#ff90a4'
    );
  }
  const teeth = 3 + stage * 2;
  for (let i = 0; i < teeth; i++) {
    const u = ((i + 0.5) / teeth) * 2 - 1;
    const lip = Math.sqrt(1 - u * u) * high;
    const size = clamp(high / 11, 0.3, 0.95);
    fang(p, u * wide * 0.92, my - lip, 0, size);
    if (stage && i % 2)
      fang(p, u * wide * 0.8, my + lip * 0.98, Math.PI, size * 0.8);
  }
  for (const [i, [ex, ey, r]] of EYES[stage].entries()) {
    const [x, y] = [
      ex * sx * 1.05 + Math.sin(t * 2 + i) * 0.8,
      dy(ey) + Math.sin(t * 2.6 + i * 2) * 0.8,
    ];
    const blink = !dazed && (t + i * 0.13 + seed) % 3.6 < 0.12;
    const size = face;
    balls.get(r)?.(p, x, y, 0, size, size * (blink ? 0.2 : 1));
    if (blink) continue;
    const q = r * size;
    if (dazed) {
      for (let k = 0; k < 9; k++) {
        const a = k * 0.8 + t * 8 + i;
        p.rect(
          x + Math.cos(a) * k * q * 0.08,
          y + Math.sin(a) * k * q * 0.08,
          2,
          2,
          K
        );
      }
      continue;
    }
    const [lx, ly] = [x + look.x * q * 0.4, y + look.y * q * 0.36];
    p.disc(lx, ly, q * 0.56, c[1]);
    p.disc(lx, ly, q * 0.4, K);
    p.rect(lx - q * 0.4, ly - q * 0.45, 2, 2, '#ffffff');
    if (mad > 0.05) {
      // A heavy lid of slime, lower on the inside.
      const side = Math.sign(x) || 1;
      for (let k = -Math.ceil(q) - 1; k <= q + 1; k++) {
        const low = -q * (1 - mad * 0.75) + -side * k * mad * 0.42;
        const from = -Math.sqrt(Math.max(0, (q + 2) ** 2 - k * k));
        if (low <= from) continue;
        p.rect(x + k, y + from, 1, low - from, c[2]);
        p.rect(x + k, y + from, 1, 1, c[4]);
        p.rect(x + k, y + low, 1, 1, K);
      }
    }
  }
}

/** A drop as big as a fist, with a block in it. */
const globArt = SLIME.map((c) =>
  lined(26, 26, 13, 13, (p) => {
    orb(p, 13, 13, 10, 10, c.slice(1), (x, y) =>
      Math.hypot(x, y) > 8.4 ? 0.12 : undefined
    );
    p.rect(7, 7, 5, 2, c[5]);
    p.rect(6, 9, 2, 3, c[5]);
  })
);
export function drawGlob(
  p: Pen,
  stage: number,
  kind: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number
) {
  const way = Math.atan2(vy, vx);
  const speed = Math.hypot(vx, vy);
  // It leaves a tail of drops.
  for (let i = 3; i > 0; i--)
    p.disc(x - vx * i * 1.7, y - vy * i * 1.7, (5 - i) * size, SLIME[stage][3]);
  globArt[stage](
    p,
    x,
    y,
    way,
    size * (1 + speed * 0.03),
    size * (1 - speed * 0.03)
  );
  if (size > 0.7) junk[kind % junk.length](p, x, y, x * 0.03, 0.62);
}
/** What it leaves on the floor. */
export function drawPool(
  p: Pen,
  stage: number,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  t: number
) {
  const c = SLIME[stage];
  const half = Math.round((w / 2) * u);
  for (let i = -half; i < half; i += 2) {
    const v = i / half;
    const high =
      2 + (1 - v * v) * h * 0.7 + Math.sin(i * 0.4 + t * 4 + x) * 0.9;
    p.rect(x + i, y - high - 1, 2, high + 2, K);
    p.rect(x + i, y - high, 2, high, c[2]);
    p.rect(x + i, y - high, 2, 1, v < 0.2 ? c[5] : c[4]);
    p.rect(x + i, y - 1, 2, 1, c[1]);
  }
  for (let i = 0; i < 2; i++) {
    const v = (t * 0.9 + i * 0.5 + x * 0.013) % 1;
    const r = Math.sin(v * Math.PI) * 3 * u;
    const bx = x + (i - 0.5) * w * 0.4;
    if (r < 0.8) continue;
    p.disc(bx, y - h * 0.6, r + 1, K);
    p.disc(bx, y - h * 0.6, r, c[3]);
    p.rect(bx - 1, y - h * 0.6 - r * 0.6, 1, 1, c[5]);
  }
}
/** A thorn of slime out of the floor. */
const thornArt = SLIME.map((c) =>
  lined(34, 60, 17, 59, (p) => {
    for (let y = 0; y < 56; y++) {
      const u = y / 56;
      const half = 1 + u ** 1.6 * 12;
      const x = 17 + Math.sin(u * 5) * (1 - u) * 5;
      for (let k = -Math.round(half); k < half; k++) {
        const n = 3.4 - (k / half) * 1.8 - u * 0.9 + ((k + y) & 1) * 0.5;
        p.rect(x + k, 3 + y, 1, 1, c[clamp(Math.floor(n), 0, 4)]);
      }
      if (y > 6 && y < 40) p.rect(x - half * 0.5, 3 + y, 1, 1, c[5]);
    }
  })
);
export function drawThorn(
  p: Pen,
  stage: number,
  x: number,
  y: number,
  h: number,
  u: number,
  t: number
) {
  const shake = Math.sin(t * 40) * (1 - u);
  drawPool(p, stage, x, y, 38, 9, Math.min(1, u * 2), t);
  thornArt[stage](p, x + shake, y + 1, 0, 0.8 + 0.2 * u, (h / 57) * u);
}
/** All the way across, with what it holds bobbing on it. */
export function drawFlood(
  p: Pen,
  stage: number,
  x: number,
  y: number,
  w: number,
  high: number,
  t: number
) {
  const c = SLIME[stage];
  if (high < 1) return;
  const top = (i: number) =>
    high +
    Math.sin(i * 0.05 + t * 2.4) * 2.4 +
    Math.sin(i * 0.13 - t * 4) * 1.4;
  if (high > 12)
    for (let i = 0; i < 9; i++) {
      const at = (i + 0.5) * (w / 9) + Math.sin(t + i * 2) * 14;
      junk[i % junk.length](
        p,
        x - w / 2 + at,
        y - top(at) - 1,
        Math.sin(t * 1.7 + i) * 0.5
      );
    }
  for (let i = 0; i < w; i += 2) {
    const q = top(i);
    const at = x - w / 2 + i;
    p.rect(at, y - q - 1, 2, 1, K);
    p.rect(at, y - q, 2, q, c[2]);
    p.rect(at, y - q * 0.62, 2, q * 0.62, c[1]);
    p.rect(at, y - q, 2, 3, c[3]);
    p.rect(at, y - q, 2, 1, c[5]);
  }
  for (let i = 0; i < 18; i++) {
    const v = (t * (0.3 + hash(i, 2) * 0.4) + hash(i, 3)) % 1;
    p.disc(x - w / 2 + hash(i, 1) * w, y - v * high, 1 + v * 2, c[3]);
  }
}

/** Shots with a look of their own; painted over the plain ones. */
export class Volley<T extends { x: number; y: number; life: number }> {
  private list: { shot: T; draw: (p: Pen, x: number, y: number) => void }[] =
    [];
  add(shot: T, draw: (p: Pen, x: number, y: number) => void) {
    this.list.push({ shot, draw });
    return shot;
  }
  clear() {
    this.list = [];
  }
  step() {
    this.list = this.list.filter(({ shot }) => shot.life > 0);
  }
  draw(p: Pen, camX: number, camY: number) {
    for (const { shot, draw } of this.list)
      draw(p, shot.x - camX, shot.y - camY);
  }
}
