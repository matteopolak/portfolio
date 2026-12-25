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

export async function loadGame() {
  const [{ Game }] = await Promise.all([
    import('./game.ts'),
    ...parts.map((load) => load()),
  ]);
  return Game;
}
