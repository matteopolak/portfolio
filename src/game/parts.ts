/* Pieces that machines and scenes share. */
import {
  context,
  makeCanvas,
  makeSprite,
  Pen,
  type Palette,
  type Sprite,
} from './pix.ts';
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
export type Tone = readonly [dark: string, mid: string, light: string];
/** Sheet metal: round corners, a lit edge, a shaded foot and four rivets. */
export function panel(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  [dark, mid, light]: Tone,
  rivets = true
) {
  p.rect(x + 1, y, w - 2, h, K);
  p.rect(x, y + 1, w, h - 2, K);
  p.rect(x + 1, y + 1, w - 2, h - 2, mid);
  p.rect(x + w - 3, y + 2, 2, h - 3, dark);
  p.rect(x + 1, y + h - 4, w - 2, 3, dark);
  p.rect(x + 1, y + 1, w - 3, 1, light);
  p.rect(x + 1, y + 1, 1, h - 5, light);
  if (!rivets) return;
  for (const rx of [x + 4, x + w - 6])
    for (const ry of [y + 4, y + h - 8]) {
      p.rect(rx, ry + 1, 2, 1, dark);
      p.rect(rx, ry, 2, 1, light);
    }
}
/** The box a belt comes out of or runs into. */
export function hatch(
  p: Pen,
  x: number,
  top: number,
  c: string,
  light: string
) {
  panel(p, x - 10, top, 20, -top, ['#33456a', c, light], false);
  for (let k = 0; k < 3; k++) {
    p.rect(x - 5, top + 5 + k * 4, 10, 2, '#26324a');
    p.rect(x - 5, top + 7 + k * 4, 10, 1, light);
  }
  p.box(x - 12, -5, 24, 5, '#33456a', K, c);
}
/** The lever that shows a machine can be hit. */
export function lever(p: Pen, x: number, s: MachineState) {
  // Down at once, back up with a little bounce.
  const back = Math.max(0, s.run - 0.5);
  const u =
    s.run < 0.5
      ? Math.min(1, s.run / 0.12)
      : Math.max(0, 1 - back / 0.3) -
        Math.sin(back * 22) * Math.exp(-back * 7) * 0.2;
  leverArm(p, x, -7, -0.42 + u * 1.3);
  panel(p, x - 8, -8, 16, 8, ['#3a3548', '#6a6480', '#a8a2bc'], false);
  p.rect(x - 4, -6, 8, 2, K);
}
export function belt(p: Pen, x: number, y: number, w: number, t: number) {
  p.box(x, y, w, 9, '#3a3248', K, '#8d93a6', '#241d33');
  for (let i = 0; i < w - 8; i += 12) {
    const at = x + 2 + ((i + t * 24) % (w - 8));
    p.rect(at, y + 2, 5, 1, '#6a6480');
    p.rect(at, y + 3, 5, 1, '#241d33');
  }
  for (let i = 8; i < w; i += 24) {
    p.rect(x + i - 2, y + 9, 4, -y - 9, '#241d33');
    roller(p, x + i, y + 9, t * 5 + i);
  }
  for (const side of [x + 4, x + w - 11]) {
    p.box(side, y + 9, 7, -y - 9, '#4a4458', K, '#8d87a0', '#2c2838');
    p.box(side - 2, -4, 11, 4, '#4a4458', K, '#8d87a0');
  }
}
/** Under a belt; its two marks show that it turns. */
export function roller(p: Pen, x: number, y: number, a: number) {
  p.disc(x, y, 4, K);
  p.disc(x, y, 3, '#8d93a6');
  p.rect(x - 2, y - 2, 2, 1, '#d7dbe6');
  for (const side of [0, Math.PI])
    p.rect(
      x + Math.cos(a + side) * 1.6 - 0.5,
      y + Math.sin(a + side) * 1.6 - 0.5,
      1,
      1,
      K
    );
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
  panel(p, x, y, w, h, ['#241d33', '#3a3248', '#6a6480'], false);
  p.rect(x + 3, y + 3, w - 6, h - 6, screen);
  // Light on the glass, and one that says it is on.
  inside(p, x + 3, y + 3, w - 6, h - 6, () => {
    p.g.save();
    p.g.globalAlpha = 0.07;
    p.poly(
      [
        [x + w - 26, y + 3],
        [x + w - 12, y + 3],
        [x + w - 12 - h, y + h],
        [x + w - 26 - h, y + h],
      ],
      '#ffffff'
    );
    p.g.restore();
  });
  p.rect(x + w - 6, y + h - 2, 2, 1, '#5ec26a');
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

/**
 * A piece of pixel art, painted once with the pen on whole pixels. It can then
 * be moved, turned and stretched freely and stays made of pixels. (ox, oy) is
 * the pixel it turns around.
 */
export function art(
  w: number,
  h: number,
  ox: number,
  oy: number,
  draw: (p: Pen) => void
) {
  let made: HTMLCanvasElement | undefined;
  return (p: Pen, x: number, y: number, turn = 0, sx = 1, sy = sx) => {
    if (!made) {
      made = makeCanvas(w, h);
      draw(new Pen(context(made)));
    }
    const { g } = p;
    g.save();
    g.translate(p.snap(x), p.snap(y));
    if (turn) g.rotate(turn);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    g.drawImage(made, -ox, -oy);
    g.restore();
  };
}

const leverArm = art(9, 24, 4.5, 22, (p) => {
  p.rect(3, 6, 3, 18, K);
  p.rect(4, 7, 1, 16, '#d7dbe6');
  p.disc(4.5, 4.5, 4.5, K);
  p.disc(4.5, 4.5, 3.5, '#d8343c');
  p.rect(3, 7, 4, 1, '#8a1c2c');
  p.rect(2, 2, 2, 2, '#ff9a90');
});

const shade = (hex: string, by: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

/**
 * Pixel art with some thickness that turns around its upright axis: every
 * frame is worked out pixel by pixel, sides included, and kept.
 */
export function spinner(
  rows: readonly string[],
  palette: Palette,
  thick = 2,
  count = 28
) {
  const frames: Sprite[] = [];
  const frame = (n: number) => {
    const turn = (n / count) * Math.PI * 2;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const w = Math.max(...rows.map((row) => row.length));
    const mid = (w - 1) / 2;
    const wide = w + thick * 2;
    const colors: Record<string, string> = {};
    const lines = rows.map((row) => {
      const line: string[] = Array.from({ length: wide }, () => '.');
      const depth = line.map(() => -Infinity);
      // Half steps, so that no gaps open while it turns.
      for (let i = 0; i < w; i += 0.5) {
        const c = row[Math.floor(i)];
        if (!c || c === '.') continue;
        for (let z = -thick; z <= thick; z += 0.5) {
          const x = Math.round((i - mid) * cos + z * sin + (wide - 1) / 2);
          const near = z * cos - (i - mid) * sin;
          if (near <= depth[x]) continue;
          depth[x] = near;
          const front = Math.abs(z) === thick;
          const code = String.fromCharCode(
            0x100 + c.charCodeAt(0) * 2 + (front ? 0 : 1)
          );
          colors[code] ??= front ? palette[c] : shade(palette[c], 0.62);
          line[x] = code;
        }
      }
      return line.join('');
    });
    return makeSprite(lines, colors);
  };
  return (p: Pen, x: number, y: number, turn: number) => {
    const at = Math.floor((turn / (Math.PI * 2)) * count);
    const n = ((at % count) + count) % count;
    const sprite = (frames[n] ??= frame(n));
    p.g.drawImage(
      sprite,
      p.snap(x - sprite.width / 2),
      p.snap(y - sprite.height / 2)
    );
  };
}

/** Text in a window: too long, it waits, goes past like on a radio, repeats. */
export function ticker(
  p: Pen,
  text: string,
  x: number,
  y: number,
  w: number,
  t: number,
  c: string
) {
  const long = p.width(text);
  inside(p, x, y, w, 13, () => {
    if (long <= w) return p.text(text, x + w / 2, y, c, { align: 'center' });
    const gap = 22;
    const go = Math.max(0, (t % (1.4 + (long + gap) / 26)) - 1.4) * 26;
    p.text(text, x + 1 - go, y, c);
    p.text(text, x + 1 - go + long + gap, y, c);
  });
}
