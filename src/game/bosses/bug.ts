/* The bug. */
import { ease } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { makeShot, type Shot } from '../cast/shots.ts';
import {
  bugBits,
  type BugPose,
  Debris,
  drawBug,
  drawCoal,
  drawEgg,
  drawQuake,
  shellBits,
  Volley,
} from './art-bug-leak.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

const DUST = ['#d7dbe6', '#a8a2b4', '#fff4dc'];
/** How near it gets to a wall. */
const EDGE = 60;

export class Bug extends Boss {
  readonly name = 'the bug';
  readonly line = 'It only happens in production';
  readonly max = 26;
  readonly stages = 2;
  private readonly pose: BugPose = {
    legs: 0,
    bite: 0,
    open: 0,
    fly: 0,
    over: 0,
    nod: 0,
    look: { x: -1, y: 0 },
    dazed: false,
    rage: 0,
    hurt: 0,
    curl: 0,
    brow: 0.4,
  };
  private readonly pieces = new Debris(this.ring);
  private readonly volley = new Volley<Shot>();
  /** Burst: only its pieces are left. */
  private gone = false;

  protected body() {
    // Just low enough to stand above it, even when it bobs.
    return { w: 112, h: 48 };
  }
  protected place() {
    this.x = this.ring.right - 110;
    this.y = this.ring.top - 40;
    this.face = -1;
    this.gone = false;
    this.pieces.clear();
    this.volley.clear();
    Object.assign(this.pose, {
      open: 0,
      fly: 0,
      over: 0,
      nod: 0,
      bite: 0,
      rage: 0,
      curl: 0,
      brow: 0.4,
    });
  }
  override sleep() {
    super.sleep();
    this.pieces.clear();
    this.volley.clear();
  }
  private turn(a: Arena) {
    this.face = Math.sign(a.me.x - this.x) || 1;
  }

  override step(a: Arena) {
    const { pose } = this;
    this.pieces.step();
    this.volley.step();
    // Its eyes never leave him.
    const [dx, dy] = [a.me.x - this.x - this.face * 40, a.me.y - this.y + 22];
    const far = Math.hypot(dx, dy) || 1;
    pose.look.x += ((dx / far) * -this.face - pose.look.x) * 0.15;
    pose.look.y += (dy / far - pose.look.y) * 0.15;
    pose.dazed = this.dazed > 0;
    pose.hurt = 3.4 * (1 - this.hp / this.max);
    return super.step(a);
  }
  protected override wound(power: number, a: Arena) {
    super.wound(power, a);
    // Chips of its shell come off.
    for (let i = 0; i < 2; i++)
      this.pieces.throw(
        shellBits[i % shellBits.length],
        this.x - this.face * 14 + (Math.random() - 0.5) * 40,
        this.y - 44,
        (Math.random() - 0.5) * 3.4,
        -2 - Math.random() * 2,
        46
      );
  }

  protected *entrance(a: Arena): Script {
    const { floor, top } = this.ring;
    // Something heavy walks over the roof, and then it gives way.
    this.warn('floor', this.x, floor, 116, 0, 74);
    for (let i = 0; i < 64; i++) {
      if (i % 16 === 0) {
        a.shake(4 + i / 8);
        a.sound.stomp();
        a.burst(this.x + (i % 32 ? 26 : -26), top + 6, 9, DUST, 1.6);
      }
      yield;
    }
    this.pose.curl = 0.7;
    yield* this.fall(a, 2);
    yield* wait(18);
    // Looks up, slowly, and then all at once.
    for (let i = 0; i < 22; i++) {
      this.pose.nod = 0.7 - ease(i / 22) * 0.9;
      this.pose.brow = ease(i / 22);
      yield;
    }
    yield* this.roar(a, 56);
  }
  private *fall(a: Arena, speed: number): Script {
    const { pose } = this;
    const high = this.ring.floor - this.y > 24;
    for (let v = speed; this.y < this.ring.floor; v += 0.42) {
      this.y = Math.min(this.ring.floor, this.y + v);
      this.squash = 1 + Math.min(0.16, Math.abs(v) * 0.02);
      pose.nod = -0.4;
      yield;
    }
    a.sound.boom();
    a.shake(high ? 18 : 10);
    for (const side of [-1, 1])
      a.burst(this.x + side * 40, this.y, 11, DUST, 2.8);
    for (let i = 0; i < 18; i++) {
      // Down into its legs, and up a little too far.
      this.squash =
        1 - Math.sin((i / 18) * Math.PI * 1.4) * 0.24 * (1 - i / 18);
      pose.curl *= 0.8;
      pose.nod = 0.7 * Math.exp(-i / 7);
      yield;
    }
    this.squash = 1;
    pose.curl = 0;
  }
  /** Throws its cases open, and everybody hears it. */
  private *roar(a: Arena, ticks: number): Script {
    const { pose } = this;
    for (let i = 0; i < 12; i++) {
      pose.nod = 0.6 * ease(i / 12);
      this.squash = 1 - 0.1 * ease(i / 12);
      yield;
    }
    a.sound.roar();
    for (let i = 0; i < ticks; i++) {
      const u = Math.min(1, i / 7);
      const out = Math.min(1, (ticks - i) / 10);
      pose.nod = 0.6 - 1.5 * ease(u) * out - 0.6 * (1 - out);
      pose.bite = ease(u) * out * (0.85 + Math.sin(i * 1.1) * 0.15);
      pose.open = ease(u) * out * (0.62 + Math.sin(i * 0.9) * 0.05);
      pose.brow = 1;
      this.squash = 0.9 + 0.14 * ease(u) - 0.04 * u;
      this.tilt = -0.1 * -this.face * ease(u) * out;
      if (i % 5 === 0 && out === 1) {
        a.shake(6);
        a.burst(this.x + this.face * 74, this.y - 30, 3, DUST, 2.4);
      }
      yield;
    }
    pose.bite = pose.open = pose.nod = this.tilt = 0;
    this.squash = 1;
  }

  protected moves(a: Arena) {
    const list = [
      () => this.charge(a),
      () => this.leap(a, 1 + this.stage),
      () => this.lay(a),
      () => this.snip(a),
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
    const { pose } = this;
    for (let n = 0; n <= this.stage; n++) {
      this.turn(a);
      const { face } = this;
      const far = face > 0 ? right - this.x : this.x - left;
      const last = 52 - this.stage * 12;
      this.warn('lane', this.x + (face * far) / 2, floor, far, 46, last, face);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        const u = ease(i / 16);
        if (Math.abs(this.x - face - this.middle) < 320 - EDGE)
          this.x -= face * 0.5;
        // Head down, and it scrapes the floor with its feet.
        pose.legs += Math.sin(i * 0.8) > 0 ? 0.55 : -0.1;
        pose.nod = 0.75 * u;
        pose.brow = 1;
        pose.bite = 0.25 * u;
        this.tilt = face * 0.07 * u;
        this.squash = 1 - 0.08 * u;
        if (i % 6 === 0) a.burst(this.x - face * 40, floor, 3, DUST, 2);
        yield;
      }
      this.tilt = -face * 0.04;
      this.squash = 1;
      pose.bite = 0.7;
      a.sound.swing();
      for (let v = 1.6; ; v = Math.min(5.4 + this.stage, v + 0.24)) {
        this.x += face * v;
        pose.legs += v * 0.13;
        this.y = floor - Math.abs(Math.sin(pose.legs)) * 2;
        if (this.t % 3 === 0) a.burst(this.x - face * 46, floor, 2, DUST, 1.6);
        if (face > 0 ? this.x > right - EDGE : this.x < left + EDGE) break;
        yield;
      }
      this.x = this.clamp(this.x, EDGE);
      this.y = floor;
      this.tilt = pose.bite = 0;
      a.shake(18);
      a.sound.boom();
      a.burst(this.x + face * 56, floor - 24, 22, [...DUST, '#ffc93d'], 3.4);
      for (let i = 0; i < 12; i++) {
        // Its whole weight runs up into the wall.
        this.squash = 1 + Math.sin((i / 12) * Math.PI) * 0.22;
        pose.nod = 0.8 * (1 - i / 12);
        yield;
      }
      this.squash = 1;
      if (n === this.stage) yield* this.topple(a, 124 - this.stage * 25);
      else yield* wait(10);
    }
  }
  /** Knocked itself over: now is the time. */
  private *topple(a: Arena, ticks: number): Script {
    const { floor } = this.ring;
    const { pose, face } = this;
    this.dazed = ticks + 22;
    for (let i = 1; i <= 22; i++) {
      const u = i / 22;
      this.x = this.clamp(this.x - face * 1.2, EDGE);
      this.y = floor - Math.sin(u * Math.PI) * 30;
      pose.over = ease(u);
      yield;
    }
    this.y = floor;
    a.sound.stomp();
    a.shake(8);
    a.burst(this.x, floor, 12, DUST, 2);
    while (this.dazed > 18) {
      // Rocks to and fro on its back.
      this.tilt = Math.sin(this.t / 6) * 0.07;
      pose.brow = 0;
      pose.nod = Math.sin(this.t / 9) * 0.3;
      yield;
    }
    for (let i = 1; i <= 18; i++) {
      const u = i / 18;
      this.tilt *= 0.8;
      pose.over = 1 - ease(u);
      this.y = floor - Math.sin(u * Math.PI) * 26;
      yield;
    }
    pose.over = this.tilt = pose.nod = 0;
    pose.brow = 0.6;
    this.y = floor;
  }

  /** Jumps to where he stands, and the ground shakes. */
  private *leap(a: Arena, times: number): Script {
    const { floor } = this.ring;
    const { pose } = this;
    for (let n = 0; n < times; n++) {
      this.turn(a);
      for (let i = 0; i < 24; i++) {
        this.squash = 1 - ease(i / 18) * 0.26 + Math.sin(i * 1.6) * 0.012;
        pose.nod = -0.4 * ease(i / 18);
        yield;
      }
      const from = this.x;
      const to = this.clamp(a.me.x + a.me.vx * 12, EDGE);
      const last = 56 - this.stage * 6;
      this.warn('floor', to, floor, 116, 0, last + 2);
      a.sound.bounce();
      a.burst(this.x, floor, 14, DUST, 2.6);
      for (let i = 1; i <= last; i++) {
        const u = i / last;
        this.x = from + (to - from) * u;
        this.y = floor - Math.sin(u * Math.PI) * 104;
        this.squash = 1 + Math.abs(u - 0.5) * 0.28;
        this.tilt = Math.sin(u * Math.PI * 2) * -0.16 * this.face;
        // Its wings only help a little.
        pose.open = Math.sin(u * Math.PI) * 0.5;
        pose.fly = pose.open;
        pose.curl = Math.sin(u * Math.PI) * 0.6;
        yield;
      }
      this.tilt = pose.open = pose.fly = pose.curl = 0;
      this.y = floor;
      this.shock(this.x, 2.4 + this.stage * 0.5, 15);
      yield* this.fall(a, 0);
      yield* wait(8);
    }
  }

  /** Comes up close and closes its jaws. */
  private *snip(a: Arena): Script {
    const { floor } = this.ring;
    const { pose } = this;
    for (let n = 0; n < 2 + this.stage; n++) {
      this.turn(a);
      const { face } = this;
      for (let i = 0; i < 70 && Math.abs(a.me.x - this.x) > 116; i++) {
        const v = 1.3 + this.stage * 0.6;
        this.x = this.clamp(this.x + face * v, EDGE);
        pose.legs += v * 0.13;
        pose.nod = Math.sin(pose.legs * 2) * 0.1;
        yield;
      }
      const last = 34 - this.stage * 6;
      this.warn('floor', this.x + face * 80, floor, 62, 0, last);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        const u = ease(i / (last - 8));
        pose.bite = u;
        pose.nod = -0.7 * u + Math.sin(i * 1.5) * 0.03;
        pose.brow = u;
        this.tilt = face * -0.08 * u;
        this.squash = 1 - 0.1 * u;
        yield;
      }
      const from = this.x;
      a.sound.swing();
      for (let i = 1; i <= 7; i++) {
        this.x = this.clamp(from + face * 46 * ease(i / 6), EDGE);
        pose.bite = 1 - ease(i / 7);
        pose.nod = -0.7 + 1.3 * ease(i / 5);
        this.tilt = face * 0.06;
        this.squash = 1.05;
        yield;
      }
      a.sound.clink();
      a.shake(8);
      a.burst(this.x + face * 76, floor - 18, 8, ['#ffffff', '#ffe08a'], 2.6);
      for (let i = 0; i < 16; i++) {
        this.squash = 1 - Math.sin((i / 16) * Math.PI) * 0.06;
        this.tilt *= 0.85;
        yield;
      }
      this.squash = 1;
    }
    // Bit into the floor, and has to pull.
    this.dazed = 56;
    for (let i = 0; i < 56; i++) {
      pose.nod = 0.7 - Math.abs(Math.sin(i / 7)) * 0.25;
      this.tilt = this.face * 0.05 * Math.sin(i / 7);
      if (i % 22 === 10) a.burst(this.x + this.face * 66, floor, 4, DUST, 1.6);
      yield;
    }
    this.tilt = pose.nod = 0;
  }

  /** Lobs eggs; from each comes a little one. */
  private *lay(a: Arena): Script {
    if (a.crowd > 3) return yield* this.leap(a, 1);
    const { floor } = this.ring;
    const { pose } = this;
    this.turn(a);
    const spots = [0, 1, 2].map((i) =>
      this.clamp(a.me.x + (i - 1) * 74 + (Math.random() - 0.5) * 20, 20)
    );
    for (const x of spots) this.warn('floor', x, floor, 24, 0, 84);
    for (let i = 0; i < 34; i++) {
      // Heaves, twice, before anything comes.
      const u = ease(i / 30);
      pose.nod = 0.5 * Math.sin(i * 0.37) * (1 - u) - 0.8 * u;
      this.squash = 1 + Math.sin(i * 0.37) * 0.07;
      this.tilt = -this.face * 0.13 * u;
      pose.bite = Math.max(0, Math.sin(i * 0.37)) * 0.5 + u * 0.4;
      if (i % 4 === 0)
        a.burst(this.x + this.face * 66, this.y - 34, 2, ['#b8d86a'], 1.2);
      yield;
    }
    this.squash = 1;
    for (const [i, x] of spots.entries()) {
      const [x0, y0] = [this.x + this.face * 60, this.y - 38];
      const last = 46;
      const shot = makeShot({
        look: 'egg',
        r: 8,
        x: x0,
        y: y0,
        vx: (x - x0) / last,
        vy: (floor - 6 - y0) / last - 0.09 * last,
        pull: 0.18,
        then: (ex) => {
          a.burst(ex, floor - 4, 12, ['#b8d86a', '#e8f8a8', '#5e8a24'], 2.4);
          if (a.crowd < 4) a.spawn('walk', 'bug', ex, floor);
        },
      });
      a.shoot(this.volley.add(shot, (p, sx, sy) => drawEgg(p, sx, sy, shot.t)));
      a.sound.swing();
      for (let k = 0; k < 9; k++) {
        // The head snaps forward with each of them.
        const v = Math.sin(((k + 1) / 9) * Math.PI);
        pose.nod = -0.7 + 1.1 * v;
        pose.bite = 0.4 + v * 0.6;
        this.tilt = -this.face * 0.1 * (1 - v) * (i < 2 ? 1 : 1 - k / 9);
        yield;
      }
    }
    this.tilt = pose.bite = pose.nod = 0;
  }

  /** Comes across low, where a platform helps, or high, where the floor does. */
  private *sweep(a: Arena): Script {
    const { left, right, floor } = this.ring;
    const { pose } = this;
    yield* this.lift(a);
    let high = Math.random() < 0.5;
    for (let n = 0; n < 2; n++) {
      const way = this.x < this.middle ? 1 : -1;
      const from = way > 0 ? left + EDGE : right - EDGE;
      const y = high ? floor - 46 : floor - 1;
      this.warn('lane', this.middle, y, right - left, 50, 56, way);
      a.sound.warn();
      yield* this.glide(from, y - 50, 28);
      this.face = way;
      yield* this.glide(from - way * 6, y, 28);
      a.sound.swing();
      pose.brow = 1;
      for (let v = 3; way > 0 ? this.x < right - EDGE : this.x > left + EDGE;) {
        v = Math.min(7.2, v + 0.3);
        this.x += way * v;
        this.tilt = way * 0.12;
        pose.bite = 0.5 + Math.sin(this.t) * 0.3;
        if (!high && this.t % 2)
          a.burst(this.x - way * 50, floor, 2, DUST, 1.8);
        yield;
      }
      this.x = this.clamp(this.x, EDGE);
      this.tilt = pose.bite = 0;
      high = !high;
    }
    yield* this.down(a);
  }
  /** Flies along the roof and lets coals fall. */
  private *bombs(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.lift(a);
    const way = this.x < this.middle ? 1 : -1;
    const drops = [0.12, 0.28, 0.44, 0.6, 0.76, 0.92].map(
      (u) => (way > 0 ? left : right) + way * u * (right - left)
    );
    // One gap to stand in, near him.
    const safe = drops.reduce((b, x) =>
      Math.abs(x - a.me.x) < Math.abs(b - a.me.x) ? x : b
    );
    const list = drops.filter((x) => x !== safe);
    for (const x of list) this.warn('column', x, floor, 26, 150, 66, 1);
    a.sound.warn();
    yield* this.glide(way > 0 ? left + EDGE : right - EDGE, floor - 96, 50);
    this.face = way;
    const end = way > 0 ? right - EDGE : left + EDGE;
    while (list.length) {
      this.x = way > 0 ? Math.min(end, this.x + 5) : Math.max(end, this.x - 5);
      this.tilt = way * 0.1;
      // The first ones hang behind it, the last ones in front.
      if (this.x === end || (this.x - list[0]) * way > 0) {
        const x = list.shift() as number;
        const shot = makeShot({
          look: 'ember',
          r: 7,
          x,
          y: this.y - 12,
          vx: 0,
          vy: 1,
          pull: 0.26,
          then: () =>
            this.wave({ look: 'flame', x, y: floor, w: 24, h: 40, life: 60 }),
        });
        a.shoot(
          this.volley.add(shot, (p, sx, sy) => drawCoal(p, sx, sy, shot.t))
        );
        a.sound.bounce();
        this.pose.nod = 0.5;
      }
      this.pose.nod *= 0.9;
      yield;
    }
    this.tilt = 0;
    yield* this.down(a);
  }
  private *glide(x: number, y: number, ticks: number): Script {
    const from = { x: this.x, y: this.y };
    if (Math.abs(x - from.x) > 20) this.face = Math.sign(x - from.x);
    for (let i = 1; i <= ticks; i++) {
      const u = ease(i / ticks);
      this.x = from.x + (x - from.x) * u;
      this.y = from.y + (y - from.y) * u;
      this.tilt = ((x - from.x) / 900) * Math.sin(u * Math.PI);
      yield;
    }
  }
  private *lift(a: Arena): Script {
    const { pose } = this;
    a.sound.warn();
    for (let i = 0; i < 30; i++) {
      // The cases first, then the wings, and then it is off.
      pose.open = ease(i / 12);
      pose.fly = ease((i - 8) / 14);
      this.squash = 1 - Math.sin((i / 30) * Math.PI) * 0.18;
      if (i % 4 === 0) a.burst(this.x, this.ring.floor, 4, DUST, 3);
      yield;
    }
    this.squash = 1;
    yield* this.glide(this.x, this.ring.floor - 96, 34);
  }
  private *down(a: Arena): Script {
    const { pose } = this;
    this.warn('floor', this.x, this.ring.floor, 116, 0, 44);
    yield* this.glide(this.x, Math.min(this.y, this.ring.floor - 70), 24);
    for (let i = 0; i < 10; i++) {
      pose.fly = 1 - i / 10;
      pose.open = 1 - ease(i / 10) * 0.7;
      yield;
    }
    pose.fly = 0;
    yield* this.fall(a, 1);
    pose.open = 0;
  }

  /** The case splits, and out come wings. */
  protected *change(a: Arena): Script {
    const { pose } = this;
    const { floor } = this.ring;
    const from = { y: this.y, over: pose.over, open: pose.open, fly: pose.fly };
    for (let i = 0; i < 54; i++) {
      const u = ease(i / 26);
      this.y = from.y + (floor - from.y) * u;
      pose.over = from.over * (1 - u);
      pose.open = from.open * (1 - u);
      pose.fly = from.fly * (1 - u);
      pose.curl *= 0.9;
      this.squash += (1 - this.squash) * 0.2;
      // Something wants out.
      this.tilt = Math.sin(i * 1.3) * 0.05 * u;
      pose.nod = 0.7 * u;
      pose.bite = 0;
      if (i % 9 === 4) {
        a.shake(6 + i / 6);
        a.sound.clink();
        pose.open = 0.12;
        a.burst(this.x, this.y - 40, 9, ['#ffb040', '#fff4b0', '#e0403c'], 3);
      }
      yield;
    }
    this.tilt = 0;
    pose.rage = 1;
    a.sound.boom();
    a.shake(24);
    a.burst(this.x, this.y - 34, 40, ['#ffb040', '#fff4b0', '#e0403c'], 5);
    for (let i = 0; i < 12; i++)
      this.pieces.throw(
        shellBits[i % shellBits.length],
        this.x + (i - 6) * 7,
        this.y - 44,
        (i - 5.5) * 0.6,
        -3 - Math.random() * 3
      );
    for (let i = 0; i < 40; i++) {
      pose.open = ease(i / 6) * (1.12 - 0.12 * ease((i - 6) / 8));
      pose.fly = ease((i - 6) / 14);
      pose.nod = 0.7 - ease(i / 12);
      this.y = floor - ease((i - 8) / 30) * 52;
      yield;
    }
    yield* this.scream(a);
    yield* this.down(a);
  }
  private *scream(a: Arena): Script {
    const { pose } = this;
    a.sound.roar();
    for (let i = 0; i < 46; i++) {
      const out = Math.min(1, i / 6, (46 - i) / 8);
      pose.bite = out * (0.8 + Math.sin(i * 1.2) * 0.2);
      pose.nod = -0.3 - 0.5 * out;
      this.tilt = Math.sin(i * 1.1) * 0.03 * out;
      if (i % 5 === 0) a.shake(9);
      yield;
    }
    pose.bite = pose.nod = this.tilt = 0;
  }

  /** On its back, legs in the air; then there is light inside it. */
  protected override *death(a: Arena): Script {
    const { pose } = this;
    const { floor } = this.ring;
    const from = { y: this.y, over: pose.over };
    a.sound.roar();
    for (let i = 1; i <= 40; i++) {
      const u = i / 40;
      this.y = from.y + (floor - from.y) * ease(u) - Math.sin(u * Math.PI) * 34;
      this.x = this.clamp(this.x - this.face * 0.6, EDGE);
      pose.over = from.over + (1 - from.over) * ease(u);
      pose.open *= 0.86;
      pose.fly *= 0.86;
      pose.curl = 0;
      pose.bite = 0.9;
      pose.brow = 0;
      this.tilt *= 0.8;
      this.squash += (1 - this.squash) * 0.2;
      if (i % 9 === 0) a.burst(this.x, this.y - 30, 8, DUST, 2.4);
      yield;
    }
    this.y = floor;
    a.sound.boom();
    a.shake(16);
    a.burst(this.x, floor, 18, DUST, 2.6);
    for (let i = 0; i < 90; i++) {
      // The legs give up, one twitch after the other.
      const u = i / 90;
      pose.curl = Math.min(1, ease(i / 50) + (i % 23 < 4 && i < 70 ? -0.4 : 0));
      pose.bite = 0.9 * (1 - ease(i / 40));
      this.tilt = Math.sin(i * 1.4) * 0.05 * u;
      this.squash = 1 + Math.sin(i * 0.9) * 0.08 * u * u;
      this.flash = i % 16 < 16 * u * u ? 2 : 0;
      if (i > 30 && i % Math.round(14 - 9 * u) === 0) {
        a.burst(
          this.x + (Math.random() - 0.5) * 90,
          this.y - 12 - Math.random() * 36,
          7,
          ['#fff4dc', '#ffc93d', '#f07f2e'],
          2.6
        );
        a.sound.stomp();
        a.shake(4 + u * 8);
      }
      yield;
    }
    this.flash = 0;
    this.gone = true;
    a.sound.boom();
    a.shake(30);
    const at = this.y - 28;
    a.burst(this.x, at, 70, ['#fff4dc', '#ffc93d', '#8fffe0', '#f0584a'], 6);
    for (const [i, bit] of [...bugBits, ...shellBits, ...shellBits].entries()) {
      const way = (i % 2 ? 1 : -1) * (0.6 + Math.random() * 3);
      this.pieces.throw(
        bit,
        this.x + way * 9,
        at,
        way,
        -3.5 - Math.random() * 3,
        96,
        Math.PI,
        i < 4 ? 20 : 6
      );
    }
    yield* wait(84);
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    if (this.gone) return;
    p.g.scale(-this.face, 1);
    // Its middle is between the jaws and the tail.
    p.g.translate(11, 0);
    drawBug(p, t, this.pose);
  }
  override draw(p: Pen, camX: number, camY: number, t: number) {
    if (this.state === 'asleep' || this.state === 'done') return;
    const all = this.waves;
    for (const { look, x, y, vx, t: age, life } of all)
      if (look === 'shock')
        drawQuake(
          p,
          x - camX,
          y - camY,
          Math.sign(vx) || 1,
          Math.max(0, Math.min(1, age / 8, (life - age) / 10)),
          age
        );
    const { g } = p;
    g.save();
    if (this.state === 'intro') {
      // It comes through the roof, not over it.
      g.beginPath();
      g.rect(this.x - camX - 200, this.ring.top - camY, 400, 400);
      g.clip();
    }
    this.waves = all.filter(({ look }) => look !== 'shock');
    super.draw(p, camX, camY, t);
    this.waves = all;
    g.restore();
    this.pieces.draw(p, camX, camY);
  }
  override drawMarks(p: Pen, camX: number, camY: number, t: number) {
    this.volley.draw(p, camX, camY);
    super.drawMarks(p, camX, camY, t);
  }
  override lights() {
    const [own, ...rest] = super.lights();
    if (!own) return [];
    const color = this.pose.rage ? '#ff9a70' : '#ffd8b0';
    return [{ ...own, y: this.y - 30, r: 130, color }, ...rest];
  }
}
