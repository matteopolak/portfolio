/* The memory leak. */
import { ease } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { makeShot, type Shot } from '../cast/shots.ts';
import {
  Debris,
  dome,
  drawFlood,
  drawGlob,
  drawLeak,
  drawPool,
  drawThorn,
  junk,
  SLIME,
  Volley,
} from './art-bug-leak.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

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

  private gape = 0;
  private mad = 0;
  private readonly aim = { x: -1, y: 0 };
  private readonly pieces = new Debris(this.ring);
  private readonly volley = new Volley<Shot>();
  private gone = false;
  /** What is left of it on the floor in the end. */
  private pool = 0;

  protected body() {
    return {
      w: 100 * this.size * (1 + this.flat * 0.55),
      h: 60 * this.size * (1 - this.flat * 0.56),
    };
  }
  private colors() {
    const c = SLIME[this.stage];
    return [c[2], c[3], c[4], c[5]];
  }
  protected override wound(power: number, a: Arena) {
    const colors = this.colors();
    super.wound(power, a);
    this.size = Math.max(0.8, this.size - 0.05);
    this.wobble = 1;
    a.burst(this.x, this.y - 30, 12, colors, 3);
    // Every hit gives something back.
    this.pieces.throw(
      junk[Math.floor(Math.random() * junk.length)],
      this.x,
      this.y - 40,
      (Math.random() - 0.5) * 4,
      -3 - Math.random() * 2,
      60
    );
  }
  /** Where it is; twice while it is in two. */
  private places() {
    return this.twin ? [this.x, 2 * this.middle - this.x] : [this.x];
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
    const { w, h } = this.body();
    if (this.state === 'fight' && !this.dazed)
      for (const at of this.places()) {
        const u = (x - at) / (w / 2 - 2);
        // It is round: there is room above its sides.
        if (
          Math.abs(u) < 1 &&
          y > this.y - h * dome(u) + 5 &&
          y - 14 < this.y - 2
        ) {
          this.force = this.heavy ? 2 : 1;
          return at;
        }
      }
    // The rest is what lies around, and that hurts at any time.
    const { dazed } = this;
    this.dazed = 1;
    const from = super.touches(x, y);
    this.dazed = dazed;
    return from;
  }
  protected place() {
    this.x = this.ring.right - 120;
    this.y = this.ring.floor;
    this.size = 0.05;
    this.flat = this.twin = this.gape = this.mad = this.pool = 0;
    this.gone = false;
    this.pieces.clear();
    this.volley.clear();
  }
  override sleep() {
    super.sleep();
    this.pieces.clear();
    this.volley.clear();
  }
  /** Lets go of a drop of itself. */
  private fling(
    a: Arena,
    size: number,
    shot: Pick<Shot, 'x' | 'y' | 'vx' | 'vy'> & Partial<Shot>
  ) {
    const made = makeShot({ look: 'drop', r: 4 + size * 4, ...shot });
    const { stage } = this;
    const kind = Math.floor(Math.random() * junk.length);
    this.volley.add(made, (p, x, y) =>
      drawGlob(p, stage, kind, x, y, made.vx, made.vy, size)
    );
    a.shoot(made);
  }

  /** Drips from the roof until there is enough of it, and it gets up. */
  protected *entrance(a: Arena): Script {
    this.flat = 1;
    this.warn('floor', this.x, this.ring.floor, 120, 0, 130);
    for (let i = 0; i < 9; i++) {
      this.fling(a, 0.5 + (i % 3) * 0.2, {
        x: this.x + (Math.random() - 0.5) * 50,
        y: this.ring.top + 8,
        vx: 0,
        vy: 1,
        pull: 0.3,
      });
      const from = this.size;
      for (let k = 0; k < 10; k++) {
        this.size = from + (0.13 + i * 0.105 - from) * ease(k / 10);
        yield;
      }
      this.wobble = 0.9;
      a.sound.bounce();
    }
    // A puddle with eyes. It looks around, and sees him.
    yield* wait(26);
    for (let i = 0; i < 34; i++) {
      const u = i / 34;
      this.flat = 1 - ease(u * 1.3);
      this.size = 1 + Math.sin(u * Math.PI) * 0.16;
      this.squash = 1 + Math.sin(u * Math.PI * 2) * 0.16;
      this.wobble = 1;
      yield;
    }
    this.flat = 0;
    this.squash = this.size = 1;
    yield* this.roar(a, 46);
  }
  private *roar(a: Arena, ticks: number): Script {
    for (let i = 0; i < 12; i++) {
      this.squash = 1 - 0.2 * ease(i / 12);
      yield;
    }
    a.sound.roar();
    for (let i = 0; i < ticks; i++) {
      const u = Math.min(1, i / 6, (ticks - i) / 10);
      this.gape = u * (0.85 + Math.sin(i * 1.1) * 0.15);
      this.squash = 0.8 + 0.34 * ease(i / 7) - 0.14 * ease((i - 7) / 10);
      this.wobble = 0.8 * u;
      if (i % 6 === 0) a.shake(9);
      yield;
    }
    this.gape = 0;
    this.squash = 1;
  }

  override step(a: Arena) {
    if (this.state === 'fight' && !this.dazed)
      this.size = Math.min(1.26, this.size + 0.0005);
    this.wobble *= 0.93;
    this.mad += ((this.dazed ? 0 : 0.3 + this.stage * 0.32) - this.mad) * 0.1;
    this.pieces.step();
    this.volley.step();
    const [dx, dy] = [a.me.x - this.x, a.me.y - this.y + 26];
    const far = Math.hypot(dx, dy) || 1;
    this.aim.x += (dx / far - this.aim.x) * 0.15;
    this.aim.y += (dy / far - this.aim.y) * 0.15;
    return super.step(a);
  }

  protected moves(a: Arena) {
    const list = [
      () => this.hops(a),
      () => this.rain(a),
      () => this.slide(a),
      () => this.spit(a),
    ];
    if (this.stage >= 1)
      list.push(
        () => this.split(a),
        () => this.thorns(a),
        () => this.split(a)
      );
    if (this.stage >= 2)
      list.push(
        () => this.flood(a),
        () => this.flood(a)
      );
    return list;
  }

  /** Coughs up what it holds; every lump leaves a puddle. */
  private *spit(a: Arena): Script {
    const { floor } = this.ring;
    for (let n = 0; n < 1 + this.stage; n++) {
      const last = 50;
      const spots = [-86, 0, 86].map((dx) =>
        this.clamp(a.me.x + dx + (Math.random() - 0.5) * 24, 24)
      );
      for (const x of spots) this.warn('floor', x, floor, 40, 0, 40 + last);
      a.sound.warn();
      for (let i = 0; i < 40; i++) {
        // Swells up, cheeks full.
        const u = ease(i / 32);
        this.squash = 1 - 0.2 * u + Math.sin(i * 0.9) * 0.03 * u;
        this.wobble = 0.6 * u;
        this.gape = i > 34 ? (i - 34) / 6 : 0;
        yield;
      }
      this.squash = 1.26;
      this.gape = 1;
      a.sound.swing();
      a.shake(7);
      const y = floor - this.body().h * 0.6;
      for (const x of spots)
        this.fling(a, 1.1, {
          x: this.x,
          y,
          vx: (x - this.x) / last,
          vy: (floor - 6 - y) / last - 0.1 * last,
          pull: 0.2,
          then: (px) => {
            a.burst(px, floor - 4, 10, this.colors(), 2.4);
            this.wave({
              look: 'puddle',
              x: px,
              y: floor,
              w: 42,
              h: 8,
              life: 150,
            });
          },
        });
      for (let i = 0; i < 24; i++) {
        this.squash += (1 - this.squash) * 0.18;
        this.gape *= 0.86;
        yield;
      }
    }
    this.gape = 0;
    this.squash = 1;
    this.dazed = 46;
    yield* wait(46);
  }

  /** Reaches through the floor to where he is. */
  private *thorns(a: Arena): Script {
    const { floor } = this.ring;
    for (let i = 0; i < 26; i++) {
      this.flat = 0.5 * ease(i / 24);
      this.wobble = 0.7;
      if (i % 6 === 0) a.shake(4);
      yield;
    }
    for (let n = 0; n < 4 + this.stage; n++) {
      const last = 42 - this.stage * 5;
      const x = this.clamp(a.me.x + a.me.vx * 10, 24);
      this.warn('floor', x, floor, 34, 0, last);
      for (let i = 0; i < last; i++) {
        this.squash = 1 - Math.sin((i / last) * Math.PI) * 0.12;
        this.gape = 0.25 * (i / last);
        if (i % 9 === 0) a.burst(x, floor, 2, this.colors(), 1.2);
        yield;
      }
      this.squash = 1.1;
      this.wave({ look: 'flame', x, y: floor, w: 24, h: 42, life: 36 });
      a.sound.swing();
      a.burst(x, floor - 6, 9, this.colors(), 2.6);
    }
    for (let i = 0; i < 20; i++) {
      this.flat = 0.5 * (1 - ease(i / 20));
      this.gape *= 0.8;
      yield;
    }
    this.flat = this.gape = 0;
    this.squash = 1;
    this.dazed = 56;
    yield* wait(56);
  }

  private *hop(a: Arena, to: number, high: number, last: number): Script {
    const { floor } = this.ring;
    const from = this.x;
    const wide = this.body().w + 6;
    // It is wide: he has to know before it goes.
    this.warn('floor', to, floor, wide, 0, last + 18);
    if (this.twin)
      this.warn('floor', 2 * this.middle - to, floor, wide, 0, last + 18);
    for (let i = 0; i < 18; i++) {
      this.squash = 1 - ease(i / 14) * 0.34 + Math.sin(i * 1.7) * 0.015;
      yield;
    }
    a.sound.bounce();
    for (let i = 1; i <= last; i++) {
      const u = i / last;
      this.x = from + (to - from) * u;
      this.y = floor - Math.sin(u * Math.PI) * high;
      this.squash = 1 + Math.abs(Math.cos(u * Math.PI)) * 0.2;
      this.gape = Math.sin(u * Math.PI) * 0.5;
      yield;
    }
    this.y = floor;
    this.gape = 0;
    this.wobble = 1.4;
    a.sound.boom();
    a.shake(12);
    for (const x of this.places()) {
      a.burst(x, floor, 18, this.colors(), 3.2);
      for (const way of [-1, 1])
        this.fling(a, 0.6, {
          x: x + way * 34,
          y: floor - 14,
          vx: way * (1.6 + Math.random()),
          vy: -3.8,
          pull: 0.2,
        });
    }
    for (let i = 0; i < 14; i++) {
      this.squash =
        1 - Math.sin((i / 14) * Math.PI * 1.4) * 0.36 * (1 - i / 14);
      yield;
    }
    this.squash = 1;
  }
  private *hops(a: Arena): Script {
    for (let i = 0; i < 3 + this.stage; i++) {
      const way = Math.max(-150, Math.min(150, a.me.x - this.x));
      yield* this.hop(a, this.clamp(this.x + way, 62), 80, 44 - this.stage * 5);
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
    // Throws itself up at the roof, and it starts to come down.
    for (let i = 0; i < 24; i++) {
      this.squash = 1 - 0.3 * ease(i / 20);
      yield;
    }
    a.sound.swing();
    for (let i = 0; i < 26; i++) {
      this.squash = 1 + Math.exp(-i / 9) * Math.cos(i / 4) * 0.4;
      this.gape = Math.max(0, 1 - i / 22);
      if (i < 14 && i % 2)
        a.burst(this.x, this.y - 50 - i * 9, 3, this.colors(), 1.6);
      yield;
    }
    this.squash = 1;
    a.shake(8);
    for (let n = 0; n < 3 + this.stage; n++) {
      gap = this.nextGap(gap, columns, wide);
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
          this.fling(a, 0.6, {
            x: left + (i + 0.5) * wide + dx,
            y: top + 6 - Math.random() * 14,
            vx: 0,
            vy: 5,
            pull: 0.3,
          });
      this.wobble = 0.5;
      yield* wait(20);
    }
  }

  /** One column on, but never to where it sits itself. */
  private nextGap(gap: number, columns: number, wide: number) {
    const free = Array.from({ length: columns }, (_, i) => i).filter(
      (i) =>
        i !== gap &&
        Math.abs(this.ring.left + (i + 0.5) * wide - this.x) >
          this.body().w / 2 + 22
    );
    const near = Math.min(...free.map((i) => Math.abs(i - gap)));
    const list = free.filter((i) => Math.abs(i - gap) === near);
    return list[Math.floor(Math.random() * list.length)];
  }

  /** Lies down flat, and comes along the floor. */
  private *slide(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n < 1 + this.stage; n++) {
      const way = a.me.x > this.x ? 1 : -1;
      const far = way > 0 ? right - this.x : this.x - left;
      this.warn('lane', this.x + (way * far) / 2, floor, far, 34, 52, way);
      a.sound.warn();
      for (let i = 0; i < 52; i++) {
        this.flat = ease(i / 40);
        this.gape = 0.3 * ease(i / 40);
        // Draws itself back like a spring.
        this.x = this.clamp(this.x - way * 0.5, 80);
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
            w: 30,
            h: 7,
            life: 110,
          });
        if (way > 0 ? this.x > right - 78 : this.x < left + 78) break;
        yield;
      }
      this.wobble = 1.5;
      a.shake(10);
      a.sound.boom();
      a.burst(this.x + way * 70, floor - 14, 16, this.colors(), 3);
      for (let i = 0; i < 20; i++) {
        this.flat = 1 - ease(i / 20);
        this.gape *= 0.8;
        this.squash = 1 + Math.sin((i / 20) * Math.PI) * 0.2;
        yield;
      }
      this.flat = this.gape = 0;
      this.squash = 1;
    }
    this.dazed = 50;
    yield* wait(50);
  }

  /** Two halves that mirror each other. */
  private *split(a: Arena): Script {
    yield* this.gather(this.middle);
    const size = this.size;
    this.bothWays(178, 40, 1);
    // Pulled long from both sides, until it tears.
    for (let i = 0; i < 40; i++) {
      this.squash = 1 - 0.3 * ease(i / 22) + Math.sin(i * 1.5) * 0.02;
      this.wobble = 0.8;
      this.gape = 0.5 * ease(i / 22);
      yield;
    }
    this.twin = 0.001;
    a.burst(this.x, this.y - 30, 16, this.colors(), 3);
    a.sound.bounce();
    for (let i = 0; i < 26; i++) {
      this.twin = i / 26;
      this.size = size * (1 - 0.3 * ease(i / 20));
      this.squash += (1 - this.squash) * 0.2;
      this.gape *= 0.9;
      this.x = this.middle - ease(i / 26) * 120;
      yield;
    }
    this.twin = 1;
    for (const off of [76, 200, 100, 220].slice(0, 2 + this.stage))
      yield* this.hop(a, this.middle - off, 90, 46 - this.stage * 5);
    // Both halves run into each other, and see stars.
    this.bothWays(Math.abs(this.x - this.middle) + 30, 46, -1);
    a.sound.warn();
    for (let i = 0; i < 46; i++) {
      this.squash = 1 - Math.sin((i / 46) * Math.PI) * 0.18;
      yield;
    }
    this.squash = 1;
    const from = this.x;
    for (let i = 0; i < 16; i++) {
      this.x = from + (this.middle - from) * (i / 16) ** 2;
      yield;
    }
    this.x = this.middle;
    this.twin = 0;
    this.size = size;
    this.wobble = 1.8;
    a.burst(this.x, this.y - 34, 26, this.colors(), 4);
    a.shake(14);
    a.sound.boom();
    this.dazed = 80;
    yield* wait(80);
  }
  /** Marks the floor on both sides, out from the middle or back to it. */
  private bothWays(far: number, last: number, out: 1 | -1) {
    const { floor } = this.ring;
    const h = this.body().h * 0.8;
    for (const side of [-1, 1])
      this.warn(
        'lane',
        this.middle + (side * far) / 2,
        floor,
        far,
        h,
        last,
        side * out
      );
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
        Math.abs(x - from) + this.body().w,
        this.body().h - 6,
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
      this.gape = Math.min(1, i / 10, (100 - i) / 10);
      if (i % 5 === 0)
        a.burst(this.x + Math.sin(i) * 60, floor, 4, this.colors(), 2.4);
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
        const y = this.y - 40;
        const far = Math.hypot(a.me.x - this.x, a.me.y - 8 - y) || 1;
        this.squash = 0.8;
        a.sound.swing();
        this.gape = 1;
        this.fling(a, 0.9, {
          x: this.x,
          y,
          vx: ((a.me.x - this.x) / far) * 2.6,
          vy: ((a.me.y - 8 - y) / far) * 2.6,
        });
      }
      this.gape *= 0.9;
      this.squash += (1 - this.squash) * 0.12;
      yield;
    }
    this.y = floor;
    this.squash = 1;
    this.dazed = 90;
    yield* wait(90);
  }

  /** Boils, bursts out of its skin, and is more than before. */
  protected *change(a: Arena): Script {
    const { floor } = this.ring;
    const from = { y: this.y, x: this.x, twin: this.twin, size: this.size };
    this.stage--;
    for (let i = 0; i < 64; i++) {
      const u = ease(i / 24);
      this.y = from.y + (floor - from.y) * u;
      // Both halves come together first.
      if (from.twin) {
        this.x = from.x + (this.middle - from.x) * u;
        this.twin = i < 24 ? 1 : 0;
      }
      this.flat *= 0.9;
      this.gape *= 0.9;
      this.squash = 1 + Math.sin(i * 0.8) * (0.06 + i * 0.002);
      this.size = from.size + (0.72 - from.size) * u;
      this.wobble = 0.5 + i / 50;
      if (i % 9 === 0) {
        a.burst(this.x, this.y - 30, 9, this.colors(), 3.4);
        a.sound.bounce();
        a.shake(3 + i / 8);
      }
      yield;
    }
    this.twin = 0;
    this.stage++;
    a.sound.boom();
    a.shake(26);
    a.burst(this.x, this.y - 34, 44, this.colors(), 5);
    for (let i = 0; i < 9; i++)
      this.pieces.throw(
        junk[i % junk.length],
        this.x + (i - 4) * 8,
        this.y - 44,
        (i - 4) * 0.8,
        -4 - Math.random() * 3
      );
    for (let i = 0; i < 30; i++) {
      const v = i / 30;
      this.size = 0.72 + (0.28 + this.stage * 0.1) * ease(v * 1.4);
      this.squash = 1 + Math.exp(-i / 9) * Math.cos(i / 3.4) * 0.4;
      this.wobble = 1.4 * (1 - v);
      yield;
    }
    this.squash = 1;
    yield* this.roar(a, 40);
  }

  /** Runs over: swells until nothing more fits in, and gives it all back. */
  protected override *death(a: Arena): Script {
    const { floor } = this.ring;
    const from = { y: this.y, x: this.x, twin: this.twin, size: this.size };
    for (let i = 0; i < 116; i++) {
      const u = i / 116;
      const v = ease(i / 24);
      this.y = from.y + (floor - from.y) * v;
      if (from.twin) {
        this.x = from.x + (this.middle - from.x) * v;
        this.twin = i < 24 ? 1 : 0;
      }
      this.flat *= 0.9;
      // In gulps, each bigger than the last.
      const gulp = Math.floor(i / 19) + ease((i % 19) / 8);
      this.size = from.size * (1 - 0.2 * v) + gulp * 0.13;
      this.squash = 1 + Math.sin(i * 0.9) * (0.03 + u * 0.09);
      this.wobble = 0.4 + u * 1.2;
      this.gape = 0.3 + 0.7 * Math.abs(Math.sin(i / 8));
      this.flash = i % 14 < 14 * u * u ? 2 : 0;
      if (i % 19 === 0) {
        a.sound.bounce();
        a.shake(5 + u * 10);
        a.burst(this.x, this.y - this.body().h, 9, this.colors(), 3);
      }
      yield;
    }
    this.flash = 0;
    this.gone = true;
    a.sound.boom();
    a.shake(32);
    for (const speed of [3, 5, 7])
      a.burst(this.x, this.y - 40, 34, this.colors(), speed);
    for (let i = 0; i < 30; i++)
      this.pieces.throw(
        junk[i % junk.length],
        this.x + (Math.random() - 0.5) * 130,
        this.y - 14 - Math.random() * 84,
        (Math.random() - 0.5) * 7,
        -3 - Math.random() * 5,
        110
      );
    // What was left of it dries up.
    for (let i = 0; i < 100; i++) {
      this.pool = ease(i / 8) * (1 - ease((i - 30) / 66));
      yield;
    }
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    if (this.gone)
      return this.pool > 0.03
        ? drawPool(p, this.stage, 0, 0, 190, 12, this.pool, t)
        : undefined;
    for (const [i, x] of this.places().entries())
      p.at(x - this.x, 0, () =>
        drawLeak(p, t, {
          ...this.body(),
          stage: this.stage,
          wobble: this.wobble,
          gape: this.gape,
          look: this.aim,
          dazed: this.dazed > 0,
          mad: this.mad,
          seed: i * 9,
          load: Math.min(1, (this.size - 0.5) * 1.3),
        })
      );
  }
  override draw(p: Pen, camX: number, camY: number, t: number) {
    if (this.state === 'asleep' || this.state === 'done') return;
    const all = this.waves;
    const { stage } = this;
    for (const w of all) {
      const [x, y] = [w.x - camX, w.y - camY];
      const u = Math.max(0, Math.min(1, w.t / 8, (w.life - w.t) / 10));
      if (w.look === 'puddle') drawPool(p, stage, x, y, w.w, w.h, u, t);
      else if (w.look === 'flame') drawThorn(p, stage, x, y, w.h, u, w.t / 60);
    }
    this.waves = [];
    super.draw(p, camX, camY, t);
    this.waves = all;
    // It stands in its own flood.
    for (const w of all)
      if (w.look === 'flood') {
        const u = ease(Math.min(1, w.t / 40, (w.life - w.t) / 40));
        drawFlood(p, stage, w.x - camX, w.y - camY, w.w, w.h * u, t);
      }
    this.pieces.draw(p, camX, camY);
  }
  override drawMarks(p: Pen, camX: number, camY: number, t: number) {
    this.volley.draw(p, camX, camY);
    super.drawMarks(p, camX, camY, t);
  }
  override lights() {
    const color = ['#8ae8ff', '#b8a8ff', '#ff9ac0'][this.stage];
    return super.lights().map((l) => ({ ...l, y: l.y - 12, r: 140, color }));
  }
}
