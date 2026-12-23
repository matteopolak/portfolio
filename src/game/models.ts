import {
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * A copy of a mesh's geometry in metres. Packed vertices are small integers
 * that cannot hold the result of a transform, so they become floats first.
 */
export function unpacked(mesh: Mesh) {
  const geometry = mesh.geometry.clone();
  for (const name of ['position', 'normal']) {
    const packed = geometry.getAttribute(name);
    const values = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i++) {
      values[i * 3] = packed.getX(i);
      values[i * 3 + 1] = packed.getY(i);
      values[i * 3 + 2] = packed.getZ(i);
    }
    geometry.setAttribute(name, new Float32BufferAttribute(values, 3));
  }
  mesh.updateWorldMatrix(true, false);
  return geometry.applyMatrix4(mesh.matrixWorld);
}

/** The models of one pack (models/pack.ts), by name. */
export class Models {
  private nodes = new Map<string, Object3D>();

  async load(url: string) {
    const response = await fetch(url);
    if (!response.ok || !response.body)
      throw new Error(`${url}: ${response.status}`);
    // Gzipped at rest so it is small on any host.
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const data = await new Response(stream).arrayBuffer();
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene } = await loader.parseAsync(data, '');
    for (const node of scene.children) {
      node.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const material = child.material as MeshStandardMaterial;
        // Pure metal only mirrors the blue sky, which turns gold green.
        if (material.metalness === 1) material.metalness = 0.62;
        child.castShadow = !material.transparent;
        child.receiveShadow = !material.transparent;
        if (material.transparent) material.depthWrite = false;
      });
      this.nodes.set(node.name, node);
    }
  }

  has(name: string) {
    return this.nodes.has(name);
  }

  /** The original node; its own transform undoes the pack's quantization. */
  node(name: string) {
    const node = this.nodes.get(name);
    if (!node) throw new Error(`No model named ${name}`);
    return node;
  }

  /** An instance that shares geometry; `colors` recolours named materials. */
  create(name: string, colors: Record<string, string> = {}) {
    const group = new Group();
    const copy = this.node(name).clone();
    const recolored = new Map<string, MeshStandardMaterial>();
    copy.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const slot = (child.material as MeshStandardMaterial).name;
      if (!(slot in colors)) return;
      let material = recolored.get(slot);
      if (!material) {
        material = (child.material as MeshStandardMaterial).clone();
        material.color.set(colors[slot]);
        recolored.set(slot, material);
      }
      child.material = material;
    });
    group.add(copy);
    return group;
  }
}
