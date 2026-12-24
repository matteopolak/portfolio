/* What the minigames stand on, hang from and come out of. */
import { K } from './parts.ts';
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
