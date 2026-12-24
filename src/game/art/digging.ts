/*
 * How far the rest of the game has loaded: a drill digs its way through a slab
 * of ground, to the commit at the other end.
 */
import { art } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';

export const DIG_W = 132;
export const DIG_H = 42;
const [LEFT, TOP, WIDE, TALL] = [6, 6, 120, 22];
/** From the first cut to the commit. */
const FROM = LEFT + 17;
const TO = LEFT + WIDE - 21;

/** How far the slab is worn away at its edges there. */
const worn = (x: number, side: number) =>
  Math.floor(hash(x >> 2, side, 5) * 2.4) +
  Math.max(0, 3 - Math.min(x, WIDE - 1 - x));

const slab = art(DIG_W, DIG_H, 0, 0, (p) => {
  for (const [out, color] of [
    [1, '#17111f'],
    [0, '#6b4632'],
  ] as const)
    for (let x = -out; x < WIDE + out; x++) {
      const at = Math.max(0, Math.min(WIDE - 1, x));
      let top = worn(at, 1);
      let end = TALL - worn(at, 2);
      if (out)
        for (const by of [at - 1, at + 1]) {
          top = Math.min(top, worn(Math.max(0, Math.min(WIDE - 1, by)), 1));
          end = Math.max(
            end,
            TALL - worn(Math.max(0, Math.min(WIDE - 1, by)), 2)
          );
        }
      p.rect(LEFT + x, TOP + top - out, 1, end - top + out * 2, color);
      if (out) continue;
      // Grass on top, that hangs down here and there.
      p.rect(LEFT + x, TOP + top, 1, 2 + (hash(x, 3) > 0.6 ? 2 : 0), '#4f9a4a');
      p.rect(LEFT + x, TOP + top, 1, 1, '#9be07a');
      p.rect(LEFT + x, TOP + end - 2, 1, 2, '#4a2e2a');
    }
  // Stones and roots.
  for (let i = 0; i < 26; i++) {
    const x = LEFT + 5 + Math.floor(hash(i, 1) * (WIDE - 12));
    const y = TOP + 7 + Math.floor(hash(i, 2) * (TALL - 12));
    const w = 2 + Math.floor(hash(i, 3) * 3);
    p.rect(x, y, w, 2, i % 3 ? '#8a5f42' : '#9a93a8');
    p.rect(x, y + 2, w, 1, '#4a2e2a');
  }
});

/** The bit, once for every step of its turn. */
const bits = [0, 1, 2, 3].map((turn) =>
  art(24, 18, 0, 9, (p) => {
    p.box(0, 4, 8, 10, '#e0604a', '#17111f', '#ff9a78', '#963848');
    p.rect(3, 5, 2, 8, '#ffc93d');
    for (let x = 0; x < 15; x++) {
      const half = Math.max(0, Math.round(7 - x * 0.5));
      p.rect(8 + x, 8 - half, 1, half * 2 + 2, '#17111f');
      if (!half) continue;
      for (let y = 1 - half; y < half + 1; y++) {
        const groove = (((x * 2 + y + turn * 2) % 8) + 8) % 8;
        const light = y < -half * 0.3 ? 1 : y > half * 0.4 ? 2 : 0;
        p.rect(
          8 + x,
          8 + y,
          1,
          1,
          groove < 3
            ? ['#6d6a86', '#8d8aa6', '#4a4662'][light]
            : ['#c9c6dc', '#ffffff', '#8d8aa6'][light]
        );
      }
    }
  })
);

const gem = art(13, 13, 6, 6, (p) => {
  p.disc(6, 6, 6, '#17111f');
  p.disc(6, 6, 5, '#c8862c');
  p.disc(6, 5.5, 4, '#ffc93d');
  p.rect(5, 4, 3, 3, '#a8641c');
  p.rect(2, 5, 2, 1, '#a8641c');
  p.rect(9, 5, 2, 1, '#a8641c');
  p.rect(3, 2, 3, 1, '#fff6d6');
});

/** `u` is how far it has got, from 0 to 1, and `t` the time in seconds. */
export function drawDigging(p: Pen, u: number, t: number, still: boolean) {
  p.g.clearRect(0, 0, DIG_W, DIG_H);
  slab(p, 0, 0);
  const mid = TOP + TALL / 2 + 1;
  const tip = FROM + (TO - FROM) * u;
  const rock = still ? 0 : Math.sin(t * 34) * 0.4;
  // The tunnel, rough at its edges, with a light in it every now and then.
  for (let x = LEFT - 1; x < tip - 4; x++) {
    const up = 6 + Math.floor(hash(x >> 1, 7) * 2);
    const down = 6 + Math.floor(hash(x >> 1, 8) * 2);
    p.rect(x, mid - up, 1, up + down, '#3a2528');
    p.rect(x, mid - up + 1, 1, up + down - 2, '#20141e');
  }
  for (let x = LEFT + 8; x < tip - 26; x += 22) {
    p.rect(x, mid - 6, 1, 3, '#17111f');
    p.rect(x - 1, mid - 3, 3, 2, '#ffe9a8');
    p.rect(x - 1, mid - 1, 3, 1, '#c8862c');
  }
  gem(p, TO + 9, mid + (still ? 0 : Math.sin(t * 3) * 0.8));
  bits[still ? 0 : Math.floor(t * 16) % 4](p, tip - 21, mid + rock);
  if (!still)
    for (let i = 0; i < 9; i++) {
      const age = (t * 1.7 + hash(i, 11)) % 1;
      const far = 5 + hash(i, 12) * 16;
      p.rect(
        tip - 3 - age * far,
        mid - 3 + (hash(i, 13) - 0.7) * 16 * age + age * age * 18,
        2 - (i & 1),
        2 - (i & 1),
        ['#8a5f42', '#b98560', '#9a93a8'][i % 3]
      );
    }
  p.text(`loading ${Math.floor(u * 100)}%`, DIG_W / 2, 32, '#fff4dc', {
    align: 'center',
    outline: '#17111f',
  });
}
