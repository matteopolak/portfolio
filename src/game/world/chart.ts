/* The map: the cave in ink and watercolour, and the parchment it is on. */
import {
  isSolid,
  MAP_W,
  SKY,
  Tile,
  type Place,
  type World,
  isRoom,
} from './generate.ts';
import { BAYER, context, hash, noise, Pen, rgb } from '../engine/pix.ts';
import type { Region } from './types.ts';

const INK = '#4a2a1c';
const FAINT = '#a8814f';
/** Pixels per tile. */
const S = 4;
/** Rows of sky over the ground. */
const OVER = 6;

const wash = (hex: string, by: number) => {
  const paper = [238, 214, 160];
  return `rgb(${rgb(hex).map((v, i) => Math.round(v * by + paper[i] * (1 - by)))})`;
};

export interface Chart {
  world: World;
  rows: number;
  /** Whether a tile outside of the rooms has been seen. */
  known(x: number, y: number): boolean;
  seen(id: string): boolean;
  region(id: string): Region;
  machines: readonly { x: number; y: number; region: Region }[];
  tile: number;
}

/** Draws the cave. Whatever is not drawn on shows the parchment. */
export function drawChart(canvas: HTMLCanvasElement, chart: Chart) {
  const { world, rows, known, seen, region } = chart;
  canvas.width = MAP_W * S;
  canvas.height = rows * S;
  const pen = new Pen(context(canvas));
  const top = SKY - OVER;
  const placeAt = (x: number, y: number): Place | undefined => {
    const part = world.owner[y * MAP_W + x];
    return part ? world.places[world.parts[part - 1].place] : undefined;
  };
  const shown = (x: number, y: number) => {
    if (y < SKY) return false;
    const place = placeAt(x, y);
    return place ? seen(place.id) : known(x, y);
  };
  /** Something that has been seen and can be walked through. */
  const open = (x: number, y: number) =>
    x >= 0 &&
    y >= SKY &&
    x < MAP_W &&
    y < top + rows &&
    !isSolid(world.tiles[y * MAP_W + x]) &&
    shown(x, y);

  // Rooms that nobody has been to, in pencil.
  for (const place of world.places) {
    if (!isRoom(place) || seen(place.id)) continue;
    const [x, y] = [place.x * S, (place.y - top) * S];
    const [w, h] = [place.w * S, place.h * S];
    for (let i = 0; i < w; i += 7) {
      pen.rect(x + i, y + (hash(i, y) > 0.5 ? 1 : 0), 4, 1, FAINT);
      pen.rect(x + i, y + h - (hash(i, x) > 0.5 ? 1 : 0), 4, 1, FAINT);
    }
    for (let i = 0; i < h; i += 7) {
      pen.rect(x + (hash(i, y) > 0.5 ? 1 : 0), y + i, 1, 4, FAINT);
      pen.rect(x + w - (hash(i, x) > 0.5 ? 1 : 0), y + i, 1, 4, FAINT);
    }
  }

  // Watercolour in everything that is open.
  const washes = new Map<string, string[]>();
  for (let y = SKY; y < top + rows; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (!open(x, y)) continue;
      const id = placeAt(x, y)?.id ?? '';
      let tones = washes.get(id);
      if (!tones) {
        const color = id ? region(id).cloth[0] : '#fff6d8';
        tones = (id ? [0.3, 0.36, 0.42] : [0.55, 0.65, 0.75]).map((by) =>
          wash(color, by)
        );
        washes.set(id, tones);
      }
      const n = noise(x / 5, y / 5, 7) * 2.4 + hash(x, y, 2) * 0.6;
      pen.rect(x * S, (y - top) * S, S, S, tones[Math.min(2, Math.floor(n))]);
    }

  // Walls: a line with a shaky hand, and strokes that go into the rock.
  const sides = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const;
  for (let y = SKY; y < top + rows; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (!open(x, y)) continue;
      const [px, py] = [x * S, (y - top) * S];
      for (const [dx, dy] of sides) {
        const [nx, ny] = [x + dx, y + dy];
        if (open(nx, ny) || nx < 0 || nx >= MAP_W || ny < SKY) continue;
        // On to more that has not been seen: the line just stops there.
        if (!isSolid(world.tiles[ny * MAP_W + nx])) continue;
        const wobble = hash(x, y, dx + dy * 2) > 0.72 ? 1 : 0;
        if (dy)
          pen.rect(px, py + (dy < 0 ? -1 - wobble : S - 1 + wobble), S, 2, INK);
        else
          pen.rect(px + (dx < 0 ? -1 - wobble : S - 1 + wobble), py, 2, S, INK);
        const far = 2 + Math.floor(hash(x, y, 9 + dx) * 4);
        if (hash(x, y, 5 + dy * 3 + dx) > 0.35)
          for (let i = 0; i < far; i++)
            pen.rect(
              dy ? px + 1 + (i >> 1) : dx < 0 ? px - 3 - i : px + S + 2 + i,
              dy ? (dy < 0 ? py - 4 - i : py + S + 2 + i) : py + 1 + (i >> 1),
              1,
              1,
              FAINT
            );
      }
      const tile = world.tiles[y * MAP_W + x];
      if (tile === Tile.ledge) pen.rect(px, py, S, 1, INK);
      else if (tile === Tile.ladder) {
        pen.rect(px, py, 1, S, INK);
        pen.rect(px + S - 1, py, 1, S, INK);
        pen.rect(px + 1, py + 1, S - 2, 1, '#8a5a34');
      } else if (tile === Tile.spikes) {
        pen.rect(px, py + 3, S, 1, INK);
        pen.rect(px + 1, py + 1, 1, 2, INK);
      } else if (tile === Tile.liquid) {
        pen.rect(px, py + 1, S, S - 1, '#e0885a');
        pen.rect(px + ((x * 2) % S), py + 1, 2, 1, '#a83a24');
      }
    }
  for (const run of world.runs)
    if (seen(run.region))
      for (let i = 0; i < run.length * S; i += 4)
        pen.rect(run.x * S + i, (run.y - top) * S, 2, 1, INK);

  // Above ground: a line of grass, hills, trees and the camp.
  const ground = OVER * S;
  for (let x = 0; x < canvas.width; x++) {
    const hill = Math.round(
      Math.sin(x / 47) * 4 + Math.sin(x / 19 + 2) * 2 + 9
    );
    pen.rect(x, ground - hill, 1, 1, FAINT);
    if (hash(x, 3) > 0.94) pen.rect(x, ground - hill + 2, 1, 2, FAINT);
    const bump = hash(x >> 2, 1) > 0.6 ? 1 : 0;
    pen.rect(x, ground - 1 - bump, 1, 2, INK);
    if (hash(x, 8) > 0.55) pen.rect(x, ground - 3 - bump, 1, 2, '#6a8a3c');
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.round(20 + i * 37 + hash(i, 4) * 18);
    if (Math.abs(x / S - world.entrance) < 22) continue;
    const h = 7 + Math.floor(hash(i, 6) * 4);
    for (let y = 0; y < h; y++) {
      const half = Math.floor((y % 4) / 1.4) + (y > 3 ? 1 : 0) + 1;
      pen.rect(x - half, ground - h - 4 + y, half * 2 + 1, 1, INK);
      if (half > 1)
        pen.rect(x - half + 1, ground - h - 4 + y, half * 2 - 1, 1, '#a8b46a');
    }
    pen.rect(x, ground - 4, 1, 3, INK);
  }

  // A flag in the colours of the room at every machine.
  // A skull where a boss is.
  for (const place of world.places) {
    if (!place.den || !seen(place.id)) continue;
    const [mx, my] = [place.machine * S, (place.floor - top) * S - 9];
    pen.round(mx - 7, my - 9, 14, 12, 5, INK);
    pen.rect(mx - 4, my + 2, 8, 5, INK);
    pen.round(mx - 6, my - 8, 12, 10, 4, '#fff4dc');
    pen.rect(mx - 3, my + 2, 6, 4, '#fff4dc');
    for (const at of [-4, 1]) pen.rect(mx + at, my - 4, 3, 4, INK);
    for (const at of [-1, 1]) pen.rect(mx + at, my + 3, 1, 3, INK);
  }
  for (const { x, y, region: at } of chart.machines) {
    if (!seen(at.id)) continue;
    const mx = Math.round((x / chart.tile) * S);
    const my = Math.round((y / chart.tile - top) * S);
    pen.rect(mx, my - 19, 2, 19, INK);
    for (let i = 0; i < 9; i++) {
      const cut = i > 6 ? 9 - i : 3;
      const wave = Math.round(Math.sin(i / 2.2));
      pen.rect(mx + 2 + i, my - 20 + wave, 1, 9, INK);
      pen.rect(mx + 2 + i, my - 19 + wave, 1, 7, at.cloth[0]);
      if (cut < 3)
        pen.rect(mx + 2 + i, my - 16 + wave - (i - 6), 1, (i - 6) * 2, INK);
      pen.rect(mx + 2 + i, my - 19 + wave, 1, 1, at.cloth[1]);
    }
    pen.rect(mx - 2, my - 1, 6, 1, INK);
  }
}

/** How far the paper reaches in from the edge there. */
const tear = (n: number, seed: number) =>
  3 + noise(n / 9, seed, 3) * 5 + hash(n, seed, 4) * 1.6;

/**
 * A sheet of old parchment, `w` by `h`: torn at the sides, folded in the past
 * and stained. `mask` gets the part of it that can be drawn on.
 */
export function drawParchment(
  canvas: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  w: number,
  h: number
) {
  for (const each of [canvas, mask]) {
    each.width = w;
    each.height = h;
  }
  const g = context(canvas);
  const inkable = context(mask);
  const picture = g.createImageData(w, h);
  const area = inkable.createImageData(w, h);
  const tones = [
    '#7a4e28',
    '#a87842',
    '#c89a5c',
    '#dcb678',
    '#e6c68c',
    '#eed6a0',
    '#f4e0b0',
  ].map(rgb);
  const left = Array.from({ length: h }, (_, y) => tear(y, 1));
  const right = Array.from({ length: h }, (_, y) => tear(y, 2));
  const up = Array.from({ length: w }, (_, x) => tear(x, 5) - 2);
  const low = Array.from({ length: w }, (_, x) => tear(x, 6) - 2);
  const stains = Array.from({ length: 4 }, (_, i) => ({
    x: hash(i, 21) * w,
    y: hash(i, 22) * h,
    r: 16 + hash(i, 23) * 22,
  }));
  const folds = [w / 3, (w * 2) / 3].map(Math.round);
  const across = Math.round(h / 2);
  const narrow = w < 300;
  const rose = narrow ? { x: w - 36, y: h - 104 } : { x: w - 44, y: 56 };
  /** Kept free for the title, the compass and the places at the bottom. */
  const free = [
    { x: 0, y: 0, w: narrow ? w : 124, h: 34 },
    { x: 0, y: h - (narrow ? 62 : 38), w, h: 62 },
    { x: rose.x - 22, y: rose.y - 36, w: 60, h: 58 },
  ];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const edge = Math.min(
        x - left[y],
        w - 1 - x - right[y],
        y - up[x],
        h - 1 - y - low[x]
      );
      if (edge < 0) continue;
      const i = (y * w + x) * 4;
      const dots = BAYER[(y & 3) * 4 + (x & 3)];
      let tone =
        4.7 +
        (noise(x / 26, y / 26, 11) - 0.5) * 1.3 +
        (hash(x, y) - 0.5) * 0.7;
      tone -= Math.max(0, 1 - edge / 18) * 2.6;
      for (const { x: sx, y: sy, r } of stains) {
        const far = Math.hypot(x - sx, y - sy) / r;
        if (far < 1) tone -= far > 0.9 ? 0.7 : 0.25;
      }
      for (const fold of folds)
        if (Math.abs(x - fold) < 2) tone += x < fold ? -0.9 : 0.8;
      if (Math.abs(y - across) < 2) tone += y < across ? 0.7 : -0.9;
      const n =
        edge < 1 ? 0 : Math.max(1, Math.min(6, Math.floor(tone + dots)));
      picture.data.set([...tones[n], 255], i);
      // The ink fades out in dots towards the edge.
      let room = edge - 5;
      for (const { x: fx, y: fy, w: fw, h: fh } of free)
        room = Math.min(
          room,
          Math.max(fx - x, x - fx - fw, fy - y, y - fy - fh)
        );
      if (room / 12 > dots) area.data[i + 3] = 255;
    }
  g.putImageData(picture, 0, 0);
  inkable.putImageData(area, 0, 0);
  drawRose(new Pen(g), rose.x, rose.y);
}

function drawRose(p: Pen, x: number, y: number) {
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    p.rect(
      x + Math.cos(a) * 13,
      y + Math.sin(a) * 13,
      1,
      1,
      i % 4 ? FAINT : INK
    );
  }
  // Points of two halves, one of them filled.
  for (const [far, wide, off] of [
    [12, 3, Math.PI / 4],
    [19, 4, 0],
  ])
    for (let k = 0; k < 4; k++) {
      const a = off + (k * Math.PI) / 2;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      for (let t = 0; t < far; t += 0.5) {
        const half = wide * (1 - t / far);
        for (let s = -half; s <= half; s += 0.5)
          p.rect(
            x + cx * t - cy * s,
            y + cy * t + cx * s,
            1,
            1,
            s < 0 && Math.abs(s) < half - 0.6
              ? '#f4e0b0'
              : k === 3 && !off
                ? '#a8322a'
                : INK
          );
      }
    }
  p.text('N', x, y - 34, INK, { align: 'center' });
}
