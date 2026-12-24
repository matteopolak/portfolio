/* The daemon. */
import { art, ease, fire, K } from '../parts.ts';
import type { Pen } from '../pix.ts';
import { makeShot } from '../shots.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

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
