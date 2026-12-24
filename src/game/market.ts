/*
 * The shop comes to whoever calls it: a mole on a plank under two balloons,
 * with everything it has in front of it.
 */
import { keeper, tick } from './camp.ts';
import { items, isTool, wares } from './items.ts';
import { art, ball, ease, K } from './parts.ts';
import type { Pen } from './pix.ts';
import type { Sprites } from './sprites.ts';
import type { Fixture } from './types.ts';

const GAP = 23;
const WIDE = 38 + wares.length * GAP;

export class Market {
  /** 0 is far up in the air, 1 is here. */
  shown = 0;
  leaving = false;
  pick: number;
  private t = 0;
  /** Where the marker is, on its way to `pick`. */
  private at: number;
  private shake = 0;
  private hop = 0;

  constructor(pick: number) {
    this.pick = this.at = pick;
  }

  /** Returns true when it is gone. */
  step() {
    this.t++;
    this.shown = Math.max(
      0,
      Math.min(1, this.shown + (this.leaving ? -1 / 34 : 1 / 42))
    );
    this.at += (this.pick - this.at) * 0.3;
    if (this.shake > 0) this.shake--;
    if (this.hop > 0) this.hop--;
    return this.leaving && this.shown === 0;
  }

  get ready() {
    return this.shown > 0.8 && !this.leaving;
  }

  move(way: number) {
    this.pick = (this.pick + way + wares.length) % wares.length;
  }

  /** Too little to pay with, or paid. */
  answer(paid: boolean) {
    if (paid) this.hop = 24;
    else this.shake = 20;
  }

  private corner(w: number, y: number) {
    const u = ease(this.shown);
    const drift = this.t / 60;
    return {
      x: w / 2 - WIDE / 2 + Math.sin(drift * 0.9) * 2,
      y: y - 58 - (1 - u) * (y + 90) + Math.sin(drift * 1.7) * 2,
    };
  }

  /** The item at a place on the picture; -1 for next to all of them. */
  under(px: number, py: number, w: number, y: number) {
    const { x, y: top } = this.corner(w, y);
    if (py < top - 26 || py > top + 18) return -1;
    const i = Math.floor((px - x - 36) / GAP);
    return i >= 0 && i < wares.length ? i : -1;
  }

  draw(
    p: Pen,
    sprites: Sprites,
    w: number,
    /** The hero's feet on the picture. */
    y: number,
    owned: (item: Fixture) => boolean,
    inHand: string | undefined,
    commits: number
  ) {
    const t = this.t / 60;
    const { x, y: top } = this.corner(w, y);
    const right = x + WIDE;
    // Balloons, and what they carry.
    for (const [bx, kind] of [
      [x + 15, 0],
      [right - 13, 1],
    ] as const) {
      const sway = Math.sin(t * 1.3 + kind * 2) * 3;
      const by = top - 72 + Math.sin(t * 1.9 + kind) * 1.5;
      p.cable(bx - 8, top - 1, bx + sway, by + 17, -1, K);
      p.cable(bx + 8, top - 1, bx + sway, by + 17, 1, K);
      balloons[kind](p, bx + sway, by, sway * 0.03);
    }
    const who = keeper();
    const jump = this.hop ? Math.abs(Math.sin(this.hop / 4)) * 4 : 0;
    p.g.drawImage(
      who,
      p.snap(x + 9),
      p.snap(top - 16 - jump + Math.sin(t * 2.4) * 0.7)
    );
    board(p, x + WIDE / 2, top);
    wares.forEach(({ item, price }, i) => {
      const cx = x + 36 + GAP * (i + 0.5);
      const chosen = i === this.pick;
      const has = owned(item);
      const wobble =
        chosen && this.shake ? Math.sin(this.shake * 1.4) * 2.5 : 0;
      const up = chosen ? 3 + Math.sin(t * 5) * 1.5 : 0;
      p.rect(cx - 5, top - 1, 10, 1, 'rgba(23,17,31,0.4)');
      p.sprite(sprites[items[item].art], cx + wobble, top - 2 - up, {
        alpha: has && !isTool(item) ? 0.45 : 1,
      });
      // Tags hang from the plank on a string.
      const text = has ? (inHand === item ? 'on' : '') : String(price);
      const tw = Math.max(13, p.width(text) + 5);
      p.rect(cx, top + 5, 1, 4, K);
      p.box(
        cx - tw / 2,
        top + 8,
        tw,
        11,
        has ? '#8fe08a' : price <= commits ? '#fff4dc' : '#c8b0a0',
        K
      );
      if (text) p.text(text, cx + 0.5, top + 8, K, { align: 'center' });
      else tick(p, cx, top + 13);
    });
    // The marker slides from one to the next.
    const mx = x + 36 + GAP * (this.at + 0.5);
    for (const [grow, c] of [
      [1, K],
      [0, '#ffc93d'],
    ] as const)
      for (let k = 0; k < 4; k++)
        p.rect(
          mx - k - grow,
          top + 21 + k - grow,
          k * 2 + 1 + grow * 2,
          1 + grow * 2,
          c
        );
  }
}

/** What the mole says about the one that is chosen. */
export function speech(pick: number, commits: number, has: boolean) {
  const { item, price } = wares[pick];
  const { name, does } = items[item];
  if (has) return { name, does: isTool(item) ? `F uses it. ${does}` : does };
  return {
    name,
    does: commits < price ? `${does}. ${price - commits} short` : does,
  };
}

const board = art(WIDE + 8, 9, (WIDE + 8) / 2, 0, (p) => {
  const w = WIDE + 8;
  p.round(0, 0, w, 8, 2, K);
  p.round(1, 1, w - 2, 6, 1, '#a9713f');
  p.rect(2, 1, w - 4, 1, '#e0b078');
  p.rect(2, 6, w - 4, 1, '#6b4532');
  for (let x = 9; x < w - 6; x += 17) {
    p.rect(x, 3, 7, 1, '#8a5a34');
    p.rect(x + 9, 4, 4, 1, '#8a5a34');
  }
  for (const x of [4, w - 6]) p.rect(x, 3, 2, 2, '#5c3823');
});
const balloons = (
  [
    ['#9e2440', '#e23d3d', '#ff9a8a'],
    ['#1c5a7c', '#3c9fd0', '#a8e8ff'],
  ] as const
).map((tones) =>
  art(28, 38, 14, 18, (p) => {
    ball(p, 14, 15, 12, 14, tones);
    p.rect(8, 7, 3, 4, '#ffffff');
    p.poly(
      [
        [14, 28],
        [18, 34],
        [10, 34],
      ],
      K
    );
    p.rect(12, 31, 4, 2, tones[1]);
  })
);
