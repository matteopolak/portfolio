/*
 * Darkness, multiplied over the finished picture. Light falls off in a few
 * dithered steps, and is worked out for every second pixel.
 */
import { SKY } from './generate.ts';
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

export class Darkness {
  private canvas = makeCanvas(1, 1);
  private g = context(this.canvas, true);
  private image = this.g.createImageData(1, 1);
  private levels = new Float32Array(3);

  resize(w: number, h: number) {
    this.canvas = makeCanvas(Math.ceil(w / 2) + 1, Math.ceil(h / 2) + 1);
    this.g = context(this.canvas, true);
    this.image = this.g.createImageData(this.canvas.width, this.canvas.height);
    this.levels = new Float32Array(this.canvas.width * this.canvas.height * 3);
  }

  draw(
    g: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    dark: Rgb,
    lights: readonly Light[]
  ) {
    const { width: w, height: h } = this.canvas;
    const { levels } = this;
    const x0 = Math.floor(camX / 2) * 2;
    const y0 = Math.floor(camY / 2) * 2;
    for (let y = 0; y < h; y++) {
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
      for (let y = Math.max(0, Math.floor(ly - lr)); y <= last; y++) {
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
    for (let y = 0, i = 0, o = 0; y < h; y++)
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
    this.g.putImageData(this.image, 0, 0);
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.drawImage(this.canvas, x0 - camX, y0 - camY, w * 2, h * 2);
    g.restore();
  }
}
