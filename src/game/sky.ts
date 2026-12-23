import {
  BackSide,
  Color,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';

/*
 * Sky dome and sea. Both use the same `skyColor()` so the water reflects
 * exactly the sky that is drawn, day or night.
 */
export const SUN = new Vector3(0.46, 0.52, 0.72).normalize();

/** Shared by every shader; `uNight` runs from 0 (day) to 1. */
export const sharedUniforms: Record<string, IUniform> = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uSun: { value: SUN },
};

const skyGlsl = /* glsl */ `
  uniform float uNight;
  uniform vec3 uSun;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 day = mix(vec3(0.70, 0.86, 0.94), vec3(0.24, 0.55, 0.86), smoothstep(0.0, 0.42, h));
    day = mix(day, vec3(0.07, 0.27, 0.62), smoothstep(0.3, 1.0, h));
    vec3 night = mix(vec3(0.11, 0.17, 0.29), vec3(0.025, 0.05, 0.13), smoothstep(0.0, 0.5, h));
    float s = max(dot(d, uSun), 0.0);
    day += vec3(1.0, 0.86, 0.6) * (pow(s, 9.0) * 0.17 + pow(s, 90.0) * 0.28);
    night += vec3(0.5, 0.62, 0.85) * (pow(s, 12.0) * 0.07 + pow(s, 160.0) * 0.18);
    return mix(day, night, uNight);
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
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = dot(d, uSun);
        // Sun by day, a smaller moon by night.
        c += mix(vec3(6.0, 5.2, 4.0) * smoothstep(0.99935, 0.9997, s), vec3(1.0, 1.05, 1.1) * smoothstep(0.9993, 0.99945, s), uNight);
        vec3 cell = floor(d * 170.0);
        float star = step(0.9975, hash(cell)) * smoothstep(0.55, 0.1, length(fract(d * 170.0) - 0.5));
        c += star * uNight * smoothstep(0.02, 0.3, d.y) * (0.5 + hash(cell + 3.0));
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

const HAZE_DAY = new Color('#b9dcec');
const HAZE_NIGHT = new Color('#1c2a44');
export const hazeColor = (night: number, target: Color) =>
  target.lerpColors(HAZE_DAY, HAZE_NIGHT, night);

/** `shores` are (x, z, radius) of up to eight islands, for shallows and foam. */
export function createSea(shores: { x: number; z: number; r: number }[]) {
  const list = Array.from({ length: 8 }, (_, i) => {
    const shore = shores[i];
    return shore
      ? new Vector4(shore.x, shore.z, shore.r, 0)
      : new Vector4(0, 0, -1e4, 0);
  });
  const material = new ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uShores: { value: list },
      uFar: { value: 1100 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${skyGlsl}
      uniform float uTime;
      uniform float uFar;
      uniform vec4 uShores[8];
      varying vec3 vWorld;
      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
                   mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
      }
      float waves(vec2 p) {
        float t = uTime;
        return noise(p * 0.09 + vec2(t * 0.12, t * 0.05)) * 1.6
             + noise(p * 0.23 - vec2(t * 0.17, -t * 0.1)) * 0.75
             + noise(p * 0.62 + vec2(-t * 0.3, t * 0.26)) * 0.3;
      }
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 v = toEye / dist;
        vec2 p = vWorld.xz;
        float calm = exp(-dist * 0.0065);
        float e = 0.35 + dist * 0.004;
        float h = waves(p);
        vec3 n = normalize(vec3((h - waves(p + vec2(e, 0.0))) / e, mix(9.0, 2.4, calm), (h - waves(p + vec2(0.0, e))) / e));

        float shore = 1e4;
        for (int i = 0; i < 8; i++) shore = min(shore, distance(p, uShores[i].xy) - uShores[i].z);
        shore += noise(p * 0.07) * 7.0;

        vec3 deep = mix(vec3(0.012, 0.13, 0.25), vec3(0.006, 0.022, 0.055), uNight);
        vec3 shallow = mix(vec3(0.07, 0.5, 0.52), vec3(0.015, 0.075, 0.11), uNight);
        vec3 body = mix(shallow, deep, smoothstep(-6.0, 30.0, shore));
        body += h * mix(0.018, 0.005, uNight);

        float fresnel = 0.02 + 0.75 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 r = reflect(-v, n);
        r.y = abs(r.y);
        vec3 c = mix(body, skyColor(r), fresnel);
        float glint = pow(max(dot(r, uSun), 0.0), 260.0);
        c += mix(vec3(1.0, 0.9, 0.7) * 1.7, vec3(0.5, 0.6, 0.8) * 0.8, uNight) * glint;

        // Foam laps in and out along the beaches.
        float lap = sin(shore * 0.75 - uTime * 0.9 + noise(p * 0.2) * 4.0);
        float foam = smoothstep(0.55, 1.0, lap + noise(p * 0.9) * 0.5) * smoothstep(9.0, 1.0, shore) * smoothstep(-9.0, -2.0, shore);
        c = mix(c, mix(vec3(0.93, 0.97, 0.98), vec3(0.25, 0.32, 0.42), uNight), foam * 0.6);

        c = mix(c, skyColor(normalize(vec3(-v.x, 0.015, -v.z))), smoothstep(0.22, 0.95, dist / uFar));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new Mesh(new PlaneGeometry(2600, 2600), material);
  sea.rotation.x = -Math.PI / 2;
  sea.frustumCulled = false;
  return sea;
}
