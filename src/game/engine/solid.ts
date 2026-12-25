/*
 * Models in three dimensions that end up as pixel art. They are made of round
 * parts, which is all it takes for animals: every pixel asks the parts where
 * they are, the nearest wins, and its slope decides which colour of the ramp
 * it gets. Light, dither and outline are those of `mould.ts`.
 */
import type { Ramp } from './mould.ts';
import { K } from './parts.ts';
import { BAYER, context, makeCanvas, word, type Pen } from './pix.ts';

type Three = readonly [x: number, y: number, z: number];

/**
 * A place and a direction: `x` goes to the right, `y` down and `z` towards
 * whoever looks. Everything done to it happens in its own directions.
 */
export class Joint {
  /** Its three axes, one after the other, and where it is. */
  private readonly m: readonly number[];
  readonly at: Three;

  constructor(
    m: readonly number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1],
    at: Three = [0, 0, 0]
  ) {
    this.m = m;
    this.at = at;
  }
  /** Where something at (x, y, z) from here is. */
  spot(x: number, y: number, z: number): Three {
    const { m, at } = this;
    return [
      at[0] + m[0] * x + m[3] * y + m[6] * z,
      at[1] + m[1] * x + m[4] * y + m[7] * z,
      at[2] + m[2] * x + m[5] * y + m[8] * z,
    ];
  }
  move(x: number, y: number, z: number) {
    return new Joint(this.m, this.spot(x, y, z));
  }
  private mix(a: number, b: number, angle: number) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const m = this.m.slice();
    for (let i = 0; i < 3; i++) {
      m[a * 3 + i] = this.m[a * 3 + i] * c + this.m[b * 3 + i] * s;
      m[b * 3 + i] = this.m[b * 3 + i] * c - this.m[a * 3 + i] * s;
    }
    return new Joint(m, this.at);
  }
  /** Nods: what is in front goes down. */
  pitch(angle: number) {
    return this.mix(2, 1, angle);
  }
  /** Turns around: what is in front goes to the right. */
  yaw(angle: number) {
    return this.mix(2, 0, angle);
  }
  /** Leans: what is on the right goes down. */
  roll(angle: number) {
    return this.mix(0, 1, angle);
  }
  axis(i: number): Three {
    return [this.m[i * 3], this.m[i * 3 + 1], this.m[i * 3 + 2]];
  }
}

/** Moves a spot of a part along its ramp: up is darker, by its own (x, y, z). */
export type Mark = (x: number, y: number, z: number) => number;

export const LIGHT: Three = [-0.5, -0.66, 0.56];
const line = word(K) ?? 0;

const inks = new WeakMap<Ramp, readonly number[]>();
const wordsOf = (ramp: Ramp) => {
  let made = inks.get(ramp);
  if (!made) inks.set(ramp, (made = ramp.map((c) => word(c) ?? 0)));
  return made;
};

export class Solid {
  private readonly w: number;
  private readonly h: number;
  private readonly deep: Float32Array;
  private readonly from: Uint8Array;
  private readonly tone: Float32Array;
  private readonly image: ImageData;
  private readonly dots: Uint32Array;
  private readonly canvas: HTMLCanvasElement;
  private readonly ramps: (readonly number[])[] = [];
  private readonly teams: number[] = [];

  /** How many pixels one step of its parts is. */
  private readonly size: number;

  /** Its picture is `w` by `h`, with the origin in the middle. */
  constructor(w: number, h: number, size = 1) {
    this.size = size;
    this.w = w;
    this.h = h;
    this.deep = new Float32Array(w * h);
    this.from = new Uint8Array(w * h);
    this.tone = new Float32Array(w * h);
    this.image = new ImageData(w, h);
    this.dots = new Uint32Array(this.image.data.buffer);
    this.canvas = makeCanvas(w, h);
  }

  /** The middle of the picture. */
  readonly root = new Joint();

  clear() {
    this.deep.fill(-Infinity);
    this.from.fill(0);
    this.ramps.length = this.teams.length = 1;
  }

  /**
   * A round part around a joint, as large as its three radii say. Parts of one
   * `team` run into each other; others get a line between them.
   */
  blob(
    joint: Joint,
    radii: Three,
    ramp: Ramp,
    team = 0,
    mark?: Mark,
    tone = 0
  ) {
    const { w, h, deep, size } = this;
    const rx = radii[0] * size;
    const ry = radii[1] * size;
    const rz = radii[2] * size;
    const id = this.ramps.push(wordsOf(ramp)) - 1;
    this.teams[id] = team;
    const X = joint.axis(0);
    const Y = joint.axis(1);
    const Z = joint.axis(2);
    const ix = 1 / rx ** 2;
    const iy = 1 / ry ** 2;
    const iz = 1 / rz ** 2;
    // Its surface is where this, times a place twice, is 1.
    const q = (i: number, k: number) =>
      X[i] * X[k] * ix + Y[i] * Y[k] * iy + Z[i] * Z[k] * iz;
    const a = q(0, 0);
    const b = q(1, 1);
    const c = q(2, 2);
    const d = q(0, 1);
    const e = q(0, 2);
    const f = q(1, 2);
    const wide = (i: number) => Math.hypot(X[i] * rx, Y[i] * ry, Z[i] * rz);
    const cx = joint.at[0] * size + w / 2;
    const cy = joint.at[1] * size + h / 2;
    const cz = joint.at[2] * size;
    const ex = wide(0);
    const ey = wide(1);
    const right = Math.min(w - 2, Math.ceil(cx + ex));
    const bottom = Math.min(h - 2, Math.ceil(cy + ey));
    for (let y = Math.max(1, Math.floor(cy - ey)); y <= bottom; y++)
      for (let x = Math.max(1, Math.floor(cx - ex)); x <= right; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const half = e * dx + f * dy;
        const rest = a * dx * dx + b * dy * dy + 2 * d * dx * dy - 1;
        const root = half * half - c * rest;
        if (root < 0) continue;
        const dz = (Math.sqrt(root) - half) / c;
        const i = y * w + x;
        if (cz + dz <= deep[i]) continue;
        deep[i] = cz + dz;
        this.from[i] = id;
        const nx = a * dx + d * dy + e * dz;
        const ny = d * dx + b * dy + f * dz;
        const nz = e * dx + f * dy + c * dz;
        const lit =
          (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) /
          (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        let at = (1.02 - lit) * 3.4 + tone;
        if (mark)
          at += mark(
            (X[0] * dx + X[1] * dy + X[2] * dz) / size,
            (Y[0] * dx + Y[1] * dy + Y[2] * dz) / size,
            (Z[0] * dx + Z[1] * dy + Z[2] * dz) / size
          );
        this.tone[i] = at;
      }
  }

  /**
   * A box around a joint, by half of its three sides. Its faces are a little
   * rounded for the light, so that none of them is one flat colour.
   */
  box(joint: Joint, half: Three, ramp: Ramp, team = 0, mark?: Mark, tone = 0) {
    const { w, h, deep, size } = this;
    const id = this.ramps.push(wordsOf(ramp)) - 1;
    this.teams[id] = team;
    const X = joint.axis(0);
    const Y = joint.axis(1);
    const Z = joint.axis(2);
    const [a, b, c] = [half[0] * size, half[1] * size, half[2] * size];
    const cx = joint.at[0] * size + w / 2;
    const cy = joint.at[1] * size + h / 2;
    const cz = joint.at[2] * size;
    const wide = (i: number) =>
      Math.abs(X[i]) * a + Math.abs(Y[i]) * b + Math.abs(Z[i]) * c;
    const ex = wide(0);
    const ey = wide(1);
    const right = Math.min(w - 2, Math.ceil(cx + ex));
    const bottom = Math.min(h - 2, Math.ceil(cy + ey));
    for (let y = Math.max(1, Math.floor(cy - ey)); y <= bottom; y++)
      for (let x = Math.max(1, Math.floor(cx - ex)); x <= right; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        // Where the line of sight comes out of each pair of sides, seen from
        // behind; the first to be left is the one that shows.
        let near = -Infinity;
        let far = Infinity;
        let side = 0;
        for (let k = 0; k < 3; k++) {
          const D = k ? (k > 1 ? Z : Y) : X;
          const r = k ? (k > 1 ? c : b) : a;
          const at = D[0] * dx + D[1] * dy;
          const go = D[2];
          if (Math.abs(go) < 1e-4) {
            if (Math.abs(at) > r) far = -Infinity;
            continue;
          }
          const one = (-r - at) / go;
          const two = (r - at) / go;
          near = Math.max(near, Math.min(one, two));
          const out = Math.max(one, two);
          if (out < far) {
            far = out;
            side = k;
          }
        }
        if (far < near) continue;
        const i = y * w + x;
        if (cz + far <= deep[i]) continue;
        deep[i] = cz + far;
        this.from[i] = id;
        const px = X[0] * dx + X[1] * dy + X[2] * far;
        const py = Y[0] * dx + Y[1] * dy + Y[2] * far;
        const pz = Z[0] * dx + Z[1] * dy + Z[2] * far;
        const u = side === 0 ? Math.sign(px) : (px / a) * 0.3;
        const v = side === 1 ? Math.sign(py) : (py / b) * 0.3;
        const o = side === 2 ? Math.sign(pz) : (pz / c) * 0.3;
        const nx = X[0] * u + Y[0] * v + Z[0] * o;
        const ny = X[1] * u + Y[1] * v + Z[1] * o;
        const nz = X[2] * u + Y[2] * v + Z[2] * o;
        const lit =
          (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) /
          Math.sqrt(u * u + v * v + o * o);
        this.tone[i] =
          (1.02 - lit) * 3.4 +
          tone +
          (mark ? mark(px / size, py / size, pz / size) : 0);
      }
  }

  /** Puts all of it on the picture, with its middle at (x, y). */
  draw(p: Pen, x: number, y: number) {
    const { w, h, from, deep, tone, dots, ramps, teams } = this;
    dots.fill(0);
    for (let i = w; i < w * h - w; i++) {
      const id = from[i];
      if (!id) {
        if (from[i - 1] || from[i + 1] || from[i - w] || from[i + w])
          dots[i] = line;
        continue;
      }
      // Behind the edge of another part there is a line, too.
      const over = (k: number) =>
        from[k] && teams[from[k]] !== teams[id] && deep[k] - deep[i] > 1;
      const edge = over(i - 1) || over(i + 1) || over(i - w) || over(i + w);
      const dim =
        tone[i] +
        (BAYER[(Math.floor(i / w) % 4) * 4 + ((i % w) % 4)] - 0.5) * 0.4;
      dots[i] = ramps[id][edge ? 5 : Math.max(0, Math.min(5, Math.floor(dim)))];
    }
    context(this.canvas).putImageData(this.image, 0, 0);
    this.again(p, x, y);
  }

  /** The same picture as the last time, maybe somewhere else. */
  again(p: Pen, x: number, y: number) {
    const { w, h } = this;
    p.g.drawImage(this.canvas, p.snap(x) - w / 2, p.snap(y) - h / 2);
  }
}
