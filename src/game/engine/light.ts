/*
 * Darkness, multiplied over the finished picture. Light falls off in a few
 * dithered steps, and is worked out for every second pixel.
 */
import { SKY } from '../world/generate.ts';
import { BAYER, context, makeCanvas, T, type Rgb } from './pix.ts';

export interface Light {
  x: number;
  y: number;
  r: number;
  color: Rgb;
  power: number;
}

/** What the hero sees by. */
export const lampAt = (me: { x: number; y: number }, lamp: boolean): Light => ({
  x: me.x,
  y: me.y - 10,
  r: lamp ? 215 : 105,
  color: [255, 226, 176],
  power: lamp ? 0.95 : 0.7,
});

const TONES = 12;
const TONE = Uint8ClampedArray.from(
  { length: TONES },
  (_, i) => (i / TONES) * 255
);

/** This many cells more than fit on the screen, for when the camera moves. */
const SPARE = 9;
/** Light changes softly, so this often is enough, in seconds. */
const EVERY = 1 / 32;

export class Darkness {
  /** When it was worked out, and for which corner of the picture. */
  private made?: { t: number; x: number; y: number };
  private canvas = makeCanvas(1, 1);
  private g = context(this.canvas, true);
  private image = this.g.createImageData(1, 1);
  private levels = new Float32Array(3);

  resize(w: number, h: number) {
    this.canvas = makeCanvas(
      Math.ceil(w / 2) + SPARE,
      Math.ceil(h / 2) + SPARE
    );
    this.g = context(this.canvas, true);
    this.image = this.g.createImageData(this.canvas.width, this.canvas.height);
    this.levels = new Float32Array(this.canvas.width * this.canvas.height * 3);
    this.made = undefined;
  }

  draw(
    g: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    /** In seconds. */
    t: number,
    dark: Rgb,
    lights: readonly Light[]
  ) {
    const { width: w, height: h } = this.canvas;
    const { made } = this;
    const reach = (SPARE - 1) * 2;
    if (
      !made ||
      t < made.t ||
      t - made.t >= EVERY ||
      camX < made.x ||
      camY < made.y ||
      camX > made.x + reach ||
      camY > made.y + reach
    ) {
      const x = Math.floor(camX / 2) * 2 - (reach >> 1);
      const y = Math.floor(camY / 2) * 2 - (reach >> 1);
      this.made = { t, x, y };
      this.work(x, y, dark, lights);
    }
    const { x, y } = this.made!;
    // Above the ground there is no darkness: only what is below that is drawn.
    const from = this.top(y);
    if (from >= h) return;
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.drawImage(
      this.canvas,
      0,
      from,
      w,
      h - from,
      x - camX,
      y - camY + from * 2,
      w * 2,
      (h - from) * 2
    );
    g.restore();
  }

  /** The first row that is under the ground. */
  private top(y0: number) {
    return Math.max(0, Math.floor((SKY * T - y0) / 2));
  }

  private work(x0: number, y0: number, dark: Rgb, lights: readonly Light[]) {
    const { width: w, height: h } = this.canvas;
    const { levels } = this;
    const from = this.top(y0);
    if (from >= h) return;
    for (let y = from; y < h; y++) {
      const under = Math.max(0, Math.min(1, (y0 + y * 2 - SKY * T) / 70));
      const r = 1 - (1 - dark[0]) * under;
      const gr = 1 - (1 - dark[1]) * under;
      const b = 1 - (1 - dark[2]) * under;
      for (let i = y * w * 3; i < (y + 1) * w * 3; i += 3) {
        levels[i] = r;
        levels[i + 1] = gr;
        levels[i + 2] = b;
      }
    }
    for (const light of lights) {
      const lx = (light.x - x0) / 2;
      const ly = (light.y - y0) / 2;
      const lr = light.r / 2;
      const r = (light.color[0] / 255) * light.power;
      const gr = (light.color[1] / 255) * light.power;
      const b = (light.color[2] / 255) * light.power;
      const last = Math.min(h - 1, Math.ceil(ly + lr) - 1);
      for (let y = Math.max(from, Math.floor(ly - lr)); y <= last; y++) {
        const dy = (y - ly) * (y - ly);
        // Only as wide as the circle is here.
        const half = Math.sqrt(Math.max(0, lr * lr - dy));
        const end = Math.min(w - 1, Math.floor(lx + half));
        let x = Math.max(0, Math.ceil(lx - half));
        for (let i = (y * w + x) * 3; x <= end; x++, i += 3) {
          const d = 1 - Math.sqrt((x - lx) * (x - lx) + dy) / lr;
          levels[i] += d * r;
          levels[i + 1] += d * gr;
          levels[i + 2] += d * b;
        }
      }
    }
    const { data } = this.image;
    const ox = (x0 / 2) & 3;
    const oy = (y0 / 2) & 3;
    for (let y = from, i = y * w * 3, o = y * w * 4; y < h; y++)
      for (let x = 0; x < w; x++, i += 3, o += 4) {
        const t = BAYER[(((y + oy) & 3) << 2) | ((x + ox) & 3)];
        const r = levels[i] * TONES + t;
        const gr = levels[i + 1] * TONES + t;
        const b = levels[i + 2] * TONES + t;
        data[o] = r >= TONES ? 255 : TONE[r | 0];
        data[o + 1] = gr >= TONES ? 255 : TONE[gr | 0];
        data[o + 2] = b >= TONES ? 255 : TONE[b | 0];
        data[o + 3] = 255;
      }
    this.g.putImageData(this.image, 0, 0, 0, from, w, h - from);
  }
}
