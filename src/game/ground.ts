import {
  CircleGeometry,
  Color,
  DataUtils,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  WebGLRenderTarget,
  type Object3D,
  type TextureDataType,
  type WebGLRenderer,
} from 'three';
import { groundUniforms, MAP, mapGlsl } from './matte';

/*
 * What the rest of the game knows about the land. It is looked at from straight
 * above once: its height (for the sea, collisions and the camera), its colour,
 * and where something stands on it.
 */

const SEABED = -9;
const SIZE = 1024;
/** Pixels across the stain map, and across the copy that is read back. */
const FINE = 2048;
const COARSE = 1024;

const { half } = MAP;
const above = new OrthographicCamera(-half, half, half, -half, 1, 400);
above.position.set(MAP.x, 200, MAP.z);
above.up.set(0, 0, -1);
above.lookAt(MAP.x, 0, MAP.z);
above.updateMatrixWorld();

const target = (size: number, type: TextureDataType) =>
  new WebGLRenderTarget(size, size, {
    type,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: false,
  });

/** Draws and puts everything back as it was. */
function drawTo(
  renderer: WebGLRenderer,
  to: WebGLRenderTarget,
  scene: Scene,
  camera: OrthographicCamera,
  background: Color
) {
  const color = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  const { autoClear } = renderer;
  renderer.setClearColor(background, 1);
  renderer.autoClear = true;
  renderer.setRenderTarget(to);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.autoClear = autoClear;
  renderer.setClearColor(color, alpha);
}

/** Draws objects that already live in another scene. */
function borrow(objects: Object3D[], draw: (scene: Scene) => void) {
  const scene = new Scene();
  const homes = objects.map(({ parent }) => parent);
  const shown = objects.map(({ visible }) => visible);
  for (const object of objects) object.visible = true;
  scene.add(...objects);
  draw(scene);
  objects.forEach((object, index) => {
    homes[index]?.add(object);
    object.visible = shown[index];
  });
}

const everything = new OrthographicCamera(-1e4, 1e4, 1e4, -1e4, -1e4, 1e4);
const plain = new MeshBasicMaterial();

/** Sends an object's geometry to the graphics card before it is needed. */
export function upload(renderer: WebGLRenderer, object: Object3D) {
  const speck = target(1, UnsignedByteType);
  borrow([object], (scene) => {
    scene.overrideMaterial = plain;
    drawTo(renderer, speck, scene, everything, new Color(0));
  });
  speck.dispose();
}

const vertexShader = /* glsl */ `
  attribute vec3 color;
  varying vec3 vAt, vColor;
  varying vec2 vUv;
  void main() {
    vec4 w = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      w = instanceMatrix * w;
    #endif
    w = modelMatrix * w;
    vAt = w.xyz;
    vColor = color;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

export function surveyGround(renderer: WebGLRenderer, land: Object3D) {
  const height = target(SIZE, HalfFloatType);
  borrow([land], (scene) => {
    scene.overrideMaterial = new ShaderMaterial({
      vertexShader,
      fragmentShader: /* glsl */ `
        varying vec3 vAt;
        void main() { gl_FragColor = vec4(vAt.y, 0.0, 0.0, 1.0); }`,
    });
    // Clear colours are clamped on some drivers, so 0 counts as open sea too.
    drawTo(renderer, height, scene, above, new Color(SEABED, 0, 0));
  });
  groundUniforms.uGround.value = height.texture;
  const raw = new Uint16Array(SIZE * SIZE * 4);
  renderer.readRenderTargetPixels(height, 0, 0, SIZE, SIZE, raw);

  const heights = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < heights.length; i++)
    heights[i] = DataUtils.fromHalfFloat(raw[i * 4]);
  const read = (column: number, row: number) =>
    heights[
      Math.min(Math.max(row, 0), SIZE - 1) * SIZE +
        Math.min(Math.max(column, 0), SIZE - 1)
    ];
  /** Height of the land at a point, or 0 over the sea. */
  const heightAt = (x: number, z: number) => {
    const u = ((x - MAP.x) / (2 * half) + 0.5) * SIZE - 0.5;
    const v = (0.5 - (z - MAP.z) / (2 * half)) * SIZE - 0.5;
    if (u < 0 || v < 0 || u > SIZE - 1 || v > SIZE - 1) return 0;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = read(i, j) + (read(i + 1, j) - read(i, j)) * (u - i);
    const b = read(i, j + 1) + (read(i + 1, j + 1) - read(i, j + 1)) * (u - i);
    return Math.max(a + (b - a) * (v - j), 0);
  };

  const stain = target(FINE, UnsignedByteType);
  groundUniforms.uStain.value = stain.texture;

  /**
   * Notes the land's colour and wears it down where `buildings` touch it and
   * around `roots` (x, z, radius). Call again when more has been built.
   */
  const wear = (
    buildings: Object3D[],
    roots: readonly { x: number; z: number; r: number }[]
  ) => {
    const tint = target(FINE, UnsignedByteType);
    const marks = target(FINE, UnsignedByteType);
    const smeared = target(FINE, UnsignedByteType);
    const black = new Color(0, 0, 0);
    borrow([land], (scene) => {
      scene.overrideMaterial = new ShaderMaterial({
        vertexShader,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          void main() { gl_FragColor = vec4(sqrt(vColor), 1.0); }`,
      });
      drawTo(renderer, tint, scene, above, new Color(0.7, 0.65, 0.5));
    });

    const discs = new InstancedMesh(
      new CircleGeometry(1, 12).rotateX(-Math.PI / 2),
      undefined,
      roots.length
    );
    discs.frustumCulled = false;
    const matrix = new Matrix4();
    roots.forEach(({ x, z, r }, index) =>
      discs.setMatrixAt(
        index,
        matrix.makeScale(r, 1, r).setPosition(x, heightAt(x, z) + 0.3, z)
      )
    );
    borrow([...buildings, discs], (scene) => {
      scene.overrideMaterial = new ShaderMaterial({
        uniforms: { uGround: groundUniforms.uGround },
        side: 2,
        depthTest: false,
        vertexShader,
        fragmentShader: /* glsl */ `
          uniform sampler2D uGround;
          varying vec3 vAt;
          ${mapGlsl}
          void main() {
            float up = vAt.y - texture2D(uGround, onMap(vAt.xz)).r;
            if (up > 0.9 || up < -1.5) discard;
            gl_FragColor = vec4(1.0);
          }`,
      });
      drawTo(renderer, marks, scene, above, black);
    });
    discs.geometry.dispose();
    discs.dispose();

    const screen = new Mesh(new PlaneGeometry(2, 2));
    const scene = new Scene();
    scene.add(screen);
    const flat = new OrthographicCamera(-1, 1, 1, -1, -1, 1);
    const smear = (dx: number, dy: number) => /* glsl */ `
      float sum = 0.0, total = 0.0;
      for (int i = -8; i <= 8; i++) {
        float w = exp(-float(i * i) / 22.0);
        sum += texture2D(uMarks, vUv + vec2(${dx.toFixed(1)}, ${dy.toFixed(1)}) * float(i) * 1.7 / ${FINE.toFixed(1)}).r * w;
        total += w;
      }
      sum /= total;`;
    const pass = (
      from: WebGLRenderTarget,
      to: WebGLRenderTarget,
      body: string
    ) => {
      const material = new ShaderMaterial({
        uniforms: {
          uMarks: { value: from.texture },
          uTint: { value: tint.texture },
        },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `uniform sampler2D uMarks, uTint; varying vec2 vUv; void main() { ${body} }`,
      });
      screen.material = material as never;
      drawTo(renderer, to, scene, flat, black);
      material.dispose();
    };
    pass(marks, smeared, `${smear(1, 0)} gl_FragColor = vec4(sum);`);
    pass(
      smeared,
      stain,
      `${smear(0, 1)} gl_FragColor = vec4(texture2D(uTint, vUv).rgb, sum);`
    );
    screen.geometry.dispose();
    for (const used of [tint, marks, smeared]) used.dispose();
  };

  /** Places along the edge of the worn ground, where grass is left to grow. */
  const edges = async () => {
    const small = target(COARSE, UnsignedByteType);
    const scene = new Scene();
    const material = new ShaderMaterial({
      uniforms: { uStain: { value: stain.texture } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D uStain; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uStain, vUv).a, texture2D(uStain, vUv).rgb); }`,
    });
    const screen = new Mesh(new PlaneGeometry(2, 2), material);
    scene.add(screen);
    drawTo(renderer, small, scene, above, new Color(0));
    const data = new Uint8Array(COARSE * COARSE * 4);
    await renderer.readRenderTargetPixelsAsync(
      small,
      0,
      0,
      COARSE,
      COARSE,
      data
    );
    small.dispose();
    material.dispose();
    screen.geometry.dispose();
    const cell = (2 * half) / COARSE;
    const found: { x: number; z: number; worn: number }[] = [];
    for (let row = 0; row < COARSE; row++)
      for (let column = 0; column < COARSE; column++) {
        const at = (row * COARSE + column) * 4;
        const [worn, red, green] = [data[at], data[at + 1], data[at + 2]];
        // Only where it is green, and not in the middle of what is worn.
        if (worn > 150 || green < red * 1.04) continue;
        found.push({
          x: MAP.x + (column + 0.5) * cell - half,
          z: MAP.z - (row + 0.5) * cell + half,
          worn: worn / 255,
        });
      }
    return found;
  };

  return { heightAt, wear, edges };
}
export type Survey = ReturnType<typeof surveyGround>;
