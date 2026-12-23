import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  RGBAFormat,
  Vector3,
  type IUniform,
  type MeshStandardMaterial,
  type Object3D,
  type Side,
} from 'three';
import { sharedUniforms } from './sky';

/*
 * The material of everything that is not shiny: land, plants and buildings.
 * It is far cheaper than MeshStandardMaterial, takes its ambient light straight
 * from the sky's colours, and knows where the ground is, so that whatever
 * stands on it can be stained by it.
 */

/** The square of sea the islands sit in: centre and half its side. */
export const MAP = { x: 0, z: -45, half: 300 };

/** Cells of noise in one repeat of the texture. */
export const NOISE_CELLS = 32;

/**
 * Tiling gradient noise, computed once: (value, d/dx, d/dy) and in alpha a
 * second, soft noise from 0 to 1. One lookup replaces a page of arithmetic
 * per pixel, and its mipmaps keep the distance from shimmering.
 */
function noiseTexture() {
  const size = 256;
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const n = NOISE_CELLS;
  const gradients = Array.from({ length: n * n }, () => {
    const a = random() * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  const values = Array.from({ length: n * n }, random);
  const at = (x: number, y: number) => (y % n) * n + (x % n);
  let level = new Float32Array(size * size * 4);
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const x = ((column + 0.5) / size) * n;
      const y = ((row + 0.5) / size) * n;
      const i = Math.floor(x);
      const j = Math.floor(y);
      const fx = x - i;
      const fy = y - j;
      const u = fx ** 3 * (fx * (fx * 6 - 15) + 10);
      const v = fy ** 3 * (fy * (fy * 6 - 15) + 10);
      const du = 30 * fx * fx * (fx * (fx - 2) + 1);
      const dv = 30 * fy * fy * (fy * (fy - 2) + 1);
      const ga = gradients[at(i, j)];
      const gb = gradients[at(i + 1, j)];
      const gc = gradients[at(i, j + 1)];
      const gd = gradients[at(i + 1, j + 1)];
      const a = ga[0] * fx + ga[1] * fy;
      const b = gb[0] * (fx - 1) + gb[1] * fy;
      const c = gc[0] * fx + gc[1] * (fy - 1);
      const d = gd[0] * (fx - 1) + gd[1] * (fy - 1);
      const k = a - b - c + d;
      const slope = (axis: 0 | 1) =>
        ga[axis] +
        u * (gb[axis] - ga[axis]) +
        v * (gc[axis] - ga[axis]) +
        u * v * (ga[axis] - gb[axis] - gc[axis] + gd[axis]);
      const soft =
        (values[at(i, j)] * (1 - u) + values[at(i + 1, j)] * u) * (1 - v) +
        (values[at(i, j + 1)] * (1 - u) + values[at(i + 1, j + 1)] * u) * v;
      level.set(
        [
          a + u * (b - a) + v * (c - a) + u * v * k,
          slope(0) + du * (v * k + b - a),
          slope(1) + dv * (u * k + c - a),
          soft,
        ],
        (row * size + column) * 4
      );
    }
  const half = (data: Float32Array) => {
    const out = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++)
      out[i] = DataUtils.toHalfFloat(data[i]);
    return out;
  };
  const texture = new DataTexture(
    half(level),
    size,
    size,
    RGBAFormat,
    HalfFloatType
  );
  const mipmaps = [{ data: half(level), width: size, height: size }];
  for (let width = size / 2; width >= 1; width /= 2) {
    const next = new Float32Array(width * width * 4);
    for (let y = 0; y < width; y++)
      for (let x = 0; x < width; x++)
        for (let c = 0; c < 4; c++) {
          const from = (dx: number, dy: number) =>
            level[((y * 2 + dy) * width * 2 + x * 2 + dx) * 4 + c];
          next[(y * width + x) * 4 + c] =
            (from(0, 0) + from(1, 0) + from(0, 1) + from(1, 1)) / 4;
        }
    level = next;
    mipmaps.push({ data: half(level), width, height: width });
  }
  texture.mipmaps = mipmaps;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}

/** Filled in by ground.ts and by the sky. */
export const groundUniforms: Record<string, IUniform> = {
  uNoise: { value: noiseTexture() },
  /** Height of the land, in red. */
  uGround: { value: null },
  /** Its colour (square root), and in alpha how worn it is. */
  uStain: { value: null },
  /** Light from the horizon and from overhead. */
  uLow: { value: new Color() },
  uHigh: { value: new Color() },
};

export const mapGlsl = /* glsl */ `
  vec2 onMap(vec2 p) {
    return vec2((p.x - ${MAP.x.toFixed(1)}) / ${(MAP.half * 2).toFixed(1)} + 0.5, 0.5 - (p.y - ${MAP.z.toFixed(1)}) / ${(MAP.half * 2).toFixed(1)});
  }`;

export interface MatteOptions {
  /** Lets the top lean with the wind; the first metres given here hold still. */
  wind?: number;
  /** The land itself: mottled, and worn where something stands on it. */
  land?: boolean;
  /** How far up the soil creeps on what stands on the ground, in metres. */
  soil?: number;
  /** Has a `glow` attribute: light of its own, and shine in alpha (`fuse`). */
  glow?: boolean;
  /** Grass: takes the colour of the ground it grows on. */
  tuft?: boolean;
  side?: Side;
}

export function matte(options: MatteOptions) {
  const { wind, land, soil = 0, glow, tuft, side } = options;
  const material = new MeshLambertMaterial({ vertexColors: !tuft });
  if (side !== undefined) material.side = side;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, groundUniforms, {
      uTime: sharedUniforms.uTime,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uTime;
        varying vec3 vAt;
        ${glow ? 'attribute vec4 glow; varying vec4 vGlow;' : ''}
        ${tuft ? 'varying float vTall; varying vec2 vRoot;' : ''}`
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 placed = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
          ${
            wind === undefined
              ? ''
              : /* glsl */ `
          vec3 root = instanceMatrix[3].xyz;
          float tall = max(placed.y - root.y - ${wind.toFixed(2)}, 0.0);
          float gust = sin(uTime * 0.7 + root.x * 0.05 + root.z * 0.04) * 0.6 + 0.8;
          float sway = sin(uTime * 1.9 + root.x * 0.7 + root.z) + 0.35 * sin(uTime * 4.7 + placed.x * 1.6 + placed.y);
          placed.xz += vec2(0.013, 0.007) * ${tuft ? '9.0' : '1.0'} * tall * gust * (sway + 0.7);`
          }
          ${tuft ? 'vTall = position.y; vRoot = (modelMatrix * instanceMatrix[3]).xz;' : ''}
        #endif
        placed = modelMatrix * placed;
        vAt = placed.xyz;
        ${glow ? 'vGlow = glow;' : ''}
        vec4 mvPosition = viewMatrix * placed;
        gl_Position = projectionMatrix * mvPosition;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uNoise, uGround, uStain;
        uniform vec3 uLow, uHigh;
        varying vec3 vAt;
        ${glow ? 'varying vec4 vGlow;' : ''}
        ${tuft ? 'varying float vTall; varying vec2 vRoot;' : ''}
        ${mapGlsl}`
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `#include <normal_fragment_begin>
        ${tuft ? 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);' : ''}
        float upward = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        ${
          land
            ? /* glsl */ `
        vec2 lie = vAt.xz + vAt.y * vec2(0.7, 0.5);
        float mottle = texture2D(uNoise, lie * ${(0.9 / NOISE_CELLS).toFixed(5)}).a;
        float speck = texture2D(uNoise, lie * ${(3.7 / NOISE_CELLS).toFixed(5)}).a;
        diffuseColor.rgb *= 0.68 + 0.34 * mottle + 0.27 * speck;
        // Trodden earth around whatever stands here, shaded close to it.
        float worn = texture2D(uStain, onMap(vAt.xz)).a;
        float bare = smoothstep(0.1, 0.34, worn + (mottle - 0.5) * 0.22 + (speck - 0.5) * 0.2) * smoothstep(0.02, 0.1, worn);
        float bright = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        vec3 earth = mix(vec3(0.3, 0.2, 0.105), diffuseColor.rgb, 0.22) * (0.7 + 0.5 * speck) * clamp(bright * 5.0, 0.6, 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, earth, bare * 0.95);
        diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.32, 0.8, worn);`
            : ''
        }
        ${
          soil
            ? /* glsl */ `
        // Soil and growth creep up from the ground in an uneven edge.
        vec2 here = onMap(vAt.xz);
        float above = vAt.y - texture2D(uGround, here).r;
        if (above < ${(soil * 2).toFixed(2)}) {
          float ragged = texture2D(uNoise, (vAt.xz + vAt.y * vec2(0.6, 0.8)) * 0.075).a;
          float fine = texture2D(uNoise, (vAt.xz + vAt.yy) * 0.21).a;
          float cover = 1.0 - smoothstep(0.0, ${soil.toFixed(2)} * (0.35 + 0.95 * ragged + 0.5 * fine), above);
          cover *= 1.0 - smoothstep(0.75, 0.95, upward);
          vec3 dirt = texture2D(uStain, here).rgb;
          dirt = mix(dirt * dirt, vec3(0.3, 0.2, 0.105), 0.55) * (0.55 + 0.35 * fine);
          diffuseColor.rgb = mix(diffuseColor.rgb, dirt, cover * 0.94);
          diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, ${(soil * 1.8).toFixed(2)}, above);
        }`
            : ''
        }
        ${
          tuft
            ? /* glsl */ `
        vec3 turf = texture2D(uStain, onMap(vRoot)).rgb;
        diffuseColor.rgb *= turf * turf * mix(0.55, 1.75, vTall) * mix(vec3(1.0), vec3(1.12, 1.08, 0.7), vTall);`
            : ''
        }`
      )
      .replace(
        '#include <lights_fragment_begin>',
        /* glsl */ `#include <lights_fragment_begin>
        irradiance += PI * mix(uLow, uHigh, upward * 0.5 + 0.5);`
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `${
          glow
            ? `
        // Windows and paint catch a little of the sky.
        vec3 seen = normalize(vViewPosition);
        float edge = pow(1.0 - max(dot(normal, seen), 0.0), 4.0);
        float skyward = dot(reflect(-seen, normal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        outgoingLight += mix(uLow, uHigh, max(skyward, 0.0)) * vGlow.a * (0.07 + 0.7 * edge);
        outgoingLight += vGlow.rgb * vGlow.rgb * 6.0;`
            : ''
        }
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () =>
    `matte ${wind} ${land} ${soil} ${glow} ${tuft}`;
  return material;
}

/**
 * Bakes any number of opaque models, in place, into one geometry for `matte({
 * glow: true })`: a village becomes a single draw.
 */
export function fuse(objects: Object3D[]) {
  const parts: Mesh[] = [];
  for (const object of objects) {
    object.updateMatrixWorld(true);
    object.traverse((child) => {
      if (
        child instanceof Mesh &&
        !(child.material as MeshStandardMaterial).transparent
      )
        parts.push(child);
    });
  }
  let vertices = 0;
  let corners = 0;
  for (const { geometry } of parts) {
    vertices += geometry.attributes.position.count;
    corners += geometry.index!.count;
  }
  const position = new Float32Array(vertices * 3);
  const normal = new Int8Array(vertices * 4);
  const color = new Uint8Array(vertices * 4);
  const glow = new Uint8Array(vertices * 4);
  const index = new Uint32Array(corners);
  const point = new Vector3();
  const turn = new Matrix3();
  const byte = (value: number) =>
    Math.round(Math.min(Math.max(value, 0), 1) * 255);
  let v = 0;
  let c = 0;
  for (const { geometry, material: any, matrixWorld } of parts) {
    const material = any as MeshStandardMaterial;
    const { attributes } = geometry;
    const { color: base, emissive, emissiveIntensity, roughness } = material;
    const shine =
      material.metalness > 0.3
        ? 130
        : roughness < 0.35
          ? 210
          : roughness < 0.6
            ? 50
            : 0;
    const light = [emissive.r, emissive.g, emissive.b].map((value) =>
      byte(Math.sqrt((value * emissiveIntensity) / 6))
    );
    turn.getNormalMatrix(matrixWorld);
    for (let i = 0; i < geometry.index!.count; i++)
      index[c++] = v + geometry.index!.getX(i);
    for (let i = 0; i < attributes.position.count; i++, v++) {
      point
        .fromBufferAttribute(attributes.position, i)
        .applyMatrix4(matrixWorld)
        .toArray(position, v * 3);
      point.fromBufferAttribute(attributes.normal, i).applyMatrix3(turn);
      point
        .normalize()
        .multiplyScalar(127)
        .round()
        .toArray(normal, v * 4);
      const tint = attributes.color;
      color.set(
        [
          byte(base.r * (tint?.getX(i) ?? 1)),
          byte(base.g * (tint?.getY(i) ?? 1)),
          byte(base.b * (tint?.getZ(i) ?? 1)),
          255,
        ],
        v * 4
      );
      glow.set(light, v * 4);
      glow[v * 4 + 3] = shine;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('color', new BufferAttribute(color, 4, true));
  geometry.setAttribute('glow', new BufferAttribute(glow, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}
