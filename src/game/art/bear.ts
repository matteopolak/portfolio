/*
 * The bear that waits for his pizza. His coat is made like that of Quasi, out
 * of tufts that lie on each other; his face moves, so it is drawn every time.
 */
import { K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { coat, dyed, inked, tuft } from './art-b.ts';

/** From the shade to the light. */
const BROWN = [
  '#3a1f1c',
  '#5a3324',
  '#7e4c2e',
  '#a16a3e',
  '#c48c56',
  '#e6b981',
] as const;
const TAN = [
  '#6e4630',
  '#94673f',
  '#bd8f5c',
  '#dcb583',
  '#f0d3a6',
  '#fdecca',
] as const;

/** From the shoulders down to behind the table, with a napkin on. */
export const bearBody = inked(120, 66, 60, 63, (p) =>
  p.at(60, 63, () =>
    dyed(BROWN, () => {
      const half = (y: number) =>
        43 * Math.sqrt(Math.max(0.05, 1 - ((-y - 4) / 54) ** 3));
      for (let y = -52; y < 2; y++)
        p.rect(-half(y) + 2, y, half(y) * 2 - 4, 1, BROWN[1]);
      coat(p, -52, -4, half, (x, y) => 2.7 - x * 1.2 + (-y - 28) / 24, 9, 11);
      // Where the arms lie against his sides.
      for (const side of [-1, 1])
        for (let y = -30; y < 2; y++) {
          const x = side * (27 - (y + 30) * 0.12);
          p.rect(x, y, 2, 1, BROWN[0]);
          p.rect(x + 2, y, 1, 1, BROWN[side < 0 ? 2 : 4]);
        }
      dyed(TAN, () =>
        coat(
          p,
          -24,
          -2,
          (y) => 17 + y * 0.12,
          (x, y) => 2.3 - x - y / 30,
          8,
          10
        )
      );
      // The napkin: checked, in folds that come together at the knot.
      for (let y = 0; y < 34; y++) {
        const wide = Math.round(y < 7 ? 21 - y * 0.2 : 20.6 - (y - 7) * 0.72);
        const top = y - 46;
        p.rect(-wide - 1, top, wide * 2 + 2, 1, K);
        for (let x = -wide; x < wide; x++) {
          const fold = Math.sin((x / (wide + 4)) * 7 + 0.6);
          const sag = Math.round((1 - (x / 21) ** 2) * 4);
          const a = Math.floor((x + 40) / 4) % 2;
          const b = Math.floor((y + 40 - sag) / 4) % 2;
          const lit = fold > 0.75 ? 0 : fold < -0.6 || y > 30 - wide ? 2 : 1;
          const n = Math.min(2, fold < -0.6 ? 2 : lit === 0 ? 0 : 1);
          p.rect(
            x,
            top,
            1,
            1,
            a && b
              ? ['#f0584c', '#d03c3c', '#9c2a38'][n]
              : a || b
                ? ['#ffa898', '#f08478', '#c05c5c'][n]
                : ['#ffffff', '#fff0dc', '#d8c0ac'][n]
          );
        }
      }
      for (const side of [-1, 1])
        for (let i = 0; i < 9; i++) {
          const high = 2 + i * 0.5;
          const x = side * (20 + i);
          p.rect(x, -47 - i * 0.7, 1, high + 2, i % 4 ? '#f08478' : '#fff0dc');
          p.rect(x, -45 - i * 0.7 + high, 1, 1, '#9c2a38');
        }
    })
  )
);

const EAR = 25;
/** Without what moves: eyes, brows and mouth. Turns around his chin. */
export const bearHead = inked(92, 76, 46, 64, (p) =>
  p.at(46, 64, () =>
    dyed(BROWN, () => {
      for (const side of [-1, 1]) {
        const x = side * EAR;
        p.disc(x, -40, 11, BROWN[side < 0 ? 3 : 2]);
        p.disc(x + 1, -39, 9.4, BROWN[side < 0 ? 2 : 1]);
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          tuft(
            p,
            x + Math.cos(a) * 8,
            -45 + Math.sin(a) * 6,
            6,
            7,
            Math.cos(a) * 3,
            side < 0 ? 4.4 - i * 0.12 : 3.6 - i * 0.14
          );
        }
        p.disc(x, -37, 6, BROWN[0]);
        p.disc(x + 0.5, -36.5, 5, '#a8604e');
        p.disc(x + 1, -35, 3.6, '#cf8468');
        for (const dx of [-4, -1, 2])
          tuft(p, x + dx - side * 2, -38, 4, 8, side * 2, 3 + (dx < 0 ? 1 : 0));
      }
      // Wide at the cheeks, round on top.
      const half = (y: number) =>
        y < -14
          ? 31 * Math.sqrt(Math.max(0.06, 1 - ((-y - 14) / 32) ** 2.3))
          : 31 + Math.sin(((y + 14) / 20) * Math.PI) * 3 - (y + 14) * 0.28;
      for (let y = -45; y < 7; y++)
        p.rect(-half(y) + 1, y, half(y) * 2 - 2, 1, BROWN[2]);
      coat(p, -46, 1, half, (x, y) => 3 - x * 1.1 + (-y - 20) / 24, 8, 9);
      // Darker around the eyes, which makes them sit deeper.
      for (const side of [-1, 1]) {
        p.ellipse(side * 13, -23, 9, 8, BROWN[side < 0 ? 2 : 1]);
        p.ellipse(side * 13, -22, 7.4, 6.4, BROWN[side < 0 ? 3 : 2]);
      }
      // A blaze between them, down to the nose.
      dyed(TAN, () => {
        for (let i = 0; i < 6; i++)
          tuft(p, (i % 2) * 2 - 1, -38 + i * 3, 8 - (i < 2 ? 3 : 0), 9, 0, 2.2);
        // The muzzle, with two flews.
        p.ellipse(0, -7, 20, 13, BROWN[1]);
        p.ellipse(0, -7, 19, 12, TAN[1]);
        p.ellipse(-1, -8, 18, 11, TAN[2]);
        p.ellipse(-2, -10, 16, 8.4, TAN[3]);
        p.ellipse(-5, -13, 10, 4.6, TAN[4]);
        for (const side of [-1, 1])
          for (let i = 0; i < 4; i++)
            tuft(
              p,
              side * (18 - i * 3),
              -7 + i * 3.4,
              5,
              6,
              side * 3,
              side < 0 ? 3.4 : 2.2
            );
      });
      for (const side of [-1, 1])
        for (const [x, y] of [
          [8, -10],
          [12, -8],
          [10, -5],
        ])
          p.rect(side * x - 0.5, y, 1, 1, TAN[0]);
      // His nose.
      p.ellipse(0, -17, 8.4, 5.6, K);
      p.ellipse(0, -18, 7.2, 4.4, '#3c2a3a');
      p.ellipse(-1, -19.4, 5, 2.4, '#6a5168');
      p.rect(-4, -21, 4, 1, '#d8c8dc');
      for (const side of [-1, 1]) p.rect(side * 4 - 1, -17, 3, 2, '#120a14');
      p.rect(-0.5, -12, 1, 5, TAN[0]);
      // A bit of hair that never lies down.
      for (const [x, b] of [
        [-5, -5],
        [5, 5],
        [0, 1],
      ])
        for (let i = 0; i < 8; i++) {
          const w = Math.max(1, Math.round(6 * (1 - i / 8)));
          const at = Math.round(x - w / 2 + b * (i / 8) ** 2);
          p.rect(at, -44 - i, w, 1, BROWN[i > 4 ? 5 : 4]);
          if (w > 2) p.rect(at + w - 1, -44 - i, 1, 1, BROWN[2]);
        }
    })
  )
);

export interface Mood {
  glad: boolean;
  cross: boolean;
  blinks: boolean;
  /** Where he looks, from the middle. */
  look: number;
  /** How far his mouth is open, 0 to 1. */
  open: number;
  /** Ticks since the last bite, and how hard he chews. */
  chew: number;
  bite: number;
}
/** What moves, over the head, with the same origin. */
export function bearFace(p: Pen, m: Mood) {
  for (const side of [-1, 1]) {
    const x = side * 13;
    if (m.glad) {
      for (let i = -4; i <= 4; i++)
        p.rect(x + i, -25 + Math.round((i * i) / 5), 1, 2, K);
      p.rect(x - 3, -21, 7, 1, BROWN[4]);
    } else if (m.blinks) {
      p.rect(x - 4, -23, 9, 2, K);
      p.rect(x - 3, -21, 7, 1, BROWN[4]);
    } else {
      p.disc(x, -23, 5, K);
      p.disc(x, -23, 4, '#fff6e4');
      p.disc(x + m.look, -22.6, 3.2, '#6b3a1c');
      p.disc(x + m.look, -22.6, 2, K);
      p.rect(x + m.look - 2, -25, 2, 2, '#ffffff');
      p.rect(x + m.look + 1, -21, 1, 1, '#d99a5c');
      // The lid, which comes down when he has waited for too long.
      p.rect(x - 4, -28, 9, m.cross ? 4 : 1, BROWN[side < 0 ? 3 : 2]);
      p.rect(x - 4, m.cross ? -24 : -27, 9, 1, K);
    }
    const lift = m.cross ? 0 : m.glad ? -3 : -1;
    for (let i = 0; i < 9; i++) {
      const tilt = m.cross ? (4 - i) * 0.7 : Math.abs(i - 4) * 0.35;
      const y = Math.round(-32 + lift + tilt);
      p.rect(x + side * (i - 4), y, 1, 3, BROWN[i % 3 ? 0 : 1]);
    }
  }
  if (m.open > 0.05) {
    const high = 2 + m.open * 11;
    p.ellipse(0, -6, 14, high, K);
    p.ellipse(0, -6, 12.6, Math.max(1, high - 1.4), '#6a1c30');
    p.ellipse(0, -6 + m.open * 6, 9, m.open * 5, '#d8526c');
    p.ellipse(-2, -7 + m.open * 5, 5, m.open * 2.4, '#ff94a0');
    if (m.open > 0.35)
      for (const side of [-1, 1]) {
        const up = -4 - high;
        for (let i = 0; i < 5; i++)
          p.rect(side * 7 - 2 + i / 2, up + i + 2, 4 - i * 0.7, 1, '#fff8e8');
        p.rect(side * 6 - 1, -9 + high, 3, 2, '#f0dcb8');
      }
  } else {
    const wide = m.glad ? 8 : 5;
    const up = m.cross ? -1 : 1;
    for (let i = -wide; i <= wide; i++) {
      const bend = Math.round((Math.abs(i) / wide) ** 2 * 3);
      p.rect(i, -5 - up * bend, 1, 2, K);
    }
    if (m.glad) p.rect(-3, -2, 7, 1, TAN[1]);
  }
  if (m.chew < 40)
    for (const side of [-1, 1]) {
      const r = 5 + m.bite * 3;
      p.disc(side * 23, -10, r, '#e08a5c');
      p.disc(side * 23 - 1, -11, r * 0.6, '#f4aa7c');
    }
}

/** A paw on the table that holds a fork, or a knife. */
const fist = (knife: boolean) =>
  inked(28, 52, 14, 49, (p) =>
    p.at(14, 49, () =>
      dyed(BROWN, () => {
        const steel = ['#ffffff', '#ccd4e2', '#8e98b0', '#5c6480'];
        p.rect(-2, -30, 4, 22, '#8a4c30');
        p.rect(-2, -30, 1, 22, '#c88050');
        p.rect(-2, -30, 4, 2, '#e8b040');
        if (knife)
          for (let i = 0; i < 18; i++) {
            const w = i < 14 ? 6 : 6 - (i - 13);
            p.rect(-2, -31 - i, w, 1, steel[1]);
            p.rect(-2, -31 - i, 1, 1, steel[2]);
            p.rect(-3 + w, -31 - i, 1, 1, steel[0]);
          }
        else {
          p.rect(-1, -35, 2, 5, steel[1]);
          p.rect(1, -35, 1, 5, steel[2]);
          p.rect(-4, -38, 9, 3, steel[1]);
          p.rect(-3, -36, 8, 1, steel[2]);
          for (const x of [-4, 0, 4]) {
            p.rect(x, -47, 1, 10, steel[0]);
            p.rect(x + 1, -46, 1, 9, steel[2]);
          }
        }
        p.ellipse(0, -8, 11, 8, BROWN[2]);
        coat(
          p,
          -15,
          -9,
          () => 9,
          (x) => 3.2 - x,
          6,
          7,
          3
        );
        // Fingers around it, with claws.
        for (let i = 0; i < 4; i++) {
          const x = -7.5 + i * 5;
          p.ellipse(x, -4, 3.4, 4.4, BROWN[0]);
          p.ellipse(x - 0.3, -4.6, 2.6, 3.6, BROWN[3]);
          p.ellipse(x - 0.8, -6, 1.6, 1.6, BROWN[i < 2 ? 5 : 4]);
          p.rect(x - 1, -2, 2, 2, '#f0dcb8');
        }
      })
    )
  );
export const bearFists = [fist(false), fist(true)];
