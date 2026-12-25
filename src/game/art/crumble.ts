/*
 * The wall that a visitor sees while the game loads. It is of plain HTML at
 * first (`Loading.astro`); this takes its place, breaks along its cracks from
 * the bottom up, and lets the stones fall out of the picture.
 */
import { ease } from '../engine/parts.ts';
import { context, hash, makeCanvas } from '../engine/pix.ts';

/** How far apart the middles of two stones are. */
const [CW, CH] = [30, 24];
/** Room for a stone in the picture that has all of them. */
const [SW, SH] = [64, 54];
const LINE = 0xff1f1117;
const LIT = 0xff6085b9;
const GRAVITY = 1050;

const load = async (url: string) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};
/** The picture of a CSS background. */
const picture = (style: CSSStyleDeclaration) =>
  load(/url\("?([^")]+)"?\)/.exec(style.backgroundImage)![1]);

/** Takes away the wall `node`; resolves once all of it is gone. */
export async function crumble(node: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await node.animate({ opacity: 0 }, 200).finished;
    node.remove();
    return;
  }
  const ratio = devicePixelRatio || 1;
  const style = getComputedStyle(node);
  const bar = node.querySelector<HTMLElement>('.bar')!;
  const fill = bar.querySelector<HTMLElement>('.fill')!;
  const box = bar.getBoundingClientRect();
  const [rock, frame, ore] = await Promise.all([
    picture(style),
    picture(getComputedStyle(bar)),
    picture(getComputedStyle(fill)),
  ]);
  const size = box.width / frame.width;
  const w = Math.ceil(innerWidth / size);
  const h = Math.ceil(innerHeight / size);

  // What it looks like now, in pixels of the art.
  const wall = makeCanvas(w, h);
  const g = context(wall, true);
  g.fillStyle = g.createPattern(rock, 'repeat')!;
  g.fillRect(0, 0, w, h);
  const [bx, by] = [Math.round(box.left / size), Math.round(box.top / size)];
  g.drawImage(frame, bx, by);
  const inner = fill.getBoundingClientRect();
  g.save();
  g.translate(Math.round(inner.left / size), Math.round(inner.top / size));
  g.fillStyle = g.createPattern(ore, 'repeat')!;
  g.fillRect(
    0,
    0,
    Math.round(inner.width / size),
    Math.round(inner.height / size)
  );
  g.restore();
  const from = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer);

  // Every pixel goes to the stone whose middle is next to it.
  const cols = Math.ceil(w / CW) + 1;
  const rows = Math.ceil(h / CH) + 1;
  const mx = (i: number, j: number) =>
    Math.round((i + 0.1 + hash(i, j, 3) * 0.8 - 0.25) * CW);
  const my = (i: number, j: number) =>
    Math.round((j + 0.1 + hash(i, j, 4) * 0.8 - 0.25) * CH);
  const owner = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) {
    const cj = Math.floor(y / CH);
    for (let x = 0; x < w; x++) {
      const ci = Math.floor(x / CW);
      let near = Infinity;
      for (let j = Math.max(0, cj - 1); j <= Math.min(rows - 1, cj + 1); j++)
        for (
          let i = Math.max(0, ci - 1);
          i <= Math.min(cols - 1, ci + 1);
          i++
        ) {
          const far = (x - mx(i, j)) ** 2 + ((y - my(i, j)) * 1.25) ** 2;
          if (far >= near) continue;
          near = far;
          owner[y * w + x] = j * cols + i;
        }
    }
  }
  const atlas = makeCanvas(cols * SW, rows * SH);
  const ag = context(atlas);
  const image = ag.createImageData(cols * SW, rows * SH);
  const to = new Uint32Array(image.data.buffer);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = y * w + x;
      const id = owner[at];
      const [i, j] = [id % cols, Math.floor(id / cols)];
      const ax = x - mx(i, j) + SW / 2;
      const ay = y - my(i, j) + SH / 2;
      if (ax < 0 || ay < 0 || ax >= SW || ay >= SH) continue;
      const other = (k: number) => owner[k] !== id;
      const dark = (x + 1 < w && other(at + 1)) || (y + 1 < h && other(at + w));
      const lit = (x && other(at - 1)) || (y && other(at - w));
      to[(j * SH + ay) * cols * SW + i * SW + ax] = dark
        ? LINE
        : lit
          ? LIT
          : from[at];
    }
  ag.putImageData(image, 0, 0);

  const stones = Array.from({ length: cols * rows }, (_, id) => {
    const [i, j] = [id % cols, Math.floor(id / cols)];
    const [x, y] = [mx(i, j), my(i, j)];
    const side = (x - w / 2) / (w / 2);
    // The cracks run out from the bar, and what is lowest falls first.
    const crack = Math.hypot(x - w / 2, y - by) / 1100 + hash(id, 5) * 0.05;
    return {
      id,
      x,
      y,
      crack,
      go: 0.24 + (1 - y / h) * 0.42 + hash(id, 6) * 0.26,
      vx: side * 34 + (hash(id, 7) - 0.5) * 60,
      vy: -20 - hash(id, 8) * 50,
      spin: (hash(id, 9) - 0.5) * 5,
    };
  });

  const canvas = document.createElement('canvas');
  const fine = Math.max(1, Math.round(size * ratio));
  canvas.width = w * fine;
  canvas.height = h * fine;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:fixed;z-index:60;top:0;left:0;width:${(w * fine) / ratio}px;height:${(h * fine) / ratio}px;pointer-events:none;image-rendering:pixelated`;
  const c = context(canvas);
  c.scale(fine, fine);
  c.imageSmoothingEnabled = false;
  const dust = ['#8a5f42', '#b98560', '#6b4632'];
  const draw = (t: number) => {
    c.clearRect(0, 0, w, h);
    const shake = Math.sin(t * 80) * 1.5 * (1 - ease(t / 0.45));
    let left = false;
    for (const { id, x, y, crack, go, vx, vy, spin } of stones) {
      const u = Math.max(0, t - go);
      const px = x + vx * u;
      const py = y + vy * u + (GRAVITY / 2) * u * u + shake;
      if (py > h + SH / 2) continue;
      left = true;
      const [sx, sy] = [(id % cols) * SW, Math.floor(id / cols) * SH];
      if (t < crack) {
        // Still whole: the wall itself, without its cracks.
        const [l, top] = [x - CW, y - CH];
        c.drawImage(
          wall,
          Math.max(0, l),
          Math.max(0, top),
          CW * 2,
          CH * 2,
          Math.max(0, l),
          Math.max(0, top) + shake,
          CW * 2,
          CH * 2
        );
        continue;
      }
      c.save();
      c.translate(px, py);
      if (u) c.rotate(spin * u);
      c.drawImage(atlas, sx, sy, SW, SH, -SW / 2, -SH / 2, SW, SH);
      c.restore();
      if (u > 0 && u < 0.5) {
        // Crumbs that come off with it.
        c.fillStyle = dust[id % 3];
        for (let k = 0; k < 2; k++) {
          const s = 1 + ((id + k) % 3);
          c.fillRect(
            Math.round(x + (hash(id, k, 1) - 0.5) * (30 + u * 120)),
            Math.round(y + hash(id, k, 2) * 12 + 480 * u * u - 30 * u),
            s,
            s
          );
        }
      }
    }
    return left;
  };
  draw(0);
  document.body.append(canvas);
  node.remove();
  await new Promise<void>((done) => {
    let since = 0;
    let last = 0;
    const next = (now: number) => {
      // A frame that takes long does not make them skip ahead.
      since += last ? Math.min(0.034, (now - last) / 1000) : 0;
      last = now;
      if (draw(since)) requestAnimationFrame(next);
      else done();
    };
    requestAnimationFrame(next);
  });
  canvas.remove();
}
