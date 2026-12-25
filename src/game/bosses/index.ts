import type { Lair } from '../world/generate.ts';
import type { Boss, Ring } from './boss.ts';
import { Bug } from './bug.ts';
import { Conflict } from './conflict.ts';
import { Daemon } from './daemon.ts';
import { Leak } from './leak.ts';

export type { Arena, Boss } from './boss.ts';
export { Conflict };
export { drawRemains } from './remains.ts';

export const makeBoss = (id: Lair | 'core', ring: Ring): Boss =>
  id === 'bug'
    ? new Bug(ring)
    : id === 'leak'
      ? new Leak(ring)
      : id === 'daemon'
        ? new Daemon(ring)
        : new Conflict(ring);
