/*
 * The way out: behind the door of the last room stands a drill as big as a
 * house, with rocket engines under it. It goes up through whatever is in the
 * way, gets out of hand, and throws the hero into the sky, where the contact
 * details are. Afterwards the cave is put back tile by tile.
 */
import type { Sound } from './audio.ts';
import { at, isSolid, MAP_H, MAP_W, SKY, Tile } from './generate.ts';
import type { Doll, Pose } from './hero.ts';
import type { Light } from './light.ts';
import { art, blink, CREAM, ease, K } from './parts.ts';
import { context, hash, makeCanvas, noise, Pen, T } from './pix.ts';
import { regionById } from './regions.ts';

const GROUND = SKY * T;
/** From the middle of the machine to its feet, and to the tip of the bit. */
export const TALL = 88;

/* --- The room --------------------------------------------------------- */

/** One big fan in the wall, and rails up to the roof behind the machine. */
function hangar(p: Pen, r: () => number, mx: number) {
  for (const side of [-1, 1]) {
    const x = mx + side * 74;
    p.box(x - 7, 26, 14, 200, '#2c3648', '#0e131c', '#46546c', '#1c2432');
    for (let y = 34; y < 220; y += 18) {
      p.line(x - 5, y, x + 5, y + 16, '#46546c');
      p.line(x + 5, y, x - 5, y + 16, '#1c2432');
    }
  }
  const fx = mx - 188;
  p.disc(fx, 118, 46, '#0e131c');
  p.disc(fx, 118, 43, '#2c3648');
  p.disc(fx, 118, 37, '#0c1018');
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    for (let d = 5; d < 35; d++)
      p.disc(
        fx + Math.cos(a + d * 0.012) * d,
        118 + Math.sin(a + d * 0.012) * d,
        2 + d * 0.13,
        '#34415a'
      );
  }
  p.disc(fx, 118, 8, '#0e131c');
  p.disc(fx, 118, 6, '#46546c');
  // A plan of it on the wall, a little crooked by now.
  const bx = mx + 146;
  p.box(bx, 84, 78, 58, '#24508a', '#0e131c', '#4a80c0', '#163660');
  for (let i = 1; i < 6; i++) p.rect(bx + i * 13, 87, 1, 52, '#2f609c');
  for (let i = 1; i < 4; i++) p.rect(bx + 2, 84 + i * 14, 74, 1, '#2f609c');
  p.line(bx + 39, 90, bx + 28, 112, '#cfe4ff');
  p.line(bx + 39, 90, bx + 50, 112, '#cfe4ff');
  p.line(bx + 28, 112, bx + 50, 112, '#cfe4ff');
  p.line(bx + 28, 112, bx + 28, 128, '#cfe4ff');
  p.line(bx + 50, 112, bx + 50, 128, '#cfe4ff');
  p.line(bx + 28, 128, bx + 50, 128, '#cfe4ff');
  for (const x of [31, 39, 47])
    p.line(bx + x, 129, bx + x + (r() - 0.5) * 4, 136, '#ffc93d');
}

regionById.set('bay', {
  id: 'bay',
  kind: 'lair',
  name: 'The way out',
  line: 'It only goes up',
  rock: ['#161c28', '#263043', '#3a475f', '#51617f', '#93a6c4'],
  rockTexture: 'cobble',
  square: true,
  edge: ['#ffc93d', '#a8741c'],
  back: ['#121722', '#161c29', '#1b2231', '#212a3b', '#2b3649'],
  backTexture: 'cobble',
  dark: [0.72, 0.76, 0.86],
  glow: '#ffd88a',
  cloth: ['#c8641c', CREAM],
  platform: ['#ffe08a', '#c8842c', '#6b4128'],
  gimmick: 'ledge',
  signs: [],
  scene: hangar,
  machine: () => {},
  output: { glyphs: [], color: CREAM },
});

/** The way back into the cave, standing on (0, 0). */
export const backDoor = art(46, 60, 23, 59, (p) => {
  p.round(0, 0, 46, 66, 16, K);
  p.round(1, 1, 44, 66, 15, '#51617f');
  p.round(2, 2, 42, 66, 14, '#3a475f');
  p.round(7, 7, 32, 60, 11, K);
  p.round(8, 8, 30, 60, 10, '#ffe9a8');
  p.round(12, 14, 22, 60, 8, '#fff8dc');
  for (const [x, y] of [
    [3, 22],
    [3, 38],
    [3, 52],
    [41, 22],
    [41, 38],
    [41, 52],
  ])
    p.rect(x, y, 2, 2, '#93a6c4');
});

/* --- The machine ------------------------------------------------------ */

const BIT = 80;
const FRAMES = 12;
const bits: HTMLCanvasElement[] = [];
/** The screw, one of the steps of a turn; all of them painted once. */
function bit(n: number) {
  const f = ((n % FRAMES) + FRAMES) % FRAMES;
  if (bits[f]) return bits[f];
  const canvas = makeCanvas(92, BIT + 2);
  const p = new Pen(context(canvas));
  const turn = (u: number, y: number) =>
    (((u + y / 23 + f / FRAMES) % 1) + 1) % 1;
  const half = (y: number, side: number) =>
    2 + (y / BIT) ** 0.86 * 36 + (turn(side * 0.5, y) < 0.34 ? 3 : 0);
  for (let y = 0; y < BIT; y++) {
    const l = Math.round(half(y, -1));
    const r = Math.round(half(y, 1));
    p.rect(46 - l - 1, y + 1, l + r + 2, 1, K);
    if (!y) p.rect(45, 0, 2, 1, K);
    for (let x = -l; x < r; x++) {
      const u = Math.asin(Math.max(-1, Math.min(1, (x + 0.5) / (l + 1))));
      const v = turn(u / Math.PI, y);
      const dark = x > r * 0.45;
      const gold = y < 13;
      const c =
        v < 0.1
          ? '#262b3c'
          : v < 0.2
            ? gold
              ? '#fff0b0'
              : dark
                ? '#b4bccc'
                : '#f4f7fc'
            : v < 0.62
              ? gold
                ? dark
                  ? '#c8842c'
                  : '#ffc93d'
                : dark
                  ? '#6c7690'
                  : '#aab4c8'
              : gold
                ? '#a8641c'
                : dark
                  ? '#4a5268'
                  : '#7c869e';
      p.rect(46 + x, y + 1, 1, 1, c);
    }
  }
  bits[f] = canvas;
  return canvas;
}

const nozzle = art(30, 28, 15, 1, (p) => {
  for (let y = 0; y < 26; y++) {
    const half = Math.round(6 + (y / 26) ** 0.6 * 8);
    p.rect(15 - half, y, half * 2, 1, K);
    p.rect(16 - half, y, half * 2 - 2, 1, '#5a6278');
    p.rect(17 - half, y, 3, 1, '#a8b0c4');
    p.rect(13 + half - 4, y, 3, 1, '#363d50');
    if (y % 7 === 5) p.rect(16 - half, y, half * 2 - 2, 1, '#2c3242');
  }
  p.round(0, 23, 30, 5, 2, K);
  p.rect(2, 24, 26, 2, '#c8642c');
  p.rect(2, 24, 8, 2, '#ffa04a');
});

/** With a round hole in the middle, where he sits. */
const hull = art(104, 80, 52, 40, (p) => {
  // Fins, behind everything.
  for (const s of [-1, 1]) {
    p.poly(
      [
        [52 + s * 36, 40],
        [52 + s * 52, 62],
        [52 + s * 52, 79],
        [52 + s * 36, 70],
      ],
      K
    );
    p.poly(
      [
        [52 + s * 36, 43],
        [52 + s * 50, 63],
        [52 + s * 50, 76],
        [52 + s * 36, 68],
      ],
      s < 0 ? '#e8503c' : '#a82c38'
    );
  }
  p.round(10, 8, 84, 64, 9, K);
  p.round(11, 9, 82, 62, 8, '#c8761c');
  p.round(11, 9, 78, 58, 8, '#f0a02c');
  p.rect(18, 10, 62, 2, '#ffd880');
  p.rect(12, 18, 2, 40, '#ffd880');
  // Plates, and what holds them.
  for (const x of [30, 73]) {
    p.rect(x, 14, 1, 54, '#a85c18');
    p.rect(x + 1, 14, 1, 54, '#ffc860');
  }
  for (const x of [17, 24, 80, 87])
    for (const y of [25, 42, 59]) {
      p.rect(x, y, 3, 3, '#8a4a14');
      p.rect(x, y, 2, 2, '#ffe0a0');
    }
  // Vents on one side, a dial on the other.
  for (let k = 0; k < 4; k++) p.round(16, 31 + k * 3, 12, 2, 1, '#6b3a14');
  // Scratches: it has seen some rock.
  for (const [x, y, w] of [
    [34, 64, 9],
    [62, 17, 7],
    [77, 52, 8],
    [20, 50, 6],
  ])
    p.rect(x, y, w, 1, '#ffe0a0');
  // The collar under the bit, striped as a warning.
  p.round(6, 0, 92, 13, 3, K);
  for (let x = 0; x < 88; x++)
    for (let y = 0; y < 9; y++)
      p.rect(
        8 + x,
        2 + y,
        1,
        1,
        (x + y) % 16 < 8
          ? y < 2
            ? '#fff0a8'
            : '#ffc93d'
          : y < 2
            ? '#4a4258'
            : '#2a2436'
      );
  p.round(14, 66, 76, 12, 3, K);
  p.round(15, 67, 74, 10, 2, '#51596e');
  p.rect(17, 68, 70, 1, '#a8b0c4');
  // The porthole.
  p.disc(52, 40, 20, K);
  p.disc(52, 40, 19, '#8d96ac');
  p.disc(52, 41, 17, '#5a6278');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.4;
    p.rect(51 + Math.cos(a) * 17.5, 39 + Math.sin(a) * 17.5, 2, 2, '#e8ecf4');
  }
  p.disc(52, 40, 16, K);
  for (let y = -15; y < 15; y++) {
    const half = Math.round(Math.sqrt(225 - (y + 0.5) ** 2));
    p.g.clearRect(52 - half, 40 + y, half * 2, 1);
  }
});

const TONES = ['#e8502c', '#ff9a3c', '#ffd860', '#fff8d8'];
/** Fire out of an engine at (x, y), `long` pixels down. */
function flame(
  p: Pen,
  x: number,
  y: number,
  long: number,
  t: number,
  n: number
) {
  TONES.forEach((c, i) => {
    const far =
      long * [1, 0.78, 0.55, 0.32][i] * (1 + Math.sin(t * 31 + n * 2) * 0.1);
    for (let k = 0; k < far; k += 2) {
      const u = k / far;
      const half =
        [11, 8, 5.5, 3][i] *
        (1 - u) ** 0.6 *
        (1 + Math.sin(k * 0.5 - t * 40 + n) * 0.22 * u);
      const off = Math.sin(k * 0.13 - t * 23 + n * 3) * u * 4;
      if (half > 0.5) p.rect(x + off - half, y + k, half * 2, 2, c);
    }
  });
}

/** The parts it comes apart into. */
const parts = [
  (p: Pen, x: number, y: number, a: number) => {
    p.g.save();
    p.g.translate(x, y);
    p.g.rotate(a);
    p.g.drawImage(bit(0), -46, -BIT / 2);
    p.g.restore();
  },
  hull,
  nozzle,
  nozzle,
  nozzle,
];

const canopy = art(64, 34, 32, 33, (p) => {
  for (let y = 0; y < 26; y++) {
    const half = Math.round(31 * Math.sqrt(1 - ((26 - y) / 27) ** 2));
    const low = y > 21;
    for (let x = -half; x < half; x++) {
      const u =
        Math.asin(Math.max(-1, Math.min(1, (x + 0.5) / 31))) / Math.PI + 0.5;
      const gore = Math.floor(u * 6);
      // Scalloped at the bottom.
      if (low && y - 21 > Math.sin(((u * 6) % 1) * Math.PI) * -4 + 4.6)
        continue;
      const lit = u < 0.4;
      p.rect(
        32 + x,
        y + 1,
        1,
        1,
        x === -half || x === half - 1 || y === 0
          ? K
          : gore % 2
            ? lit
              ? '#fff4dc'
              : '#dcc4b4'
            : lit
              ? '#f0644a'
              : '#c03c40'
      );
    }
  }
});

/** What a stone that was in the way looks like. */
const stones = [0, 1, 2, 3].map((n) =>
  art(12, 12, 6, 6, (p) => {
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 5.5) + noise(x / 3, y / 3, n) * 2.4;
        if (d > 5.4) continue;
        p.rect(
          x,
          y,
          1,
          1,
          d > 4.4
            ? K
            : y < 4
              ? '#a8785c'
              : x > 7 || y > 8
                ? '#4c3028'
                : '#7a5040'
        );
      }
  })
);

/** `u` goes from 0, right out of the engine, to 1. */
function drawSmoke(p: Pen, x: number, y: number, r: number, u: number) {
  p.g.globalAlpha = 0.75 * (1 - u) ** 1.2;
  p.disc(x, y, r, u < 0.1 ? '#ff9a3c' : '#6a6072');
  p.disc(x - r * 0.18, y - r * 0.22, r * 0.72, u < 0.1 ? '#ffe08a' : '#a89aac');
  p.g.globalAlpha = 1;
}

/* --- The ride --------------------------------------------------------- */

export interface Yard {
  tiles: Uint8Array;
  sound: Sound;
  /** No flashes, no shaking, no spinning. */
  calm: boolean;
  /** -1 to 1 each: where the player pushes. */
  steer: { x: number; y: number };
  /** Something was pressed just now. */
  go: boolean;
  /** Repaints these tiles. */
  opened(x0: number, y0: number, x1: number, y1: number): void;
  shake(ticks: number): void;
  /** The middle of the camp. */
  camp: number;
}

type Phase =
  | 'rest'
  | 'climb'
  | 'start'
  | 'dig'
  | 'mad'
  | 'spin'
  | 'fly'
  | 'drift'
  | 'fall'
  | 'over';

interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  t: number;
  kind: number;
}

const CLIMB = 84;
const START = 120;
const SPIN = 190;
const FLY = 170;
/** Ticks until it runs hot. */
const HOT = 60 * 13;

export class Ride {
  phase: Phase = 'rest';
  t = 0;
  /** The middle of the machine. */
  x: number;
  y: number;
  private readonly home: { x: number; y: number };
  /** Which way it points, 0 is up; and how fast it goes. */
  a = 0;
  v = 0;
  private heat = 0;
  private turn = 0;
  /** Of the hero, his feet. */
  hero = { x: 0, y: 0, vy: 0, spin: 0, facing: 1 };
  private from = { x: 0, y: 0 };
  /** How far the parachute is open. */
  private chute = 0;
  /** What was in the way, to put back. */
  readonly cut = new Map<number, number>();
  private stones: Loose[] = [];
  private smoke: { x: number; y: number; t: number; r: number }[] = [];
  private wreck: Loose[] = [];
  private sparks: Loose[] = [];
  /** The exit: beside the camp. */
  private out = 0;

  constructor(x: number, floor: number) {
    this.x = x;
    this.y = floor - TALL;
    this.home = { x, y: this.y };
  }

  get on() {
    return this.phase !== 'rest';
  }
  /** The machine moves, and he is in it. */
  get aboard() {
    return ['start', 'dig', 'mad', 'spin'].includes(this.phase);
  }
  /** Where the view should be, and how far down in it that is. */
  get focus() {
    if (this.phase === 'climb') return { x: this.x, y: this.y, down: 0.52 };
    if (this.aboard)
      return { x: this.x, y: this.y, down: this.phase === 'mad' ? 0.7 : 0.62 };
    return {
      ...this.hero,
      down: this.phase === 'drift' ? 0.26 : this.phase === 'fly' ? 0.45 : 0.55,
    };
  }
  get pose(): Pose {
    if (this.phase === 'climb')
      return this.t < 26 ? 'run' : this.t < CLIMB - 8 ? 'climb' : 'jump';
    if (this.phase === 'fly') return 'dash';
    if (this.phase === 'drift') return 'fall';
    if (this.phase === 'fall') return this.chute > 0.5 ? 'jump' : 'dive';
    return 'stand';
  }

  /** Where his arms are, forward from hanging down. */
  get reach() {
    if (this.aboard) return 1.05 + this.a * 0.25;
    return this.phase === 'fall' && this.chute > 0.5 ? 2.9 : undefined;
  }

  private set(phase: Phase) {
    this.phase = phase;
    this.t = 0;
  }

  begin(from: { x: number; y: number }) {
    if (this.on) return;
    this.from = { ...from };
    Object.assign(this.hero, from, {
      facing: Math.sign(this.x - from.x) || 1,
    });
    this.set('climb');
  }

  /** Whether what stood at this pixel is gone. */
  gone(x: number, y: number) {
    return (
      this.cut.size > 0 &&
      this.cut.has(at(Math.floor(x / T), Math.floor(y / T)))
    );
  }

  step(yard: Yard) {
    const { sound, calm } = yard;
    this.t++;
    const { t } = this;
    if (this.phase === 'climb') {
      const seat = this.y + 8;
      const { from, hero } = this;
      const walk = ease(Math.min(1, t / 26));
      const up = ease(Math.max(0, Math.min(1, (t - 26) / (CLIMB - 26))));
      hero.x = from.x + (this.x - from.x) * walk;
      hero.y = from.y + (seat - from.y) * up;
      if (t % 9 === 0 && t > 26) sound.clink();
      if (t >= CLIMB) this.set('start');
    } else if (this.phase === 'start') {
      if (t === 6 || t === 40 || t === 74) sound.warn();
      if (t > 70) {
        this.turn += ((t - 70) / 50) * 0.9;
        if (t % 6 === 0) sound.dig();
        if (!calm) yard.shake(3);
        this.puff(2);
      }
      if (t >= START) {
        this.set('dig');
        sound.boom();
      }
    } else if (this.phase === 'dig' || this.phase === 'mad') this.drill(yard);
    else if (this.phase === 'spin') this.tumble(yard);
    else if (this.phase === 'fly') {
      const { hero } = this;
      hero.vy = -13 * (1 - ease(t / FLY)) - 0.2;
      hero.y += hero.vy;
      hero.spin += calm ? 0 : 0.34 * (1 - ease(t / FLY)) + 0.015;
      if (t % 3 === 0 && t < FLY * 0.6)
        this.smoke.push({ x: hero.x, y: hero.y, t: 0, r: 5 });
      if (t >= FLY) this.set('drift');
    } else if (this.phase === 'drift') {
      const { hero } = this;
      hero.spin += calm ? 0 : 0.012;
      hero.y += Math.sin(t / 40) * 0.12;
      if (yard.go && t > 40) {
        this.set('fall');
        sound.swing();
      }
    } else if (this.phase === 'fall') this.fall(yard);
    for (const s of [...this.stones, ...this.wreck, ...this.sparks]) {
      s.t++;
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.2;
      s.a += s.va;
    }
    for (const s of this.smoke) s.t++;
    this.stones = this.stones.filter((s) => s.t < 80).slice(-90);
    this.sparks = this.sparks.filter((s) => s.t < 70);
    this.wreck = this.wreck.filter((s) => s.t < 240);
    this.smoke = this.smoke.filter((s) => s.t < 70).slice(-120);
  }

  /** A point of the machine, from its middle, in the world. */
  private spot(x: number, y: number) {
    const [c, s] = [Math.cos(this.a), Math.sin(this.a)];
    return { x: this.x + x * c - y * s, y: this.y + x * s + y * c };
  }

  private puff(n: number) {
    for (let i = 0; i < n; i++) {
      const at = this.spot((Math.random() - 0.5) * 60, TALL + 6);
      this.smoke.push({ ...at, t: 0, r: 7 + Math.random() * 7 });
    }
  }

  private drill(yard: Yard) {
    const { sound, calm, steer } = yard;
    const { t } = this;
    const mad = this.phase === 'mad';
    this.heat = Math.min(1, this.heat + 1 / HOT);
    if (!mad && (this.heat >= 1 || this.y < GROUND + 900)) {
      this.heat = 1;
      this.set('mad');
      sound.roar();
    }
    const top = mad ? 8.4 : 4.4 - steer.y * 1.4;
    this.v += (top - this.v) * (mad ? 0.02 : 0.04);
    this.turn += 0.35 + this.v * 0.12;
    // Never out at the camp, nor through the edge of the world.
    this.out = this.x < yard.camp + 70 ? yard.camp - 470 : yard.camp + 620;
    let want = steer.x * 1.2;
    if (mad) {
      const high = Math.max(60, this.y - GROUND);
      const home = Math.atan2(this.out - this.x, high);
      const wild = calm ? 0 : Math.sin(t / 9) * 0.5 + Math.sin(t / 23) * 0.3;
      want =
        Math.max(-1.1, Math.min(1.1, home + steer.x * 0.25)) +
        wild * Math.min(1, t / 60, high / 500);
    }
    if (this.x < 140) want = Math.max(want, 0.5);
    if (this.x > MAP_W * T - 140) want = Math.min(want, -0.5);
    this.a += (want - this.a) * (mad ? 0.09 : 0.045);
    this.x += Math.sin(this.a) * this.v;
    this.y -= Math.cos(this.a) * this.v;
    this.carve(yard);
    this.puff(mad ? 2 : 1);
    if (t % (mad ? 5 : 8) === 0) sound.dig();
    if (mad && t % 30 === 0) sound.warn();
    if (!calm) yard.shake(mad ? 5 : 3);
    if (this.y < GROUND - 40) {
      this.set('spin');
      this.from = { x: this.x, y: this.y };
      sound.boom();
      for (let i = 0; i < 40; i++)
        this.stones.push(this.stone(this.x, GROUND, 6));
    }
  }

  private stone(x: number, y: number, speed: number): Loose {
    return {
      x: x + (Math.random() - 0.5) * 80,
      y,
      vx: (Math.random() - 0.5) * speed * 1.4,
      vy: -Math.random() * speed,
      a: Math.random() * 6,
      va: (Math.random() - 0.5) * 0.4,
      t: 0,
      kind: Math.floor(Math.random() * 4),
    };
  }

  /** Everything inside its outline is gone. */
  private carve({ tiles, opened, sound }: Yard) {
    const [c, s] = [Math.cos(this.a), Math.sin(this.a)];
    const tx = Math.floor(this.x / T);
    const ty = Math.floor(this.y / T);
    const box = [MAP_W, MAP_H, -1, -1];
    let rocks = 0;
    for (let y = ty - 7; y <= ty + 7; y++)
      for (let x = tx - 7; x <= tx + 7; x++) {
        if (x < 1 || x >= MAP_W - 1 || y < SKY || y >= MAP_H) continue;
        const [dx, dy] = [(x + 0.5) * T - this.x, (y + 0.5) * T - this.y];
        const [lx, ly] = [dx * c + dy * s, dy * c - dx * s];
        if (ly < -TALL - 10 || ly > TALL + 14) continue;
        const wide = 57 * Math.min(1, 0.3 + (ly + TALL + 10) / 90);
        if (Math.abs(lx) > wide) continue;
        const i = at(x, y);
        if (this.cut.has(i)) continue;
        const was = tiles[i];
        // Also what was open already: nothing that stood there stays.
        this.cut.set(i, was);
        if (was === Tile.air) continue;
        tiles[i] = Tile.air;
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
        if (!isSolid(was)) continue;
        rocks++;
        if (rocks % 2)
          this.stones.push(this.stone((x + 0.5) * T, (y + 0.5) * T, 3.4));
      }
    if (box[2] < 0) return;
    opened(box[0], box[1], box[2], box[3]);
    if (rocks > 5) sound.stomp();
  }

  /** Out in the open, round and round, until it falls apart. */
  private tumble(yard: Yard) {
    const { calm, sound } = yard;
    const { t, from } = this;
    const u = t / SPIN;
    this.turn += 1.4;
    if (!calm) this.a += 0.03 + u * u * 0.42;
    // A loop that gets wider, and higher all the time.
    const loop = calm ? 0 : Math.min(1, u * 1.6) * 74;
    this.x = from.x + Math.sin(t / 15) * loop;
    this.y =
      from.y -
      ease(u * 0.5 + 0.02) * 1240 * 0.75 -
      (1 - Math.cos(t / 15)) * loop * 0.4;
    this.puff(3);
    if (t % 14 === 0) sound.warn();
    if (t % 5 === 0) this.spark(this.x, this.y, 3, 4);
    if (t < SPIN) return;
    sound.boom();
    sound.find();
    yard.shake(14);
    this.spark(this.x, this.y, 46, 9);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const far = 20 + hash(i, 4) * 60;
      this.smoke.push({
        x: this.x + Math.cos(a) * far,
        y: this.y + Math.sin(a) * far,
        t: 0,
        r: 14 + hash(i, 5) * 12,
      });
    }
    const spread = [
      [0, -50],
      [0, 0],
      [-28, 60],
      [0, 60],
      [28, 60],
    ];
    this.wreck = spread.map(([x, y], kind) => ({
      ...this.spot(x, y),
      vx: (hash(kind, 7) - 0.5) * 8,
      vy: -2 - hash(kind, 8) * 3,
      a: this.a,
      va: (hash(kind, 9) - 0.5) * 0.3,
      t: 0,
      kind,
    }));
    Object.assign(this.hero, { x: this.x, y: this.y + 8, spin: 0 });
    this.set('fly');
  }

  private spark(x: number, y: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1,
        a: 0,
        va: 0,
        t: Math.random() * 20,
        kind: i % 6,
      });
    }
  }

  private fall(yard: Yard) {
    const { hero } = this;
    const open = hero.y > GROUND - 250;
    if (open && !this.chute) yard.sound.bounce();
    if (open) this.chute = Math.min(1, this.chute + 0.05);
    hero.vy += ((open ? 1.9 : 10) - hero.vy) * (open ? 0.12 : 0.05);
    hero.y += hero.vy;
    const left = Math.max(1, (GROUND - hero.y) / Math.max(1, hero.vy));
    hero.x += (yard.camp + 46 - hero.x) / Math.max(1, left * 0.6);
    const upright = Math.round(hero.spin / (Math.PI * 2)) * Math.PI * 2;
    hero.spin += (upright - hero.spin) * 0.08;
    if (hero.y < GROUND) return;
    hero.y = GROUND;
    this.set('over');
    yard.sound.land();
  }

  lights(): Light[] {
    if (this.phase === 'rest' || this.phase === 'climb')
      return [
        {
          x: this.x,
          y: this.y - 20,
          r: 190,
          color: [255, 220, 150],
          power: 0.7,
        },
      ];
    if (!this.aboard) return [];
    const back = this.spot(0, TALL + 20);
    const tip = this.spot(0, -TALL);
    return [
      { ...back, r: 210, color: [255, 170, 90], power: this.v ? 1 : 0.6 },
      { ...tip, r: 130, color: [255, 236, 190], power: 0.9 },
      { x: this.x, y: this.y, r: 150, color: [255, 226, 176], power: 0.9 },
    ];
  }

  /** Stars and planets, for where the sky over the camp ends. */
  drawSky(p: Pen, camX: number, camY: number, w: number, h: number, t: number) {
    if (camY > -40) return;
    const bands = [
      [-120, '#26275a'],
      [-280, '#20204e'],
      [-460, '#191841'],
      [-660, '#131134'],
      [-880, '#0e0c28'],
      [-1120, '#0a081e'],
    ] as const;
    for (const [from, c] of bands) {
      const y = from - camY;
      if (y <= 0) continue;
      p.rect(0, 0, w, Math.min(h, y), c);
      // The edge thins out line by line.
      for (const k of [1, 3, 6, 10]) p.rect(0, y + k, w, 1, c);
    }
    const far = camY * 0.5;
    const cell = 38;
    const from = Math.floor(far / cell);
    for (let j = from; j <= from + h / cell + 1; j++)
      for (let i = 0; i <= w / cell; i++) {
        const n = hash(i, j, 21);
        if (n > 0.78 || j * cell > -60) continue;
        const x = i * cell + hash(i, j, 22) * cell;
        const y = j * cell + hash(i, j, 23) * cell - far;
        const beat = Math.sin(t * (1 + n * 3) + n * 40);
        const c = ['#fff4dc', '#cfe4ff', '#ffd8c0'][Math.floor(n * 30) % 3];
        if (beat < -0.6) continue;
        p.rect(x, y, 1, 1, c);
        if (n > 0.1 || beat < 0) continue;
        p.rect(x - 1, y, 3, 1, c);
        p.rect(x, y - 1, 1, 3, c);
      }
    planet(p, w * 0.84, h * 0.85 + (camY + 1550) * 0.35, 0);
    ringed(p, w * 0.13, h * 0.17 + (camY + 1550) * 0.25, -0.35);
  }

  /** What stands in the room, or tears through it. */
  draw(p: Pen, x: number, y: number, t: number, doll: Doll) {
    const { g } = p;
    for (const s of this.smoke) {
      const u = s.t / 70;
      drawSmoke(
        p,
        s.x - x,
        s.y - y + (this.phase === 'fly' ? 0 : s.t * 0.3),
        s.r * (0.5 + u),
        u
      );
    }
    const stone = (s: Loose) =>
      stones[s.kind](p, s.x - x, s.y - y, s.a, s.t > 60 ? (80 - s.t) / 20 : 1);
    // Most of them behind it, or it would be hard to see.
    for (const s of this.stones) if (s.kind) stone(s);
    if (this.phase === 'rest' || this.phase === 'climb' || this.aboard) {
      const run =
        this.phase === 'start'
          ? Math.max(0, (this.t - 70) / 50)
          : this.v
            ? 1
            : 0;
      const buzz = run && !this.v ? Math.sin(this.t * 2.3) * run * 1.4 : 0;
      g.save();
      g.translate(p.snap(this.x - x + buzz), p.snap(this.y - y));
      g.rotate(this.a);
      if (run)
        for (const [i, nx] of [-28, 0, 28].entries())
          flame(
            p,
            nx,
            TALL - 3,
            run * (this.phase === 'dig' ? 44 : this.v ? 66 : 22),
            t,
            i
          );
      for (const nx of [-28, 0, 28]) nozzle(p, nx, 60);
      p.disc(0, 26, 15, '#1a2030');
      p.rect(-13, 30, 26, 1, '#2c3648');
      if (this.aboard) {
        g.save();
        g.beginPath();
        g.rect(-15, 9, 30, 32);
        g.clip();
        doll.draw(p, 0, 43, { blink: this.t % 90 < 6 });
        g.restore();
        // Two levers to hold on to.
        for (const s of [-1, 1]) {
          p.line(s * 9, 41, s * 8, 33, K, 3);
          p.disc(s * 8, 32, 2, '#e23d3d');
        }
      }
      hull(p, 0, 26);
      p.line(-11, 22, -5, 16, '#cfe4ff');
      p.line(-10, 26, -3, 19, '#7a9ac8');
      // Three lamps count down.
      for (let k = 0; k < 3; k++) {
        const lit =
          this.phase === 'start'
            ? this.t > 6 + k * 34
            : this.phase === 'mad' || this.phase === 'spin'
              ? blink(t + k * 0.1, 4)
              : this.v > 0;
        p.disc(-9 + k * 9, 3, 3, K);
        p.disc(
          -9 + k * 9,
          3,
          2,
          lit
            ? this.phase === 'mad' || this.phase === 'spin'
              ? '#ff5a4a'
              : '#8ff0a8'
            : '#6b3a14'
        );
      }
      // The dial: how hot it is.
      p.disc(33, 32, 7, K);
      p.disc(33, 32, 6, '#fff4dc');
      const needle = -2.2 + this.heat * 4.4;
      p.line(
        33,
        32,
        33 + Math.sin(needle) * 4,
        32 - Math.cos(needle) * 4,
        '#e23d3d'
      );
      // It glows once it is too hot.
      if (this.phase === 'mad' || this.phase === 'spin') {
        g.globalAlpha = 0.28 + Math.sin(t * 14) * 0.1;
        p.round(-41, -4, 82, 60, 8, '#ff4a2c');
        g.globalAlpha = 1;
      }
      // Rungs up to the seat.
      for (let k = 0; k < 3; k++) {
        p.rect(-6, 50 + k * 11, 12, 3, K);
        p.rect(-5, 51 + k * 11, 10, 1, '#d7dbe6');
      }
      g.drawImage(bit(Math.floor(this.turn)), -46, -TALL - 1);
      g.restore();
      if (this.phase === 'climb') {
        const back = this.t >= 26 && this.t < CLIMB - 8;
        doll.draw(
          p,
          this.hero.x - x,
          this.hero.y - y + (this.t > 26 ? 27 * ease((this.t - 26) / 58) : 0),
          {
            back,
            flip: this.hero.facing < 0,
          }
        );
      }
    }
    for (const s of this.wreck) parts[s.kind](p, s.x - x, s.y - y, s.a);
    for (const s of this.stones) if (!s.kind) stone(s);
    for (const s of this.sparks) {
      const u = s.t / 70;
      const size = u < 0.4 ? 3 : u < 0.75 ? 2 : 1;
      p.rect(
        s.x - x,
        s.y - y,
        size,
        size,
        ['#ffd860', '#ff8a3c', '#fff8d8', '#8fffe0', '#ff6a88', '#7ab8ff'][
          s.kind
        ]
      );
    }
    if (['fly', 'drift', 'fall'].includes(this.phase))
      this.drawHero(p, x, y, t, doll);
  }

  private drawHero(p: Pen, x: number, y: number, t: number, doll: Doll) {
    const { hero, chute } = this;
    const { g } = p;
    const sway = chute * Math.sin(t * 1.9) * 0.14;
    g.save();
    g.translate(p.snap(hero.x - x), p.snap(hero.y - y - 8));
    if (chute) {
      g.translate(0, -60);
      g.rotate(sway);
      g.translate(0, 60);
      const top = -30 * chute - 8;
      for (const s of [-26, -9, 9, 26])
        p.line(0, -4, s * chute, top - 6, '#fff4dc');
      canopy(p, 0, top, 0, 0.25 + chute * 0.75, chute);
    }
    doll.draw(p, 0, 8, { flip: hero.facing < 0, spin: hero.spin });
    g.restore();
  }

  /** How hot it is, and what the keys do; in the space of the hearts. */
  drawOver(p: Pen, w: number, h: number, touch: boolean, pad: boolean) {
    if (!['start', 'dig', 'mad'].includes(this.phase)) return;
    const mad = this.phase === 'mad';
    const x = Math.round(w / 2 - 50);
    const y = h > w ? 62 : 30;
    const jolt = mad ? Math.sin(this.t * 1.7) : 0;
    p.at(x + jolt, y, () => {
      p.round(-3, 0, 106, 11, 4, K);
      for (let i = 0; i < 24; i++) {
        const lit = i / 24 < this.heat;
        const c = i < 12 ? '#5ec26a' : i < 18 ? '#ffc93d' : '#f0503c';
        p.rect(2 + i * 4, 3, 3, 5, lit ? c : '#3a3248');
        if (lit) p.rect(2 + i * 4, 3, 3, 1, '#ffffff');
      }
    });
    if (mad) {
      if (blink(this.t / 60, 3))
        p.head('Overdrive', w / 2, y + 16, '#ff6a4a', {
          align: 'center',
          outline: K,
        });
      return;
    }
    if (this.phase === 'dig' && this.t > 260) return;
    const text = touch
      ? 'Drag to steer'
      : pad
        ? 'Steer with the stick'
        : 'Steer with the arrow keys';
    p.text(text, w / 2, y - 15, CREAM, { align: 'center', outline: K });
  }

  /** Puts all of it back, and says where that was. */
  restore(tiles: Uint8Array) {
    for (const [i, was] of this.cut) tiles[i] = was;
    this.cut.clear();
    Object.assign(this, this.home, {
      a: 0,
      v: 0,
      heat: 0,
      chute: 0,
      smoke: [],
      stones: [],
      wreck: [],
      sparks: [],
    });
    this.hero = { x: 0, y: 0, vy: 0, spin: 0, facing: 1 };
    this.set('rest');
  }
}

const planet = art(60, 60, 30, 30, (p) => {
  for (let y = 0; y < 60; y++)
    for (let x = 0; x < 60; x++) {
      const [dx, dy] = [x - 29.5, y - 29.5];
      const d = Math.hypot(dx, dy);
      if (d > 29) continue;
      const lit = (dx * 0.6 + dy * 0.8) / 29 + noise(x / 7, y / 7, 3) * 0.3;
      const land = noise(x / 11, y / 9, 8) > 0.12;
      const tones = land
        ? ['#a8e08a', '#5eaa62', '#35704e', '#1c3a3e']
        : ['#8ad0f0', '#4a92d0', '#2c5c9c', '#182c5a'];
      p.rect(
        x,
        y,
        1,
        1,
        tones[lit < -0.45 ? 0 : lit < 0.1 ? 1 : lit < 0.55 ? 2 : 3]
      );
    }
});
const ringed = art(84, 44, 42, 22, (p) => {
  const ring = (front: boolean) => {
    for (let k = 0; k < 400; k++) {
      const a = (k / 400) * Math.PI * 2;
      if (Math.sin(a) > 0 !== front) continue;
      for (const [r, c] of [
        [40, '#e8c89a'],
        [37, '#a8785c'],
        [34, '#ffe8c0'],
      ] as const)
        p.rect(42 + Math.cos(a) * r, 22 + Math.sin(a) * r * 0.2, 1, 1, c);
    }
  };
  ring(false);
  for (let y = -17; y < 17; y++) {
    const half = Math.round(Math.sqrt(289 - (y + 0.5) ** 2));
    for (let x = -half; x < half; x++) {
      const lit = (x * 0.7 + y * 0.7) / 17;
      const band = Math.floor((y + 40) / 5) % 2;
      p.rect(
        42 + x,
        22 + y,
        1,
        1,
        lit < -0.5
          ? '#ffd8b0'
          : lit < 0.25
            ? band
              ? '#f0a070'
              : '#e08a64'
            : lit < 0.7
              ? '#a85a5c'
              : '#5a3048'
      );
    }
  }
  ring(true);
});
