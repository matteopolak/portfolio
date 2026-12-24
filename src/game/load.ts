/*
 * The rest of the game, in parts that arrive on their own, so that there is
 * something to show for it on a slow connection.
 */

const parts = [
  () => import('./machines/machinery.ts'),
  () => import('./machines/halls.ts'),
  () => import('./cast/escape.ts'),
  () => import('./games/party.ts'),
  () => import('./games/shifts.ts'),
];

/** Tells how much of it is here, from 0 to 1, whenever a part has arrived. */
export async function loadGame(progress: (share: number) => void) {
  let here = 0;
  const count = <M>(part: M) => {
    progress(++here / (parts.length + 1));
    return part;
  };
  const [{ Game }] = await Promise.all([
    import('./game.ts').then(count),
    ...parts.map((load) => load().then(count)),
  ]);
  return Game;
}
