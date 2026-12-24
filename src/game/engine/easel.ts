/*
 * For pictures that are painted once and kept. Most are made of thousands of
 * rectangles, many a single pixel: collected in memory and put down in one go
 * that takes a fraction of the time.
 */
import { context, makeCanvas, Pen, word } from './pix.ts';

/** Puts pixels down with the usual transform, unlike `putImageData`. */
export function stamp(
  g: CanvasRenderingContext2D,
  image: ImageData,
  x: number,
  y: number
) {
  const canvas = makeCanvas(image.width, image.height);
  context(canvas, true).putImageData(image, 0, 0);
  g.drawImage(canvas, x, y);
}

class Easel extends Pen {
  protected override readonly stamps = false;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly w: number;
  private readonly h: number;
  private readonly dots: Uint32Array;
  /** Where the origin is. */
  private ox = 0;
  private oy = 0;
  /** What has not been put down yet, in pixels of the picture. */
  private l = Infinity;
  private t = Infinity;
  private r = 0;
  private b = 0;
  /** Until somebody holds the context, and may draw with it at any time. */
  private alone = true;
  /** Until something is on the picture already. */
  private blank = true;

  constructor(g: CanvasRenderingContext2D) {
    super(g);
    this.ctx = g;
    this.w = g.canvas.width;
    this.h = g.canvas.height;
    this.dots = new Uint32Array(this.w * this.h);
    Object.defineProperty(this, 'g', {
      get: () => {
        this.flush();
        this.alone = this.blank = false;
        return g;
      },
    });
  }

  override get now() {
    this.flush();
    this.blank = false;
    return this.ctx;
  }

  override at(x: number, y: number, draw: () => void) {
    const { ctx, ox, oy } = this;
    ctx.save();
    ctx.translate(this.snap(x), this.snap(y));
    this.ox += this.snap(x);
    this.oy += this.snap(y);
    draw();
    // Puts down what is left before the origin moves back.
    this.flush();
    ctx.restore();
    [this.ox, this.oy] = [ox, oy];
  }

  protected override fill(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string
  ) {
    const ink = this.alone ? word(color) : undefined;
    const l = x + this.ox;
    const t = y + this.oy;
    const whole =
      Number.isInteger(l + t) && Number.isInteger(l) && Number.isInteger(w + h);
    if (
      !ink ||
      ink >>> 24 < 255 ||
      !whole ||
      !Number.isInteger(w) ||
      w < 0 ||
      h < 0
    ) {
      const g = this.now;
      g.fillStyle = color;
      return g.fillRect(x, y, w, h);
    }
    const left = Math.max(0, l);
    const top = Math.max(0, t);
    const right = Math.min(this.w, l + w);
    const bottom = Math.min(this.h, t + h);
    if (left >= right || top >= bottom) return;
    for (let row = top * this.w; row < bottom * this.w; row += this.w)
      this.dots.fill(ink, row + left, row + right);
    this.l = Math.min(this.l, left);
    this.t = Math.min(this.t, top);
    this.r = Math.max(this.r, right);
    this.b = Math.max(this.b, bottom);
  }

  flush() {
    const { l, t, r, b, w } = this;
    if (l >= r) return;
    const image = new ImageData(r - l, b - t);
    const data = new Uint32Array(image.data.buffer);
    for (let y = t; y < b; y++) {
      const row = this.dots.subarray(y * w + l, y * w + r);
      data.set(row, (y - t) * (r - l));
      row.fill(0);
    }
    this.l = this.t = Infinity;
    this.r = this.b = 0;
    if (this.blank) this.ctx.putImageData(image, l, t);
    else stamp(this.ctx, image, l - this.ox, t - this.oy);
    this.blank = false;
  }
}

/** A picture that `draw` paints. With `read` its pixels are looked at later. */
export function painted(
  w: number,
  h: number,
  draw: (p: Pen) => void,
  read = false
) {
  const canvas = makeCanvas(w, h);
  const easel = new Easel(context(canvas, read));
  draw(easel);
  easel.flush();
  return canvas;
}
