import { gameProps } from '../lib/game-page';

/** For the game on the other pages (src/game/anywhere.ts). */
export const GET = async () => Response.json(await gameProps());
