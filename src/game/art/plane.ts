/*
 * The flight of baerscript: a small plane, the mountains that go by and the
 * stone above a gap. What is under it are the pillars of `art-b.ts`.
 */
import { dots, ramps, type Ramp } from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';
import { Solid } from '../engine/solid.ts';

let sheet: Solid | undefined;
const TIRE: Ramp = ['#8a86a0', '#565268', '#3a364a', '#2a2638', '#1e1a2a', K];

/**
 * `pitch` lifts its nose when it is negative, `roll` leans it over, `turn` is
 * the angle of the propeller and `hot` how hard it pulls.
 */
export function drawPlane(
  p: Pen,
  x: number,
  y: number,
  pitch: number,
  roll: number,
  turn: number,
  hot: number
) {
  const s = (sheet ??= new Solid(92, 92));
  s.clear();
  const { red, cream, steel, brass, blue } = ramps;
  const body = s.root.roll(pitch).yaw(1.32).roll(roll);
  // The hull gets thinner towards its tail.
  s.blob(body.move(0, 0, 11), [6.6, 6.8, 9], red, 1);
  s.blob(body.move(0, 0.3, 0), [6, 6.4, 13], red, 1);
  for (let i = 0; i < 5; i++)
    s.blob(
      body.move(0, -0.3 - i * 0.5, -9 - i * 4),
      [4.9 - i * 0.65, 5.2 - i * 0.7, 5],
      red,
      1
    );
  // A cream band around it, and the cowling with its rivets.
  s.blob(body.move(0, 0.2, 3.5), [6.6, 6.9, 2.2], cream, 1);
  s.blob(body.move(0, 0, 18), [6.4, 6.6, 3.6], steel, 2, (a, b) =>
    Math.hypot(a, b) < 3.6 ? 2 : 0
  );
  s.blob(body.move(0, 0, 22), [2.4, 2.4, 3], brass, 3);
  // Tail.
  s.blob(body.move(0, -6.5, -27.5), [0.9, 6.5, 4], red, 4, (_a, b) =>
    b < -2 ? -9 : 0
  );
  s.blob(body.move(0, -2.4, -27.5), [9, 0.9, 3.6], cream, 5);
  // Wheels on their struts, and the wings.
  for (const k of [-1, 1]) {
    s.blob(body.move(k * 5, 8, 8).roll(k * -0.4), [0.9, 3.8, 1.2], steel, 6);
    s.blob(body.move(k * 6.4, 11.4, 8), [1.4, 3.1, 3.1], TIRE, 7, (_a, b, c) =>
      Math.hypot(b, c) < 1.2 ? -4 : 0
    );
    s.blob(
      body.move(k * 14, 2.6 - 1.2, 4).roll(k * -0.09),
      [14.5, 1.2, 6.2],
      cream,
      8 + k
    );
    s.blob(
      body.move(k * 24.5, 0.6, 4).roll(k * -0.09),
      [4.6, 1.4, 5.4],
      k > 0 ? blue : red,
      8 + k
    );
  }
  s.draw(p, x, y);

  // The propeller is too quick to be seen, but for two blades of it.
  const [hx, hy] = body.spot(0, 0, 22);
  p.at(x + hx, y + hy, () => {
    const { g } = p;
    g.rotate(pitch);
    g.globalAlpha *= 0.26;
    p.ellipse(1, 0, 2.6, 13 + hot, '#fff4dc');
    g.globalAlpha /= 0.26;
    const by = Math.sin(turn) * 12;
    for (const k of [-1, 1]) {
      const long = Math.round(by * k);
      p.rect(0, Math.min(0, long), 2, Math.abs(long), '#5e3622');
      p.rect(0, long - (long > 0 ? 3 : 0), 2, 3, '#ffcf50');
    }
  });
}

/** Where the feet of whoever flies it are, from its middle. */
export const seat = (pitch: number) => ({
  x: -3 * Math.cos(pitch) - 5 * Math.sin(pitch),
  y: 5 * Math.cos(pitch) - 3 * Math.sin(pitch),
});

const WIDE = 480;
/**
 * A range of mountains that goes on where it ends. Each has a bright and a dark
 * side that meet in a crooked line, gullies, and snow if it is high enough.
 */
const range = (
  seed: number,
  high: number,
  count: number,
  steep: number,
  ramp: readonly string[],
  snow?: readonly [string, string]
) => {
  const peaks = Array.from({ length: count }, (_, i) => ({
    x: ((i + 0.2 + hash(i, seed) * 0.6) / count) * WIDE,
    y: high * (0.12 + hash(i, seed, 1) * 0.5),
    z: hash(i, seed, 2),
  })).toSorted((a, b) => b.y - a.y);
  return art(WIDE, high + 60, 0, high, (p) => {
    dots(p, 0, 0, WIDE, high + 60, (x, y) => {
      for (const peak of peaks) {
        let dx = x - peak.x;
        if (dx > WIDE / 2) dx -= WIDE;
        if (dx < -WIDE / 2) dx += WIDE;
        const down = y - peak.y;
        const rough =
          (noise(dx / 11 + peak.z * 90, seed) - 0) * 7 +
          noise(dx / 4 + peak.z * 50, seed + 1) * 3;
        const far = down * steep - Math.abs(dx) + rough;
        if (down < 0 || far < 0) continue;
        if (far < 1.1) return ramp[0];
        // The ridge comes down to the front in a zigzag.
        const ridge = noise(y / 9, peak.z * 80, seed) * 12 + down * 0.16;
        const side = dx - ridge;
        const gully = noise(
          (dx + down * (side < 0 ? 0.7 : -0.7)) / 6,
          y / 30,
          5
        );
        const grain = (hash(x, y, seed) - 0.5) * 0.7;
        const cold = 13 + noise(dx / 5, peak.z * 60, 3) * 9 + peak.z * 9;
        if (snow && down < cold)
          return side + grain * 4 < 0 ? snow[0] : snow[1];
        const step = (side < 0 ? 3.1 : 1.5) + gully * 1.5 + grain - down / 90;
        return ramp[Math.max(1, Math.min(ramp.length - 1, Math.round(step)))];
      }
      return y > high ? ramp[1] : undefined;
    });
  });
};
const farRange = range(
  3,
  112,
  7,
  0.95,
  ['#a8587a', '#a4587a', '#b8687c', '#cc7c7c', '#e09a84'],
  ['#fff0dc', '#d8a4b0']
);
const midRange = range(
  8,
  84,
  9,
  1.1,
  ['#5c2c4c', '#6c3450', '#844254', '#a05654', '#bc7058'],
  ['#ffe4c8', '#b888a0']
);
const nearRange = range(14, 46, 11, 1.35, [
  '#2c1830',
  '#38203a',
  '#4a2a42',
  '#623a48',
  '#7c4e4c',
]);
/** All of it, for whoever is `cam` far along; it stands on `y`. */
export function mountains(
  p: Pen,
  cam: number,
  y: number,
  left: number,
  right: number
) {
  for (const [draw, by, dy] of [
    [farRange, 0.1, -14],
    [midRange, 0.24, -2],
    [nearRange, 0.5, 8],
  ] as const) {
    const at = -((((cam * by) % WIDE) + WIDE) % WIDE);
    for (
      let x = at + Math.floor((left - at) / WIDE) * WIDE;
      x < right;
      x += WIDE
    )
      draw(p, x, y + dy);
  }
}

const HANGS = 300;
const HALF = 20;
const STONE = ['#7a4a24', '#a8703a', '#cc9850', '#e8bc70', '#fbe0a0'] as const;
const GOLD = ['#8a4c10', '#c87a1c', '#f0b030', '#ffd860', '#fff4b0'] as const;
/** The stone over a gap: it comes from far above and ends at y 0. */
const over = ([deep, dark, base, lit, top]: readonly string[]) =>
  art(HALF * 2 + 14, HANGS + 2, HALF + 7, HANGS, (p) => {
    const mid = HALF + 7;
    dots(p, 0, 0, mid * 2, HANGS + 2, (x, y) => {
      const up = HANGS - y;
      const dx = x - mid + 0.5;
      const cap = up <= 14;
      const wide = cap ? HALF + 6 : up < 26 ? HALF + 1 + (26 - up) * 0.4 : HALF;
      const far = wide - Math.abs(dx);
      if (up < 0 || far < 0) return;
      if (cap && far + Math.min(up, 14 - up) < 2) return;
      if (far < 1 || up < 1 || up === 14) return K;
      const u = dx / wide;
      if (cap) {
        // The slab at its end, worn at the edges.
        if (up > 11) return top;
        if (up < 3) return deep;
        return u < -0.86
          ? lit
          : u > 0.8
            ? dark
            : hash(x, y, 7) > 0.93
              ? lit
              : base;
      }
      const ring = up % 62;
      if (ring > 38 && ring < 43)
        return ring === 42 ? top : ring === 39 ? deep : base;
      const flute = ((Math.round(dx) % 8) + 8) % 8;
      if (flute < 2) return u < 0.3 ? dark : deep;
      if (flute === 2) return u < 0.3 ? top : base;
      return u < -0.7
        ? base
        : u < -0.15
          ? lit
          : u < 0.35
            ? base
            : u < 0.75
              ? dark
              : deep;
    });
  });
const plain = over(STONE);
const golden = over(GOLD);
export const drawOver = (
  p: Pen,
  gold: boolean,
  x: number,
  y: number,
  turn: number
) => (gold ? golden : plain)(p, x, y, turn);
/** Two thin columns at the back that hold it up, from `top` to `low`. */
export function braces(p: Pen, x: number, top: number, low: number) {
  for (const dx of [-13, 9]) {
    p.rect(x + dx - 1, top, 6, low - top, K);
    p.rect(x + dx, top, 4, low - top, '#7a4a30');
    p.rect(x + dx, top, 1, low - top, '#a06a40');
    for (let y = Math.ceil(top / 9) * 9; y < low - 2; y += 9)
      p.rect(x + dx, y, 4, 1, '#54301f');
  }
}

/** The clouds he flies through. */
export const puffs = art(76, 30, 38, 15, (p) => {
  const all = [
    [16, 19, 13, 7],
    [34, 13, 15, 11],
    [52, 17, 14, 9],
    [64, 21, 10, 6],
  ] as const;
  for (const [x, y, w, h] of all) p.ellipse(x, y + 1, w, h, '#e8a898');
  for (const [x, y, w, h] of all)
    p.ellipse(x - 1, y - 1, w - 1.5, h - 1.5, '#ffd8b8');
  for (const [x, y, w, h] of all)
    p.ellipse(x - 3, y - 3, w * 0.62, h * 0.55, '#fff4dc');
});
