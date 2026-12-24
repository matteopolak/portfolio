import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '..');
const publicDirectory = resolve(root, 'public');
const generatedDirectory = resolve(root, 'src/generated/favicons');
const sourcePath = resolve(root, 'src/assets/favicon.svg');
const source = await readFile(sourcePath, 'utf8');
/** The robot alone; the tile behind it is what `background` replaces. */
const bare = source.replace(/<path id="tile"[^>]*\/>/u, '');
if (bare === source) throw new Error('favicon.svg has no path with id "tile"');
/** Of the tile. */
const TILE = '#5a4a8c';
const SKY = '#2b2c62';
/** Pixels of the drawing, along each side. */
const GRID = 16;
await mkdir(generatedDirectory, { recursive: true });

/** Drawn big and then sampled, so that every pixel stays one flat colour. */
async function draw(svg: string, size: number) {
  const big = Math.max(1, Math.round(size / GRID)) * GRID;
  const image = sharp(Buffer.from(svg), { density: (72 * big) / GRID });
  return image.resize(size, size, { kernel: 'nearest' }).png().toBuffer();
}

async function renderPng(size: number) {
  return sharp(await draw(source, size))
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Without see-through corners, for systems that cut out a shape themselves. */
async function renderFull(
  width: number,
  height: number,
  robot: number,
  background: string
) {
  return sharp({ create: { width, height, channels: 3, background } })
    .composite([{ input: await draw(bare, robot), gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function writeIfChanged(path: string, contents: Buffer | string) {
  const output = Buffer.isBuffer(contents) ? contents : Buffer.from(contents);
  const current = await readFile(path).catch(() => undefined);
  if (current?.equals(output)) return false;
  await writeFile(path, output);
  return true;
}

function createIco(images: { size: number; png: Buffer }[]) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + i * 16;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const [
  favicon16,
  favicon32,
  favicon48,
  icon192,
  icon512,
  appleTouchIcon,
  maskable,
  socialImage,
] = await Promise.all([
  renderPng(16),
  renderPng(32),
  renderPng(48),
  renderPng(192),
  renderPng(512),
  renderFull(180, 180, 144, TILE),
  // Android may cut away everything outside the middle 80%.
  renderFull(512, 512, 320, TILE),
  renderFull(1200, 630, 448, SKY),
]);
const legacyWebp = await sharp(icon512).webp({ lossless: true }).toBuffer();
const ico = createIco([
  { size: 16, png: favicon16 },
  { size: 32, png: favicon32 },
  { size: 48, png: favicon48 },
]);

const outputs: [string, Buffer][] = [
  [resolve(generatedDirectory, 'favicon-32x32.png'), favicon32],
  [resolve(generatedDirectory, 'apple-touch-icon.png'), appleTouchIcon],
  [resolve(generatedDirectory, 'og-image.png'), socialImage],
  [resolve(publicDirectory, 'favicon.ico'), ico],
  [resolve(publicDirectory, 'favicon.webp'), legacyWebp],
  [resolve(publicDirectory, 'favicon-192.png'), icon192],
  [resolve(publicDirectory, 'favicon-512.png'), icon512],
  [resolve(publicDirectory, 'favicon-maskable-512.png'), maskable],
];

const changed = await Promise.all(
  outputs.map(([path, contents]) => writeIfChanged(path, contents))
);

console.log(
  changed.some(Boolean)
    ? 'Generated favicon assets.'
    : 'Favicon assets are current.'
);
