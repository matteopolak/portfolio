/* The memory leak. */
import { ease, K } from '../parts.ts';
import { hash, type Pen } from '../pix.ts';
import { makeShot } from '../shots.ts';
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
