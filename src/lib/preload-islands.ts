import { readFile, writeFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

/** Modules that an island loads itself as soon as it runs, by its name. */
const NEXT: Record<string, RegExp> = {
  // Only what the surface needs: the game itself comes after that.
  DigGame:
    /import\([`"]\.\/((?:screen|title|digging|pix|state)\.[\w-]+\.js)[`"]\)/gu,
  CaveStrip: /import\([`"]\.\/(strip\.[\w-]+\.js)[`"]\)/gu,
};
/** Workers are found the same way, but only run in their own place. */
const WORKER = /\/_astro\/([\w.-]*worker-[\w-]+\.js)/gu;
const STATIC = /(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/gu;

/**
 * Tells the browser about the modules of islands that hydrate at once. It would
 * otherwise find each one only after it has loaded the one before: page,
 * island, game, and then what that imports.
 */
export const preloadIslands = (): AstroIntegration => ({
  name: 'preload-islands',
  hooks: {
    'astro:build:done': async ({ dir, assets, logger }) => {
      const root = fileURLToPath(dir);
      const known = new Map<string, Promise<string>>();
      const read = (file: string) => {
        let code = known.get(file);
        if (!code)
          known.set(file, (code = readFile(`${root}_astro/${file}`, 'utf8')));
        return code;
      };
      const workers = new Set<string>();
      const walk = async (file: string, seen: Set<string>) => {
        if (seen.has(file)) return;
        seen.add(file);
        const code = await read(file);
        const next = NEXT[file.split('.')[0]];
        if (file.startsWith('studio.'))
          for (const [, name] of code.matchAll(WORKER)) workers.add(name);
        for (const pattern of next ? [STATIC, next] : [STATIC])
          for (const [, name] of code.matchAll(pattern)) await walk(name, seen);
      };
      const pages = [...assets.values()]
        .flat()
        .map((url) => fileURLToPath(url))
        .filter((file) => file.endsWith('.html'));
      let count = 0;
      for (const page of new Set(pages)) {
        const html = await readFile(page, 'utf8');
        const seen = new Set<string>();
        workers.clear();
        for (const [tag] of html.matchAll(/<astro-island[^>]*>/gu)) {
          if (!tag.includes('client="load"')) continue;
          for (const [, url] of tag.matchAll(
            /(?:component|renderer)-url="([^"]+)"/gu
          ))
            await walk(posix.basename(url), seen);
        }
        if (!seen.size) continue;
        count += seen.size;
        const link = (file: string, as = '') =>
          `<link rel="modulepreload"${as} href="/_astro/${file}">`;
        const links = [
          ...[...seen].map((file) => link(file)),
          ...[...workers].map((file) => link(file, ' as="worker"')),
        ].join('');
        await writeFile(page, html.replace('</head>', `${links}</head>`));
      }
      logger.info(`${count} modules preloaded`);
    },
  },
});
