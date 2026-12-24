/*
 * The big fights. A boss is a script: every attack is a generator that yields
 * once a tick, so it reads from top to bottom, and each of them first winds up
 * and says where it will hit with a `Mark`. When its health passes a mark on
 * the bar, the boss drops what it is doing, changes, and gets new attacks.
 */
import { art, ball, ease, fire, K } from './parts.ts';
import { hash, type Pen } from './pix.ts';
import { makeShot, type Shot } from './shots.ts';
import type { Foe } from './foes.ts';
import type { Lair } from './generate.ts';
import type { FoeSprite } from './types.ts';

type Script = Generator<void, void, void>;

/** The box a fight happens in, in pixels. */
export interface Ring {
  left: number;
  right: number;
  top: number;
  floor: number;
}

/** What a boss can see and do. */
export interface Arena {
  readonly me: { x: number; y: number; vx: number };
  shoot(shot: Shot): void;
  spawn(kind: Foe['kind'], look: FoeSprite, x: number, y: number): void;
  /** How many small ones are around. */
  readonly crowd: number;
  burst(x: number, y: number, n: number, colors: string[], speed: number): void;
  shake(ticks: number): void;
  /** A heart to pick up. */
  heart(x: number, y: number): void;
  sound: Record<
    'boom' | 'swing' | 'clink' | 'bounce' | 'stomp' | 'roar' | 'warn',
    () => void
  >;
}

/** Where something is about to hit. */
interface Mark {
  /** On the ground, from the roof down, across; or where it is safe. */
  kind: 'floor' | 'column' | 'lane' | 'safe';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which way it goes, for a lane. */
  way: number;
  t: number;
  last: number;
}

/** Something on the ground or in the air that hurts for a while. */
interface Wave {
  look: 'shock' | 'puddle' | 'flame' | 'bar' | 'flood' | 'slash';
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
}

function* wait(ticks: number): Script {
  for (let i = 0; i < ticks; i++) yield;
}

export abstract class Boss {
  abstract readonly name: string;
  /** What the banner says under it. */
  abstract readonly line: string;
  abstract readonly max: number;
  /** How many stages it has. */
  abstract readonly stages: number;
  /** Weapons do nothing to it. */
  readonly tough: boolean = false;
  hp = 0;
  stage = 0;
  state: 'asleep' | 'intro' | 'fight' | 'shift' | 'dying' | 'done' = 'asleep';
  x = 0;
  /** Its feet. */
  y = 0;
  face = -1;
  t = 0;
  flash = 0;
  /** Dazed: it does not hurt, and hits count twice. */
  dazed = 0;
  /** What the bar shows; the white behind it follows slowly. */
  bar = 0;
  trail = 0;
  marks: Mark[] = [];
  waves: Wave[] = [];
  /** How the body leans and gives. */
  protected tilt = 0;
  protected squash = 1;
  protected script?: Script;
  private last = -1;
  protected readonly ring: Ring;

  constructor(ring: Ring) {
    this.ring = ring;
  }

  protected abstract place(): void;
  protected abstract entrance(a: Arena): Script;
  /** The attacks of the stage it is in. */
  protected abstract moves(a: Arena): (() => Script)[];
  protected abstract change(a: Arena): Script;
  protected abstract body(): { w: number; h: number };
  protected abstract paint(p: Pen, x: number, y: number, a: number): void;
  /** Ticks to breathe between two attacks. */
  protected rest() {
    return 44 - this.stage * 13;
  }

  get middle() {
    return (this.ring.left + this.ring.right) / 2;
  }
  protected clamp(x: number, by = 40) {
    return Math.max(this.ring.left + by, Math.min(this.ring.right - by, x));
  }

  wake() {
    if (this.state !== 'asleep') return;
    this.state = 'intro';
    this.hp = this.max;
    this.bar = this.trail = 0;
    this.stage = 0;
    this.script = undefined;
    this.place();
  }

  sleep() {
    if (this.state === 'done') return;
    this.state = 'asleep';
    this.script = undefined;
    this.marks = [];
    this.waves = [];
    this.dazed = this.tilt = 0;
    this.squash = 1;
  }

  /** Returns 'beaten' once, when it is over. */
  step(a: Arena): 'beaten' | undefined {
    if (this.state === 'asleep' || this.state === 'done') return;
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.dazed > 0) this.dazed--;
    const share = this.hp / this.max;
    this.bar +=
      this.state === 'intro'
        ? Math.min(0.012, share - this.bar)
        : (share - this.bar) * 0.3;
    this.trail += (this.bar - this.trail) * (this.trail < this.bar ? 1 : 0.035);
    for (const mark of this.marks) mark.t++;
    this.marks = this.marks.filter((mark) => mark.t < mark.last);
    for (const wave of this.waves) {
      wave.t++;
      wave.x += wave.vx;
      wave.y += wave.vy;
      if (wave.x < this.ring.left || wave.x > this.ring.right)
        wave.life = Math.min(wave.life, wave.t + 6);
    }
    this.waves = this.waves.filter((wave) => wave.t < wave.life);
    if (!this.script) {
      this.script = this.state === 'intro' ? this.entrance(a) : this.choose(a);
    }
    if (!this.script.next().done) return;
    this.script = undefined;
    if (this.state === 'dying') {
      this.state = 'done';
      return 'beaten';
    }
    this.state = 'fight';
  }

  private *choose(a: Arena): Script {
    const moves = this.moves(a);
    let n = Math.floor(Math.random() * moves.length);
    if (n === this.last) n = (n + 1) % moves.length;
    this.last = n;
    yield* moves[n]();
    yield* wait(Math.max(6, this.rest()));
  }

  /** Whether something in this box hits it, and what comes of it. */
  hit(x: number, y: number, r: number, power: number, a: Arena) {
    if (!this.reached(x, y, r)) return false;
    if (this.state !== 'fight' || this.tough) return 'guard';
    if (this.flash > 3) return 'guard';
    this.wound(power * (this.dazed ? 2 : 1), a);
    return true;
  }

  protected reached(x: number, y: number, r: number) {
    if (this.state === 'asleep' || this.state === 'done') return false;
    const { w, h } = this.body();
    return (
      Math.abs(x - this.x) < w / 2 + r && y > this.y - h - r && y < this.y + r
    );
  }

  protected wound(power: number, a: Arena) {
    this.flash = 8;
    this.hp = Math.max(0, this.hp - power);
    const next = this.max * (1 - (this.stage + 1) / this.stages);
    if (this.hp > next + 0.001) return;
    this.marks = [];
    this.dazed = 0;
    if (this.hp <= 0) {
      this.waves = [];
      this.state = 'dying';
      this.script = this.death(a);
      return;
    }
    // Never past two changes at once.
    this.hp = Math.min(this.hp, next);
    this.stage++;
    this.waves = [];
    this.state = 'shift';
    this.script = this.change(a);
    a.heart(this.x, this.y - this.body().h);
  }

  protected *death(a: Arena): Script {
    const { h, w } = this.body();
    for (let i = 0; i < 130; i++) {
      this.tilt = Math.sin(i * 0.9) * 0.05 * (i / 60);
      this.flash = i % 14 < 7 ? 2 : 0;
      if (i % 9 === 0) {
        a.burst(
          this.x + (Math.random() - 0.5) * w,
          this.y - Math.random() * h,
          9,
          ['#fff4dc', '#ffc93d', '#f07f2e'],
          2.4
        );
        a.sound.stomp();
      }
      if (i % 20 === 0) a.shake(10);
      yield;
    }
    a.sound.boom();
    a.shake(26);
    a.burst(this.x, this.y - h / 2, 60, ['#fff4dc', '#ffc93d', '#8fffe0'], 5);
  }

  /** If the hero at (x, y) touches anything that hurts: where from. */
  touches(x: number, y: number) {
    if (this.state !== 'fight') return;
    const { w, h } = this.body();
    if (
      !this.dazed &&
      Math.abs(x - this.x) < w / 2 - 2 &&
      y > this.y - h + 5 &&
      y - 14 < this.y - 2
    )
      return this.x;
    const wave = this.waves.find(
      (v) =>
        v.t > (v.look === 'flame' ? 5 : 0) &&
        v.t < v.life - 4 &&
        Math.abs(x - v.x) < v.w / 2 + 2 &&
        y > v.y - v.h + 2 &&
        y - 14 < v.y
    );
    return wave?.x;
  }

  protected warn(
    kind: Mark['kind'],
    x: number,
    y: number,
    w: number,
    h: number,
    last: number,
    way = 0
  ) {
    this.marks.push({ kind, x, y, w, h, way, t: 0, last });
  }
  protected wave(wave: Omit<Wave, 't' | 'vx' | 'vy'> & Partial<Wave>) {
    this.waves.push({ t: 0, vx: 0, vy: 0, ...wave });
  }
  /** Two waves that run along the ground, to be jumped over. */
  protected shock(x: number, speed: number, high = 13) {
    for (const way of [-1, 1])
      this.wave({
        look: 'shock',
        x: x + way * 14,
        y: this.ring.floor,
        w: 13,
        h: high,
        vx: way * speed,
        life: 240,
      });
  }

  // --- Drawing ---

  draw(p: Pen, camX: number, camY: number, t: number) {
    if (this.state === 'asleep' || this.state === 'done') return;
    for (const wave of this.waves)
      drawWave(p, wave, wave.x - camX, wave.y - camY, t);
    const { g } = p;
    const x = p.snap(this.x - camX);
    const y = p.snap(this.y - camY);
    g.save();
    g.translate(x, y);
    if (this.tilt) g.rotate(this.tilt);
    if (this.squash !== 1) g.scale(1 / this.squash, this.squash);
    if (this.flash > 0 && this.flash % 4 < 2) g.filter = 'brightness(2.2)';
    this.paint(p, 0, 0, t);
    g.restore();
    if (this.dazed > 0) {
      // Stars go around its head.
      const { w, h } = this.body();
      for (let i = 0; i < 5; i++) {
        const a = t * 5 + (i / 5) * Math.PI * 2;
        star(p, x + Math.cos(a) * w * 0.42, y - h - 7 + Math.sin(a) * 4);
      }
    }
  }

  /** Where it will hit: over everything, and not touched by the dark. */
  drawMarks(p: Pen, camX: number, camY: number, t: number) {
    for (const mark of this.marks) drawMark(p, mark, camX, camY, t);
  }

  /** Where it gives light. */
  lights(): { x: number; y: number; r: number; color: string }[] {
    if (this.state === 'asleep' || this.state === 'done') return [];
    return [
      { x: this.x, y: this.y - 20, r: 90, color: '#ffd0a0' },
      ...this.waves
        .filter(({ look }) => look === 'flame')
        .map(({ x, y }) => ({ x, y: y - 20, r: 60, color: '#ffa050' })),
    ];
  }
}

const star = (p: Pen, x: number, y: number) => {
  p.rect(x - 2, y - 1, 5, 3, K);
  p.rect(x - 1, y - 2, 3, 5, K);
  p.rect(x - 1, y, 3, 1, '#ffd84a');
  p.rect(x, y - 1, 1, 3, '#fff4b0');
};

/** A yellow sign with an exclamation mark, that beats faster and faster. */
const alarm = art(17, 16, 8.5, 15, (p) => {
  for (let k = 0; k < 15; k++) {
    const half = 1 + Math.floor(k * 0.52);
    p.rect(8 - half, k, half * 2 + 1, 1, K);
  }
  p.rect(0, 14, 17, 2, K);
  for (let k = 2; k < 14; k++) {
    const half = Math.floor((k - 1) * 0.5);
    p.rect(8 - half, k, half * 2 + 1, 1, k > 11 ? '#e8922c' : '#ffd23d');
  }
  p.rect(7, 5, 3, 5, K);
  p.rect(7, 11, 3, 2, K);
});
const upwards = art(19, 20, 9.5, 19, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, '#8fe08a'],
  ] as const) {
    for (let k = 0; k < 9; k++)
      p.rect(9 - k - grow, 1 + k - grow, k * 2 + 1 + grow * 2, 1 + grow * 2, c);
    p.rect(6 - grow, 10 - grow, 7 + grow * 2, 8 + grow * 2, c);
  }
  p.rect(7, 10, 2, 7, '#d8ffc8');
});

function drawMark(p: Pen, m: Mark, camX: number, camY: number, t: number) {
  const { g } = p;
  const x = m.x - camX;
  const y = m.y - camY;
  const u = m.t / m.last;
  // Blinks slowly at first, and all the time at the end.
  const beat = 0.5 + 0.5 * Math.sin((m.t * m.t) / m.last / 1.6);
  const full = 0.18 + 0.2 * beat + u * 0.14;
  g.save();
  if (m.kind === 'safe') {
    // Up here!
    upwards(p, x, y - 16 - Math.abs(Math.sin(t * 6)) * 6);
    g.restore();
    return;
  }
  if (m.kind === 'lane') {
    g.globalAlpha = full;
    p.rect(x - m.w / 2, y - m.h, m.w, m.h, '#ff3a2c');
    g.globalAlpha = 0.9;
    for (let i = 0; i < m.w; i += 8) {
      p.rect(x - m.w / 2 + i, y - m.h, 5, 1, '#ff8a6a');
      p.rect(x - m.w / 2 + i, y - 1, 5, 1, '#ff8a6a');
    }
    const run = (t * 70) % 26;
    for (let i = 13; i < m.w - 8; i += 26) {
      const ax =
        m.way > 0 ? x - m.w / 2 + i + run - 13 : x + m.w / 2 - i - run + 13;
      for (let k = -4; k <= 4; k++)
        p.rect(ax - m.way * Math.abs(k), y - m.h / 2 + k, 3, 1, '#ffe0a0');
    }
  } else if (m.kind === 'column') {
    g.globalAlpha = full;
    p.rect(x - m.w / 2, y - m.h, m.w, m.h, '#ff3a2c');
    g.globalAlpha = 0.9;
    for (let i = 0; i < m.h; i += 8)
      for (const side of [x - m.w / 2, x + m.w / 2 - 1])
        p.rect(side, y - m.h + i, 1, 5, '#ff8a6a');
    if (m.way)
      for (let i = 10; i < m.h; i += 26) {
        const ay = y - m.h + ((i + t * 70) % m.h);
        for (let k = -4; k <= 4; k++)
          p.rect(x + k, ay - Math.abs(k), 1, 3, '#ffe0a0');
      }
  }
  if (m.kind === 'floor' || m.kind === 'column') {
    // Stripes on the ground that fill up from the middle.
    g.globalAlpha = 1;
    const half = Math.round(m.w / 2);
    p.rect(x - half - 1, y - 1, half * 2 + 2, 5, K);
    const now = Math.round(half * u);
    for (let i = -half; i < half; i++) {
      const stripe = (((i + Math.floor(t * 14)) % 8) + 8) % 8 < 4;
      p.rect(
        x + i,
        y,
        1,
        3,
        Math.abs(i) <= now ? '#ff4a34' : stripe ? '#ffd23d' : '#5a2a20'
      );
    }
  }
  g.restore();
  if (m.last - m.t > 3) {
    const size = 1 + beat * 0.18;
    const ax =
      m.kind === 'lane'
        ? Math.max(20, Math.min(p.g.canvas.width / p.fine - 20, x))
        : x;
    alarm(p, ax, (m.kind === 'lane' ? y - m.h - 3 : y - 6) - beat * 2, 0, size);
  }
}

function drawWave(p: Pen, w: Wave, x: number, y: number, t: number) {
  const { g } = p;
  const u = Math.min(1, w.t / 8, (w.life - w.t) / 10);
  if (w.look === 'shock') {
    // A crest of broken ground that rolls along.
    for (let i = -8; i <= 8; i++) {
      const high =
        w.h * u * (1 - (Math.abs(i - Math.sign(w.vx) * 3) / 11) ** 2) +
        Math.sin(i * 1.7 + w.t * 0.8) * 2;
      if (high < 1) continue;
      p.rect(x + i, y - high - 1, 1, high + 1, K);
      p.rect(x + i, y - high, 1, high, '#e8843c');
      p.rect(x + i, y - high, 1, 3, '#ffe08a');
      p.rect(x + i, y - high * 0.45, 1, high * 0.45, '#a8482c');
    }
  } else if (w.look === 'flame') {
    g.save();
    g.beginPath();
    g.rect(x - 40, y - 200, 80, 200);
    g.clip();
    fire(p, x, y, w.w * 0.62, w.h * 1.15 * u, t, w.x);
    fire(p, x - w.w * 0.3, y, w.w * 0.3, w.h * 0.6 * u, t, w.x + 2);
    fire(p, x + w.w * 0.3, y, w.w * 0.3, w.h * 0.7 * u, t, w.x + 4);
    g.restore();
  } else if (w.look === 'puddle') {
    const wide = Math.round((w.w / 2) * u);
    for (let i = -wide; i < wide; i++) {
      const high =
        2 + (1 - (i / wide) ** 2) * w.h * 0.6 + Math.sin(i * 0.5 + t * 5) * 0.9;
      p.rect(x + i, y - high - 1, 1, high + 1, K);
      p.rect(x + i, y - high, 1, high, '#2a94b8');
      p.rect(x + i, y - high, 1, 1, '#a8f0ff');
    }
  } else if (w.look === 'flood') {
    const high = w.h * ease(Math.min(1, w.t / 40, (w.life - w.t) / 40));
    for (let i = 0; i < w.w; i++) {
      const top =
        high + Math.sin(i * 0.09 + t * 3) * 2 + Math.sin(i * 0.2 - t * 5);
      if (top < 1) continue;
      const at = x - w.w / 2 + i;
      p.rect(at, y - top, 1, top, '#1c7898');
      p.rect(at, y - top, 1, 3, '#4ac8e8');
      p.rect(at, y - top, 1, 1, '#d0fbff');
    }
    for (let i = 0; i < 24; i++) {
      const v = (t * (0.4 + hash(i, 2)) + hash(i, 3)) % 1;
      if (high > 8)
        p.rect(x - w.w / 2 + hash(i, 1) * w.w, y - v * high, 2, 2, '#a8f0ff');
    }
  } else if (w.look === 'bar') {
    // The line between the two sides of a conflict.
    const half = w.w / 2;
    p.round(x - half - 1, y - w.h - 1, w.w + 2, w.h + 2, 3, K);
    p.round(x - half, y - w.h, w.w, w.h, 2, '#6a4a9c');
    p.rect(x - half + 2, y - w.h, w.w - 4, 1, '#c8a8ff');
    for (let i = 4; i < w.w - 8; i += 12) {
      p.rect(x - half + i, y - w.h + 3, 8, 2, '#ffe08a');
      p.rect(x - half + i, y - w.h + 7, 8, 2, '#ffe08a');
    }
  } else if (w.look === 'slash') {
    const v = w.t / w.life;
    const way = Math.sign(w.vx) || 1;
    for (let k = 0; k < 26; k++) {
      const a = -1.5 + v * 1.4 + (k / 26) * 2;
      const wide = Math.sin((k / 26) * Math.PI) * 9 * (1 - v * 0.6);
      for (let q = 0; q < wide; q++)
        p.rect(
          x + Math.cos(a) * (32 - q) * way,
          y - w.h / 2 + Math.sin(a) * (32 - q),
          2,
          2,
          q < 2 ? '#ffffff' : q < 5 ? '#ffc070' : '#e8503c'
        );
    }
  }
}

// --- The bug -----------------------------------------------------------------

const shell = art(52, 34, 26, 33, (p) => {
  for (let y = 0; y < 32; y++) {
    const half = Math.round(25 * Math.sqrt(1 - ((31 - y) / 32) ** 2));
    p.rect(26 - half - 1, y + 1, half * 2 + 2, 1, K);
  }
  for (let y = 1; y < 32; y++) {
    const half = Math.round(24 * Math.sqrt(1 - ((31 - y) / 31) ** 2));
    for (let x = -half; x < half; x++) {
      const lit = -x / 40 + (31 - y) / 26;
      const spot = [
        [-12, 14, 4.4],
        [2, 9, 4],
        [13, 17, 4.6],
        [-3, 23, 3.6],
        [-18, 25, 3],
        [15, 28, 3],
      ].some(([sx, sy, r]) => Math.hypot(x - sx, y - sy) < r);
      p.rect(
        26 + x,
        y + 1,
        1,
        1,
        spot
          ? '#38101c'
          : lit > 1.05
            ? '#ff8a6a'
            : lit > 0.5
              ? '#e0403c'
              : lit > 0.12
                ? '#b02838'
                : '#741a2e'
      );
    }
  }
  // Where the wing cases meet, and the shine.
  for (let y = 3; y < 32; y++)
    p.rect(27 + Math.round(((y - 3) / 29) ** 2 * 3), y, 1, 1, K);
  p.round(13, 6, 9, 2, 1, '#ffd0b8');
  p.rect(10, 9, 3, 1, '#ffd0b8');
  p.round(1, 30, 50, 4, 2, K);
  p.rect(3, 31, 46, 1, '#a85a3c');
});
const cracks = art(52, 34, 26, 33, (p) => {
  for (const line of [
    [8, 18, 14, 12, 18, 17, 24, 9],
    [30, 6, 33, 13, 40, 14, 44, 22],
    [16, 28, 21, 22, 29, 26],
  ])
    for (let i = 0; i + 3 < line.length; i += 2) {
      p.line(line[i], line[i + 1], line[i + 2], line[i + 3], '#ffb040', 2);
      p.line(line[i], line[i + 1], line[i + 2], line[i + 3], '#fff4b0');
    }
});
const head = art(24, 24, 20, 16, (p) => {
  ball(p, 13, 13, 10, 9, ['#241020', '#4a2038', '#7a3a54']);
  p.line(9, 6, 4, 0, K, 3);
  p.line(9, 6, 4, 0, '#a8506a');
  p.line(15, 5, 14, 0, K, 3);
  p.line(15, 5, 14, 0, '#a8506a');
  p.disc(4, 1, 2, '#ffc93d');
  p.disc(14, 1, 2, '#ffc93d');
});
const jaw = art(12, 9, 10, 2, (p) => {
  p.line(10, 2, 4, 2, K, 5);
  p.line(4, 2, 1, 7, K, 4);
  p.line(10, 2, 4, 2, '#e8c890', 3);
  p.line(4, 2, 1, 7, '#c89a5a', 2);
});
const wing = art(44, 18, 2, 15, (p) => {
  p.g.globalAlpha = 0.75;
  p.ellipse(23, 9, 21, 8, '#fff0d0');
  p.g.globalAlpha = 1;
  p.ellipse(23, 9, 19, 6, '#f8d8a0');
  for (const [x, y] of [
    [38, 4],
    [40, 9],
    [36, 14],
    [22, 3],
  ])
    p.line(3, 14, x, y, '#c88a50');
});

export class Bug extends Boss {
  readonly name = 'the bug';
  readonly line = 'It only happens in production';
  readonly max = 26;
  readonly stages = 2;
  private fly = 0;
  private legs = 0;
  private bite = 0;

  protected body() {
    return { w: 46, h: 34 };
  }
  protected place() {
    this.x = this.ring.right - 90;
    this.y = this.ring.top - 60;
    this.face = -1;
    this.fly = 0;
  }
  private turn(a: Arena) {
    this.face = Math.sign(a.me.x - this.x) || 1;
  }

  protected *entrance(a: Arena): Script {
    this.warn('floor', this.x, this.ring.floor, 60, 0, 50);
    yield* wait(40);
    yield* this.fall(a, 0);
    yield* wait(16);
    yield* this.roar(a, 50);
  }
  private *fall(a: Arena, speed: number): Script {
    for (let v = speed; this.y < this.ring.floor; v += 0.42) {
      this.y = Math.min(this.ring.floor, this.y + v);
      this.squash = 1 + Math.min(0.25, Math.abs(v) * 0.03);
      yield;
    }
    a.sound.boom();
    a.shake(16);
    a.burst(this.x, this.y, 18, ['#d7dbe6', '#a8a2b4', '#fff4dc'], 2.6);
    for (let i = 0; i < 16; i++) {
      this.squash = 1 - Math.sin((i / 16) * Math.PI) * 0.34;
      yield;
    }
    this.squash = 1;
  }
  private *roar(a: Arena, ticks: number): Script {
    a.sound.roar();
    for (let i = 0; i < ticks; i++) {
      this.bite = Math.sin(i * 0.9) * 0.5 + 0.5;
      this.tilt = -0.12 * this.face * Math.min(1, i / 8);
      if (i % 5 === 0) {
        a.shake(6);
        a.burst(this.x + this.face * 30, this.y - 18, 3, ['#fff4dc'], 2);
      }
      yield;
    }
    this.bite = this.tilt = 0;
  }

  protected moves(a: Arena) {
    const list = [
      () => this.charge(a),
      () => this.leap(a, 1 + this.stage),
      () => this.lay(a),
    ];
    if (this.stage)
      list.push(
        () => this.sweep(a),
        () => this.bombs(a),
        () => this.sweep(a)
      );
    return list;
  }

  /** Paws the ground, then runs until there is a wall. */
  private *charge(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n <= this.stage; n++) {
      this.turn(a);
      const { face } = this;
      const far = face > 0 ? right - this.x : this.x - left;
      const last = 46 - this.stage * 12;
      this.warn('lane', this.x + (face * far) / 2, floor, far, 26, last, face);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.x -= face * 0.35;
        this.legs += 0.5;
        this.tilt = face * 0.1 * Math.min(1, i / 14);
        if (i % 6 === 0)
          a.burst(this.x - face * 14, floor, 2, ['#d7dbe6', '#a8a2b4'], 1.6);
        yield;
      }
      this.tilt = -face * 0.07;
      a.sound.swing();
      for (let v = 1.6; ; v = Math.min(5.6 + this.stage, v + 0.24)) {
        this.x += face * v;
        this.legs += v * 0.2;
        if (this.t % 3 === 0)
          a.burst(this.x - face * 24, floor, 1, ['#d7dbe6'], 1.4);
        if (face > 0 ? this.x > right - 30 : this.x < left + 30) break;
        yield;
      }
      this.x = this.clamp(this.x, 30);
      this.tilt = 0;
      a.shake(18);
      a.sound.boom();
      a.burst(this.x + face * 22, floor - 16, 20, ['#fff4dc', '#ffc93d'], 3);
      if (n < this.stage) {
        yield* wait(14);
        continue;
      }
      // Knocked itself over: now is the time.
      this.dazed = 120 - this.stage * 25;
      for (let i = 0; i < 20; i++) {
        this.x -= face * 1.3;
        this.y = floor - Math.sin((i / 20) * Math.PI) * 24 - i * 1.7;
        this.tilt = -face * (i / 20) * Math.PI;
        yield;
      }
      this.y = floor - 34;
      while (this.dazed > 14) {
        this.tilt = -face * (Math.PI + Math.sin(this.t / 5) * 0.09);
        this.legs += 0.3;
        yield;
      }
      for (let i = 0; i < 14; i++) {
        this.tilt = -face * Math.PI * (1 - i / 14);
        this.y = floor - 34 * (1 - i / 14) - Math.sin((i / 14) * Math.PI) * 10;
        yield;
      }
      this.tilt = 0;
      this.y = floor;
    }
  }

  /** Jumps to where he stands, and the ground shakes. */
  private *leap(a: Arena, times: number): Script {
    const { floor } = this.ring;
    for (let n = 0; n < times; n++) {
      this.turn(a);
      for (let i = 0; i < 22; i++) {
        this.squash = 1 - Math.min(0.32, i * 0.022);
        yield;
      }
      const from = this.x;
      const to = this.clamp(a.me.x + a.me.vx * 12);
      const last = 54 - this.stage * 8;
      this.warn('floor', to, floor, 58, 0, last);
      a.sound.bounce();
      for (let i = 1; i <= last; i++) {
        const u = i / last;
        this.x = from + (to - from) * u;
        this.y = floor - Math.sin(u * Math.PI) * 104;
        this.squash = 1.14;
        this.tilt = Math.sin(u * Math.PI * 2) * -0.16 * this.face;
        yield;
      }
      this.tilt = 0;
      this.y = floor;
      this.shock(this.x, 2.5 + this.stage * 0.6);
      yield* this.fall(a, 0);
      yield* wait(10);
    }
  }

  /** Lobs eggs; from each comes a little one. */
  private *lay(a: Arena): Script {
    if (a.crowd > 3) return yield* this.leap(a, 1);
    this.turn(a);
    const spots = [0, 1, 2].map((i) =>
      this.clamp(a.me.x + (i - 1) * 74 + (Math.random() - 0.5) * 20, 20)
    );
    for (const x of spots) this.warn('floor', x, this.ring.floor, 20, 0, 76);
    for (let i = 0; i < 30; i++) {
      this.tilt = -this.face * Math.min(0.24, i * 0.012);
      this.bite = Math.min(1, i / 12);
      if (i % 4 === 0)
        a.burst(this.x + this.face * 28, this.y - 22, 1, ['#b8d86a'], 1);
      yield;
    }
    for (const x of spots) {
      const y0 = this.y - 22;
      const last = 46;
      a.shoot(
        makeShot({
          look: 'egg',
          x: this.x + this.face * 26,
          y: y0,
          vx: (x - this.x - this.face * 26) / last,
          vy: (this.ring.floor - 6 - y0) / last - 0.09 * last,
          pull: 0.18,
          then: (ex) => {
            a.burst(ex, this.ring.floor - 4, 10, ['#b8d86a', '#e8f8a8'], 2);
            if (a.crowd < 4) a.spawn('walk', 'bug', ex, this.ring.floor);
          },
        })
      );
      a.sound.swing();
      this.tilt = this.face * 0.1;
      yield* wait(8);
    }
    this.tilt = this.bite = 0;
  }

  /** From above it comes across at the height of his head, or his knees. */
  private *sweep(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.lift(a);
    for (let n = 0; n < 2; n++) {
      const way = this.x < this.middle ? 1 : -1;
      this.face = way;
      const from = way > 0 ? left + 34 : right - 34;
      const y = floor - 1;
      this.warn('lane', this.middle, y, right - left, 36, 48, way);
      a.sound.warn();
      yield* this.glide(from, y - 60, 24);
      yield* this.glide(from, y, 24);
      a.sound.swing();
      for (let v = 3; way > 0 ? this.x < right - 34 : this.x > left + 34;) {
        v = Math.min(7.4, v + 0.3);
        this.x += way * v;
        this.tilt = way * 0.16;
        yield;
      }
      this.tilt = 0;
    }
    yield* this.down(a);
  }
  /** Flies along the roof and lets eggs fall. */
  private *bombs(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.lift(a);
    const way = this.x < this.middle ? 1 : -1;
    this.face = way;
    const drops = [0.12, 0.28, 0.44, 0.6, 0.76, 0.92].map(
      (u) => (way > 0 ? left : right) + way * u * (right - left)
    );
    // One gap to stand in, near him.
    const safe = drops.reduce((b, x) =>
      Math.abs(x - a.me.x) < Math.abs(b - a.me.x) ? x : b
    );
    const list = drops.filter((x) => x !== safe);
    for (const x of list) this.warn('column', x, floor, 24, 150, 60, 1);
    a.sound.warn();
    yield* this.glide(way > 0 ? left + 34 : right - 34, floor - 128, 46);
    while (list.length) {
      this.x += way * 5;
      if (way > 0 ? this.x > list[0] : this.x < list[0]) {
        const x = list.shift() as number;
        a.shoot(
          makeShot({
            look: 'ember',
            x,
            y: this.y - 4,
            vx: 0,
            vy: 1,
            pull: 0.26,
            then: () =>
              this.wave({ look: 'flame', x, y: floor, w: 20, h: 38, life: 60 }),
          })
        );
      }
      yield;
    }
    yield* this.down(a);
  }
  private *glide(x: number, y: number, ticks: number): Script {
    const from = { x: this.x, y: this.y };
    for (let i = 1; i <= ticks; i++) {
      const u = ease(i / ticks);
      this.x = from.x + (x - from.x) * u;
      this.y = from.y + (y - from.y) * u;
      this.tilt = ((x - from.x) / 900) * Math.sin(u * Math.PI);
      yield;
    }
  }
  private *lift(a: Arena): Script {
    for (let i = 0; i < 18; i++) {
      this.fly = i / 18;
      this.squash = 1 - Math.sin((i / 18) * Math.PI) * 0.2;
      if (i % 4 === 0) a.burst(this.x, this.ring.floor, 3, ['#d7dbe6'], 2.6);
      yield;
    }
    yield* this.glide(this.x, this.ring.floor - 110, 34);
  }
  private *down(a: Arena): Script {
    yield* this.glide(this.x, Math.min(this.y, this.ring.floor - 40), 16);
    this.warn('floor', this.x, this.ring.floor, 56, 0, 26);
    yield* wait(12);
    this.fly = 0;
    yield* this.fall(a, 1);
  }

  /** The case splits, and out come wings. */
  protected *change(a: Arena): Script {
    this.y = Math.min(this.y, this.ring.floor);
    const y = this.y;
    for (let i = 0; i < 40; i++) {
      this.tilt = Math.sin(i * 1.3) * 0.06;
      this.y = y + (this.ring.floor - y) * ease(i / 30);
      if (i % 8 === 0) {
        a.shake(8);
        a.sound.clink();
        a.burst(this.x, this.y - 22, 8, ['#ffb040', '#fff4b0', '#e0403c'], 3);
      }
      yield;
    }
    this.tilt = 0;
    a.sound.boom();
    a.burst(this.x, this.y - 20, 34, ['#ffb040', '#e0403c', '#741a2e'], 4.5);
    a.shake(20);
    for (let i = 0; i < 30; i++) {
      this.fly = ease(i / 24);
      this.y = this.ring.floor - ease(i / 30) * 46;
      yield;
    }
    yield* this.roar(a, 44);
    yield* this.down(a);
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    const { g } = p;
    g.scale(-this.face, 1);
    // Six legs in two sets that take turns.
    for (const back of [true, false])
      for (let i = 0; i < 3; i++) {
        const a = this.legs + i * 2.1 + (back ? Math.PI : 0);
        const x = -13 + i * 13 + (back ? 4 : 0);
        const up = this.fly > 0.5 ? 0 : Math.max(0, Math.cos(a)) * 4;
        const fx = x + (i - 1) * 6 + Math.sin(a) * 5;
        const hang = this.fly * 5;
        p.line(x, -9, x + (i - 1) * 6 - 2, -13 - up + hang, K, 5);
        p.line(x + (i - 1) * 6 - 2, -13 - up + hang, fx, -1 - up + hang, K, 4);
        const c = back ? '#38182c' : '#6a3048';
        p.line(x, -9, x + (i - 1) * 6 - 2, -13 - up + hang, c, 3);
        p.line(x + (i - 1) * 6 - 2, -13 - up + hang, fx, -1 - up + hang, c, 2);
      }
    if (this.fly > 0) {
      const beat = Math.sin(t * 70);
      for (const [turn, size] of [
        [-0.5, 1],
        [-0.15, 0.85],
      ])
        wing(p, 2, -26, turn - beat * 0.42 * this.fly, size * this.fly);
    }
    shell(p, 5, -4, -this.fly * 0.1);
    if (this.stage || this.state === 'shift') cracks(p, 5, -4, -this.fly * 0.1);
    head(p, -18, -14, Math.sin(t * 4) * 0.05 - this.bite * 0.12);
    for (const way of [-1, 1])
      jaw(p, -26, -10 + way, (way * (0.15 + this.bite * 0.7)) / 1.2, 1, way);
    // Eyes narrow when it means it.
    const mad = this.state === 'fight' && !this.dazed;
    for (const x of [-29, -20]) {
      p.disc(x, -19, 4, K);
      if (this.dazed) {
        p.line(x - 2, -21, x + 2, -17, '#fff4dc');
        p.line(x + 2, -21, x - 2, -17, '#fff4dc');
        continue;
      }
      p.disc(x, -19, 3, this.stage ? '#ff5a3a' : '#ffe08a');
      p.rect(x - 2, -19, 2, 2, K);
      if (mad) p.rect(x - 4, -23, 8, 3, '#4a2038');
    }
  }
}

// --- The memory leak ---------------------------------------------------------

export class Leak extends Boss {
  readonly name = 'the memory leak';
  readonly line = 'Grows a little every time you look away';
  readonly max = 64;
  readonly stages = 3;
  /** Grows until somebody hits it. */
  private size = 1;
  private wobble = 0;
  private flat = 0;
  /** Where the other half is, while it is in two. */
  private twin = 0;

  protected body() {
    return {
      w: 54 * this.size * (1 + this.flat * 1.1),
      h: 42 * this.size * (1 - this.flat * 0.62),
    };
  }
  protected override wound(power: number, a: Arena) {
    super.wound(power, a);
    this.size = Math.max(0.8, this.size - 0.07);
    this.wobble = 1;
    a.burst(this.x, this.y - 20, 7, ['#4ac8e8', '#a8f0ff', '#1c7898'], 2.6);
  }
  protected override reached(x: number, y: number, r: number) {
    if (super.reached(x, y, r)) return true;
    if (!this.twin) return false;
    const home = this.x;
    this.x = 2 * this.middle - home;
    const hit = super.reached(x, y, r);
    this.x = home;
    return hit;
  }
  override touches(x: number, y: number) {
    const at = super.touches(x, y);
    if (at !== undefined || !this.twin) return at;
    const home = this.x;
    this.x = 2 * this.middle - home;
    const other = super.touches(x, y);
    this.x = home;
    return other;
  }
  protected place() {
    this.x = this.ring.right - 100;
    this.y = this.ring.floor;
    this.size = 0.05;
    this.flat = this.twin = 0;
  }

  protected *entrance(a: Arena): Script {
    // Drips from the roof until there is enough of it.
    for (let i = 0; i < 7; i++) {
      a.shoot(
        makeShot({
          look: 'drop',
          x: this.x + (Math.random() - 0.5) * 30,
          y: this.ring.top + 8,
          vx: 0,
          vy: 1,
          pull: 0.3,
        })
      );
      yield* wait(8);
      this.size = 0.1 + i * 0.14;
      this.wobble = 1;
      a.sound.bounce();
    }
    this.size = 1;
    a.sound.roar();
    a.shake(18);
    yield* wait(36);
  }

  override step(a: Arena) {
    if (this.state === 'fight' && !this.dazed)
      this.size = Math.min(1.35, this.size + 0.0006);
    this.wobble *= 0.93;
    return super.step(a);
  }

  protected moves(a: Arena) {
    const list = [() => this.hops(a), () => this.rain(a), () => this.slide(a)];
    if (this.stage >= 1)
      list.push(
        () => this.split(a),
        () => this.split(a)
      );
    if (this.stage >= 2)
      list.push(
        () => this.flood(a),
        () => this.flood(a)
      );
    return list;
  }

  private *hop(a: Arena, to: number, high: number, last: number): Script {
    const { floor } = this.ring;
    for (let i = 0; i < 16; i++) {
      this.squash = 1 - i * 0.022;
      yield;
    }
    const from = this.x;
    const wide = this.body().w + 6;
    this.warn('floor', to, floor, wide, 0, last);
    if (this.twin)
      this.warn('floor', 2 * this.middle - to, floor, wide, 0, last);
    for (let i = 1; i <= last; i++) {
      const u = i / last;
      this.x = from + (to - from) * u;
      this.y = floor - Math.sin(u * Math.PI) * high;
      this.squash = 1 + Math.abs(Math.cos(u * Math.PI)) * 0.26;
      yield;
    }
    this.y = floor;
    this.wobble = 1;
    a.sound.boom();
    a.shake(12);
    for (const x of this.twin ? [this.x, 2 * this.middle - this.x] : [this.x]) {
      a.burst(x, floor, 16, ['#4ac8e8', '#a8f0ff'], 3);
      for (const way of [-1, 1])
        a.shoot(
          makeShot({
            look: 'drop',
            x: x + way * 20,
            y: floor - 12,
            vx: way * (1.6 + Math.random()),
            vy: -3.8,
            pull: 0.2,
          })
        );
    }
    for (let i = 0; i < 14; i++) {
      this.squash = 1 - Math.sin((i / 14) * Math.PI) * 0.4;
      yield;
    }
    this.squash = 1;
  }
  private *hops(a: Arena): Script {
    for (let i = 0; i < 3 + this.stage; i++) {
      const way = Math.max(-150, Math.min(150, a.me.x - this.x));
      yield* this.hop(a, this.clamp(this.x + way), 80, 44 - this.stage * 5);
    }
    this.dazed = 60;
    yield* wait(60);
  }

  /** The roof gives way, except in one place that wanders. */
  private *rain(a: Arena): Script {
    const { left, right, floor, top } = this.ring;
    const columns = 9;
    const wide = (right - left) / columns;
    let gap = Math.floor(((a.me.x - left) / (right - left)) * columns);
    for (let i = 0; i < 20; i++) {
      this.squash = 1 + Math.sin(i / 2) * 0.1;
      yield;
    }
    for (let n = 0; n < 3 + this.stage; n++) {
      gap = Math.max(
        1,
        Math.min(columns - 2, gap + (Math.random() < 0.5 ? -1 : 1))
      );
      const last = 52 - this.stage * 8;
      const list = Array.from({ length: columns }, (_, i) => i).filter(
        (i) => i !== gap && (this.stage > 1 || i !== gap + 1)
      );
      for (const i of list)
        this.warn(
          'column',
          left + (i + 0.5) * wide,
          floor,
          wide - 8,
          190,
          last,
          1
        );
      a.sound.warn();
      yield* wait(last);
      for (const i of list)
        for (const dx of [-14, 0, 14])
          a.shoot(
            makeShot({
              look: 'drop',
              x: left + (i + 0.5) * wide + dx,
              y: top + 6 - Math.random() * 14,
              vx: 0,
              vy: 5,
              pull: 0.3,
            })
          );
      yield* wait(20);
    }
  }

  /** Lies down flat, and comes along the floor. */
  private *slide(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n < 1 + this.stage; n++) {
      const way = a.me.x > this.x ? 1 : -1;
      const far = way > 0 ? right - this.x : this.x - left;
      this.warn('lane', this.x + (way * far) / 2, floor, far, 18, 44, way);
      a.sound.warn();
      for (let i = 0; i < 44; i++) {
        this.flat = ease(i / 40);
        yield;
      }
      for (let v = 1, i = 0; ; i++) {
        v = Math.min(5.4, v + 0.22);
        this.x += way * v;
        if (i % 13 === 0)
          this.wave({
            look: 'puddle',
            x: this.x,
            y: floor,
            w: 24,
            h: 6,
            life: 110,
          });
        if (way > 0 ? this.x > right - 56 : this.x < left + 56) break;
        yield;
      }
      this.wobble = 1;
      a.shake(8);
      for (let i = 0; i < 20; i++) {
        this.flat = 1 - ease(i / 20);
        yield;
      }
      this.flat = 0;
    }
    this.dazed = 50;
    yield* wait(50);
  }

  /** Two halves that mirror each other. */
  private *split(a: Arena): Script {
    yield* this.gather(this.middle);
    const size = this.size;
    this.twin = 0.001;
    a.sound.bounce();
    for (let i = 0; i < 26; i++) {
      this.twin = i / 26;
      this.size = size * (1 - 0.3 * ease(i / 20));
      this.x = this.middle - ease(i / 26) * 120;
      yield;
    }
    this.twin = 1;
    for (const off of [60, 190, 90, 210].slice(0, 2 + this.stage))
      yield* this.hop(a, this.middle - off, 90, 46 - this.stage * 5);
    // Both halves run into each other, and see stars.
    this.warn('floor', this.middle, this.ring.floor, 80, 0, 40);
    yield* wait(24);
    const from = this.x;
    for (let i = 0; i < 16; i++) {
      this.x = from + (this.middle - from) * (i / 16) ** 2;
      yield;
    }
    this.x = this.middle;
    this.twin = 0;
    this.size = size;
    this.wobble = 1.6;
    a.shake(14);
    a.sound.boom();
    this.dazed = 80;
    yield* wait(80);
  }
  private *gather(x: number): Script {
    const from = this.x;
    const last = 30 + Math.abs(x - from) / 5;
    const { floor } = this.ring;
    if (Math.abs(x - from) > 40)
      this.warn(
        'lane',
        (x + from) / 2,
        floor,
        Math.abs(x - from) + 50,
        36,
        last,
        Math.sign(x - from)
      );
    for (let i = 1; i <= last; i++) {
      // Leans back first, then goes.
      this.x = from + (x - from) * ease((i / last - 0.35) / 0.65);
      this.squash = 1 - Math.sin((i / last) * Math.PI) * 0.25;
      yield;
    }
    this.squash = 1;
  }

  /** Out of memory: the floor is no place to be. */
  private *flood(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.gather(this.middle);
    this.warn('floor', this.middle, floor, right - left - 4, 0, 100);
    for (const x of [left + 152, right - 152])
      this.warn('safe', x, floor - 48, 0, 0, 150);
    a.sound.roar();
    for (let i = 0; i < 100; i++) {
      this.squash = 1 + Math.sin(i / 3) * 0.08;
      this.wobble = 0.8;
      if (i % 10 === 0) a.shake(5);
      yield;
    }
    this.wave({
      look: 'flood',
      x: this.middle,
      y: floor,
      w: right - left,
      h: 30,
      life: 250,
    });
    for (let i = 0; i < 230; i++) {
      this.y = floor - ease(Math.min(1, i / 40, (230 - i) / 40)) * 26;
      if (i > 50 && i % 34 === 0 && i < 200) {
        const y = this.y - 34;
        const far = Math.hypot(a.me.x - this.x, a.me.y - 8 - y) || 1;
        this.squash = 0.8;
        a.sound.swing();
        a.shoot(
          makeShot({
            look: 'drop',
            r: 6,
            x: this.x,
            y,
            vx: ((a.me.x - this.x) / far) * 2.6,
            vy: ((a.me.y - 8 - y) / far) * 2.6,
          })
        );
      }
      this.squash += (1 - this.squash) * 0.12;
      yield;
    }
    this.y = floor;
    this.squash = 1;
    this.dazed = 90;
    yield* wait(90);
  }

  protected *change(a: Arena): Script {
    const y = this.y;
    this.twin = 0;
    for (let i = 0; i < 60; i++) {
      this.y = y + (this.ring.floor - y) * ease(i / 20);
      this.flat *= 0.9;
      this.squash = 1 + Math.sin(i * 0.8) * 0.18;
      this.size = Math.max(0.6, this.size - 0.01);
      if (i % 9 === 0) {
        a.burst(this.x, this.y - 24, 9, ['#4ac8e8', '#e8584a', '#a8f0ff'], 3.4);
        a.sound.bounce();
      }
      yield;
    }
    a.sound.roar();
    a.shake(26);
    for (let i = 0; i < 34; i++) {
      this.size = 0.6 + ease(i / 24) * (0.55 + this.stage * 0.08);
      this.squash = 1 + Math.sin(i * 0.6) * 0.12;
      yield;
    }
    this.squash = 1;
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    this.blob(p, t, 0);
    if (!this.twin) return;
    p.g.save();
    p.g.translate(p.snap((this.middle - this.x) * 2), 0);
    this.blob(p, t, 9);
    p.g.restore();
  }
  private blob(p: Pen, t: number, seed: number) {
    const { w, h } = this.body();
    const half = Math.round(w / 2);
    const [dark, mid, light, shine] = [
      ['#14607c', '#2a9cc0', '#6adcf4', '#e0fcff'],
      ['#3a3a8c', '#6a5ac8', '#a898f4', '#f0ecff'],
      ['#7a1c4c', '#c83a74', '#ff8ab0', '#ffe8f0'],
    ][this.stage];
    const top = (i: number) => {
      const u = i / half;
      const wave =
        Math.sin(u * 7 + t * 5 + seed) * (1.2 + this.wobble * 5) +
        Math.sin(u * 11 - t * 7) * this.wobble * 3;
      return Math.max(3, h * (1 - Math.abs(u) ** 2.6) ** 0.62 + wave);
    };
    for (let i = -half; i < half; i++) {
      const high = Math.round(top(i));
      p.rect(i, -high - 1, 1, high + 1, K);
    }
    for (let i = -half + 1; i < half - 1; i++) {
      const high = Math.round(top(i));
      const u = i / half;
      p.rect(i, -high, 1, high, dark);
      p.rect(i, -high, 1, Math.max(1, high - 4 - Math.max(0, u) * 9), mid);
      p.rect(i, -high, 1, u < 0.15 ? 3 : 1, light);
    }
    // Things it never gave back float around in it.
    for (let i = 0; i < 9; i++) {
      const a = t * (0.4 + hash(i, 1) * 0.5) + i * 2.4;
      const x = Math.cos(a) * half * 0.62;
      const y = -h * (0.2 + (0.5 + 0.5 * Math.sin(a * 1.3)) * 0.34);
      p.round(x - 4, y - 3, 8, 6, 1, dark);
      p.rect(x - 3, y - 2, 6, 4, i % 3 ? light : '#ffd23d');
      p.rect(x - 2, y - 1, 1, 2, dark);
      p.rect(x + 1, y - 1, 1, 2, dark);
    }
    p.round(-half * 0.6, -h * 0.84, half * 0.36, 3, 1, shine);
    p.rect(-half * 0.68, -h * 0.72, 3, 3, shine);
    // A face that gets out of hand.
    const ey = -h * 0.55 - (this.stage ? 2 : 0);
    for (const way of [-1, 1]) {
      const x = way * Math.min(13, half * 0.36);
      p.ellipse(x, ey, 6, 7, K);
      p.ellipse(x, ey, 5, 6, '#ffffff');
      if (this.dazed) {
        p.line(x - 2, ey - 2, x + 2, ey + 2, K, 2);
        p.line(x + 2, ey - 2, x - 2, ey + 2, K, 2);
      } else p.disc(x + this.look * 2, ey + 1, 2.6, K);
      if (this.stage)
        p.line(x - 6, ey - 5 - way * -3, x + 6, ey - 5 + way * -3, K, 3);
    }
    const open = 4 + this.stage * 3 + Math.sin(t * 6) * 1.5;
    p.ellipse(0, ey + 14, 9, open + 1, K);
    p.ellipse(0, ey + 15, 7, Math.max(1, open - 1), '#8a1c3c');
    for (const x of [-5, -1, 3]) p.rect(x, ey + 14 - open, 3, 3, '#ffffff');
  }
  private get look() {
    return this.face;
  }
  override lights() {
    return super.lights().map((l) => ({ ...l, color: '#8ae8ff', r: 110 }));
  }
}

// --- The daemon --------------------------------------------------------------

const cloak = art(40, 44, 20, 42, (p) => {
  for (let y = 0; y < 42; y++) {
    const v = y / 41;
    const half = Math.round(7 + v ** 0.8 * 11);
    const rag = y > 32 ? (y - 32) * 0.9 : 0;
    for (let x = -half - 1; x <= half; x++) {
      const cut = Math.abs(((x + 40) % 8) - 4) * 2.2;
      if (rag > cut + 3) continue;
      const edge = x === -half - 1 || x === half || rag > cut + 1.6 || y === 0;
      const fold = Math.sin(x * 0.8 + y * 0.05);
      p.rect(
        20 + x,
        y,
        1,
        1,
        edge ? K : fold > 0.5 ? '#6a2a7c' : fold > -0.5 ? '#4a1c62' : '#321048'
      );
    }
  }
  p.round(9, 1, 22, 6, 3, K);
  p.round(10, 2, 20, 4, 2, '#c8862c');
  p.rect(12, 2, 14, 1, '#ffd878');
  p.disc(20, 5, 3, K);
  p.disc(20, 5, 2, '#ff5a4a');
});
const face = art(34, 30, 17, 27, (p) => {
  // Horns, then the skull between them.
  for (const way of [-1, 1])
    for (let k = 0; k < 13; k++) {
      const x = 17 + way * (8 + Math.sin(k / 8) * 6);
      p.disc(x, 12 - k, 4 - k * 0.24, K);
      p.disc(
        x,
        12 - k,
        Math.max(0.6, 3 - k * 0.24),
        k % 3 ? '#e0c89a' : '#a88a5c'
      );
    }
  p.round(6, 8, 22, 18, 8, K);
  p.round(7, 9, 20, 16, 7, '#8a1c34');
  p.round(7, 9, 17, 14, 7, '#c8303c');
  p.round(10, 10, 9, 3, 1, '#ff7a6a');
  p.round(12, 22, 10, 8, 3, K);
  p.round(13, 22, 8, 6, 2, '#8a1c34');
  p.rect(16, 26, 2, 3, '#5c0f24');
});
const trident = art(15, 54, 7.5, 34, (p) => {
  p.rect(6, 8, 4, 46, K);
  p.rect(7, 9, 2, 44, '#8a5a34');
  p.rect(7, 9, 1, 44, '#d09a5a');
  p.round(0, 0, 15, 15, 3, K);
  p.rect(1, 9, 13, 3, '#d7dbe6');
  for (const x of [1, 6, 11]) {
    p.rect(x, 1, 3, 9, '#d7dbe6');
    p.rect(x, 1, 1, 9, '#ffffff');
  }
  p.g.clearRect(4, 0, 1, 7);
  p.g.clearRect(10, 0, 1, 7);
});

export class Daemon extends Boss {
  readonly name = 'the daemon';
  readonly line = 'Runs in the background, and holds a grudge';
  readonly max = 66;
  readonly stages = 3;
  /** 0 is smoke, 1 is all there. */
  private here = 1;
  private arm = 0;
  private aim = 0;
  private charge = 0;
  /** Children it forked: they copy it, one hit and they are gone. */
  private forks: { x: number; y: number; t: number }[] = [];

  protected body() {
    return { w: 30, h: 58 };
  }
  protected place() {
    this.x = this.middle;
    this.y = this.ring.floor - 40;
    this.here = 0;
    this.forks = [];
    this.arm = this.charge = 0;
  }
  protected override reached(x: number, y: number, r: number) {
    if (this.here < 0.6) return false;
    const hit = this.forks.findIndex(
      (f) => Math.abs(f.x - x) < 15 + r && y > f.y - 58 && y < f.y + r
    );
    if (hit >= 0) {
      this.gone.push(this.forks[hit]);
      this.forks.splice(hit, 1);
    }
    return super.reached(x, y, r);
  }
  private gone: { x: number; y: number }[] = [];
  override touches(x: number, y: number) {
    if (this.here < 0.8) {
      const { x: home } = this;
      this.x = -1e4;
      const at = super.touches(x, y);
      this.x = home;
      return at;
    }
    return super.touches(x, y);
  }
  protected override rest() {
    return 34 - this.stage * 13;
  }
  override step(a: Arena) {
    for (const { x, y } of this.gone.splice(0)) {
      a.burst(x, y - 26, 22, ['#6a2a7c', '#321048', '#d8d0ec'], 2.4);
      a.sound.stomp();
    }
    if (this.state === 'fight' && !this.dazed && this.here > 0.9)
      this.face = Math.sign(a.me.x - this.x) || 1;
    return super.step(a);
  }

  protected *entrance(a: Arena): Script {
    a.sound.warn();
    // Five candles' worth of fire, then the smoke takes shape.
    for (let i = 0; i < 5; i++) {
      this.wave({
        look: 'flame',
        x: this.middle + (i - 2) * 46,
        y: this.ring.floor,
        w: 14,
        h: 34,
        life: 110 - i * 8,
      });
      yield* wait(9);
    }
    yield* this.appear(a, 40);
    a.sound.roar();
    a.shake(20);
    for (let i = 0; i < 44; i++) {
      this.arm = Math.min(1, i / 12);
      this.charge = i / 44;
      yield;
    }
    this.arm = this.charge = 0;
  }
  private *appear(a: Arena, ticks: number): Script {
    for (let i = 1; i <= ticks; i++) {
      this.here = i / ticks;
      if (i % 3 === 0)
        a.burst(this.x, this.y - 26, 2, ['#6a2a7c', '#8a4a9c', '#321048'], 1.6);
      yield;
    }
  }
  private *vanish(a: Arena): Script {
    a.burst(this.x, this.y - 26, 16, ['#6a2a7c', '#8a4a9c', '#321048'], 2.4);
    a.sound.swing();
    for (let i = 1; i <= 12; i++) {
      this.here = 1 - i / 12;
      yield;
    }
  }
  private *move(a: Arena, x: number, y: number, ticks = 18): Script {
    yield* this.vanish(a);
    this.x = this.clamp(x, 30);
    this.y = y;
    yield* this.appear(a, ticks);
  }

  protected moves(a: Arena) {
    const list = [
      () => this.fan(a),
      () => this.pillars(a),
      () => this.slashes(a),
      () => this.dash(a),
    ];
    if (this.stage >= 1)
      list.push(
        () => this.fork(a),
        () => this.fork(a),
        () => this.skulls(a)
      );
    if (this.stage >= 2)
      list.push(
        () => this.inferno(a),
        () => this.inferno(a)
      );
    return list;
  }

  /** Throws a handful of forks where he is. */
  private *fan(a: Arena): Script {
    const { floor, left, right } = this.ring;
    const x = a.me.x > this.middle ? left + 70 : right - 70;
    yield* this.move(a, x, floor - 62);
    for (let n = 0; n < 2 + this.stage; n++) {
      const last = 38 - this.stage * 6;
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.arm = Math.min(1, i / 10);
        this.charge = i / last;
        // The line it throws along stops moving a moment before.
        if (i < last - 12)
          this.aim = Math.atan2(a.me.y - 8 - (this.y - 40), a.me.x - this.x);
        yield;
      }
      const count = 3 + this.stage + (n % 2);
      for (let k = 0; k < count; k++) {
        const way = this.aim + (k - (count - 1) / 2) * 0.24;
        a.shoot(
          makeShot({
            look: 'fork',
            x: this.x + Math.cos(way) * 14,
            y: this.y - 40 + Math.sin(way) * 14,
            vx: Math.cos(way) * 4.2,
            vy: Math.sin(way) * 4.2,
          })
        );
      }
      a.sound.swing();
      this.arm = -0.4;
      this.charge = 0;
      yield* wait(14);
    }
    this.arm = 0;
  }

  /** Fire comes out of the floor, in a row or every other place. */
  private *pillars(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.move(a, this.middle, floor - 70);
    const wide = (right - left) / 12;
    const flare = (i: number, life = 50) => {
      const x = left + (i + 0.5) * wide;
      this.wave({ look: 'flame', x, y: floor, w: 26, h: 74, life });
    };
    for (let n = 0; n < 2 + this.stage; n++) {
      this.arm = 1;
      const last = 46 - this.stage * 7;
      a.sound.warn();
      for (let i = n % 2; i < 12; i += 2)
        this.warn('column', left + (i + 0.5) * wide, floor, 30, 80, last);
      for (let i = 0; i < last; i++) {
        this.charge = i / last;
        yield;
      }
      this.arm = -0.3;
      this.charge = 0;
      a.sound.boom();
      a.shake(9);
      for (let i = n % 2; i < 12; i += 2) flare(i, 42);
      yield* wait(34);
    }
    if (this.stage) {
      // And once more as a row that chases him from one end to the other.
      const way = a.me.x > this.middle ? -1 : 1;
      for (let i = 0; i < 12; i++) {
        const k = way > 0 ? i : 11 - i;
        this.warn('column', left + (k + 0.5) * wide, floor, 30, 80, 34 + i * 7);
      }
      yield* wait(34);
      for (let i = 0; i < 12; i++) {
        flare(way > 0 ? i : 11 - i, 26);
        a.sound.stomp();
        yield* wait(7);
      }
    }
    this.arm = 0;
  }

  /** Is gone, and then right behind him. */
  private *slashes(a: Arena): Script {
    const { floor } = this.ring;
    for (let n = 0; n < 2 + this.stage; n++) {
      yield* this.vanish(a);
      const side = Math.random() < 0.5 ? -1 : 1;
      this.x = this.clamp(a.me.x + side * 34, 26);
      this.y = floor;
      this.face = Math.sign(a.me.x - this.x) || 1;
      const { face } = this;
      const last = 32 - this.stage * 4;
      this.warn('floor', this.x + face * 24, floor, 66, 0, last);
      a.sound.warn();
      for (let i = 1; i <= last; i++) {
        this.here = Math.min(1, i / 14);
        this.arm = Math.min(1, i / 12) * 1.3;
        this.charge = i / last;
        this.face = face;
        yield;
      }
      a.sound.swing();
      this.charge = 0;
      this.wave({
        look: 'slash',
        x: this.x + face * 24,
        y: floor,
        w: 62,
        h: 44,
        vx: face * 0.001,
        life: 14,
      });
      for (let i = 0; i < 14; i++) {
        this.arm = 1.3 - (i / 14) * 2;
        this.face = face;
        yield;
      }
      yield* wait(8);
    }
    this.arm = 0;
    this.dazed = 56 - this.stage * 8;
    yield* wait(this.dazed);
  }

  /** Along the ground, over it, along the ground: roll, jump, or do both. */
  private *dash(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n < 2 + this.stage; n++) {
      const way = a.me.x > this.middle ? 1 : -1;
      const low = n % 2 === 0;
      yield* this.move(
        a,
        way > 0 ? left + 24 : right - 24,
        floor - (low ? 0 : 20),
        10
      );
      const last = 34 - this.stage * 5;
      this.warn('lane', this.middle, this.y, right - left, 50, last, way);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.tilt = -way * 0.24 * Math.min(1, i / 12);
        this.charge = i / last;
        yield;
      }
      this.tilt = way * 0.35;
      a.sound.swing();
      for (let v = 5; way > 0 ? this.x < right - 24 : this.x > left + 24;) {
        v = Math.min(9, v + 0.4);
        this.x += way * v;
        if (this.stage && this.t % 6 === 0)
          this.wave({
            look: 'flame',
            x: this.x,
            y: floor,
            w: 14,
            h: 24,
            life: 50,
          });
        yield;
      }
      this.charge = this.tilt = 0;
    }
    this.dazed = 60 - this.stage * 10;
    yield* wait(this.dazed);
  }

  /** Now there are three. Only one of them has fire in its eyes. */
  private *fork(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.vanish(a);
    const spots = [left + 90, this.middle, right - 90];
    const own = Math.floor(Math.random() * 3);
    this.x = spots[own];
    this.y = floor - 46;
    this.forks = spots
      .filter((_, i) => i !== own)
      .map((x) => ({ x, y: this.y, t: 0 }));
    yield* this.appear(a, 24);
    for (let n = 0; n < 3; n++) {
      a.sound.warn();
      for (let i = 0; i < 40 - this.stage * 5; i++) {
        this.arm = Math.min(1, i / 10);
        this.charge = i / 40;
        this.aim = Math.atan2(a.me.y - 8 - (this.y - 40), a.me.x - this.x);
        yield;
      }
      for (const from of [this, ...this.forks]) {
        const way = Math.atan2(a.me.y - 8 - (from.y - 40), a.me.x - from.x);
        for (const off of this.stage > 1 ? [-0.18, 0.18] : [0])
          a.shoot(
            makeShot({
              look: 'fork',
              x: from.x,
              y: from.y - 40,
              vx: Math.cos(way + off) * 3.6,
              vy: Math.sin(way + off) * 3.6,
            })
          );
      }
      a.sound.swing();
      this.arm = -0.4;
      this.charge = 0;
      yield* wait(18);
    }
    this.arm = 0;
    for (const f of this.forks) this.gone.push(f);
    this.forks = [];
  }

  /** Slow ones that follow him; hitting them sends them back. */
  private *skulls(a: Arena): Script {
    yield* this.move(a, this.middle, this.ring.floor - 80);
    for (let n = 0; n < 2 + this.stage; n++) {
      for (let i = 0; i < 26; i++) {
        this.arm = 1;
        this.charge = i / 26;
        yield;
      }
      a.shoot(
        makeShot({
          look: 'skull',
          x: this.x + this.face * 12,
          y: this.y - 64,
          vx: this.face * 1.7,
          vy: -0.6,
          seek: 0.045,
          life: 330,
          r: 7,
          power: 3,
        })
      );
      a.sound.swing();
      this.charge = 0;
      this.arm = -0.2;
      yield* wait(30);
    }
    this.arm = 0;
    yield* wait(50);
  }

  /** Everything at once, and nothing at all to stand on for long. */
  private *inferno(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.move(a, this.middle, floor - 92);
    a.sound.roar();
    a.shake(20);
    const wide = (right - left) / 10;
    let gap = Math.floor((a.me.x - left) / wide);
    for (let n = 0; n < 5; n++) {
      gap = Math.max(0, Math.min(9, gap + (Math.random() < 0.5 ? -1 : 1)));
      if (gap < 1) gap = 1;
      if (gap > 8) gap = 8;
      const last = 52 - n * 3;
      this.arm = 1;
      a.sound.warn();
      for (let i = 0; i < 10; i++)
        if (i !== gap)
          this.warn(
            'column',
            left + (i + 0.5) * wide,
            floor,
            wide - 8,
            90,
            last
          );
      for (let i = 0; i < last; i++) {
        this.charge = i / last;
        yield;
      }
      this.charge = 0;
      this.arm = -0.3;
      a.sound.boom();
      a.shake(12);
      for (let i = 0; i < 10; i++)
        if (i !== gap)
          this.wave({
            look: 'flame',
            x: left + (i + 0.5) * wide,
            y: floor,
            w: wide - 10,
            h: 84,
            life: 34,
          });
      yield* wait(26);
    }
    // Burnt out: comes down, and has to catch its breath.
    this.arm = 0;
    this.dazed = 130;
    const y = this.y;
    for (let i = 0; i < 130; i++) {
      this.y = y + (floor - y) * Math.min(1, (i / 26) ** 2);
      yield;
    }
  }

  protected *change(a: Arena): Script {
    this.forks = [];
    this.tilt = 0;
    this.here = 1;
    const y = this.y;
    for (let i = 0; i < 50; i++) {
      this.x += Math.sin(i * 1.4) * 1.6;
      this.y = y + (this.ring.floor - 60 - y) * ease(i / 40);
      this.charge = i / 50;
      this.arm = i / 50;
      if (i % 6 === 0)
        a.burst(this.x, this.y - 30, 6, ['#ffc070', '#e8503c', '#6a2a7c'], 3);
      if (i % 12 === 0) a.shake(8);
      yield;
    }
    a.sound.roar();
    a.sound.boom();
    a.shake(30);
    // A ring of fire that goes out from it.
    for (let k = 0; k < 16; k++) {
      const way = (k / 16) * Math.PI * 2;
      a.burst(
        this.x + Math.cos(way) * 26,
        this.y - 30 + Math.sin(way) * 26,
        3,
        ['#ffc93d', '#f07f2e', '#fff4b0'],
        3.4
      );
    }
    yield* wait(44);
    this.arm = this.charge = 0;
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    const { g } = p;
    for (const f of this.forks) {
      f.t++;
      g.save();
      g.globalAlpha = Math.min(0.85, f.t / 20);
      g.translate(p.snap(f.x - this.x), p.snap(f.y - this.y));
      this.shape(p, t + f.x, false);
      g.restore();
    }
    if (this.here <= 0) return;
    g.globalAlpha = this.here;
    this.shape(p, t, true);
    g.globalAlpha = 1;
  }

  private shape(p: Pen, t: number, real: boolean) {
    const { g, charge, face: way } = this.view(p);
    const bob = Math.sin(t * 2.6) * 2.5;
    g.scale(way, 1);
    // Fire in its wake from the second stage on.
    if (this.stage && real) {
      fire(p, 0, 4 + bob, 13, 20, t, 1);
      fire(p, -9, 2 + bob, 6, 14, t, 4);
      fire(p, 9, 2 + bob, 6, 14, t, 7);
    }
    cloak(p, 0, bob, Math.sin(t * 2) * 0.05, 1, 1 + Math.sin(t * 3) * 0.03);
    // The arm behind holds a flame, the other one the trident.
    const swing = this.arm;
    p.line(-9, -34 + bob, -17, -28 + bob - swing * 12, K, 6);
    p.line(-9, -34 + bob, -17, -28 + bob - swing * 12, '#a8283a', 4);
    fire(p, -18, -29 + bob - swing * 12, 4 + charge * 3, 9 + charge * 14, t, 2);
    face(p, 1, -37 + bob, Math.sin(t * 2.2) * 0.04);
    const eyes = this.dazed ? '#8a8090' : real ? '#fff4b0' : '#c86a6a';
    for (const x of [-4, 6]) {
      p.rect(x - 1, -48 + bob, 6, 4, K);
      p.rect(x, -47 + bob, 4, 2, eyes);
      if (real && !this.dazed) {
        p.rect(x + 1, -49 + bob, 2, 1, '#ffc93d');
        p.rect(x + 1, -51 + bob - ((t * 9) % 2), 1, 2, '#f07f2e');
      }
    }
    p.rect(-3, -42 + bob, 9, 3, K);
    for (const x of [-2, 1, 4]) p.rect(x, -42 + bob, 1, 2, '#fff4dc');
    const hx = 13 + swing * 3;
    const hy = -27 + bob - swing * 15;
    p.line(9, -34 + bob, hx, hy, K, 6);
    p.line(9, -34 + bob, hx, hy, '#c8303c', 4);
    trident(p, hx, hy, 0.12 + swing * 0.75);
    if (charge > 0) {
      g.save();
      g.globalAlpha = charge * 0.7;
      p.disc(
        hx + 14 + swing * 6,
        hy - 24 + swing * 8,
        3 + charge * 6,
        '#ffc070'
      );
      g.globalAlpha = charge;
      p.disc(
        hx + 14 + swing * 6,
        hy - 24 + swing * 8,
        1 + charge * 3,
        '#ffffff'
      );
      g.restore();
    }
  }
  private view(p: Pen) {
    return { g: p.g, charge: this.charge, face: this.face };
  }
  override lights() {
    if (this.here < 0.3) return super.lights().slice(1);
    return super
      .lights()
      .map((l, i) => (i ? l : { ...l, color: '#ff9a5a', r: 130 }));
  }
}

// --- The merge conflict ------------------------------------------------------

/**
 * Two halves that cannot be hurt: they have to be led into running into each
 * other. `x` is the middle between them.
 */
export class Conflict extends Boss {
  readonly name = 'the merge conflict';
  readonly line = 'Both sides are sure that they are right';
  readonly max = 6;
  readonly stages = 3;
  override readonly tough = true;
  halves = [
    { x: 0, y: 0, side: -1, kick: 0 },
    { x: 0, y: 0, side: 1, kick: 0 },
  ];
  private mad = 0;

  protected body() {
    return { w: 0, h: 34 };
  }
  protected place() {
    const { left, right, top } = this.ring;
    this.halves = [
      { x: left + 60, y: top - 20, side: -1, kick: 0 },
      { x: right - 60, y: top - 20, side: 1, kick: 0 },
    ];
    this.x = this.middle;
    this.mad = 0;
  }
  protected override rest() {
    return 20 - this.stage * 7;
  }
  protected override reached(x: number, y: number, r: number) {
    if (this.state === 'asleep' || this.state === 'done') return false;
    return this.halves.some(
      (h) => Math.abs(h.x - x) < 16 + r && y > h.y - 36 - r && y < h.y + r
    );
  }
  override touches(x: number, y: number) {
    if (this.state !== 'fight') return;
    const wave = super.touches(1e6 * 0 + x, y);
    if (wave !== undefined && wave !== this.x) return wave;
    if (this.dazed) return;
    return this.halves.find(
      (h) => Math.abs(h.x - x) < 17 && y > h.y - 32 && y - 14 < h.y
    )?.x;
  }
  /** Moves both, one tick, towards two places. */
  private drift(to: [number, number][], rate: number) {
    this.halves.forEach((h, i) => {
      h.x += (to[i][0] - h.x) * rate;
      h.y += (to[i][1] - h.y) * rate;
    });
    this.y = this.halves[0].y;
  }

  protected *entrance(a: Arena): Script {
    const { floor } = this.ring;
    for (let i = 0; i < 60; i++) {
      this.drift(
        [
          [this.middle - 90, floor - 24],
          [this.middle + 90, floor - 24],
        ],
        0.07
      );
      yield;
    }
    a.sound.roar();
    a.shake(18);
    for (let i = 0; i < 50; i++) {
      this.mad = Math.min(1, i / 12);
      yield;
    }
    this.mad = 0;
  }

  protected moves(a: Arena) {
    const list = [
      () => this.crash(a),
      () => this.volley(a),
      () => this.crash(a),
    ];
    if (this.stage >= 1)
      list.push(
        () => this.lines(a),
        () => this.crash(a),
        () => this.press(a)
      );
    if (this.stage >= 2)
      list.push(
        () => this.press(a),
        () => this.rebase(a)
      );
    return list;
  }

  /** One on each side of him, and then together. */
  private *crash(a: Arena): Script {
    const { left, right, floor } = this.ring;
    const reach = 112 - this.stage * 12;
    const line = () =>
      Math.max(left + reach + 18, Math.min(right - reach - 18, a.me.x));
    for (let i = 0; i < 84 - this.stage * 18; i++) {
      const y = Math.min(floor, a.me.y + 4);
      this.drift(
        [
          [line() - reach, y],
          [line() + reach, y],
        ],
        0.09
      );
      yield;
    }
    const y = Math.min(floor, (this.halves[0].y + this.halves[1].y) / 2);
    const last = 40 - this.stage * 6;
    const mid = (this.halves[0].x + this.halves[1].x) / 2;
    for (const h of this.halves)
      this.warn(
        'lane',
        (h.x + mid) / 2,
        y,
        Math.abs(mid - h.x),
        34,
        last,
        -h.side
      );
    a.sound.warn();
    for (let i = 0; i < last; i++) {
      this.mad = i / last;
      for (const h of this.halves) {
        h.x += h.side * 0.5 + (i % 4 < 2 ? 0.9 : -0.9);
        h.y += (y - h.y) * 0.2;
      }
      yield;
    }
    a.sound.swing();
    for (let v = 0; this.halves[1].x - this.halves[0].x > 30;) {
      v = Math.min(6 + this.stage, v + 0.36);
      for (const h of this.halves) h.x -= h.side * v;
      yield;
    }
    this.mad = 0;
    const x = (this.halves[0].x + this.halves[1].x) / 2;
    this.x = x;
    a.sound.boom();
    a.shake(18);
    a.burst(x, y - 16, 34, ['#5ec26a', '#e23d3d', '#fff4dc'], 4);
    this.y = y;
    this.wound(1, a);
    if (this.state !== 'fight') return;
    this.dazed = 60 - this.stage * 12;
    for (let v = 3.4; this.dazed > 0; v *= 0.94) {
      for (const h of this.halves) {
        h.x = this.clamp(h.x + h.side * v, 18);
        h.y += (floor - h.y) * 0.1;
      }
      yield;
    }
  }

  /** Both throw their markers at him. */
  private *volley(a: Arena): Script {
    const { left, right, floor } = this.ring;
    const high = floor - 40;
    for (let i = 0; i < 40; i++) {
      this.drift(
        [
          [left + 40, high],
          [right - 40, high],
        ],
        0.12
      );
      yield;
    }
    for (let n = 0; n < 4 + this.stage * 2; n++) {
      const h = this.halves[n % 2];
      a.sound.warn();
      for (let i = 0; i < 26 - this.stage * 4; i++) {
        h.kick = i / 26;
        yield;
      }
      const way = Math.atan2(a.me.y - 8 - (h.y - 16), a.me.x - h.x);
      for (const off of this.stage ? [-0.2, 0, 0.2] : [0])
        a.shoot(
          makeShot({
            look: 'chevron',
            tone: h.side < 0 ? 0 : 1,
            x: h.x - h.side * 18,
            y: h.y - 16,
            vx: Math.cos(way + off) * 3.6,
            vy: Math.sin(way + off) * 3.6,
            r: 6,
          })
        );
      a.sound.swing();
      h.kick = 0;
    }
  }

  /** ======= goes along the ground, and at the height of his head. */
  private *lines(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let i = 0; i < 34; i++) {
      this.drift(
        [
          [left + 30, floor],
          [right - 30, floor],
        ],
        0.14
      );
      yield;
    }
    for (let n = 0; n < 3 + this.stage; n++) {
      const h = this.halves[n % 2];
      const low = n % 3 !== 2;
      const y = low ? floor : floor - 25;
      this.warn('lane', this.middle, y, right - left, 13, 40, -h.side);
      a.sound.warn();
      for (let i = 0; i < 40; i++) {
        h.kick = i / 40;
        h.y += (y - h.y) * 0.2;
        yield;
      }
      h.kick = 0;
      a.sound.swing();
      this.wave({
        look: 'bar',
        x: h.x - h.side * 50,
        y,
        w: 66,
        h: 12,
        vx: -h.side * (4 + this.stage * 0.5),
        life: 170,
      });
      yield* wait(26);
    }
    yield* wait(50);
  }

  /** One from above, one along the floor. */
  private *press(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n < 2 + this.stage; n++) {
      const up = this.halves[n % 2];
      const low = this.halves[(n + 1) % 2];
      const side = a.me.x > this.middle ? left + 24 : right - 24;
      for (let i = 0; i < 40; i++) {
        up.x += (this.clamp(a.me.x) - up.x) * 0.14;
        up.y += (floor - 118 - up.y) * 0.14;
        low.x += (side - low.x) * 0.16;
        low.y += (floor - low.y) * 0.16;
        yield;
      }
      const way = Math.sign(this.middle - low.x) || 1;
      const last = 36 - this.stage * 5;
      this.warn('column', up.x, floor, 38, 150, last, 1);
      this.warn('lane', this.middle, floor, right - left, 32, last + 26, way);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.mad = i / last;
        up.y -= 0.4;
        yield;
      }
      for (let v = 2; up.y < floor; v += 0.9) {
        up.y = Math.min(floor, up.y + v);
        yield;
      }
      a.sound.boom();
      a.shake(14);
      this.shock(up.x, 2.8);
      yield* wait(14);
      // The other one comes, and has to be jumped.
      for (let v = 2; way > 0 ? low.x < right - 24 : low.x > left + 24;) {
        v = Math.min(6.4, v + 0.35);
        low.x += way * v;
        if (Math.abs(low.x - up.x) < 30 && Math.abs(low.y - up.y) < 30) {
          this.mad = 0;
          this.x = (low.x + up.x) / 2;
          this.y = floor;
          a.sound.boom();
          a.shake(20);
          a.burst(this.x, floor - 16, 34, ['#5ec26a', '#e23d3d', '#fff4dc'], 4);
          this.wound(1, a);
          if (this.state !== 'fight') return;
          this.dazed = 60;
          yield* wait(60);
          return;
        }
        yield;
      }
      this.mad = 0;
    }
  }

  /** History gets rewritten: all of it comes down, piece by piece. */
  private *rebase(a: Arena): Script {
    const { left, right, floor, top } = this.ring;
    const columns = 10;
    const wide = (right - left) / columns;
    for (let i = 0; i < 40; i++) {
      this.drift(
        [
          [this.middle - 60, top + 60],
          [this.middle + 60, top + 60],
        ],
        0.12
      );
      yield;
    }
    let gap = Math.max(1, Math.min(8, Math.floor((a.me.x - left) / wide)));
    for (let n = 0; n < 4; n++) {
      gap = Math.max(
        1,
        Math.min(8, gap + (Math.random() < 0.5 ? -1 : 1) * (1 + (n % 2)))
      );
      a.sound.warn();
      for (let i = 0; i < columns; i++)
        if (i !== gap)
          this.warn(
            'column',
            left + (i + 0.5) * wide,
            floor,
            wide - 8,
            190,
            48,
            1
          );
      for (let i = 0; i < 48; i++) {
        for (const h of this.halves) h.kick = i / 48;
        yield;
      }
      for (const h of this.halves) h.kick = 0;
      for (let i = 0; i < columns; i++)
        if (i !== gap)
          a.shoot(
            makeShot({
              look: 'chevron',
              tone: i % 2,
              x: left + (i + 0.5) * wide,
              y: top + 8,
              vx: 0,
              vy: 7,
              r: 14,
            })
          );
      a.sound.swing();
      yield* wait(24);
    }
  }

  protected *change(a: Arena): Script {
    // Both turn around each other, faster and faster.
    const from = this.halves.map(({ x, y }) => ({ x, y }));
    for (let i = 0; i < 90; i++) {
      const u = ease(i / 40);
      const r = 30 + 40 * Math.sin((i / 90) * Math.PI);
      const turn = (i * i) / 260;
      this.halves.forEach((h, k) => {
        const angle = turn + k * Math.PI + Math.PI;
        const x = this.middle + Math.cos(angle) * r;
        const y = this.ring.floor - 74 + Math.sin(angle) * r * 0.6;
        h.x = from[k].x + (x - from[k].x) * u;
        h.y = from[k].y + (y - from[k].y) * u;
      });
      this.mad = i / 90;
      if (i % 8 === 0) {
        a.shake(6);
        a.burst(
          this.middle,
          this.ring.floor - 90,
          5,
          ['#5ec26a', '#e23d3d', '#ffe08a'],
          3
        );
      }
      yield;
    }
    // Back on its own side each.
    if (this.halves[0].x > this.halves[1].x)
      for (let i = 0; i < 24; i++) {
        this.drift(
          [
            [this.middle - 80, this.ring.floor - 60],
            [this.middle + 80, this.ring.floor - 60],
          ],
          0.18
        );
        yield;
      }
    a.sound.roar();
    a.shake(26);
    yield* wait(24);
    this.mad = 0;
  }

  protected override *death(a: Arena): Script {
    const { floor } = this.ring;
    // Side by side, and then one.
    for (let i = 0; i < 100; i++) {
      const u = ease(i / 90);
      const gap = 40 * (1 - u) + 15;
      this.drift(
        [
          [this.x - gap, floor - 14 * u],
          [this.x + gap, floor - 14 * u],
        ],
        0.2
      );
      this.flash = i > 50 && i % 10 < 5 ? 2 : 0;
      if (i % 10 === 0)
        a.burst(this.x, this.y - 20, 6, ['#5ec26a', '#e23d3d'], 2);
      yield;
    }
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    for (const h of this.halves) {
      const { g } = p;
      g.save();
      g.translate(
        p.snap(
          h.x -
            this.x +
            (this.mad > 0.2 ? Math.sin(t * 60 + h.side) * this.mad : 0)
        ),
        p.snap(h.y - this.y + Math.sin(t * 3 + h.side) * 1.5)
      );
      g.rotate(-h.side * (this.mad * 0.13 - h.kick * 0.16));
      half[h.side < 0 ? 0 : 1](p, 0, 0);
      this.expression(p, h.side, t);
      g.restore();
    }
  }
  private expression(p: Pen, side: number, t: number) {
    const mad = this.mad > 0.1 || this.stage > 0;
    for (const e of [-7, 6]) {
      p.round(e - 4, -28, 9, 10, 3, K);
      p.round(e - 3, -27, 7, 8, 2, '#fff4dc');
      if (this.dazed) p.text('x', e - 2, -30, K);
      else {
        p.rect(e - 1 - side, -25, 3, 4, this.stage > 1 ? '#c8201c' : K);
        if (Math.floor(t * 60) % 190 < 7) p.rect(e - 3, -27, 7, 8, K);
      }
      if (mad && !this.dazed)
        p.line(e - 4, e < 0 ? -30 : -26, e + 4, e < 0 ? -26 : -30, K, 3);
    }
    const open = this.mad * 5;
    p.round(-6, -14, 13, 4 + open, 2, K);
    p.rect(-4, -13, 9, 1 + open, '#8a1c3c');
    for (const x of [-4, 0, 4]) p.rect(x, -13, 2, 2, '#fff4dc');
  }
  override lights() {
    if (this.state === 'asleep' || this.state === 'done') return [];
    return this.halves.map(({ x, y, side }) => ({
      x,
      y: y - 16,
      r: 76,
      color: side < 0 ? '#78ff8c' : '#ff7864',
    }));
  }
}

/** Half a page of code with a torn edge: lines, a fold, and a marker on top. */
const half = [
  ['#1c6a3c', '#3cae5c', '#b8ffb0', '#14502c'],
  ['#8a1c2c', '#d8443c', '#ffc0b0', '#5a1020'],
].map(([dark, mid, light, ink], n) =>
  art(46, 54, 22, 52, (p) => {
    const flip = n === 1;
    const at = (x: number, w: number) => (flip ? 43 - x - w : x);
    const edge = (y: number) =>
      34 + Math.round(Math.abs(((y + 3) % 9) - 4.5) * 1.5 + hash(y, 3) * 2);
    for (let y = 14; y < 52; y++) {
      const cut = y < 17 ? 17 - y : y > 48 ? y - 48 : 0;
      const w = edge(y) - 5;
      p.rect(at(5 + cut - 1, w - cut + 2), y, w - cut + 2, 1, K);
      if (y === 14 || y === 51) continue;
      p.rect(at(5 + cut, w - cut), y, w - cut, 1, dark);
      p.rect(at(5 + cut, w - cut - 3), y, Math.max(1, w - cut - 3), 1, mid);
      p.rect(at(5 + cut, 1), y, 1, 1, light);
    }
    p.rect(at(8, 25), 15, 25, 1, light);
    [22, 15, 19, 10].forEach((w, i) =>
      p.rect(at(9, w), 45 + i * 2 - (i > 2 ? 1 : 0), w, 1, ink)
    );
    // Its markers, like ears.
    for (const [grow, c] of [
      [1, K],
      [0, light],
    ] as const)
      for (let i = 0; i < 3; i++)
        for (let k = -4; k <= 4; k++)
          p.rect(
            at(8 + i * 9 + Math.abs(k) - grow, 3 + grow * 2),
            7 + k - grow,
            3 + grow * 2,
            1 + grow * 2,
            c
          );
  })
);

export const makeBoss = (id: Lair, ring: Ring): Boss =>
  id === 'bug'
    ? new Bug(ring)
    : id === 'leak'
      ? new Leak(ring)
      : new Daemon(ring);
