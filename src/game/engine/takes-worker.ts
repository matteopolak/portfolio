/* Makes the sounds beside the game, which would stutter otherwise. */
import { record } from './takes.ts';

const scope = self as unknown as {
  postMessage: (message: unknown, transfer: Transferable[]) => void;
  close: () => void;
};
for (const made of record()) scope.postMessage(made, [made.data.buffer]);
scope.close();
