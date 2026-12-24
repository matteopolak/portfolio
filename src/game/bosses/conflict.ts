/* The merge conflict. */
import { art, ease, K } from '../parts.ts';
import { hash, type Pen } from '../pix.ts';
import { makeShot } from '../shots.ts';
import { type Script, type Arena, wait, Boss } from './boss.ts';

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
