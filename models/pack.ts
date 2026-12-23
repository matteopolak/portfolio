/*
 * Packs Blender's raw GLBs (models/raw, git-ignored) into the two files the
 * game downloads: src/game/assets/world.bin and projects.bin. Vertices are
 * welded, quantized and meshopt-compressed, then the whole GLB is gzipped (the
 * game inflates it with DecompressionStream, so no host setting is needed). Run after models/build.py:
 *
 *     node models/pack.ts
 */
import { readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  mergeDocuments,
  meshopt,
  prune,
  unpartition,
  weld,
} from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const root = import.meta.dirname;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

for (const pack of ['world', 'projects']) {
  const directory = resolve(root, 'raw', pack);
  const files = (await readdir(directory))
    .filter((name) => name.endsWith('.glb'))
    .sort();
  const [first, ...rest] = await Promise.all(
    files.map((name) => io.read(resolve(directory, name)))
  );
  for (const other of rest) mergeDocuments(first, other);

  // One scene holding every model by name.
  const [scene, ...extra] = first.getRoot().listScenes();
  for (const other of extra) {
    for (const node of other.listChildren()) scene.addChild(node);
    other.dispose();
  }
  await first.transform(
    // Names matter: slots such as envA and envB start out identical.
    dedup({ keepUniqueNames: true }),
    weld(),
    prune({ keepAttributes: true }),
    unpartition(),
    meshopt({
      encoder: MeshoptEncoder,
      level: 'high',
      quantizePosition: 12,
      quantizeNormal: 8,
      quantizeColor: 8,
    })
  );
  const packed = gzipSync(await io.writeBinary(first), { level: 9 });
  await writeFile(resolve(root, '../src/game/assets', `${pack}.bin`), packed);
  console.log(
    `${pack}.bin: ${files.length} files, ${(packed.length / 1024).toFixed(0)} KB`
  );
}
