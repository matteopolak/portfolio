/* The ladders of the cave: two poles, rungs tied to them, and no two alike. */
import { K } from '../engine/parts.ts';
import { hash, T, type Pen } from '../engine/pix.ts';

/** From light to dark. */
const WOOD = ['#d8a868', '#a8743e', '#7a4e2c', '#523220'] as const;
const ROPE = ['#e8d8a0', '#b89a5c', '#7a6038'] as const;
const IRON = ['#a8b2c8', '#6f7890', '#434a62'] as const;

/** How wide one is that has `n` tiles for itself. */
export const ladderWide = (n: number) => (n > 1 ? 24 : 13);

/** How thick a pole is, with its outlines. */
const POLE = 4;

/** One pole, a trunk without its bark: `x` is its left side. */
function pole(p: Pen, x: number, y: number, high: number, seed: number) {
  p.rect(x, y, POLE, high, K);
  p.rect(x + 1, y, 1, high, WOOD[0]);
  p.rect(x + 2, y, 1, high, WOOD[1]);
  // Its grain, and a knot now and then.
  for (let i = 0; i < high; i += 4)
    if (hash(seed, i, 3) > 0.5) p.rect(x + 2, y + i, 1, 3, WOOD[2]);
  if (hash(seed, 5) > 0.72) {
    const at = y + 3 + Math.floor(hash(seed, 6) * (high - 8));
    p.rect(x + 1, at, 2, 2, WOOD[3]);
    p.rect(x + 1, at, 1, 1, WOOD[2]);
  }
}

/** Rope, wound around a rung where it crosses a pole. */
function knot(p: Pen, x: number, y: number) {
  p.rect(x - 1, y - 2, POLE + 2, 7, K);
  p.rect(x, y - 1, POLE, 5, ROPE[1]);
  for (let i = 0; i < 5; i += 2) {
    p.rect(x, y - 1 + i, 3, 1, ROPE[0]);
    p.rect(x + 3, y - 1 + i, 1, 1, ROPE[2]);
  }
}

/** One rung; now and then of iron, crooked, or with a piece gone. */
function rung(p: Pen, x: number, y: number, wide: number, seed: number) {
  const kind = hash(seed, 11);
  const tones = kind > 0.86 ? IRON : WOOD;
  const lean = kind < 0.3 ? 1 : kind < 0.6 ? 0 : -1;
  // In three parts, so that it can be a little crooked.
  const third = Math.ceil(wide / 3);
  for (let i = 0; i < 3; i++) {
    const [l, w] = [x + i * third, Math.min(third, wide - i * third)];
    const top = y + (wide > 20 ? (i - 1) * lean : 0);
    p.rect(l, top - 1, w, 5, K);
    p.rect(l, top, w, 3, tones[1]);
    p.rect(l, top, w, 1, tones[0]);
    p.rect(l, top + 2, w, 1, tones[2]);
  }
  // Worn down in the middle, where everybody steps.
  p.rect(x + wide / 2 - 3, y, 6, 1, tones === IRON ? '#d8e0ee' : '#f0cc90');
}

/**
 * The part of a ladder on one row of tiles, from (x, y), for `n` tiles next to
 * each other. `row` tells one from the next; its ends look different.
 */
export function drawLadder(
  p: Pen,
  x: number,
  y: number,
  n: number,
  { row, first, last }: { row: number; first: boolean; last: boolean }
) {
  const wide = ladderWide(n);
  const l = Math.round(x + (n * T - wide) / 2);
  const poles = [l, l + wide - POLE];
  // Its shadow on the wall behind it.
  p.g.save();
  p.g.globalAlpha = 0.28;
  for (const at of poles) p.rect(at + 3, y, POLE, T, '#07050c');
  for (const q of [3, 11]) p.rect(l + 4, y + q + 3, wide - 4, 3, '#07050c');
  p.g.restore();
  for (const q of [3, 11])
    rung(
      p,
      l + POLE - 1,
      y + q,
      wide - POLE * 2 + 2,
      row * 2 + (q > 3 ? 1 : 0)
    );
  poles.forEach((at, i) => {
    const up = first ? 7 - i * 2 : 0;
    pole(p, at, y - up, T + up, row * 2 + i);
    if (first) {
      // Sawn off, and tied up so that it does not split.
      p.rect(at + 1, y - up - 1, POLE - 2, 1, K);
      p.rect(at + 1, y - up, POLE - 2, 2, '#f0d8a4');
      p.rect(at, y - up + 3, POLE, 2, ROPE[2]);
      p.rect(at, y - up + 3, POLE - 1, 1, ROPE[0]);
    }
    if (last) {
      // In shoes of iron.
      p.rect(at - 1, y + T - 5, POLE + 2, 5, K);
      p.rect(at, y + T - 4, POLE, 3, IRON[1]);
      p.rect(at, y + T - 4, POLE, 1, IRON[0]);
    }
  });
  for (const q of [3, 11])
    poles.forEach((at, i) => {
      // Tied on one side, nailed on the other, or the other way round.
      if (hash(row, q, i) > 0.42) knot(p, at, y + q);
      else {
        p.rect(at + 1, y + q, 2, 2, K);
        p.rect(at + 1, y + q, 1, 1, IRON[0]);
      }
    });
  // Held to the rock with a clamp every few steps.
  if (row % 6 === 2 && !first && !last)
    for (const at of poles) {
      p.rect(at - 2, y + 6, POLE + 4, 5, K);
      p.rect(at - 1, y + 7, POLE + 2, 3, IRON[1]);
      p.rect(at - 1, y + 7, POLE + 2, 1, IRON[0]);
      p.rect(at - 1, y + 8, 1, 1, K);
      p.rect(at + POLE, y + 8, 1, 1, K);
    }
}
