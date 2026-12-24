/*
 * `pnpm perf [filter] [--cpu 4] [--size 1920x1080] [--shard 1/3] [--cold]
 * [--gpu] [--ratio 2] [--json file] [--url http://localhost:4321]`: runs through every animation of
 * the game and times each picture. Needs `pnpm dev`, and Playwright somewhere
 * (`npm i -g playwright`).
 *
 * Parts of the game run picture by picture, as fast as they go, and what is
 * drawn is waited for: `ms` is what a picture took, `own` the part of it that
 * the page itself was busy. With `--gpu` it is painted the way a graphics card
 * does it, but by the processor, so only `own` means something there. Pages, the log book and the
 * map run as they do for a visitor; there it is the time between two pictures.
 * Calls are counted in a run of their own (`--count`), as that is slow.
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    cpu: { type: 'string', default: '1' },
    size: { type: 'string', default: '1920x1080' },
    shard: { type: 'string', default: '1/1' },
    cold: { type: 'boolean', default: false },
    count: { type: 'boolean', default: false },
    gpu: { type: 'boolean', default: false },
    ratio: { type: 'string', default: '1' },
    json: { type: 'string' },
    url: { type: 'string', default: 'http://localhost:4321' },
  },
});
const [filter = ''] = positionals;

function load() {
  const own = createRequire(import.meta.url);
  try {
    return own('playwright');
  } catch {
    const root = execSync('npm root -g').toString().trim();
    return createRequire(`${root}/`)('playwright');
  }
}

/** Of one part: the time of every picture, and what they called if counted. */
interface Part {
  name: string;
  ms: number[];
  own?: number[];
  calls?: Record<string, number>;
}

// What hangs on the window in development has no type here.
/* oxlint-disable typescript/no-explicit-any */

/* --- In the page ------------------------------------------------------------ */

/** The names of everything there is to run. */
async function listed() {
  const { dig } = window as any;
  const { extras, loadExtras } = await import(
    /* @vite-ignore */ '/src/game/games/extras.ts' as string
  );
  await loadExtras();
  const rooms = dig.hands.machines.map((m: any) => m.region.id);
  return [
    'title',
    'surface',
    'dig',
    'shop',
    ...rooms.map((id: string) => `room ${id}`),
    ...Object.keys(extras.plays).map((id) => `game ${id}`),
    ...Object.keys(extras.winPlays).map((id) => `game ${id}`),
    ...['wins', 'jobs', 'projects'].map((id) => `hall ${id}`),
    ...['bug', 'leak', 'daemon', 'core'].map((id) => `boss ${id}`),
    'ride drill',
    'ride launch',
  ];
}

/** Runs one of them, and returns the times of its parts. */
async function measured([name, count]: [string, boolean]) {
  const { dig } = window as any;
  const extrasOf = '/src/game/games/extras.ts';
  const { extras, loadExtras } = await import(/* @vite-ignore */ extrasOf);
  const hallsOf = '/src/game/machines/halls.ts';
  const { exhibits } = await import(/* @vite-ignore */ hallsOf);
  await loadExtras();
  const { me, trips, arcade, combat, voyage, controls } = dig;
  const parts: Part[] = [];
  let part: Part;
  const calls: Record<string, number> = {};
  const begin = (what: string) => {
    if (part && count) part.calls = { ...calls };
    for (const key of Object.keys(calls)) delete calls[key];
    parts.push((part = { name: `${name}: ${what}`, ms: [], own: [] }));
  };
  if (count && !(window as any).counted) {
    (window as any).counted = calls;
    const proto = CanvasRenderingContext2D.prototype as any;
    for (const key of Object.getOwnPropertyNames(proto)) {
      const it = Object.getOwnPropertyDescriptor(proto, key)!;
      if (typeof it.value !== 'function') continue;
      proto[key] = function (...args: any[]) {
        const to = (window as any).counted;
        to[key] = (to[key] ?? 0) + 1;
        if (/ImageData/.test(key)) {
          const [w, h] =
            key === 'putImageData'
              ? [args[0].width, args[0].height]
              : args.slice(-2);
          to[`${key} pixels`] = (to[`${key} pixels`] ?? 0) + Math.abs(w * h);
        }
        return it.value.apply(this, args);
      };
    }
    const make = document.createElement.bind(document);
    document.createElement = ((tag: string, ...rest: any[]) => {
      if (tag === 'canvas') {
        const to = (window as any).counted;
        to.canvases = (to.canvases ?? 0) + 1;
      }
      return (make as any)(tag, ...rest);
    }) as typeof document.createElement;
  }
  if (count) (window as any).counted = calls;

  dig.screen.stop();
  dig.calm = false;
  const { g } = dig.screen;
  /** One picture, as on a screen that shows sixty in a second. */
  const picture = async () => {
    const from = performance.now();
    dig.step();
    dig.draw(1);
    part.own!.push(performance.now() - from);
    // Until it is really painted.
    g.getImageData(0, 0, 1, 1);
    part.ms.push(performance.now() - from);
    dig.rest();
    await new Promise((done) => setTimeout(done));
  };
  const run = async (
    what: string,
    most: number,
    going: (t: number) => unknown = () => true
  ) => {
    begin(what);
    for (let t = 0; t < most && going(t); t++) await picture();
  };
  const travel = async (go: () => void) => {
    go();
    await run('teleport', 400, () => !!trips.jump);
  };

  if (trips.waiting && name !== 'title') {
    trips.begin();
    begin('start');
    for (let t = 0; t < 140; t++) await picture();
  }
  const [kind, id] = name.split(' ');
  if (name === 'title') {
    trips.waiting = true;
    await run('still', 200);
    trips.begin();
    await run('begins', 160);
  } else if (name === 'surface') {
    controls.held.add('right').add('run');
    await run('runs right', 240, (t) => {
      if (t % 50 === 0) controls.pressed.add('jump');
      return true;
    });
    controls.held.delete('right');
    controls.held.add('left');
    await run('runs left', 300);
    controls.releaseAll();
  } else if (name === 'dig') {
    Object.assign(me, { x: dig.cave.ex, y: me.y - 4 });
    // Down through everything, from room to room.
    begin('falls down');
    for (let t = 0; t < 700; t++) {
      me.y += 9;
      me.vy = 0;
      await picture();
    }
  } else if (kind === 'shop') {
    dig.stall.shop();
    await run('opens', 90);
    for (let i = 0; i < 6; i++) dig.stall.trade?.('right');
    await run('browse', 120);
    if (dig.stall.market) dig.stall.market.leaving ||= 1;
    await run('closes', 90, () => dig.stall.market);
  } else if (kind === 'room') {
    await travel(() => trips.warp(id));
    await run('looks', 60);
    const machine = dig.hands.machines.find((m: any) => m.region.id === id);
    Object.assign(machine, { since: 0, cooldown: 0 });
    await run('machine runs', 200);
  } else if (kind === 'hall') {
    await travel(() => trips.visit(id));
    controls.held.add('right');
    await run('walks through', 420);
    controls.releaseAll();
    await travel(() => trips.leave());
  } else if (kind === 'game') {
    const own = !!extras.plays[id];
    const machine = dig.hands.machines.find((m: any) => m.region.id === id);
    await travel(() => (own ? trips.warp(id) : trips.visit('wins')));
    const at =
      own && machine
        ? machine
        : exhibits.wins.find((e: any) => arcade.gameOf(e.id)?.id === id);
    if (!at) return parts;
    Object.assign(me, { x: at.x + 40, y: at.y });
    dig.camera.snap();
    const go = async (won: boolean, first: boolean) => {
      if (first) {
        arcade.openPlay(id, { x: at.x, y: at.y });
        await run('opens', 600, () => arcade.play?.phase === 'open');
      }
      await run('waits', 20);
      arcade.keysHit.add('go');
      await run('plays', 240, () => {
        const { play } = arcade;
        if (play?.phase === 'on') {
          arcade.keys.clear();
          for (const key of play.match.round.bot()) {
            arcade.keys.add(key);
            arcade.keysHit.add(key);
          }
        }
        return play && play.phase !== 'end';
      });
      arcade.keys.clear();
      arcade.keysHit.clear();
      if (arcade.play.phase !== 'end') arcade.play.match.stage.end(won);
      await run(arcade.play.match.over === 'won' ? 'won' : 'lost', 160);
    };
    await go(true, true);
    arcade.keysHit.add('go');
    await run('again', 200, (t) => t < 2 || arcade.play?.phase === 'again');
    await go(false, false);
    arcade.quit();
    await run('closes', 400, () => arcade.play);
  } else if (kind === 'boss') {
    if (id === 'core') dig.save.merged = false;
    await travel(() => (id === 'core' ? trips.warp(id) : trips.visit(id)));
    const fight = () => combat.fight;
    const safe = () => {
      me.hp = 9;
      me.dead = 0;
      return fight();
    };
    await run('comes in', 500, () => safe() && fight().state === 'intro');
    const { stages = 3 } = fight() ?? {};
    for (let stage = 0; stage < stages && fight(); stage++) {
      await run(`stage ${stage + 1}`, 420, safe);
      const it = fight();
      if (!it) break;
      it.flash = 0;
      it.hp = it.max * (1 - (stage + 1) / it.stages) + 0.05;
      it.wound(0.1, combat.arena);
      await run(`change ${stage + 1}`, 260, (t) => {
        safe();
        return fight() && (t < 4 || fight().state !== 'fight');
      });
    }
    await run('after', 120);
  } else if (kind === 'ride') {
    const launch = id === 'launch';
    dig.save.merged = true;
    if (launch) {
      const { x } = voyage.ride as any;
      void x;
      Object.assign(me, { x: dig.cave.ex - 420 });
    } else Object.assign(me, { x: voyage.ride.x - 40, y: voyage.ride.y + 40 });
    dig.camera.snap();
    voyage.board(launch);
    let phase = '';
    let after = 0;
    for (let t = 0; t < 9000 && (voyage.riding || after++ < 60); t++) {
      const now = voyage.riding ? voyage.ride.phase : 'over';
      if (now !== phase) begin((phase = now));
      if (now === 'drift' && voyage.ride.t > 90) voyage.descend();
      await picture();
    }
  }
  if (count) part!.calls = { ...calls };
  return parts;
}

/** As a visitor has it: how long it is from one picture to the next. */
async function gaps(ms: number) {
  const all: number[] = [];
  let last = await new Promise<number>(requestAnimationFrame);
  const end = last + ms;
  while (last < end) {
    const now = await new Promise<number>(requestAnimationFrame);
    all.push(now - last);
    last = now;
  }
  return all;
}

/* --- Out here --------------------------------------------------------------- */

const { chromium } = load();
const browser = await chromium.launch({
  args: opt.gpu
    ? [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--enable-gpu-rasterization',
        '--ignore-gpu-blocklist',
      ]
    : [],
});
const [width, height] = opt.size.split('x').map(Number);
const open = async (path = '/') => {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: Number(opt.ratio),
  });
  page.on('pageerror', (error: Error) => console.error('!', error.message));
  await page.addInitScript(() => localStorage.setItem('dig-pixels', '99'));
  await page.goto(opt.url + path);
  if (path === '/') {
    await page.waitForFunction('window.dig');
    await page.waitForTimeout(opt.cold ? 0 : 6000);
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(opt.cpu) });
  return page;
};

const parts: Part[] = [];
const [shard, shards] = opt.shard.split('/').map(Number);
let page = await open();
const live = ['book', 'map', 'pages'];
const names = [...((await page.evaluate(listed)) as string[]), ...live]
  .filter((name) => name.includes(filter))
  .filter((_, i) => i % shards === shard - 1);

const watched = async (
  name: string,
  act: () => Promise<unknown>,
  ms = 1500
) => {
  const [ms1] = await Promise.all([page.evaluate(gaps, ms), act()]);
  parts.push({ name, ms: ms1 });
};
for (const name of names) {
  const from = Date.now();
  if (live.includes(name)) {
    await page.close();
    page = await open();
    if (name === 'pages') {
      await watched('pages: to the blog', () =>
        page.locator('a[href="/blog"]').first().click()
      ).catch(() => undefined);
    } else {
      await page.keyboard.press('Space');
      await page.waitForTimeout(2600);
      const key = name === 'book' ? 'KeyL' : 'KeyM';
      await watched(`${name}: opens`, () => page.keyboard.press(key), 2200);
      await watched(
        `${name}: next`,
        () => page.keyboard.press('ArrowRight'),
        1200
      );
      await watched(`${name}: closes`, () => page.keyboard.press('Escape'));
    }
  } else {
    if (opt.cold) {
      await page.close();
      page = await open();
    }
    try {
      parts.push(...(await page.evaluate(measured, [name, opt.count])));
    } catch (error) {
      console.error(`! ${name}:`, (error as Error).message.split('\n')[0]);
      await page.close();
      page = await open();
    }
    // Some leave the world changed.
    if (/^(boss|ride|dig|title)/.test(name) && !opt.cold) {
      await page.close();
      page = await open();
    }
  }
  console.error(`${name} (${((Date.now() - from) / 1000).toFixed(0)} s)`);
}
await browser.close();

const rows = parts
  .filter(({ ms }) => ms.length)
  .map(({ name, ms, own = [], calls }) => {
    const at = (u: number, of = ms) =>
      [...of].sort((a, b) => a - b)[Math.floor((of.length - 1) * u)] ?? 0;
    const one = (n: number) => Math.round(n * 10) / 10;
    return {
      name,
      pictures: ms.length,
      mean: one(ms.reduce((a, b) => a + b, 0) / ms.length),
      p95: one(at(0.95)),
      most: one(at(1)),
      own95: one(at(0.95, own)),
      ownMost: one(at(1, own)),
      /** Pictures that miss their turn on a screen with 60 of them. */
      late: ms.filter((n) => n > 17.5).length,
      ...(calls && {
        calls: Object.fromEntries(
          Object.entries(calls)
            .map(([key, n]) => [key, one(n / ms.length)] as const)
            .filter(([, n]) => n >= 0.1)
            .sort((a, b) => b[1] - a[1])
        ),
      }),
    };
  })
  .sort((a, b) => (opt.gpu ? b.own95 - a.own95 : b.p95 - a.p95));
if (opt.json) writeFileSync(opt.json, JSON.stringify({ opt, rows, parts }));
console.table(rows.map((row) => ({ ...row, calls: undefined })));
if (opt.count) for (const { name, calls } of rows) console.log(name, calls);
