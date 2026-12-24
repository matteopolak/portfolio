/*
 * The rest of the game, in parts that arrive on their own, so that there is
 * something to show for it on a slow connection.
 */
import { loadExtras } from './extras.ts';

const parts = [
  () => import('./machinery.ts'),
  () => import('./halls.ts'),
  () => import('./escape.ts'),
  () => import('./party.ts'),
  () => import('./shifts.ts'),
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
  // The first pictures come first.
  setTimeout(() => void loadExtras(), 400);
  return Game;
}
