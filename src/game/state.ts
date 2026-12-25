/* What the game remembers, and the kinds of things there are in the cave. */
import {
  MAP_H,
  MAP_W,
  type HallKind,
  type Lair,
  type Place,
} from './world/generate.ts';
import type { Sprite } from './engine/pix.ts';
import type { Fixture, Region, Sign } from './world/types.ts';

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'run'
  /** The button on touch screens: a dash in the air, a roll on the ground. */
  | 'dodge'
  | 'dig'
  | 'use'
  | 'read'
  /** Uses the tool in his hand, or takes the next one. */
  | 'throw'
  | 'switch';

export interface Save {
  commits: number;
  items: Fixture[];
  /** Regions that have been entered, and whose machine has been run. */
  seen: string[];
  run: string[];
  trophies: string[];
  /** Regions whose game has been won. */
  won: string[];
  merged: boolean;
  /** Which of the big ones have been beaten. */
  beaten: string[];
  /** Animals that follow him, and the tool in his hand. */
  pets: string[];
  tool?: string;
  /** What he has been told he can pay for. */
  told: string[];
  /** Which cave it is, and what has been seen of it, for the map. */
  seed: number;
  known: string;
  /** Which way of digging caves it came from. */
  layout: number;
}
/** One more whenever a seed gives another cave than before. */
export const LAYOUT = 2;

export interface Events {
  save(save: Save): void;
  /** Opens the log book, at an entry if there is one. */
  log(entry?: string): void;
  map(): void;
  /** A minigame opens or closes. */
  play?(on: boolean): void;
  /** After every picture, for what the page itself shows over it. */
  drawn?(): void;
  /** How many pixels of the page one of the art is, after a pinch. */
  zoomed?(size: number): void;
}

export const newSave = (): Save => ({
  commits: 0,
  items: [],
  seen: [],
  run: [],
  trophies: [],
  won: [],
  merged: false,
  beaten: [],
  pets: [],
  seed: Math.floor(Math.random() * 1e6),
  known: '',
  layout: LAYOUT,
  told: [],
});

export const trophyIds = [
  'guard-uottahack-8',
  'uottatype-uottahack-7',
  'mound-hack-the-hill-2',
  'wonderbyte-alicehacks',
  'moonqwake-space-apps',
  'localeyes-maphacks-2',
  'datadefender-all-in',
  'hackthefeed-hack-the-hill',
];
export const trophyNames: Record<string, string> = {
  'guard-uottahack-8': 'Guard, uOttaHack 8',
  'uottatype-uottahack-7': 'uOttaType, uOttaHack 7',
  'mound-hack-the-hill-2': 'Mound, Hack the Hill 2',
  'wonderbyte-alicehacks': 'Wonderbyte, AliceHacks',
  'moonqwake-space-apps': '1st place, NASA Space Apps',
  'localeyes-maphacks-2': 'LocalEyes, MapHacks 2',
  'datadefender-all-in': 'DataDefender, All IN',
  'hackthefeed-hack-the-hill': 'HackTheFeed, Hack the Hill',
};
/** Smaller public repositories, left in the walls. */
export const fossils = [
  'tcd',
  'typetui',
  'iterum',
  'creditcard',
  'zod-to-cli',
  'matchmaker',
  'axum-template',
  'hth3',
  'log4j-ts',
];

/** The map is uncovered in squares of two by two tiles. */
export const MW = MAP_W / 2;
export const MH = Math.ceil(MAP_H / 2);
export const pack = (bits: Uint8Array) => btoa(String.fromCharCode(...bits));
export function unpack(text: string) {
  const bits = new Uint8Array(Math.ceil((MW * MH) / 8));
  try {
    const raw = atob(text);
    // Shorter in a save from before there were lairs.
    if (raw.length <= bits.length)
      for (let i = 0; i < raw.length; i++) bits[i] = raw.charCodeAt(i);
  } catch {
    // Starts with nothing uncovered.
  }
  return bits;
}

export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  text?: string;
  /** Worth picking up. */
  value: number;
  /** Falls through the ground. */
  ghost: boolean;
  hurts?: boolean;
  /** A heart. */
  heals?: boolean;
}

export interface Prop {
  kind: 'commit' | 'chest' | 'item' | 'trophy' | 'fossil' | 'lamp';
  x: number;
  y: number;
  region: Region;
  what?: string;
  done: boolean;
}

/** What the map shows of one room. */
export interface Room {
  id: string;
  name: string;
  /** Its box, as shares of the map. */
  x: number;
  y: number;
  w: number;
  h: number;
  seen: boolean;
  run: boolean;
  here: boolean;
}

export interface Shrine {
  kind: HallKind | Lair;
  x: number;
  y: number;
  /** The one inside the hall. */
  out: boolean;
  near: number;
  turn: number;
}

export interface Wall {
  sprite: Sprite;
  x: number;
  y: number;
  medium: Sign['medium'];
  /** What it hangs from the roof by. */
  ropes: { x: number; y: number; h: number }[];
}

export interface Machine {
  place: Place;
  region: Region;
  x: number;
  y: number;
  since: number;
  count: number;
  cooldown: number;
  /** Middle of the teleporter. */
  pad: number;
}
