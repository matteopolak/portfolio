/* What lies over the picture: pain, a boss's health, and the shopkeeper's words. */
import type { Boss } from './bosses/index.ts';
import { art, ease, K } from './parts.ts';
import type { Pen } from './pix.ts';

/** A dithered red frame, thickest in the corners. */
export function redEdge(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(w, h);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const deep = Math.min(34, w * 0.14);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = Math.max(0, 1 - Math.min(x, w - 1 - x) / deep);
      const dy = Math.max(0, 1 - Math.min(y, h - 1 - y) / deep);
      const level =
        Math.hypot(dx, dy) * 4 + bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.5;
      const step = Math.max(0, Math.min(4, Math.floor(level)));
      image.data.set([200, 20, 36, step * 48], (y * w + x) * 4);
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

export const skull = art(17, 16, 8.5, 8, (p) => {
  p.round(0, 0, 17, 12, 5, K);
  p.round(3, 9, 11, 7, 2, K);
  p.round(1, 1, 15, 10, 4, '#fff4dc');
  p.round(4, 10, 9, 5, 1, '#e0d0b0');
  for (const x of [3, 10]) p.round(x, 4, 4, 5, 1, K);
  p.rect(8, 8, 1, 2, K);
  for (const x of [6, 8, 10]) p.rect(x, 12, 1, 3, K);
});

/** The name, and under it the health: one part for each of its stages. */
export function drawBossBar(p: Pen, boss: Boss, w: number, y: number) {
  const { state, stages, bar, trail, t } = boss;
  const come = ease(Math.min(1, t / 34));
  const { g } = p;
  g.save();
  g.translate(0, p.snap((1 - come) * -(y + 40)));
  const wide = Math.min(230, w - 56);
  const x = Math.round(w / 2 - wide / 2) + 6;
  const hit = boss.flash > 3 ? Math.sin(t * 2.4) * 1.5 : 0;
  p.head(boss.name, w / 2 + 6, y - 13, '#fff4dc', {
    align: 'center',
    outline: K,
  });
  const top = y + 3 + hit;
  p.round(x - 2, top - 2, wide + 4, 11, 3, K);
  p.round(x - 1, top - 1, wide + 2, 9, 2, '#8d93a6');
  p.rect(x + 1, top - 1, wide - 2, 1, '#d7dbe6');
  p.rect(x, top, wide, 7, '#3a1424');
  const rage = boss.stage / Math.max(1, stages - 1);
  const [mid, light, dark] =
    rage > 0.9
      ? ['#ff5a2c', '#ffc060', '#a8281c']
      : rage > 0.4
        ? ['#e8503c', '#ff9a7a', '#9e2440']
        : ['#e23d3d', '#ff8a8a', '#9e2440'];
  p.rect(x, top, wide * trail, 7, '#fff4dc');
  p.rect(x, top, wide * bar, 7, mid);
  p.rect(x, top, wide * bar, 2, light);
  p.rect(x, top + 5, wide * bar, 2, dark);
  // A gleam while it changes and cannot be hurt.
  if (state === 'shift' || state === 'intro') {
    const at = ((t * 4) % (wide + 40)) - 20;
    const from = Math.max(0, at);
    const to = Math.min(wide * bar, at + 14);
    if (to > from) p.rect(x + from, top, to - from, 7, '#ffffff');
  }
  for (let i = 1; i < stages; i++) {
    const at = x + (wide * i) / stages;
    p.rect(at - 1, top - 2, 3, 11, K);
    p.rect(at, top - 1, 1, 9, '#d7dbe6');
  }
  const size = state === 'shift' ? 1.15 + Math.sin(t / 3) * 0.12 : 1;
  skull(p, x - 7, top + 3, hit * 0.05, size);
  // What it is, for as long as it makes its entrance.
  const say = Math.min(1, t / 40, (210 - t) / 30);
  if (say > 0) {
    // On a dark band, so that a sign behind it does not show through.
    const band = p.width(boss.line) + 14;
    g.globalAlpha = say * 0.85;
    p.round(w / 2 + 4 - band / 2, y + 12, band, 14, 3, K);
    g.globalAlpha = 1;
    p.text(boss.line, w / 2 + 4, y + 13, '#ffd8a0', {
      align: 'center',
      outline: K,
      alpha: say,
    });
  }
  g.restore();
}

/** Words in a bubble with a tail that points at (tx, ty). */
export function drawSpeech(
  p: Pen,
  title: string,
  line: string,
  tx: number,
  y: number,
  w: number
) {
  const wide = Math.max(p.width(title, 1), p.width(line)) + 16;
  const x = Math.max(4, Math.min(w - wide - 4, tx - 14));
  p.round(x, y, wide, 32, 5, K);
  for (let k = 0; k < 7; k++) p.rect(tx - 1, y - k, 8 - k, 1, K);
  p.round(x + 1, y + 1, wide - 2, 30, 4, '#fff4dc');
  for (let k = 0; k < 6; k++) p.rect(tx, y - k + 1, 6 - k, 1, '#fff4dc');
  p.rect(x + 5, y + 29, wide - 10, 1, '#d8c8a8');
  p.head(title, x + 8, y + 4, '#8a3a24');
  p.text(line, x + 8, y + 17, K);
}
