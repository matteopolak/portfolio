/* The campsite above ground: sky, hills, tent, shop, mailbox and trophies. */
import { drawButton, drawMouse, drawPad } from './buttons.ts';
import { SKY } from './generate.ts';
import { BAYER, context, hash, makeCanvas, noise, Pen, rgb, T } from './pix.ts';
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
  tent: -176,
  keys: -92,
  start: 46,
  shop: 108,
  mail: 262,
  shrines: { jobs: 322, projects: 366, wins: 410 },
};
export const wares = [
  { item: 'heart', price: 15, x: 148 },
  { item: 'lamp', price: 30, x: 164 },
  { item: 'drill', price: 45, x: 180 },
  { item: 'paint', price: 60, x: 196 },
] as const;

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
    ex: number
  ) {
    if (camY > GROUND + 40) return;
    const { g } = p;
    g.drawImage(this.sky, 0, -camY);
    const base = GROUND - camY;
    const far = p.snap(camX * 0.15);
    const near = p.snap(camX * 0.4);
    const sun = Math.round(w * 0.72);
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
    const scale = w >= 340 ? 3 : 2;
    const ty = base - (h > 330 ? 176 : 150);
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

  /** The camp itself, in world space with the entrance at 0 and the ground at 0. */
  camp(
    p: Pen,
    art: Sprites,
    t: number,
    state: {
      trophies: readonly boolean[];
      stock: ReadonlySet<string>;
      near: number;
      touch: boolean;
      /** A controller is in use. */
      pad: boolean;
    }
  ) {
    // Trophies.
    const s = camp.trophies;
    p.rect(s - 34, -46, 3, 46, '#5c3823');
    p.rect(s + 31, -46, 3, 46, '#5c3823');
    p.poly(
      [
        [s - 42, -46],
        [s, -62],
        [s + 42, -46],
      ],
      '#7c3f2c'
    );
    p.poly(
      [
        [s - 36, -47],
        [s, -59],
        [s + 36, -47],
      ],
      '#b4583c'
    );
    for (const y of [-26, -8]) {
      p.rect(s - 34, y, 68, 3, '#dba566');
      p.rect(s - 34, y + 3, 68, 1, '#5c3823');
    }
    state.trophies.forEach((won, i) => {
      const x = s - 24 + (i % 4) * 16;
      const y = i < 4 ? -27 : -9;
      if (won) p.sprite(art.trophy, x, y);
      else p.rect(x - 3, y - 1, 6, 2, '#8a5a34');
    });
    // Tent and fire.
    const c = camp.tent;
    p.poly(
      [
        [c - 27, 0],
        [c, -30],
        [c + 27, 0],
      ],
      '#e2703f'
    );
    p.poly(
      [
        [c, -30],
        [c + 27, 0],
        [c + 10, 0],
      ],
      '#a83f3c'
    );
    p.poly(
      [
        [c - 11, 0],
        [c, -22],
        [c + 8, 0],
      ],
      '#3b1f33'
    );
    p.rect(c, -37, 1, 8, '#5c3823');
    p.rect(c + 1, -37, 7 + Math.sin(t * 5), 5, '#5ec26a');
    const f = c + 44;
    p.rect(f - 5, -2, 11, 2, '#6b4128');
    const lick = Math.floor(t * 9) % 3;
    p.poly(
      [
        [f - 4, -2],
        [f - 2 + lick, -11 - lick],
        [f + 5, -2],
      ],
      '#f07f2e'
    );
    p.poly(
      [
        [f - 2, -2],
        [f + lick - 1, -7],
        [f + 3, -2],
      ],
      '#ffe08a'
    );
    // How to play, painted on a board.
    const k = camp.keys;
    p.rect(k - 32, -20, 3, 20, '#6b4128');
    p.rect(k + 29, -20, 3, 20, '#6b4128');
    p.box(k - 44, -76, 88, 58, '#dba566', '#17111f', '#f0c890', '#a9713f');
    const key = (x: number, y: number, label: string) => {
      const w = p.width(label) + 6;
      p.box(x, y, w, 11, '#fff4dc', '#17111f', '#ffffff', '#c8b89a');
      p.text(label, x + 3, y + 1, '#17111f');
      return x + w + 3;
    };
    if (state.touch) {
      p.text('Hold to dig,', k, -58, '#4a2a1c', { align: 'center' });
      p.text('swipe to look', k, -46, '#4a2a1c', { align: 'center' });
      p.text('around', k, -34, '#4a2a1c', { align: 'center' });
    } else {
      const says = (x: number, y: number, pad: string, text: string) => {
        const next = x + drawButton(p, x, y, pad) + 3;
        p.text(text, next, y, '#4a2a1c');
      };
      if (state.pad) {
        says(k - 40, -72, 'A', 'jump');
        says(k + 2, -72, 'X', 'dig');
        says(k - 40, -59, 'B', 'use');
        says(k + 2, -59, 'RB', 'run');
        says(k - 40, -46, 'start', 'map');
        says(k - 40, -33, 'back', 'log');
        drawPad(p, k + 20, -40);
      } else {
        p.text('jump', key(k - 40, -59, 'space'), -59, '#4a2a1c');
        p.text('run', key(k - 40, -72, 'shift'), -72, '#4a2a1c');
        drawMouse(p, k - 40, -47);
        p.text('dig', k - 26, -46, '#4a2a1c');
        drawPad(p, k + 22, -71);
        p.text('use', key(k + 2, -46, 'C'), -46, '#4a2a1c');
        p.text('map', key(k - 40, -33, 'M'), -33, '#4a2a1c');
        p.text('log', key(k + 2, -33, 'L'), -33, '#4a2a1c');
      }
    }
    // Shop.
    const x = camp.shop;
    p.rect(x, -46, 104, 46, '#4b2f33');
    p.rect(x + 2, -44, 100, 44, '#6b4440');
    for (let i = 0; i < 5; i++) p.rect(x + 2, -36 + i * 9, 100, 1, '#4b2f33');
    p.rect(x - 2, -56, 3, 56, '#5c3823');
    p.rect(x + 103, -56, 3, 56, '#5c3823');
    for (let i = 0; i < 14; i++) {
      const color = i % 2 ? '#5ec26a' : '#fff4dc';
      p.rect(x - 5 + i * 8, -58, 8, 11, color);
      p.disc(x - 1 + i * 8, -47, 4, color);
    }
    p.rect(x - 5, -59, 112, 2, '#2e7d4f');
    p.sprite(art.keeper, x + 18, -1);
    p.rect(x + 34, -14, 66, 14, '#8a5a34');
    p.rect(x + 32, -16, 70, 3, '#dba566');
    for (let i = 0; i < 6; i++) p.rect(x + 42 + i * 11, -13, 1, 13, '#5c3823');
    wares.forEach(({ item, price, x: wx }, i) => {
      if (state.stock.has(item))
        p.sprite(
          art[item === 'lamp' ? 'lantern' : item],
          wx,
          -17 - (state.near === i ? 3 : 0)
        );
      p.text(state.stock.has(item) ? String(price) : '-', wx, -11, '#fff4dc', {
        align: 'center',
      });
    });
    // Mailbox.
    const m = camp.mail;
    p.rect(m - 1, -14, 3, 14, '#6b4128');
    p.box(m - 9, -25, 19, 12, '#3568c8', '#17111f', '#6a96e8');
    p.rect(m - 8, -24, 6, 10, '#24458f');
    p.rect(m + 7, -32, 1, 8, '#e23d3d');
    p.rect(m + 7, -32, 5, 4, '#e23d3d');
    p.text('contact', m, -45, '#fff4dc', {
      align: 'center',
      outline: '#3b2350',
    });
  }
}
