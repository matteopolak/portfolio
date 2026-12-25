/* What all ways from a room to its game have in common. */
import type { Pen } from '../engine/pix.ts';

export interface Put {
  /** Moved by that much. */
  x?: number;
  y?: number;
  turn?: number;
  /** Stretched around its middle. */
  wide?: number;
  high?: number;
}
export type Cut = (
  x: number,
  y: number,
  w: number,
  h: number,
  put?: Put
) => void;
export interface Scene {
  p: Pen;
  /** What was there and what comes, in pieces. */
  old: Cut;
  young: Cut;
  u: number;
  again: boolean;
  glow: string;
}
export type Way = (scene: Scene) => void;

/** All of it: (0, 0) is the middle of the floor. */
export const [L, T, W, H] = [-176, -240, 352, 240];
/** Where most of a game is. */
export const HEART = -72;

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** How far `u` is on its way from `a` to `b`. */
export const part = (u: number, a: number, b: number) =>
  clamp((u - a) / (b - a));
/** 0 at both ends and 1 in the middle. */
export const hump = (u: number) => Math.sin(clamp(u) * Math.PI);
/** Lands, and jumps up a little twice. */
export const drop = (u: number) => {
  const v = clamp(u);
  if (v < 0.6) return (v / 0.6) ** 2;
  if (v < 0.86) return 1 - hump((v - 0.6) / 0.26) * 0.09;
  return 1 - hump((v - 0.86) / 0.14) * 0.025;
};
/** Goes past it and comes back. */
export const back = (u: number) => {
  const v = clamp(u) - 1;
  return 1 + 2.4 * v ** 3 + 1.4 * v ** 2;
};
