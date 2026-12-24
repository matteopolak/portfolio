/*
 * Rock that comes down over a page until nothing of it is left, and then opens
 * around a hole, with whatever is there by then behind it.
 */
import rockUrl from '../../assets/site/rock.png?url';
import { sound } from '../engine/audio.ts';
import { context, hash, noise, Pen } from '../engine/pix.ts';
import { ease, K } from '../engine/parts.ts';
import { DIG_H, DIG_W, drawDigging } from './digging.ts';

/** How long each part takes, in seconds. */
const FALL = 0.62;
const OPEN = 0.7;

let tile: Promise<HTMLImageElement> | undefined;
/** The picture of the rock, once. */
export const fetchRock = () =>
  (tile ??= (async () => {
    const image = new Image();
    image.src = rockUrl;
    await image.decode();
    return image;
  })());

export class Curtain {
  private readonly canvas = document.createElement('canvas');
  private readonly pen: Pen;
  private readonly size: number;
  private readonly w: number;
  private readonly h: number;
  private readonly rock: CanvasPattern;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
    .matches;
  private frame = 0;

  constructor(host: Element, image: HTMLImageElement) {
    const { canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    this.size = Math.max(1, Math.round(2 * ratio));
    this.w = Math.ceil((innerWidth * ratio) / this.size);
    this.h = Math.ceil((innerHeight * ratio) / this.size);
    canvas.width = this.w * this.size;
    canvas.height = this.h * this.size;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `position:fixed;z-index:60;top:0;left:0;width:${canvas.width / ratio}px;height:${canvas.height / ratio}px;image-rendering:pixelated`;
    const g = context(canvas);
    g.scale(this.size, this.size);
    g.imageSmoothingEnabled = false;
    this.pen = new Pen(g);
    this.pen.fine = this.size;
    this.rock = g.createPattern(image, 'repeat')!;
    host.append(canvas);
  }

  remove() {
    cancelAnimationFrame(this.frame);
    this.canvas.remove();
  }

  /** Draws until `draw` says that it is done. */
  private run(draw: (t: number) => boolean) {
    cancelAnimationFrame(this.frame);
    return new Promise<void>((done) => {
      let from = 0;
      const next = (now: number) => {
        from ||= now;
        if (draw((now - from) / 1000)) return done();
        this.frame = requestAnimationFrame(next);
      };
      this.frame = requestAnimationFrame(next);
    });
  }

  /** The slab, with its lower edge at `end`; it moves as one piece. */
  private slab(end: number) {
    const { pen, w } = this;
    const { g } = pen;
    g.clearRect(0, 0, w, this.h);
    // Columns two pixels wide, each a little longer or shorter.
    const long = (x: number) =>
      end - 26 + noise(x / 19, 3) * 20 + hash(x >> 2, 5) * 6;
    g.save();
    g.beginPath();
    for (let x = 0; x < w; x += 2) g.rect(x, 0, 2, Math.round(long(x)));
    g.clip();
    g.translate(0, Math.round(end) % 192);
    g.fillStyle = this.rock;
    g.fillRect(0, -192, w, this.h + 400);
    g.restore();
    for (let x = 0; x < w; x += 2) {
      const y = Math.round(long(x));
      const beside = Math.min(
        y,
        Math.round(long(Math.max(0, x - 2))),
        Math.round(long(x + 2))
      );
      pen.rect(x, beside, 2, y - beside + 1, K);
    }
  }

  /** Comes down from the top, with stones that fall ahead of it. */
  async fall() {
    if (this.still) return this.slab(this.h + 60);
    sound.wake();
    sound.rumble(FALL);
    const { pen, w, h } = this;
    await this.run((t) => {
      const u = t / FALL;
      const end = Math.min(1, u * u) * (h + 40);
      this.slab(end);
      for (let i = 0; i < 26; i++) {
        const x = hash(i, 1) * w;
        const y = end - 20 + t * t * (240 + hash(i, 2) * 620);
        const s = 2 + Math.floor(hash(i, 3) * 5);
        pen.rect(x, y, s, s, K);
        pen.rect(x + 1, y + 1, s - 1, s - 1, '#8a5f42');
      }
      return u >= 1;
    });
  }

  /** The drill, if it takes a while. */
  async wait(until: Promise<unknown>) {
    let there = false;
    let thud = this.still;
    void until.finally(() => (there = true));
    const { pen, w, h } = this;
    const { g } = pen;
    const small = document.createElement('canvas');
    small.width = DIG_W * this.size;
    small.height = DIG_H * this.size;
    const inner = new Pen(context(small));
    inner.g.scale(this.size, this.size);
    inner.fine = this.size;
    await this.run((t) => {
      if (there) return true;
      if (!thud) sound.boom();
      thud = true;
      // It lands with a thud.
      const shake = this.still ? 0 : Math.max(0, 0.25 - t) * 16;
      this.slab(h + 60 + Math.round(Math.sin(t * 70) * shake));
      if (t > 0.4) {
        const x = Math.round((w - DIG_W) / 2);
        const y = Math.round((h - DIG_H) / 2);
        pen.ellipse(
          w / 2,
          h / 2 + 2,
          DIG_W * 0.62,
          DIG_H,
          'rgba(23,17,31,0.5)'
        );
        drawDigging(inner, 1 - 1 / (1 + (t - 0.4) * 0.5), t, this.still);
        g.drawImage(small, x, y, DIG_W, DIG_H);
      }
      return false;
    });
    await until;
  }

  /** The hole at a place on the page, as far open as `u` says. */
  private hole(px: number, py: number, u: number) {
    const { pen, w, h } = this;
    const { g } = pen;
    this.slab(h + 60);
    const x = (px / innerWidth) * w;
    const y = (py / innerHeight) * h;
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 24;
    const r = u * far;
    if (r < 1) return;
    /** Half of its width in a row, which is two pixels high. */
    const half = (row: number, more: number) => {
      const d = row + 1 - y;
      const jag =
        (noise(row / 13, 7) - 0.5) * 12 + (hash(row >> 2, 9) - 0.5) * 5;
      const at = r + jag * Math.min(1, r / 40) + more;
      return at > Math.abs(d) ? Math.sqrt(at * at - d * d) : 0;
    };
    for (let row = 0; row < h; row += 2) {
      const lit = half(row, 6);
      if (!lit) continue;
      pen.rect(x - lit, row, lit * 2, 2, '#b98560');
      const line = half(row, 2);
      if (line) pen.rect(x - line, row, line * 2, 2, K);
      const open = half(row, 0);
      if (open) g.clearRect(pen.snap(x - open), row, pen.snap(open * 2), 2);
    }
  }

  async open(x: number, y: number) {
    if (!this.still) {
      sound.dig();
      await this.run((t) => {
        this.hole(x, y, ease(Math.min(1, t / OPEN)) ** 1.5);
        return t >= OPEN;
      });
    }
    this.remove();
  }

  /** The same backwards. */
  async close(x: number, y: number) {
    if (this.still) return this.slab(this.h + 60);
    await this.run((t) => {
      this.hole(x, y, 1 - ease(Math.min(1, t / OPEN)));
      return t >= OPEN;
    });
  }

  /** Goes back up to where it came from. */
  async rise() {
    if (!this.still) {
      // The one of the game is gone with it.
      sound.wake();
      sound.rumble(FALL);
      await this.run((t) => {
        const u = Math.min(1, t / FALL);
        this.slab((1 - u * u) * (this.h + 40));
        return u >= 1;
      });
    }
    this.remove();
  }
}
