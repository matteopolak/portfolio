/* Pieces that machines and scenes share. */
import {
  context,
  corner,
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
  const r = corner(w, h);
  p.round(x, y, w, h, r, K);
  p.round(x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1), dark);
  p.round(x + 1, y + 1, w - 4, h - 5, Math.max(0, r - 1), mid);
  p.rect(x + r, y + 1, w - 3 - r, 1, light);
  p.rect(x + 1, y + r, 1, h - 4 - r, light);
  if (!rivets) return;
  for (const rx of [x + 4, x + w - 6])
    for (const ry of [y + 4, y + h - 8]) {
      p.rect(rx, ry + 1, 2, 1, dark);
      p.rect(rx, ry, 2, 1, light);
    }
}
/**
 * A turned post, `w` wide in the middle of `x`: a round shaft between two
 * collars, with a cap on top and a foot under it.
 */
export function column(
  p: Pen,
  x: number,
  y: number,
  h: number,
  [dark, mid, light]: Tone,
  w = 7
) {
  const left = x - (w + 1) / 2;
  p.rect(left, y, w + 1, h, K);
  p.rect(left + 1, y, w - 1, h, mid);
  p.rect(left + 2, y, 1, h, light);
  p.rect(left + w - 2, y, 2, h, dark);
  const ring = (at: number, out: number, high: number) => {
    p.round(left - out, at, w + 1 + out * 2, high, 1, K);
    p.rect(left - out + 1, at + 1, w - 1 + out * 2, high - 2, mid);
    p.rect(left - out + 1, at + 1, w - 1 + out * 2, 1, light);
    p.rect(left + w + out - 2, at + 1, 2, high - 2, dark);
  };
  if (h > 34) {
    ring(y + 7, 1, 4);
    ring(y + h - 11, 1, 4);
  }
  ring(y, 2, 5);
  ring(y + h - 5, 3, 5);
}
/** An arrow of big pixels, pointing left, up, down or right. */
export const arrow = (p: Pen, x: number, y: number, way: number, c: string) => {
  for (let i = 0; i < 5; i++) {
    const [w, off] = [i * 2 + 2, i - 5];
    if (way === 0) p.rect(x + off, y - i - 1, 1, w, c);
    if (way === 1) p.rect(x - i - 1, y + off, w, 1, c);
    if (way === 2) p.rect(x - i - 1, y - off - 1, w, 1, c);
    if (way === 3) p.rect(x - off - 1, y - i - 1, 1, w, c);
  }
  if (way === 0) p.rect(x, y - 2, 5, 4, c);
  if (way === 1) p.rect(x - 2, y, 4, 5, c);
  if (way === 2) p.rect(x - 2, y - 5, 4, 5, c);
  if (way === 3) p.rect(x - 5, y - 2, 5, 4, c);
};

/** The box a belt comes out of or runs into. */
export function hatch(
  p: Pen,
  x: number,
  top: number,
  c: string,
  light: string
) {
  p.round(x - 11, top, 22, -top, 9, K);
  p.round(x - 10, top + 1, 20, -top - 1, 8, '#33456a');
  p.round(x - 10, top + 1, 17, -top - 1, 8, c);
  p.rect(x - 8, top + 7, 1, -top - 12, light);
  p.rect(x - 5, top + 3, 7, 1, light);
  p.round(x - 6, top + 9, 12, 14, 3, K);
  for (let k = 0; k < 3; k++) p.rect(x - 4, top + 12 + k * 4, 8, 1, light);
  p.box(x - 13, -6, 26, 6, '#33456a', K, c);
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
  for (const side of [x + 8, x + w - 8])
    column(p, side, y + 8, -y - 8, ['#2c2838', '#4a4458', '#8d87a0'], 6);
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
/** Everything that gets sent: `kind` picks one, `s` is about how wide it is. */
export function crate(p: Pen, x: number, y: number, s = 16, kind = 0) {
  const n = Math.floor(kind) % 8;
  const tape = '#e8d2a0';
  const text = (tx: number, ty: number, w: number) => {
    p.rect(tx, ty, w, 5, CREAM);
    p.rect(tx + 1, ty + 1, w - 2, 1, '#8a7a70');
    p.rect(tx + 1, ty + 3, w - 4, 1, '#8a7a70');
  };
  if (n === 1 || n === 5) {
    // Wood: planks in a frame, with a brace across.
    const [dark, mid, light] =
      n === 1
        ? ['#6b4128', '#a9713f', '#dba566']
        : ['#4a4a38', '#7a7a54', '#b0b080'];
    p.rect(x, y - s, s, s, '#3b2218');
    p.rect(x + 1, y - s + 1, s - 2, s - 2, mid);
    for (let k = 4; k < s - 2; k += 4) p.rect(x + 1, y - s + k, s - 2, 1, dark);
    for (let k = 2; k < s - 2; k++) p.rect(x + k, y - 1 - k, 2, 1, light);
    for (const side of [x + 1, x + s - 3])
      p.rect(side, y - s + 1, 2, s - 2, light);
    p.rect(x + 1, y - s + 1, s - 2, 2, light);
    p.rect(x + 1, y - 3, s - 2, 2, dark);
    for (const nx of [x + 1, x + s - 2])
      for (const ny of [y - s + 1, y - 2]) p.rect(nx, ny, 1, 1, '#3b2218');
    return;
  }
  if (n === 3) {
    // A plastic tote with a lid.
    const h = Math.round(s * 0.72);
    p.round(x + 1, y - h + 2, s - 2, h - 2, 2, '#17304a');
    p.round(x + 2, y - h + 3, s - 4, h - 4, 1, '#3a78a8');
    p.rect(x + 2, y - 3, s - 4, 1, '#245478');
    for (let k = 4; k < s - 4; k += 4)
      p.rect(x + k, y - h + 5, 1, h - 9, '#2c628c');
    p.round(x, y - h, s, 4, 1, '#17304a');
    p.rect(x + 1, y - h + 1, s - 2, 1, '#8ac4e8');
    p.rect(x + 1, y - h + 2, s - 2, 1, '#5a9cc8');
    if (s > 13) text(x + s / 2 - 4, y - h + 6, 8);
    return;
  }
  if (n === 6) {
    // A tube of posters, lying on its side.
    const h = Math.round(s * 0.46);
    p.round(x, y - h, s, h, Math.floor(h / 2), '#3b2218');
    p.round(x + 1, y - h + 1, s - 2, h - 2, Math.floor(h / 2) - 1, '#d8b888');
    p.rect(x + 3, y - h + 2, s - 6, 1, '#f6e2bc');
    p.rect(x + 3, y - 3, s - 6, 1, '#a88858');
    for (const side of [x + 2, x + s - 4])
      p.rect(side, y - h + 1, 2, h - 2, '#c84a44');
    return;
  }
  // Cardboard: a cube, a flat one, a tall one, and a present in brown paper.
  const [w, h] =
    n === 2
      ? [s, Math.round(s * 0.62)]
      : n === 4
        ? [Math.round(s * 0.74), s]
        : [s, s - (n === 7 ? 1 : 0)];
  const left = x + Math.floor((s - w) / 2);
  const top = y - h;
  const [dark, mid, light] = [
    ['#7c4e28', '#b57a42', '#dba566'],
    ['', '', ''],
    ['#8a6038', '#c99a62', '#ecc690'],
    ['', '', ''],
    ['#6e4426', '#a0683a', '#c88c54'],
    ['', '', ''],
    ['', '', ''],
    ['#8a6a48', '#c0a078', '#e0c8a0'],
  ][n];
  p.round(left, top, w, h, 1, '#3b2218');
  p.rect(left + 1, top + 1, w - 2, h - 2, mid);
  p.rect(left + 1, top + 1, w - 2, 2, light);
  p.rect(left + 1, top + 3, w - 2, 1, dark);
  p.rect(left + w - 2, top + 4, 1, h - 5, dark);
  p.rect(left + 1, y - 2, w - 2, 1, dark);
  const mid2 = left + Math.floor(w / 2);
  if (n === 7) {
    p.rect(mid2 - 1, top + 1, 2, h - 2, '#c84a44');
    p.rect(left + 1, top + Math.floor(h / 2), w - 2, 2, '#c84a44');
    p.rect(mid2 - 4, top - 2, 3, 3, '#e06a5c');
    p.rect(mid2 + 1, top - 2, 3, 3, '#e06a5c');
    return;
  }
  p.rect(mid2 - 2, top + 1, 4, n === 2 ? 3 : 5, tape);
  if (n === 4) {
    // This way up.
    for (const ax of [mid2 - 3, mid2 + 2]) {
      p.rect(ax, top + 9, 1, 4, '#3b2218');
      p.rect(ax - 1, top + 9, 3, 1, '#3b2218');
    }
  } else if (s > 13) text(left + 2, y - (n === 2 ? 7 : 8), 7);
}
/** Cloth on a rod: `lean` is how far the hem is pushed, folds go after it. */
export function curtain(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  lean: number,
  t: number,
  [dark, mid, light]: Tone
) {
  const folds = Math.round(w / 4);
  for (let k = 0; k < h; k += 2) {
    const d = k / h;
    const wide = w * (0.88 + d * 0.16) + Math.sin(d * 5 + t) * 0.4;
    const left =
      x - wide / 2 + lean * d ** 1.6 + Math.sin(d * 4 - t * 1.4) * d * 0.8;
    const high = Math.min(2, h - k);
    p.rect(left - 1, y + k, wide + 2, high, K);
    p.rect(left, y + k, wide, high, mid);
    for (let i = 0; i < folds; i++) {
      const at =
        left + (wide * (i + 0.5)) / folds + Math.sin(d * 3 + i * 2) * 0.7;
      p.rect(at - 1.5, y + k, 1, high, light);
      p.rect(at + 0.8, y + k, 1.2, high, dark);
    }
    if (h - k <= 5 && h - k > 3) p.rect(left, y + k, wide, 1, light);
  }
  // The hem hangs in little waves.
  const wide = w * 1.04;
  for (let i = 0; i < folds; i++) {
    const at = x - wide / 2 + lean + (wide * i) / folds;
    p.rect(at, y + h, wide / folds - 1, 1, dark);
    p.rect(at, y + h + 1, wide / folds - 1, 1, K);
  }
  p.round(x - w / 2 - 3, y - 2, w + 6, 4, 1, K);
  p.rect(x - w / 2 - 2, y - 1, w + 4, 1, '#ffe08a');
  p.rect(x - w / 2 - 2, y, w + 4, 1, '#c8862c');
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

const unmade: (() => unknown)[] = [];
/**
 * Something that is only made once it is needed: `node --test` has no canvas.
 * Until then it waits for `makeOne`.
 */
export function once<V>(make: () => V) {
  let made: V | undefined;
  const get = () => (made ??= make());
  unmade.push(get);
  return get;
}
/** Makes one of the things that nobody needed so far. False if there is none. */
export function makeOne() {
  const next = unmade.pop();
  next?.();
  return !!next;
}

/** A sprite from rows of letters. */
export function figure(rows: readonly string[], palette: Palette) {
  return once<Sprite>(() => makeSprite(rows, palette));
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
  const made = once(() => {
    const canvas = makeCanvas(w, h);
    draw(new Pen(context(canvas)));
    return canvas;
  });
  return (p: Pen, x: number, y: number, turn = 0, sx = 1, sy = sx) => {
    const { g } = p;
    g.save();
    g.translate(p.snap(x), p.snap(y));
    if (turn) g.rotate(turn);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    g.drawImage(made(), -ox, -oy);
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
  const frames = Array.from({ length: count }, (_, n) => once(() => frame(n)));
  return (p: Pen, x: number, y: number, turn: number) => {
    const at = Math.floor((turn / (Math.PI * 2)) * count);
    const n = ((at % count) + count) % count;
    const sprite = frames[n]();
    p.g.drawImage(
      sprite,
      p.snap(x - sprite.width / 2),
      p.snap(y - sprite.height / 2)
    );
  };
}

/** The same for a picture: painted once with the pen, and then turned. */
export function modelled(
  w: number,
  h: number,
  draw: (p: Pen) => void,
  thick = 3
) {
  const made = once(() => {
    const g = context(makeCanvas(w, h), true);
    draw(new Pen(g));
    const { data } = g.getImageData(0, 0, w, h);
    const palette: Record<string, string> = {};
    const letters = new Map<string, string>();
    const rows = Array.from({ length: h }, (_, y) => {
      let row = '';
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        if (data[o + 3] < 128) {
          row += '.';
          continue;
        }
        const color = `#${[0, 1, 2]
          .map((i) => data[o + i].toString(16).padStart(2, '0'))
          .join('')}`;
        let letter = letters.get(color);
        if (!letter) {
          letter = String.fromCharCode(0x1000 + letters.size);
          letters.set(color, letter);
          palette[letter] = color;
        }
        row += letter;
      }
      return row;
    });
    return spinner(rows, palette, thick, 48);
  });
  return (p: Pen, x: number, y: number, turn: number) => made()(p, x, y, turn);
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

/**
 * Fire in four colours, licking to and fro: `wide` is half its width, `high`
 * how far it reaches. Its tip is ragged, and bits of it come off.
 */
export function fire(
  p: Pen,
  x: number,
  y: number,
  wide: number,
  high: number,
  t: number,
  seed: number
) {
  for (const [v, w, c] of [
    [1, 1, '#c8352c'],
    [0.82, 0.78, '#f07f2e'],
    [0.58, 0.54, '#ffc93d'],
    [0.32, 0.3, '#fff4b0'],
  ] as const) {
    const h =
      high *
      v *
      (1 + Math.sin(t * 9 + seed) * 0.07 + Math.sin(t * 14 + seed * 3) * 0.05);
    for (let k = 0; k < h; k++) {
      const u = k / h;
      const lick = 1 + Math.sin(k * 0.9 - t * 17 + seed * 5) * 0.3 * u;
      const half = wide * w * Math.sin(Math.PI * (0.3 + u * 0.7)) ** 0.8 * lick;
      if (half < 0.4) continue;
      const off =
        (Math.sin(t * 8 + seed - k * 0.22) +
          Math.sin(t * 13 - k * 0.41) * 0.5) *
        u *
        wide *
        0.5;
      p.rect(
        Math.round(x + off - half),
        Math.round(y) - k - 1,
        Math.max(1, Math.round(half * 2)),
        1,
        c
      );
    }
  }
  if (high > 12)
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.7 + i / 3 + seed) % 1;
      const size = u < 0.5 ? 2 : 1;
      p.rect(
        Math.round(x + Math.sin(u * 7 + i * 2 + seed) * wide * 0.8),
        Math.round(y - high * (0.75 + u * 0.55)),
        size,
        size,
        u < 0.35 ? '#ffc93d' : '#f07f2e'
      );
    }
}
