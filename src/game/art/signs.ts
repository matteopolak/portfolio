/* Writing on the walls, on something that belongs in the place. */
import { context, makeCanvas, Pen, type Sprite } from '../engine/pix.ts';
import type { Sign } from '../world/types.ts';

export function paintSign(
  sign: Sign,
  glow: string,
  logo?: HTMLCanvasElement
): Sprite {
  const measure = new Pen(context(makeCanvas(1, 1)));
  // A logo stands to the left of the words.
  const side = logo ? logo.width + 7 : 0;
  const w =
    Math.max(...sign.lines.map((line) => measure.width(line))) + 18 + side;
  const h = sign.lines.length * 12 + 12;
  const canvas = makeCanvas(w, h + 10);
  const p = new Pen(context(canvas));
  const write = (color: string, y: number, outline?: string) =>
    sign.lines.forEach((line, i) =>
      p.text(line, (w + side) / 2, y + i * 12, color, {
        align: 'center',
        outline,
      })
    );
  if (sign.medium === 'wood') {
    p.rect(12, 0, 1, 10, '#6b4128');
    p.rect(w - 13, 0, 1, 10, '#6b4128');
    p.box(0, 9, w, h - 2, '#c08a50', '#2a1826', '#e2b27a', '#8a5a34');
    for (let y = 9 + 12; y < h; y += 12) p.rect(1, y + 1, w - 2, 1, '#a9713f');
    for (const x of [4, w - 6]) p.rect(x, 13, 2, 2, '#5c3823');
    write('#3a2016', 14);
  } else if (sign.medium === 'screen') {
    p.rect(w / 2 - 14, 0, 3, 10, '#2b2436');
    p.rect(w / 2 + 11, 0, 3, 10, '#2b2436');
    p.box(0, 8, w, h, '#3a3248', '#17111f', '#6a6480');
    p.rect(3, 11, w - 6, h - 6, '#0e1a20');
    for (let y = 12; y < h + 4; y += 2) p.rect(3, y, w - 6, 1, '#122229');
    write(glow, 14);
  } else if (sign.medium === 'neon') {
    // Tubes on a dark plate, with a rim that glows.
    p.box(2, 6, w - 4, h, '#1a1424', '#0e0a14');
    p.g.globalAlpha = 0.14;
    p.rect(4, 8, w - 8, h - 4, glow);
    p.g.globalAlpha = 0.55;
    p.rect(5, 8, w - 10, 1, glow);
    p.rect(5, h + 3, w - 10, 1, glow);
    p.rect(4, 9, 1, h - 6, glow);
    p.rect(w - 5, 9, 1, h - 6, glow);
    p.g.globalAlpha = 1;
    write(glow, 12, '#1c0f22');
  } else if (sign.medium === 'paper') {
    p.box(2, 6, w - 4, h, '#f4e8cc', '#3a2c30', '#fffaf0', '#cdb48a');
    p.rect(w / 2 - 8, 2, 16, 7, '#d8b87a');
    p.rect(w - 9, h - 1, 6, 6, '#d8c49c');
    write('#33222c', 12);
  } else if (sign.medium === 'stone') {
    p.box(0, 4, w, h + 2, '#9a94a0', '#2a2430', '#cfcad4', '#6a6472');
    p.rect(3, 7, w - 6, 1, '#7c7684');
    p.rect(3, h + 1, w - 6, 1, '#b8b2be');
    write('#efeaf2', 13);
    write('#2c2634', 12);
  } else {
    // Painted straight onto the wall.
    write('rgba(10,8,14,0.55)', 11);
    write('#f0ead6', 10);
  }
  if (logo)
    p.g.drawImage(
      logo,
      8,
      Math.round((sign.medium === 'paper' ? 7 : 9) + (h - logo.height) / 2)
    );
  return canvas;
}
