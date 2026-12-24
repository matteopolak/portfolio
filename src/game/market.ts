/*
 * The shop comes to whoever calls it: a stall under two balloons, with shelves
 * for all it has, the keeper in the last place, and a board that says what the
 * chosen thing does.
 */
import { drawButton } from './buttons.ts';
import { awning, gem, keeper, planks, tick } from './camp.ts';
import { items, isTool, wares } from './items.ts';
import { art, ball, ease, K } from './parts.ts';
import type { Pen } from './pix.ts';
import type { Sprites } from './sprites.ts';
import type { Fixture } from './types.ts';

/** Places on a shelf, their size, and where the first one is. */
const ACROSS = 4;
const BAY = { w: 41, h: 40 };
const LEFT = 6;
const ROOF = 20;
const WIDE = LEFT * 2 + ACROSS * BAY.w;
const BOARD = ROOF + BAY.h * 2 + 4;
const HIGH = BOARD + 52;

/** The buttons on the board, from its top left corner. */
const BUTTONS = {
  buy: { x: 8, y: 31, w: 80, h: 19 },
  leave: { x: WIDE - 80, y: 31, w: 72, h: 19 },
} as const;
type Button = keyof typeof BUTTONS;

const place = (i: number) => ({
  x: LEFT + BAY.w * ((i % ACROSS) + 0.5),
  y: ROOF + BAY.h * (Math.floor(i / ACROSS) + 1),
});

export class Market {
  /** 0 is far up in the air, 1 is here. */
  shown = 0;
  leaving = false;
  pick: number;
  private t = 0;
  /** Where the frame is, on its way to `pick`. */
  private at: { x: number; y: number };
  private shake = 0;
  private hop = 0;

  constructor(pick: number) {
    this.pick = pick;
    this.at = place(pick);
  }

  /** Returns true when it is gone. */
  step() {
    this.t++;
    this.shown = Math.max(
      0,
      Math.min(1, this.shown + (this.leaving ? -1 / 34 : 1 / 42))
    );
    const to = place(this.pick);
    this.at.x += (to.x - this.at.x) * 0.3;
    this.at.y += (to.y - this.at.y) * 0.3;
    if (this.shake > 0) this.shake--;
    if (this.hop > 0) this.hop--;
    return this.leaving && this.shown === 0;
  }

  get ready() {
    return this.shown > 0.8 && !this.leaving;
  }

  /** To the side goes on into the other shelf; the keeper is not for sale. */
  move(way: 'left' | 'right' | 'up' | 'down') {
    const n = wares.length;
    if (way === 'left' || way === 'right')
      this.pick = (this.pick + (way === 'left' ? -1 : 1) + n) % n;
    else if (way === 'down' && this.pick < ACROSS)
      this.pick = Math.min(n - 1, this.pick + ACROSS);
    else if (way === 'up' && this.pick >= ACROSS) this.pick -= ACROSS;
  }

  /** Too little to pay with, or paid. */
  answer(paid: boolean) {
    if (paid) this.hop = 24;
    else this.shake = 20;
  }

  private corner(w: number, h: number) {
    const drift = this.t / 60;
    // On a phone held upright the bottom belongs to the thumbs.
    const top = Math.max(8, (h - HIGH) * (h > w ? 0.36 : 0.55));
    return {
      x: w / 2 - WIDE / 2,
      y:
        top -
        (1 - ease(this.shown)) * (top + HIGH + 90) +
        Math.sin(drift * 1.7),
    };
  }

  /** What is at a place on the picture: a ware, a button, or neither. */
  under(px: number, py: number, w: number, h: number) {
    const corner = this.corner(w, h);
    const [x, y] = [px - corner.x, py - corner.y];
    if (x < -8 || x > WIDE + 8 || y < -6 || y > HIGH + 6) return 'leave';
    for (const [name, b] of Object.entries(BUTTONS))
      if (
        x > b.x - 3 &&
        x < b.x + b.w + 3 &&
        y > BOARD + b.y - 3 &&
        y < BOARD + b.y + b.h + 5
      )
        return name as Button;
    const across = Math.floor((x - LEFT) / BAY.w);
    const down = Math.floor((y - ROOF) / BAY.h);
    if (across < 0 || across >= ACROSS || down < 0 || down > 1) return;
    const i = down * ACROSS + across;
    return i < wares.length ? i : undefined;
  }

  draw(
    p: Pen,
    sprites: Sprites,
    w: number,
    h: number,
    state: {
      owned: (item: Fixture) => boolean;
      inHand?: string;
      commits: number;
      /** What the buttons are called: none on a touch screen. */
      keys?: 'pad' | 'keys';
    }
  ) {
    // The cave steps back a little.
    p.g.save();
    p.g.globalAlpha = ease(this.shown) * 0.55;
    p.rect(0, 0, w, h, '#0a070e');
    p.g.restore();
    const { x, y } = this.corner(w, h);
    const t = this.t / 60;
    for (const kind of [0, 1]) {
      const sway = Math.sin(t * 1.3 + kind * 2) * 3;
      const bx = x + (kind ? WIDE - 22 : 22);
      const by = y - 46 + Math.sin(t * 1.9 + kind) * 1.5;
      p.cable(bx - 9, y + 2, bx + sway, by + 17, -1, K);
      p.cable(bx + 9, y + 2, bx + sway, by + 17, 1, K);
      balloons[kind](p, bx + sway, by, sway * 0.03);
    }
    p.at(x, y, () => this.drawStall(p, sprites, t, state));
  }

  private drawStall(
    p: Pen,
    sprites: Sprites,
    t: number,
    state: Parameters<Market['draw']>[4]
  ) {
    const { owned, inHand, commits, keys } = state;
    cabinet(p, 0, 0);
    // A light on the one that is chosen.
    const { x: lx, y: ly } = this.at;
    p.round(lx - 18, ly - 37, 36, 26, 5, '#b8825a');
    p.round(lx - 15, ly - 35, 30, 24, 5, '#d8a878');
    wares.forEach(({ item }, i) => {
      const { x, y } = place(i);
      const chosen = i === this.pick;
      const has = owned(item);
      const spent = has && !isTool(item);
      const wobble =
        chosen && this.shake ? Math.sin(this.shake * 1.4) * 2.5 : 0;
      const up = chosen ? 1 + Math.sin(t * 5) : 0;
      const sprite = sprites[items[item].art];
      p.sprite(sprite, x + wobble, y - 11 - up, {
        scale: 2,
        alpha: spent ? 0.35 : 1,
      });
    });
    // The keeper minds the last place.
    const { x: kx, y: ky } = place(wares.length);
    const jump = this.hop ? Math.abs(Math.sin(this.hop / 4)) * 3 : 0;
    const no = this.shake ? Math.sin(this.shake * 0.9) * 2 : 0;
    p.sprite(keeper(t), kx + no, ky - 2 - jump + Math.sin(t * 2.4) * 0.7, {
      scale: 2,
    });
    ledge(p, 0, ky);
    // Tags hang on the edge of the shelves.
    wares.forEach(({ item, price }, i) => {
      const { x, y } = place(i);
      const has = owned(item);
      const text = has ? (inHand === item ? 'in hand' : '') : String(price);
      const wide = has ? (text ? p.width(text) + 6 : 15) : p.width(text) + 17;
      p.box(
        x - wide / 2,
        y - 10,
        wide,
        12,
        has ? '#8fe08a' : price <= commits ? '#fff4dc' : '#c8b0a0',
        K
      );
      if (!text) tick(p, x, y - 4);
      else if (has) p.text(text, x, y - 10, K, { align: 'center' });
      else {
        gem(p, x - wide / 2 + 7, y - 4);
        p.text(text, x - wide / 2 + 13, y - 10, K);
      }
    });
    // Four corners around the chosen one.
    for (const [grow, c] of [
      [1, K],
      [0, '#ffc93d'],
    ] as const)
      for (const sx of [-1, 1])
        for (const sy of [0, 1]) {
          const cx = lx + sx * 18 - (sx > 0 ? 7 : 0);
          const cy = sy ? ly + 2 : ly - 39;
          p.rect(cx - grow, cy - grow, 7 + grow * 2, 2 + grow * 2, c);
          p.rect(
            (sx > 0 ? cx + 5 : cx) - grow,
            (sy ? cy - 5 : cy) - grow,
            2 + grow * 2,
            7 + grow * 2,
            c
          );
        }
    cloth(p, -8, ROOF + 2);

    // The board underneath.
    const { item, price } = wares[this.pick];
    const has = owned(item);
    const { name, does } = items[item];
    const short = price - commits;
    p.head(name, 9, BOARD + 5, '#ffc93d');
    p.text(does, 9, BOARD + 18, '#fff4dc');
    if (!has) {
      const text = String(price);
      const right = WIDE - 10;
      p.text(text, right, BOARD + 5, short > 0 ? '#ff9a8a' : '#a8f09a', {
        align: 'right',
      });
      gem(p, right - p.width(text) - 7, BOARD + 11);
    }
    const buy = has
      ? isTool(item) && inHand !== item
        ? 'Hold it'
        : ''
      : short > 0
        ? ''
        : 'Buy';
    if (buy) this.button(p, 'buy', buy, keys && (keys === 'pad' ? 'A' : 'E'));
    else
      p.text(
        has ? (isTool(item) ? 'In your hand' : 'Yours') : `${short} more to go`,
        9,
        BOARD + 35,
        has ? '#a8f09a' : '#ff9a8a'
      );
    this.button(p, 'leave', 'Leave', keys && (keys === 'pad' ? 'B' : 'Q'));
  }

  private button(p: Pen, which: Button, text: string, key?: string) {
    const { x, w, h } = BUTTONS[which];
    const y = BOARD + BUTTONS[which].y;
    (which === 'buy' ? ticket : exit)(p, x, y);
    const wide = p.width(text) + (key ? 15 : 0);
    let left = x + (w - wide) / 2 - (which === 'leave' ? 3 : 0);
    if (key) left += drawButton(p, left, y + (h - 11) / 2, key) + 4;
    p.text(text, left, y + (h - 13) / 2, '#fff4dc', { outline: K });
  }
}

/** A shape row by row: how much each is short of on the left and the right. */
const cutout = (
  { w, h }: { w: number; h: number },
  [dark, mid, light]: readonly [string, string, string],
  short: (row: number) => readonly [number, number],
  more?: (p: Pen) => void
) =>
  art(w, h, 0, 0, (p) => {
    for (let y = 0; y < h; y++) {
      const [l, r] = short(y);
      p.rect(l, y, w - l - r, 1, K);
    }
    for (let y = 1; y < h - 1; y++) {
      const near = [short(y - 1), short(y), short(y + 1)];
      const l = Math.max(...near.map((at) => at[0])) + 1;
      const r = Math.max(...near.map((at) => at[1])) + 1;
      p.rect(l, y, w - l - r, 1, y < 2 ? light : y > h - 4 ? dark : mid);
    }
    more?.(p);
  });
/** A ticket with a bite out of every corner. */
const ticket = cutout(
  BUTTONS.buy,
  ['#256a3c', '#3f9a52', '#a8f09a'],
  (row) => {
    const i = Math.min(row, BUTTONS.buy.h - 1 - row);
    const cut = [5, 5, 4, 3, 2][i] ?? 0;
    return [cut, cut];
  },
  (p) => {
    // Where it is torn off.
    for (const x of [9, BUTTONS.buy.w - 10])
      for (let y = 4; y < BUTTONS.buy.h - 4; y += 3)
        p.rect(x, y, 1, 2, '#256a3c');
  }
);
/** A wooden sign that points the way out. */
const exit = cutout(
  BUTTONS.leave,
  ['#6b4532', '#a9713f', '#e0b078'],
  (row) => {
    const i = Math.min(row, BUTTONS.leave.h - 1 - row);
    return [i < 1 ? 2 : i < 2 ? 1 : row % 7 === 4 ? 1 : 0, 9 - i];
  },
  (p) => {
    p.rect(8, 5, 11, 1, '#8a5a34');
    p.rect(44, 13, 13, 1, '#8a5a34');
    p.rect(5, 9, 2, 2, K);
  }
);
const cabinet = art(WIDE + 8, HIGH + 2, 4, 0, (p) => {
  p.g.translate(4, 0);
  // Two posts, and between them the shelves.
  p.box(0, 6, WIDE, BOARD - 2, '#5c3823', K, '#a9713f', '#3e2622');
  planks(p, LEFT, ROOF - 8, ACROSS * BAY.w, BAY.h * 2 + 8);
  p.rect(LEFT, ROOF - 8, ACROSS * BAY.w, 14, 'rgba(23,17,31,0.3)');
  p.rect(LEFT, ROOF + BAY.h, ACROSS * BAY.w, 4, 'rgba(23,17,31,0.3)');
  for (const x of [1, WIDE - 6]) {
    p.rect(x, 8, 5, BOARD - 6, '#8a5a34');
    p.rect(x, 8, 1, BOARD - 6, '#c8925a');
    p.rect(x + 4, 8, 1, BOARD - 6, '#5c3823');
  }
  ledge(p, 0, ROOF + BAY.h);
  // The board: slate in a frame of wood.
  p.box(
    -4,
    BOARD,
    WIDE + 8,
    HIGH - BOARD + 2,
    '#a9713f',
    K,
    '#e0b078',
    '#6b4532'
  );
  p.box(-1, BOARD + 3, WIDE + 2, HIGH - BOARD - 4, '#2a2138', K);
  for (const x of [-2, WIDE])
    for (const y of [BOARD + 2, HIGH - 2]) p.rect(x, y, 2, 2, '#5c3823');
});
/** The front edge of a shelf. */
const ledge = art(WIDE, 9, 0, 9, (p) => {
  p.box(1, 0, WIDE - 2, 9, '#a9713f', K, '#e0b078', '#6b4532');
  for (let x = 12; x < WIDE - 20; x += 23) p.rect(x, 4, 9, 1, '#8a5a34');
});
const cloth = awning(WIDE + 16, 17);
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
