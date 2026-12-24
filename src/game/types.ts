import type { Pen, Rgb } from './pix.ts';
import type { TextureName } from './textures.ts';

/** What the `X` tiles of a room turn into. */
export type Gimmick =
  /** A belt that carries whatever stands on it. */
  | 'conveyor'
  /** A platform that travels sideways. */
  | 'carrier'
  /** Columns that go up and down, each at its own pace. */
  | 'columns'
  /** Two sets of platforms that take turns, on the beat. */
  | 'beat'
  /** Stepping on the first one unrolls the rest, for a while. */
  | 'unroll'
  /** Solid ground with a light beam that switches on and off. */
  | 'laser'
  | 'bounce'
  /** Solid ground with jets of fire. */
  | 'flame'
  /** Only there while you look at it. */
  | 'cull'
  /** Falls apart when stood on, and grows back. */
  | 'crumble'
  /** Appears just before you need it. */
  | 'reveal'
  | 'ledge';

export type Medium = 'wood' | 'screen' | 'stencil' | 'neon' | 'paper' | 'stone';

export interface Sign {
  medium: Medium;
  lines: readonly string[];
}

export type FoeSprite =
  | 'bug'
  | 'bat'
  | 'ghost'
  | 'tomato'
  | 'slime'
  | 'spam'
  | 'imp'
  | 'fuse'
  | 'drone'
  | 'moth'
  | 'eye'
  | 'fish'
  | 'bull'
  | 'crab';

export type Fixture =
  | 'lamp'
  | 'bot'
  | 'limiter'
  | 'paint'
  | 'shield'
  | 'heart'
  | 'drill'
  | 'dash'
  | 'jets'
  | 'boomerang'
  | 'blaster'
  | 'bombs';

export interface MachineState {
  /** Seconds since the world started. */
  t: number;
  /** Seconds since the machine was last hit with the pickaxe, or a big number. */
  run: number;
  /** How often it has been run. */
  count: number;
  /** Seconds on the shared beat. */
  beat: number;
  /** The player's place relative to the machine, for things that look back. */
  dx: number;
  dy: number;
}

export interface Region {
  id: string;
  kind: 'job' | 'project' | 'win' | 'core' | 'hall' | 'lair' | 'cave';
  /** On the banner. */
  name: string;
  line: string;
  /** Walls of the cave: five steps from the gap to the lit edge. */
  rock: readonly string[];
  rockTexture: TextureName;
  /** Two colours for the top edge of the ground. */
  edge: readonly [string, string];
  back: readonly string[];
  backTexture: TextureName;
  /** Grass blades on the ground. */
  grass?: string;
  /** Square tiles: no wobble in the outline of the ground. */
  square?: boolean;
  /** What is left of colour in the dark. */
  dark: Rgb;
  /** Colour of the region's lamps and machine. */
  glow: string;
  /** Cloth of the banner, and its letters. */
  cloth: readonly [string, string];
  gimmick: Gimmick;
  /** Colours of the gimmick's platform: light, middle, dark. */
  platform: readonly [string, string, string];
  liquid?: 'lava' | 'water' | 'oil';
  gravity?: number;
  quakes?: boolean;
  /** Blocks can be picked up and put down. */
  build?: boolean;
  walk?: FoeSprite;
  fly?: FoeSprite;
  hop?: FoeSprite;
  /** Item on the pedestal, or the id of a hackathon win. */
  item?: Fixture;
  trophy?: string;
  signs: readonly Sign[];
  /** Scenery on the back wall, 640 by 256 pixels; `mx` is the machine's middle. */
  scene?: (pen: Pen, random: () => number, mx: number) => void;
  /** Drawn every frame with its bottom middle at the origin. */
  machine: (pen: Pen, state: MachineState) => void;
  /** What a run of the machine throws out: a word drawn in a colour. */
  output: { glyphs: readonly string[]; color: string };
}
