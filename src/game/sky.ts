import {
  BackSide,
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  HalfFloatType,
  DataUtils,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderTarget,
  LinearFilter,
  type IUniform,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/*
 * Sky dome and sea. Both use the same `skyColor()`, so the water reflects
 * exactly the sky that is drawn at any hour.
 */

/** Direction of whatever casts the shadows: the sun, or the moon at night. */
export const LIGHT = new Vector3(0.46, 0.52, 0.72).normalize();
const MOON = new Vector3(0.42, 0.62, 0.66).normalize();

/** Shared by every shader; `setSun` keeps the sky ones up to date. */
export const sharedUniforms: Record<string, IUniform> = {
  uTime: { value: 0 },
  /** 0 by day, 1 at night. */
  uNight: { value: 0 },
  uSun: { value: new Vector3(0, 1, 0) },
  uMoon: { value: MOON },
  uLight: { value: LIGHT },
  uZenith: { value: new Color() },
  uMiddle: { value: new Color() },
  uHorizon: { value: new Color() },
  uGlow: { value: new Color() },
  uSunlight: { value: new Color() },
};

type Rgb = [number, number, number];
interface Hour {
  at: number;
  zenith: Rgb;
  middle: Rgb;
  horizon: Rgb;
  /** Added towards the sun, low over the sea. */
  glow: Rgb;
  /** Colour and strength of the light that falls on things. */
  light: Rgb;
  power: number;
  ambient: number;
}

/** The sky by the sun's elevation in degrees. */
const hours: Hour[] = [
  {
    at: -14,
    zenith: [0.02, 0.042, 0.115],
    middle: [0.045, 0.085, 0.19],
    horizon: [0.11, 0.17, 0.29],
    glow: [0, 0, 0],
    light: [0.58, 0.72, 1],
    power: 1.25,
    ambient: 1.75,
  },
  {
    at: -7,
    zenith: [0.035, 0.07, 0.19],
    middle: [0.1, 0.13, 0.29],
    horizon: [0.27, 0.23, 0.34],
    glow: [0.42, 0.13, 0.08],
    light: [0.66, 0.68, 0.95],
    power: 0.95,
    ambient: 1.6,
  },
  {
    at: -1,
    zenith: [0.09, 0.19, 0.42],
    middle: [0.31, 0.34, 0.52],
    horizon: [0.72, 0.5, 0.44],
    glow: [0.95, 0.36, 0.12],
    light: [1, 0.55, 0.32],
    power: 1.3,
    ambient: 1.15,
  },
  {
    at: 5,
    zenith: [0.13, 0.31, 0.62],
    middle: [0.4, 0.52, 0.7],
    horizon: [0.86, 0.7, 0.56],
    glow: [0.85, 0.42, 0.16],
    light: [1, 0.7, 0.42],
    power: 2.5,
    ambient: 0.9,
  },
  {
    at: 16,
    zenith: [0.09, 0.3, 0.66],
    middle: [0.28, 0.54, 0.82],
    horizon: [0.73, 0.83, 0.88],
    glow: [0.4, 0.27, 0.12],
    light: [1, 0.87, 0.68],
    power: 3,
    ambient: 0.78,
  },
  {
    at: 34,
    zenith: [0.07, 0.27, 0.62],
    middle: [0.24, 0.55, 0.86],
    horizon: [0.7, 0.86, 0.94],
    glow: [0.2, 0.15, 0.08],
    light: [1, 0.94, 0.84],
    power: 3,
    ambient: 0.75,
  },
];

export interface Daylight {
  night: number;
  power: number;
  ambient: number;
  light: Color;
  haze: Color;
}

/** Points the sky, sea and lights at one moment of the day. */
export function setSun(
  { elevation, direction }: { elevation: number; direction: Vector3 },
  out: Daylight
) {
  let index = hours.findIndex(({ at }) => at > elevation);
  if (index < 0) index = hours.length;
  const a = hours[Math.max(index - 1, 0)];
  const b = hours[Math.min(index, hours.length - 1)];
  const t = a === b ? 0 : (elevation - a.at) / (b.at - a.at);
  const mix = (
    key: 'zenith' | 'middle' | 'horizon' | 'glow' | 'light',
    to: Color
  ) => to.setRGB(...(a[key].map((v, i) => v + (b[key][i] - v) * t) as Rgb));
  mix('zenith', sharedUniforms.uZenith.value);
  mix('middle', sharedUniforms.uMiddle.value);
  mix('horizon', sharedUniforms.uHorizon.value);
  mix('glow', sharedUniforms.uGlow.value);
  mix('light', out.light);
  out.power = a.power + (b.power - a.power) * t;
  out.ambient = a.ambient + (b.ambient - a.ambient) * t;
  out.night = Math.min(Math.max((2 - elevation) / 10, 0), 1);
  out.haze
    .copy(sharedUniforms.uHorizon.value)
    .lerp(sharedUniforms.uMiddle.value, 0.18);
  sharedUniforms.uNight.value = out.night;
  sharedUniforms.uSun.value.copy(direction);
  // Below about 12 degrees shadows get endless, so the light stays above that,
  // and the moon takes over once the sun is well down.
  if (elevation < -5) LIGHT.copy(MOON);
  else {
    LIGHT.copy(direction);
    LIGHT.y = 0;
    LIGHT.normalize().multiplyScalar(0.96);
    LIGHT.y = Math.max(direction.y, 0.24);
    LIGHT.normalize();
  }
  sharedUniforms.uSunlight.value
    .copy(out.light)
    .multiplyScalar(elevation < -5 ? 0.5 : 1);
}

const skyGlsl = /* glsl */ `
  uniform float uNight;
  uniform vec3 uSun, uMoon, uLight, uZenith, uMiddle, uHorizon, uGlow;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uMiddle, smoothstep(0.0, 0.34, h));
    c = mix(c, uZenith, smoothstep(0.2, 0.95, h));
    // The glow hugs the horizon under a low sun and pales away from it.
    float s = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 0.0);
    c += uGlow * (0.25 + 0.75 * s * s * s) * exp(-h * 5.5) * smoothstep(-0.2, 0.6, s + 0.3);
    float near = max(dot(d, uSun), 0.0);
    c += vec3(1.0, 0.84, 0.6) * (pow(near, 9.0) * 0.13 + pow(near, 90.0) * 0.26) * (1.0 - uNight);
    float moon = max(dot(d, uMoon), 0.0);
    c += vec3(0.5, 0.62, 0.85) * (pow(moon, 12.0) * 0.07 + pow(moon, 160.0) * 0.18) * uNight;
    return c;
  }
`;

export function createSky() {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${skyGlsl}
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        // Clipped at the sea, so a setting sun really sinks.
        float above = smoothstep(-0.004, 0.004, d.y);
        c += vec3(6.0, 4.6, 3.0) * smoothstep(0.99935, 0.9997, dot(d, uSun)) * above;
        c += vec3(1.0, 1.05, 1.1) * smoothstep(0.9993, 0.99945, dot(d, uMoon)) * uNight;
        vec3 cell = floor(d * 170.0);
        float star = step(0.9975, hash(cell)) * smoothstep(0.55, 0.1, length(fract(d * 170.0) - 0.5));
        float twinkle = 0.75 + 0.25 * sin(uTime * (1.0 + 3.0 * hash(cell + 7.0)) + hash(cell) * 40.0);
        c += star * twinkle * uNight * uNight * smoothstep(0.02, 0.3, d.y) * (0.5 + hash(cell + 3.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(10, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

/** The sky alone, for baking the environment map. */
export function skyScene() {
  const scene = new Scene();
  scene.add(createSky());
  return scene;
}

// --- ground ---------------------------------------------------------------------

/** The square of sea the islands sit in: centre and half its side. */
const MAP = { x: 0, z: -45, half: 300 };
const SEABED = -9;

/**
 * Looks straight down on the islands once and keeps their height: as a texture
 * for the sea (depth, surf) and as numbers for flying and the camera.
 */
export function surveyGround(renderer: WebGLRenderer, ground: Object3D) {
  const size = 1024;
  const target = new WebGLRenderTarget(size, size, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: false,
  });
  const scene = new Scene();
  scene.overrideMaterial = new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying float vHeight;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vHeight = w.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying float vHeight;
      void main() { gl_FragColor = vec4(vHeight, 0.0, 0.0, 1.0); }`,
  });
  const { half } = MAP;
  const camera = new OrthographicCamera(-half, half, half, -half, 1, 400);
  camera.position.set(MAP.x, 200, MAP.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(MAP.x, 0, MAP.z);
  const parent = ground.parent;
  scene.add(ground);
  const color = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(new Color(SEABED, 0, 0), 1);
  // Clear colours are clamped on some drivers, so 0 counts as open sea too.
  renderer.setRenderTarget(target);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  renderer.autoClear = false;
  const raw = new Uint16Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, raw);
  renderer.setRenderTarget(null);
  renderer.setClearColor(color, alpha);
  parent?.add(ground);

  const heights = new Float32Array(size * size);
  for (let i = 0; i < heights.length; i++)
    heights[i] = DataUtils.fromHalfFloat(raw[i * 4]);
  const read = (column: number, row: number) =>
    heights[
      Math.min(Math.max(row, 0), size - 1) * size +
        Math.min(Math.max(column, 0), size - 1)
    ];
  /** Height of the land at a point, or 0 over the sea. */
  const heightAt = (x: number, z: number) => {
    const u = ((x - MAP.x) / (2 * half) + 0.5) * size - 0.5;
    const v = (0.5 - (z - MAP.z) / (2 * half)) * size - 0.5;
    if (u < 0 || v < 0 || u > size - 1 || v > size - 1) return 0;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = read(i, j) + (read(i + 1, j) - read(i, j)) * (u - i);
    const b = read(i, j + 1) + (read(i + 1, j + 1) - read(i, j + 1)) * (u - i);
    return Math.max(a + (b - a) * (v - j), 0);
  };
  return { texture: target.texture, heightAt };
}
export type Survey = ReturnType<typeof surveyGround>;

// --- sea -------------------------------------------------------------------------

export function createSea(survey: Survey) {
  const uniforms: Record<string, IUniform> = {
    ...sharedUniforms,
    uGround: { value: survey.texture },
    uMirror: { value: 0 },
    uFar: { value: 1100 },
  };
  const sea = new Reflector(new PlaneGeometry(2600, 2600), {
    textureWidth: 8,
    textureHeight: 8,
    clipBias: 0.02,
    multisample: 0,
    shader: {
      name: 'Sea',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec3 vWorld;
        varying vec4 vMirror;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vMirror = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${skyGlsl}
        uniform vec3 uSunlight;
        uniform float uTime, uFar, uMirror;
        uniform sampler2D uGround, tDiffuse;
        varying vec3 vWorld;
        varying vec4 vMirror;

        vec2 hash2(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
        }
        /** Gradient noise with its slope: (value, d/dx, d/dy). */
        vec3 noised(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
          vec2 ga = hash2(i), gb = hash2(i + vec2(1, 0)), gc = hash2(i + vec2(0, 1)), gd = hash2(i + vec2(1, 1));
          float va = dot(ga, f), vb = dot(gb, f - vec2(1, 0)), vc = dot(gc, f - vec2(0, 1)), vd = dot(gd, f - vec2(1, 1));
          return vec3(
            va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd),
            ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
              + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va)
          );
        }

        void main() {
          vec3 toEye = cameraPosition - vWorld;
          float dist = length(toEye);
          vec3 v = toEye / dist;
          vec2 p = vWorld.xz;

          // Swell down to ripples. Each octave turns, shrinks and hurries, and
          // drops out once its waves are smaller than a pixel.
          vec3 h = vec3(0.0);
          float scale = 0.055, height = 1.25;
          vec2 drift = vec2(0.11, 0.05);
          mat2 turn = mat2(0.8, 0.6, -0.6, 0.8), back = mat2(1.0);
          vec2 q = p;
          float width = dist * 0.0016 / max(v.y, 0.06);
          for (int i = 0; i < WAVES; i++) {
            float keep = smoothstep(1.1, 0.25, width * scale);
            vec3 n = noised(q * scale + drift * uTime * (1.0 + float(i) * 0.55));
            // Sharpen the crests.
            float crest = 1.0 - abs(n.x) * 1.6;
            h.x += (crest - 0.6) * height * keep;
            h.yz += back * (-sign(n.x) * 1.6 * n.yz) * scale * height * keep;
            q = turn * q;
            back = back * transpose(turn);
            drift = turn * drift * 1.12;
            scale *= 2.13;
            height *= 0.43;
          }

          vec2 map = vec2((p.x - ${MAP.x.toFixed(1)}) / ${(MAP.half * 2).toFixed(1)} + 0.5, 0.5 - (p.y - ${MAP.z.toFixed(1)}) / ${(MAP.half * 2).toFixed(1)});
          float ground = texture2D(uGround, map).r;
          bool charted = all(greaterThan(map, vec2(0.0))) && all(lessThan(map, vec2(1.0))) && ground != 0.0;
          float depth = charted ? max(-ground, 0.0) : 9.0;
          depth = depth < 5.3 ? depth : mix(depth, 9.0, smoothstep(5.3, 5.5, depth));

          // Calm in the shallows and flat towards the horizon.
          float steep = mix(0.35, 1.0, smoothstep(0.0, 3.0, depth)) * mix(0.25, 0.62, exp(-dist * 0.004));
          vec3 n = normalize(vec3(-h.y * steep, 1.0, -h.z * steep));

          // Look through the surface: sand fades to blue as it gets deeper.
          float light = mix(1.0, 0.13, uNight);
          float path = depth / max(v.y * 0.75 + 0.25, 0.2);
          vec3 through = exp(-path * vec3(0.95, 0.27, 0.2));
          vec3 sand = vec3(0.62, 0.55, 0.38) * (0.94 + 0.1 * h.x);
          vec3 water = mix(vec3(0.02, 0.24, 0.33), vec3(0.01, 0.105, 0.21), smoothstep(1.0, 8.0, depth));
          vec3 body = (sand * through + water * (1.0 - through)) * light * mix(vec3(1.0), uSunlight, 0.35);
          // Light glowing through the crests.
          body += vec3(0.02, 0.13, 0.13) * max(h.x - 0.1, 0.0) * light * (0.4 + 0.6 * max(dot(-v, uLight), 0.0));

          float facing = max(dot(n, v), 0.0);
          float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0) * 0.82;
          vec3 r = reflect(-v, n);
          r.y = abs(r.y);
          vec3 mirror = skyColor(normalize(r));
          if (uMirror > 0.0) {
            vec2 uv = vMirror.xy / vMirror.w + n.xz * vec2(0.09, 0.16) * smoothstep(0.0, 30.0, dist);
            mirror = mix(mirror, texture2D(tDiffuse, clamp(uv, 0.002, 0.998)).rgb, 0.92);
          }
          vec3 c = mix(body, mirror, fresnel);

          // Sun glitter: tight sparks near the eye, a broad path further out.
          vec3 half_ = normalize(uLight + v);
          float spec = max(dot(n, half_), 0.0);
          float glitter = pow(spec, 900.0) * 2.4 * exp(-dist * 0.006) + pow(spec, 260.0) * 0.26;
          c += uSunlight * glitter * mix(1.0, 0.45, uNight);

          // Surf: bands rolling in over the last metre and a half of water.
          vec3 curl = noised(p * 0.35 + uTime * 0.12);
          vec3 fizz = noised(p * 1.7 - uTime * 0.2);
          float roll = sin(depth * 4.6 + uTime * 0.85 + curl.x * 2.6);
          float surf = smoothstep(0.45, 1.0, roll + fizz.x * 0.9) * smoothstep(1.5, 0.35, depth);
          surf = max(surf, smoothstep(0.26, 0.05, depth + fizz.x * 0.16));
          // And a few whitecaps out at sea.
          float cap = smoothstep(0.66, 0.86, h.x + fizz.x * 0.3) * smoothstep(3.0, 6.0, depth) * exp(-dist * 0.006);
          vec3 foam = mix(vec3(0.95, 0.97, 0.98) * mix(vec3(1.0), uSunlight, 0.4), vec3(0.2, 0.26, 0.36), uNight);
          c = mix(c, foam, clamp(surf * 0.8 + cap * 0.55, 0.0, 0.9));

          c = mix(c, skyColor(normalize(vec3(-v.x, 0.012, -v.z))), smoothstep(0.2, 0.95, dist / uFar));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  sea.rotation.x = -Math.PI / 2;
  sea.frustumCulled = false;
  const material = sea.material as ShaderMaterial;
  // Reflector copies the uniforms it is given; share the live ones instead.
  material.uniforms = {
    ...uniforms,
    tDiffuse: material.uniforms.tDiffuse,
    textureMatrix: material.uniforms.textureMatrix,
  };
  const render = sea.onBeforeRender;
  const setQuality = (
    waves: number,
    mirror: number,
    width: number,
    height: number
  ) => {
    if (material.defines?.WAVES !== waves) {
      material.defines = { ...material.defines, WAVES: waves };
      material.needsUpdate = true;
    }
    uniforms.uMirror.value = mirror > 0 ? 1 : 0;
    sea.onBeforeRender = mirror > 0 ? render : () => {};
    if (mirror > 0)
      sea
        .getRenderTarget()
        .setSize(Math.round(width * mirror), Math.round(height * mirror));
  };
  material.defines = { WAVES: 4 };
  return { sea, setQuality };
}
