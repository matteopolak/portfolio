/* A basketball that rolls: its seams go around it, its light stays. */
import type { Ramp } from '../engine/mould.ts';
import type { Pen } from '../engine/pix.ts';
import { Joint, Solid } from '../engine/solid.ts';

const SKIN: Ramp = [
  '#ffd9a8',
  '#ffa552',
  '#f07f2e',
  '#cc5a20',
  '#963a1c',
  '#5c2018',
];

/** How far from a seam a spot on a ball of radius 1 is. */
const seam = (x: number, y: number, z: number) =>
  Math.min(
    Math.abs(x),
    Math.abs(y),
    // Two more loops, one around either side.
    z * z + x * x < 0.02
      ? 1
      : Math.abs(Math.abs(x) - 0.58 - y * y * 0.42) * 0.85
  );

/** A ball of radius `r`; what it returns draws it like a piece of `art`. */
export function basketBall(r: number) {
  let sheet: Solid | undefined;
  const size = Math.ceil(r * 1.3) * 2 + 4;
  return (p: Pen, x: number, y: number, turn = 0, sx = 1, sy = sx) => {
    const s = (sheet ??= new Solid(size, size));
    // It does not spin quite in the plane of the screen, so all sides show.
    const spin = new Joint().yaw(0.62).pitch(0.3).roll(turn).pitch(0.5);
    const [X, Y, Z] = [spin.axis(0), spin.axis(1), spin.axis(2)];
    s.clear();
    s.blob(new Joint(), [r * sx, r * sy, r], SKIN, 0, (a, b, c) => {
      const [u, v, w] = [a / (r * sx), b / (r * sy), c / r];
      const far = seam(
        X[0] * u + X[1] * v + X[2] * w,
        Y[0] * u + Y[1] * v + Y[2] * w,
        Z[0] * u + Z[1] * v + Z[2] * w
      );
      return far * r < 0.54 ? 9 : 0;
    });
    s.draw(p, x, y);
  };
}
