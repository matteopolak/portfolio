/*
 * `node scripts/draw-rooms.ts [room ...]`: films the rooms of the projects for
 * the pages around the game, into `src/assets/rooms/<id>.webp` and, for people
 * who want less motion, `<id>-still.webp`. It also paints the names of all
 * projects into `src/assets/names/<title>.webp`. Needs `pnpm dev` and Chrome
 * (its path in `CHROME` if it is somewhere else). Run it after a change to a
 * machine, a wall, the lettering or a title; the pictures are committed.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import sharp from 'sharp';
import { regionIdOf } from '../src/lib/log-book.ts';

const SITE = process.env.SITE ?? 'http://localhost:4321';
const CHROME =
  process.env.CHROME ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FPS = 15;
/** How long the film is, and in how many seconds its best cut is looked for. */
const SHORTEST = 4;
const LONGEST = 8;
const FILMED = 14;
const src = resolve(import.meta.dirname, '../src');
const out = join(src, 'assets/rooms');
const signs = join(src, 'assets/names');

/* --- In the page ------------------------------------------------------------ */

async function rooms() {
  const { regions } = await import(
    /* @vite-ignore */ '/src/game/world/regions.ts' as string
  );
  return regions
    .filter(({ kind }: { kind: string }) => kind === 'project')
    .map(({ id }: { id: string }) => id);
}

/** A name in the letters it has in the game. */
async function lettered(id: string, title: string) {
  const [{ lettering }] = await Promise.all([
    import(/* @vite-ignore */ '/src/game/art/lettering.ts' as string),
    document.fonts.load('20px "Dig Head"'),
  ]);
  return lettering(id, title, '#fff4dc', 2).toDataURL() as string;
}

/** Every picture of a room, packed. */
async function filmed(id: string, fps: number, seconds: number) {
  const [{ makeRoom, ROOM_W, ROOM_H }, { Pen, context, makeCanvas }] =
    await Promise.all([
      import(/* @vite-ignore */ '/src/game/art/room.ts' as string),
      import(/* @vite-ignore */ '/src/game/engine/pix.ts' as string),
      document.fonts.load('10px "Dig Text"'),
      document.fonts.load('20px "Dig Head"'),
    ]);
  const draw = makeRoom(id);
  const g = context(makeCanvas(ROOM_W, ROOM_H), true);
  const pen = new Pen(g);
  const all = new Uint8Array(ROOM_W * ROOM_H * 4 * fps * seconds);
  // Some machines need a moment before all of it moves.
  for (let i = -fps * 3; i < fps * seconds; i++) {
    g.clearRect(0, 0, ROOM_W, ROOM_H);
    draw(pen, i / fps + 3, -70);
    if (i >= 0)
      all.set(
        g.getImageData(0, 0, ROOM_W, ROOM_H).data,
        i * ROOM_W * ROOM_H * 4
      );
  }
  const packed = await new Response(
    new Blob([all]).stream().pipeThrough(new CompressionStream('gzip'))
  ).blob();
  const text = await new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.readAsDataURL(packed);
  });
  return { w: ROOM_W, h: ROOM_H, data: text.slice(text.indexOf(',') + 1) };
}

/* --- Chrome ----------------------------------------------------------------- */

async function openChrome() {
  const home = await mkdtemp(join(tmpdir(), 'rooms-'));
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${home}`,
      '--no-first-run',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let port = '';
  for await (const line of createInterface({ input: chrome.stderr })) {
    port = /^DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(line)?.[1] ?? '';
    if (port) break;
  }
  if (!port) throw new Error('Chrome did not start');
  chrome.stderr.resume();
  const close = async () => {
    chrome.kill();
    await once(chrome, 'exit');
    await rm(home, { recursive: true, force: true, maxRetries: 5 });
  };
  /** A tab, and what runs a function in it. */
  const open = async () => {
    const answer = await fetch(
      `http://127.0.0.1:${port}/json/new?${SITE}/404`,
      { method: 'PUT' }
    );
    const { webSocketDebuggerUrl } = (await answer.json()) as {
      webSocketDebuggerUrl: string;
    };
    const socket = new WebSocket(webSocketDebuggerUrl);
    await once(socket, 'open');
    let last = 0;
    const tab = async <A extends unknown[], R>(
      run: (...given: A) => Promise<R>,
      ...given: A
    ): Promise<R> => {
      const id = ++last;
      const reply = new Promise<string>((done) => {
        const hear = ({ data }: MessageEvent) => {
          if (JSON.parse(data).id !== id) return;
          socket.removeEventListener('message', hear);
          done(data);
        };
        socket.addEventListener('message', hear);
      });
      socket.send(
        JSON.stringify({
          id,
          method: 'Runtime.evaluate',
          params: {
            expression: `(${run})(...${JSON.stringify(given)})`,
            awaitPromise: true,
            returnByValue: true,
          },
        })
      );
      const { result, error } = JSON.parse(await reply);
      if (error || result.exceptionDetails)
        throw new Error(JSON.stringify(error ?? result.exceptionDetails));
      return result.result.value;
    };
    const loaded = async () =>
      location.protocol === 'http:' && document.readyState === 'complete';
    while (!(await tab(loaded).catch(() => false)))
      await new Promise((done) => setTimeout(done, 100));
    return tab;
  };
  return { open, close };
}

/* --- The films -------------------------------------------------------------- */

/** Where the film starts and how long it is, so that its end fits its start. */
function bestCut(frames: Buffer[]) {
  const apart = (a: Buffer, b: Buffer) => {
    let sum = 0;
    for (let i = 0; i < a.length; i += 4)
      sum +=
        Math.abs(a[i] - b[i]) +
        Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2]);
    return sum;
  };
  let best = { from: 0, count: SHORTEST * FPS, off: Infinity };
  for (let count = SHORTEST * FPS; count <= LONGEST * FPS; count++)
    for (let from = 0; from + count < frames.length; from++) {
      const off = apart(frames[from], frames[from + count]);
      if (off < best.off) best = { from, count, off };
    }
  return best;
}

// The server builds a page when it is first asked for.
await fetch(`${SITE}/404`);
const { open, close } = await openChrome();
try {
  await mkdir(out, { recursive: true });
  await mkdir(signs, { recursive: true });
  const first = await open();
  for (const file of await readdir(join(src, 'content/projects'))) {
    const text = await readFile(join(src, 'content/projects', file), 'utf8');
    const title = /^title: *['"]?(.*?)['"]?$/m.exec(text)?.[1];
    if (!title) throw new Error(`${file} has no title`);
    const picture = await first(
      lettered,
      regionIdOf(file.replace(/\.md$/, '')),
      title
    );
    await sharp(Buffer.from(picture.split(',')[1], 'base64'))
      .webp({ lossless: true, effort: 6 })
      .toFile(join(signs, `${title}.webp`));
  }
  const wanted = process.argv.slice(2);
  const ids = wanted.length ? wanted : await first(rooms);
  const film = async (run: typeof first) => {
    for (let id = ids.shift(); id; id = ids.shift()) {
      const { w, h, data } = await run(filmed, id, FPS, FILMED);
      const raw = Buffer.from(
        await new Response(
          new Blob([Buffer.from(data, 'base64')])
            .stream()
            .pipeThrough(new DecompressionStream('gzip'))
        ).arrayBuffer()
      );
      const size = w * h * 4;
      const frames = Array.from({ length: raw.length / size }, (_, i) =>
        raw.subarray(i * size, (i + 1) * size)
      );
      const { from, count, off } = bestCut(frames);
      const cut = raw.subarray(from * size, (from + count) * size);
      const { size: bytes } = await sharp(cut, {
        raw: { width: w, height: h * count, channels: 4, pageHeight: h },
        limitInputPixels: false,
      })
        .webp({
          lossless: true,
          effort: 6,
          minSize: true,
          loop: 0,
          delay: Array.from({ length: count }, () => Math.round(1000 / FPS)),
        })
        .toFile(join(out, `${id}.webp`));
      await sharp(frames[from], { raw: { width: w, height: h, channels: 4 } })
        .webp({ lossless: true, effort: 6 })
        .toFile(join(out, `${id}-still.webp`));
      console.log(
        `${id}: ${count} pictures, ${Math.round(bytes / 1024)} kB, ${(off / (w * h * 3)).toFixed(2)} off at the cut`
      );
    }
  };
  const others = await Promise.all([open(), open(), open()]);
  await Promise.all([first, ...others].map(film));
} finally {
  await close();
}
