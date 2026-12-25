/*
 * The big fights. A boss is a script: every attack is a generator that yields
 * once a tick, so it reads from top to bottom, and each of them first winds up
 * and says where it will hit with a `Mark`. When its health passes a mark on
 * the bar, the boss drops what it is doing, changes, and gets new attacks.
 */
import { art, ease, fire, K } from '../engine/parts.ts';
import { crest, roller } from './art-daemon-conflict.ts';
import { context, hash, makeCanvas, Pen } from '../engine/pix.ts';
import type { Shot } from '../cast/shots.ts';
import type { Foe } from '../cast/foes.ts';
import type { FoeSprite } from '../world/types.ts';

export type Script = Generator<void, void, void>;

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

/** Blades and rollers take two hearts, everything else takes one. */
const HEAVY = new Set<Wave['look']>(['slash', 'bar']);

export function* wait(ticks: number): Script {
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
  /** How many hearts it takes whatever `touches` has found. */
  force = 1;
  /** Whether it comes at him with all of its weight. */
  protected get heavy() {
    return this.y < this.ring.floor - 12;
  }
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
  /** Where the stars go round when it is dazed. */
  protected heads(): { x: number; y: number; w: number }[] {
    const { w, h } = this.body();
    return [{ x: this.x, y: this.y - h - 7, w }];
  }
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
    ) {
      this.force = this.heavy ? 2 : 1;
      return this.x;
    }
    const wave = this.waves.find(
      (v) =>
        v.t > (v.look === 'flame' ? 5 : 0) &&
        v.t < v.life - 4 &&
        Math.abs(x - v.x) < v.w / 2 + 2 &&
        y > v.y - v.h + 2 &&
        y - 14 < v.y
    );
    this.force = wave && HEAVY.has(wave.look) ? 2 : 1;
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
    if (this.flash > 0 && this.flash % 4 < 2) this.bright(p, t);
    else this.paint(p, 0, 0, t);
    g.restore();
    if (this.dazed > 0) {
      // Stars go around its head, or around all of them.
      for (const head of this.heads())
        for (let i = 0; i < 5; i++) {
          const a = t * 5 + (i / 5) * Math.PI * 2;
          star(
            p,
            p.snap(head.x - camX) + Math.cos(a) * head.w * 0.42,
            p.snap(head.y - camY) + Math.sin(a) * 4
          );
        }
    }
  }

  /**
   * Itself, lit up: painted aside and brightened there all at once. A filter
   * would go over every single piece of it.
   */
  private bright(p: Pen, t: number) {
    const { width, height } = p.g.canvas;
    this.aside ??= new Pen(context(makeCanvas(1, 1)));
    const { aside } = this;
    const { canvas } = aside.g;
    canvas.width = width;
    canvas.height = height;
    aside.g.imageSmoothingEnabled = false;
    aside.fine = p.fine;
    aside.g.setTransform(p.g.getTransform());
    this.paint(aside, 0, 0, t);
    aside.g.resetTransform();
    aside.g.globalAlpha = 1;
    aside.g.globalCompositeOperation = 'source-atop';
    aside.g.fillStyle = 'rgba(255,248,226,0.6)';
    aside.g.fillRect(0, 0, width, height);
    p.g.resetTransform();
    p.g.drawImage(canvas, 0, 0);
  }
  private aside?: Pen;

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
    // Broken ground that rolls along, with stones thrown up behind it.
    const way = Math.sign(w.vx) || 1;
    const high = ((w.h * u) / 13) * (1 + Math.sin(w.t * 0.8) * 0.12);
    crest(p, x, y + 1, 0, way, high);
    for (let i = 0; i < 3; i++) {
      const v = (w.t / 16 + i / 3) % 1;
      const size = v < 0.5 ? 3 : 2;
      p.rect(
        x - way * (7 + v * 16),
        y - 2 - Math.sin(v * Math.PI) * (9 + i * 4) * u,
        size,
        size,
        i ? '#8a4a34' : '#ffc070'
      );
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
    // The line between the two sides of a conflict, on its spikes.
    roller(p, x, y + Math.abs(Math.sin(w.t * 0.5)) * -1.5, 0, u, 1);
  } else if (w.look === 'slash') {
    // A crescent as wide as what it hits, that sweeps down and thins out.
    const v = w.t / w.life;
    const way = Math.sign(w.vx) || 1;
    const far = Math.max(32, w.w * 0.5);
    for (let k = 0; k < 40; k++) {
      const u = k / 39;
      const a = -1.6 + Math.min(1, v * 2) * 0.7 + u * 2;
      const wide = Math.sin(u * Math.PI) * 13 * (1 - v * 0.8);
      for (const [cut, c] of [
        [1, '#e8503c'],
        [0.55, '#ffc070'],
        [0.22, '#ffffff'],
      ] as const) {
        const r = far - wide * cut * 0.5;
        p.disc(
          x + Math.cos(a) * r * way,
          y - w.h / 2 + Math.sin(a) * Math.min(r, 34),
          Math.max(0.6, wide * cut * 0.4),
          c
        );
      }
    }
  }
}
