/*
 * The side of a housing that a belt goes through: a dark mouth that faces
 * along the belt, with a curtain of strips. What comes through goes between
 * `drawMouth` and `drawStrips`, and the front of the housing over all of it.
 */
import { K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

export interface Mouth {
  /** Where its near edge is, and how high it goes up from its foot at `y`. */
  x: number;
  y: number;
  high: number;
  /** 1 if it opens to the right, -1 to the left. */
  way: 1 | -1;
  colors: readonly [dark: string, mid: string, light: string];
}

/** How far each strip is from the next, and how many there are. */
const GAP = 2.6;
const MANY = 6;
/** How much higher the far edge is than the near one. */
const RISE = 5;
/** How far a strip is pushed at the most. */
const MOST = 12;

/** One strip, `n` steps away; its foot is pushed along by `lean`. */
function strip(p: Pen, mouth: Mouth, n: number, lean: number, t: number) {
  const { y, high, way, colors } = mouth;
  const [dark, mid, light] = colors;
  const up = (n / (MANY - 1)) * RISE;
  const at = mouth.x + way * (2 + n * GAP);
  const own = lean * (1 - (n % 3) * 0.1) + Math.sin(t * 1.3 + n * 1.7) * 0.5;
  const top = y - high - up + 2;
  // Bent, it does not reach down as far.
  const long = high - 4 - Math.abs(own) * 0.25;
  for (let k = 0; k < long; k += 2) {
    const x = at + own * (k / long) ** 1.6;
    const h = Math.min(2, long - k);
    p.rect(x - 2, top + k, 4, h, K);
    p.rect(x - 1.5, top + k, 3, h, n % 2 ? dark : mid);
    p.rect(x - 1.5, top + k, 1, h, n % 2 ? mid : light);
  }
  p.rect(at + own - 2, top + long, 4, 1, K);
}

/** The opening, and the strips behind whatever comes through. */
export function drawMouth(p: Pen, mouth: Mouth, lean: number, t: number) {
  const { x, y, high, way, colors } = mouth;
  const far = x + way * (4 + (MANY - 1) * GAP);
  const side = (grow: number, color: string) =>
    p.poly(
      [
        [x - way * 3, y - high - grow],
        [far + way * grow, y - high - RISE - grow],
        [far + way * grow, y - RISE + 2],
        [x - way * 3, y + 2],
      ],
      color
    );
  side(4, K);
  side(3, colors[0]);
  side(0, '#14101c');
  for (let n = MANY - 1; n >= MANY / 2; n--) strip(p, mouth, n, lean, t);
}

/** The strips in front of it, on their rod. */
export function drawStrips(p: Pen, mouth: Mouth, lean: number, t: number) {
  for (let n = MANY / 2 - 1; n >= 0; n--) strip(p, mouth, n, lean, t);
  const { x, y, high, way } = mouth;
  const end = x + way * (3 + (MANY - 1) * GAP);
  p.line(x, y - high + 1, end, y - high - RISE + 1, K, 4);
  p.line(x, y - high, end, y - high - RISE, '#ffe08a', 2);
}

/**
 * How far things that go to the right push the strips of a mouth. Behind
 * each one they swing back, further and further from where it is.
 */
export function pushed(
  { x, way }: Mouth,
  things: Iterable<readonly [left: number, right: number]>
) {
  const at = x + way * 7;
  let most = 0;
  for (const [left, right] of things) {
    const past = left - at;
    const lean =
      right <= at
        ? 0
        : past <= 0
          ? Math.min(MOST, right - at)
          : MOST * Math.exp(-past / 9) * Math.cos(past / 4.5);
    if (Math.abs(lean) > Math.abs(most)) most = lean;
  }
  return most;
}
