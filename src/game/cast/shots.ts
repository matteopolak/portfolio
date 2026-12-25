/* Everything that is thrown or fired, by the hero and at him. */
import {
  both,
  limb,
  mould,
  outline,
  oval,
  ramps,
  slab,
} from '../engine/mould.ts';
import { art, fire, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

export type ShotLook =
  | 'ball'
  | 'ember'
  | 'letter'
  | 'chevron'
  | 'fork'
  | 'drop'
  | 'egg'
  | 'skull'
  /** The hero's own. */
  | 'beam'
  | 'boomerang'
  | 'bomb';

export interface Shot {
  look: ShotLook;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pull: number;
  life: number;
  /** Fired by the hero, or knocked back by him. */
  mine: boolean;
  /** How near is a hit. */
  r: number;
  power: number;
  t: number;
  /** Follows the hero, this much a tick. */
  seek: number;
  /** What it has hit already, on its way out and back. */
  hits: Set<object>;
  /** Called where it comes down. */
  then?: (x: number, y: number) => void;
  tone?: number;
  /** How it was held when it was let go. */
  turn?: number;
}

export const makeShot = (
  shot: Partial<Shot> & Pick<Shot, 'look' | 'x' | 'y' | 'vx' | 'vy'>
): Shot => ({
  pull: 0,
  life: 260,
  mine: false,
  r: 5,
  power: 1,
  t: 0,
  seek: 0,
  hits: new Set(),
  ...shot,
});

/** One tick of flight; what it runs into is up to the game. */
export function stepShot(s: Shot, to: { x: number; y: number }) {
  s.t++;
  s.life--;
  s.vy += s.pull;
  if (s.look === 'boomerang') {
    // Slows down, turns, and comes back into his hand.
    if (s.t > 16) {
      const far = Math.hypot(to.x - s.x, to.y - s.y) || 1;
      const pull = Math.min(0.75, 0.2 + (s.t - 16) * 0.012);
      s.vx = (s.vx + ((to.x - s.x) / far) * pull) * 0.94;
      s.vy = (s.vy + ((to.y - s.y) / far) * pull) * 0.94;
      if (s.t === 17) s.hits.clear();
    }
  } else if (s.seek && !s.mine) {
    const speed = Math.hypot(s.vx, s.vy);
    const far = Math.hypot(to.x - s.x, to.y - s.y) || 1;
    s.vx += ((to.x - s.x) / far) * s.seek;
    s.vy += ((to.y - s.y) / far) * s.seek;
    const now = Math.hypot(s.vx, s.vy) || 1;
    s.vx *= speed / now;
    s.vy *= speed / now;
  }
  s.x += s.vx;
  s.y += s.vy;
}

/** The one from the shop, small: the same in the hand and in the air. */
const boomerang = art(17, 16, 8.5, 8.5, (p) => {
  for (const [grow, dark, light, tip] of [
    [2, K, K, K],
    [0, '#d9662a', '#f07f2e', '#7ad3e8'],
  ] as const) {
    p.line(3, 13, 8, 3, dark, 3 + grow);
    p.line(8, 3, 14, 13, light, 3 + grow);
    p.line(3, 12, 3, 14, tip, 3 + grow);
    p.line(14, 12, 14, 14, tip, 3 + grow);
  }
  p.line(4, 10, 7, 4, '#ffc078');
  p.rect(7, 2, 3, 1, '#ffe0b0');
  p.rect(5, 9, 2, 1, '#fff4dc');
  p.rect(11, 9, 2, 1, '#fff4dc');
  p.rect(2, 12, 1, 2, '#e8fcff');
  p.rect(13, 12, 1, 2, '#e8fcff');
});
const blob = art(16, 15, 8, 7.5, (p) => {
  mould(
    p,
    both(oval(8, 7.5, 5.6, 5.2), oval(12.4, 9.6, 2), oval(4.4, 11, 1.8)),
    ramps.pink,
    5
  );
  p.rect(5, 4, 3, 2, '#ffffff');
  p.rect(4, 6, 1, 1, '#ffffff');
});
/** Fired at the hero: a hot core in a shell that has cracked. */
const slugs = [0, 1].map((hot) =>
  art(16, 16, 8, 8, (p) => {
    mould(p, oval(8, 8, 5.4), ramps.red, 5, K, hot * 0.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      p.line(
        8 + Math.cos(a) * 2,
        8 + Math.sin(a) * 2,
        8 + Math.cos(a + 0.3) * 4.4,
        8 + Math.sin(a + 0.3) * 4.4,
        hot ? '#ffd35c' : '#ff9a4c'
      );
    }
    p.disc(8, 8, 2.4 + hot * 0.6, '#ffc85c');
    p.disc(8, 8, 1.4 + hot * 0.6, '#fff8dc');
  })
);
const drip = art(12, 18, 6, 11, (p) => {
  mould(
    p,
    both(
      oval(6, 11, 4, 4.4),
      outline([
        [2.4, 9.4],
        [9.6, 9.4],
        [6, 1.4],
      ])
    ),
    ['#f0fdff', '#a8ecf8', '#58cce8', '#2ea4cc', '#1f78a8', '#1c5480'],
    4
  );
  p.rect(4, 8, 1, 4, '#ffffff');
  p.rect(5, 13, 3, 1, '#a8ecf8');
});
/** The hero's own, flying to the right with a tail of light. */
const bolts = [0, 1].map((n) =>
  art(26, 14, 17, 7, (p) => {
    const glow = ramps.teal;
    for (const [x, y, w] of [
      [1 + n * 2, 5, 6],
      [3 - n * 2, 8, 7],
    ])
      p.rect(x, y, w, 1, glow[1]);
    mould(
      p,
      both(
        oval(17.4, 7, 5, 4),
        outline([
          [17, 3],
          [17, 11],
          [5 - n, 7],
        ])
      ),
      glow,
      3.4,
      K,
      0.4
    );
    p.ellipse(17.6, 7, 3.6, 2.2, '#e8fff8');
    p.rect(9, 6, 8, 2, '#c4fff0');
    p.rect(17, 5, 3, 1, '#ffffff');
  })
);
/** Paint on its way, wobbling. */
export const drawBlob = (p: Pen, x: number, y: number, t: number) =>
  blob(
    p,
    x,
    y,
    t * 0.12,
    1 + Math.sin(t / 3) * 0.14,
    1 - Math.sin(t / 3) * 0.14
  );
export type Thrown = 'boomerang' | 'bombs' | 'paint';
/** What is about to be thrown, as it will look on its way. */
export function drawThrown(
  p: Pen,
  what: Thrown,
  x: number,
  y: number,
  a: number
) {
  if (what === 'boomerang') boomerang(p, x, y, a);
  else if (what === 'bombs') bomb(p, x, y, a * 0.3);
  else blob(p, x, y, a);
}
const bomb = art(13, 15, 6.5, 9, (p) => {
  p.disc(6.5, 9, 6, K);
  p.disc(6.5, 9, 5, '#3a3248');
  p.disc(5.5, 8, 3, '#5a5070');
  p.rect(4, 5, 2, 2, '#d8d0ec');
  p.rect(5, 2, 4, 3, '#8d93a6');
});
const letter = art(14, 11, 7, 5.5, (p) => {
  p.round(0, 0, 14, 11, 2, K);
  p.rect(1, 1, 12, 9, '#fff4dc');
  p.line(2, 2, 6, 6, '#c8604a');
  p.line(11, 2, 7, 6, '#c8604a');
  p.rect(6, 5, 2, 2, '#e23d3d');
});
/** Thrown by the daemon: small ones of its own trident. */
const fork = art(34, 17, 19, 8.5, (p) => {
  mould(p, slab(1, 7, 20, 3.4, 1), ramps.wood, 2);
  mould(p, slab(17, 2, 4, 13, 1), ramps.brass, 2);
  for (const y of [3, 8.5, 14])
    mould(
      p,
      outline([
        [19, y - 1.5],
        [26, y - 2],
        [33, y],
        [26, y + 2],
        [19, y + 1.5],
      ]),
      ramps.steel,
      2
    );
});
const egg = art(11, 13, 5.5, 7, (p) => {
  p.ellipse(5.5, 6.5, 5.5, 6.5, K);
  p.ellipse(5.5, 6.5, 4.5, 5.5, '#b8d86a');
  p.ellipse(4.5, 5, 2.5, 3, '#e8f8a8');
  for (const [x, y] of [
    [6, 8],
    [3, 9],
    [7, 4],
  ])
    p.rect(x, y, 2, 1, '#6a8a34');
});
const skull = art(24, 24, 12, 13, (p) => {
  const { cream, slate } = ramps;
  for (const way of [-1, 1])
    mould(p, limb([12 + way * 6, 8], [12 + way * 10, 2], 2.6, 0.8), slate, 2);
  mould(p, slab(7, 14, 10, 8, 2), cream, 3, K, -0.8);
  mould(p, oval(12, 11, 8.5, 7.5), cream, 6);
  for (const x of [6, 13]) {
    p.round(x, 9, 5, 5, 2, K);
    p.rect(x + 1, 10, 3, 3, '#ff5a2c');
    p.rect(x + 2, 11, 1, 1, '#fff4b0');
  }
  p.rect(11, 14, 2, 2, K);
  for (const x of [9, 11.5, 14]) p.rect(x, 17, 1, 5, K);
});
/** Thrown by the merge conflict: `>>`. */
const chevrons = [ramps.green, ramps.red].map((ramp) =>
  art(26, 24, 14, 12, (p) => {
    for (const x of [2, 11])
      mould(
        p,
        both(
          limb([x + 1.5, 3], [x + 10, 12], 2.8),
          limb([x + 1.5, 21], [x + 10, 12], 2.8)
        ),
        ramp,
        3
      );
  })
);

export function drawShot(p: Pen, s: Shot, x: number, y: number) {
  const { t } = s;
  const way = Math.atan2(s.vy, s.vx);
  if (s.look === 'boomerang')
    boomerang(p, x, y, (s.turn ?? 0) + t * 0.42 * (s.tone ?? 1));
  else if (s.look === 'bomb') {
    const beat = s.life < 40 && t % 8 < 4;
    bomb(p, x, y, t * 0.05 * Math.sign(s.vx), beat ? 1.15 : 1);
    if (t % 3) p.rect(x + 1 + (t % 2), y - 11 - (t % 3), 2, 2, '#ffd35c');
    p.rect(x + 1, y - 9, 1, 2, '#fff4dc');
  } else if (s.look === 'letter') letter(p, x, y, t * 0.16);
  else if (s.look === 'fork') fork(p, x, y, way);
  else if (s.look === 'chevron')
    chevrons[s.tone ?? 0](p, x, y, way, 1 + Math.sin(t / 4) * 0.08);
  else if (s.look === 'egg') egg(p, x, y, t * 0.12);
  else if (s.look === 'skull') {
    fire(p, x, y + 5, 8, 22, t / 60, 3);
    skull(p, x, y, Math.sin(t / 7) * 0.2);
  } else if (s.look === 'drop') {
    const long = Math.min(4, Math.abs(s.vy));
    drip(p, x, y, 0, 1 - long * 0.03, 0.84 + long * 0.07);
  } else if (s.look === 'ember') {
    fire(p, x, y + 4, 4, 13, t / 60, x);
    p.disc(x, y, 3, '#ffc93d');
    p.disc(x, y, 2, '#fff4b0');
  } else if (s.look === 'beam') {
    bolts[Math.floor(t / 3) % 2](p, x, y, way);
  } else {
    slugs[Number(t % 8 < 4)](p, x, y, t * 0.09);
  }
}
