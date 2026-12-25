/*
 * The canvas: how many pixels of art fit on it, how near they are, how many of
 * the screen's own pixels are drawn, and the clock that runs whatever is shown.
 */
import { context, makeCanvas, Pen } from './pix.ts';

/** Something that can be on the screen. */
export interface Scene {
  /** Whether it needs the room it was made for, whatever the zoom is. */
  readonly fixed?: boolean;
  /** Whether nothing moves. */
  readonly paused?: boolean;
  /** Called sixty times a second. */
  step: () => void;
  /** `ahead` is how far the next step is under way, from 0 to 1. */
  draw: (ahead: number) => void;
  /** The screen has another size now. */
  resize?: () => void;
  /** After every picture: time for things that are not urgent. */
  rest?: () => void;
}

const STEP = 1 / 60;
const START = 1.2;
/** Where it is kept how much this device can draw. */
const STORE = 'dig-pixels';

export class Screen {
  readonly canvas: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  readonly pen: Pen;
  /** The size of the picture in pixels of the art. */
  w = 0;
  h = 0;
  /** The same without the zoom: hearts, signs and the shop go by that. */
  readonly view = { w: 1, h: 1 };
  /** Of the canvas on the page. Asking the page every time makes it lay out. */
  readonly box = { w: 1, h: 1 };
  /** How much of the screen's pixels are really drawn, from 0 to 1. */
  private sharp = 1;
  /** Is told how many pixels of the page one of the art is wide. */
  zoomed?: (size: number) => void;

  private scene?: Scene;
  /** What was there before, until it has faded away. */
  private old?: { picture: HTMLCanvasElement; left: number };
  private frame = 0;
  private last = 0;
  private clock = 0;
  /** How near everything is: 1 is normal. `now` is on its way to `want`. */
  private readonly near = { want: 1, now: 1, size: 0, rest: 1 };
  /**
   * How fast this device is: pictures drawn since the last look, the time that
   * took, and how many pixels a pixel of the art may be wide at the most.
   */
  private readonly pace = {
    /** The first seconds say nothing: everything is still being made. */
    time: -START,
    n: 0,
    slow: 0,
    finest: 99,
    /** What it was before the last change, and how long a picture took then. */
    before: undefined as { finest: number; each: number } | undefined,
    /** Pictures that were quick in a row, and how many it takes to go back up. */
    quick: 0,
    patience: 240,
    /** Whether the last change was one up, which may turn out too much. */
    up: false,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = context(canvas, false, false);
    this.pen = new Pen(this.g);
    try {
      this.pace.finest = Number(localStorage.getItem(STORE)) || 99;
    } catch {
      // Then it is found out again.
    }
    this.resize();
  }

  /** Shows this from the next picture on. */
  show(scene: Scene) {
    if (this.scene) {
      const { width, height } = this.canvas;
      const picture = makeCanvas(width, height);
      context(picture).drawImage(this.canvas, 0, 0);
      this.old = { picture, left: 1 };
    }
    this.scene = scene;
    Object.assign(this.pace, { time: -START, n: 0 });
    this.last = performance.now();
    this.clock = 0;
    // One picture right away: a link to the log book pauses the game at once.
    scene.step();
    this.draw(scene, 1);
    if (!this.frame) this.frame = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.scene = undefined;
  }

  private readonly loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const gap = (now - this.last) / 1000;
    this.last = now;
    const { scene } = this;
    if (!scene || scene.paused) return;
    this.watch(gap);
    this.clock += Math.min(0.1, gap);
    let steps = 0;
    while (this.clock >= STEP && steps++ < 6) {
      scene.step();
      this.clock -= STEP;
    }
    if (steps >= 6) this.clock = 0;
    this.refocus(!!scene.fixed);
    // Between two steps where the screen is faster or slower than that.
    this.draw(scene, this.clock / STEP);
    if (this.old && (this.old.left -= gap * 2.5) <= 0) this.old = undefined;
    scene.rest?.();
  };

  private draw(scene: Scene, ahead: number) {
    scene.draw(ahead);
    const { old, g } = this;
    if (!old) return;
    g.save();
    g.globalAlpha = Math.max(0, old.left);
    g.drawImage(old.picture, 0, 0, this.w, this.h);
    g.restore();
  }

  /**
   * Draws fewer pixels where they take too long, and more again once there is
   * time for them. Where fewer do not help, something else is slow, or the
   * screen only asks for so many pictures: then it goes back to all of them.
   */
  private watch(dt: number) {
    const { pace } = this;
    // A single long one is something else: another tab, or a new room,
    // so it does not count for more than this.
    pace.time += Math.min(0.1, dt);
    if (pace.time < 0) return;
    pace.n++;
    if (pace.n < 40 && (pace.time < 1.2 || pace.n < 6)) return;
    const each = pace.time / pace.n;
    pace.quick = each < 1 / 57 ? pace.quick + pace.n : 0;
    pace.n = pace.time = 0;
    const { before } = pace;
    if (before) {
      pace.before = undefined;
      if (each > before.each * 0.88) {
        pace.slow = -12;
        this.refine(before.finest);
      }
      return;
    }
    // Under 50 pictures in a second, twice in a row, or far under that.
    if (each > 1 / 50) pace.slow += each > 1 / 24 ? 2 : 1;
    else pace.slow = Math.min(0, pace.slow);
    if (pace.slow >= 2 && this.pen.fine > 1) {
      pace.slow = 0;
      // The time goes with the number of pixels, so this should be about right.
      const { fine } = this.pen;
      const fits = Math.floor(fine * Math.sqrt(1 / 60 / each));
      // With fewer than three nothing moves smoothly, so only if it has to.
      const least = each > 1 / 24 ? 1 : each > 1 / 36 || fine <= 3 ? 2 : 3;
      if (fine <= least) return;
      if (pace.up) pace.patience *= 3;
      pace.up = false;
      pace.before = { finest: pace.finest, each };
      this.refine(Math.max(least, Math.min(fine - 1, fits)));
    } else if (pace.finest < 99 && pace.quick > pace.patience) {
      // Up a step; if that is too much, the next try takes longer.
      pace.quick = 0;
      pace.up = true;
      const next = pace.finest + 1;
      this.refine(next < this.size ? next : 99);
    }
  }

  private refine(finest: number) {
    this.pace.finest = finest;
    this.resize();
    try {
      localStorage.setItem(STORE, `${finest}`);
    } catch {
      // Only for now, then.
    }
  }

  /** How many screen pixels wide the art is without any zoom. */
  private get size() {
    const { w, h } = this.box;
    const ratio = window.devicePixelRatio || 1;
    return Math.max(
      1,
      Math.round(Math.sqrt((w * h * ratio * ratio) / (470 * 270)))
    );
  }

  get zoom() {
    return this.near.want;
  }
  /** A pinch. Once it is over (`settle`) the pixels of the art get whole. */
  set zoom(by: number) {
    this.near.want = Math.max(0.6, Math.min(1.7, by));
  }
  settle() {
    this.near.want =
      Math.max(1, Math.round(this.near.want * this.size)) / this.size;
  }

  /** The picture gets a new size at every whole step, and is stretched between. */
  private refocus(fixed: boolean) {
    const { near, size } = this;
    const want = fixed ? 1 : near.want;
    const gap = want - near.now;
    if (!gap) return;
    near.now = Math.abs(gap) < 0.004 ? want : near.now + gap * 0.3;
    const scale = Math.max(1, Math.floor(near.now * size + 0.001));
    if (scale !== near.size) this.resize();
    const rest = (near.now * size) / scale;
    near.rest = rest;
    this.canvas.style.transform = rest > 1.001 ? `scale(${rest})` : '';
    this.zoomed?.((scale * rest) / (window.devicePixelRatio || 1));
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const { box, canvas, near } = this;
    [box.w, box.h] = [canvas.clientWidth, canvas.clientHeight];
    const w = Math.max(1, Math.round(box.w * ratio));
    const h = Math.max(1, Math.round(box.h * ratio));
    const scale = Math.max(1, Math.floor(near.now * this.size + 0.001));
    // Zoomed, the text over it would not be readable with only one.
    const least = scale === this.size ? 1 : 2;
    const fine = Math.min(scale, Math.max(least, this.pace.finest));
    near.size = scale;
    this.sharp = fine / scale;
    this.w = Math.ceil(w / scale);
    this.h = Math.ceil(h / scale);
    // As many screen pixels as there are; the art is `scale` of them wide.
    // Slow devices draw fewer, and the page stretches them.
    canvas.width = this.w * fine;
    canvas.height = this.h * fine;
    this.g.setTransform(fine, 0, 0, fine, 0, 0);
    this.g.imageSmoothingEnabled = false;
    this.pen.fine = fine;
    this.view.w = Math.ceil(w / this.size);
    this.view.h = Math.ceil(h / this.size);
    this.scene?.resize?.();
  }

  /** How many pixels of the page one of the art is wide, without the zoom. */
  get px() {
    return this.size / (window.devicePixelRatio || 1);
  }

  /**
   * Draws something over the picture that stays as big as it is, however near
   * everything else is. Gets where a point of the picture is then.
   */
  over(draw: (at: (x: number, y: number) => [number, number]) => void) {
    const { g, pen, canvas, near } = this;
    const { fine } = pen;
    const size = this.size * this.sharp;
    const by = size / near.rest;
    const aside = (1 - 1 / near.rest) / 2;
    const [left, top] = [canvas.width * aside, canvas.height * aside];
    g.save();
    g.setTransform(by, 0, 0, by, left, top);
    pen.fine = size;
    draw((x, y) => [(x * fine - left) / by, (y * fine - top) / by]);
    pen.fine = fine;
    g.restore();
  }
}
