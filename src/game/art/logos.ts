/* The companies' own logos (public/logos), pixel by pixel. */
import { figure, K } from '../engine/parts.ts';
import { makeSprite, type Pen } from '../engine/pix.ts';

const square = (a: string, b: string) => a.repeat(6) + '.' + b.repeat(6);
/** Four plain squares: an outline would leave holes at its corners. */
const windows = () =>
  makeSprite(
    [
      ...Array<string>(6).fill(square('r', 'g')),
      '.'.repeat(13),
      ...Array<string>(6).fill(square('b', 'y')),
    ],
    { r: '#f35325', g: '#81bc06', b: '#05a6f0', y: '#ffba08' },
    null
  );
/** Dark red, so it gets a light line around it. */
const outlined = (rows: string[], inks: Record<string, string>) => {
  let sprite: HTMLCanvasElement | undefined;
  return () => (sprite ??= makeSprite(rows, inks, '#fff4dc'));
};
let made: HTMLCanvasElement | undefined;
export const logos: Record<string, () => HTMLCanvasElement> = {
  'mai-swe': () => (made ??= windows()),
  'shopify-swe': figure(
    [
      '......aaa.......',
      '.....a..aaa.....',
      '....a..a..a.....',
      '....a..a..ab....',
      '..aaaaaaaaabbb..',
      '.aaaaaaaaaabbb..',
      '.aaaawwwwaabbb..',
      '.aaawwwwwaabbb..',
      '.aaawwaaaaabbbb.',
      '.aaawwwaaaabbbb.',
      '.aaaawwwwaabbbb.',
      'aaaaaawwwaabbbb.',
      'aaawaaawwaabbbb.',
      'aaawwwwwwaabbbb.',
      'aaaawwwwaaabbbbb',
      'aaaaaaaaaaabbbbb',
      '.aaaaaaaaaabbbb.',
      '......aaaaabb...',
    ],
    { a: '#95bf47', b: '#5e8e3e', w: '#ffffff' }
  ),
  'solace-swe': figure(
    [
      '......ggggg......',
      '....ggggggggg....',
      '...ggggggggggg...',
      '..ggggwwwwggggg..',
      '.ggggwwggwwggggg.',
      '.gggwwggggwggggg.',
      'ggggwwwggggggggggg'.slice(0, 17),
      'gggggwwwwwggggggg',
      'gggggggwwwwgggggg',
      'gggggggggwwwggggg',
      'ggggwggggwwwgwwgg',
      '.gggwwgggwwgwwwwg'.slice(0, 16) + '.',
      '.ggggwwwwwgggwwg.',
      '..ggggggggggggg..',
      '...ggggggggggg...',
      '....ggggggggg....',
      '......ggggg......',
    ],
    { g: '#3dba91', w: '#ffffff' }
  ),
  'ciena-swe': outlined(
    [
      '....rrrrrrr',
      '..rrrrrrrrr',
      '.rrrrrrrrrr',
      '.rrrrr....r',
      'rrrrr......',
      'rrrr.......',
      'rrrr.......',
      'rrrr.......',
      'rrrr.......',
      'rrrrr......',
      '.rrrrr....r',
      '.rrrrrrrrrr',
      '..rrrrrrrrr',
      '....rrrrrrr',
    ],
    { r: '#dc0000' }
  ),
};

/** With its middle at (x, y). The plain squares stand on something dark. */
export function drawLogo(
  p: Pen,
  logo: HTMLCanvasElement,
  x: number,
  y: number
) {
  const left = p.snap(x - logo.width / 2);
  const top = p.snap(y - logo.height / 2);
  if (logo === made)
    p.round(left - 1, top - 1, logo.width + 2, logo.height + 2, 1, K);
  p.g.drawImage(logo, left, top);
}
