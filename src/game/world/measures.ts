/* Sizes and times that several parts of the game share. */
import { type PetKind } from '../cast/pets.ts';
import { lairs, SKY, type Lair } from './generate.ts';
import { T } from '../engine/pix.ts';

/** What each animal is good for, as a thank you. */
export const friends: Record<PetKind, string> = {
  dog: 'A friend! It digs up commits for you',
  cat: 'A friend! It pounces on creatures',
  rabbit: 'A friend! It hops along',
  duck: 'A friend! It listens to your bugs',
};
/** On his feet again. */
/** Ticks to walk into a door, and for the view to close or open. */
export const INTO = 26;
export const SHUT = 18;
export const still = {
  roll: 0,
  spin: 0,
  dive: '' as const,
  hang: 0,
  wall: 0,
  kick: 0,
  land: 0,
  duck: false,
};
export const HALF = 4;
export const TALL = 14;
export const isLair = (kind: string): kind is Lair =>
  lairs.some((lair) => lair === kind);
export const GROUND = SKY * T;
export const CAN_JUMP = 6;
