/* The bug. */
import { art, ball, ease, K } from '../parts.ts';
import type { Pen } from '../pix.ts';
import { makeShot } from '../shots.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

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
