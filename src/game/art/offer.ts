/* A board on two ropes: there is something in the shop that he can pay for. */
import { items } from '../cast/items.ts';
import { ease, K } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';
import type { Fixture } from '../world/types.ts';
import { drawKey } from './buttons.ts';
import type { Brand } from './buttons.ts';
import type { SpriteName } from './sprites.ts';

/** Ticks to come down, and when it goes up again. */
const DOWN = 26;
const UP = 390;

export function drawOffer(
  p: Pen,
  art: Record<SpriteName, HTMLCanvasElement>,
  { item, t }: { item: Fixture; t: number },
  w: number,
  h: number,
  { touch, pad, calm }: { touch: boolean; pad?: Brand; calm: boolean }
) {
  const { g } = p;
  const first = `${items[item].name} is yours to buy`;
  const last = touch ? 'tap the shop button' : 'opens the shop';
  const key = pad ? 'RS' : 'B';
  const keyed = touch ? 0 : 6 + (pad ? p.width('RS') + 7 : 11);
  const wide =
    Math.ceil(Math.max(p.width(first), p.width(last) + keyed) / 2) * 2 + 42;
  const rest = h > w ? 74 : 40;
  const u = t / DOWN;
  const away = ease((t - UP) / 24);
  // Falls into its ropes, and swings a little.
  const drop = calm
    ? Math.min(1, u)
    : u < 1
      ? u * u
      : 1 + Math.sin((u - 1) * 5) * 0.06 * Math.exp((1 - u) * 1.6);
  const y = Math.round(-44 + (rest + 44) * drop - away * (rest + 50));
  const x = Math.round((w - wide) / 2);
  for (const at of [x + 12, x + wide - 15])
    for (let k = y; k > -4; k -= 3) {
      p.rect(at, k - 3, 3, 3, K);
      p.rect(at + (k & 1), k - 3, 2, 2, '#c8a868');
    }
  // Two planks, sawn by hand.
  for (const [i, high] of [17, 18].entries()) {
    const top = y + i * 17;
    const [l, long] = [x + (i ? 2 : 0), wide - (i ? 5 : 1)];
    p.round(l, top, long, high, 3, K);
    p.round(l + 1, top + 1, long - 2, high - 2, 2, '#9a6838');
    p.rect(l + 3, top + 1, long - 6, 1, '#d8a868');
    p.rect(l + 3, top + high - 3, long - 6, 1, '#6e4626');
    for (let k = 6; k < long - 12; k += 9)
      if (hash(k, i, 6) > 0.45)
        p.rect(
          l + k,
          top + 5 + hash(k, i) * 7,
          4 + hash(i, k) * 7,
          1,
          '#84562e'
        );
    for (const nail of [4, long - 6]) {
      p.rect(l + nail, top + 7, 2, 2, K);
      p.rect(l + nail, top + 7, 1, 1, '#c8d0e0');
    }
  }
  // What it is, on a light that turns behind it.
  const ix = x + 21;
  const iy = y + 17;
  p.disc(ix, iy, 12, K);
  p.disc(ix, iy, 11, '#4a2e4e');
  g.save();
  for (let i = 0; i < 6; i++) {
    const a = (calm ? 0 : t / 40) + (i / 6) * Math.PI * 2;
    p.disc(ix + Math.cos(a) * 7, iy + Math.sin(a) * 7, 2, '#7a4a6e');
  }
  g.restore();
  const it = art[items[item].art];
  g.drawImage(
    it,
    Math.round(ix - it.width / 2),
    Math.round(iy - it.height / 2 + (calm ? 0 : Math.sin(t / 14)))
  );
  const tx = x + 37;
  p.text(first, tx, y + 3, '#fff4dc', { outline: '#3b2218' });
  if (!touch) {
    const press = Math.floor(t / 24) % 2;
    drawKey(p, tx, y + 20 + press, key, pad);
  }
  p.text(last, tx + keyed, y + 20, '#ffd23d', { outline: '#3b2218' });
}
