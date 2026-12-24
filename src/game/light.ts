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

const STEPS = 6;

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
      for (
        let y = Math.max(0, Math.floor(ly - lr));
        y < Math.min(h, ly + lr);
        y++
      )
        for (
          let x = Math.max(0, Math.floor(lx - lr));
          x < Math.min(w, lx + lr);
          x++
        ) {
          const d = 1 - Math.sqrt((x - lx) ** 2 + (y - ly) ** 2) / lr;
          if (d <= 0) continue;
          const i = (y * w + x) * 3;
          levels[i] += d * r;
          levels[i + 1] += d * gr;
          levels[i + 2] += d * b;
        }
    }
    const { data } = this.image;
    const ox = (x0 / 2) & 3;
    const oy = (y0 / 2) & 3;
    for (let y = 0, i = 0, o = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 3, o += 4) {
        const t = BAYER[(((y + oy) & 3) << 2) | ((x + ox) & 3)];
        for (let c = 0; c < 3; c++) {
          const v = levels[i + c];
          data[o + c] =
            v >= 1 ? 255 : (Math.floor(v * STEPS * 2 + t) / (STEPS * 2)) * 255;
        }
        data[o + 3] = 255;
      }
    this.g.putImageData(this.image, 0, 0);
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.drawImage(this.canvas, x0 - camX, y0 - camY, w * 2, h * 2);
    g.restore();
  }
}
