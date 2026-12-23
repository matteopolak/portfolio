/*
 * Four levels of detail. The game times a few real frames before it is shown,
 * starts at the level that machine can hold and steps down if it struggles.
 */
import type { WebGLRenderer } from 'three';

export interface Quality {
  /** Upper limit for the pixel ratio. */
  ratio: number;
  /** Shadow map size; 0 turns shadows off. */
  shadow: number;
  /** Reflections in the sea, as a share of the screen's resolution; 0 is sky only. */
  mirror: number;
  /** Octaves of waves. */
  waves: number;
  /** Share of the trees, bushes and rocks. */
  plants: number;
  /** Edge length of the bricks the plane breaks into: smaller means more. */
  brick: number;
  gulls: number;
}

export const levels: readonly Quality[] = [
  {
    ratio: 1,
    shadow: 0,
    mirror: 0,
    waves: 3,
    plants: 0.45,
    brick: 0.34,
    gulls: 10,
  },
  {
    ratio: 1.5,
    shadow: 1024,
    mirror: 0,
    waves: 4,
    plants: 0.75,
    brick: 0.26,
    gulls: 18,
  },
  {
    ratio: 2,
    shadow: 2048,
    mirror: 0.5,
    waves: 5,
    plants: 1,
    brick: 0.21,
    gulls: 30,
  },
  {
    ratio: 2,
    shadow: 4096,
    mirror: 0.8,
    waves: 6,
    plants: 1,
    brick: 0.17,
    gulls: 42,
  },
];

/** Milliseconds for one finished frame; reading a pixel waits for the GPU. */
export function timeFrame(renderer: WebGLRenderer, draw: () => void) {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  const finish = () =>
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  // The first frame compiles shaders and uploads the models.
  draw();
  finish();
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    draw();
    finish();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

/** The level for a machine that needs `ms` per frame at level 2. */
export const levelFor = (ms: number, touch: boolean) => {
  const level = ms < 5 ? 3 : ms < 11 ? 2 : ms < 24 ? 1 : 0;
  // Phones throttle when they get warm, so leave them some room.
  return touch ? Math.min(level, 2) : level;
};
