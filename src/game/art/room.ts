/* A look into one room: its back wall, its machine, and rock around it. */
import { context, makeCanvas, noise, rgb, type Pen } from '../engine/pix.ts';
import { K } from '../engine/parts.ts';
import { drawMachine } from '../machines/machinery.ts';
import { regionById } from '../world/regions.ts';
import { texture } from '../world/textures.ts';
import type { Region } from '../world/types.ts';
import { SHOW_H, SHOW_W, paintShow } from '../world/wall.ts';
import { walls } from '../world/walls.ts';

const shows = new Map<string, HTMLCanvasElement>();
/** The wall behind the machine. */
export function backdrop(region: Region) {
  let show = shows.get(region.id);
  if (!show) {
    const back = region.back.map(rgb);
    show = paintShow({ ...region, back }, walls[region.id]);
    shows.set(region.id, show);
  }
  return show;
}

/** How thick the rock around a window is, and the ground under it. */
const RIM = 14;
const GROUND = 20;
export const ROOM_W = SHOW_W + RIM * 2;
export const ROOM_H = RIM + SHOW_H + GROUND;

/** How far outside of a box with round corners. */
function outside(x: number, y: number, w: number, h: number, r: number) {
  const dx = Math.abs(x - w / 2) - (w / 2 - r);
  const dy = Math.abs(y - h / 2) - (h / 2 - r);
  return (
    Math.hypot(Math.max(0, dx), Math.max(0, dy)) +
    Math.min(0, Math.max(dx, dy)) -
    r
  );
}

/** The rock, with a hole in it to look through. */
function rim(region: Region) {
  const canvas = makeCanvas(ROOM_W, ROOM_H);
  const g = context(canvas, true);
  const image = g.createImageData(ROOM_W, ROOM_H);
  const at = texture(region.rockTexture);
  const ramp = region.rock.map(rgb);
  const [grass, under] = region.edge.map(rgb);
  const floor = RIM + SHOW_H;
  const solid = (x: number, y: number) => {
    const wobble =
      (noise(x / 9, y / 9, 3) - 0.5) * 7 + noise(x / 3, y / 3, 5) * 2;
    if (outside(x, y, ROOM_W, ROOM_H, 20) + 4 + wobble > 0) return false;
    if (y >= floor) return true;
    return outside(x - RIM, y - RIM, SHOW_W, SHOW_H + 24, 22) + 3 - wobble > 0;
  };
  for (let y = 0; y < ROOM_H; y++)
    for (let x = 0; x < ROOM_W; x++) {
      if (!solid(x, y)) continue;
      const rand =
        !solid(x - 1, y) ||
        !solid(x + 1, y) ||
        !solid(x, y + 1) ||
        !solid(x, y - 1);
      const inside = x > RIM && x < ROOM_W - RIM;
      const step = Math.round(at(x, y));
      const color =
        y === floor && inside
          ? grass
          : y === floor + 1 && inside
            ? under
            : rand
              ? rgb(K)
              : ramp[Math.max(0, Math.min(ramp.length - 1, step))];
      image.data.set([...color, 255], (y * ROOM_W + x) * 4);
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

/** Everything of one room; `dx` is where somebody looks at it from. */
export function makeRoom(id: string) {
  const region = regionById.get(id);
  if (!region || !walls[id]) return;
  const front = rim(region);
  const back = backdrop(region);
  return (pen: Pen, t: number, dx: number) => {
    pen.g.drawImage(back, RIM, RIM);
    pen.at(ROOM_W / 2, RIM + SHOW_H, () =>
      drawMachine(pen, id, {
        t: t + 3,
        run: 1e6,
        count: 1,
        beat: t / 0.5,
        dx,
        dy: 0,
      })
    );
    pen.g.drawImage(front, 0, 0);
  };
}
