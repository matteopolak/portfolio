/* A cloth that unrolls from the top of the picture, and rolls up again. */
import { lettering, MARGIN, RISE } from './lettering.ts';
import { drawLogo, logos } from './logos.ts';
import { ease, K } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';

/** How long it is there, in ticks. */
export const BANNER = 260;

export interface Banner {
  /** Whose letters the title has. */
  id?: string;
  title: string;
  line: string;
  cloth: readonly [string, string];
  t: number;
}

export function drawBanner(
  p: Pen,
  { id, title, line, cloth, t }: Banner,
  /** Of the picture. */
  w: number,
  h: number,
  calm: boolean
) {
  // A knob drops in, the rod slides out of it to both sides, and the cloth
  // flops down from that. Then all of it backwards, a little faster.
  const going = (BANNER - t) * 1.4 < t;
  const q = going ? (BANNER - t) * 1.4 : t;
  const drop = Math.min(1, q / 12);
  const slid = ease((q - 11) / 14);
  const fall = Math.max(0, (q - 23) / 30);
  const open = calm
    ? Math.min(1, q / 12)
    : going
      ? ease(fall * 1.3)
      : fall && 1 - Math.exp(-5.5 * fall) * Math.cos(fall * 11);
  const scale = p.width(title, 2) + 44 < w ? 2 : 1;
  // Long lines wrap once on narrow screens.
  const words = line.split(' ');
  const lines = [''];
  for (const word of words) {
    const next = `${lines[lines.length - 1]} ${word}`.trim();
    if (p.width(next) > w - 60) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  // Even, for whole pairs of columns.
  const bw =
    Math.round(
      Math.max(
        p.width(title, scale) + ((id && logos[id]?.().width) || -12) + 12,
        ...lines.map((l) => p.width(l))
      ) /
        2 +
        17
    ) * 2;
  const full = 14 + scale * 11 + lines.length * 12 + 6;
  const bh = Math.round(full * open);
  const left = Math.round((w - bw) / 2);
  const rest = h > w ? 58 : 16;
  // Bounces once where it stops.
  const top = calm
    ? rest
    : Math.round(
        going
          ? rest - (1 - drop) ** 2 * (rest + 14)
          : drop < 0.7
            ? rest - (1 - (drop / 0.7) ** 2) * (rest + 14)
            : rest - Math.sin(((drop - 0.7) / 0.3) * Math.PI) * 5
      );
  const rod = calm ? 1 : slid;
  const [back, ink] = cloth;
  const wave = (i: number) =>
    calm ? 0 : Math.sin(t / 13 + i / 17) * 1.4 * open;
  const { g } = p;
  if (bh > 3)
    // Two columns at a time and whole pixels down, so that the hem is stairs.
    for (let i = 0; i < bw; i += 2) {
      // Two tails at the bottom.
      const d = Math.abs(i + 1 - bw / 2) / (bw / 2);
      const tail = 9 * open * (d > 0.5 ? (d - 0.5) * 2 : 0);
      const length = Math.round((bh + tail + wave(i) * 1.5) / 2) * 2;
      const x = left + i;
      p.rect(x, top, 2, length + 1, K);
      const [from, wide] = i === 0 ? [x + 1, 1] : i >= bw - 2 ? [x, 1] : [x, 2];
      p.rect(from, top, wide, length, back);
      // Folds: a shaded side that ends in a dither, and a lit edge.
      const fold = calm ? 0 : Math.sin(t / 13 + i / 17);
      g.globalAlpha = 0.18;
      if (fold > 0.5) p.rect(from, top, wide, length, '#000000');
      else if (fold > 0.25)
        for (let y = (i / 2) % 2 ? 0 : 2; y < length; y += 4)
          p.rect(from, top + y, wide, Math.min(2, length - y), '#000000');
      else if (fold < -0.85) p.rect(from, top, wide, length, '#ffffff');
      g.globalAlpha = 1;
      if (i > 3 && i < bw - 5) p.rect(x, top + length - 5, 2, 2, ink);
    }
  if (bh > 3) {
    p.rect(left + 4, top, 2, bh, ink);
    p.rect(left + bw - 6, top, 2, bh, ink);
  }
  const half = Math.round(((bw + 12) / 2) * rod);
  const mid = Math.round(w / 2);
  if (half > 2)
    p.box(mid - half, top - 4, half * 2, 5, '#8a5a34', K, '#dba566', '#5c3823');
  for (const e of [mid - half - 2, mid + half - 2])
    p.box(e, top - 5, 4, 7, '#ffc93d', K);
  if (bh < 4) return;
  g.save();
  g.beginPath();
  g.rect(left, top + 1, bw, bh - 2);
  g.clip();
  const slide = (bh - full) * 0.7;
  if (id) {
    const name = lettering(id, title, ink, scale);
    const logo = logos[id]?.();
    const side = logo ? logo.width / 2 + 4 : 0;
    if (logo)
      // On a light patch, so that every company's colours can be seen.
      drawLogo(
        p,
        logo,
        w / 2 - name.width / 2 + MARGIN * scale - side - 2,
        top + 9 + slide + scale * 5
      );
    g.drawImage(
      name,
      p.snap(w / 2 - name.width / 2 + side),
      p.snap(top + 8 + slide + (10 - RISE) * scale)
    );
  } else p.head(title, w / 2, top + 8 + slide, ink, { align: 'center', scale });
  lines.forEach((l, i) =>
    p.text(l, w / 2, top + 13 + scale * 11 + i * 12 + slide, ink, {
      align: 'center',
    })
  );
  g.restore();
}
