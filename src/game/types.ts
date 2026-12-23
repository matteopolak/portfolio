/** What the page hands to the game for each thing in the sky (built in items.ts). */
export type ItemKind =
  | 'job'
  | 'project'
  | 'win'
  | 'skills'
  | 'education'
  | 'opensource'
  | 'blog'
  | 'contact';

export interface GameItem {
  /** Also the card's element id and the URL hash. */
  id: string;
  kind: ItemKind;
  /** Gate code shown on the board and in the world, e.g. `A2`. */
  gate: string;
  label: string;
  /** Balloon colours: main and second gore. */
  colors: [string, string];
  /** Logo printed on the balloon (jobs). */
  logo?: string;
  /** Words printed on the balloons of a bunch (skills). */
  words?: string[];
}
