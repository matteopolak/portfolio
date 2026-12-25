/* The campsite above ground: sky, hills, tent, shop, mailbox and trophies. */
import { fire, mailbox, shop, tent } from './camp.ts';
import {
  type Brand,
  drawButton,
  drawMouse,
  drawPad,
  type PadButton,
} from './buttons.ts';
import { MAP_W, SKY } from '../world/generate.ts';
import { art, inside } from '../engine/parts.ts';
import {
  BAYER,
  context,
  hash,
  makeCanvas,
  noise,
  Pen,
  rgb,
  T,
} from '../engine/pix.ts';
import { drawSky } from './sky.ts';
import { trophyIds } from '../state.ts';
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
  pad: -400,
  trophies: -262,
  tent: -194,
  fire: -150,
  keys: -84,
  start: 46,
  shop: 122,
  mail: 268,
  pets: { dog: -34, cat: 206 },
  shrines: { jobs: 322, projects: 366, wins: 410 },
};
/** The board with the keys on it: a plank for every row, on two posts. */
const ROW = 15;
const board = art(132, 108, 66, 107, (p) => {
  const [dark, mid, light] = ['#a9713f', '#dba566', '#f0c890'];
  for (const x of [22, 104]) {
    p.box(x, 5, 6, 103, '#6b4128', '#17111f', '#8a5a34');
    p.rect(x + 1, 3, 4, 3, '#17111f');
    p.rect(x + 2, 4, 2, 2, '#8a5a34');
  }
  // They go on in the ground, so no edge there.
  for (const x of [23, 105]) p.rect(x, 107, 4, 1, '#6b4128');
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
      p.rect(x, y + 3 + hash(n, i) * 9, 6 + hash(i + 9, n) * 10, 1, '#cf9858');
    }
    for (const x of [left + 2, right - 4]) {
      p.rect(x, y + 7, 2, 2, '#5c3823');
      p.rect(x, y + 7, 1, 1, '#d7dbe6');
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
    p.rect(x - 1, 75, 8, 1, dark);
  }
  p.rect(18, 74, 60, 2, '#3d2419');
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

/** How high the hills reach. */
const UP = 52;
const STAR = [255, 244, 220];

export class Surface {
  /** How much of every colour is seen up here in the evening. */
  readonly dusk: [number, number, number] = [0.8, 0.75, 0.8];

  private sky = makeCanvas(1, 1);

  /** The size of the picture without any zoom: the name goes by that. */
  private room = { w: 480, h: 270 };

  /** Hills and trees, each as wide as it can be seen, and how fast they move. */
  private hills?: { picture: HTMLCanvasElement; k: number }[];

  private paintHills(w: number) {
    const layer = (k: number, paint: (p: Pen, wide: number) => void) => {
      const wide = Math.ceil(MAP_W * T * k + w);
      const picture = makeCanvas(wide, UP + 48);
      const g = context(picture);
      g.translate(0, UP);
      paint(new Pen(g), wide);
      return { picture, k };
    };
    return [
      layer(0.15, (p, wide) => {
        for (let x = 0; x < wide; x++)
          p.rect(x, -32 - 17 * noise(x / 74, 3, 1), 1, 70, '#a8567f');
      }),
      layer(0.4, (p, wide) => {
        for (let x = 0; x < wide; x++)
          p.rect(x, -18 - 11 * noise(x / 46, 9, 2), 1, 60, '#6f3f70');
      }),
      layer(0.6, (p, wide) => {
        for (let i = -1; i < wide / 11 + 1; i++) {
          const x = i * 11;
          const tall = 13 + Math.floor(hash(i, 4, 6) * 15);
          for (let k = 0; k < tall; k++) {
            const half = Math.floor((k % 6) / 2) + Math.floor(k / 5);
            p.rect(x - half, 3 - tall + k, half * 2 + 1, 1, '#4a2d58');
          }
          p.rect(x - 1, -1, 2, 6, '#4a2d58');
        }
      }),
    ];
  }

  resize(w: number, room: { w: number; h: number }) {
    if (w !== this.sky.width) this.hills = undefined;
    this.room = room;
    this.sky = makeCanvas(w, GROUND + 24);
    const g = context(this.sky, false, false);
    const image = g.createImageData(w, GROUND + 24);
    const { data } = image;
    const colors = bands.map(([y, c]) => [y + 150, rgb(c)] as const);
    for (let y = 0; y < image.height; y++) {
      // The dither repeats every four pixels.
      const row = [0, 1, 2, 3].map((x) => {
        const t = y + BAYER[((y & 3) << 2) | x] * 9;
        return (colors.findLast(([from]) => t >= from) ?? colors[0])[1];
      });
      for (let x = 0; x < w; x++) {
        const star = y < 270 && hash(x, y, 77) > 0.9984;
        const c = star ? STAR : row[x & 3];
        const o = (y * w + x) * 4;
        data[o] = c[0];
        data[o + 1] = c[1];
        data[o + 2] = c[2];
        data[o + 3] = 255;
      }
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
    // Zoomed out there is more above.
    if (camY < 0) p.rect(0, 0, w, 1 - camY, bands[0][1]);
    g.drawImage(this.sky, 0, -camY);
    const base = GROUND - camY;
    drawSky(p, camX - (ex + camp.start - w / 2), w, this.room.h, base, t);
    const sun = Math.round(w * 0.37);
    p.disc(sun, base - 62, 24, '#ffe9a8');
    p.disc(sun, base - 62, 20, '#fff6d6');
    const hills = (this.hills ??= this.paintHills(w));
    for (const { picture, k } of hills)
      g.drawImage(picture, -p.snap(camX * k), base - UP);
    const tx = ex - camX + camp.start;
    const { scale, top } = this.name();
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
  name() {
    const { w, h } = this.room;
    const scale = w >= 340 && h >= 250 ? 3 : 2;
    const top = h > 330 ? 186 : 160;
    return { scale, top, end: top - scale * 10 - 27 };
  }

  /** The camp itself, in world space with the entrance at 0 and the ground at 0. */
  camp(
    p: Pen,
    sprites: Sprites,
    t: number,
    state: {
      /** What the shop still has. */
      goods: readonly boolean[];
      /** Which side the keeper looks to, from -1 to 1. */
      look: number;
      /** How far the flag of the mailbox is up. */
      mail: number;
      touch: boolean;
      /** A controller is in use. */
      pad?: Brand;
      /** The part of it that is on the screen. */
      left: number;
      right: number;
    }
  ) {
    const seen = (x: number, half: number) =>
      x + half > state.left && x - half < state.right;
    const s = camp.trophies;
    if (seen(s, 60)) {
      cabinet(p, s, 0);
      for (let i = 0; i < trophyIds.length; i++)
        cup(p, sprites, s - 23.5 + (i % 4) * 16, i < 4 ? -28 : -10, t, i);
    }
    if (seen(camp.tent, 70)) p.at(camp.tent, 0, () => tent(p, t));
    if (seen(camp.fire, 60)) p.at(camp.fire, 0, () => fire(p, t));
    if (seen(camp.keys, 80)) this.drawKeys(p, state.touch, state.pad);
    if (seen(camp.shop, 90))
      p.at(camp.shop, 0, () => shop(p, t, state.goods, state.look));
    if (!seen(camp.mail, 40)) return;
    p.at(camp.mail, 0, () => mailbox(p, state.mail));
    // Makes room for the hint.
    p.text('contact', camp.mail, -58, '#fff4dc', {
      alpha: Math.max(0, Math.min(1, 1 - state.mail * 1.5)),
      align: 'center',
      outline: '#3b2350',
    });
  }

  /** The board with the keys on it, as it was painted last. */
  private keys?: { for: string; picture: HTMLCanvasElement };

  private drawKeys(pen: Pen, touch: boolean, pad?: Brand) {
    const { fine } = pen;
    const [w, h, x, y] = [160, 130, 80, 122];
    const what = `${fine} ${touch} ${pad}`;
    if (this.keys?.for !== what) {
      const picture = makeCanvas(w * fine, h * fine);
      const g = context(picture);
      g.scale(fine, fine);
      g.translate(x, y);
      const p = new Pen(g);
      p.fine = fine;
      this.paintKeys(p, touch, pad);
      this.keys = { for: what, picture };
    }
    pen.g.drawImage(this.keys.picture, pen.snap(camp.keys) - x, -y, w, h);
  }

  /** How to play, painted on a board. */
  private paintKeys(p: Pen, touch: boolean, pad?: Brand) {
    board(p, 0, 0);
    const key = (x: number, y: number, label: string) => {
      const w = p.width(label) + 6;
      p.box(x, y, w, 11, '#fff4dc', '#17111f', '#ffffff', '#c8b89a');
      p.text(label, x + 3, y + 1, '#17111f');
      return x + w + 3;
    };
    const rows = [0, 1, 2, 3, 4].map((i) => i * ROW - 97);
    if (touch) {
      const lines = [
        'Drag to walk,',
        'further to run.',
        'Down then: roll.',
        'Hold still to dig.',
        'Pinch to zoom.',
      ];
      lines.forEach((line, i) =>
        p.text(line, 0, rows[i], '#4a2a1c', { align: 'center' })
      );
    } else {
      // Two columns, five rows.
      const [a, b] = [-56, pad ? 4 : 9];
      const types = (x: number, y: number, label: string, text: string) =>
        p.text(text, key(x, y, label), y, '#4a2a1c');
      if (pad) {
        const says = (x: number, y: number, name: PadButton, text: string) =>
          p.text(text, x + drawButton(p, x, y, name, pad) + 3, y, '#4a2a1c');
        says(a, rows[0], 'A', 'jump');
        says(b, rows[0], 'X', 'dig');
        says(a, rows[1], 'RB', 'run');
        says(b, rows[1], 'B', 'use');
        says(a, rows[2], 'down', 'roll');
        says(b, rows[2], 'RT', 'throw');
        says(a, rows[3], 'view', 'map');
        says(b, rows[3], 'LT', 'swap');
        says(a, rows[4], 'menu', 'pause');
        drawPad(p, 30, rows[4], pad);
      } else {
        types(a, rows[0], 'shift', 'run');
        drawMouse(p, b, rows[0] - 1);
        p.text('dig', b + 14, rows[0], '#4a2a1c');
        types(a, rows[1], 'space', 'jump');
        types(b, rows[1], 'E', 'use');
        types(a, rows[2], 'S', 'roll');
        types(b, rows[2], 'F', 'throw');
        types(a, rows[3], 'M', 'map');
        types(b, rows[3], 'Q', 'swap');
        types(a, rows[4], 'P', 'pause');
        drawPad(p, 30, rows[4]);
      }
    }
  }
}
