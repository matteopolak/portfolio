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
  label: string;
  /** Balloon colours: main and second gore. */
  colors: [string, string];
  /** Logo printed on the balloon (jobs). */
  logo?: string;
  /** Under the name when it pops. */
  subtitle: string;
  /** One short line per ring of its trail; `*word*` stands out. */
  lines: string[];
  /** Not in the sky: shown only when picked from the list. */
  unlisted?: boolean;
}

/** `live` follows the visitor's own clock. */
export type SkySetting = 'live' | 'day' | 'night';
