import {
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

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

/** A text label as a sprite, `height` world units tall. */
export function textSprite(
  text: string,
  height: number,
  style: { ink: string; paper?: string }
) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const font = '700 44px B612, sans-serif';
  context.font = font;
  const padding = style.paper ? 22 : 8;
  canvas.width = Math.ceil(context.measureText(text).width) + padding * 2;
  canvas.height = 68;
  context.font = font;
  context.textBaseline = 'middle';
  if (style.paper) {
    context.fillStyle = style.paper;
    context.beginPath();
    context.roundRect(0, 0, canvas.width, canvas.height, 12);
    context.fill();
  }
  context.fillStyle = style.ink;
  context.fillText(text, padding, canvas.height / 2 + 3);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(
    new SpriteMaterial({ map, transparent: true, depthWrite: false })
  );
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  return sprite;
}
