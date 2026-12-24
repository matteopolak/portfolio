/** Which way a key moves in a menu: the arrows, WASD and vim's hjkl. */
const ways: Record<string, readonly [number, number]> = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  h: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  l: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  k: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
  j: [0, 1],
};

export const direction = (event: KeyboardEvent) =>
  event.ctrlKey || event.metaKey || event.altKey
    ? undefined
    : ways[event.key.toLowerCase()];
