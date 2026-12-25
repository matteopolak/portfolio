/* The merge conflict. */
import {
  BONES,
  fold,
  hue,
  PITCH,
  dragons,
  halo,
  seam,
} from './art-daemon-conflict.ts';
import { ease, fire, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { makeShot } from '../cast/shots.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

interface Bone {
  x: number;
  y: number;
}
/** Half a dragon: a head, and what is left of the body behind it. */
interface Half {
  /** The middle of its head, and its chin. */
  x: number;
  y: number;
  /** Ours is on the left (-1), theirs on the right. */
  side: number;
  /** Draws back its head with something in its mouth: 0 to 1. */
  kick: number;
  /** Where it looks, and where it wants to: -1 is to the left. */
  face: number;
  look: number;
  /** How far down its nose points, and how far it should. */
  nod: number;
  dip: number;
  jaw: number;
  bones: Bone[];
}
const TAU = Math.PI * 2;
const SPARKS = ['#8ee07a', '#ff8464', '#fff4dc'];
/** So close are they when their snouts meet. */
const MEET = 62;
/** From the joint of its head to the lowest part of it, by how it is turned. */
const drop = (nod: number) =>
  Math.max(0, Math.sin(nod)) * 44 + 28 * Math.abs(Math.cos(nod));
const glows = hue.map((c) => halo(c, 54));

/**
 * One dragon, torn in two. Its halves cannot be hurt: they have to be led into
 * running into each other: nothing in the game says so. `x` is the middle between them.
 */
export class Conflict extends Boss {
  readonly name = 'the merge conflict';
  readonly line = 'Both sides are sure that they are right';
  readonly max = 6;
  readonly stages = 3;
  override readonly tough = true;
  private halves: Half[] = [];
  private mad = 0;
  /** Mouths wide open, on their way. */
  private rush = false;
  /** Drawn to each other: there is no way back for them. */
  private pulled = false;
  /** They have bitten into each other's tail, and roll. */
  private wheel?: {
    x: number;
    y: number;
    turn: number;
    way: number;
    r: number;
  };
  /** The golden parts, painted one by one long before they are needed. */
  private fresh = Object.values(dragons[2]).flat();
  /** How far they have been merged: 0 to 1. */
  private merged = 0;

  protected body() {
    return { w: 0, h: 50 };
  }
  protected override heads() {
    return this.halves.map(({ x, y }) => ({ x, y: y - 54, w: 46 }));
  }
  protected place() {
    const { left, right, top } = this.ring;
    this.halves = [left + 60, right - 60].map((x, i) => ({
      x,
      y: top - 40,
      side: i ? 1 : -1,
      kick: 0,
      face: i ? -1 : 1,
      look: i ? -1 : 1,
      nod: 0.9,
      dip: 0.9,
      jaw: 0,
      bones: Array.from({ length: BONES }, (_, k) => ({
        x: x + (i ? 1 : -1) * k * 4,
        y: top - 70 - k * PITCH,
      })),
    }));
    this.x = this.middle;
    this.mad = this.merged = 0;
    this.rush = this.pulled = false;
    this.wheel = undefined;
  }
  protected override rest() {
    return 20 - this.stage * 7;
  }
  protected override reached(x: number, y: number, r: number) {
    if (this.state === 'asleep' || this.state === 'done') return false;
    const { wheel } = this;
    if (wheel) return Math.hypot(wheel.x - x, wheel.y - y) < wheel.r + 12 + r;
    return this.halves.some(
      (h) => Math.abs(h.x - x) < 34 + r && y > h.y - 48 - r && y < h.y + r
    );
  }
  override touches(x: number, y: number) {
    if (this.state !== 'fight') return;
    const wave = super.touches(x, y);
    if (wave !== undefined) return wave;
    if (this.dazed) return;
    const { wheel } = this;
    this.force = wheel ? 2 : 1;
    if (wheel)
      return Math.hypot(wheel.x - x, wheel.y - y + 7) < wheel.r + 8
        ? wheel.x
        : undefined;
    return this.halves.find(
      (h) => Math.abs(h.x - x) < 31 && y > h.y - 42 && y - 14 < h.y - 3
    )?.x;
  }
  override step(a: Arena) {
    const over = super.step(a);
    for (const h of this.halves) this.follow(h);
    return over;
  }
  /** Everything behind a head comes after it, like a rope that swims. */
  private follow(h: Half) {
    const { t, dazed, wheel, ring } = this;
    h.face += Math.max(-0.16, Math.min(0.16, h.look - h.face));
    if (h.kick < 0) h.kick = Math.min(0, h.kick * 0.86 + 0.01);
    const open = dazed
      ? 0.45
      : this.rush
        ? 1
        : Math.max(this.mad * 0.8, h.kick, wheel ? 0.35 : 0, -h.kick);
    h.jaw += (open - h.jaw) * 0.3;
    if (wheel) return;
    h.nod += ((dazed ? 0.22 : h.dip) - h.nod) * 0.16;
    const neck = this.joint(h);
    let last = {
      x: neck.x - h.face * 16 * Math.cos(h.nod),
      y: neck.y - 16 * Math.sin(h.nod) + 2,
    };
    const back = -(Math.sign(h.face) || 1);
    // By a wall there is no room behind it: it rears up instead.
    const room = back > 0 ? ring.right - h.x : h.x - ring.left;
    const steep = Math.max(0.15, Math.min(1.35, 1.9 - room / 75)) + h.nod * 0.3;
    h.bones.forEach((bone, k) => {
      const wave = Math.sin(t * 0.085 - k * 0.95 + h.side) * 0.55;
      const angle = dazed ? -0.12 : steep - k * 0.12 + wave;
      const to = {
        x: last.x + back * Math.cos(angle) * PITCH,
        y: last.y - Math.sin(angle) * PITCH,
      };
      bone.x += (to.x - bone.x) * 0.3;
      bone.y += (to.y - bone.y) * 0.3;
      const far = Math.hypot(bone.x - last.x, bone.y - last.y) || 1;
      if (far > PITCH) {
        bone.x = last.x + ((bone.x - last.x) / far) * PITCH;
        bone.y = last.y + ((bone.y - last.y) / far) * PITCH;
      }
      bone.y = Math.min(ring.floor - 14 + k * 1.6, bone.y);
      last = bone;
    });
  }
  /** Where its skull turns. */
  private joint({ x, y, face, nod }: Half): Bone {
    return { x: x - face * 18 * Math.cos(nod), y: y - drop(nod) };
  }
  /** Puts both on a wheel, as far as `share` of the way in this tick. */
  private roll(share: number) {
    const { wheel } = this;
    if (!wheel) return;
    const { x, y, turn, way, r } = wheel;
    const on = (angle: number): Bone => ({
      x: x + way * Math.cos(angle) * r,
      y: y + Math.sin(angle) * r,
    });
    this.halves.forEach((h, i) => {
      h.look = way;
      const at = turn + i * Math.PI;
      const tangent = at + Math.PI / 2 + 0.25;
      let off = (tangent - h.nod) % TAU;
      if (off > Math.PI) off -= TAU;
      if (off < -Math.PI) off += TAU;
      h.nod += off * share;
      const pin = on(at);
      h.x += (pin.x + h.face * 18 * Math.cos(h.nod) - h.x) * share;
      h.y += (pin.y + drop(h.nod) - h.y) * share;
      h.bones.forEach((bone, k) => {
        const to = on(at - (17 + k * PITCH) / r);
        bone.x += (to.x - bone.x) * share;
        bone.y += (to.y - bone.y) * share;
      });
    });
  }
  /** Back to two of them. */
  private unroll() {
    this.wheel = undefined;
    for (const h of this.halves) {
      h.nod = Math.atan2(Math.sin(h.nod), Math.cos(h.nod));
      h.dip = 0;
      h.look = -h.side;
    }
  }
  private watch(a: Arena) {
    for (const h of this.halves)
      if (Math.abs(a.me.x - h.x) > 24) h.look = Math.sign(a.me.x - h.x);
  }
  /** Moves both, one tick, towards two places. */
  private drift(to: [number, number][], rate: number) {
    this.halves.forEach((h, i) => {
      h.x += (to[i][0] - h.x) * rate;
      h.y += (to[i][1] - h.y) * rate;
    });
    this.y = this.halves[0].y;
  }

  /** They dive in from above, past each other, and turn to face off. */
  protected *entrance(a: Arena): Script {
    const { floor } = this.ring;
    const [ours, theirs] = this.halves;
    const start = this.halves.map(({ x, y }) => ({ x, y }));
    a.sound.warn();
    for (let i = 1; i <= 84; i++) {
      const u = i / 84;
      const across = ease(u);
      this.halves.forEach((h, k) => {
        const to = this.middle - h.side * 150;
        h.x = start[k].x + (to - start[k].x) * across;
        const low = floor - 6 - k * 70;
        h.y =
          start[k].y +
          (low - start[k].y) * Math.sin(Math.min(1, u * 1.25) * (Math.PI / 2));
        h.dip = 0.9 * (1 - u * 1.3);
        h.look = -h.side;
      });
      if (i === 56) {
        a.shake(12);
        a.sound.swing();
      }
      if (i > 40 && i % 5 === 0) a.burst(ours.x, floor - 3, 4, SPARKS, 2);
      yield;
    }
    // Round, back past each other to the side each is from.
    for (const h of this.halves) h.look = h.side;
    a.sound.swing();
    for (let i = 0; i < 40; i++) {
      this.drift(
        [
          [this.middle - 118, floor - 34 - Math.sin((i / 40) * Math.PI) * 60],
          [this.middle + 118, floor - 34],
        ],
        0.1
      );
      if (i === 26) for (const h of this.halves) h.look = -h.side;
      yield;
    }
    // Snout to snout they shout at each other.
    this.y = floor - 34;
    for (let i = 0; i < 24; i++) {
      this.drift(
        [
          [this.middle - 44, floor - 34],
          [this.middle + 44, floor - 34],
        ],
        0.13
      );
      yield;
    }
    a.sound.roar();
    a.shake(26);
    a.burst(this.middle, floor - 60, 40, SPARKS, 4.5);
    this.rush = true;
    for (let i = 0; i < 48; i++) {
      this.mad = Math.min(1, i / 8);
      ours.x -= 0.5;
      theirs.x += 0.5;
      yield;
    }
    this.rush = false;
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
        () => this.tumble(a),
        () => this.crash(a),
        () => this.rebase(a)
      );
    return list;
  }

  /**
   * Swims to where he was when it last looked. The two do not look at the same
   * time, need a while to turn, and are slower than he is when he runs.
   */
  private *prowl(
    a: Arena,
    ticks: number,
    /** Where a half wants to be, for where he was. */
    aim: (h: Half, x: number, y: number) => [number, number]
  ): Script {
    const goes = this.halves.map((h) => ({
      to: aim(h, a.me.x, a.me.y),
      vx: 0,
      vy: 0,
    }));
    const top = 2.5 + this.stage * 0.35;
    const every = 34 - this.stage * 5;
    for (let i = 0; i < ticks; i++) {
      this.halves.forEach((h, k) => {
        const go = goes[k];
        if ((i + k * 17) % every === 0) go.to = aim(h, a.me.x, a.me.y);
        const sway = Math.sin(i * 0.07 + k * 2.4);
        const want = (far: number, most: number) =>
          Math.max(-most, Math.min(most, far * 0.07));
        const fast = top * (1 - k * 0.14);
        go.vx += (want(go.to[0] - h.x, fast) - go.vx) * 0.07;
        go.vy += (want(go.to[1] + sway * 9 - h.y, 1.7) - go.vy) * 0.08;
        h.x += go.vx;
        h.y = Math.min(this.ring.floor, h.y + go.vy);
      });
      this.y = this.halves[0].y;
      this.watch(a);
      yield;
    }
  }

  /** Each goes for him from where it is, and does not mind the other. */
  private *crash(a: Arena): Script {
    const { left, right, floor } = this.ring;
    const reach = 138 - this.stage * 10;
    yield* this.prowl(a, 104 - this.stage * 18, (h, x, y) => [
      this.clamp(x + h.side * reach, 46),
      Math.min(floor, y + 4) - (h.side < 0 ? 0 : 22),
    ]);
    // From here on they are sure of it, wherever he goes.
    const y = Math.min(floor, a.me.y + 4);
    const last = 40 - this.stage * 6;
    const ways = this.halves.map((h) => Math.sign(a.me.x - h.x) || -h.side);
    const [ours, theirs] = this.halves;
    const mid = (ours.x + theirs.x) / 2;
    const meet = ways[0] === Math.sign(mid - ours.x) && ways[0] === -ways[1];
    this.halves.forEach((h, i) => {
      const end = meet ? mid : ways[i] > 0 ? right : left;
      this.warn(
        'lane',
        (h.x + end) / 2,
        y,
        Math.abs(end - h.x),
        46,
        last,
        ways[i]
      );
      h.look = ways[i];
    });
    a.sound.warn();
    this.pulled = meet;
    for (let i = 0; i < last; i++) {
      this.mad = i / last;
      this.halves.forEach((h, k) => {
        h.x = this.clamp(h.x - ways[k] * 0.6, 40);
        h.y += (y - h.y) * 0.2;
      });
      yield;
    }
    a.sound.swing();
    this.rush = true;
    for (let v = 0; ;) {
      v = Math.min(6 + this.stage, v + 0.36);
      let moving = false;
      this.halves.forEach((h, k) => {
        const from = h.x;
        h.x = this.clamp(h.x + ways[k] * v, 46);
        // The one behind stops short of the other.
        const other = this.halves[1 - k];
        const gap = (other.x - h.x) * ways[k];
        if (!meet && gap > 0 && gap < MEET + 18) h.x = from;
        if (h.x !== from) moving = true;
      });
      if (meet && Math.abs(theirs.x - ours.x) <= MEET) {
        this.mad = 0;
        return yield* this.clash(a, y);
      }
      if (!moving) break;
      yield;
    }
    // Into the wall, and nothing has come of it.
    this.mad = 0;
    this.rush = false;
    a.sound.stomp();
    a.shake(9);
    for (let i = 0; i < 26; i++) {
      for (const h of this.halves) h.dip = Math.sin((i / 26) * Math.PI) * 0.5;
      yield;
    }
    for (const h of this.halves) h.dip = 0;
  }
  /** They have run into each other: that hurts, and only that. */
  private *clash(a: Arena, y: number): Script {
    const { floor } = this.ring;
    this.x = (this.halves[0].x + this.halves[1].x) / 2;
    this.y = y;
    this.rush = this.pulled = false;
    a.sound.boom();
    a.shake(22);
    a.burst(this.x, y - 24, 46, SPARKS, 5);
    this.wound(1, a);
    if (this.state !== 'fight') return;
    this.dazed = 66 - this.stage * 12;
    for (const h of this.halves) h.dip = 0;
    let fall = -2.4;
    for (let v = 4.4; this.dazed > 0; v *= 0.93) {
      fall += 0.32;
      for (const h of this.halves) {
        const away = Math.sign(h.x - this.x) || h.side;
        h.x = this.clamp(h.x + away * v, 40);
        h.y = Math.min(floor, h.y + fall);
      }
      yield;
    }
  }

  /** Both throw their markers at him. */
  private *volley(a: Arena): Script {
    const { left, right, floor } = this.ring;
    const high = floor - 36;
    yield* this.prowl(a, 64, (h, x) => [
      Math.max(left + 50, Math.min(right - 50, x + h.side * 180)),
      high - (h.side < 0 ? 0 : 30),
    ]);
    for (let n = 0; n < 4 + this.stage * 2; n++) {
      const h = this.halves[n % 2];
      const last = 28 - this.stage * 4;
      a.sound.warn();
      this.watch(a);
      for (let i = 0; i < last; i++) {
        h.kick = i / last;
        // Its nose follows him, until just before.
        if (i < last - 8)
          h.dip = Math.max(
            -0.4,
            Math.min(0.7, Math.atan2(a.me.y - h.y + 14, Math.abs(a.me.x - h.x)))
          );
        yield;
      }
      const way = Math.atan2(a.me.y - 8 - (h.y - 18), a.me.x - h.x);
      for (const off of this.stage ? [-0.32, 0, 0.32] : [0])
        a.shoot(
          makeShot({
            look: 'chevron',
            tone: h.side < 0 ? 0 : 1,
            x: h.x + h.look * 30,
            y: h.y - 18,
            vx: Math.cos(way + off) * 3.6,
            vy: Math.sin(way + off) * 3.6,
            r: 7,
          })
        );
      a.sound.swing();
      h.kick = -0.8;
    }
    for (const h of this.halves) h.dip = 0;
  }

  /** ======= goes along the ground, and at the height of his head. */
  private *lines(a: Arena): Script {
    const { left, right, floor } = this.ring;
    // Where he can see them, and always one on either side.
    const near = Math.max(left + 46, Math.min(right - 420, a.me.x - 190));
    const far = Math.min(right - 46, Math.max(left + 420, a.me.x + 190));
    for (let i = 0; i < 34; i++) {
      this.drift(
        [
          [near, floor],
          [far, floor],
        ],
        0.14
      );
      for (const h of this.halves) h.look = -h.side;
      yield;
    }
    for (let n = 0; n < 3 + this.stage; n++) {
      const h = this.halves[n % 2];
      const low = n % 3 !== 2;
      const y = low ? floor : floor - 26;
      this.warn('lane', this.middle, y, right - left, 22, 40, -h.side);
      a.sound.warn();
      for (let i = 0; i < 40; i++) {
        h.kick = i / 40;
        h.y += (y - h.y) * 0.2;
        yield;
      }
      h.kick = -1;
      a.sound.swing();
      this.wave({
        look: 'bar',
        x: h.x - h.side * 46,
        y,
        w: 66,
        h: 21,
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
      const side = a.me.x > this.middle ? left + 46 : right - 46;
      let over = up.x;
      for (let i = 0; i < 40; i++) {
        // Over where he was, not over where he is.
        if (i % 20 === 0) over = this.clamp(a.me.x);
        up.x += Math.max(-3.4, Math.min(3.4, (over - up.x) * 0.12));
        up.dip = 1.35;
        low.dip = 0;
        low.look = Math.sign(this.middle - low.x) || 1;
        up.y += (floor - 118 - up.y) * 0.14;
        low.x += (side - low.x) * 0.16;
        low.y += (floor - low.y) * 0.16;
        yield;
      }
      const way = Math.sign(this.middle - low.x) || 1;
      const last = 36 - this.stage * 5;
      this.warn('column', up.x, floor, 60, 160, last, 1);
      this.warn('lane', this.middle, floor, right - left, 46, last + 26, way);
      a.sound.warn();
      for (let i = 0; i < last; i++) {
        this.mad = i / last;
        up.y -= 0.5;
        up.kick = low.kick = i / last;
        yield;
      }
      up.kick = -1;
      for (let v = 2; up.y < floor; v += 0.9) {
        up.y = Math.min(floor, up.y + v);
        yield;
      }
      a.sound.boom();
      a.shake(14);
      a.burst(up.x, floor - 4, 24, SPARKS, 3.6);
      this.shock(up.x, 2.8);
      yield* wait(14);
      this.rush = true;
      up.dip = 0.2;
      // The other one comes, and has to be jumped.
      for (let v = 2; way > 0 ? low.x < right - 46 : low.x > left + 46;) {
        v = Math.min(6.4, v + 0.35);
        low.x += way * v;
        if (Math.abs(low.x - up.x) < MEET - 4 && Math.abs(low.y - up.y) < 34) {
          this.mad = low.kick = 0;
          return yield* this.clash(a, floor);
        }
        yield;
      }
      this.mad = low.kick = 0;
      this.rush = false;
      a.shake(8);
      a.sound.stomp();
    }
    for (const h of this.halves) h.dip = 0;
  }

  /** They bite into each other's tail, and bounce through the room as one. */
  private *tumble(a: Arena): Script {
    const { floor } = this.ring;
    const r = 44;
    const rest = floor - r - 14;
    yield* this.join(a, a.me.x > this.middle ? 1 : -1, floor - 118);
    const { wheel } = this;
    if (!wheel) return;
    let from = wheel.x;
    for (let n = 0; n < 5; n++) {
      // Where it comes down is known before it leaves.
      const to = this.clamp(n < 4 ? a.me.x : this.middle, 76);
      const first = n === 0;
      this.warn('column', to, floor, 104, first ? 170 : 40, 44, 1);
      a.sound.warn();
      wheel.way = Math.sign(to - from) || wheel.way;
      const low = first ? floor - 118 : rest;
      for (let i = 1; i <= 44; i++) {
        const u = i / 44;
        const go = first ? Math.max(0, (u - 0.3) / 0.7) : u;
        wheel.x = from + (to - from) * go;
        wheel.y =
          low +
          (rest - low) * go * go -
          Math.sin(go * Math.PI) * (first ? 26 : 84);
        wheel.turn += 0.17 + go * 0.05;
        this.x = wheel.x;
        this.roll(1);
        yield;
      }
      a.sound.boom();
      a.shake(18);
      a.burst(to, floor - 4, 26, SPARKS, 4);
      this.shock(to, 2.7);
      from = to;
      // It is squashed for a moment, and that is the time to get away.
      for (let i = 0; i < 9; i++) {
        wheel.r = r - Math.sin((i / 9) * Math.PI) * 9;
        wheel.y = floor - wheel.r - 14;
        wheel.turn += 0.06;
        this.roll(1);
        yield;
      }
      wheel.r = r;
    }
    yield* this.tear(a);
  }
  /** Together in the middle, up to a wheel that turns. */
  private *join(a: Arena, way: number, y: number): Script {
    this.wheel = { x: this.middle, y, turn: Math.PI, way, r: 44 };
    const { wheel } = this;
    a.sound.warn();
    for (let i = 0; i < 46; i++) {
      wheel.turn += 0.02 + (i / 46) * 0.14;
      this.roll(Math.min(1, 0.06 + (i / 40) ** 2));
      if (i % 6 === 0) a.burst(wheel.x, wheel.y, 4, SPARKS, 3);
      yield;
    }
  }
  /** The seam does not hold: both fly off to their own side. */
  private *tear(a: Arena): Script {
    const { floor } = this.ring;
    a.sound.roar();
    a.shake(20);
    a.burst(this.x, floor - 60, 40, SPARKS, 5);
    this.unroll();
    const at = this.x;
    for (let i = 0; i < 34; i++) {
      this.drift(
        [
          [this.clamp(at - 130, 46), floor - 30],
          [this.clamp(at + 130, 46), floor - 30],
        ],
        0.12
      );
      yield;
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
          [this.middle - 84, top + 84],
          [this.middle + 84, top + 84],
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
        for (const h of this.halves) {
          h.kick = i / 48;
          h.dip = -0.5;
          h.look = -h.side;
        }
        yield;
      }
      for (const h of this.halves) h.kick = -1;
      for (let i = 0; i < columns; i++)
        if (i !== gap)
          a.shoot(
            makeShot({
              look: 'chevron',
              tone: i % 2,
              x: left + (i + 0.5) * wide,
              y: top + 2,
              vx: 0,
              vy: 7,
              r: 14,
            })
          );
      a.sound.swing();
      yield* wait(24);
    }
    for (const h of this.halves) h.dip = 0;
  }

  /** For a moment they are one, but they do not get along. */
  protected *change(a: Arena): Script {
    const { floor } = this.ring;
    this.rush = false;
    this.mad = 0;
    for (const h of this.halves) h.kick = 0;
    yield* this.join(a, this.stage % 2 ? 1 : -1, floor - 92);
    const { wheel } = this;
    if (!wheel) return;
    this.x = wheel.x;
    for (let i = 0; i < 62; i++) {
      wheel.turn += 0.16 + i * 0.004;
      wheel.r = 44 + Math.sin(i * 0.5) * (i / 14);
      this.mad = i / 62;
      this.roll(1);
      if (i % 8 === 0) {
        a.shake(5 + i / 8);
        a.burst(wheel.x, wheel.y, 7, SPARKS, 3.4);
      }
      yield;
    }
    yield* this.tear(a);
    this.rush = true;
    a.sound.roar();
    a.shake(24);
    yield* wait(30);
    this.rush = false;
    this.mad = 0;
  }

  /** Resolved: brow to brow, sewn together, and off as one. */
  protected override *death(a: Arena): Script {
    const { floor } = this.ring;
    this.wheel = undefined;
    this.rush = false;
    this.mad = 0;
    const at = this.clamp(this.x, 120);
    for (const h of this.halves) Object.assign(h, { look: -h.side, kick: 0 });
    // Worn out, they look at each other, and come closer.
    for (let i = 0; i < 100; i++) {
      const u = ease(i / 90);
      const gap = 92 - 52 * u;
      this.x += (at - this.x) * 0.1;
      this.drift(
        [
          [this.x - gap, floor - 26 * u],
          [this.x + gap, floor - 26 * u],
        ],
        0.12
      );
      for (const h of this.halves) h.dip = 0.15 + u * 0.35;
      if (i % 12 === 0) a.burst(this.x, this.y - 30, 5, SPARKS, 2);
      yield;
    }
    a.sound.boom();
    a.shake(22);
    a.burst(this.x, this.y - 30, 60, ['#ffe28a', '#fffbe0', ...SPARKS], 5);
    // Gold runs through both, from the seam to the tips of their tails.
    for (let i = 0; i < 80; i++) {
      this.merged = i / 80;
      this.y -= 0.35;
      for (const h of this.halves) h.y -= 0.35;
      if (i % 9 === 0)
        a.burst(
          this.x + (Math.random() - 0.5) * 160 * this.merged,
          this.y - 30,
          5,
          ['#ffe28a', '#fffbe0', '#f0b83c'],
          2
        );
      yield;
    }
    a.sound.clink();
    this.merged = 1;
    // Up and away; what is left of the quarrel is light.
    for (let i = 0; i < 64; i++) {
      const v = (i / 64) ** 2 * 5;
      this.y -= v;
      for (const h of this.halves) {
        h.y -= v;
        h.dip = 0.5 - (i / 64) * 1.4;
      }
      this.merged = 1 + i / 64;
      if (i % 4 === 0)
        a.burst(this.x, this.y - 20, 5, ['#ffe28a', '#fffbe0', '#f0b83c'], 2.6);
      yield;
    }
    this.y = floor;
    a.burst(this.x, floor - 100, 60, ['#ffe28a', '#fffbe0', '#f0b83c'], 4);
  }

  protected paint(p: Pen, _x: number, _y: number, t: number) {
    const { g } = p;
    const { merged, x, y } = this;
    this.fresh.pop()?.(p, -9999, 0);
    g.save();
    // Claws and tails do not go through the floor.
    g.beginPath();
    g.rect(-900, -900, 1800, 901 + this.ring.floor - y);
    g.clip();
    if (merged > 1) g.globalAlpha = 2 - merged;
    this.tether(p, t);
    if (merged < 1) this.halves.forEach((h, i) => this.dragon(p, h, i, t));
    if (merged) {
      // The same two once more in gold, as far as it has come.
      const far = ease(merged) * 210;
      g.save();
      g.beginPath();
      g.arc(0, -30, far, 0, TAU);
      g.clip();
      this.halves.forEach((h) => this.dragon(p, h, 2, t));
      g.restore();
      const grown = 1 + Math.sin(Math.min(1, merged * 3) * Math.PI) * 0.35;
      glows[2](p, 0, -30, 0, 0.8 + merged * 0.5);
      seam(p, 0, -34, 0, Math.min(1, merged * 8) * grown);
    }
    if (this.wheel) {
      const { x: wx, y: wy, turn, way } = this.wheel;
      glows[2](p, wx - x, wy - y, 0, 0.55);
      seam(p, wx - x, wy - y, turn * way, 0.9);
    }
    g.restore();
  }
  /** Before they jump at each other it crackles between them. */
  private tether(p: Pen, t: number) {
    if (!this.pulled || this.mad < 0.05) return;
    const [a, b] = this.halves.map((h) => ({
      x: h.x - this.x + h.face * 34,
      y: h.y - this.y - 20,
    }));
    if (b.x - a.x < 20) return;
    const beat = Math.floor(t * 24);
    for (const [k, c] of ['#46b05c', '#ff8464', '#fff4dc'].entries()) {
      let [px, py] = [a.x, a.y];
      for (let i = 1; i <= 9; i++) {
        const u = i / 9;
        const off =
          i < 9 ? Math.sin(beat * 7.3 + i * 4.1 + k * 2) * 9 * this.mad : 0;
        const [x, y] = [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + off];
        p.line(px, py, x, y, c, k === 2 || this.mad < 0.5 ? 1 : 2);
        [px, py] = [x, y];
      }
    }
  }
  private dragon(p: Pen, h: Half, coat: number, t: number) {
    const { g } = p;
    const { dazed, stage, mad } = this;
    const kit = dragons[coat];
    const shiver = mad > 0.2 ? Math.sin(t * 60 + h.side) * mad * 1.4 : 0;
    const bob = dazed || this.wheel ? 0 : Math.sin(t * 3 + h.side) * 1.5;
    const flip = Math.sign(h.face) || 1;
    const turn = flip * Math.max(0.2, Math.abs(h.face));
    const at = (one: Bone) => ({
      x: one.x - this.x + shiver,
      y: one.y - this.y + bob,
    });
    const neck = this.joint(h);
    // Its head draws back first, and is thrown forward then.
    const pull = h.kick > 0 ? ease(h.kick) * 11 : h.kick * 12;
    neck.x -= flip * pull * Math.cos(h.nod);
    neck.y -= pull * Math.sin(h.nod);
    // On the ground there is no room under it to open its mouth.
    if (!this.wheel)
      neck.y -= Math.max(
        0,
        h.y + h.jaw * 15 * Math.cos(h.nod) - this.ring.floor
      );
    for (let k = BONES - 1; k >= 0; k--) {
      const bone = h.bones[k];
      const next = k ? h.bones[k - 1] : neck;
      const angle = Math.atan2(next.y - bone.y, (next.x - bone.x) * flip);
      const { x, y } = at(bone);
      if (k === BONES - 1)
        fold(p, x, y, flip, angle, () => {
          const wag = Math.sin(t * 6 + h.side) * 0.16;
          kit.rag(p, 0, 0, wag);
        });
      if (k === 1) {
        // One wing each: that is why they need the other.
        const flap = this.wheel
          ? -0.95
          : dazed
            ? -0.7
            : Math.sin(t * 6.5 + h.side) * 0.24 - (this.rush ? 0.45 : 0);
        const size = this.wheel ? 0.62 : 1;
        fold(p, x, y - 7, flip, angle * (this.wheel ? 1 : 0.6) + flap, () =>
          kit.wing(p, 0, 0, 0, size)
        );
      }
      fold(p, x, y, flip, angle, () => {
        kit.joints[Math.min(k, kit.joints.length - 1)](p, 0, 0);
        if (k === 1)
          kit.claw(
            p,
            2,
            8,
            dazed ? 0.7 : Math.sin(t * 3.4 + h.side) * 0.2 - h.jaw * 0.5
          );
      });
    }
    const { x, y } = at(neck);
    g.save();
    g.translate(p.snap(x), p.snap(y));
    g.scale(turn, 1);
    g.rotate(h.nod);
    const talk = h.jaw > 0.8 ? Math.sin(t * 40) * 0.04 : 0;
    kit.jaw(p, 1, 11 + h.jaw * 4, h.jaw * 0.5 + talk);
    // What it is about to spit glows in its throat.
    if (h.kick > 0.05) {
      glows[coat](p, 24, 15, 0, h.kick * 0.55);
      fire(p, 22, 22, 4 + h.kick * 5, 8 + h.kick * 14, t, h.side);
    }
    kit.head(p, -12, 8, -h.jaw * 0.1);
    this.eye(p, t, stage, coat);
    g.restore();
  }
  private eye(p: Pen, t: number, stage: number, coat: number) {
    const [x, y] = [11, -3];
    if (this.dazed) {
      for (let k = -3; k <= 3; k++) {
        p.rect(x + k, y + k, 2, 1, '#fff4dc');
        p.rect(x + k, y - k, 2, 1, '#fff4dc');
      }
      return;
    }
    // At peace, or it blinks.
    if (this.merged || Math.floor(t * 60) % 210 < 7) {
      p.rect(x - 4, y + 1, 9, 2, hue[coat]);
      return;
    }
    const hot = stage > 1 ? '#ff5a2c' : '#ffd84a';
    p.ellipse(x, y, 4.6, 3.4, hot);
    p.ellipse(x, y, 3, 2.4, '#fff8c8');
    p.rect(x + 1, y - 3, 2, 6, K);
    if (stage) fire(p, x - 3, y - 1, 2 + stage, 7 + stage * 5, t, coat * 3);
  }
  override lights() {
    if (this.state === 'asleep' || this.state === 'done') return [];
    return this.halves.map(({ x, y, side }) => ({
      x,
      y: y - 24,
      r: 110 + this.merged * 40,
      color: this.merged > 0.4 ? '#ffe8a0' : side < 0 ? '#a0ffa8' : '#ffa090',
    }));
  }
}
