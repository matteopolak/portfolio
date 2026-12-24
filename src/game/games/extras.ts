/*
 * The minigames and the bosses. Nobody needs them in the first seconds, so
 * they come once the cave runs. Until then a machine has no game yet, and a
 * lair waits for whoever lives there.
 */
import type { Rules } from './play.ts';

interface Extras {
  plays: Record<string, Rules>;
  winPlays: Record<string, Rules>;
  bosses?: typeof import('../bosses/index.ts');
}
export const extras: Extras = { plays: {}, winPlays: {} };

let loading: Promise<void> | undefined;
export const loadExtras = () =>
  (loading ??= Promise.all([
    import('./plays-b.ts'),
    import('./plays-wins.ts'),
    import('../bosses/index.ts'),
  ]).then(
    ([{ plays }, { winPlays }, bosses]) =>
      void Object.assign(extras, { plays, winPlays, bosses }),
    () => {
      // Lost the connection: the next one to ask tries again.
      setTimeout(() => (loading = undefined), 4000);
    }
  ));
