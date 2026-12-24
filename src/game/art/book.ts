/* What the log book is illustrated with. */
import type { PetKind } from '../cast/pets.ts';
import { BAYER, hash, type Pen } from '../engine/pix.ts';
import { runStage, type Stage } from '../engine/stage.ts';
import { drawStage, exhibits } from '../machines/halls.ts';
import { mailbox } from './camp.ts';
import { inkOn, lettering } from './lettering.ts';
import { logos } from './logos.ts';
import { CAMP_H, campfire, walker } from './pageside.ts';
import { makeRoom, ROOM_H, ROOM_W } from './room.ts';

export { inkOn, lettering, logos };

type Picture = Omit<Stage, 'size' | 'still'>;

const DUSK = ['#1c1a44', '#2a2a62', '#463c80', '#7a4a90', '#b85a88', '#ee8d6c'];
/** A postcard of an evening on the surface, with `front` on its ground. */
function postcard(
  h: number,
  front: (p: Pen, t: number, w: number) => void
): Picture {
  return {
    h,
    draw(p, t, w) {
      const ground = h - 6;
      for (let y = 0; y < ground; y += 2) {
        const at = (y / ground) ** 1.4 * (DUSK.length - 1);
        const n = Math.floor(at);
        p.rect(0, y, w, 2, DUSK[n]);
        for (let x = 0; x < w; x += 2)
          if (at - n > BAYER[((y >> 1) % 4) * 4 + ((x >> 1) % 4)])
            p.rect(x, y, 2, 2, DUSK[n + 1]);
      }
      for (let i = 0; i < 24; i++)
        if (Math.sin(t * (0.7 + hash(i, 2)) + i) > -0.6)
          p.rect(
            Math.floor(hash(i, 1) * w),
            Math.floor(hash(i, 4) * h * 0.5),
            1,
            1,
            '#fff4dc'
          );
      p.disc(w - 30, 28, 13, '#8d8fb6');
      p.disc(w - 30, 28, 12, '#fff4dc');
      p.disc(w - 34, 25, 2.5, '#d8d4e4');
      p.disc(w - 26, 33, 3, '#d8d4e4');
      p.disc(w - 25, 23, 1.5, '#d8d4e4');
      // Hills, and trees in front of them.
      for (let x = 0; x < w; x += 2)
        p.rect(x, ground - 34 - Math.sin(x / 34 + 1) * 10, 2, 60, '#6a3a78');
      for (let i = -1; i * 11 < w + 11; i++) {
        const x = i * 11 + hash(i, 6) * 6;
        const tall = 18 + Math.floor(hash(i, 7) * 14);
        for (let y = 0; y < tall; y += 2) {
          const half = 1 + ((y % 8) / 8) * 2 + (y / tall) * 4;
          p.rect(x - half, ground - tall + y, half * 2, 2, '#3a2458');
        }
      }
      p.rect(0, ground, w, 6, '#5a3a2e');
      front(p, t, w);
    },
  };
}

const rooms = new Map<string, Picture>();
/** What an entry has on its page, if anything. */
export function pictureOf(id: string): Picture | undefined {
  if (id === 'me') {
    const { draw } = campfire();
    return postcard(150, (p, t, w) =>
      p.at(0, 150 - CAMP_H, () => draw(p, t, w))
    );
  }
  if (id === 'hi')
    return postcard(130, (p, t, w) => {
      const wave = Math.min(1, Math.max(0, Math.sin(t * 1.3) * 3 + 0.5));
      p.at(Math.round(w / 2), 124, () => mailbox(p, wave));
    });
  if (exhibits.wins.some((win) => win.id === id))
    return { w: 224, h: 104, draw: (p, t) => drawStage(p, id, 224, 104, t) };
  let picture = rooms.get(id);
  if (!picture) {
    const room = makeRoom(id);
    if (!room) return;
    picture = { w: ROOM_W, h: ROOM_H, draw: (p, t) => room(p, t, -40) };
    rooms.set(id, picture);
  }
  return picture;
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `size` is how many pixels of the page one of the art is wide. */
export function openPicture(
  canvas: HTMLCanvasElement,
  id: string,
  size: number
) {
  const picture = pictureOf(id);
  return picture && runStage(canvas, { ...picture, size, still: still() });
}

/** The bottom of a page, where somebody lives. */
export function openGround(
  canvas: HTMLCanvasElement,
  kind: PetKind,
  size: number
) {
  const { draw, touch } = walker(kind, 0.55);
  const stop = runStage(canvas, {
    h: 36,
    size,
    still: still(),
    draw(p, t, w) {
      for (let x = 0; x < w; x += 2) {
        p.rect(x, 28, 2, 8, '#8a5f42');
        const stone = hash(x >> 2, 4);
        if (stone > 0.5) p.rect(x, 31, 2, stone > 0.8 ? 3 : 2, '#6b4530');
        if (stone < 0.15) p.rect(x, 32, 2, 2, '#b98560');
      }
      draw(p, t, w);
    },
  });
  canvas.addEventListener('click', touch);
  return () => {
    stop();
    canvas.removeEventListener('click', touch);
  };
}
