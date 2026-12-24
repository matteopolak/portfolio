/* What the painter of the cave and the page say to each other. */
import { MAP_W, SKY, type World } from './generate.ts';
import { T, type Rgb } from '../engine/pix.ts';
import type { TextureName } from './textures.ts';
import type { Region } from './types.ts';

/** The cave is painted in pieces of this size. The first row is the sky. */
export const CHUNK_W = 320;
export const CHUNK_H = 256;
export const TOP = SKY * T;
/** Chunks next to each other. */
export const WIDE = MAP_W / (CHUNK_W / T);
export const keyOf = (cx: number, cy: number) => cy * 64 + cx;
/** What the painter has to know of a region. */
export interface Paints {
  id: string;
  /** False while the page has not loaded what it is like. */
  known: boolean;
  cave: boolean;
  rock: readonly Rgb[];
  back: readonly Rgb[];
  edge: readonly [Rgb, Rgb];
  grass?: Rgb;
  square: boolean;
  platform: Region['platform'];
  rockTexture: TextureName;
  backTexture: TextureName;
  ox: number;
  oy: number;
}

type Picture = CanvasImageSource;
/** To the painter. */
export type Order =
  | {
      type: 'world';
      tiles: Uint8Array;
      owner: World['owner'];
      /** The caves, all parts of the rooms, and the soil on top. */
      looks: Paints[];
    }
  /** All of them again, now that more is known. */
  | { type: 'looks'; looks: Paints[] }
  /** What to paint next: all around this point. `stay` is still on view. */
  | { type: 'view'; x: number; y: number; stay?: { x: number; y: number } }
  /** Tiles that have changed, and what they are now. */
  | { type: 'dug'; x: number; y: number; w: number; h: number; to: Uint8Array }
  | { type: 'reset'; at: Int32Array; to: Uint8Array }
  /** Chunks that something will fly past. */
  | { type: 'rough'; keys: number[] }
  /** A back wall that only the page can paint. */
  | { type: 'scene'; id: string; data: Uint8ClampedArray };
/** From the painter. */
export type Delivery =
  | { type: 'chunk'; key: number; back?: Picture; front: Picture }
  | { type: 'rough'; key: number; back: Picture; front: Picture }
  | { type: 'drop'; key: number }
  | { type: 'need'; id: string }
  | { type: 'show'; id: string; picture: Picture };
