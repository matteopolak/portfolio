/*
 * What is on the back wall of every room and of the plain cave, by its id. Only
 * the painting of the cave needs it, so the game itself does not load it.
 */
import { caves } from './generate.ts';
import type { Pen } from '../engine/pix.ts';
import * as scenes from './scenes.ts';
import type { Region } from './types.ts';

/** Stalactites, pillars and boulders, faint enough to stay behind. */
function rocks(p: Pen, r: () => number, dark: string, light: string) {
  for (let i = 0; i < 26; i++) {
    const x = r() * 640;
    const y = r() * 220;
    const w = 6 + r() * 14;
    const h = 16 + r() * 46;
    const down = r() < 0.6;
    p.poly(
      [
        [x - w, down ? y : y + h],
        [x + w, down ? y : y + h],
        [x + w * 0.2, down ? y + h : y],
      ],
      dark
    );
    p.line(
      x - w * 0.5,
      down ? y + 2 : y + h - 2,
      x,
      down ? y + h * 0.7 : y + h * 0.3,
      light
    );
  }
}

export const walls: Record<string, NonNullable<Region['scene']>> = {
  'mai-swe': scenes.microsoft,
  minecraft: scenes.minecraft,
  'shopify-swe': scenes.shopify,
  uoplan: scenes.uoplan,
  bronify: scenes.bronify,
  'solace-swe': scenes.solace,
  owl: scenes.owl,
  wary: scenes.wary,
  splat: scenes.splat,
  grill: scenes.grill,
  'axum-codec': scenes.axumCodec,
  miner: scenes.miner,
  ira: scenes.ira,
  basket: scenes.basket,
  'ciena-swe': scenes.ciena,
  crave: scenes.crave,
  quasi: scenes.quasi,
  moonqwake: scenes.moonqwake,
  noteboard: scenes.noteboard,
  statpixel: scenes.statpixel,
  baerscript: scenes.baerscript,
  'name-index': scenes.nameIndex,
  jukebox: scenes.jukebox,
  'stock-predict': scenes.stockPredict,
  core: scenes.core,
  [caves[0]](p, r) {
    rocks(p, r, '#1a1214', '#3a2a28');
    // Roots come through from the surface.
    for (let i = 0; i < 16; i++) {
      let x = r() * 640;
      const y = r() * 60;
      for (let k = 0; k < 40 + r() * 50; k++) {
        x += (r() - 0.5) * 2.4;
        p.rect(
          x,
          y + k * 1.6,
          Math.max(1, 3 - k / 24),
          2,
          k % 7 ? '#5a4030' : '#75563e'
        );
      }
    }
    for (let i = 0; i < 22; i++) {
      const x = r() * 640;
      const y = 60 + r() * 180;
      p.rect(x, y, 1, 4, '#d8c8a0');
      p.ellipse(x, y, 3, 2, r() < 0.5 ? '#c86a4a' : '#d8a860');
    }
  },
  [caves[1]](p, r) {
    rocks(p, r, '#12131a', '#3a404e');
    // Water has left its marks, and drops still hang there.
    for (let i = 0; i < 12; i++) {
      const x = r() * 640;
      const y = r() * 90;
      const long = 26 + r() * 60;
      p.rect(x, y, 2, long, '#2f3a46');
      p.rect(x + 1, y, 1, long * 0.7, '#3f5060');
      p.rect(x, y + long, 2, 2, '#7ab0c8');
    }
  },
  [caves[2]](p, r) {
    rocks(p, r, '#101020', '#2c2e48');
    for (let i = 0; i < 16; i++) {
      const x = r() * 640;
      const y = 30 + r() * 200;
      const [a, b, c] =
        r() < 0.6
          ? ['#2f6a8c', '#5ab4d8', '#c0f0ff']
          : ['#5a3a8c', '#9a70d8', '#e4ccff'];
      for (let k = 0; k < 4; k++) {
        const dx = (k - 1.5) * 7;
        const h = 12 + r() * 16;
        const lean = dx * 0.6;
        p.poly(
          [
            [x + dx - 3, y],
            [x + dx + 3, y],
            [x + dx + 3 + lean, y - h + 4],
            [x + dx + lean, y - h],
            [x + dx - 3 + lean, y - h + 4],
          ],
          k % 2 ? a : b
        );
        p.line(x + dx - 1, y - 2, x + dx - 1 + lean, y - h + 4, c);
      }
    }
  },
  [caves[3]](p, r) {
    rocks(p, r, '#0a161b', '#234850');
    // Shells and bones from when this was the bottom of a sea.
    for (let i = 0; i < 14; i++) {
      const x = r() * 640;
      const y = 20 + r() * 200;
      if (r() < 0.6) {
        for (let k = 0; k < 26; k++) {
          const a = k * 0.42;
          const far = 1 + k * 0.36;
          p.rect(
            x + Math.cos(a) * far,
            y + Math.sin(a) * far,
            2,
            2,
            k % 5 ? '#4a7a78' : '#335a5c'
          );
        }
      } else {
        for (let k = 0; k < 9; k++) {
          const dy = Math.sin(k / 2.4) * 3;
          const rib = 7 - Math.abs(k - 4);
          p.rect(x + k * 4, y + dy, 3, 2, '#5a8a84');
          p.rect(x + k * 4 + 1, y + dy + 2, 1, rib, '#426c6a');
        }
      }
    }
    // Moss that glows.
    for (let i = 0; i < 40; i++)
      p.rect(r() * 640, r() * 240, 1 + r() * 2, 1, '#5ad0a0');
  },
  [caves[4]](p, r) {
    rocks(p, r, '#14090d', '#3c2026');
    // Glowing cracks.
    for (let i = 0; i < 18; i++) {
      let x = r() * 640;
      let y = r() * 230;
      for (let k = 0; k < 9; k++) {
        const nx = x + (r() - 0.4) * 14;
        const ny = y + (r() - 0.3) * 10;
        p.line(x, y, nx, ny, '#8a3420', 3);
        p.line(x, y, nx, ny, k % 3 ? '#e0682c' : '#ffc06a');
        x = nx;
        y = ny;
      }
    }
  },
};
