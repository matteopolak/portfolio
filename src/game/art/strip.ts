/*
 * A walk through the cave, for the top of the pages that are not the game: the
 * rooms go by one after another with their machines running, and the robot runs
 * past them and jumps for commits. Nothing here can be controlled.
 */
import { Doll } from './hero.ts';
import { drawMachine } from '../machines/machinery.ts';
import { SHOW_H as HIGH, SHOW_W as WIDE } from '../world/wall.ts';
import { backdrop } from './room.ts';
import { K } from '../engine/parts.ts';
import { runStage } from '../engine/stage.ts';
import {
  context,
  makeCanvas,
  noise,
  rgb,
  type Pen,
  type Rgb,
} from '../engine/pix.ts';
import { regions } from '../world/regions.ts';
import { loadSprites } from './sprites.ts';
import { texture } from '../world/textures.ts';
import type { Region } from '../world/types.ts';

/** In game pixels: the ground with its ragged edge. The roof is given. */
const GROUND = 30;
const WALL = 26;
const STEP = WIDE + WALL;
const SPEED = 62;
const GEMS = 190;

const rooms = regions.filter(({ kind }) => kind !== 'core');

/** Noise that goes on where the next room begins. */
const wave = (x: number, size: number, seed: number) => {
  const u = Math.max(0, (x - STEP + 40) / 40);
  return (
    noise(x / size + 99, seed) * (1 - u) +
    noise((x - STEP) / size + 99, seed) * u
  );
};
const dark = rgb(K);
const bakes = new Map<string, HTMLCanvasElement>();
/** Roof, ground and the wall to the right of one room. */
function rock(region: Region, next: Region, roofs: number) {
  const key = `${region.id} ${roofs}`;
  const known = bakes.get(key);
  if (known) return known;
  const floor = roofs + HIGH;
  const high = floor + GROUND;
  const canvas = makeCanvas(STEP, high);
  const g = context(canvas, true);
  const image = g.createImageData(STEP, high);
  const looks = [region, next].map((each) => ({
    at: texture(each.rockTexture),
    ramp: each.rock.map(rgb),
    // What is written on the roof can be read in front of this.
    dim: each.rock.map(
      (c) => rgb(c).map((v, i) => v * 0.45 + dark[i] * 0.55) as unknown as Rgb
    ),
    edge: rgb(each.edge[0]),
  }));
  for (let x = 0; x < STEP; x++) {
    const wall = x - WIDE;
    // The rooms grow into each other along a wobbly line.
    for (let y = 0; y < high; y++) {
      const seam = STEP - WALL / 2 + (noise(y / 9, 4) - 0.5) * 16;
      const { at, ramp, dim, edge } = looks[x < seam ? 0 : 1];
      const roof = roofs + (wave(x, 13, 2) - 0.5) * 9 + wave(x, 4, 6) * 3;
      const end = high - 3 - wave(x, 15, 9) * 15;
      // An arch to walk through.
      const arch =
        wall >= 0 && y < floor - 58 - Math.sin((wall / WALL) * Math.PI) * 8;
      const solid = y < roof || y >= floor || arch;
      if (y > end || (!solid && y > roofs)) continue;
      const step = Math.round(at(x, y));
      const color = !solid
        ? rgb(K)
        : y === floor
          ? edge
          : (y > roof - 1.5 && y < roof && !arch) || y > end - 1
            ? rgb(K)
            : (y < roof ? dim : ramp)[
                Math.max(0, Math.min(ramp.length - 1, step))
              ];
      image.data.set([...color, 255], (y * STEP + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  bakes.set(key, canvas);
  return canvas;
}

/** Starts it on a canvas; the result stops it. */
export function runStrip(
  canvas: HTMLCanvasElement,
  { roof, size, still }: { roof: number; size: number; still: boolean }
) {
  const doll = new Doll();
  const art = loadSprites();
  const floor = roof + HIGH;
  const draw = (pen: Pen, t: number, w: number) => {
    const { g } = pen;
    const clock = t + 3;
    const at = clock * SPEED;
    const left = Math.floor(at / STEP);
    const each = (go: (region: Region, x: number, i: number) => void) => {
      for (let i = left; i * STEP - at < w; i++)
        go(rooms[i % rooms.length], i * STEP - at, i);
    };
    const hero = Math.round(w * 0.3);
    each((region, x) => {
      const back = pen.snap(x);
      g.fillStyle = '#17141f';
      g.fillRect(back + WIDE - 1, roof, WALL + 2, HIGH);
      g.drawImage(backdrop(region), back, roof);
      pen.at(x + WIDE / 2, floor, () =>
        drawMachine(pen, region.id, {
          t: clock,
          run: 1e6,
          count: 1,
          beat: clock / 0.5,
          dx: hero - x - WIDE / 2,
          dy: 0,
        })
      );
    });
    each((region, x, i) =>
      g.drawImage(
        rock(region, rooms[(i + 1) % rooms.length], roof),
        pen.snap(x),
        0
      )
    );
    // Commits hang in the air until he gets them.
    let lift = 0;
    let falls = false;
    for (let i = Math.floor(at / GEMS); i * GEMS - at < w; i++) {
      const x = i * GEMS + 60 - at;
      const u = (hero - x + 38) / 76;
      if (u > 0 && u < 1) {
        lift = Math.sin(u * Math.PI) * 40;
        falls = u > 0.55;
      }
      if (x > hero + 2)
        pen.sprite(art.commit, x, floor - 52 + Math.sin(clock * 4 + i) * 2);
      else if (hero - x < 26) {
        const v = (hero - x) / 26;
        for (let k = 0; k < 6; k++)
          pen.rect(
            x + Math.cos(k * 1.05) * v * 13,
            floor - 50 + Math.sin(k * 1.05) * v * 13,
            2 - v,
            2 - v,
            '#8ff0a8'
          );
      }
    }
    doll.step(lift ? (falls ? 'fall' : 'jump') : 'run', at / 1.6, clock);
    doll.draw(pen, hero, floor - lift, { blink: clock % 3.5 < 0.13 });
  };

  return runStage(canvas, { h: floor + GROUND, size, still, draw });
}
