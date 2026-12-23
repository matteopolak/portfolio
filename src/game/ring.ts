/*
 * Lays the open card out as notes floating in a ring around the model: the
 * title above it, the links below, the rest down both sides. Falls back to one
 * scrolling column when the screen is too small or there is too much to say.
 */
export interface Space {
  /** The part of the stage nothing covers. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Circle in the middle to keep clear. */
  radius: number;
}

const GAP = 14;
const EDGE = 22;

/** Whether the notes fit in a ring; if not, they are left in a column. */
export function arrangeRing(
  card: HTMLElement,
  controls: HTMLElement,
  space: Space
) {
  const pieces = [...card.querySelectorAll<HTMLElement>('[data-piece]')];
  for (const piece of pieces) piece.removeAttribute('style');
  controls.removeAttribute('style');
  if (space.width < 880 || space.height < 480) {
    return false;
  }
  // Measured in the styles they will have.
  document.documentElement.classList.add('is-ring');

  const cx = space.left + space.width / 2;
  const cy = space.top + space.height / 2;
  const title = pieces.find(({ dataset }) => dataset.piece === 'title')!;
  const links = pieces.find(({ dataset }) => dataset.piece === 'links');
  const notes = pieces.filter((piece) => piece !== title && piece !== links);

  const set = (piece: HTMLElement, x: number, y: number, order: number) => {
    const { offsetWidth: w, offsetHeight: h } = piece;
    piece.style.left = `${Math.round(x)}px`;
    piece.style.top = `${Math.round(y)}px`;
    // Each flies out from the middle and then drifts at its own pace.
    piece.style.setProperty('--from-x', `${Math.round(cx - x - w / 2)}px`);
    piece.style.setProperty('--from-y', `${Math.round(cy - y - h / 2)}px`);
    piece.style.setProperty('--order', String(order));
  };

  const bottom = space.top + space.height - EDGE;
  const controlsTop = bottom - controls.offsetHeight;
  controls.style.left = `${Math.round(cx - controls.offsetWidth / 2)}px`;
  controls.style.top = `${Math.round(controlsTop)}px`;

  const attempt = (width: number, size: number) => {
    for (const note of notes) {
      note.style.maxWidth = `${width}px`;
      note.style.fontSize = `${size}rem`;
    }
    const heights = notes.map(({ offsetHeight }) => offsetHeight + GAP);
    const total = heights.reduce((a, b) => a + b, 0);
    // Fill the left side to half the height, then the right.
    let split = 0;
    let sum = 0;
    while (split < notes.length && sum + heights[split] / 2 <= total / 2)
      sum += heights[split++];
    if (notes.length > 1)
      split = Math.min(Math.max(split, 1), notes.length - 1);
    const sides = [
      { from: 0, to: split, sign: -1 },
      { from: split, to: notes.length, sign: 1 },
    ];
    const room = space.height - EDGE * 2;
    const fits = sides.every(
      ({ from, to }) =>
        heights.slice(from, to).reduce((a, b) => a + b, 0) - GAP <= room
    );
    return { fits, heights, sides };
  };

  const widest = space.width / 2 - space.radius - EDGE - 16;
  const width = Math.min(Math.max(widest, 240), 372);
  let result = attempt(width, 0.95);
  if (!result.fits) result = attempt(Math.min(widest, 430), 0.87);
  if (!result.fits || widest < 240) {
    for (const piece of pieces) piece.removeAttribute('style');
    controls.removeAttribute('style');
    return false;
  }

  const actual = Math.max(0, ...notes.map(({ offsetWidth }) => offsetWidth));
  const inner = Math.min(space.radius + 26, space.width / 2 - actual - EDGE);
  title.style.maxWidth = `${Math.round(inner * 2 - GAP)}px`;
  set(title, cx - title.offsetWidth / 2, space.top + EDGE, 0);
  if (links) {
    links.style.maxWidth = `${Math.round(inner * 2 - GAP)}px`;
    set(
      links,
      cx - links.offsetWidth / 2,
      controlsTop - links.offsetHeight - 10,
      notes.length + 1
    );
  }

  for (const { from, to, sign } of result.sides) {
    const height =
      result.heights.slice(from, to).reduce((a, b) => a + b, 0) - GAP;
    let y = cy - height / 2;
    for (let i = from; i < to; i++) {
      const h = result.heights[i] - GAP;
      const off = Math.min(Math.abs(y + h / 2 - cy) / (space.height / 2), 1);
      // The further from the middle, the closer in: the sides of a circle.
      const reach = Math.min(
        inner + 46 * (1 - off * off),
        space.width / 2 - actual - EDGE
      );
      set(
        notes[i],
        sign < 0 ? cx - reach - notes[i].offsetWidth : cx + reach,
        y,
        i + 1
      );
      y += h + GAP;
    }
  }
  return true;
}
