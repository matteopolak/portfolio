/* The mouse and the controller, as they show up in hints and on the board. */
import { K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

/** 11 by 12, with the left button lit. */
export function drawMouse(p: Pen, x: number, y: number, down = false) {
  p.rect(x + 2, y, 7, 12, K);
  p.rect(x + 1, y + 1, 9, 10, K);
  p.rect(x, y + 2, 11, 7, K);
  p.rect(x + 2, y + 1, 7, 10, '#fff4dc');
  p.rect(x + 1, y + 3, 9, 6, '#fff4dc');
  p.rect(x + 1, y + 3, 4, 3, down ? '#d98a1f' : '#ffc93d');
  p.rect(x + 2, y + 1, 3, 3, down ? '#d98a1f' : '#ffc93d');
  p.rect(x + 1, y + 6, 9, 1, K);
  p.rect(x + 5, y + 1, 1, 5, K);
  p.rect(x + 2, y + 10, 7, 1, '#c8b89a');
  p.rect(x + 1, y + 9, 1, 1, K);
  p.rect(x + 9, y + 9, 1, 1, K);
}

const COLORS: Record<string, string> = {
  A: '#6ad06a',
  B: '#f0705a',
  X: '#5aa8f0',
  Y: '#ffd050',
};
/** A round button, or an oblong one for longer names; 11 high. */
export function drawButton(p: Pen, x: number, y: number, name: string) {
  const w = Math.max(11, p.width(name) + 6);
  const c = COLORS[name] ?? '#d7dbe6';
  p.rect(x + 2, y, w - 4, 11, K);
  p.rect(x + 1, y + 1, w - 2, 9, K);
  p.rect(x, y + 2, w, 7, K);
  p.rect(x + 2, y + 1, w - 4, 9, c);
  p.rect(x + 1, y + 2, w - 2, 7, c);
  p.text(name, x + w / 2, y, K, { align: 'center' });
  return w;
}

/** 17 by 11. */
export function drawPad(p: Pen, x: number, y: number) {
  p.rect(x + 2, y, 13, 8, K);
  p.rect(x, y + 2, 17, 8, K);
  p.rect(x + 3, y + 1, 11, 6, '#8d93a6');
  p.rect(x + 1, y + 3, 15, 4, '#8d93a6');
  p.rect(x + 1, y + 7, 4, 2, '#8d93a6');
  p.rect(x + 12, y + 7, 4, 2, '#8d93a6');
  p.rect(x + 6, y + 8, 5, 2, 'rgba(0,0,0,0)');
  p.rect(x + 3, y + 4, 3, 1, K);
  p.rect(x + 4, y + 3, 1, 3, K);
  p.rect(x + 11, y + 3, 1, 1, '#ffd050');
  p.rect(x + 13, y + 4, 1, 1, '#f0705a');
  p.rect(x + 11, y + 5, 1, 1, '#6ad06a');
  p.rect(x + 3, y + 1, 11, 1, '#d7dbe6');
}
