/*
 * Drawing pixels on a 2D canvas without antialiasing. The scenery, the sprites
 * and the log book's sketches all go through a `Pen`. Pictures are whole
 * pixels; on the screen things may stand between two of them, as finely as the
 * screen allows, so that they move smoothly.
 */
export type Rgb = readonly [number, number, number];

export const T = 16;

export function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** From colour `a` to colour `b`. */
export const blend = (a: string, b: string, by: number) =>
  `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * by))})`;

/** Repeatable random numbers in [0, 1). */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A repeatable value in [0, 1) for a grid point. */
export function hash(x: number, y: number, seed = 0) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1442695;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise in [-1, 1]. */
export function noise(x: number, y: number, seed = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const u = x - x0;
  const v = y - y0;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const top = hash(x0, y0, seed) * (1 - a) + hash(x0 + 1, y0, seed) * a;
  const low = hash(x0, y0 + 1, seed) * (1 - a) + hash(x0 + 1, y0 + 1, seed) * a;
  return (top * (1 - b) + low * b) * 2 - 1;
}

/** 4 by 4 ordered dither thresholds in [0, 1). */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (n) => (n + 0.5) / 16
);

export function makeCanvas(w: number, h: number) {
  const wide = Math.max(1, Math.round(w));
  const high = Math.max(1, Math.round(h));
  // The painter of the cave works where there is no document.
  if (typeof document === 'undefined')
    return new OffscreenCanvas(wide, high) as unknown as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  return canvas;
}

/**
 * `steady` keeps the picture in ordinary memory. Pictures that are written
 * pixel by pixel could otherwise show up for a frame before the graphics card
 * has them.
 */
export function context(
  canvas: HTMLCanvasElement,
  steady = false,
  alpha = true
) {
  const g = canvas.getContext('2d', { willReadFrequently: steady, alpha });
  if (!g) throw new Error('No 2D canvas');
  g.imageSmoothingEnabled = false;
  return g;
}

export type Palette = Readonly<Record<string, string>>;

const TEXT_FONT = '10px "Dig Text"';
/** One font pixel is one screen pixel at this size; `scale` multiplies it. */
const HEAD_SIZE = 56 / 3;

type Align = 'left' | 'center' | 'right';

/** How round the corners of a box of that size are. */
export const corner = (w: number, h: number) => {
  const small = Math.min(w, h);
  return small < 6 ? 0 : small < 13 ? 1 : small < 26 ? 2 : 3;
};
interface Label {
  picture: HTMLCanvasElement;
  wide: number;
  /** From its top to the line it stands on. */
  up: number;
}
/** Text with an outline is written nine times, so it is kept as a picture. */
const labels = new Map<string, Label>();
/** Whether what is written with it now is right for good. A worker has its own fonts. */
const settled = (font: string, text: string) =>
  (typeof document === 'undefined'
    ? (self as unknown as { fonts: FontFaceSet })
    : document
  ).fonts.check(font, text);

const widths = new Map<string, number>();
/** Setting a font is slow, so this only does it for what is new. */
function measure(g: CanvasRenderingContext2D, text: string, font: string) {
  const key = `${text}|${font}`;
  let wide = widths.get(key);
  if (wide === undefined) {
    g.save();
    g.font = font;
    wide = g.measureText(text).width;
    g.restore();
    if (widths.size > 2000) widths.clear();
    if (settled(font, text)) widths.set(key, wide);
  }
  return wide;
}

function drawn(
  text: string,
  font: string,
  wide: number,
  color: string,
  outline: string | undefined,
  fine: number
): Label {
  const up = Math.ceil(parseFloat(font)) + 2;
  const picture = makeCanvas(
    Math.ceil(wide + 5) * fine,
    Math.ceil(up * 1.5) * fine
  );
  const g = context(picture);
  g.scale(fine, fine);
  g.font = font;
  if (outline) {
    g.fillStyle = outline;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        if (dx || dy) g.fillText(text, 2 + dx, up + dy);
  }
  g.fillStyle = color;
  g.fillText(text, 2, up);
  return { picture, wide, up };
}

const words = new Map<string, number | undefined>();
/** A color the way image data has it, if it is written in a simple way. */
export function word(color: string) {
  if (words.has(color)) return words.get(color);
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i.exec(
    color
  );
  const [r, g, b, a] = hex
    ? hex.slice(1).map((v = 'ff') => Number.parseInt(v, 16))
    : (/^rgb\((\d+), ?(\d+), ?(\d+)\)$/.exec(color)?.slice(1).map(Number) ??
      []);
  const value =
    r === undefined
      ? undefined
      : (((a ?? 255) << 24) |
          (Math.min(b, 255) << 16) |
          (Math.min(g, 255) << 8) |
          Math.min(r, 255)) >>>
        0;
  words.set(color, value);
  return value;
}

/** Discs of these sizes are kept, one sheet for each color. */
const LEAST = 4;
const MOST = 50;
/** So many colors at once: each is less than a megabyte. */
const COLORS = 24;
/** How often a color has to be asked for until it gets a sheet. */
const OFTEN = 80;
const WIDE = 512;
const HIGH = 460;
interface Discs {
  asked: number;
  /** When it was needed last, counted in discs. */
  used: number;
  canvas?: HTMLCanvasElement;
}
interface Spot {
  x: number;
  y: number;
  size: number;
}
const discs = new Map<string, Discs>();
let asked = 0;

/** By twice the radius: half steps while that can be seen. */
const halves = (r: number) => (r < 16 ? Math.round(r * 2) : Math.round(r) * 2);
/** Where each size is, the same on every sheet; the big ones come first. */
const spots = new Map<number, Spot>();
for (let r = MOST, x = 0, y = 0, high = 0; r >= LEAST; r -= r > 16 ? 1 : 0.5) {
  const size = Math.ceil(r) * 2;
  if (x + size > WIDE) [x, y, high] = [0, y + high + 1, 0];
  spots.set(halves(r), { x, y, size });
  x += size + 1;
  high = Math.max(high, size);
}

/**
 * A sheet with all sizes of the disc in this color. All at once: a canvas that
 * is changed after it was drawn somewhere is copied as a whole every time.
 */
function sheetOf(color: string) {
  let it = discs.get(color);
  if (!it) discs.set(color, (it = { asked: 0, used: 0 }));
  it.used = ++asked;
  if (it.canvas || ++it.asked < OFTEN) return it.canvas;
  const made = [...discs.values()].filter(({ canvas }) => canvas);
  if (made.length >= COLORS) {
    const oldest = made.reduce((a, b) => (a.used < b.used ? a : b));
    Object.assign(oldest, { canvas: undefined, asked: 0 });
  }
  it.canvas = makeCanvas(WIDE, HIGH);
  const p = new Pen(context(it.canvas));
  for (const [twice, { x, y, size }] of spots)
    p.ellipse(x + size / 2, y + size / 2, twice / 2, twice / 2, color);
  return it.canvas;
}

/** Where the edges of a shape cross a row, for `poly`. */
const crossed: number[] = [];

export class Pen {
  /** Where it draws; swapped for a while by what paints on a sheet aside. */
  g: CanvasRenderingContext2D;
  /** How many positions there are in one pixel. */
  fine = 1;
  /** Whether discs may come from a sheet, a hair bigger or smaller. */
  protected readonly stamps: boolean = true;

  constructor(g: CanvasRenderingContext2D) {
    this.g = g;
  }

  /** The same as `g`, for one thing right now: do not hold on to it. */
  get now() {
    return this.g;
  }

  snap(v: number) {
    return Math.round(v * this.fine) / this.fine;
  }

  /** Runs `draw` with the origin moved to (x, y). */
  at(x: number, y: number, draw: () => void) {
    this.now.save();
    this.now.translate(this.snap(x), this.snap(y));
    draw();
    this.now.restore();
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    if (this.fine === 1) {
      const { round } = Math;
      return this.fill(round(x), round(y), round(w), round(h), color);
    }
    const left = this.snap(x);
    const top = this.snap(y);
    this.fill(
      left,
      top,
      this.snap(x + w) - left,
      this.snap(y + h) - top,
      color
    );
  }

  /** All that is made of rectangles ends up here. */
  protected fill(x: number, y: number, w: number, h: number, color: string) {
    this.g.fillStyle = color;
    this.g.fillRect(x, y, w, h);
  }

  /** A rectangle with round corners, `r` pixels deep. */
  round(x: number, y: number, w: number, h: number, r: number, c: string) {
    if (r < 1) return this.rect(x, y, w, h, c);
    this.rect(x, y + r, w, h - r * 2, c);
    for (let i = 0; i < r; i++) {
      const cut = Math.round(r - Math.sqrt(r * r - (r - i - 0.5) ** 2));
      this.rect(x + cut, y + i, w - cut * 2, 1, c);
      this.rect(x + cut, y + h - 1 - i, w - cut * 2, 1, c);
    }
  }
  /** A filled box with an outline, a light top edge and a dark bottom edge. */
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    line = '#17111f',
    light?: string,
    dark?: string
  ) {
    const r = corner(w, h);
    this.round(x, y, w, h, r, line);
    this.round(x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1), fill);
    // Big ones are bevelled all the way round.
    const big = light && dark && w > 17 && h > 9;
    const in2 = Math.max(1, r);
    if (dark) this.rect(x + in2, y + h - 2, w - in2 * 2, 1, dark);
    if (big) this.rect(x + w - 2, y + in2, 1, h - in2 * 2, dark);
    if (light) this.rect(x + in2, y + 1, w - in2 * 2, 1, light);
    if (big) this.rect(x + 1, y + in2, 1, h - in2 * 2, light);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string) {
    for (let y = -Math.ceil(ry); y < Math.ceil(ry); y++) {
      const t = (y + 0.5) / ry;
      if (Math.abs(t) >= 1) continue;
      const half = Math.round(rx * Math.sqrt(1 - t * t));
      if (half > 0) this.rect(cx - half, cy + y, half * 2, 1, color);
    }
  }

  /** Smoke is hundreds of these a frame, so big ones are painted only once. */
  disc(cx: number, cy: number, r: number, color: string) {
    const spot = this.stamps && spots.get(halves(r));
    // Colors that are see-through come in too many kinds.
    const canvas = spot && color.length === 7 && sheetOf(color);
    if (!spot || !canvas) return this.ellipse(cx, cy, r, r, color);
    const { x, y, size } = spot;
    this.g.drawImage(
      canvas,
      x,
      y,
      size,
      size,
      this.snap(cx) - size / 2,
      this.snap(cy) - size / 2,
      size,
      size
    );
  }

  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    size = 1
  ) {
    const { fine } = this;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const off = (size - 1) / 2;
    const flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    const thick = Math.round(size * fine) / fine;
    // What is next to each other in a row, or in a column, is drawn at once.
    // No little arrays or functions in here: there are thousands of these a
    // second, and a browser stops everything to clear them away.
    let from = 0;
    let to = 0;
    let across = NaN;
    for (let i = 0; i <= steps + 1; i++) {
      let along = 0;
      let beside = Infinity;
      if (i <= steps) {
        const x = this.snap(x0 + (x1 - x0) * (i / steps) - off);
        const y = this.snap(y0 + (y1 - y0) * (i / steps) - off);
        along = flat ? x : y;
        beside = flat ? y : x;
      }
      if (beside === across) {
        if (along < from) from = along;
        if (along > to) to = along;
        continue;
      }
      const long = to - from + thick;
      if (!Number.isNaN(across)) {
        if (flat) this.fill(from, across, long, thick, color);
        else this.fill(across, from, thick, long, color);
      }
      from = to = along;
      across = beside;
    }
  }

  /** A hanging cable between two points. */
  cable(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    sag: number,
    color: string,
    size = 1
  ) {
    let px = x0;
    let py = y0;
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
      this.line(px, py, x, y, color, size);
      px = x;
      py = y;
    }
  }

  poly(points: readonly (readonly [number, number])[], color: string) {
    let first = Infinity;
    let last = -Infinity;
    for (let i = 0; i < points.length; i++) {
      first = Math.min(first, points[i][1]);
      last = Math.max(last, points[i][1]);
    }
    const start = this.fine === 1 ? Math.floor(first) : this.snap(first);
    for (let y = start; y < last; y++) {
      const m = y + 0.5;
      let n = 0;
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[i + 1 < points.length ? i + 1 : 0];
        if (a[1] <= m === b[1] <= m) continue;
        const x = a[0] + ((m - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
        // Sorted right away; there are hardly ever more than two.
        let k = n++;
        for (; k && crossed[k - 1] > x; k--) crossed[k] = crossed[k - 1];
        crossed[k] = x;
      }
      for (let i = 0; i + 1 < n; i += 2) {
        const left = this.snap(crossed[i]);
        this.rect(left, y, this.snap(crossed[i + 1]) - left, 1, color);
      }
    }
  }

  text(
    text: string,
    x: number,
    y: number,
    color: string,
    options: { align?: Align; outline?: string; alpha?: number } = {}
  ) {
    this.write(text, x, y + 8, TEXT_FONT, color, options);
  }

  /** The heavy letters: capitals are 10 pixels high at scale 1. */
  head(
    text: string,
    x: number,
    y: number,
    color: string,
    options: {
      align?: Align;
      outline?: string;
      scale?: number;
      alpha?: number;
    } = {}
  ) {
    const scale = options.scale ?? 1;
    this.write(
      text,
      x,
      y + 10 * scale,
      `${HEAD_SIZE * scale}px "Dig Head"`,
      color,
      options
    );
  }

  private write(
    text: string,
    x: number,
    base: number,
    font: string,
    color: string,
    {
      align = 'left',
      outline,
      alpha,
    }: { align?: Align; outline?: string; alpha?: number }
  ) {
    const { now: g, fine } = this;
    const key = `${text}|${font}|${color}|${outline ?? ''}|${fine}`;
    let label = labels.get(key);
    if (!label) {
      const wide = measure(g, text, font);
      label = drawn(text, font, wide, color, outline, fine);
      // Numbers that go up would fill it for ever.
      if (labels.size > 600) labels.clear();
      if (settled(font, text)) labels.set(key, label);
    }
    const { picture, up, wide } = label;
    const left = this.snap(
      align === 'center' ? x - wide / 2 : align === 'right' ? x - wide : x
    );
    const before = g.globalAlpha;
    if (alpha !== undefined) g.globalAlpha = alpha;
    g.drawImage(
      picture,
      left - 2,
      this.snap(base) - up,
      picture.width / fine,
      picture.height / fine
    );
    g.globalAlpha = before;
  }

  width(text: string, head = 0) {
    const font = head ? `${HEAD_SIZE * head}px "Dig Head"` : TEXT_FONT;
    return Math.round(measure(this.now, text, font));
  }

  /** Draws a sprite with its feet at (x, y), centred on x. */
  sprite(
    sprite: Sprite,
    x: number,
    y: number,
    options: { flip?: boolean; alpha?: number; scale?: number } = {}
  ) {
    const { now: g } = this;
    const { flip = false, alpha, scale = 1 } = options;
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    const left = this.snap(x - w / 2);
    const top = this.snap(y - h + scale);
    g.save();
    if (alpha !== undefined) g.globalAlpha = alpha;
    if (flip) {
      g.translate(left + w, top);
      g.scale(-1, 1);
      g.drawImage(sprite, 0, 0, w, h);
    } else g.drawImage(sprite, left, top, w, h);
    g.restore();
  }
}

export type Sprite = HTMLCanvasElement;

/** Rows of palette letters become a sprite with a one pixel outline. */
export function makeSprite(
  rows: readonly string[],
  palette: Palette,
  outline: string | null = '#17111f'
): Sprite {
  const w = Math.max(...rows.map((row) => row.length));
  const canvas = makeCanvas(w + 2, rows.length + 2);
  const g = context(canvas);
  const on = (x: number, y: number) => {
    const c = rows[y]?.[x];
    return c !== undefined && c !== '.' && c !== ' ';
  };
  if (outline) {
    g.fillStyle = outline;
    for (let y = -1; y <= rows.length; y++)
      for (let x = -1; x <= w; x++)
        if (
          !on(x, y) &&
          (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))
        )
          g.fillRect(x + 1, y + 1, 1, 1);
  }
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (on(x, y)) {
        g.fillStyle = palette[row[x]] ?? '#ff00ff';
        g.fillRect(x + 1, y + 1, 1, 1);
      }
  });
  return canvas;
}
