import type { Lair } from '../generate.ts';
import type { Boss, Ring } from './boss.ts';
import { Bug } from './bug.ts';
import { Daemon } from './daemon.ts';
import { Leak } from './leak.ts';

export type { Arena, Boss } from './boss.ts';
export { Conflict } from './conflict.ts';

export const makeBoss = (id: Lair, ring: Ring): Boss =>
  id === 'bug'
    ? new Bug(ring)
    : id === 'leak'
      ? new Leak(ring)
      : new Daemon(ring);
