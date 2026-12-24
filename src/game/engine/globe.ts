/*
 * Planets: balls with a map around them. A map has a kind of ground, a tone and
 * a slope everywhere, so it can turn while the light stays in the upper left,
 * and mountains and craters are lit from the right side wherever they are.
 */
import type { Ramp } from './mould.ts';
import { BAYER, context, makeCanvas, noise, word, type Pen } from './pix.ts';
import { Joint, LIGHT } from './solid.ts';

const TURN = Math.PI * 2;

/** Smooth noise in [-1, 1] that has no seams or poles on a ball. */
export function noise3(x: number, y: number, z: number, seed = 0) {
  const from = Math.floor(z);
  const u = z - from;
  const by = u * u * (3 - 2 * u);
  return (
    noise(x, y, seed + from) * (1 - by) + noise(x, y, seed + from + 1) * by
  );
}

/** What the ground is like at a spot; `paint` fills it in. */
export interface Ground {
  /** Which of the ramps. */
  kind: number;
  /** Up is darker, in steps of the ramp. */
  tone: number;
  /** In pixels; only how it differs from what is next to it shows. */
  high: number;
  /** More than 0 is a cloud, up to 1 where it is thick. */
  cloud: number;
  /** Whether somebody has left the lights on. */
  lamp: boolean;
}

export interface World {
  ramps: readonly Ramp[];
  /** A spot on a ball of radius 1; `y` is down, and its axis. */
  paint: (to: Ground, x: number, y: number, z: number) => void;
  /** How far the top nods towards us, and how far it leans to the right. */
  tilt?: number;
  lean?: number;
  clouds?: Ramp;
  /** The line around it, or the air. */
  line?: string;
  air?: string;
  /** Shadow of something else, in steps, at a spot as we see it. */
  shadow?: (x: number, y: number, z: number) => number;
}

export class Globe {
  readonly r: number;
  private readonly world: World;
  /** Its map: once around, and from top to bottom. */
  private readonly w: number;
  private readonly h: number;
  private readonly kind: Uint8Array;
  private readonly tone: Float32Array;
  private readonly high: Float32Array;
  private readonly cloud: Float32Array;
  private readonly lamp: Uint8Array;
  private readonly east: Float32Array;
  private readonly south: Float32Array;
  private row = 0;
  private ready = false;
  private readonly joint: Joint;
  private view?: ReturnType<Globe['look']>;
  private step = NaN;

  constructor(r: number, world: World) {
    this.r = r;
    this.world = world;
    this.w = Math.round(TURN * r);
    this.h = Math.round((TURN * r) / 2);
    const all = this.w * this.h;
    this.kind = new Uint8Array(all);
    this.tone = new Float32Array(all);
    this.high = new Float32Array(all);
    this.cloud = new Float32Array(all);
    this.lamp = new Uint8Array(all);
    this.east = new Float32Array(all);
    this.south = new Float32Array(all);
    this.joint = new Joint().roll(world.lean ?? 0).pitch(world.tilt ?? 0);
  }

  /** Paints the map for that many milliseconds; true once all is there. */
  bake(ms = Infinity) {
    if (this.ready) return true;
    const { w, h, r } = this;
    const end = performance.now() + ms;
    const to: Ground = { kind: 0, tone: 0, high: 0, cloud: 0, lamp: false };
    while (this.row < h) {
      const lat = ((this.row + 0.5) / h - 0.5) * Math.PI;
      const wide = Math.cos(lat);
      for (let i = 0; i < w; i++) {
        const long = (i / w) * TURN;
        const k = this.row * w + i;
        to.kind = to.tone = to.high = to.cloud = 0;
        to.lamp = false;
        this.world.paint(
          to,
          Math.sin(long) * wide,
          Math.sin(lat),
          Math.cos(long) * wide
        );
        this.kind[k] = to.kind;
        this.tone[k] = to.tone;
        this.high[k] = to.high;
        this.cloud[k] = to.cloud;
        this.lamp[k] = to.lamp ? 1 : 0;
      }
      this.row++;
      if (performance.now() > end) return false;
    }
    const { high } = this;
    for (let y = 0; y < h; y++) {
      const wide = Math.max(0.2, Math.cos(((y + 0.5) / h - 0.5) * Math.PI));
      const far = ((2 * TURN * r) / w) * wide;
      const [up, down] = [Math.max(0, y - 1) * w, Math.min(h - 1, y + 1) * w];
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        this.east[k] =
          (high[y * w + ((x + 1) % w)] - high[y * w + ((x + w - 1) % w)]) / far;
        this.south[k] = (high[down + x] - high[up + x]) / 2;
      }
    }
    this.view = this.look();
    return (this.ready = true);
  }

  /** Where each pixel of the picture looks at the map, and its light. */
  private look() {
    const { r, w, h, joint, world } = this;
    const size = r * 2 + 4;
    const at: number[] = [];
    const col: number[] = [];
    const row: number[] = [];
    const lit: number[] = [];
    const le: number[] = [];
    const ls: number[] = [];
    const image = new ImageData(size, size);
    const dots = new Uint32Array(image.data.buffer);
    const [X, Y, Z] = [joint.axis(0), joint.axis(1), joint.axis(2)];
    const dot = (a: readonly number[], b: readonly number[]) =>
      a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const sun = [dot(X, LIGHT), dot(Y, LIGHT), dot(Z, LIGHT)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - size / 2) / r;
        const ny = (y + 0.5 - size / 2) / r;
        const d = nx * nx + ny * ny;
        if (d >= 1) {
          if (d >= (1 + 1 / r) ** 2) continue;
          const bright = nx * LIGHT[0] + ny * LIGHT[1] > 0.1;
          const c = world.line ?? (bright ? world.air : undefined);
          if (c) dots[y * size + x] = word(c) ?? 0;
          continue;
        }
        const n = [nx, ny, Math.sqrt(1 - d)] as const;
        const [bx, by, bz] = [dot(X, n), dot(Y, n), dot(Z, n)];
        const long = Math.atan2(bx, bz);
        const lat = Math.asin(Math.max(-1, Math.min(1, by)));
        const light = dot(n, LIGHT);
        at.push(y * size + x);
        col.push(((long / TURN) * w + w) % w);
        row.push(Math.min(h - 1, Math.floor((lat / Math.PI + 0.5) * h)) * w);
        lit.push(
          (1.02 - light) * 3.4 +
            (BAYER[(y % 4) * 4 + (x % 4)] - 0.5) * 0.45 +
            (world.shadow?.(...n) ?? 0)
        );
        // At night no slope is any brighter than the other.
        const day = Math.max(0, Math.min(1, light * 2 + 0.3)) * 3.4;
        const [sin, cos] = [Math.sin(long), Math.cos(long)];
        le.push((sun[0] * cos - sun[2] * sin) * day);
        ls.push(
          (sun[1] * Math.cos(lat) - by * (sun[0] * sin + sun[2] * cos)) * day
        );
      }
    const canvas = makeCanvas(size, size);
    const inks = [...world.ramps, ...(world.clouds ? [world.clouds] : [])];
    return {
      size,
      at: Uint32Array.from(at),
      col: Float32Array.from(col),
      row: Uint32Array.from(row),
      lit: Float32Array.from(lit),
      le: Float32Array.from(le),
      ls: Float32Array.from(ls),
      image,
      dots,
      canvas,
      g: context(canvas, true),
      inks: Uint32Array.from(inks.flat(), (c) => word(c) ?? 0),
    };
  }

  /**
   * With its middle at (x, y); `turn` counts laps, and what we see goes to the
   * left. Clouds go their own way, that many laps further.
   */
  draw(p: Pen, x: number, y: number, turn: number, drift = 0) {
    this.bake();
    const { view } = this;
    if (!view) return;
    const { w, kind, tone, east, south, cloud, lamp, world } = this;
    const step = Math.floor(turn * w * 3);
    if (step !== this.step) {
      this.step = step;
      const { at, col, row, lit, le, ls, dots, inks } = view;
      const lap = (v: number) => ((v % w) + w) % w;
      const ground = lap(step / 3);
      const sky = lap(step / 3 + drift * w);
      const over = world.clouds ? world.ramps.length * 6 : 0;
      for (let i = 0; i < at.length; i++) {
        const k = row[i] + (Math.floor(col[i] + ground) % w);
        let ink = kind[k] * 6;
        let dim = lit[i] + tone[k] + east[k] * le[i] + south[k] * ls[i];
        if (over) {
          const c = cloud[row[i] + (Math.floor(col[i] + sky) % w)];
          if (c > 0) {
            ink = over;
            dim = lit[i] + 0.9 - c * 1.4;
          } else if (cloud[row[i] + (Math.floor(col[i] + sky + w - 3) % w)] > 0)
            dim += 0.8;
          else if (lamp[k] && dim > 4.6) {
            dots[at[i]] = LAMP;
            continue;
          }
        }
        dots[at[i]] = inks[ink + (dim < 0 ? 0 : dim > 5 ? 5 : dim | 0)];
      }
      view.g.putImageData(view.image, 0, 0);
    }
    const half = view.size / 2;
    p.g.drawImage(view.canvas, p.snap(x) - half, p.snap(y) - half);
  }

  /** Where a spot is seen, from the middle; `z` below 0 is on the far side. */
  spot(x: number, y: number, z: number, turn: number) {
    const [sin, cos] = [Math.sin(turn * TURN), Math.cos(turn * TURN)];
    return this.joint.spot(
      (x * cos - z * sin) * this.r,
      y * this.r,
      (z * cos + x * sin) * this.r
    );
  }
}
const LAMP = word('#ffd070') ?? 0;
