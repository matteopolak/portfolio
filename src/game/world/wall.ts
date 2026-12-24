/* Draws the back wall of a region once, for the painter to copy from. */
import { painted } from '../engine/easel.ts';
import { context, makeCanvas, Pen, random, type Rgb } from '../engine/pix.ts';
import { texture, type TextureName } from './textures.ts';
import type { Region } from './types.ts';

/** A wall is this big, and repeats sideways. Its ground is at 224. */
export const SCENE_W = 640;
export const SCENE_H = 256;
const MIDDLE = 304;
/** How much of its colour is lost in the air before it. */
const FADE = 0.26;

interface Wall {
  id: string;
  back: readonly Rgb[];
}
type Scene = NonNullable<Region['scene']>;

function draw(id: string, scene: Scene) {
  let seed = 7;
  for (const c of id) seed = seed * 31 + c.charCodeAt(0);
  const rnd = random(seed);
  const paint = (p: Pen) => scene(p, rnd, MIDDLE);
  const canvas = painted(SCENE_W, SCENE_H, paint, true);
  return { canvas, g: context(canvas) };
}

/** A region's scenery as pixels. */
export function paintWall(
  { id, back, cave }: Wall & { cave: boolean },
  scene: Scene
) {
  const { data } = draw(id, scene).g.getImageData(0, 0, SCENE_W, SCENE_H);
  // The back wall stands further away than what one can jump on, so all of it
  // fades a little towards the wall's own colour.
  if (!cave)
    for (let i = 0; i < data.length; i += 4)
      for (let k = 0; k < 3; k++)
        data[i + k] += (back[1][k] - data[i + k]) * FADE;
  return data;
}

/** The piece of it that a display in a hall stands in front of. */
export const SHOW_W = 236;
export const SHOW_H = 142;
export function paintShow(
  { id, back, backTexture }: Wall & { backTexture: TextureName },
  scene: Scene
) {
  const canvas = makeCanvas(SHOW_W, SHOW_H);
  const g = context(canvas, true);
  const image = g.createImageData(SHOW_W, SHOW_H);
  const wall = texture(backTexture);
  const x0 = MIDDLE - SHOW_W / 2;
  const y0 = 224 - SHOW_H;
  for (let y = 0; y < SHOW_H; y++)
    for (let x = 0; x < SHOW_W; x++) {
      const step = Math.round(wall(x + x0, y + y0));
      const o = (y * SHOW_W + x) * 4;
      image.data.set(back[Math.max(0, Math.min(4, step))], o);
      image.data[o + 3] = 255;
    }
  g.putImageData(image, 0, 0);
  g.drawImage(draw(id, scene).canvas, -x0, -y0);
  // The room is dark, the display is lit from above.
  g.fillStyle = 'rgba(10,7,14,0.22)';
  g.fillRect(0, 0, SHOW_W, SHOW_H);
  return canvas;
}
