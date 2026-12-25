/* How the monster of quasi looks right now, for whoever draws it next. */
import type { QuasiLook } from './art-b.ts';

export type Face = Required<Omit<QuasiLook, 'look'>> & { x: number; y: number };
/** As it was last seen in its room and in its game, to go on from there. */
export const seen: {
  room: Face;
  game: Face;
  /** What is left of its food, whether the sack is there, how it snores. */
  heap: number;
  sack: boolean;
  snore: number;
} = {
  room: { x: 0, y: 0, lids: 1, jaw: 0, mood: 0, ears: 0, t: 0 },
  game: { x: 0, y: 0, lids: 0, jaw: 0, mood: 0, ears: 0, t: 0 },
  heap: 5,
  sack: true,
  snore: 1,
};
