/*
 * The monster of quasi makes its game itself: it swallows what is in its room,
 * hops off its rock and coughs up the game. At the end it sneezes that away.
 */
import { drawQuasi, drawSack, drawSnore, drawToken } from '../art/art-b.ts';
import { seen, type Face } from '../art/watcher.ts';
import { ease, inside, K } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { boulder } from '../machines/machines.ts';
import {
  drop,
  hump,
  L,
  part,
  T,
  type Cut,
  type Put,
  type Way,
} from './ways.ts';

/** In a game that is 240 by 140, or from the middle of its floor. */
export const [DEN, SACK] = [176, 6];
const [HOME, BAG] = [DEN - 120, SACK - 120];
/** How high its rock is. */
const SEAT = 23;
/** From its feet up to the middle of its mouth. */
const MOUTH = 27;
/** Its food in a heap: where, and how crooked. */
export const HEAP = [
  [106, 140, 0],
  [122, 140, 0.05],
  [114, 127, -0.12],
  [130, 128, 0.14],
  [121, 115, -0.04],
] as const;

const mix = (a: number, b: number, v: number) => a + (b - a) * v;
const blend = (a: Face, b: Face, v: number): Face => ({
  x: mix(a.x, b.x, v),
  y: mix(a.y, b.y, v),
  lids: mix(a.lids, b.lids, v),
  jaw: mix(a.jaw, b.jaw, v),
  mood: mix(a.mood, b.mood, v),
  ears: mix(a.ears, b.ears, v),
  // Breathes on in one of the two rhythms.
  t: v < 0.5 ? a.t : b.t,
});

/** Its feet on (x, y); taller by `up` and as much narrower. */
function monster(p: Pen, x: number, y: number, face: Face, up = 0) {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.scale(1 - up * 0.7, 1 + up);
  drawQuasi(p, 0, 0, { ...face, look: face });
  g.restore();
}

/** Asleep, with what comes out of its mouth and its nose. */
export function drawDozing(
  p: Pen,
  x: number,
  y: number,
  t: number,
  power: number
) {
  drawSnore(p, x + 14, y - 62, t, power);
  const puff = power * (3 + Math.sin(t * 2) * 2.6);
  if (puff < 0.8) return;
  p.disc(x + 5, y - 33 + puff, puff + 1, '#5a8a6a');
  p.disc(x + 5, y - 33 + puff, puff, '#c8f0b0');
  p.rect(x + 4 - puff / 2, y - 34 + puff / 2, 2, 2, '#ffffff');
}

/** Its rock, `sunk` from 0 to 1 into the ground, which gives off dust. */
function rock(p: Pen, sunk: number) {
  if (sunk < 1)
    inside(p, -80, -44, 160, 44, () =>
      boulder(p, Math.sin(sunk * 60) * hump(sunk) * 1.5, 12 + sunk * 34)
    );
  if (sunk > 0 && sunk < 1)
    for (let i = 0; i < 14; i++) {
      const v = (sunk * 2.2 + hash(i, 3)) % 1;
      const side = i % 2 ? 1 : -1;
      const x = side * (30 + hash(i, 4) * 44 + v * 14);
      const r = hump(v) * (3 + hash(i, 5) * 4) * hump(sunk);
      p.disc(x, -2 - v * 10, r, i % 3 ? '#6b6470' : '#8a8078');
    }
}

/** Dust to both sides of where it came down. */
function landing(p: Pen, x: number, v: number) {
  if (v <= 0 || v >= 1) return;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const far = 34 + ease(v) * (16 + hash(i, 8) * 46);
    const r = (1 - v) * (3 + hash(i, 9) * 5);
    p.disc(
      x + side * far,
      -r * 0.6 - ease(v) * hash(i, 10) * 14,
      r,
      i % 3 ? '#8a8078' : '#b0a898'
    );
  }
}

/** The air that it draws in, in streaks towards its mouth. */
function draught(p: Pen, x: number, y: number, v: number) {
  const power = hump(v);
  if (power < 0.05) return;
  const { g } = p;
  g.save();
  for (let i = 0; i < 26; i++) {
    const near = (v * 3.4 + hash(i, 1)) % 1;
    const far = (1 - near) ** 1.3 * (70 + hash(i, 2) * 90) + 14;
    const a = hash(i, 3) * Math.PI * 2 + near * 0.9;
    const [c, s] = [Math.cos(a), Math.sin(a) * 0.7];
    if (y + s * far > -2) continue;
    g.globalAlpha = power * hump(near) * 0.7;
    const long = 5 + near * 9;
    p.line(
      x + c * far,
      y + s * far,
      x + c * (far + long),
      y + s * (far + long),
      i % 3 ? '#a89ac0' : '#e8e0f4',
      1
    );
  }
  g.restore();
}

/** Something around (cx, cy) goes into the mouth at (mx, my). */
function sucked(
  v: number,
  cx: number,
  cy: number,
  mx: number,
  my: number
): Put {
  // First it only shakes and leans over.
  const lean = part(v, 0, 0.35);
  const fly = part(v, 0.3, 1) ** 1.9;
  const a = Math.atan2(cy - my, cx - mx) + fly * 1.1;
  const far = Math.hypot(cx - mx, cy - my) * (1 - fly);
  const side = cx < mx ? 1 : -1;
  const near = 1 - fly * 0.92;
  return {
    x: mx + Math.cos(a) * far - cx,
    y: my + Math.sin(a) * far - cy,
    turn:
      side * (lean * 0.1 + fly * 2.4) +
      Math.sin(v * 90) * 0.03 * lean * (1 - fly),
    wide: near,
    high: near,
  };
}
/** What stands around it in its room: the page, the lever, a word. */
const THINGS = [
  [-144, -118, 71, 118],
  [74, -34, 40, 34],
  [50, -118, 44, 34],
] as const;

/** Coughed up at (mx, my), it lands at (x, y): where it is then. */
const lob = (
  v: number,
  mx: number,
  my: number,
  x: number,
  y: number,
  high: number
) => [mix(mx, x, v), mix(my, y, v * v) - hump(v) * high] as const;

/** The sack and the food, from its mouth to where they are in the game. */
function served(p: Pen, u: number, from: number, to: number) {
  const long = to - from;
  const [mx, my] = [HOME, -MOUTH];
  const bag = part(u, from, from + long * 0.62);
  const flat = part(u, from + long * 0.62, to);
  if (bag > 0) {
    const [x, y] = lob(bag, mx, my + 8, BAG, 0, 62);
    const { g } = p;
    const size = 0.3 + 0.7 * part(bag, 0, 0.45);
    g.save();
    g.translate(x, y);
    g.translate(0, -18 * size);
    g.rotate(-ease(bag) * Math.PI * 2);
    g.scale(size, size);
    drawSack(p, 0, 18, Math.sin(flat * 9) * (1 - flat) * (flat ? 1 : 0));
    g.restore();
  }
  HEAP.forEach(([hx, hy, turn], i) => {
    const at = from + long * (0.06 + i * 0.09);
    const v = part(u, at, at + long * 0.5);
    if (!v) return;
    const [x, y] = lob(v, mx, my, hx - 120, hy - 140, 34 + i * 5);
    drawToken(p, i, x, y, turn + (1 - v) * (5 + i));
  });
}
/** What comes with it, green and not so nice. */
function burp(p: Pen, v: number) {
  if (v <= 0 || v >= 1) return;
  for (let i = 0; i < 12; i++) {
    const far = ease(v) * (18 + hash(i, 1) * 44);
    const a = Math.PI + (hash(i, 2) - 0.5) * 1.7;
    const r = hump(Math.min(1, v + 0.2)) * (3 + hash(i, 3) * 5);
    const [x, y] = [
      HOME + Math.cos(a) * far,
      -MOUTH + Math.sin(a) * far - v * 16,
    ];
    p.disc(x, y, r + 1, '#3a5a2c');
    p.disc(x, y, r, '#7aa84a');
    p.disc(x - r * 0.3, y - r * 0.3, r * 0.5, '#b8dc7a');
  }
}

/** A pixel of it is enough to have it painted, and to know how it looks. */
const peek = (cut: Cut) => cut(L, T, 1, 1);

const ASLEEP: Face = { x: 0, y: 0, lids: 0, jaw: 0, mood: 0, ears: 0, t: 0 };

/** Swallows its room and coughs up its game; `again`, only the latter. */
export const feast: Way = ({ p, old, u, again }) => {
  if (again) return seconds(p, old, u);
  const pull = part(u, 0.1, 0.38);
  const hop = part(u, 0.52, 0.66);
  const land = part(u, 0.66, 0.74);
  const x = mix(0, HOME, hop);
  const y = mix(-SEAT, 0, hop * hop) - hump(hop) * 42;
  // Things go into its mouth, which is still on the rock then.
  const [mx, my] = [0, -SEAT - MOUTH];
  const things = () =>
    THINGS.forEach(([tx, ty, w, h], i) => {
      const from = 0.09 + i * 0.035;
      const v = part(u, from, from + 0.19);
      if (v < 1)
        old(tx, ty, w, h, v ? sucked(v, tx + w / 2, ty + h / 2, mx, my) : {});
    });
  if (pull < 1) peek(old);

  const open = ease(part(u, 0.04, 0.11)) * (1 - ease(part(u, 0.37, 0.395)));
  const chew = part(u, 0.395, 0.52);
  const out = hump(part(u, 0.72, 0.9)) ** 0.4;
  const awake: Face = {
    x: Math.sin(pull * 14) * 0.7 * (1 - part(u, 0.38, 0.44)) - out * 0.9,
    y: mix(-0.2, 0.5, part(u, 0.4, 0.5)),
    lids: 1 - hump(part(u, 0.38, 0.44)) * 0.7 - hump(land) * 0.6 - out * 0.35,
    jaw: Math.max(
      open,
      Math.abs(Math.sin(chew * 9)) * 0.2 * (1 - chew),
      out * (0.8 + Math.sin(u * 160) * 0.1)
    ),
    mood: mix(0.1, 0.8, chew) * (1 - part(u, 0.7, 0.76)),
    ears: Math.max(open, out * 0.8, hump(hop)),
    t: u < 0.6 ? seen.room.t : (u - 1) * 2.5,
  };
  let face = blend(seen.room, awake, ease(part(u, 0, 0.07)));
  const doze = ease(part(u, 0.88, 1));
  face = blend(face, { ...ASLEEP, t: (u - 1) * 2.5 }, doze);
  const up =
    // Draws itself up, swallows, crouches, stretches in the air, lands.
    open * 0.07 +
    hump(part(u, 0.39, 0.45)) * -0.09 +
    ease(part(u, 0.46, 0.515)) * -0.16 * (1 - part(u, 0.52, 0.54)) +
    hump(hop) * 0.1 +
    (land > 0 ? -Math.sin(land * 9) * (1 - land) * 0.2 : 0) +
    Math.sin(u * 190) * 0.012 * out;

  rock(p, ease(part(u, 0.55, 0.72)));
  monster(p, x, y, face, up);
  draught(p, mx, my, part(u, 0.06, 0.4));
  things();
  landing(p, HOME, part(u, 0.66, 0.82));
  burp(p, part(u, 0.75, 0.95));
  served(p, u, 0.75, 0.98);
  drawDozing(p, HOME, 0, (u - 1) * 2.5, part(u, 0.94, 1));
};

/** What is left of the last go goes in, and it all comes up once more. */
function seconds(p: Pen, old: Cut, u: number) {
  peek(old);
  const pull = part(u, 0.04, 0.4);
  const out = hump(part(u, 0.42, 0.86)) ** 0.4;
  const some = seen.sack || seen.heap > 0;
  const face = blend(
    blend(
      seen.game,
      {
        x: -0.8,
        y: 0.4,
        lids: 1 - out * 0.4,
        jaw: Math.max(some ? hump(pull) ** 0.4 : 0, out * 0.8),
        mood: 0,
        ears: out,
        t: (u - 1) * 0.8,
      },
      ease(part(u, 0, 0.1))
    ),
    { ...ASLEEP, t: (u - 1) * 0.8 },
    ease(part(u, 0.82, 1))
  );
  monster(p, HOME, 0, face, hump(pull) * 0.06 - out * 0.04);
  if (some) draught(p, HOME, -MOUTH, pull);
  leftovers(p, part(u, 0.04, 0.38));
  burp(p, part(u, 0.42, 0.8));
  served(p, u, 0.42, 0.98);
  drawDozing(p, HOME, 0, (u - 1) * 0.8, part(u, 0.9, 1));
}

/** The sack and what is left of the heap, on their way into its mouth. */
function leftovers(p: Pen, v: number) {
  const { g } = p;
  const eat = (from: number, cx: number, cy: number, draw: () => void) => {
    const w = part(v, from, from + 0.6);
    if (w >= 1) return;
    const {
      x = 0,
      y = 0,
      turn = 0,
      wide = 1,
    } = sucked(w, cx, cy, HOME, -MOUTH);
    g.save();
    g.translate(cx + x, cy + y);
    g.rotate(turn);
    g.scale(wide, wide);
    draw();
    g.restore();
  };
  HEAP.slice(0, seen.heap).forEach(([hx, hy, turn], i) =>
    eat((HEAP.length - i) * 0.05, hx - 120, hy - 147, () =>
      drawToken(p, i, 0, 7, turn)
    )
  );
  if (seen.sack) eat(0.4, BAG, -16, () => drawSack(p, 0, 16, 0));
}

/** When it starts to eat all of it, after it caught him for the last time. */
const HUNGRY = 58;
/** Lost: what he was to steal is eaten in front of him. */
export function drawFeast(p: Pen, whole: () => void, t: number) {
  if (t < HUNGRY) return whole();
  const { heap, sack } = seen;
  const v = part(t, HUNGRY + 6, HUNGRY + 66);
  const full = part(t, HUNGRY + 66, HUNGRY + 96);
  const lick = Math.abs(Math.sin(full * 12)) * 0.22 * (1 - full);
  const face = blend(
    seen.game,
    {
      x: -0.8 * (1 - full),
      y: 0.4,
      lids: mix(1, 0.62, full),
      jaw: Math.max(hump(v) ** 0.35, lick),
      mood: mix(0.2, 0.9, full),
      ears: 1 - full,
      t: t / 60,
    },
    ease(part(t, HUNGRY, HUNGRY + 8))
  );
  p.at(120, 140, () => {
    monster(
      p,
      HOME,
      0,
      face,
      hump(v) * 0.05 + (full ? Math.sin(full * 12) * (1 - full) * -0.08 : 0)
    );
    draught(p, HOME, -MOUTH, v);
    leftovers(p, v);
  });
  // From here on there is nothing left.
  Object.assign(seen, { game: face, snore: 0 });
  if (v > 0.5) Object.assign(seen, { heap: 0, sack: false });
  else Object.assign(seen, { heap, sack });
}

/** Something tickles its nose: that is the end of the game. */
export const sneeze: Way = ({ p, old, young, u }) => {
  if (u < 0.6) peek(old);
  const itch = part(u, 0.02, 0.3);
  const blow = part(u, 0.3, 0.46);
  const hop = part(u, 0.58, 0.72);
  const land = part(u, 0.72, 0.8);
  // Ah. Ah! ...
  const gasp = hump(part(u, 0.05, 0.14)) * 0.5 + ease(part(u, 0.16, 0.28));
  const ah = Math.min(1, gasp) * (1 - part(u, 0.29, 0.31));
  const choo = blow > 0 ? 1 - ease(blow) : 0;
  const awake: Face = {
    x: -0.3 * ah + Math.sin(part(u, 0.44, 0.58) * 9) * 0.6,
    y: mix(0.3, -0.7, ah),
    lids:
      Math.max(0, 0.55 + 0.1 * Math.sin(u * 200) * itch - ah * 0.3) *
        (blow > 0 ? 0 : 1) +
      ease(part(u, 0.42, 0.5)),
    jaw: Math.max(ah * 0.55, choo ** 0.5 * (blow > 0 ? 1 : 0)),
    mood: -0.6 * choo + 0.4 * part(u, 0.6, 0.8),
    ears: Math.max(ah, choo * 0.4, hump(hop)),
    t: seen.game.t,
  };
  let face = blend(seen.game, awake, ease(part(u, 0, 0.06)));
  const rise = ease(part(u, 0.5, 0.68));
  if (u > 0.55) peek(young);
  face = blend(face, seen.room, ease(part(u, 0.86, 1)));
  if (u > 0.6) face.t = seen.room.t;
  const up =
    ah * 0.13 -
    choo * 0.17 +
    ease(part(u, 0.5, 0.57)) * -0.15 * (1 - part(u, 0.58, 0.6)) +
    hump(hop) * 0.1 +
    (land > 0 ? -Math.sin(land * 9) * (1 - land) * 0.2 : 0);
  const x = mix(HOME, 0, ease(hop));
  const y = mix(0, -SEAT, hop) - hump(hop) * 52;

  rock(p, 1 - rise);
  monster(p, x - choo * 7 + Math.sin(u * 260) * itch * ah, y, face, up);
  drawDozing(p, HOME, 0, seen.game.t, seen.snore * (1 - part(u, 0, 0.05)));
  blown(p, blow);
  landing(p, 0, part(u, 0.72, 0.88));
  // The room comes back from above, one thing after the other.
  THINGS.forEach(([tx, ty, w, h], i) => {
    const from = [0.6, 0.68, 0.9][i];
    const v = part(u, from, from + (i === 2 ? 0.1 : 0.26));
    if (!v) return;
    if (i === 2) {
      const size = ease(v);
      young(tx, ty, w, h, { y: (1 - size) * 10, wide: size, high: size });
    } else
      young(tx, ty, w, h, {
        y: -(1 - drop(v)) * 240,
        turn: (1 - Math.min(1, v / 0.6)) * 0.5,
      });
  });
};

/** All that was in front of it, and what came out of its nose. */
function blown(p: Pen, v: number) {
  const { g } = p;
  const away = (
    x: number,
    y: number,
    n: number,
    draw: () => void,
    half: number
  ) => {
    // The nearer to its mouth, the sooner.
    const w = part(v, n * 0.05, 1);
    const far = w ** 0.8 * (130 + hash(n, 5) * 60) * (w > 0 ? 1 : 0);
    g.save();
    g.globalAlpha = 1 - part(w, 0.72, 1);
    g.translate(x - far, y - hump(w) * (26 + hash(n, 6) * 44));
    g.rotate(-w * (5 + hash(n, 7) * 5));
    g.translate(0, half);
    draw();
    g.restore();
  };
  if (v >= 1) return;
  HEAP.slice(0, seen.heap).forEach(([hx, hy, turn], i) =>
    away(hx - 120, hy - 147, i, () => drawToken(p, i, 0, 0, turn), 7)
  );
  if (seen.sack) away(BAG, -16, 6, () => drawSack(p, 0, 0, 0), 16);
  if (v <= 0) return;
  for (let i = 0; i < 34; i++) {
    const w = part(v, hash(i, 1) * 0.35, 0.6 + hash(i, 2) * 0.4);
    if (w <= 0 || w >= 1) continue;
    const a = (hash(i, 3) - 0.5) * 0.9;
    const far = ease(w) * (60 + hash(i, 4) * 130);
    const r = (1 - w * 0.7) * (1.4 + hash(i, 5) * 3.4);
    const [x, y] = [
      HOME - 12 - Math.cos(a) * far,
      Math.min(-r, -MOUTH + Math.sin(a) * far + w * w * 34),
    ];
    p.disc(x, y, r + 1, i % 3 ? '#4a7a5a' : K);
    p.disc(x, y, r, '#a8dc90');
    p.rect(x - r * 0.4, y - r * 0.5, 1, 1, '#ffffff');
  }
}
