/* Moons: seas, and craters with a rim that catches the light. */
import { Globe, noise3, type World } from '../engine/globe.ts';
import { ramps, type Ramp } from '../engine/mould.ts';
import { hash } from '../engine/pix.ts';

export interface Crater {
  x: number;
  y: number;
  z: number;
  r: number;
}
/** Spread evenly over a ball, and then shaken a bit. */
export const craters = (
  count: number,
  seed: number,
  least = 0.05,
  more = 0.2
) =>
  Array.from({ length: count }, (_, i): Crater => {
    const y = 1 - ((i + 0.2 + hash(i, seed) * 0.6) * 2) / count;
    const a = i * 2.4 + hash(i, seed, 2) * 0.9;
    const wide = Math.sqrt(1 - y * y);
    return {
      x: Math.sin(a) * wide,
      y,
      z: Math.cos(a) * wide,
      r: least + hash(i, seed, 3) ** 3 * more,
    };
  });

/**
 * How high the ground is there: 0 outside, a wall around each crater and a
 * floor below. `deep` is in pixels.
 */
export function dent(
  all: readonly Crater[],
  x: number,
  y: number,
  z: number,
  deep: number
) {
  let high = 0;
  let floor = 0;
  for (const c of all) {
    const reach = c.r * 1.35;
    if (Math.abs(y - c.y) > reach) continue;
    const near = x * c.x + y * c.y + z * c.z;
    if (near < 1 - (reach * reach) / 2) continue;
    const u = Math.sqrt(Math.max(0, 2 - near * 2)) / c.r;
    const size = deep * (0.5 + c.r * 5);
    if (u > 1) high += size * 0.45 * (1 - (u - 1) / 0.35);
    else if (u > 0.68) high += size * (((u - 0.68) / 0.32) * 1.35 - 0.9);
    else {
      high -= size * 0.9;
      floor = Math.max(floor, 1 - u * 0.4);
    }
  }
  return { high, floor };
}

/** A moon of that size: its bright ground and its dark seas. */
export function moonGlobe(
  r: number,
  ground: Ramp,
  seas: Ramp,
  more: Partial<World> = {}
) {
  const holes = craters(r > 26 ? 70 : 34, 7, r > 26 ? 0.07 : 0.12);
  return new Globe(r, {
    ramps: [ground, seas],
    paint(to, x, y, z) {
      const wide =
        noise3(x * 1.5 + 9, y * 1.5 + 9, z * 1.5 + 9, 4) +
        noise3(x * 4 + 9, y * 4 + 9, z * 4 + 9, 5) * 0.35;
      const { high, floor } = dent(holes, x, y, z, r / 22);
      to.kind = wide > 0.16 ? 1 : 0;
      to.high = high + noise3(x * 9 + 9, y * 9 + 9, z * 9 + 9, 6) * 0.35;
      to.tone = 0.35 + floor * 0.5 + (Math.abs(wide - 0.16) < 0.04 ? 0.3 : 0);
    },
    ...more,
  });
}

/** The one of Moonqwake, in its room and on its door. */
export const greyMoon = (r: number) =>
  moonGlobe(
    r,
    ['#f2f4fa', '#d6dae6', '#b4b9c8', '#9096a8', '#626880', '#3e425a'],
    ['#dde1ea', '#aeb4c4', '#8a90a6', '#686e88', '#4a4f6a', '#33364e'],
    { line: ramps.slate[5], tilt: 0.16, lean: 0.14 }
  );
