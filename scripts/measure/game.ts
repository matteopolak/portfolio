// @ts-nocheck: Playwright comes with the machine, not with this repo.
/*
 * How fast the game is, on the built site: `pnpm build && node
 * scripts/serve-dist.ts 4410`, then `node scripts/measure/game.ts`.
 *
 *   --cpu=6       how many times slower the processor is made
 *   --size=844x390@2
 *   --net=4g      or 3g, none
 *   --profile     also lists where the time went
 *   --port=4410
 */
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const flags = new Map(
  process.argv.slice(2).map((arg) => {
    const [name, value = 'yes'] = arg.replace(/^--/, '').split('=');
    return [name, value];
  })
);
const flag = (name: string, other: string) => flags.get(name) ?? other;
const cpu = Number(flag('cpu', '6'));
const net = flag('net', 'none');
const [size, density] = flag('size', '844x390@2').split('@');
const [width, height] = size.split('x').map(Number);

declare global {
  interface Window {
    work: [start: number, ms: number][];
    tasks: number[];
  }
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: Number(density ?? 1),
});
const page = await context.newPage();
page.setDefaultTimeout(120_000);
page.on('pageerror', (error) => console.log('error:', error.message));
const session = await context.newCDPSession(page);
await session.send('Emulation.setCPUThrottlingRate', { rate: cpu });
if (net !== 'none')
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: net === '3g' ? 300 : 150,
    downloadThroughput: (net === '3g' ? 700 : 1600) * 128,
    uploadThroughput: 750 * 128,
  });
let bytes = 0;
await session.send('Network.enable');
session.on('Network.loadingFinished', (event) => {
  bytes += event.encodedDataLength;
});
await page.addInitScript(() => {
  window.work = [];
  window.tasks = [];
  const ask = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (call) =>
    ask((now) => {
      const start = performance.now();
      call(now);
      window.work.push([start, performance.now() - start]);
    });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.tasks.push(entry.duration);
  }).observe({ type: 'longtask', buffered: true });
});

const at = (sorted: number[], share: number) =>
  (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0)
    .toFixed(1)
    .padStart(6);

/** Frames while something is going on: the work in each, and the time between. */
async function watch(page, name: string, ms: number) {
  await page.evaluate(() => {
    window.work.length = 0;
  });
  await page.waitForTimeout(ms);
  const work = await page.evaluate(() => window.work);
  const spent = work.map(([, took]) => took).toSorted((a, b) => a - b);
  const gaps = work
    .slice(1)
    .map(([start], i) => start - work[i][0])
    .toSorted((a, b) => a - b);
  console.log(
    name.padEnd(8),
    `${((work.length / ms) * 1000).toFixed(0).padStart(4)} fps`,
    `  work p50 ${at(spent, 0.5)}  p95 ${at(spent, 0.95)}  max ${at(spent, 1)}`,
    `  gap p50 ${at(gaps, 0.5)}  p95 ${at(gaps, 0.95)}  max ${at(gaps, 1)}`
  );
}

/** Where the time went, by function. */
async function profile(session) {
  const { profile } = await session.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parent = new Map<number, number>();
  for (const node of profile.nodes)
    for (const child of node.children ?? []) parent.set(child, node.id);
  const own = new Map<string, number>();
  const all = new Map<string, number>();
  const add = (to: Map<string, number>, name: string, ms: number) =>
    to.set(name, (to.get(name) ?? 0) + ms);
  const nameOf = (id: number) => {
    const { functionName, url, lineNumber, columnNumber } =
      nodes.get(id)!.callFrame;
    return `${functionName || '(anonymous)'} ${url.split('/').at(-1)?.slice(0, 30)}:${lineNumber}:${columnNumber}`;
  };
  profile.samples?.forEach((id, i) => {
    const ms = (profile.timeDeltas?.[i] ?? 0) / 1000;
    add(own, nameOf(id), ms);
    const seen = new Set<string>();
    for (let k: number | undefined = id; k; k = parent.get(k))
      seen.add(nameOf(k));
    for (const name of seen) add(all, name, ms);
  });
  for (const [title, times] of [
    ['own time', own],
    ['with what it calls', all],
  ] as const) {
    console.log(`\n${title}, ms`);
    for (const [name, ms] of [...times]
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 40))
      console.log(ms.toFixed(0).padStart(7), name);
  }
}

console.log(`cpu ${cpu}x slower, ${width}x${height}@${density ?? 1}, ${net}`);
await page.goto(`http://localhost:${flag('port', '4410')}/`);
await page.waitForFunction(() =>
  document.documentElement.classList.contains('digging')
);
const ready = await page.evaluate(() => performance.now());
await page.waitForTimeout(2500);
const { paint, tasks } = await page.evaluate(() => ({
  paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
  tasks: window.tasks,
}));
console.log(
  `load     first paint ${paint?.toFixed(0)}, playable ${ready.toFixed(0)}, ${(bytes / 1024).toFixed(0)} KB, longest task ${Math.max(0, ...tasks).toFixed(0)}, blocked ${tasks.reduce((sum, ms) => sum + Math.max(0, ms - 50), 0).toFixed(0)}`
);
if (flags.has('profile')) {
  await session.send('Profiler.enable');
  await session.send('Profiler.start');
}
await watch(page, 'title', 5000);
await page.keyboard.press('Space');
await watch(page, 'surface', 4000);
await page.keyboard.down('ArrowRight');
await watch(page, 'walk', 2500);
await page.keyboard.up('ArrowRight');
// Down takes hold of the ladder on the way back.
await page.keyboard.down('ArrowDown');
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(6000);
await page.keyboard.up('ArrowLeft');
await watch(page, 'ladder', 6000);
await page.keyboard.up('ArrowDown');
await watch(page, 'cave', 5000);
if (flags.has('profile')) await profile(session);
await browser.close();
