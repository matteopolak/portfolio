/* The campsite above ground: sky, hills, tent, shop, mailbox and trophies. */
import { fire, mailbox, shop, tent } from './camp.ts';
import { drawButton, drawMouse, drawPad } from './buttons.ts';
import { SKY } from './generate.ts';
import { items, wares } from './items.ts';
import { art, inside } from './parts.ts';
import { BAYER, context, hash, makeCanvas, noise, Pen, rgb, T } from './pix.ts';
import { drawSky } from './sky.ts';
import type { Sprites } from './sprites.ts';

const GROUND = SKY * T;
const bands: [number, string][] = [
  [0, '#2b2c62'],
  [70, '#3b3a78'],
  [104, '#5a4a8c'],
  [132, '#8a5a98'],
  [158, '#c46c8e'],
  [184, '#ee8c74'],
  [210, '#f9b36c'],
];

/** Things on the ground, as distances from the entrance. */
export const camp = {
  trophies: -262,
  tent: -194,
  fire: -150,
  keys: -84,
  start: 46,
  shop: 122,
  mail: 268,
  pets: { dog: -34, cat: 290 },
  shrines: { jobs: 322, projects: 366, wins: 410 },
};
/** On the counter; the rest is on the plank that comes to him. */
const counter = [
  { item: 'heart', x: 46 },
  { item: 'lamp', x: 62 },
  { item: 'drill', x: 78 },
  { item: 'paint', x: 94 },
] as const;

/** The board with the keys on it: a plank for every row, on two posts. */
const ROW = 13;
const board = art(132, 98, 66, 97, (p) => {
  const [dark, mid, light] = ['#a9713f', '#dba566', '#f0c890'];
  for (const x of [22, 104]) {
    p.box(x, 5, 6, 93, '#6b4128', '#17111f', '#8a5a34');
    p.rect(x + 1, 3, 4, 3, '#17111f');
    p.rect(x + 2, 4, 2, 2, '#8a5a34');
  }
  const ends = [
    [3, 128],
    [1, 130],
    [4, 129],
    [2, 131],
    [3, 128],
  ];
  ends.forEach(([left, right], i) => {
    const y = 8 + i * ROW;
    p.box(left, y, right - left, ROW + 1, mid, '#17111f', light, dark);
    for (let n = 0; n < 5; n++) {
      const x = left + 6 + hash(i, n) * (right - left - 26);
      p.rect(x, y + 3 + hash(n, i) * 7, 6 + hash(i + 9, n) * 10, 1, '#cf9858');
    }
    for (const x of [left + 2, right - 4]) {
      p.rect(x, y + 6, 2, 2, '#5c3823');
      p.rect(x, y + 6, 1, 1, '#d7dbe6');
    }
  });
});

/** Shelves under a little roof; pale rings show where the cups will be. */
const cabinet = art(96, 76, 48, 75, (p) => {
  const [dark, mid, light] = ['#5c3823', '#8a5a34', '#b4835a'];
  p.box(13, 22, 70, 53, '#3d2419', '#17111f');
  for (let x = 15; x < 81; x += 8) {
    p.rect(x, 23, 7, 51, '#4a2d1f');
    p.rect(x, 23, 1, 51, '#573626');
  }
  for (const x of [10, 80]) {
    p.box(x, 20, 6, 55, mid, '#17111f', light, dark);
    p.box(x - 2, 71, 10, 5, dark, '#17111f', mid);
  }
  for (const y of [49, 67]) {
    p.box(12, y, 72, 5, '#dba566', '#17111f', '#f0c890', '#a9713f');
    for (let i = 0; i < 4; i++) p.rect(20 + i * 16, y - 2, 9, 2, '#6b4530');
  }
  // Shingles, narrower towards the top.
  for (let row = 0; row < 4; row++) {
    const wide = 92 - row * 18;
    const y = 18 - row * 5;
    p.rect(48 - wide / 2 - 1, y - 1, wide + 2, 7, '#17111f');
    for (let x = 0; x < wide; x += 8) {
      const w = Math.min(7, wide - x);
      const tone = ['#b4583c', '#a34c34', '#c4694a'][(x / 8 + row) % 3];
      p.rect(48 - wide / 2 + x, y, w, 5, tone);
      p.rect(48 - wide / 2 + x, y, w, 1, '#d9845e');
      p.rect(48 - wide / 2 + x, y + 4, w, 1, '#7c3f2c');
    }
  }
});

/** A cup on the shelf; now and then light runs over it. */
function cup(
  p: Pen,
  sprites: Sprites,
  x: number,
  y: number,
  t: number,
  i: number
) {
  p.sprite(sprites.trophy, x, y);
  const u = ((t + i * 0.22) % 4.5) / 0.6;
  if (u >= 1) return;
  const { width: w, height: h } = sprites.trophy;
  const top = y - h + 1;
  const at = u * (w + h) - h * 0.5;
  // Slanted, row by row, and only where there is metal.
  for (let row = 0; row < h; row++)
    inside(p, x - w / 2 + at - row * 0.5, top + row, 2, 1, () =>
      p.sprite(sprites.white.trophy, x, y, { alpha: 0.65 })
    );
  const glint = Math.round(Math.sin(u * Math.PI) * 2);
  p.rect(x + 3 - glint, top + 2, glint * 2 + 1, 1, '#ffffff');
  p.rect(x + 3, top + 2 - glint, 1, glint * 2 + 1, '#ffffff');
}

export class Surface {
  private sky = makeCanvas(1, 1);

  resize(w: number) {
    this.sky = makeCanvas(w, GROUND + 24);
    const g = context(this.sky);
    const image = g.createImageData(w, GROUND + 24);
    const colors = bands.map(([y, c]) => [y + 150, rgb(c)] as const);
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < w; x++) {
        const t = y + BAYER[((y & 3) << 2) | (x & 3)] * 9;
        let c = colors[0][1];
        for (const [from, color] of colors) if (t >= from) c = color;
        const o = (y * w + x) * 4;
        const star = y < 270 && hash(x, y, 77) > 0.9984;
        image.data.set(star ? [255, 244, 220] : c, o);
        image.data[o + 3] = 255;
      }
    g.putImageData(image, 0, 0);
  }

  draw(
    p: Pen,
    camX: number,
    camY: number,
    w: number,
    h: number,
    name: string,
    ex: number,
    /** In seconds. */
    t: number
  ) {
    if (camY > GROUND + 40) return;
    const { g } = p;
    g.drawImage(this.sky, 0, -camY);
    const base = GROUND - camY;
    const far = p.snap(camX * 0.15);
    const near = p.snap(camX * 0.4);
    drawSky(p, camX, w, h, base, t);
    const sun = Math.round(w * 0.37);
    p.disc(sun, base - 62, 24, '#ffe9a8');
    p.disc(sun, base - 62, 20, '#fff6d6');
    for (let x = 0; x < w; x++) {
      p.rect(
        x,
        base - 22 - 17 * noise((x + far) / 74, 3, 1) - 10,
        1,
        70,
        '#a8567f'
      );
      p.rect(
        x,
        base - 14 - 11 * noise((x + near) / 46, 9, 2) - 4,
        1,
        60,
        '#6f3f70'
      );
    }
    const from = Math.floor((camX * 0.6) / 11) - 1;
    for (let i = from; i < from + w / 11 + 3; i++) {
      const x = i * 11 - camX * 0.6;
      const tall = 13 + Math.floor(hash(i, 4, 6) * 15);
      for (let k = 0; k < tall; k++) {
        const half = Math.floor((k % 6) / 2) + Math.floor(k / 5);
        p.rect(x - half, base + 3 - tall + k, half * 2 + 1, 1, '#4a2d58');
      }
      p.rect(x - 1, base - 1, 2, 6, '#4a2d58');
    }
    const tx = ex - camX + camp.start;
    const { scale, top } = this.name(w, h);
    const ty = base - top;
    p.head(name, tx, ty + 3, '#3b2350', {
      align: 'center',
      scale,
      outline: '#17111f',
    });
    p.head(name, tx, ty, '#fff4dc', {
      align: 'center',
      scale,
      outline: '#17111f',
    });
    p.text('Software engineer', tx, ty + scale * 10 + 11, '#fff4dc', {
      align: 'center',
      outline: '#3b2350',
    });
  }

  /** How big the name is, and how far over the ground it starts and ends. */
  name(w: number, h: number) {
    const scale = w >= 340 ? 3 : 2;
    const top = h > 330 ? 186 : 160;
    return { scale, top, end: top - scale * 10 - 27 };
  }

  /** The camp itself, in world space with the entrance at 0 and the ground at 0. */
  camp(
    p: Pen,
    sprites: Sprites,
    t: number,
    state: {
      trophies: readonly boolean[];
      stock: ReadonlySet<string>;
      /** How far the flag of the mailbox is up. */
      mail: number;
      /** The shopkeeper came to him, and is not in the shop. */
      out: boolean;
      touch: boolean;
      /** A controller is in use. */
      pad: boolean;
    }
  ) {
    const s = camp.trophies;
    cabinet(p, s, 0);
    state.trophies.forEach((won, i) => {
      if (won)
        cup(p, sprites, s - 23.5 + (i % 4) * 16, i < 4 ? -28 : -10, t, i);
    });
    p.at(camp.tent, 0, () => tent(p, t));
    p.at(camp.fire, 0, () => fire(p, t));
    // How to play, painted on a board.
    const k = camp.keys;
    board(p, k, 0);
    const key = (x: number, y: number, label: string) => {
      const w = p.width(label) + 6;
      p.box(x, y, w, 11, '#fff4dc', '#17111f', '#ffffff', '#c8b89a');
      p.text(label, x + 3, y + 1, '#17111f');
      return x + w + 3;
    };
    const rows = [0, 1, 2, 3, 4].map((i) => i * ROW - 88);
    if (state.touch) {
      const lines = [
        'Hold to dig,',
        'or to aim a throw.',
        'Swipe to look',
        'around. Down while',
        'running: roll',
      ];
      lines.forEach((line, i) =>
        p.text(line, k, rows[i], '#4a2a1c', { align: 'center' })
      );
    } else {
      const says = (x: number, y: number, pad: string, text: string) => {
        const next = x + drawButton(p, x, y, pad) + 3;
        p.text(text, next, y, '#4a2a1c');
      };
      // Two columns, five rows.
      const [a, b] = [k - 56, k + (state.pad ? 4 : 9)];
      const types = (x: number, y: number, label: string, text: string) =>
        p.text(text, key(x, y, label), y, '#4a2a1c');
      if (state.pad) {
        says(a, rows[0], 'A', 'jump');
        says(b, rows[0], 'X', 'dig');
        says(a, rows[1], 'RB', 'run');
        says(b, rows[1], 'B', 'use');
        says(a, rows[2], 'down', 'roll');
        says(b, rows[2], 'RT', 'throw');
        says(a, rows[3], 'start', 'map');
        says(b, rows[3], 'LT', 'swap');
        says(a, rows[4], 'back', 'log');
        drawPad(p, k + 30, rows[4]);
      } else {
        types(a, rows[0], 'shift', 'run');
        drawMouse(p, b, rows[0]);
        p.text('dig', b + 14, rows[0], '#4a2a1c');
        types(a, rows[1], 'space', 'jump');
        types(b, rows[1], 'E', 'use');
        types(a, rows[2], 'S', 'roll');
        types(b, rows[2], 'F', 'throw');
        types(a, rows[3], 'M', 'map');
        types(b, rows[3], 'Q', 'swap');
        types(a, rows[4], 'L', 'log');
        drawPad(p, k + 30, rows[4]);
      }
    }
    p.at(camp.shop, 0, () =>
      shop(
        p,
        t,
        counter.map(({ item, x }) => ({
          price: wares.find((ware) => ware.item === item)?.price ?? 0,
          x,
          sprite: sprites[items[item].art],
          sold: !state.stock.has(item),
        })),
        state.out
      )
    );
    p.at(camp.mail, 0, () => mailbox(p, state.mail));
    // Makes room for the hint.
    p.text('contact', camp.mail, -58, '#fff4dc', {
      alpha: Math.max(0, Math.min(1, 1 - state.mail * 1.5)),
      align: 'center',
      outline: '#3b2350',
    });
  }
}
