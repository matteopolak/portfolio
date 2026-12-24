/*
 * Tunes for the jukebox and its game, all long out of copyright. Written as
 * `note length` in eighths; a note is a letter, an optional # and an octave,
 * and `-` is a rest.
 */
export interface Song {
  title: string;
  by: string;
  /** Eighths a minute. */
  speed: number;
  lead: string;
  /** One low note for every four eighths, repeated as long as needed. */
  bass: string;
}

export const songs: readonly Song[] = [
  {
    title: 'Ode to Joy',
    by: 'Beethoven',
    speed: 264,
    lead: 'E5 2 E5 2 F5 2 G5 2 G5 2 F5 2 E5 2 D5 2 C5 2 C5 2 D5 2 E5 2 E5 3 D5 1 D5 4 E5 2 E5 2 F5 2 G5 2 G5 2 F5 2 E5 2 D5 2 C5 2 C5 2 D5 2 E5 2 D5 3 C5 1 C5 4 D5 2 D5 2 E5 2 C5 2 D5 2 E5 1 F5 1 E5 2 C5 2 D5 2 E5 1 F5 1 E5 2 D5 2 C5 2 D5 2 G4 4 E5 2 E5 2 F5 2 G5 2 G5 2 F5 2 E5 2 D5 2 C5 2 C5 2 D5 2 E5 2 D5 3 C5 1 C5 4',
    bass: 'C3 C3 G2 G2 C3 C3 G2 G2 C3 C3 G2 G2 C3 C3 G2 C3 G2 C3 G2 C3 G2 C3 G2 G2 C3 C3 G2 G2 C3 C3 G2 C3',
  },
  {
    title: 'In the Hall of the Mountain King',
    by: 'Grieg',
    speed: 320,
    lead: 'A4 1 B4 1 C5 1 D5 1 E5 1 C5 1 E5 2 D#5 1 B4 1 D#5 2 D5 1 A#4 1 D5 2 A4 1 B4 1 C5 1 D5 1 E5 1 C5 1 E5 1 A5 1 G5 1 E5 1 C5 1 E5 1 G5 4 A4 1 B4 1 C5 1 D5 1 E5 1 C5 1 E5 2 D#5 1 B4 1 D#5 2 D5 1 A#4 1 D5 2 A4 1 B4 1 C5 1 D5 1 E5 1 C5 1 E5 1 A5 1 G5 1 E5 1 C5 1 E5 1 A5 4 E5 1 F#5 1 G#5 1 A5 1 B5 1 G#5 1 B5 2 C6 1 G#5 1 C6 2 B5 1 G#5 1 B5 2 E5 1 F#5 1 G#5 1 A5 1 B5 1 G#5 1 B5 2 C6 1 G#5 1 C6 2 B5 4',
    bass: 'A2 E3 B2 A#2 A2 E3 C3 G2 A2 E3 B2 A#2 A2 E3 C3 A2 E3 B2 E3 B2 E3 B2 A2 E3',
  },
  {
    title: 'Korobeiniki',
    by: 'Russian folk song',
    speed: 290,
    lead: 'E5 2 B4 1 C5 1 D5 2 C5 1 B4 1 A4 2 A4 1 C5 1 E5 2 D5 1 C5 1 B4 3 C5 1 D5 2 E5 2 C5 2 A4 2 A4 4 - 1 D5 2 F5 1 A5 2 G5 1 F5 1 E5 3 C5 1 E5 2 D5 1 C5 1 B4 2 B4 1 C5 1 D5 2 E5 2 C5 2 A4 2 A4 4 E5 2 B4 1 C5 1 D5 2 C5 1 B4 1 A4 2 A4 1 C5 1 E5 2 D5 1 C5 1 B4 3 C5 1 D5 2 E5 2 C5 2 A4 2 A4 4',
    bass: 'E3 E3 A2 A2 G#2 E3 A2 A2 D3 D3 C3 C3 B2 E3 A2 A2 E3 E3 A2 A2 G#2 E3 A2 A2',
  },
  {
    title: 'Can-can',
    by: 'Offenbach',
    speed: 330,
    lead: 'C5 4 D5 1 F5 1 E5 1 D5 1 G5 2 G5 2 G5 1 A5 1 E5 1 F5 1 D5 2 D5 2 D5 1 F5 1 E5 1 D5 1 C5 1 C6 1 B5 1 A5 1 G5 1 F5 1 E5 1 D5 1 C5 4 D5 1 F5 1 E5 1 D5 1 G5 2 G5 2 G5 1 A5 1 E5 1 F5 1 D5 2 D5 2 D5 1 F5 1 E5 1 D5 1 C5 1 G5 1 D5 1 E5 1 C5 4 G5 2 G5 2 A5 1 G5 1 F5 1 E5 1 D5 2 D5 2 G5 1 F5 1 E5 1 D5 1 C5 1 E5 1 G5 1 E5 1 C5 4',
    bass: 'C3 G2 C3 C3 G2 G2 C3 G2 C3 G2 C3 C3 G2 G2 G2 C3 C3 F2 G2 G2 C3 C3',
  },
  {
    title: 'Für Elise',
    by: 'Beethoven',
    speed: 250,
    lead: 'E5 1 D#5 1 E5 1 D#5 1 E5 1 B4 1 D5 1 C5 1 A4 3 C4 1 E4 1 A4 1 B4 3 E4 1 G#4 1 B4 1 C5 3 E4 1 E5 1 D#5 1 E5 1 D#5 1 E5 1 B4 1 D5 1 C5 1 A4 3 C4 1 E4 1 A4 1 B4 3 E4 1 C5 1 B4 1 A4 4 B4 1 C5 1 D5 1 E5 3 G4 1 F5 1 E5 1 D5 3 F4 1 E5 1 D5 1 C5 3 E4 1 D5 1 C5 1 B4 4 E5 1 D#5 1 E5 1 D#5 1 E5 1 B4 1 D5 1 C5 1 A4 4',
    bass: 'E3 E3 A2 A2 E3 E3 A2 E3 E3 A2 A2 E3 A2 A2 C3 C3 G2 G2 A2 A2 E3 E3 E3 A2',
  },
  {
    title: 'Rondo alla Turca',
    by: 'Mozart',
    speed: 300,
    lead: 'B4 1 A4 1 G#4 1 A4 1 C5 3 - 1 D5 1 C5 1 B4 1 C5 1 E5 3 - 1 F5 1 E5 1 D#5 1 E5 1 B5 1 A5 1 G#5 1 A5 1 B5 1 A5 1 G#5 1 A5 1 C6 4 A5 2 C6 2 B5 2 A5 2 G5 2 A5 2 B5 2 A5 2 G5 2 A5 2 B5 2 A5 2 G5 2 F#5 2 E5 4 B4 1 A4 1 G#4 1 A4 1 C5 3 - 1 D5 1 C5 1 B4 1 C5 1 E5 3 - 1 F5 1 E5 1 D#5 1 E5 1 A5 4',
    bass: 'A2 A2 A2 C3 E3 E3 A2 A2 E3 E3 E3 E3 E3 B2 E3 E3 A2 A2 A2 C3 E3 A2',
  },
];
