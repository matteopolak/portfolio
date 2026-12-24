/* Pictures of the regions for the log book: ink until visited, then colour. */
import { BAYER, context, makeCanvas, Pen, random, rgb } from '../engine/pix.ts';
import { drawMachine } from '../machines/machinery.ts';
import { regionById } from '../world/regions.ts';
import { texture } from '../world/textures.ts';
import { walls } from '../world/walls.ts';

const SKETCH_W = 208;
const SKETCH_H = 136;

export function drawSketch(
  canvas: HTMLCanvasElement,
  id: string,
  seen: boolean,
  t: number
) {
  const region = regionById.get(id);
  if (!region || !walls[id]) return false;
  const work = makeCanvas(640, 256);
  const g = context(work);
  const back = g.createImageData(640, 256);
  const ramp = region.back.map(rgb);
  const rock = region.rock.map(rgb);
  const wall = texture(region.backTexture);
  const ground = texture(region.rockTexture);
  const x0 = 200;
  const y0 = 96;
  for (let y = y0; y < y0 + SKETCH_H; y++)
    for (let x = x0; x < x0 + SKETCH_W; x++) {
      const floor = y >= 224;
      const step = Math.max(
        0,
        Math.min(4, Math.round((floor ? ground : wall)(x, y)))
      );
      const edge =
        y === 224 || y === 225 ? rgb(region.edge[y - 224]) : undefined;
      back.data.set(
        [...(edge ?? (floor ? rock : ramp)[step]), 255],
        (y * 640 + x) * 4
      );
    }
  g.putImageData(back, 0, 0);
  const pen = new Pen(g);
  let seed = 7;
  for (const c of id) seed = seed * 31 + c.charCodeAt(0);
  // The scene is transparent where the wall shows, so it goes on top.
  const scene = makeCanvas(640, 256);
  walls[id](new Pen(context(scene)), random(seed), 304);
  g.drawImage(scene, 0, 0, 640, 224, 0, 0, 640, 224);
  pen.at(x0 + SKETCH_W / 2, 224, () =>
    drawMachine(pen, id, {
      t,
      run: seen ? 3 : 1e6,
      count: 1,
      beat: t,
      dx: -40,
      dy: 0,
    })
  );
  canvas.width = SKETCH_W;
  canvas.height = SKETCH_H;
  const out = context(canvas);
  out.drawImage(work, -x0, -y0);
  if (seen) return true;
  const image = out.getImageData(0, 0, SKETCH_W, SKETCH_H);
  const { data } = image;
  const grey = new Float32Array(SKETCH_W * SKETCH_H);
  for (let i = 0; i < grey.length; i++)
    grey[i] =
      (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) /
      255;
  for (let y = 0; y < SKETCH_H; y++)
    for (let x = 0; x < SKETCH_W; x++) {
      const i = y * SKETCH_W + x;
      const right = x + 1 < SKETCH_W ? grey[i + 1] : grey[i];
      const under = y + 1 < SKETCH_H ? grey[i + SKETCH_W] : grey[i];
      const line = Math.abs(grey[i] - right) + Math.abs(grey[i] - under) > 0.3;
      const shade = grey[i] * 1.25 + 0.16 < BAYER[((y & 3) << 2) | (x & 3)];
      const o = i * 4;
      data[o] = 74;
      data[o + 1] = 48;
      data[o + 2] = 66;
      data[o + 3] = line ? 255 : shade ? 120 : 0;
    }
  out.putImageData(image, 0, 0);
  return true;
}
