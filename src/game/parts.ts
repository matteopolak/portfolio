/* Pieces that machines and scenes share. */
import { makeSprite, type Palette, type Pen, type Sprite } from './pix.ts';
import type { MachineState } from './types.ts';

export const K = '#17111f';
export const CREAM = '#fff4dc';
/** Lines of text that scroll through something `h` pixels high. */
export function scroll(
  p: Pen,
  lines: readonly string[],
  x: number,
  y: number,
  rows: number,
  t: number,
  color: string,
  w: number
) {
  p.g.save();
  p.g.beginPath();
  p.g.rect(x, y, w, rows * 10);
  p.g.clip();
  const off = (t * 8) % (lines.length * 10);
  for (let i = 0; i <= rows; i++) {
    const n = (Math.floor(off / 10) + i) % lines.length;
    p.text(lines[n], x + 2, y + i * 10 - Math.floor(off % 10), color);
  }
  p.g.restore();
}
export const blink = (t: number, hz = 1) => Math.floor(t * hz * 2) % 2 === 0;
/** 0 to 1 while a machine that takes `seconds` is running, else -1. */
export const running = (s: MachineState, seconds: number) =>
  s.run < seconds ? s.run / seconds : -1;
/**
 * How far things have moved: `rate` pixels a second, and while the machine runs
 * `laps` whole laps of `lap` pixels on top, so nothing jumps when it slows down.
 */
export const moved = (s: MachineState, rate: number, lap: number, laps = 2) =>
  s.t * rate + (Math.min(s.run, 6) / 6) * lap * laps;
/** Draws inside a box only: things slide in and out from behind its edges. */
export function inside(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  draw: () => void
) {
  p.g.save();
  p.g.beginPath();
  p.g.rect(p.snap(x), p.snap(y), p.snap(w), p.snap(h));
  p.g.clip();
  draw();
  p.g.restore();
}
/** The box a belt comes out of or runs into. */
export function hatch(
  p: Pen,
  x: number,
  top: number,
  c: string,
  light: string
) {
  p.box(x - 9, top, 18, -top, c, K, light);
  p.rect(x - 5, top + 5, 10, 2, K);
  p.rect(x - 5, top + 9, 10, 2, K);
  p.rect(x - 8, -5, 16, 4, 'rgba(23,17,31,0.35)');
}
/** The lever that shows a machine can be hit. */
export function lever(p: Pen, x: number, s: MachineState) {
  p.box(x - 5, -8, 10, 8, '#5a5468', K, '#8d93a6');
  const down = s.run < 0.5;
  p.line(x, -8, x + (down ? 9 : -5), down ? -14 : -21, '#d7dbe6', 2);
  p.disc(x + (down ? 10 : -5), down ? -15 : -23, 3, '#e23d3d');
}
export function belt(p: Pen, x: number, y: number, w: number, t: number) {
  p.box(x, y, w, 8, '#3a3248', K, '#8d93a6');
  for (let i = 0; i < w - 8; i += 8)
    p.rect(x + 2 + ((i + t * 24) % (w - 6)), y + 3, 3, 2, '#8d93a6');
  for (let i = 6; i < w; i += 24) {
    p.disc(x + i, y + 10, 3, '#8d93a6');
    p.disc(x + i, y + 10, 1, K);
  }
  p.rect(x + 6, y + 13, 4, -y - 13, '#241d33');
  p.rect(x + w - 10, y + 13, 4, -y - 13, '#241d33');
}
export function shelf(
  p: Pen,
  x: number,
  y: number,
  w: number,
  c: string,
  d: string
) {
  p.rect(x, y, w, 3, c);
  p.rect(x, y + 3, w, 2, d);
}
export function windowGrid(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  sky: readonly string[],
  frame: string
) {
  p.rect(x - 2, y - 2, w + 4, h + 4, frame);
  sky.forEach((c, i) =>
    p.rect(x, y + (h / sky.length) * i, w, Math.ceil(h / sky.length), c)
  );
  p.rect(x + w / 2 - 1, y, 2, h, frame);
  p.rect(x, y + h / 2 - 1, w, 2, frame);
}
export function crate(p: Pen, x: number, y: number, s = 16, c = '#b57a42') {
  p.box(x, y - s, s, s, c, '#5c3823', '#dba566');
  p.rect(x + 2, y - s + 3, s - 4, 1, '#8a5a34');
  p.rect(x + 2, y - 4, s - 4, 1, '#8a5a34');
  p.rect(x + s / 2 - 2, y - s + 1, 4, 5, '#e6d2a6');
}
export function monitor(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  screen = '#1f3a3f'
) {
  p.box(x, y, w, h, '#3a3248', K, '#5a5468');
  p.rect(x + 3, y + 3, w - 6, h - 6, screen);
}

export const ease = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
/** Eased 0 to 1 while `t` goes from `a` to `b`. */
export const span = (t: number, a: number, b: number) =>
  ease((t - a) / (b - a));

/** A sprite that is only made once it is drawn: `node --test` has no canvas. */
export function figure(rows: readonly string[], palette: Palette) {
  let made: Sprite | undefined;
  return () => (made ??= makeSprite(rows, palette));
}

/** A round thing with a rim, a light side and a dark side. */
export function ball(
  p: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  [dark, mid, light]: readonly [string, string, string]
) {
  p.ellipse(x, y, rx + 1, ry + 1, K);
  p.ellipse(x, y, rx, ry, dark);
  p.ellipse(x - rx * 0.06, y - ry * 0.08, rx * 0.9, ry * 0.88, mid);
  p.ellipse(x - rx * 0.24, y - ry * 0.32, rx * 0.5, ry * 0.42, light);
}
