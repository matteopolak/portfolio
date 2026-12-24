/*
 * The way out: behind the door of the last room stands a drill as big as a
 * house, with rocket engines under it. It goes up through whatever is in the
 * way, gets out of hand, and throws the hero into the sky, where the contact
 * details are. Afterwards the cave is put back tile by tile.
 */
import type { Brand } from '../art/buttons.ts';
import type { Matter, Sound } from '../engine/audio.ts';
import { at, isSolid, MAP_H, MAP_W, SKY, Tile } from '../world/generate.ts';
import type { Doll, Pose } from '../art/hero.ts';
import type { Light } from '../engine/light.ts';
import { art, blink, CREAM, ease, K } from '../engine/parts.ts';
import { hash, noise, type Pen, T } from '../engine/pix.ts';
import { regionById } from '../world/regions.ts';
import { drawSpace } from '../art/space.ts';
import {
  drawBooster,
  drawCracks,
  drawPuffs,
  drawRing,
  drawShard,
  drawPit,
  drawShip,
  flame,
  type Guest,
  shards,
  TALL,
  type Puff,
} from '../art/ship.ts';

const GROUND = SKY * T;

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

/* --- Small things ----------------------------------------------------- */

/** Half of the canopy, and how high it stands over its hem. */
const [SPAN, DOME] = [46, 36];
const GORES = 8;
/** Where the lines are tied on: x, and how far the hem curves down there. */
const ties = Array.from({ length: GORES + 1 }, (_, i) => {
  const a = (i / GORES) * Math.PI;
  return { x: -Math.cos(a) * SPAN, y: Math.sin(a) * 7 };
});
/** A round canopy of eight gores, seen a little from below. */
const canopy = art(SPAN * 2 + 4, 56, SPAN + 2, DOME + 3, (p) => {
  const mid = SPAN + 2;
  const base = DOME + 3;
  const at = (x: number, y: number) => {
    const u = (x - mid) / SPAN;
    if (Math.abs(u) >= 1) return;
    const across = (Math.acos(-u) / Math.PI) * GORES;
    const seam = Math.abs((across % 1) - 0.5) * 2;
    // Each gore bulges between its seams, above and at the hem.
    const top = base - DOME * Math.sqrt(1 - u * u) - (1 - seam ** 3) * 1.5;
    const hem = base + Math.sqrt(1 - u * u) * 7 - (1 - seam ** 2) * 4.5;
    return { u, across, seam, top, hem, in: y >= top && y < hem };
  };
  // The inside, in the shade behind the hem.
  for (let x = mid - SPAN + 3; x < mid + SPAN - 3; x++) {
    const u = (x + 0.5 - mid) / SPAN;
    const low = base + Math.sqrt(1 - u * u) * 7;
    const high = base - Math.sqrt(1 - u * u) * 5;
    for (let y = Math.floor(high); y < low - 1; y++)
      p.rect(x, y, 1, 1, y > low - 3 ? '#5c2230' : '#3c1826');
  }
  for (let y = 0; y < 56; y++)
    for (let x = 0; x < SPAN * 2 + 4; x++) {
      const it = at(x + 0.5, y + 0.5);
      if (!it?.in) continue;
      const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => !at(x + 0.5 + a, y + 0.5 + b)?.in);
      const down = (y - it.top) / (it.hem - it.top);
      // Lit from the upper left; darker toward the seams and the hem.
      const light =
        0.75 -
        it.u * 0.55 -
        down * 0.75 +
        (1 - it.seam) * 0.35 +
        (((x + y) % 2) - 0.5) * 0.08;
      const n = light > 0.95 ? 0 : light > 0.55 ? 1 : light > 0.1 ? 2 : 3;
      const red = Math.floor(it.across) % 2 === 0;
      const band = down > 0.74 && down < 0.86;
      const ramp = band
        ? ['#ffe89a', '#ffc93d', '#d8942c', '#a0641c']
        : red
          ? ['#ff9a7c', '#f0644a', '#c83c3c', '#8c2838']
          : ['#ffffff', '#fff4dc', '#e4ccb4', '#b0948c'];
      p.rect(x, y, 1, 1, edge ? K : it.seam > 0.93 ? ramp[3] : ramp[n]);
    }
  // The vent at the top, with its cap.
  p.rect(mid - 5, 1, 10, 3, K);
  p.rect(mid - 4, 1, 8, 2, '#ffc93d');
  p.rect(mid - 4, 1, 4, 1, '#ffe89a');
});

/** Goes a little past 1 and comes back. */
const back = (u: number) => {
  const v = Math.max(0, Math.min(1, u)) - 1;
  return 1 + 2.2 * v ** 3 + 1.2 * v ** 2;
};
/** How much the air burns around something that falls that fast. */
const heatOf = (vy: number) => Math.max(0, Math.min(1, (vy - 10) / 26));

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

/** It stands on the ground, with a ramp at both ends. */
export const PAD = { wide: 192, high: 5 };
const plate = art(PAD.wide, 8, PAD.wide / 2, PAD.high, (p) => {
  const { wide, high } = PAD;
  /** The first row of a column that is part of it. */
  const top = (x: number) =>
    Math.max(0, high - Math.floor(Math.min(x, wide - 1 - x) / 2));
  for (let x = 0; x < wide; x++) {
    const y = top(x);
    p.rect(x, y, 1, high + 2 - y, K);
    if (y < high) p.rect(x, y + 1, 1, high - y, '#5c6478');
    if (y < high) p.rect(x, y + 1, 1, 1, '#c4ccda');
    if (y === 0)
      for (let row = 2; row < 5; row++)
        p.rect(x, row, 1, 1, (x + row) % 14 < 7 ? '#ffc93d' : '#2a2430');
  }
  // Feet that hold it, sunk into the grass.
  for (let x = 18; x < wide - 18; x += 26) p.rect(x, high + 1, 8, 2, K);
});
/** Holds the drill's cables, with a lamp on top. */
const tower = art(56, 152, 14, 151, (p) => {
  for (let y = 4; y < 150; y += 16) {
    p.line(6, y, 21, y + 16, K, 4);
    p.line(21, y, 6, y + 16, K, 4);
    p.line(6, y, 21, y + 16, '#8a3a38', 2);
    p.line(21, y, 6, y + 16, '#b04a40', 2);
  }
  for (const x of [3, 19]) {
    p.rect(x, 3, 6, 149, K);
    p.rect(x + 1, 4, 4, 148, '#c8543f');
    p.rect(x + 1, 4, 1, 148, '#ff9468');
    p.rect(x + 4, 4, 1, 148, '#7e2c34');
  }
  p.rect(1, 1, 26, 5, K);
  p.rect(2, 2, 24, 3, '#e8ecf4');
  // Two arms that reach for it.
  for (const y of [58, 92]) {
    p.rect(24, y, 24, 7, K);
    p.rect(24, y + 1, 23, 2, '#e8ecf4');
    p.rect(24, y + 3, 23, 3, '#8e98ac');
    p.round(44, y - 3, 8, 13, 2, K);
    p.round(45, y - 2, 6, 11, 2, '#ffc93d');
  }
});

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
  /** What the rock at a pixel is made of. */
  matter(x: number, y: number): Matter;
  /** How much of the world is in the picture. */
  view: { w: number; h: number };
}

type Phase =
  | 'rest'
  | 'climb'
  | 'start'
  | 'dig'
  | 'mad'
  | 'up'
  | 'cruise'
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

/**
 * How he gets in: to the ladder, up it, over the sill, around, into his suit,
 * down into the seat; then the window shuts behind him.
 */
const [WALK, TOP, OVER, SUIT, SEAT, SHUT, CLIMB] = [
  30, 108, 126, 142, 188, 206, 246,
];
/** The sill of the window, from the middle of the ship. */
const SILL = 42;
/** The engines light at the first of them, and it goes at the second. */
const [LIT, START] = [70, 165];
const FLY = 130;
/** Where the sky is black, and how high it gets before it fails. */
const SPACE = -1300;
const END = -5700;
/** It gets loud and red this far before that. */
const WARN = 700;
/** How long a new one takes to land on the pad. */
const LAND = 170;
/** Straight up first; then a booster goes, and the other one turns it over. */
const CLEAR = 14;
/** The engines are out: how long it hangs there before it goes off. */
const HANG = 46;
/** How long the view stays with the explosion. */
const WATCH = 64;
/** How far down he floats at first, and how much the view goes with him. */
const DRIFT = 0.26;
const ALONG = 0.25;
/** Ticks until it runs hot. */
const HOT = 60 * 13;

/** How fast he goes up, `t` ticks after it threw him. */
const speedAt = (t: number) => -5 * (1 - ease(t / FLY)) - 0.1;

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
  hero = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, facing: 1 };
  /** How hard the rockets in his boots push, from 0 to 1. */
  private boots = 0;
  /** What the drill bites into, for a few ticks after it did. */
  private bite = { matter: 'stone' as Matter, t: 0 };
  private from = { x: 0, y: 0 };
  /** Ticks since the new one stands on its pad, for its ladder: 40 to 0. */
  private settle = 0;
  /** The parachute after he has landed, until it has blown away. */
  private silk?: { x: number; t: number };
  /** How far the parachute is open. */
  private chute = 0;
  /** What was in the way, to put back. */
  readonly cut = new Map<number, number>();
  private stones: Loose[] = [];
  private smoke: Puff[] = [];
  /** What the engines blow off the ground, to both sides. */
  private dust: Puff[] = [];
  /** How deep the pit under it is at the pad and in the bay, and how hot. */
  private pit = { pad: 0, bay: 0, hot: 0 };
  /** Pieces of the machine, each with a trail. */
  private wreck: Loose[] = [];
  /** The booster that comes off, and how fast the rest turns without it. */
  private off?: Loose;
  private w = 0;
  private vx = 0;
  private vy = 0;
  /** Ticks since the engines went out. */
  private dead = 0;
  /** Where it went off, and where he will float. */
  private blast = { x: 0, y: 0 };
  private sparks: Loose[] = [];
  /** How red it is. */
  private glow = 0;
  /** The pad at the camp: another one stands there once he has made it. */
  private readonly pad: { x: number; y: number };
  /** It started from there. */
  launch = false;
  /** Ticks until the next one has landed. */
  private next = 0;
  /** The exit: beside the camp. */
  private out = 0;

  constructor(x: number, floor: number, pad: number) {
    this.pad = { x: pad, y: GROUND - TALL - 4 };
    this.x = x;
    this.y = floor - TALL;
    this.home = { x, y: this.y };
  }

  get on() {
    return this.phase !== 'rest';
  }
  /** The machine moves, and he is in it. */
  get aboard() {
    return ['start', 'dig', 'mad', 'up', 'cruise', 'spin'].includes(this.phase);
  }
  /** Where the view should be, and how far down in it that is. */
  get focus() {
    if (this.phase === 'climb') return { x: this.x, y: this.y, down: 0.52 };
    if (this.phase === 'cruise')
      return { x: this.x, y: this.y, down: 0.47, aside: true };
    if (this.aboard) {
      // Low enough to see the ground break; then it leaves before the view does.
      const lifts = this.phase === 'up' && this.launch;
      const down = lifts
        ? 0.46 - 0.2 * Math.sin(Math.min(1, this.t / 150) * Math.PI)
        : ({ mad: 0.7, spin: 0.5, up: 0.5, start: 0.46 }[
            this.phase as string
          ] ?? 0.62);
      return { x: this.x, y: this.y, down };
    }
    const { blast, hero } = this;
    if (this.phase === 'fly') {
      // From the blast over to him, without a jump at either end.
      const u = ease(Math.min(1, this.t / WATCH));
      return {
        x: blast.x + (hero.x - blast.x) * u,
        y: blast.y + (hero.y - blast.y) * u,
        down: 0.5 - 0.24 * ease(this.t / FLY),
      };
    }
    if (this.phase === 'drift') {
      // It goes along with him only a little, so that he gets around.
      const { from } = this;
      return {
        x: from.x + (hero.x - from.x) * ALONG,
        y: from.y + (hero.y - from.y) * ALONG,
        down: DRIFT,
      };
    }
    return { x: hero.x, y: hero.y, down: 0.55 };
  }
  /** How closely the view follows, from 0 to 1: softly after a change. */
  get grip() {
    const { phase, t } = this;
    return phase === 'fly' || phase === 'drift' ? 1 : Math.min(1, t / 40);
  }
  /** What the camera has to keep up with. */
  get pace() {
    if (this.phase === 'fall') return this.hero.vy;
    // Lets go of it bit by bit once it loops.
    if (this.phase === 'spin') return this.vy * Math.max(0, 1 - this.t / 60);
    return this.phase === 'up' || this.phase === 'cruise' ? this.vy : 0;
  }
  /** In the ship already, before its engines start. */
  private get guest(): Guest | undefined {
    const { t } = this;
    if (this.phase !== 'climb' || t < (TOP + OVER) / 2) return;
    const part = (a: number, b: number) =>
      Math.max(0, Math.min(1, (t - a) / (b - a)));
    const around = part(OVER, SUIT);
    const suit = part(SUIT + 6, SUIT + 34);
    return {
      y: this.hero.y - this.y - SILL + ease(part(SEAT - 6, SEAT + 6)) * 3,
      back: around < 0.5,
      wide: Math.abs(Math.cos(around * Math.PI)),
      // Drops the last bit onto his shoulders.
      suit: suit ** 2,
      belt: ease(part(SEAT + 4, SHUT + 4)),
    };
  }
  /** About to fail. */
  private get alarm() {
    return (
      this.phase === 'mad' ||
      this.phase === 'spin' ||
      (this.phase === 'cruise' && this.y < END + WARN)
    );
  }
  get pose(): Pose {
    if (this.phase === 'climb')
      return this.t < WALK
        ? 'run'
        : this.t < TOP
          ? 'climb'
          : this.t < OVER
            ? 'jump'
            : 'stand';
    if (this.phase === 'fly') return 'dash';
    if (this.phase === 'drift') return this.boots > 0.3 ? 'stand' : 'fall';
    if (this.phase === 'fall') return this.chute > 0.15 ? 'jump' : 'dive';
    return 'stand';
  }

  /** Where his arms are, forward from hanging down. */
  get reach() {
    if (this.aboard) return 1.05 + this.a * 0.25;
    // Takes the helmet and puts it on, then the levers.
    if (this.phase === 'climb' && this.t > SUIT)
      return this.t < SEAT - 10 ? 2.7 : 1.05;
    return this.phase === 'fall' && this.chute > 0.15 ? 2.9 : undefined;
  }

  private set(phase: Phase) {
    this.phase = phase;
    this.t = 0;
  }

  begin(from: { x: number; y: number }, launch = false) {
    if (this.on || (launch && this.next)) return;
    this.launch = launch;
    if (launch) Object.assign(this, this.pad);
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
    const { thrust } = this;
    if (thrust > 0) sound.engine(thrust);
    this.glow += ((this.alarm ? 0.6 : 0) - this.glow) * 0.04;
    if (this.phase === 'climb') {
      const sill = this.y + SILL;
      const { from, hero } = this;
      const walk = Math.min(1, t / WALK);
      const up = Math.max(0, Math.min(1, (t - WALK) / (TOP - WALK)));
      const hop = Math.max(0, Math.min(1, (t - TOP) / (OVER - TOP)));
      hero.x = from.x + (this.x - from.x) * walk;
      hero.y = from.y + (sill - from.y) * up - Math.sin(hop * Math.PI) * 6;
      if (t > WALK && t < TOP && t % 11 === 0) sound.rung();
      if (t === 40 || t === SHUT) sound.swing();
      if (t === OVER || t === SEAT) sound.land('metal');
      if (t === SUIT + 34) {
        sound.clink();
        this.spark(this.x, this.y + 22, 1, 1);
      }
      if (t === SHUT + 28) {
        sound.stomp();
        if (!calm) yard.shake(3);
      }
      if (t >= CLIMB) this.set('start');
    } else if (this.phase === 'start') {
      if (t > LIT) {
        const u = Math.min(1, (t - LIT) / 70);
        this.turn += u * 0.9;
        if (t === LIT + 1) sound.boom();
        if (!calm) yard.shake(2 + Math.round(u * 5));
      }
      if (t >= START) {
        this.set(this.launch ? 'up' : 'dig');
        this.from = { x: this.x, y: this.y };
        sound.rumble(1.6);
      }
    } else if (this.phase === 'dig' || this.phase === 'mad') this.drill(yard);
    else if (this.phase === 'up' || this.phase === 'cruise') this.rise(yard);
    else if (this.phase === 'spin') this.tumble(yard);
    else if (this.phase === 'fly') {
      const { hero } = this;
      hero.vy = speedAt(t);
      hero.y += hero.vy;
      hero.spin += calm ? 0 : 0.34 * (1 - ease(t / FLY)) + 0.015;
      if (t < FLY * 0.6) this.fume(hero.x, hero.y - 6, t < 40 ? 7 : 5, 34, 0.3);
      this.burn(yard);
      if (t >= FLY) {
        this.set('drift');
        this.from = { x: hero.x, y: hero.y };
        Object.assign(hero, { vx: 0, vy: 0 });
      }
    } else if (this.phase === 'drift') {
      this.swim(yard);
      if (yard.go && t > 40) {
        this.boots = 0;
        const { spin } = this.hero;
        this.hero.spin = Math.atan2(Math.sin(spin), Math.cos(spin));
        this.set('fall');
        sound.swing();
      }
    } else if (this.phase === 'fall') this.fall(yard);
    this.scorch(yard);
    // What is left of it flies on, until nothing of it is in the picture.
    for (const s of this.wreck) {
      s.t++;
      s.x += s.vx;
      s.y += s.vy;
      s.a += s.va;
    }
    for (const s of [...this.stones, ...this.sparks]) {
      s.t++;
      s.x += s.vx;
      s.y += s.vy;
      // Nothing falls up there, it only slows down.
      if (s.y > SPACE) s.vy += 0.2;
      else {
        s.vx *= 0.985;
        s.vy *= 0.985;
      }
      s.a += s.va;
    }
    if (this.off) {
      const { off } = this;
      off.t++;
      // Still burning, so it goes where it points.
      const push = off.t < 70 ? 0.32 : 0;
      const slow = push ? 0.985 : 1;
      off.vx = (off.vx + Math.sin(off.a) * push) * slow;
      off.vy = (off.vy - Math.cos(off.a) * push) * slow;
      off.x += off.vx;
      off.y += off.vy;
      off.a += off.va;
      if (off.t < 110 && off.t % 2) this.fume(off.x, off.y, 6, 40, 0.2);
      if (off.t > 600) this.off = undefined;
    }
    for (const s of this.smoke) {
      s.t++;
      if (s.t < 0) continue;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.93;
      s.vy = s.vy * 0.93 - 0.02;
    }
    this.stones = this.stones.filter((s) => s.t < 80).slice(-90);
    this.sparks = this.sparks.filter((s) => s.t < 70);
    for (const s of this.dust) {
      s.t++;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.945;
      // Rolls along the ground, and rises once it is slow.
      s.vy -= 0.02 * Math.max(0, 1 - Math.abs(s.vx) / 3);
    }
    this.dust = this.dust.filter((s) => s.t < s.life).slice(-170);
    this.smoke = this.smoke.filter((s) => s.t < s.life).slice(-230);
  }

  /** Around in space, on the rockets in his boots. */
  private swim({ steer, calm, view, sound }: Yard) {
    const { hero, from, t } = this;
    const push = Math.min(1, Math.hypot(steer.x, steer.y));
    this.boots += (push - this.boots) * 0.2;
    // Not past the edges of the picture: they push back softly.
    const room = view.w / 2 - 16;
    const [dx, dy] = [
      (hero.x - from.x) * (1 - ALONG),
      (hero.y - from.y) * (1 - ALONG),
    ];
    const back = (at: number, low: number, high: number) =>
      at < low ? (low - at) * 0.03 : at > high ? (high - at) * 0.03 : 0;
    hero.vx += back(dx, -room, room);
    hero.vy += back(dy, 26 - view.h * DRIFT, view.h * (1 - DRIFT) - 14);
    if (push > 0.1) {
      const [ax, ay] = [steer.x / push, steer.y / push];
      hero.vx += ax * push * 0.085;
      hero.vy += ay * push * 0.085;
      if (Math.abs(ax) > 0.3 && Math.sign(ax) !== hero.facing) {
        // The same way up as before, only mirrored.
        hero.facing = Math.sign(ax);
        hero.spin = -hero.spin;
      }
      // Head first, around the shorter way.
      const want = Math.atan2(ax, -ay) * hero.facing;
      const off = Math.atan2(
        Math.sin(want - hero.spin),
        Math.cos(want - hero.spin)
      );
      hero.spin += off * 0.12;
      if (t % 5 === 0) {
        const a = hero.spin * hero.facing;
        this.fume(
          hero.x - Math.sin(a) * 15,
          hero.y - 8 + Math.cos(a) * 15,
          2.6,
          26,
          0.25
        );
      }
      sound.engine(0.22 * push);
    } else if (!calm) hero.spin += 0.012;
    hero.vx *= 0.975;
    hero.vy *= 0.975;
    hero.x += hero.vx;
    hero.y += hero.vy + Math.sin(t / 40) * 0.12;
  }

  /** The ground that it took off from. */
  private get base() {
    return this.launch
      ? { x: this.pad.x, y: GROUND - 4 }
      : { x: this.home.x, y: this.home.y + TALL };
  }
  /** How loud its engines burn, or the air as he falls through it. */
  private get thrust() {
    const { t } = this;
    switch (this.phase) {
      // First the pumps, then the fire.
      case 'start':
        return t < LIT
          ? (0.16 * t) / LIT
          : 0.4 + 0.6 * Math.min(1, (t - LIT) / 40);
      case 'dig':
        return 0.5;
      case 'mad':
        return 0.75;
      case 'up':
        // The air gets thin.
        return (
          0.55 + 0.45 * Math.max(0, Math.min(1, 1 - (GROUND - this.y) / 2600))
        );
      case 'cruise':
        return this.alarm ? 0.36 + 0.12 * Math.sin(t / 3) : 0.42;
      case 'spin':
        return this.dead ? 0.35 * Math.max(0, 1 - this.dead / 50) : 0.7;
      case 'fall':
        return this.chute ? 0.12 : Math.min(0.8, Math.abs(this.hero.vy) / 40);
      default:
        return 0;
    }
  }
  /** How far under its middle that is, as long as the fire reaches it. */
  private get below() {
    const { base } = this;
    const gap = base.y - this.y;
    return Math.abs(this.x - base.x) < 50 && gap < 190 ? gap : undefined;
  }

  /** Its fire hits the ground: that breaks, and smoke rolls off to the sides. */
  private scorch({ calm }: Yard) {
    const { pit, below, base, t } = this;
    const lit = this.phase === 'start' ? t > LIT : this.aboard;
    if (!lit || below === undefined) {
      pit.hot *= 0.992;
      return;
    }
    const near = Math.min(1, (190 - below) / 60);
    const run = this.phase === 'start' ? Math.min(1, (t - LIT) / 50) : 1;
    const force = near * run;
    pit.hot = Math.min(1, pit.hot + force * 0.03);
    const key = this.launch ? 'pad' : 'bay';
    pit[key] = Math.min(1, pit[key] + force * 0.013);
    for (const s of [-1, 1])
      for (let k = 0; k < (force > 0.5 ? 2 : 1); k++)
        this.dust.push({
          x: base.x + s * (34 + Math.random() * 30),
          y: base.y - 4 - Math.random() * 8,
          vx: s * (3 + Math.random() * 7) * (0.4 + force * 0.6),
          vy: -Math.random() * 0.7,
          r: (9 + Math.random() * 10) * (0.5 + force * 0.5),
          t: 0,
          life: 70 + Math.random() * 60,
          fire: 0.07,
        });
    if (t % 4 || calm) return;
    const s = Math.random() < 0.5 ? -1 : 1;
    const bit = this.stone(base.x, base.y - 4, 3 + force * 2.5);
    this.stones.push({
      ...bit,
      x: base.x + s * 40,
      vx: s * (1.5 + Math.random() * 4) * force,
    });
  }

  /** A point of the machine, from its middle, in the world. */
  private spot(x: number, y: number) {
    const [c, s] = [Math.cos(this.a), Math.sin(this.a)];
    return { x: this.x + x * c - y * s, y: this.y + x * s + y * c };
  }

  private fume(x: number, y: number, r: number, life: number, fire: number) {
    this.smoke.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.7,
      vy: (Math.random() - 0.5) * 0.7,
      r: r * (0.75 + Math.random() * 0.5),
      t: 0,
      life: life * (0.8 + Math.random() * 0.4),
      fire,
    });
  }

  /** Smoke out of the engines. */
  private puff(n: number) {
    for (let i = 0; i < n; i++) {
      const { x, y } = this.spot((Math.random() - 0.5) * 60, TALL + 22);
      this.fume(x, y, 9, 46, 0.22);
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
    this.out = this.x < yard.camp - 20 ? yard.camp - 660 : yard.camp + 620;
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
    // Nothing to bite into in an open cave: then it only spins.
    const { bite } = this;
    if (bite.t) bite.t--;
    sound.drill(mad ? 1 : 0.6, bite.t ? bite.matter : undefined);
    this.puff(mad ? 2 : 1);
    if (!calm) yard.shake(mad ? 5 : 3);
    if (this.y < GROUND - 40) {
      this.set('up');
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
  private carve({ tiles, opened, sound, matter }: Yard) {
    const [c, s] = [Math.cos(this.a), Math.sin(this.a)];
    const tx = Math.floor(this.x / T);
    const ty = Math.floor(this.y / T);
    const box = [MAP_W, MAP_H, -1, -1];
    let rocks = 0;
    let planks = 0;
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
        if (was === Tile.plank) planks++;
        if (rocks % 2)
          this.stones.push(this.stone((x + 0.5) * T, (y + 0.5) * T, 3.4));
      }
    if (rocks)
      this.bite = {
        matter:
          planks * 2 > rocks
            ? 'wood'
            : matter(this.x + s * TALL, this.y - c * TALL),
        t: 12,
      };
    if (box[2] < 0) return;
    opened(box[0], box[1], box[2], box[3]);
    if (rocks > 5) sound.stomp();
  }

  /** Through the sky, and past the planets for a while. */
  private rise(yard: Yard) {
    const { sound, calm, steer } = yard;
    const { t, alarm } = this;
    const cruise = this.phase === 'cruise';
    // Heavy at first: it has to get off the pad.
    const push = this.launch ? 0.004 + 0.016 * Math.min(1, t / 60) : 0.03;
    this.v += ((cruise ? 5 : 9) - this.v) * push;
    // A little to the sides, and back to the middle.
    const back = Math.max(-1, Math.min(1, (this.from.x - this.x) / 160));
    let want = cruise ? steer.x * 0.35 + back * 0.3 : 0;
    if (alarm && !calm) want += Math.sin(t / 5) * 0.14;
    this.a += (want - this.a) * 0.05;
    this.vx = Math.sin(this.a) * this.v;
    this.vy = -Math.cos(this.a) * this.v;
    this.x += this.vx;
    this.y += this.vy;
    this.turn += cruise ? 0.25 : 0.7;
    if (this.below === undefined && (!cruise || t % 2)) this.puff(1);
    if (!cruise && this.y > GROUND - 600 && !calm)
      yard.shake(this.below === undefined ? 4 : 7);
    if (!cruise && this.y < SPACE) {
      this.set('cruise');
    }
    if (!cruise) return;
    if (alarm) {
      if (t % 9 === 0) {
        sound.cough();
        const { x, y } = this.spot(-38, Math.random() * 60);
        this.fume(x, y, 8, 26, 0.7);
        this.spark(x, y, 3, 3);
      }
      if (t % 30 === 0 && !calm) yard.shake(3);
    }
    if (this.y > END) return;
    this.set('spin');
    this.w = 0;
    this.dead = 0;
  }

  /** Another one comes down on the pad, for when he is back. */
  land() {
    if (this.silk && ++this.silk.t > 130) this.silk = undefined;
    if (this.next && --this.next === 0) this.settle = 40;
    else if (this.settle) this.settle--;
  }

  /** How near the ground the next one is, while it comes down. */
  get landing() {
    return this.next ? 1 - this.next / LAND : 0;
  }

  /** Sinks down beside him without any air in it, and the wind takes it. */
  drawSilk(p: Pen, x: number, y: number) {
    const { silk } = this;
    if (!silk) return;
    const { t } = silk;
    const down = Math.min(1, t / 52);
    const gone = Math.max(0, Math.min(1, (t - 78) / 52));
    const hem = -58 + (58 - 6) * down ** 1.6;
    const at = ease(down) * 58 + gone ** 2 * 190;
    const ripple = Math.sin(t * 0.32) * 0.04 * (1 - down * 0.5);
    const wide = (1 + 0.12 * down) * (1 - gone ** 2);
    const high = (1 - 0.8 * ease(down) + ripple) * (1 - gone ** 2);
    if (wide < 0.05 || high < 0.03) return;
    p.g.save();
    p.g.translate(p.snap(silk.x - x), p.snap(GROUND - y));
    const loose = Math.min(1, t / 18);
    for (let n = 0; n <= GORES && loose < 1; n += 2) {
      const [ax, ay] = [at + ties[n].x * wide, hem + ties[n].y * high];
      p.line(
        ax + (4 - ax) * (1 - loose),
        ay + (-14 - ay) * (1 - loose),
        ax,
        ay,
        '#fff4dc'
      );
    }
    const lift = gone * (1 - gone) * -90;
    canopy(
      p,
      at,
      hem + lift,
      Math.sin(down * Math.PI) * 0.35 + gone * 0.5,
      wide,
      high
    );
    p.g.restore();
  }

  /** The one at the camp. */
  drawPad(p: Pen, x: number, y: number, t: number) {
    const px = this.pad.x - x;
    const ground = GROUND - y;
    tower(p, px - 78, ground);
    if (blink(t, 0.7)) p.disc(px - 78, ground - 151, 2, '#ff5a4a');
    if (!(this.on && this.launch)) {
      const left = this.next / LAND;
      const high = left ** 2 * 520;
      p.at(px, this.pad.y - y - high, () =>
        drawShip(p, {
          tick: 0,
          t,
          turn: this.next * 0.3,
          main: left ? 0.35 + left * 0.6 : 0,
          side: left ? 0.3 + left * 0.4 : 0,
          floor: TALL + high,
          lost: false,
          hot: 0,
          lamps: 0,
          alarm: false,
          ladder: left ? 0 : 1 - ease(this.settle / 40),
          open: 0,
        })
      );
      if (left && left < 0.3)
        drawPuffs(
          p,
          Array.from({ length: 12 }, (_, i) => ({
            x: (i % 2 ? 1 : -1) * (12 + ((i * 17 + this.next * 2) % 80)),
            y: -4 - hash(i, 3) * 8,
            vx: 0,
            vy: 0,
            r: 9 * Math.sin((left / 0.3) * Math.PI),
            t: 30,
            life: 100,
            fire: 0,
          })),
          -px,
          -ground
        );
    }
    plate(p, px, ground);
    drawPit(p, px, ground - 1, this.pit.pad, this.pit.hot);
  }

  /**
   * Out in the open. It climbs until a booster tears off; the one that is
   * left pushes it round and round. Then the engines die, and it coasts on,
   * still turning, slower and slower, hangs there for a moment, and goes off.
   */
  private tumble(yard: Yard) {
    const { calm, sound } = yard;
    const { t } = this;
    if (t <= CLEAR) {
      this.v += (8.4 - this.v) * 0.1;
      // The shortest way back to straight up.
      this.a *= 0.94;
      if (t === CLEAR) this.shed(yard);
    } else if (!this.dead) {
      // More and more, as the thrust that is left is all on one side.
      if (!calm) this.w = Math.min(0.083, this.w + 0.00085);
      this.v += (6.6 - this.v) * 0.03;
      this.a -= this.w;
      if (t % 7 === 0) {
        // Sputters.
        const { x, y } = this.spot(-38, 20 + Math.random() * 30);
        this.fume(x, y, 8, 26, 0.7);
        this.spark(x, y, 2, 3);
      }
      // Twice around, and out of it pointing up.
      if (calm ? t > CLEAR + 60 : this.a < -Math.PI * 4 + 0.35) {
        this.dead = 1;
        sound.stomp();
      }
    }
    if (this.dead) {
      const { dead } = this;
      this.dead++;
      this.vx *= 0.97;
      this.vy *= 0.97;
      this.w *= 0.982;
      this.a -= this.w;
      this.turn += 1.2 * Math.max(0, 1 - dead / 60);
      if (dead % 5 === 0) {
        const { x, y } = this.spot((Math.random() - 0.5) * 30, 80);
        this.fume(x, y, 7, 50, 0);
      }
      const left = this.fuse;
      if (left > 0 && dead % 6 === 0) {
        // Small ones first, all over it.
        const { x, y } = this.spot(
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 130
        );
        this.fume(x, y, 13, 26, 0.8);
        this.spark(x, y, 5, 4);
        sound.boom();
        if (!calm) yard.shake(3);
      }
      if (left >= 1) this.explode(yard);
    } else {
      this.vx = Math.sin(this.a) * this.v;
      this.vy = -Math.cos(this.a) * this.v;
      this.turn += 1.4;
      this.puff(2);
    }
    this.x += this.vx;
    this.y += this.vy;
  }

  /** 0 to 1, once it is about to go off. */
  private get fuse() {
    return Math.max(0, (this.dead - 58) / HANG);
  }

  /** The left booster goes its own way. */
  private shed(yard: Yard) {
    const at = this.spot(-46, 32);
    this.off = {
      ...at,
      vx: this.vx - 2.4,
      vy: this.vy * 0.8,
      a: this.a - 0.25,
      va: -0.035,
      t: 0,
      kind: 0,
    };
    for (let i = 0; i < 9; i++) {
      const { x, y } = this.spot(-36 + hash(i, 1) * 14, 8 + i * 6);
      this.fume(x, y, 13, 34, 0.75);
    }
    this.spark(at.x + 8, at.y, 16, 6);
    yard.sound.boom();
    yard.shake(8);
  }

  private explode(yard: Yard) {
    const { sound } = yard;
    sound.blast();
    yard.shake(20);
    this.blast = { x: this.x, y: this.y };
    // One core, then arms of fire that shoot out of it and lose their speed.
    const ball = (
      a: number,
      from: number,
      speed: number,
      r: number,
      t: number,
      life: number
    ) =>
      this.smoke.push({
        x: this.x + Math.cos(a) * from,
        y: this.y + Math.sin(a) * from,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r,
        t,
        life,
        fire: 0.5,
      });
    for (let i = 0; i < 16; i++)
      ball(
        i * 2.4,
        hash(i, 1) * 34,
        1 + hash(i, 2) * 2,
        30 + hash(i, 3) * 12,
        -i % 5,
        70
      );
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + hash(k, 4) * 0.4;
      const speed = 6 + hash(k, 5) * 4;
      for (let i = 0; i < 6; i++)
        ball(a, 12, speed * (1 - i * 0.15), 9 + i * 3, 0, 48 + i * 5);
    }
    this.wreck = shards.map(({ x, y }, kind) => {
      const at = this.spot(x, y);
      const [dx, dy] = [at.x - this.x, at.y - this.y];
      const far = Math.hypot(dx, dy) || 1;
      const push = 5 + hash(kind, 7) * 3;
      return {
        ...at,
        vx: (dx / far) * push + (hash(kind, 8) - 0.5) * 2,
        vy: (dy / far) * push - 1,
        a: this.a,
        va: (hash(kind, 9) - 0.5) * 0.34,
        t: 0,
        kind,
      };
    });
    this.spark(this.x, this.y, 70, 11);
    Object.assign(this.hero, { x: this.x, y: this.y, spin: 0 });
    this.set('fly');
  }

  /** The pieces trail fire, and a few things go off a little later. */
  private burn({ sound, calm, shake }: Yard) {
    const { t } = this;
    if (t < 70)
      for (const s of this.wreck)
        if ((s.kind + t) % 4 === 0) this.fume(s.x, s.y, 6 - t * 0.04, 30, 0.45);
    for (const [when, dx, dy] of [
      [9, -46, 22],
      [16, 52, -18],
      [24, 8, 54],
    ])
      if (t === when) {
        for (let i = 0; i < 7; i++)
          this.fume(
            this.blast.x + dx + Math.cos(i * 0.9) * 13,
            this.blast.y + dy + Math.sin(i * 0.9) * 13,
            17,
            44,
            0.6
          );
        this.spark(this.blast.x + dx, this.blast.y + dy, 14, 6);
        sound.boom();
        if (!calm) shake(9);
      }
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
    // From that high up it takes a lot of speed to be back soon.
    const top = Math.max(10, Math.min(80, (GROUND - 420 - hero.y) * 0.025));
    // The faster, the more of it, so that there are never gaps between.
    const heat = heatOf(hero.vy);
    if (heat > 0.25)
      for (let up = 0; up < hero.vy; up += 3 + 6 * heat)
        this.fume(
          hero.x + (Math.random() - 0.5) * 8,
          hero.y - 14 - up,
          // Thinner and shorter as he slows down, until there is none.
          (9 + Math.min(5, hero.vy / 14)) * (heat - 0.15),
          6 + 7 * heat,
          0.95
        );
    const open = hero.y > GROUND - 420;
    if (open && !this.chute) yard.sound.flap();
    if (open) this.chute = Math.min(1, this.chute + 1 / 46);
    hero.vy +=
      ((open ? 2.4 : top) - hero.vy) * (open ? 0.02 + this.chute * 0.1 : 0.06);
    hero.y += hero.vy;
    const left = Math.max(1, (GROUND - hero.y) / Math.max(1, hero.vy));
    hero.x += (yard.camp + 46 - hero.x) / Math.max(1, left * 0.6);
    const upright = Math.round(hero.spin / (Math.PI * 2)) * Math.PI * 2;
    hero.spin += (upright - hero.spin) * (open ? 0.16 : 0.08);
    if (hero.y < GROUND) return;
    hero.y = GROUND;
    this.set('over');
    this.silk = { x: hero.x, t: 0 };
    yard.sound.land('grass', 1);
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
    drawSpace(p, camX, camY, w, h, t, this.from.x - w / 2);
  }

  /** What stands in the room, or tears through it. */
  draw(p: Pen, x: number, y: number, t: number, doll: Doll) {
    const { g } = p;
    const { phase } = this;
    const blown = phase === 'fly' || phase === 'drift' || phase === 'fall';
    if (!this.launch) {
      const { x: bx, y: by } = this.base;
      drawPit(p, bx - x, by - y, this.pit.bay, this.pit.hot);
    }
    if (!blown) drawPuffs(p, this.smoke, x, y);
    const { off } = this;
    if (off)
      drawBooster(
        p,
        off.x - x,
        off.y - y,
        off.a,
        t,
        Math.max(0, 1 - off.t / 80)
      );
    const stone = (s: Loose) =>
      stones[s.kind](p, s.x - x, s.y - y, s.a, s.t > 60 ? (80 - s.t) / 20 : 1);
    // Most of them behind it, or it would be hard to see.
    for (const s of this.stones) if (s.kind) stone(s);
    if (this.phase === 'rest' || this.phase === 'climb' || this.aboard) {
      const run =
        phase === 'start'
          ? Math.max(0, Math.min(1, (this.t - LIT) / 50))
          : this.v
            ? 1
            : 0;
      const buzz =
        phase === 'start' && run
          ? Math.sin(this.t * 2.3) * run * 1.4
          : this.fuse
            ? Math.sin(this.t * 2.6) * this.fuse * 2.5
            : 0;
      const mad = this.alarm;
      const { guest } = this;
      // Coughs before it is out.
      const spent = this.dead
        ? this.dead < 26 && Math.sin(this.dead * 1.3) > 0
          ? 0.4
          : 0
        : 1;
      const power =
        run *
        spent *
        (phase === 'start'
          ? 0.35 + 0.5 * ease(Math.max(0, (this.t - LIT - 30) / 60))
          : mad
            ? 1.25
            : 0.85);
      g.save();
      g.translate(p.snap(this.x - x + buzz), p.snap(this.y - y));
      g.rotate(this.a);
      drawShip(p, {
        tick: this.t,
        t,
        turn: this.turn,
        main: phase === 'spin' && this.off ? power * 0.6 : power,
        side: power,
        floor: this.below,
        lost: phase === 'spin' && this.t > CLEAR,
        hot: this.glow > 0.02 ? this.glow + this.fuse * 1.6 : 0,
        lamps: phase === 'start' ? Math.ceil((this.t - 6) / 34) : run ? 3 : 0,
        alarm: mad,
        ladder:
          phase === 'rest'
            ? 1
            : phase === 'climb'
              ? 1 - ease(Math.max(0, (this.t - SHUT - 6) / 32))
              : 0,
        open:
          phase === 'climb'
            ? this.t < SHUT
              ? ease(Math.min(1, Math.max(0, (this.t - 34) / 30)))
              : 1 - ease(Math.min(1, (this.t - SHUT) / 28))
            : 0,
        doll: this.aboard || guest ? doll : undefined,
        guest,
      });
      if (this.fuse) drawCracks(p, this.fuse);
      g.restore();
      if (phase === 'climb' && !guest)
        doll.draw(p, this.hero.x - x, this.hero.y - y, {
          back: this.t >= WALK,
          flip: this.hero.facing < 0,
        });
    }
    // Rolls past in front of it.
    if (this.dust.length) drawPuffs(p, this.dust, x, y);
    // He shoots out of the fire, not over it.
    if (blown) {
      if (phase === 'fly' && this.t < 26) this.drawHero(p, x, y, t, doll);
      for (const s of this.wreck)
        if (s.kind % 2) drawShard(p, s.kind, s.x - x, s.y - y, s.a);
      drawPuffs(p, this.smoke, x, y);
      for (const s of this.wreck)
        if (s.kind % 2 === 0) drawShard(p, s.kind, s.x - x, s.y - y, s.a);
      if (phase === 'fly') {
        const [bx, by] = [this.blast.x - x, this.blast.y - y];
        drawRing(p, bx, by, this.t / 34, 250);
        drawRing(p, bx, by, (this.t - 9) / 30, 150);
        // White for a blink, at its brightest.
        if (this.t < 5) p.disc(bx, by, 90 - this.t * 12, '#fffdf0');
      }
    }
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
    if (blown && (phase !== 'fly' || this.t >= 26))
      this.drawHero(p, x, y, t, doll);
  }

  /** The air in front of him glows, and streams past him as one long fire. */
  private drawBurn(p: Pen, x: number, y: number, t: number) {
    const { hero } = this;
    const hot = heatOf(hero.vy);
    if (hot < 0.04) return;
    const { g } = p;
    g.save();
    g.translate(p.snap(hero.x - x), p.snap(hero.y - y - 6));
    g.scale(1, -1);
    // Two thin ones around a big one.
    const long = hot * (70 + hero.vy * 1.5);
    for (const [dx, wide, far] of [
      [-9, 7, 0.55],
      [9, 7, 0.62],
      [0, 15, 1],
    ])
      flame(p, dx * hot, -8, wide * (0.25 + hot * 0.75), long * far, t, dx);
    // The bow of it, under him.
    for (const [r, c] of [
      [15 * hot, '#ff8a30'],
      [15 * hot - 2.5, '#ffc848'],
      [15 * hot - 5, '#fffbe0'],
    ] as const)
      for (let i = -r; i <= r; i++) {
        const deep = Math.sqrt(r * r - i * i) * 0.72 * hot;
        p.rect(i, -deep - 3 + Math.sin(t * 40 + i) * 0.6, 1, 2, c);
      }
    g.restore();
  }

  private drawHero(p: Pen, x: number, y: number, t: number, doll: Doll) {
    const { hero, chute } = this;
    const { g } = p;
    const sway = chute * Math.sin(t * 1.9) * 0.14;
    if (this.phase === 'fall') this.drawBurn(p, x, y, t);
    g.save();
    g.translate(p.snap(hero.x - x), p.snap(hero.y - y - 8));
    if (chute) {
      g.translate(0, -60);
      g.rotate(sway);
      g.translate(0, 60);
      // A long thin streamer at first; then the air gets in, and it swells.
      const long = back(chute / 0.35);
      const wide = 0.14 + 0.86 * back((chute - 0.3) / 0.7);
      const breath = chute === 1 ? Math.sin(t * 5) * 0.015 : 0;
      const high = (1.35 - 0.35 * wide) * Math.min(1, long);
      const hem = -14 - 44 * long;
      // Those at the back first, all to the two straps on his shoulders.
      const tie = (n: number, c: string) => {
        const { x: tx, y: ty } = ties[n];
        p.line(n * 2 < GORES ? -4 : 4, -6, tx * wide, hem + ty * high, c);
      };
      for (let n = 1; n < GORES; n += 2) tie(n, '#8a7a80');
      canopy(p, 0, hem, 0, wide + breath, high - breath);
      for (let n = 0; n <= GORES; n += 2) tie(n, '#fff4dc');
    }
    if (this.boots > 0.05) {
      // Two flames under his feet.
      g.save();
      g.scale(hero.facing, 1);
      g.rotate(hero.spin);
      for (const side of [-2.5, 1.5]) {
        const long =
          this.boots *
          (6 + Math.sin(t * 55 + side) * 2 + Math.sin(t * 31) * 1.5);
        for (let i = 0; i < long; i++) {
          const wide = 4 * (1 - i / long);
          const c =
            i < long * 0.35
              ? '#fffbe0'
              : i < long * 0.7
                ? '#ffc848'
                : '#f07f2e';
          p.rect(side + 0.5 - wide / 2, 8 + i, Math.max(1, wide), 1.2, c);
        }
      }
      g.restore();
    }
    doll.draw(p, 0, 8, {
      flip: hero.facing < 0,
      spin: hero.spin,
      spaced: true,
    });
    g.restore();
  }

  /** How hot it is, and what the keys do; in the space of the hearts. */
  drawOver(p: Pen, w: number, h: number, touch: boolean, pad?: Brand) {
    if (this.launch || !['start', 'dig', 'mad'].includes(this.phase)) return;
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
    if (this.launch) this.next = LAND;
    for (const [i, was] of this.cut) tiles[i] = was;
    this.cut.clear();
    Object.assign(this, this.home, {
      a: 0,
      v: 0,
      heat: 0,
      chute: 0,
      smoke: [],
      dust: [],
      pit: { ...this.pit, bay: 0 },
      stones: [],
      wreck: [],
      off: undefined,
      dead: 0,
      w: 0,
      glow: 0,
      launch: false,
      sparks: [],
    });
    this.hero = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, facing: 1 };
    this.set('rest');
  }
}
