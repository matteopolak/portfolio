/* What lies in a lair after its owner has been beaten. */
import type { Lair } from '../world/generate.ts';
import { type art, ease, fire, K } from '../engine/parts.ts';
import { mould, oval, type Ramp } from '../engine/mould.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { bugBits, drawPool, junk, shellBits } from './art-bug-leak.ts';
import { head, trident } from './art-daemon-conflict.ts';

type Art = ReturnType<typeof art>;
/** One piece: where it ends up, and how it is turned there. */
type Bit = readonly [art: Art, x: number, y: number, turn: number];

const heaps: Record<'bug' | 'leak', readonly Bit[]> = {
  bug: [
    [bugBits[1], 20, -12, 0.5],
    [bugBits[5], -34, -5, 1.2],
    [bugBits[6], 44, -5, -1.4],
    [bugBits[2], -8, -14, -0.5],
    [bugBits[0], 6, -10, 2.9],
    [bugBits[3], -42, -13, -0.35],
    [bugBits[7], -4, -4, 1.7],
    [bugBits[4], -60, -4, 0.4],
    [shellBits[0], 58, -5, 0.3],
    [shellBits[1], -22, -4, 2],
    [shellBits[2], 68, -3, 1.1],
  ],
  leak: [
    [junk[0], -46, -5, 0.4],
    [junk[1], -18, -7, -0.3],
    [junk[2 % junk.length], 14, -6, 0.6],
    [junk[3 % junk.length], 42, -5, -0.5],
    [junk[4 % junk.length], 2, -13, 1.9],
    [junk[1], 62, -4, 1.3],
  ],
};

const ASH: Ramp = [
  '#b8a8a8',
  '#8c7a80',
  '#685860',
  '#4a3e48',
  '#322a34',
  '#1e1822',
];

/** `t` counts from when it burst; `going` is 0 to 1 when it stirs again. */
export function drawRemains(
  p: Pen,
  lair: Lair,
  x: number,
  y: number,
  t: number,
  going: number,
  time: number
) {
  const { g } = p;
  // Trembles harder and harder, and then goes into the ground.
  const shake = (seed: number) =>
    going ? Math.sin(time * 70 + seed * 2.4) * going * 2.4 : 0;
  const sunk = ease((going - 0.55) / 0.45) * 60;
  g.save();
  g.beginPath();
  g.rect(x - 160, y - 400, 320, 401);
  g.clip();
  if (lair === 'daemon') {
    // A heap of ash grows while it rains down, with its head on top.
    const up = ease((t - 8) / 60);
    const low = y + (1 - up) * 34 + sunk;
    const lands = Math.min(1, t / 26) ** 2;
    trident(
      p,
      x + 40,
      low - 26 - (1 - lands) * 150,
      Math.PI + 0.22 + shake(3) * 0.02
    );
    for (const [dx, w, h] of [
      [-30, 26, 12],
      [34, 28, 11],
      [2, 40, 21],
    ])
      mould(p, oval(x + dx, low + 1, w, h), ASH, 5, K, -0.3);
    for (let i = 0; i < 26; i++) {
      const at = (hash(i, 3) - 0.5) * 92;
      const high = Math.sqrt(Math.max(0, 1 - (at / 52) ** 2)) * 15 * hash(i, 5);
      const hot = Math.sin(time * 2 + i * 1.7) > 0.4;
      p.rect(x + at, low - high, 2, 1, hot ? '#ff8a3a' : ASH[i % 2 ? 1 : 3]);
    }
    const drop = 1 - Math.min(1, Math.max(0, t - 14) / 24) ** 2;
    head(p, x - 8 + shake(1), low - 10 - drop * 120, -0.32, 0.9);
    fire(p, x - 34, low - 9, 2.4, 6 + going * 16, time, 2);
    fire(p, x + 18, low - 16, 2, 5 + going * 16, time, 7);
  } else {
    if (lair === 'leak')
      drawPool(p, 2, x, y, 170, 9, ease(t / 30) * (1 - sunk / 60), time);
    heaps[lair].forEach(([bit, dx, dy, turn], i) => {
      // Falls, and bounces once.
      const u = Math.max(0, t - 6 - i * 3) / 30;
      const high =
        u < 1
          ? (1 - u * u) * 170
          : Math.max(0, Math.sin(Math.min(1, (u - 1) * 1.6) * Math.PI)) * 9;
      if (t < 6 + i * 3) return;
      const bob = lair === 'leak' ? Math.sin(time * 1.6 + i) * 0.8 : 0;
      bit(
        p,
        x + dx + shake(i),
        y + dy - high + bob + sunk,
        turn + Math.max(0, 1 - u) * 5 + shake(i) * 0.03
      );
    });
  }
  g.restore();
}
