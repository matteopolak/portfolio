/* What the minigames stand on, hang from and come out of. */
import { art, K } from './parts.ts';
import type { Pen } from './pix.ts';
import { PH, PW } from './play.ts';

/** Posts 8 wide from `y` down to the floor. */
export function posts(
  p: Pen,
  xs: readonly number[],
  y: number,
  color = '#5a6070'
) {
  for (const x of xs) {
    p.box(x, y, 8, PH - y, color, K, 'rgba(255,255,255,0.25)');
    p.rect(x + 2, y + 1, 1, PH - y - 2, 'rgba(255,255,255,0.2)');
    p.box(x - 3, PH - 5, 14, 5, color, K, 'rgba(255,255,255,0.25)');
  }
}

/** A beam on two posts, for whatever comes down from above. */
export function gantry(p: Pen) {
  posts(p, [-10, PW + 2], 0);
  p.box(-14, -8, PW + 28, 9, '#8a5a34', K, '#dba566', '#5c3823');
  for (let x = -8; x < PW + 10; x += 24) p.rect(x, -4, 2, 2, '#3b2a20');
}

/** Both ends of a belt, so that things have somewhere to come from. */
export function housings(p: Pen, y: number) {
  for (const x of [-22, PW + 2]) {
    p.box(x, y, 20, PH - y, '#4a5064', K, '#8d93a6', '#2c3040');
    for (let k = 0; k < 3; k++) p.rect(x + 5, y + 6 + k * 4, 10, 2, '#2c3040');
  }
}

/** A framed board on two legs. */
export function board(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  face: string,
  frame: string
) {
  if (y + h < PH - 4) posts(p, [x + 12, x + w - 20], y + h - 4, frame);
  p.box(x, y, w, h, frame, K, 'rgba(255,255,255,0.35)');
  p.box(x + 3, y + 3, w - 6, h - 6, face, K);
}

const table = art(17, 16, 8, 15, (p) => {
  p.box(5, 6, 7, 10, '#3a3548', K, '#6a6480', '#241d33');
  p.box(3, 13, 11, 3, '#5a5468', K, '#8d87a0');
  p.box(0, 2, 17, 6, '#8d93a6', K, '#d7dbe6', '#5a5468');
  p.rect(2, 5, 2, 1, '#5ec26a');
});
const stick = art(5, 10, 2.5, 9, (p) => {
  p.rect(1, 3, 3, 7, K);
  p.rect(2, 4, 1, 6, '#d7dbe6');
  p.disc(2.5, 2.5, 2.5, K);
  p.disc(2.5, 2.5, 1.5, '#e23d3d');
  p.rect(1, 1, 1, 1, '#ffb0a0');
});
/** What he works a game from, in front of him; he stands at (x, y). */
export function drawDesk(
  p: Pen,
  x: number,
  y: number,
  flip: boolean,
  { x: dx, y: dy, go }: { x: number; y: number; go: number }
) {
  const at = x + (flip ? -13 : 13);
  stick(p, at - 3, y - 12 + dy, dx * 0.55);
  const top = y - 16 + (go > 0.4 ? 2 : 0);
  p.box(at + 1, top, 6, 5, '#ffc93d', K, '#fff0a8');
  table(p, at, y);
}

const head = art(28, 15, 14, 0, (p) => {
  // A pulley on top, a body with stripes, and a joint for each jaw.
  p.disc(14, 4, 4, K);
  p.disc(14, 4, 3, '#8d93a6');
  p.disc(14, 4, 1, K);
  p.box(3, 5, 22, 8, '#ffc93d', K, '#fff0a8', '#c8862c');
  for (let i = 0; i < 4; i++) p.rect(6 + i * 5, 7, 2, 4, '#3a3248');
  for (const x of [5, 23]) {
    p.disc(x, 11, 3, K);
    p.disc(x, 11, 2, '#d7dbe6');
    p.rect(x, 10, 1, 1, K);
  }
});
/** The right one: out, down, and in again at the tip. */
const jaw = art(14, 30, 2, 2, (p) => {
  const bones = [
    [2, 2, 9, 9],
    [9, 9, 9, 21],
    [9, 21, 5, 26],
  ] as const;
  for (const [a, b, c, d] of bones) p.line(a, b, c, d, K, 6);
  for (const [a, b, c, d] of bones) p.line(a, b, c, d, '#8d93a6', 4);
  for (const [a, b, c, d] of bones) p.line(a - 1, b, c - 1, d, '#d7dbe6', 1);
  p.disc(9, 10, 2, '#5a6078');
  p.rect(8, 9, 1, 1, '#ffffff');
  // A rubber pad on the inside.
  p.box(5, 14, 4, 7, '#e2574a', K, '#ff9a8a');
});
/**
 * A grabber with its joints 11 below (x, y). `open` is 1 for wide open, 0
 * around a crate and -1 for nothing between the jaws; `load` hangs in it.
 */
export function grabber(
  p: Pen,
  x: number,
  y: number,
  open: number,
  turn = 0,
  load?: () => void
) {
  const { g } = p;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.rotate(turn);
  load?.();
  for (const side of [1, -1]) {
    g.save();
    g.scale(side, 1);
    jaw(p, 9, 11, -open * (open > 0 ? 0.5 : 0.42));
    g.restore();
  }
  head(p, 0, 0);
  g.restore();
}
