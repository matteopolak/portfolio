/*
 * A walk through the cave, for the top of the pages that are not the game: the
 * rooms go by one after another with their machines running, and the robot runs
 * past them and jumps for commits. Nothing here can be controlled.
 */
import { Doll } from './hero.ts';
import { drawMachine } from '../machines/machinery.ts';
import { SHOW_H as HIGH, SHOW_W as WIDE, paintShow } from '../world/wall.ts';
import { walls } from '../world/walls.ts';
import { K } from '../engine/parts.ts';
import { context, makeCanvas, noise, Pen, rgb } from '../engine/pix.ts';
import { regions } from '../world/regions.ts';
import { loadSprites } from './sprites.ts';
import { texture } from '../world/textures.ts';
import type { Region } from '../world/types.ts';

/** In game pixels: the roof, the rooms, and the ground with its ragged edge. */
const ROOF = 10;
const FLOOR = ROOF + HIGH;
const STRIP = FLOOR + 30;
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
const bakes = new Map<string, HTMLCanvasElement>();
/** Roof, ground and the wall to the right of one room. */
function rock(region: Region, next: Region) {
  const known = bakes.get(region.id);
  if (known) return known;
  const canvas = makeCanvas(STEP, STRIP);
  const g = context(canvas, true);
  const image = g.createImageData(STEP, STRIP);
  const looks = [region, next].map((each) => ({
    at: texture(each.rockTexture),
    ramp: each.rock.map(rgb),
    edge: rgb(each.edge[0]),
  }));
  for (let x = 0; x < STEP; x++) {
    const wall = x - WIDE;
    // The rooms grow into each other along a wobbly line.
    for (let y = 0; y < STRIP; y++) {
      const seam = STEP - WALL / 2 + (noise(y / 9, 4) - 0.5) * 16;
      const { at, ramp, edge } = looks[x < seam ? 0 : 1];
      const roof = ROOF + (wave(x, 13, 2) - 0.5) * 9 + wave(x, 4, 6) * 3;
      const end = STRIP - 3 - wave(x, 15, 9) * 15;
      // An arch to walk through.
      const arch =
        wall >= 0 && y < FLOOR - 58 - Math.sin((wall / WALL) * Math.PI) * 8;
      const solid = y < roof || y >= FLOOR || arch;
      if (y > end || (!solid && y > ROOF)) continue;
      const step = Math.round(at(x, y));
      const color = !solid
        ? rgb(K)
        : y === FLOOR
          ? edge
          : (y > roof - 1.5 && y < roof && !arch) || y > end - 1
            ? rgb(K)
            : ramp[Math.max(0, Math.min(ramp.length - 1, step))];
      image.data.set([...color, 255], (y * STEP + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  bakes.set(region.id, canvas);
  return canvas;
}

const shows = new Map<string, HTMLCanvasElement>();
function backdrop(region: Region) {
  let show = shows.get(region.id);
  if (!show) {
    const back = region.back.map(rgb);
    show = paintShow({ ...region, back }, walls[region.id]);
    shows.set(region.id, show);
  }
  return show;
}

/** Starts it on a canvas; the result stops it. */
export function runStrip(canvas: HTMLCanvasElement, still: boolean) {
  const g = context(canvas);
  const pen = new Pen(g);
  const doll = new Doll();
  const art = loadSprites();
  let w = 0;
  let frame = 0;
  let last = 0;
  let clock = 3;
  let shown = true;

  const draw = () => {
    const at = clock * SPEED;
    const left = Math.floor(at / STEP);
    g.clearRect(0, 0, w, STRIP);
    const each = (go: (region: Region, x: number, i: number) => void) => {
      for (let i = left; i * STEP - at < w; i++)
        go(rooms[i % rooms.length], i * STEP - at, i);
    };
    const hero = Math.round(w * 0.3);
    each((region, x) => {
      const back = pen.snap(x);
      g.fillStyle = '#17141f';
      g.fillRect(back + WIDE - 1, ROOF, WALL + 2, HIGH);
      g.drawImage(backdrop(region), back, ROOF);
      pen.at(x + WIDE / 2, FLOOR, () =>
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
      g.drawImage(rock(region, rooms[(i + 1) % rooms.length]), pen.snap(x), 0)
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
        pen.sprite(art.commit, x, FLOOR - 52 + Math.sin(clock * 4 + i) * 2);
      else if (hero - x < 26) {
        const v = (hero - x) / 26;
        for (let k = 0; k < 6; k++)
          pen.rect(
            x + Math.cos(k * 1.05) * v * 13,
            FLOOR - 50 + Math.sin(k * 1.05) * v * 13,
            2 - v,
            2 - v,
            '#8ff0a8'
          );
      }
    }
    doll.step(lift ? (falls ? 'fall' : 'jump') : 'run', at / 1.6, clock);
    doll.draw(pen, hero, FLOOR - lift, { blink: clock % 3.5 < 0.13 });
  };

  const size = () => {
    const ratio = window.devicePixelRatio || 1;
    const scale = Math.max(1, Math.round(ratio * (innerWidth < 1800 ? 1 : 2)));
    w = Math.ceil((canvas.clientWidth * ratio) / scale);
    canvas.width = w * scale;
    canvas.height = STRIP * scale;
    canvas.style.height = `${(STRIP * scale) / ratio}px`;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.imageSmoothingEnabled = false;
    pen.fine = scale;
    draw();
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (!shown) {
      last = now;
      return;
    }
    // It is a decoration: thirty times a second will do.
    if (now - last < 30) return;
    clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    draw();
  };
  const resized = new ResizeObserver(size);
  resized.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    shown = entry.isIntersecting;
  });
  seen.observe(canvas);
  if (!still) frame = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    seen.disconnect();
  };
}
