/*
 * Runs and formats every example of the staged Jai bundle (public/jai, from
 * `pnpm sync:web-assets`) through the playground's own code, so a compiler the
 * page cannot drive is never deployed.
 */
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createEngine } from '../src/lib/jai/engine.ts';
import {
  formatWithWasm,
  JAIFMT_WASM_ASSET,
  loadJaifmt,
} from '../src/lib/jai/jaifmt-wasm.ts';

interface Example {
  name: string;
  main: string;
  files: string[];
}

const root = resolve(import.meta.dirname, '..');
const { revision }: { revision: string } = JSON.parse(
  await readFile(join(root, 'releases/jai-web-release.json'), 'utf8')
);
const bundle = join(root, 'public/jai', revision);
const compiler = await readFile(join(bundle, 'jai_wasm.wasm'));
const { examples }: { examples: Example[] } = JSON.parse(
  await readFile(join(bundle, 'examples.json'), 'utf8')
);
if (examples.length === 0) throw new Error('The Jai bundle has no examples.');

const formatter = await loadJaifmt(
  await readFile(join(bundle, JAIFMT_WASM_ASSET))
);
if (!formatter) throw new Error('This Node.js cannot run jaifmt.wasm.');

for (const { name, main, files } of examples) {
  const engine = await createEngine(compiler);
  const sources: Record<string, string> = {};
  for (const file of files)
    sources[file] = await readFile(join(bundle, name, file), 'utf8');
  const result = await engine.playAsync(sources, main);
  if (result.exitCode !== 0)
    throw new Error(`${name} failed.\n${result.rendered || result.stderr}`);

  const documents = files.map((path) => ({ path, text: sources[path] }));
  const formatted = await formatWithWasm(formatter, documents, main);
  if (formatted.exitCode !== 0 || formatted.stdout === '')
    throw new Error(`Formatting ${name} failed.\n${formatted.stderr}`);
}

const [response] =
  (await createEngine(compiler)).lsp?.({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { capabilities: {}, rootUri: 'file:///workspace' },
  }) ?? [];
if (!response || !('result' in response))
  throw new Error('The language server did not start.');
console.log(
  `${examples.length} examples, the formatter and the language server work.`
);
