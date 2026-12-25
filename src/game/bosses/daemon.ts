/* The daemon. */
import { ease, fire, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { makeShot } from '../cast/shots.ts';
import {
  circle,
  claw,
  foreArm,
  halo,
  head,
  jaw,
  pauldron,
  puffs,
  strips,
  torso,
  trident,
  upperArm,
  wings,
} from './art-daemon-conflict.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

/** How it holds itself. Places are seen from its hips, looking right. */
interface Pose {
  /** The hand with the trident, how that is turned, and the other hand. */
  fx: number;
  fy: number;
  tri: number;
  bx: number;
  by: number;
  lean: number;
  nod: number;
  /** Open: 1. */
  jaw: number;
  wing: number;
  /** How far down its hips are. */
  drop: number;
  /** Where its robe streams to. */
  flow: number;
}
const idle: Pose = {
  fx: 33,
  fy: -10,
  tri: 0.08,
  bx: -31,
  by: -18,
  lean: 0,
  nod: 0,
  jaw: 0.08,
  wing: 0.5,
  drop: 0,
  flow: 0,
};
const poses = {
  idle,
  raise: {
    ...idle,
    fx: 22,
    fy: -62,
    tri: -0.55,
    bx: -34,
    by: -42,
    lean: -0.12,
    jaw: 0.3,
    wing: 0.95,
  },
  throw: {
    ...idle,
    fx: 50,
    fy: -36,
    tri: 1.4,
    by: -6,
    lean: 0.2,
    jaw: 1,
    wing: 0.45,
    flow: 0.25,
  },
  cast: {
    ...idle,
    fx: 31,
    fy: -64,
    tri: 0,
    bx: -31,
    by: -64,
    nod: -0.12,
    jaw: 0.9,
    wing: 1,
  },
  slam: {
    ...idle,
    fx: 40,
    fy: 0,
    tri: 0,
    bx: -38,
    by: 0,
    lean: 0.06,
    nod: 0.16,
    jaw: 0.6,
    wing: 0.25,
    drop: 8,
  },
  coil: {
    ...idle,
    fx: -4,
    fy: -48,
    tri: -1.35,
    bx: -30,
    by: -30,
    lean: -0.24,
    nod: 0.15,
    jaw: 0.4,
    wing: 0.9,
    drop: 5,
  },
  slash: {
    ...idle,
    fx: 52,
    fy: -14,
    tri: 1.95,
    bx: -36,
    by: -24,
    lean: 0.3,
    nod: -0.1,
    jaw: 1,
    wing: 0.35,
    drop: 6,
    flow: 0.4,
  },
  brace: {
    ...idle,
    fx: 14,
    fy: -16,
    tri: 1.45,
    bx: -34,
    by: -34,
    lean: -0.3,
    nod: 0.3,
    jaw: 0.3,
    wing: 1,
    drop: 16,
    flow: -0.3,
  },
  fly: {
    ...idle,
    fx: 16,
    fy: -62,
    tri: 0.34,
    bx: -26,
    by: -44,
    lean: 1.2,
    nod: -0.9,
    jaw: 1,
    wing: 0.2,
    drop: 14,
    flow: 1.3,
  },
  dazed: {
    ...idle,
    fx: 31,
    fy: -4,
    tri: 0.3,
    bx: -26,
    by: 0,
    lean: 0.18,
    nod: 0.36,
    jaw: 0.6,
    wing: 0.04,
    drop: 20,
  },
  roar: {
    ...idle,
    fx: 50,
    fy: -46,
    tri: 0.5,
    bx: -50,
    by: -46,
    lean: -0.08,
    nod: -0.22,
    jaw: 1,
    wing: 1,
  },
  wrap: {
    ...idle,
    fx: 14,
    fy: -26,
    tri: 0.05,
    bx: -14,
    by: -26,
    nod: 0.3,
    jaw: 0,
    wing: 0,
    drop: 4,
  },
  plunge: {
    ...idle,
    fx: 30,
    fy: -34,
    tri: Math.PI,
    bx: -32,
    by: -60,
    nod: 0.3,
    jaw: 0.5,
    wing: 1,
  },
  empty: {
    ...idle,
    fx: 40,
    fy: -14,
    tri: Math.PI,
    bx: -40,
    by: -14,
    lean: 0.12,
    nod: 0.2,
    jaw: 0.5,
    wing: 0.6,
  },
} satisfies Record<string, Pose>;

const SMOKE = ['#6c3494', '#9a58bc', '#32144e'];
const FIRE = ['#ffc93d', '#f07f2e', '#fff4b0'];
const glow = halo('#ff783c', 72);

export class Daemon extends Boss {
  readonly name = 'the daemon';
  readonly line = 'Runs in the background, and holds a grudge';
  readonly max = 66;
  readonly stages = 3;
  /** 0 is smoke, 1 is all there. */
  private here = 1;
  private charge = 0;
  private aim = 0;
  private pose: Pose = { ...idle };
  private to: Pose = idle;
  private rate = 0.18;
  /** Stretched out along a lane. */
  private flying = false;
  /** Where the smoke has been. */
  private smoke: { x: number; y: number; t: number }[] = [];
  /** The trident, once it has left its hand. */
  private spear?: { x: number; y: number; stuck: number };
  /** The circle it comes out of, and how far it has come. */
  private ring0 = 0;
  /** Painted for the first time one by one, before it shows itself. */
  private fresh = [
    ...Object.values(wings),
    ...strips,
    ...puffs,
    torso,
    pauldron,
    upperArm,
    foreArm,
    claw,
    head,
    jaw,
    trident,
    glow,
  ];
  /** How much of it has fallen apart. */
  private ash = 0;
  /** Children it forked: they copy it, one hit and they are gone. */
  private forks: { x: number; y: number; from: number; t: number }[] = [];

  protected body() {
    return this.flying ? { w: 84, h: 46 } : { w: 42, h: 96 };
  }
  /** The skull is much narrower than the wings. */
  protected override heads() {
    return [{ x: this.x + this.face * 14, y: this.y - 92, w: 48 }];
  }
  protected place() {
    this.x = this.middle;
    this.y = this.ring.floor - 26;
    this.here = 0;
    this.forks = [];
    this.smoke = [];
    this.spear = undefined;
    this.flying = false;
    this.charge = this.ring0 = this.ash = 0;
    this.pose = { ...poses.wrap };
    this.strike('wrap');
  }
  /** Takes up a pose: quickly, or with some weight. */
  private strike(name: keyof typeof poses, rate = 0.18) {
    this.to = poses[name];
    this.rate = rate;
  }
  /** Where the points of the trident are. */
  private tip() {
    const { fx, fy, tri } = this.pose;
    return {
      x: this.x + this.face * (fx + Math.sin(tri) * 56),
      y: this.y - 36 + fy - Math.cos(tri) * 56,
    };
  }
  protected override reached(x: number, y: number, r: number) {
    if (this.here < 0.6) return false;
    const hit = this.forks.findIndex(
      (f) => Math.abs(f.x - x) < 21 + r && y > f.y - 96 && y < f.y + r
    );
    if (hit >= 0) {
      this.gone.push(this.forks[hit]);
      this.forks.splice(hit, 1);
    }
    return super.reached(x, y, r);
  }
  private gone: { x: number; y: number }[] = [];
  override touches(x: number, y: number) {
    const { spear } = this;
    if (
      spear &&
      !spear.stuck &&
      this.state === 'fight' &&
      Math.abs(spear.x - x) < 17 &&
      y > spear.y - 30 &&
      y - 14 < spear.y + 66
    ) {
      this.force = 2;
      return spear.x;
    }
    if (this.here < 0.8) {
      const { x: home } = this;
      this.x = -1e4;
      const at = super.touches(x, y);
      this.x = home;
      return at;
    }
    return super.touches(x, y);
  }
  /** Trident first, all the way across. */
  protected override get heavy() {
    return this.flying;
  }
  protected override rest() {
    return 34 - this.stage * 13;
  }
  override step(a: Arena) {
    for (const { x, y } of this.gone.splice(0)) {
      a.burst(x, y - 46, 34, SMOKE, 3);
      a.sound.stomp();
    }
    if (this.state === 'fight' && !this.dazed && this.here > 0.9)
      this.face = Math.sign(a.me.x - this.x) || 1;
    const { pose, to } = this;
    for (const key of Object.keys(pose) as (keyof Pose)[])
      pose[key] += (to[key] - pose[key]) * this.rate;
    for (const puff of this.smoke) puff.t++;
    for (const fork of this.forks) fork.t++;
    this.smoke = this.smoke.filter(({ t }) => t < 22);
    if (this.here < 0.5 && this.state === 'fight' && this.t % 2)
      this.smoke.push({ x: this.x, y: this.y - 44, t: 0 });
    return super.step(a);
  }

  protected *entrance(a: Arena): Script {
    const { floor } = this.ring;
    a.sound.warn();
    // Five flames, and a circle between them.
    for (let i = 0; i < 5; i++) {
      this.wave({
        look: 'flame',
        x: this.middle + (i - 2) * 46,
        y: floor,
        w: 14,
        h: 34,
        life: 150 - i * 8,
      });
      for (let k = 0; k < 8; k++) {
        this.ring0 = (i * 8 + k) / 40;
        yield;
      }
    }
    // It rises out of the ground, wrapped up in its wings.
    this.here = 1;
    this.y = floor + 140;
    for (let i = 0; i < 64; i++) {
      this.y = floor + 140 - ease(i / 62) * 166;
      if (i % 5 === 0) {
        a.shake(4);
        a.burst(this.middle, floor - 4, 5, FIRE, 2.6);
      }
      yield;
    }
    yield* wait(10);
    this.strike('roar', 0.24);
    yield* wait(8);
    a.sound.roar();
    a.shake(26);
    a.burst(this.x, this.y - 60, 40, [...FIRE, ...SMOKE], 4);
    for (let i = 0; i < 46; i++) {
      this.charge = Math.min(1, i / 12);
      this.ring0 = 1 - i / 46;
      yield;
    }
    this.charge = this.ring0 = 0;
    this.strike('idle');
  }
  private *appear(a: Arena, ticks: number): Script {
    for (let i = 1; i <= ticks; i++) {
      this.here = i / ticks;
      if (i % 3 === 0) a.burst(this.x, this.y - 46, 3, SMOKE, 2);
      yield;
    }
  }
  private *vanish(a: Arena): Script {
    this.strike('wrap', 0.4);
    a.burst(this.x, this.y - 46, 16, SMOKE, 2.4);
    a.sound.swing();
    for (let i = 1; i <= 10; i++) {
      this.here = 1 - i / 10;
      yield;
    }
  }
  /** As a ball of fire and smoke to somewhere else. */
  private *travel(x: number, y: number, ticks: number): Script {
    const from = { x: this.x, y: this.y };
    const over = Math.min(26, Math.abs(x - from.x) * 0.12);
    for (let i = 1; i <= ticks; i++) {
      const u = ease(i / ticks);
      this.x = from.x + (x - from.x) * u;
      this.y = from.y + (y - from.y) * u - Math.sin(u * Math.PI) * over;
      yield;
    }
  }
  private *move(a: Arena, x: number, y: number, ticks = 14): Script {
    yield* this.vanish(a);
    yield* this.travel(this.clamp(x, 34), y, 14);
    this.face = Math.sign(a.me.x - this.x) || 1;
    this.strike('idle', 0.25);
    yield* this.appear(a, ticks);
  }

  protected moves(a: Arena) {
    const list = [
      () => this.fan(a),
      () => this.pillars(a),
      () => this.slashes(a),
      () => this.dash(a),
      () => this.plunge(a),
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
    const { middle } = this;
    // Far off, but never out of sight.
    const x =
      a.me.x > middle
        ? Math.max(left + 60, a.me.x - 190)
        : Math.min(right - 60, a.me.x + 190);
    yield* this.move(a, x, floor - 24);
    for (let n = 0; n < 2 + this.stage; n++) {
      const last = 38 - this.stage * 6;
      this.strike('raise');
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.charge = i / last;
        // The line it throws along stops moving a moment before.
        if (i < last - 12)
          this.aim = Math.atan2(a.me.y - 8 - (this.y - 72), a.me.x - this.x);
        yield;
      }
      this.strike('throw', 0.45);
      yield* wait(3);
      const count = 3 + this.stage + (n % 2);
      for (let k = 0; k < count; k++) {
        const way = this.aim + (k - (count - 1) / 2) * 0.24;
        a.shoot(
          makeShot({
            look: 'fork',
            x: this.x + Math.cos(way) * 40,
            y: this.y - 72 + Math.sin(way) * 40,
            vx: Math.cos(way) * 4.2,
            vy: Math.sin(way) * 4.2,
          })
        );
      }
      a.sound.swing();
      this.charge = 0;
      yield* wait(14);
    }
    this.strike('idle');
  }

  /** The trident comes down from above him, and has to be pulled out again. */
  private *plunge(a: Arena): Script {
    const { floor } = this.ring;
    const throws = 1 + this.stage;
    for (let n = 0; n < throws; n++) {
      yield* this.move(
        a,
        a.me.x + (a.me.x > this.middle ? -90 : 90),
        floor - 30,
        10
      );
      this.strike('plunge', 0.2);
      a.sound.warn();
      const last = 46 - this.stage * 6;
      this.warn('column', a.me.x, floor, 36, 180, last, 1);
      const mark = this.marks[this.marks.length - 1];
      const from = this.y;
      for (let i = 0; i < last; i++) {
        // It follows him, and then it has made up its mind.
        if (i < last - 18) mark.x += (this.clamp(a.me.x, 30) - mark.x) * 0.2;
        this.charge = i / last;
        this.y = from - ease(i / last) * 14;
        yield;
      }
      this.charge = 0;
      this.spear = { x: mark.x, y: floor - 176, stuck: 0 };
      const { spear } = this;
      this.strike('empty', 0.35);
      a.sound.swing();
      for (let v = 5; spear.y < floor - 62; v += 0.8) {
        spear.y = Math.min(floor - 62, spear.y + v);
        yield;
      }
      spear.stuck = 1;
      a.sound.boom();
      a.shake(14);
      a.burst(spear.x, floor - 4, 22, FIRE, 3.4);
      this.shock(spear.x, 2.6 + this.stage * 0.4);
      yield* wait(12);
      // Down to where it is stuck.
      const at = { x: this.x, y: this.y };
      const side = Math.sign(at.x - spear.x) || 1;
      for (let i = 1; i <= 22; i++) {
        const u = ease(i / 22);
        this.x = at.x + (this.clamp(spear.x + side * 34, 30) - at.x) * u;
        this.y = at.y + (floor - at.y) * u;
        yield;
      }
      this.face = -side;
      const pull = n < throws - 1 ? 16 : 74 - this.stage * 10;
      this.strike(n < throws - 1 ? 'empty' : 'dazed', 0.25);
      if (n === throws - 1) this.dazed = pull;
      for (let i = 0; i < pull; i++) {
        spear.stuck = 1 + (i > pull - 14 ? 1 : 0);
        yield;
      }
      this.spear = undefined;
      this.strike('idle', 0.3);
      a.sound.clink();
      a.burst(spear.x, floor - 6, 10, FIRE, 2);
      yield* wait(8);
    }
  }

  /** Fire comes out of the floor, in a row or every other place. */
  private *pillars(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.move(a, this.middle, floor - 26);
    const wide = (right - left) / 12;
    const flare = (i: number, life = 50) => {
      const x = left + (i + 0.5) * wide;
      this.wave({ look: 'flame', x, y: floor, w: 26, h: 74, life });
    };
    for (let n = 0; n < 2 + this.stage; n++) {
      this.strike('cast');
      const last = 46 - this.stage * 7;
      a.sound.warn();
      for (let i = n % 2; i < 12; i += 2)
        this.warn('column', left + (i + 0.5) * wide, floor, 30, 80, last);
      for (let i = 0; i < last; i++) {
        this.charge = i / last;
        yield;
      }
      this.strike('slam', 0.42);
      this.charge = 0;
      a.sound.boom();
      a.shake(9);
      for (let i = n % 2; i < 12; i += 2) flare(i, 42);
      yield* wait(34);
    }
    if (this.stage) {
      // And once more as a row that chases him from one end to the other.
      const way = a.me.x > this.middle ? -1 : 1;
      this.strike('raise');
      for (let i = 0; i < 12; i++) {
        const k = way > 0 ? i : 11 - i;
        this.warn('column', left + (k + 0.5) * wide, floor, 30, 80, 34 + i * 7);
      }
      yield* wait(34);
      this.strike('throw', 0.12);
      for (let i = 0; i < 12; i++) {
        flare(way > 0 ? i : 11 - i, 26);
        a.sound.stomp();
        yield* wait(7);
      }
    }
    this.strike('idle');
  }

  /** Is gone, and then right behind him. */
  private *slashes(a: Arena): Script {
    const { floor } = this.ring;
    for (let n = 0; n < 2 + this.stage; n++) {
      yield* this.vanish(a);
      const side = Math.random() < 0.5 ? -1 : 1;
      yield* this.travel(this.clamp(a.me.x + side * 54, 30), floor, 10);
      this.face = Math.sign(a.me.x - this.x) || 1;
      const { face } = this;
      const last = 34 - this.stage * 4;
      this.strike('coil', 0.24);
      this.warn('floor', this.x + face * 46, floor, 92, 0, last);
      a.sound.warn();
      for (let i = 1; i <= last; i++) {
        this.here = Math.min(1, i / 10);
        this.charge = i / last;
        this.face = face;
        yield;
      }
      a.sound.swing();
      this.charge = 0;
      this.strike('slash', 0.5);
      yield* wait(2);
      this.wave({
        look: 'slash',
        x: this.x + face * 38,
        y: floor,
        w: 92,
        h: 60,
        vx: face * 0.001,
        life: 14,
      });
      for (let i = 0; i < 14; i++) {
        this.face = face;
        yield;
      }
      yield* wait(8);
    }
    this.strike('dazed', 0.15);
    this.dazed = 56 - this.stage * 8;
    yield* wait(this.dazed);
    this.strike('idle');
  }

  /** Along the ground, over it, along the ground: roll, jump, or do both. */
  private *dash(a: Arena): Script {
    const { left, right, floor } = this.ring;
    for (let n = 0; n < 2 + this.stage; n++) {
      const way = a.me.x > this.middle ? 1 : -1;
      const low = n % 2 === 0;
      yield* this.move(
        a,
        way > 0 ? left + 40 : right - 40,
        floor - (low ? 0 : 24),
        10
      );
      const last = 34 - this.stage * 5;
      this.strike('brace', 0.24);
      this.warn('lane', this.middle, this.y, right - left, 48, last, way);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.charge = i / last;
        this.face = way;
        if (i === last - 5) this.strike('fly', 0.4);
        yield;
      }
      this.flying = true;
      a.sound.swing();
      for (let v = 5; way > 0 ? this.x < right - 40 : this.x > left + 40;) {
        v = Math.min(9, v + 0.4);
        this.x += way * v;
        this.face = way;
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
      this.charge = 0;
      this.flying = false;
    }
    this.strike('dazed', 0.2);
    this.y = Math.min(floor, this.y);
    this.dazed = 60 - this.stage * 10;
    for (; this.dazed > 0;) {
      this.y += (floor - this.y) * 0.2;
      yield;
    }
    this.strike('idle');
  }

  /** Now there are three. Only one of them has fire in its eyes. */
  private *fork(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.vanish(a);
    const spots = [left + 90, this.middle, right - 90];
    const own = Math.floor(Math.random() * 3);
    const from = this.x;
    this.forks = spots
      .filter((_, i) => i !== own)
      .map((x) => ({ x, y: floor - 24, from, t: 0 }));
    yield* this.travel(spots[own], floor - 24, 20);
    yield* this.appear(a, 18);
    for (let n = 0; n < 3; n++) {
      this.strike('raise');
      a.sound.warn();
      for (let i = 0; i < 40 - this.stage * 5; i++) {
        this.charge = i / 40;
        yield;
      }
      for (const from of [this, ...this.forks]) {
        const way = Math.atan2(a.me.y - 8 - (from.y - 72), a.me.x - from.x);
        for (const off of this.stage > 1 ? [-0.18, 0.18] : [0])
          a.shoot(
            makeShot({
              look: 'fork',
              x: from.x,
              y: from.y - 72,
              vx: Math.cos(way + off) * 3.6,
              vy: Math.sin(way + off) * 3.6,
            })
          );
      }
      a.sound.swing();
      this.strike('throw', 0.45);
      this.charge = 0;
      yield* wait(18);
    }
    this.strike('idle');
    for (const f of this.forks) this.gone.push(f);
    this.forks = [];
  }

  /** Slow ones that follow him; hitting them sends them back. */
  private *skulls(a: Arena): Script {
    yield* this.move(a, this.middle, this.ring.floor - 26);
    for (let n = 0; n < 2 + this.stage; n++) {
      this.strike('cast', 0.22);
      for (let i = 0; i < 26; i++) {
        this.charge = i / 26;
        yield;
      }
      a.shoot(
        makeShot({
          look: 'skull',
          x: this.x + this.face * 34,
          y: this.y - 92,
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
      this.strike('throw', 0.35);
      yield* wait(30);
    }
    this.strike('idle');
    yield* wait(50);
  }

  /** Everything at once, and nothing at all to stand on for long. */
  private *inferno(a: Arena): Script {
    const { left, right, floor } = this.ring;
    yield* this.move(a, this.middle, floor - 30);
    this.strike('roar', 0.25);
    a.sound.roar();
    a.shake(20);
    const wide = (right - left) / 10;
    let gap = Math.floor((a.me.x - left) / wide);
    for (let n = 0; n < 5; n++) {
      gap = Math.max(0, Math.min(9, gap + (Math.random() < 0.5 ? -1 : 1)));
      if (gap < 1) gap = 1;
      if (gap > 8) gap = 8;
      const last = 52 - n * 3;
      this.strike('cast');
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
      this.strike('slam', 0.42);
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
    this.strike('dazed', 0.12);
    this.dazed = 130;
    const y = this.y;
    for (let i = 0; i < 130; i++) {
      this.y = y + (floor - y) * Math.min(1, (i / 26) ** 2);
      yield;
    }
    this.strike('idle');
  }

  protected *change(a: Arena): Script {
    this.forks = [];
    this.spear = undefined;
    this.flying = false;
    this.here = 1;
    this.strike('wrap', 0.1);
    const y = this.y;
    for (let i = 0; i < 50; i++) {
      this.x += Math.sin(i * 1.4) * 1.6;
      this.y = y + (this.ring.floor - 26 - y) * ease(i / 40);
      this.charge = i / 50;
      if (i % 6 === 0) a.burst(this.x, this.y - 50, 7, [...FIRE, ...SMOKE], 3);
      if (i % 12 === 0) a.shake(8);
      yield;
    }
    this.strike('roar', 0.4);
    a.sound.roar();
    a.sound.boom();
    a.shake(30);
    // A ring of fire that goes out from it.
    for (let k = 0; k < 16; k++) {
      const way = (k / 16) * Math.PI * 2;
      a.burst(
        this.x + Math.cos(way) * 26,
        this.y - 50 + Math.sin(way) * 26,
        3,
        ['#ffc93d', '#f07f2e', '#fff4b0'],
        3.4
      );
    }
    yield* wait(44);
    this.charge = 0;
    this.strike('idle');
  }

  /** It is killed like any process: falls on its knees and comes apart. */
  protected override *death(a: Arena): Script {
    const { floor } = this.ring;
    this.forks = [];
    this.spear = undefined;
    this.flying = false;
    this.here = 1;
    this.charge = 0;
    this.strike('roar', 0.3);
    a.sound.roar();
    const from = this.y;
    for (let i = 0; i < 34; i++) {
      this.y = from + (floor - from) * ease(i / 30);
      this.flash = i % 10 < 5 ? 2 : 0;
      if (i % 9 === 0) a.burst(this.x, this.y - 50, 8, FIRE, 3);
      yield;
    }
    a.sound.stomp();
    a.shake(12);
    this.strike('dazed', 0.14);
    // Light breaks out of its chest, and the rest turns into ash.
    for (let i = 0; i < 110; i++) {
      this.ash = i / 110;
      this.charge = this.ash;
      if (i % 4 === 0)
        a.burst(
          this.x + (Math.random() - 0.5) * 60,
          this.y - 20 - Math.random() * 90 * (1 - this.ash),
          4,
          [...FIRE, ...SMOKE],
          1.8
        );
      if (i % 18 === 0) {
        a.shake(6 + i / 12);
        a.sound.stomp();
      }
      if (i === 60) this.strike('roar', 0.12);
      yield;
    }
    a.sound.boom();
    a.shake(30);
    a.burst(this.x, this.y - 50, 90, [...FIRE, ...SMOKE], 5.5);
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    const { g } = p;
    const { floor } = this.ring;
    this.fresh.pop()?.(p, -9999, 0);
    if (this.ring0) {
      g.save();
      g.globalAlpha = Math.min(1, this.ring0 * 1.4);
      const wide = Math.min(1, this.ring0 * 1.6);
      circle(p, 0, floor - this.y - 1, 0, wide, 1);
      g.restore();
    }
    for (const { x, y, t: age } of this.smoke) {
      const u = age / 22;
      const kind = puffs[age < 5 ? 2 : age < 13 ? 1 : 0];
      kind(p, x - this.x, y - this.y - u * 10, age * 0.1 + x);
    }
    const { spear } = this;
    if (spear) {
      const pull = spear.stuck > 1 ? Math.sin(t * 40) * 0.05 : 0;
      const [x, y] = [spear.x - this.x, spear.y - this.y];
      if (!spear.stuck) fire(p, x, y - 26, 7, 46, t, 3);
      trident(p, x, y, Math.PI + pull);
    }
    for (const f of this.forks) {
      const x = f.from + (f.x - f.from) * ease(f.t / 20);
      p.at(x - this.x, f.y - this.y, () =>
        this.form(p, t + f.x, Math.min(1, Math.max(0, f.t - 18) / 16), false)
      );
    }
    // Nothing of it is seen below the ground.
    g.save();
    g.beginPath();
    g.rect(-220, floor - this.y - 400, 440, 401);
    g.clip();
    this.form(p, t, this.here, true);
    g.restore();
  }

  /** The whole of it, or as much as has come out of the smoke. */
  private form(p: Pen, t: number, here: number, real: boolean) {
    const { g } = p;
    if (here <= 0 && this.state !== 'fight') return;
    if (here < 0.75) {
      // A ball of fire with smoke around it.
      const u = 1 - here / 0.75;
      for (let i = 0; i < 6; i++) {
        const a = t * 7 + (i / 6) * Math.PI * 2;
        const far = 9 + here * 44;
        puffs[i % 3](
          p,
          Math.cos(a) * far,
          -44 + Math.sin(a) * far * 0.8,
          a,
          0.4 + u * 0.6
        );
      }
      p.disc(0, -40, 13 * u, '#c8352c');
      p.disc(0, -40, 11 * u, '#f07f2e');
      fire(p, 0, -34, 12 * u, 42 * u, t, 2);
      p.disc(0, -39, 7 * u, '#ffc93d');
      p.disc(0, -38, 4 * u, '#fff4b0');
    }
    if (here <= 0) return;
    g.save();
    const u = ease(here);
    g.globalAlpha = Math.min(1, here * 2.5) * (real ? 1 : 0.9);
    g.translate(0, -44 * (1 - u));
    g.scale(this.face * (0.2 + u * 0.8), 0.2 + u * 0.8);
    this.shape(p, t, real);
    g.restore();
  }

  private shape(p: Pen, t: number, real: boolean) {
    const { g } = p;
    const { pose, charge, stage, dazed, ash } = this;
    const beat = Math.sin(t * 2.6);
    const hips = -36 + pose.drop + beat * 2 * (dazed ? 0.3 : 1);
    const sway = Math.sin(t * 1.9) * 0.05;
    if (charge && real) {
      g.globalAlpha *= Math.min(1, charge * 1.2);
      glow(p, 0, hips - 30);
      g.globalAlpha = 1;
    }
    g.translate(0, p.snap(hips));
    if (ash) g.globalAlpha = 1 - ease((ash - 0.75) * 4);
    // Upper body; the wings beat slowly, and hang when it is dazed.
    g.save();
    g.rotate(pose.lean + sway * 0.4);
    const flap = Math.sin(t * 5.2) * 0.13 * Math.min(1, pose.wing * 2);
    const fold = (1 - pose.wing) * -1.05 + flap;
    const wide = 0.5 + pose.wing * 0.5;
    wings.far(p, -9, -30, fold, wide, 1);
    // In flight both of them stream back.
    const swept = Math.max(0, pose.lean - 0.4) * 2.4;
    wings.near(p, 9, -30, swept - fold, -wide, 1);
    g.restore();
    // The robe: strips that each move for themselves.
    for (let i = 0; i < 6; i++) {
      const x = -14 + i * 5.6;
      const wave = Math.sin(t * 3.1 - i * 0.9) * 0.09;
      const spread = (i - 2.5) * -0.075;
      const long = 0.86 - pose.drop * 0.018 + Math.sin(t * 2.3 + i) * 0.03;
      strips[i % 4](
        p,
        x,
        -2,
        pose.flow + spread + wave,
        1,
        Math.max(0.42, long)
      );
    }
    g.rotate(pose.lean + sway * 0.4);
    const [front, back] = [
      [pose.fx, pose.fy],
      [pose.bx, pose.by],
    ];
    this.arm(p, -21, -34, back[0], back[1] + beat, -1);
    torso(p, 0, 0, 0, 1, 1 + beat * 0.012);
    // Its furnace.
    const hot = 3 + charge * 2 + Math.sin(t * 11) * 0.5;
    p.disc(0, -25, hot + 1, '#c8352c');
    p.disc(0, -25, hot, dazed ? '#8a4a3c' : '#f07f2e');
    if (!dazed) p.disc(0, -25, hot - 1.6, '#fff4b0');
    const nod = pose.nod - pose.lean * 0.25 + Math.sin(t * 2.2) * 0.03;
    g.save();
    g.translate(0, p.snap(-41 + beat * 0.6));
    g.rotate(nod);
    // It burns from the second stage on, and more in the last.
    if (stage && real && !dazed && !ash)
      for (const x of stage > 1 ? [-9, 10, 1] : [1])
        fire(
          p,
          x,
          -24,
          7 + stage * 2,
          (30 + stage * 9 + charge * 12) * (this.flying ? 0.6 : 1),
          t,
          x + 3
        );
    const talk = pose.jaw > 0.8 ? Math.sin(t * 38) * 0.05 : 0;
    jaw(p, -8, -9 + pose.jaw * 2, pose.jaw * 0.42 + talk);
    head(p, 0, 0);
    this.eyes(p, t, real);
    g.restore();
    pauldron(p, -21, -36, -0.2 + (pose.by + 20) * 0.008);
    // The hand behind holds a flame.
    if (!dazed && !ash)
      fire(
        p,
        back[0] - 3,
        back[1] + beat,
        5 + charge * 4,
        13 + charge * 18,
        t,
        2
      );
    if (!(real && this.spear)) trident(p, front[0], front[1], pose.tri);
    this.arm(p, 21, -34, front[0], front[1], 1);
    pauldron(p, 21, -36, 0.2 - (pose.fy + 20) * 0.008);
    if (charge > 0 && !ash) {
      const x = front[0] + Math.sin(pose.tri) * 58;
      const y = front[1] - Math.cos(pose.tri) * 58;
      fire(p, x, y + 6 + charge * 3, 4 + charge * 5, 10 + charge * 20, t, 6);
      p.disc(x, y, charge * 4, '#ffffff');
    }
    if (ash) this.rays(p, t);
  }
  /** Light that breaks out of it. */
  private rays(p: Pen, t: number) {
    const { g } = p;
    g.globalAlpha = Math.min(0.8, this.ash * 1.2);
    for (let i = 0; i < 7; i++) {
      const grown = ease(this.ash * 7 - i * 0.7);
      if (grown <= 0) continue;
      const a = i * 2.4 + t * 0.35;
      const far = 40 + grown * 70;
      const wide = 0.05 + this.ash * 0.08;
      g.fillStyle = i % 2 ? '#fff4b0' : '#ffc93d';
      g.beginPath();
      g.moveTo(0, -25);
      for (const way of [a - wide, a + wide])
        g.lineTo(Math.cos(way) * far, -25 + Math.sin(way) * far);
      g.fill();
    }
    g.globalAlpha = 1;
    p.disc(0, -25, 4 + this.ash * 16, '#fff4b0');
    p.disc(0, -25, 2 + this.ash * 12, '#ffffff');
  }
  /** Two bones that reach from a shoulder to a hand. */
  private arm(
    p: Pen,
    sx: number,
    sy: number,
    hx: number,
    hy: number,
    side: number
  ) {
    const LONG = 17;
    const far = Math.min(LONG * 2 - 0.5, Math.hypot(hx - sx, hy - sy));
    const to = Math.atan2(hy - sy, hx - sx);
    const bend = Math.acos(far / 2 / LONG);
    const first = to + bend * side;
    const [ex, ey] = [sx + Math.cos(first) * LONG, sy + Math.sin(first) * LONG];
    const second = Math.atan2(hy - ey, hx - ex);
    upperArm(p, sx, sy, first - Math.PI / 2);
    foreArm(p, ex, ey, second - Math.PI / 2);
    claw(p, hx, hy, second - Math.PI / 2, side, 1);
  }
  private eyes(p: Pen, t: number, real: boolean) {
    for (const x of [-4, 11]) {
      if (this.dazed) {
        for (let k = -2; k <= 2; k++) {
          p.rect(x + k, -17 + k, 1, 1, '#d8a0ec');
          p.rect(x + k, -17 - k, 1, 1, '#d8a0ec');
        }
        continue;
      }
      // Its children have no fire in their eyes.
      if (!real) {
        p.rect(x - 1, -18, 3, 2, '#c8506a');
        continue;
      }
      const look = Math.sin(t * 1.3) * 1.2;
      fire(p, x + look, -14, 3, 9 + this.stage * 3 + this.charge * 5, t, x);
      p.rect(x + look - 1, -18, 3, 3, '#fff4b0');
      p.rect(x + look, -17, 1, 1, K);
    }
  }
  override lights() {
    if (this.here < 0.3 && this.state !== 'fight')
      return super.lights().slice(1);
    return super
      .lights()
      .map((l, i) =>
        i ? l : { ...l, y: this.y - 50, color: '#ff9a5a', r: 150 }
      );
  }
}
