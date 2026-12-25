/*
 * The shop comes to whoever calls it: a stall under two balloons, with shelves
 * for all it has and a keeper in the last place. Under it hang the chosen thing
 * in a case of its own, a slate that says what it does, and the two buttons.
 */
import { type Brand, drawKey } from '../art/buttons.ts';
import { drawKeeper } from '../art/robots.ts';
import { awning, gem, planks, tick } from '../art/camp.ts';
import { drawWare } from '../art/goods.ts';
import { items, isTool, wares } from './items.ts';
import { art, ball, ease, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import type { Fixture } from '../world/types.ts';

/** Places on a shelf, their size, and where the first one is. */
const ACROSS = 4;
const BAY = { w: 41, h: 40 };
const LEFT = 6;
const ROOF = 20;
const WIDE = LEFT * 2 + ACROSS * BAY.w;
/** Where the shelves end, and all of it. */
const STALL = ROOF + BAY.h * 2 + 5;
const CASE = { x: -5, y: STALL + 6, w: 62, h: 67 };
const PANE = { x: 62, y: STALL + 6, w: WIDE + 5 - 62, h: 45 };
const HIGH = CASE.y + CASE.h;
const BUTTONS = {
  buy: { x: PANE.x, y: HIGH - 19, w: 58, h: 19 },
  leave: { x: PANE.x + 61, y: HIGH - 19, w: 58, h: 19 },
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
  /** What is in the case, and how far it is out of the stand, in ticks. */
  private showing: number;
  private up = 9;

  constructor(pick: number) {
    this.pick = this.showing = pick;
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
    if (this.showing === this.pick) this.up = Math.min(9, this.up + 1);
    else if ((this.up -= 1.5) <= 0) {
      this.up = 0;
      this.showing = this.pick;
    }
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
      if (x > b.x - 1 && x < b.x + b.w + 1 && y > b.y - 2 && y < b.y + b.h + 5)
        return name as Button;
    const across = Math.floor((x - LEFT) / BAY.w);
    const down = Math.floor((y - ROOF) / BAY.h);
    if (across < 0 || across >= ACROSS || down < 0 || down > 1) return;
    const i = down * ACROSS + across;
    return i < wares.length ? i : undefined;
  }

  draw(
    p: Pen,
    w: number,
    h: number,
    state: {
      owned: (item: Fixture) => boolean;
      inHand?: string;
      commits: number;
      /** What the buttons are called: none on a touch screen. */
      /** Whether there is anything to press. */
      keys: boolean;
      pad?: Brand;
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
    p.at(x, y, () => this.drawStall(p, t, state));
  }

  private drawStall(p: Pen, t: number, state: Parameters<Market['draw']>[3]) {
    const { owned, inHand, commits, keys, pad } = state;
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
      // They hover and sway a little, each in its own time.
      const float = Math.sin(t * 1.9 + i * 1.3);
      p.g.save();
      p.g.globalAlpha = spent ? 0.35 : 1;
      drawWare(
        p,
        item,
        x + wobble,
        y - 25 - up - float,
        Math.sin(t * 1.3 + i * 1.1) * 0.6
      );
      p.g.restore();
    });
    // The keeper minds the last place.
    const { x: kx, y: ky } = place(wares.length);
    const jump = this.hop ? Math.abs(Math.sin(this.hop / 4)) * 3 : 0;
    const no = this.shake ? Math.sin(this.shake * 0.9) * 2 : 0;
    // He turns to what is chosen.
    drawKeeper(
      p,
      kx + no,
      ky - 2 - jump + Math.sin(t * 2.4) * 0.7,
      t,
      Math.max(-1, Math.min(1, (this.at.x - kx) / 70)),
      true
    );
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

    this.drawCase(p, t);
    this.drawPane(p, state);
    const { item, price } = wares[this.pick];
    const text = owned(item)
      ? isTool(item) && inHand !== item
        ? 'hold'
        : ''
      : price > commits
        ? ''
        : 'buy';
    if (text)
      this.button(p, 'buy', text, keys ? (pad ? 'A' : 'E') : undefined, pad);
    else {
      const has = owned(item);
      const { x, y, w } = BUTTONS.buy;
      p.text(
        has ? (isTool(item) ? 'in hand' : 'yours') : `${price - commits} short`,
        x + w / 2,
        y + 3,
        has ? '#a8f09a' : '#ff9a8a',
        { align: 'center', outline: K }
      );
    }
    this.button(p, 'leave', 'leave', keys ? (pad ? 'B' : 'Q') : undefined, pad);
  }

  /** The chosen thing, big, on a stand that turns with it. */
  private drawCase(p: Pen, t: number) {
    const { x, y, w, h } = CASE;
    alcove(p, x, y);
    const { item } = wares[this.showing];
    // One goes down into the stand, and the next comes up out of it.
    const size = ease(this.up / 9);
    const hop = this.hop ? Math.abs(Math.sin(this.hop / 8)) * 6 : 0;
    const no = this.shake ? Math.sin(this.shake * 1.4) * 3 : 0;
    if (size > 0.05) {
      p.g.save();
      p.g.translate(
        p.snap(x + w / 2 + no),
        p.snap(y + h - 17 - 16 * size - hop + Math.sin(t * 2) * 1.2)
      );
      p.g.scale(size, size);
      drawWare(p, item, 0, 0, t * 1.5 + ease(this.hop / 24) * 6);
      p.g.restore();
    }
    // Light goes round the rim of the stand.
    for (let i = 0; i < 6; i++) {
      const a = t * 1.5 + (i / 6) * Math.PI * 2;
      if (Math.sin(a) > 0)
        p.rect(
          x + w / 2 + Math.cos(a) * 17 - 1,
          y + h - 12 + Math.sin(a) * 2,
          2,
          1,
          '#ffc93d'
        );
    }
  }

  /** What it is called, what it costs and what it does. */
  private drawPane(p: Pen, { owned, commits }: Parameters<Market['draw']>[3]) {
    const { x, y, w } = PANE;
    slate(p, x, y);
    const { item, price } = wares[this.pick];
    const { name, does } = items[item];
    p.head(name, x + 8, y + 5, '#ffc93d');
    if (owned(item)) tick(p, x + w - 13, y + 11);
    else {
      const text = String(price);
      const right = x + w - 8;
      p.text(text, right, y + 5, price > commits ? '#ff9a8a' : '#a8f09a', {
        align: 'right',
      });
      gem(p, right - p.width(text) - 7, y + 11);
    }
    const lines = [''];
    for (const word of does.split(' ')) {
      const next = `${lines[lines.length - 1]} ${word}`.trim();
      if (p.width(next) > w - 16) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    lines.forEach((line, i) => p.text(line, x + 8, y + 18 + i * 11, '#fff4dc'));
  }

  private button(
    p: Pen,
    which: Button,
    text: string,
    key?: string,
    pad?: Brand
  ) {
    const { x, y, w, h } = BUTTONS[which];
    (which === 'buy' ? ticket : exit)(p, x, y);
    const wide = p.width(text) + (key ? 14 : 0);
    let left = x + (w - wide) / 2 - (which === 'leave' ? 2 : 0);
    if (key) left += drawKey(p, left, y + (h - 11) / 2, key, pad) + 3;
    p.text(text, left, y + (h - 11) / 2, '#fff4dc', { outline: K });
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
    for (const x of [7, BUTTONS.buy.w - 8])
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
    p.rect(5, 4, 11, 1, '#8a5a34');
    p.rect(32, 14, 13, 1, '#8a5a34');
  }
);
const cabinet = art(WIDE, STALL + 7, 0, 0, (p) => {
  // Chains for what hangs below.
  for (const x of [8, 48, 72, WIDE - 11])
    for (let y = STALL - 1; y < STALL + 7; y += 3) {
      p.rect(x, y, 3, 3, K);
      p.rect(x + 1, y + 1, 1, 1, '#d7dbe6');
    }
  // Two posts, and between them the shelves.
  p.box(0, 6, WIDE, STALL - 6, '#5c3823', K, '#a9713f', '#3e2622');
  planks(p, LEFT, ROOF - 8, ACROSS * BAY.w, BAY.h * 2 + 8);
  p.rect(LEFT, ROOF - 8, ACROSS * BAY.w, 14, 'rgba(23,17,31,0.3)');
  p.rect(LEFT, ROOF + BAY.h, ACROSS * BAY.w, 4, 'rgba(23,17,31,0.3)');
  for (const x of [1, WIDE - 6]) {
    p.rect(x, 8, 5, STALL - 10, '#8a5a34');
    p.rect(x, 8, 1, STALL - 10, '#c8925a');
    p.rect(x + 4, 8, 1, STALL - 10, '#5c3823');
  }
  ledge(p, 0, ROOF + BAY.h);
});
/** A round-topped niche with a light in it and a stand at the bottom. */
const alcove = art(CASE.w, CASE.h, 0, 0, (p) => {
  const { w, h } = CASE;
  p.round(0, 0, w, h, 12, K);
  p.round(1, 1, w - 2, h - 2, 11, '#a9713f');
  p.round(2, 1, w - 4, h - 4, 11, '#c8925a');
  p.round(4, 4, w - 8, h - 8, 9, K);
  p.round(5, 5, w - 10, h - 10, 8, '#33284a');
  // Light from above, wider on the way down.
  for (let y = 5; y < h - 13; y++) {
    const half = 9 + (y - 5) * 0.27;
    p.rect(w / 2 - half, y, half * 2, 1, '#453863');
    p.rect(w / 2 - half * 0.6, y, half * 1.2, 1, '#5a4a7c');
  }
  p.box(w / 2 - 8, 2, 16, 5, '#ffe9a8', K, '#ffffff');
  p.ellipse(w / 2, h - 10, 21, 5, K);
  p.ellipse(w / 2, h - 10, 20, 4, '#6b4532');
  p.ellipse(w / 2, h - 12, 21, 5, K);
  p.ellipse(w / 2, h - 12, 20, 4, '#c8925a');
  p.ellipse(w / 2, h - 12, 14, 2, '#8a5a34');
});
const slate = art(PANE.w, PANE.h, 0, 0, (p) => {
  const { w, h } = PANE;
  p.round(0, 0, w, h, 6, K);
  p.round(1, 1, w - 2, h - 2, 5, '#a9713f');
  p.rect(6, 1, w - 12, 1, '#e0b078');
  p.round(3, 3, w - 6, h - 6, 4, K);
  p.round(4, 4, w - 8, h - 8, 3, '#2a2138');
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
