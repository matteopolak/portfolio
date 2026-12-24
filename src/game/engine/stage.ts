/*
 * A small picture on a page around the game: it is as sharp as the screen,
 * stands still while nobody sees it, and thirty times a second is enough.
 */
import { context, Pen } from './pix.ts';

export interface Stage {
  /** In pixels of the art. Without a width it is as wide as its box. */
  w?: number;
  h: number;
  /** How many pixels of the page one of the art is wide; less if need be. */
  size?: number;
  still?: boolean;
  /** `t` in seconds, `w` the width now. */
  draw: (pen: Pen, t: number, w: number) => void;
}

/** Starts it on a canvas; the result stops it. */
export function runStage(canvas: HTMLCanvasElement, stage: Stage) {
  const g = context(canvas);
  const pen = new Pen(g);
  const { h, size = 2, still = false } = stage;
  const box = canvas.parentElement!;
  let w = 0;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let shown = true;
  const draw = () => {
    g.clearRect(0, 0, w, h);
    stage.draw(pen, clock, w);
  };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const room = box.clientWidth * ratio;
    if (!room) return;
    let scale = Math.max(1, Math.round(size * ratio));
    if (stage.w)
      scale = Math.max(1, Math.min(scale, Math.floor(room / stage.w)));
    const wide = stage.w ?? Math.ceil(room / scale);
    if (wide === w && pen.fine === scale) return;
    w = wide;
    canvas.width = w * scale;
    canvas.height = h * scale;
    canvas.style.width = `${(w * scale) / ratio}px`;
    canvas.style.height = `${(h * scale) / ratio}px`;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.imageSmoothingEnabled = false;
    pen.fine = scale;
    draw();
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (now - last < 30) return;
    clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (w) draw();
  };
  const resized = new ResizeObserver(resize);
  resized.observe(box);
  resize();
  const seen = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === shown && frame) return;
    shown = entry.isIntersecting;
    cancelAnimationFrame(frame);
    frame = 0;
    if (shown && !still) frame = requestAnimationFrame(loop);
  });
  seen.observe(canvas);
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    seen.disconnect();
  };
}
