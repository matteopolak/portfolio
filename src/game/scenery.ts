import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import scatter from './scatter.json';
import { fuse, matte } from './matte';
import { sharedUniforms } from './sky';
import { unpacked, type Models } from './models';
import type { Survey } from './ground';

/** Where the islands sit. */
export const ISLANDS = {
  home: { x: 0, z: 0, r: 52, turn: 0 },
  school: { x: -138, z: 34, r: 44, turn: 0 },
  peak: { x: -165, z: -165, r: 58, turn: 0.6 },
  twins: { x: 165, z: -112, r: 36, turn: 0 },
  cay: { x: 110, z: 62, r: 20, turn: 0 },
  volcano: { x: 122, z: -268, r: 44, turn: 0 },
  mesa: { x: -88, z: 160, r: 40, turn: 0.4 },
  hamlet: { x: 48, z: 152, r: 34, turn: 0 },
} as const;
type IslandName = keyof typeof ISLANDS;

/** What grows where: conifers, then broadleaves, picked by turns. */
const FLORA: Record<IslandName, [string[], string[]]> = {
  home: [
    ['pine', 'fir'],
    ['oak', 'oak', 'birch'],
  ],
  school: [['pine'], ['maple', 'oak', 'maple', 'birch']],
  peak: [['fir', 'pine', 'fir'], ['birch']],
  twins: [
    ['pine', 'fir'],
    ['oak', 'birch', 'oak', 'maple'],
  ],
  cay: [['palm'], ['palm']],
  volcano: [['fir'], ['oak']],
  mesa: [['cactus'], ['cactus']],
  hamlet: [['pine'], ['oak', 'birch', 'maple']],
};

/** Something solid: an upright cylinder. */
export interface Solid {
  x: number;
  z: number;
  r: number;
  top: number;
  /** Trees also hide the view; low bushes and rocks do not. */
  tree?: boolean;
}

const HOUSES: {
  x: number;
  z: number;
  turn: number;
  wall: string;
  roof: string;
}[] = [
  { x: -9.5, z: 3.5, turn: 0.25, wall: '#e9b44c', roof: '#7b3b2e' },
  { x: -2.6, z: 5.4, turn: 0.05, wall: '#d9614c', roof: '#4a5560' },
  { x: 4.6, z: 5.2, turn: -0.08, wall: '#6fa8c9', roof: '#7b3b2e' },
  { x: 11, z: 2.6, turn: -0.4, wall: '#f3efe4', roof: '#3f6b57' },
  { x: -6.2, z: -4.6, turn: 0.5, wall: '#8fb996', roof: '#5b4038' },
];

const UP = new Vector3(0, 1, 0);

/** Metres from the edge of an island at which its light copies take over. */
const FAR = 62;
/** Grass is only drawn this close to an island. */
const GRASS = 40;

/** Something with a detailed and a light version, swapped by distance. */
interface Detail {
  island: IslandName;
  near: Mesh[];
  far: Mesh[];
}

const inPlace = (
  model: Object3D,
  x: number,
  y: number,
  z: number,
  turn = 0
) => {
  model.position.set(x, y, z);
  model.rotation.y = turn;
  return model;
};

/** A clump of grass: blades that fan out, one metre tall before scaling. */
function tuftGeometry() {
  const position: number[] = [];
  const index: number[] = [];
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + i * 0.7;
    const lean = 0.2 + ((i * 7) % 5) * 0.09;
    const tall = 0.62 + ((i * 3) % 4) * 0.125;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const w = 0.07;
    const row = (out: number, up: number, half: number) =>
      position.push(
        x * out - z * half,
        up,
        z * out + x * half,
        x * out + z * half,
        up,
        z * out - x * half
      );
    const v = position.length / 3;
    row(0.05, -0.15, w);
    row(0.05 + lean * 0.4, tall * 0.6, w * 0.7);
    position.push(x * (0.05 + lean * 1.25), tall, z * (0.05 + lean * 1.25));
    index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function createScenery(world: Models) {
  const group = new Group();
  const land = new Group();
  const solids: Solid[] = [];
  const details: Detail[] = [];
  /** Everything that stands on the ground, for wearing it down. */
  const standing: Object3D[] = [];
  const terrain = matte({ land: true });
  const walls = matte({ glow: true, soil: 0.42, side: DoubleSide });

  // From afar the edge of the soil is thinner than a pixel.
  const farWalls = matte({ glow: true, side: DoubleSide });

  for (const [name, place] of Object.entries(ISLANDS)) {
    const island = world.create(name);
    inPlace(island, place.x, 0, place.z, place.turn);
    island.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.material = terrain;
      child.castShadow = ['peak', 'twins', 'volcano', 'mesa'].includes(name);
    });
    land.add(island);
  }
  group.add(land);

  /** Puts finished models on an island, fused into one mesh per distance. */
  const raise = (island: IslandName, near: Object3D[], far: Object3D[]) => {
    const [close, distant] = [near, far].map((models) => {
      const mesh = new Mesh(fuse(models), models === near ? walls : farWalls);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      return mesh;
    });
    close.castShadow = true;
    distant.visible = false;
    standing.push(close);
    details.push({ island, near: [close], far: [distant] });
    // Glass cannot be fused; it is only worth drawing up close.
    const panes: Mesh[] = [];
    for (const model of near)
      model.traverse((child) => {
        if (
          child instanceof Mesh &&
          (child.material as MeshStandardMaterial).transparent
        )
          panes.push(child);
      });
    for (const pane of panes) {
      group.attach(pane);
      details.push({ island, near: [pane], far: [] });
    }
  };
  const { school } = ISLANDS;
  const pair = (name: string) => [name, `${name}_far`] as const;
  {
    const [near, far] = pair('airfield').map((name) =>
      inPlace(world.create(name), 0, 3.2, 0)
    );
    const [tower, small] = pair('lighthouse').map((name) =>
      inPlace(world.create(name), -24, 4.4, -16)
    );
    raise('home', [near, tower], [far, small]);
    const [hall, model] = pair('campus').map((name) =>
      inPlace(world.create(name), school.x, 4.55, school.z)
    );
    raise('school', [hall], [model]);
  }
  solids.push(
    { x: -24, z: -16, r: 2.6, top: 20 },
    { x: 9.5, z: 8, r: 2.4, top: 13.5 },
    { x: 17.5, z: -8, r: 5.4, top: 8.2 },
    { x: -147, z: 32, r: 5.5, top: 13 },
    { x: -129, z: 32, r: 5.5, top: 13 },
    { x: -138, z: 33, r: 5.5, top: 20 }
  );

  // The lighthouse's two beams, seen only at night.
  const beam = new Group();
  const beamMaterial = new ShaderMaterial({
    uniforms: { uNight: sharedUniforms.uNight },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying float vAlong; varying vec3 vNormal2; varying vec3 vView;
      void main() {
        vAlong = uv.y;
        vNormal2 = normalize(normalMatrix * normal);
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight; varying float vAlong; varying vec3 vNormal2; varying vec3 vView;
      void main() {
        float soft = pow(abs(dot(vNormal2, vView)), 1.6);
        gl_FragColor = vec4(1.0, 0.9, 0.62, soft * vAlong * vAlong * 0.34 * uNight);
      }`,
  });
  const cone = new CylinderGeometry(0.35, 7, 90, 24, 1, true);
  cone.translate(0, -45, 0).rotateX(-Math.PI / 2);
  for (const turn of [0, Math.PI]) {
    const ray = new Mesh(cone, beamMaterial);
    ray.rotation.y = turn;
    beam.add(ray);
  }
  beam.position.set(-24, 17.8, -16);
  group.add(beam);

  // Plants and rocks: one draw per species and island.
  const matrix = new Matrix4();
  const euler = new Euler();
  const spin = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const tint = new Color();
  const beds = new Map<string, { at: Vector3; size: number }[]>();
  const roots: { x: number; z: number; r: number }[] = [];
  for (const [name, list] of Object.entries(scatter)) {
    const place = ISLANDS[name as IslandName];
    list.forEach(([x, y, z, size, kind], index) => {
      // Nothing grows in the crater.
      if (name === 'volcano' && Math.hypot(x, z) < 14) return;
      const at = new Vector3(x, y, z).applyAxisAngle(UP, place.turn);
      at.x += place.x;
      at.z += place.z;
      const choice = FLORA[name as IslandName][kind];
      const species =
        kind === 2
          ? 'bush'
          : kind === 3
            ? 'rock'
            : choice[index % choice.length];
      if (kind === 2 && name === 'mesa' && index % 3) return;
      const bed = `${name} ${species}`;
      if (!beds.has(bed)) beds.set(bed, []);
      roots.push({ x: at.x, z: at.z, r: size * (kind < 2 ? 0.75 : 0.95) });
      beds.get(bed)!.push({ at, size: kind < 2 ? size * 1.5 : size * 1.3 });
      if (kind < 2)
        solids.push({
          x: at.x,
          z: at.z,
          r: size * 1.25,
          top: at.y + size * (species === 'cactus' ? 4.6 : 6.2),
          tree: true,
        });
    });
  }
  const plants: { mesh: InstancedMesh; total: number }[] = [];
  const foliage = new Map(
    ['tree', 'bush', 'rock'].map((kind) => [
      kind,
      matte({
        soil: kind === 'tree' ? 0.5 : 0.32,
        ...(kind === 'rock' ? {} : { wind: kind === 'bush' ? 0.2 : 1.4 }),
        side: DoubleSide,
      }),
    ])
  );
  const shapes = new Map<string, BufferGeometry[]>();
  const shapesOf = (name: string) => {
    if (!shapes.has(name)) {
      const found: BufferGeometry[] = [];
      // Unpacked first, so the wind can work in metres.
      world.node(name).traverse((child) => {
        if (child instanceof Mesh) found.push(unpacked(child));
      });
      shapes.set(name, found);
    }
    return shapes.get(name)!;
  };
  for (const [key, bedSpots] of beds) {
    const [island, species] = key.split(' ');
    // Mixed, so drawing only the first part thins the island evenly.
    const spots = bedSpots
      .map((spot, index) => ({ spot, order: (index * 0.618034) % 1 }))
      .sort((a, b) => a.order - b.order)
      .map(({ spot }) => spot);
    const material =
      foliage.get(species) ??
      foliage.get(species === 'cactus' ? 'rock' : 'tree')!;
    const [near, far] = pair(species).map((name) =>
      shapesOf(name).map((geometry) => {
        const bed = new InstancedMesh(geometry, material, spots.length);
        spots.forEach(({ at, size }, index) => {
          spin.setFromEuler(euler.set(0, index * 2.4, 0));
          matrix.compose(
            position.copy(at),
            spin,
            scale.set(size, size * (0.9 + ((index * 13) % 7) * 0.035), size)
          );
          bed.setMatrixAt(index, matrix);
          const shade = 0.84 + ((index * 37) % 17) / 50;
          bed.setColorAt(
            index,
            tint.setRGB(
              shade * (0.95 + ((index * 11) % 5) * 0.025),
              shade,
              shade * 0.94
            )
          );
        });
        bed.receiveShadow = true;
        bed.castShadow = name === species;
        bed.visible = name === species;
        bed.computeBoundingSphere();
        group.add(bed);
        plants.push({ mesh: bed, total: spots.length });
        return bed;
      })
    );
    details.push({ island: island as IslandName, near, far });
  }

  // Clouds: soft at the edges, drifting slowly.
  const cloudMaterial = new MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    emissive: '#8fb3cc',
    emissiveIntensity: 0.32,
    fog: false,
  });
  cloudMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge = abs(dot(normalize(vNormal), normalize(vViewPosition)));
      diffuseColor.a *= smoothstep(0.02, 0.6, edge);
      #include <opaque_fragment>`
    );
  };
  const CLOUDS = 26;
  const clouds = Array.from({ length: CLOUDS }, (_, i) => {
    const a = i * 2.39996;
    const r = 110 + Math.sqrt(i) * 88;
    return {
      at: new Vector3(
        Math.cos(a) * r,
        74 + ((i * 29) % 38) + r * 0.05,
        Math.sin(a) * r - 80
      ),
      turn: i * 1.3,
      size: 1.2 + ((i * 7) % 5) * 0.28 + r * 0.0012,
    };
  });
  const banks = [0, 1, 2].flatMap((kind) =>
    shapesOf(`cloud${kind}`).map((geometry) => {
      const mesh = new InstancedMesh(
        geometry,
        cloudMaterial,
        Math.ceil((CLOUDS - kind) / 3)
      );
      mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, kind };
    })
  );

  // Boats. The bow is +Z; each follows its own circle.
  interface Sailing {
    boat: Group;
    x: number;
    z: number;
    r: number;
    pace: number;
    heel: number;
    wake?: Mesh;
  }
  const boats: Sailing[] = [];
  const wakeMaterial = new ShaderMaterial({
    uniforms: { uTime: sharedUniforms.uTime, uNight: sharedUniforms.uNight },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uNight; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float back = 1.0 - vUv.y;
        float x = abs(vUv.x - 0.5) * 2.0;
        float spread = 0.12 + back * 0.8;
        float arms = smoothstep(0.16, 0.0, abs(x - spread));
        float churn = smoothstep(0.22, 0.0, x) * exp(-back * 3.0);
        float froth = noise(vec2(vUv.x * 26.0, back * 34.0 - uTime * 5.0));
        float a = (arms * 0.55 + churn) * smoothstep(0.25, 0.8, froth) * pow(1.0 - back, 1.4);
        gl_FragColor = vec4(mix(vec3(0.95), vec3(0.3, 0.36, 0.46), uNight), a * 0.85);
        #include <colorspace_fragment>
      }`,
  });
  const launch = (
    boat: Group,
    size: number,
    route: [x: number, z: number, r: number, pace: number],
    heel: number,
    wake = 0
  ) => {
    boat.scale.setScalar(size);
    boat.rotation.order = 'YXZ';
    group.add(boat);
    const [x, z, r, pace] = route;
    const sailing: Sailing = { boat, x, z, r, pace, heel };
    if (wake) {
      const trail = new Mesh(
        new PlaneGeometry(wake * 0.55, wake)
          .rotateX(-Math.PI / 2)
          .rotateY(Math.PI),
        wakeMaterial
      );
      trail.geometry.translate(0, 0, -wake / 2);
      trail.renderOrder = 1;
      group.add(trail);
      sailing.wake = trail;
    }
    boats.push(sailing);
  };
  for (const [x, z, r, pace, sail] of [
    [58, -92, 26, 0.05, '#fbfaf5'],
    [-78, 88, 24, -0.05, '#ffd36b'],
    [-70, -205, 30, -0.05, '#bfe0f0'],
    [30, -250, 34, 0.04, '#f3a6b4'],
  ] as const)
    launch(world.create('boat', { sail }), 1.5, [x, z, r, pace], 0.09, 13);

  // Gulls in loose flocks; the shader beats their wings.
  const gullNode = world.node('gull');
  const flocks = [
    { x: -20, z: 30, y: 17, r: 34, pace: 0.16 },
    { x: 60, z: 140, y: 15, r: 30, pace: -0.15 },
    { x: 105, z: 50, y: 20, r: 36, pace: 0.13 },
    { x: -40, z: -110, y: 26, r: 50, pace: -0.1 },
    { x: 150, z: -190, y: 28, r: 44, pace: 0.11 },
    { x: -150, z: -70, y: 24, r: 40, pace: 0.12 },
  ];
  const GULLS = 42;
  const gulls: InstancedMesh[] = [];
  gullNode.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const material = (child.material as MeshStandardMaterial).clone();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `#include <begin_vertex>
          float who = float(gl_InstanceID);
          // A few beats, then a glide.
          float beat = sin(uTime * (7.0 + mod(who, 3.0)) + who * 2.1) * smoothstep(-0.3, 0.5, sin(uTime * 0.5 + who * 1.7));
          float span = abs(position.x);
          transformed.y += max(span - 0.1, 0.0) * (0.12 + beat * 0.42) + max(span - 0.8, 0.0) * (beat * 0.3 - 0.18);
          transformed.x *= 1.0 - 0.1 * abs(beat) * smoothstep(0.1, 1.6, span);`
        );
    };
    const flock = new InstancedMesh(unpacked(child), material, GULLS);
    flock.frustumCulled = false;
    group.add(flock);
    gulls.push(flock);
  });

  // Steam from the crater.
  const puffs = Array.from({ length: 9 }, (_, index) => {
    const puff = world.create(`cloud${index % 3}`);
    const material = new MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      color: '#cfc8c4',
      fog: true,
    });
    puff.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.material = material;
      child.castShadow = child.receiveShadow = false;
    });
    group.add(puff);
    return { puff, material, phase: index / 9 };
  });
  const lava = new Mesh(
    new CircleGeometry(8.5, 32).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { uTime: sharedUniforms.uTime },
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vAt;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        void main() {
          // Drifting crust plates with bright seams.
          vec2 p = vAt * 0.55 + vec2(uTime * 0.05, sin(uTime * 0.1) * 0.4);
          vec2 cell = floor(p); float a = 9.0, b = 9.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 c = cell + vec2(x, y);
            float d = length(c + 0.5 + 0.36 * sin(uTime * 0.3 + 6.28 * vec2(hash(c), hash(c + 9.0))) - p);
            if (d < a) { b = a; a = d; } else if (d < b) b = d;
          }
          float seam = 1.0 - smoothstep(0.02, 0.3, b - a);
          vec3 c = mix(vec3(0.16, 0.035, 0.02), vec3(3.0, 0.95, 0.16), seam);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  lava.position.set(ISLANDS.volcano.x, 32.5, ISLANDS.volcano.z);
  group.add(lava);

  let sails: Mesh[] | undefined;

  /** The rest arrives with the second pack: the hamlet, its harbour, the arch. */
  const furnish = async (
    extras: Models,
    { heightAt }: Survey,
    /** Waits for the next frame, so the work is spread over several. */
    rest: () => Promise<void>
  ) => {
    const { hamlet, mesa } = ISLANDS;
    const settle = (
      name: string,
      x: number,
      z: number,
      turn: number,
      sink = 0,
      colors = {}
    ) =>
      pair(name).map((version) =>
        inPlace(
          extras.create(version, colors),
          x,
          heightAt(x, z) - sink,
          z,
          turn
        )
      );
    const village: Object3D[][] = [];
    for (const { x, z, turn, wall, roof } of HOUSES) {
      village.push(
        settle('house', hamlet.x + x, hamlet.z + z, turn, 0.1, { wall, roof })
      );
      solids.push({ x: hamlet.x + x, z: hamlet.z + z, r: 3, top: 9.5 });
    }
    // The keeper's cottage by the lighthouse.
    const [cottage, small] = settle('house', -17.7, -16.5, 0, 0.1, {
      wall: '#f4f0e6',
      roof: '#b5402f',
    });
    raise('home', [cottage], [small]);
    await rest();
    solids.push({ x: -17.7, z: -16.5, r: 3, top: 9.5 });

    await rest();
    const mill = settle('windmill', hamlet.x + 5.5, hamlet.z - 6.5, 0.35, 0.1);
    village.push(mill);
    sails = pair('windmill_sails').map((name) => {
      const mesh = new Mesh(fuse([extras.create(name)]), farWalls);
      const hub = new Group();
      hub.position.copy(mill[0].position);
      hub.rotation.y = 0.35;
      mesh.position.set(0, 8.35, 3.15);
      mesh.castShadow = name === 'windmill_sails';
      hub.add(mesh);
      group.add(hub);
      return mesh;
    });
    details.push({ island: 'hamlet', near: [sails[0]], far: [sails[1]] });
    solids.push({ x: hamlet.x + 5.5, z: hamlet.z - 6.5, r: 3, top: 15 });

    let shore = hamlet.z + 14;
    while (shore < hamlet.z + 50 && heightAt(hamlet.x, shore) > 1.5)
      shore += 0.5;
    village.push(
      pair('pier').map((name) =>
        inPlace(extras.create(name), hamlet.x, 0.75, shore - 1)
      )
    );
    raise(
      'hamlet',
      village.map(([near]) => near),
      village.map(([, far]) => far)
    );
    const moor = (
      name: string,
      x: number,
      z: number,
      size: number,
      turn: number
    ) => {
      const boat = extras.create(name);
      boat.scale.setScalar(size);
      boat.position.set(hamlet.x + x, 0, shore + z);
      boat.rotation.set(0, turn, 0, 'YXZ');
      group.add(boat);
      boats.push({ boat, x: 0, z: 0, r: 0, pace: 0, heel: 0 });
    };
    moor('trawler', 3.4, 9, 1.05, 0.06);
    moor('rowboat', -2.6, 6, 1.15, 0.2);
    moor('rowboat', -2.8, 10.6, 1.15, -0.12);
    launch(extras.create('trawler'), 1.35, [-20, 215, 32, 0.045], 0.02, 17);
    launch(extras.create('trawler'), 1.35, [210, -20, 36, -0.04], 0.02, 17);
    launch(extras.create('runabout'), 1.25, [62, 14, 20, 0.34], 0.12, 19);
    launch(extras.create('runabout'), 1.25, [-60, -52, 24, -0.3], 0.12, 19);

    await rest();
    const [x, z] = [mesa.x + 4, mesa.z + 15];
    const arch = inPlace(
      extras.create('arch'),
      x,
      heightAt(x, z) - 1.2,
      z,
      0.9
    );
    arch.scale.setScalar(1.35);
    raise('mesa', [arch], [arch]);
  };

  /** Wears the ground down under everything and lets grass grow round it. */
  const wear = (survey: Survey) => survey.wear(standing, roots);
  const lawns: Detail[] = [];
  const plant = async (survey: Survey) => {
    const edges = await survey.edges();
    const geometry = tuftGeometry();
    const material = matte({ tuft: true, wind: 0.05, side: DoubleSide });
    for (const [name, place] of Object.entries(ISLANDS)) {
      const spots = edges.filter(({ x, z, worn }, index) => {
        if (Math.hypot(x - place.x, z - place.z) > place.r + 12) return false;
        // Thick along walls and round roots, thin in the open.
        const patch =
          Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) *
          Math.sin(z * 0.37 + Math.sin(x * 0.19) * 2);
        const chance = worn > 0.05 && worn < 0.4 ? 0.62 : patch > 0.6 ? 0.2 : 0;
        return Math.abs(Math.sin(index * 91.7) * 43758.5) % 1 < chance;
      });
      if (!spots.length) continue;
      const lawn = new InstancedMesh(geometry, material, spots.length);
      spots.forEach(({ x, z, worn }, index) => {
        const jitter = Math.sin(index * 12.9) * 0.28;
        const size =
          (worn > 0.05 ? 0.3 : 0.2) * (0.75 + ((index * 37) % 11) * 0.06);
        spin.setFromEuler(euler.set(0, index * 2.4, 0));
        position.set(
          x + jitter,
          survey.heightAt(x + jitter, z - jitter),
          z - jitter
        );
        matrix.compose(
          position,
          spin,
          scale.set(size * 1.15, size, size * 1.15)
        );
        lawn.setMatrixAt(index, matrix);
        const shade = 0.85 + ((index * 53) % 17) / 45;
        lawn.setColorAt(index, tint.setRGB(shade * 1.04, shade, shade * 0.8));
      });
      lawn.receiveShadow = true;
      lawn.visible = false;
      lawn.computeBoundingSphere();
      group.add(lawn);
      lawns.push({ island: name as IslandName, near: [lawn], far: [] });
      plants.push({ mesh: lawn, total: spots.length });
    }
  };

  /** Swaps detailed and light versions by how close the camera is. */
  const focus = (eye: Vector3) => {
    const distance = ({ island }: Detail) => {
      const { x, z, r } = ISLANDS[island];
      return Math.hypot(eye.x - x, eye.y * 0.6, eye.z - z) - r;
    };
    for (const detail of details) {
      const close = distance(detail) < FAR;
      for (const mesh of detail.near) mesh.visible = close;
      for (const mesh of detail.far) mesh.visible = !close;
    }
    for (const lawn of lawns)
      for (const mesh of lawn.near) mesh.visible = distance(lawn) < GRASS;
  };

  const update = (time: number, dt: number) => {
    clouds.forEach((cloud, i) => {
      cloud.at.x += dt * 0.9;
      if (cloud.at.x > 560) cloud.at.x -= 1120;
      spin.setFromEuler(euler.set(0, cloud.turn, 0));
      matrix.compose(cloud.at, spin, scale.setScalar(cloud.size));
      for (const { mesh, kind } of banks)
        if (i % 3 === kind) mesh.setMatrixAt(Math.floor(i / 3), matrix);
    });
    for (const { mesh } of banks) mesh.instanceMatrix.needsUpdate = true;
    boats.forEach(({ boat, x, z, r, pace, heel, wake }, index) => {
      const bob = Math.sin(time * 1.2 + index * 2) * 0.1;
      if (!pace) {
        boat.position.y = 0.12 + bob * 0.7;
        boat.rotation.z = Math.sin(time * 0.9 + index) * 0.04;
        return;
      }
      const a = time * pace + index * 1.7;
      const side = Math.sign(pace);
      boat.position.set(x + Math.cos(a) * r, 0.3 + bob, z + Math.sin(a) * r);
      const heading = (pace > 0 ? 0 : Math.PI) - a;
      boat.rotation.set(
        Math.sin(time * 1.3 + index) * 0.03 - (heel > 0.1 ? 0.07 : 0),
        heading,
        side * heel + Math.sin(time * 1.1 + index) * 0.03
      );
      if (wake) {
        wake.position.set(boat.position.x, 0.16, boat.position.z);
        wake.rotation.y = heading;
      }
    });
    for (let i = 0; i < GULLS; i++) {
      const flock = flocks[i % flocks.length];
      const wander = Math.sin(time * 0.21 + i * 1.3);
      const a = time * flock.pace + i * 0.23 + Math.sin(i * 7.7) * 0.5;
      const r = flock.r + Math.sin(i * 3.1) * 7 + wander * 4;
      position.set(
        flock.x + Math.cos(a) * r,
        flock.y + Math.sin(i * 5.3) * 5 + Math.sin(time * 0.4 + i) * 1.6,
        flock.z + Math.sin(a) * r
      );
      const side = Math.sign(flock.pace);
      spin.setFromEuler(
        euler.set(0, (side > 0 ? 0 : Math.PI) - a, side * 0.35, 'YXZ')
      );
      matrix.compose(position, spin, scale.setScalar(0.5 + (i % 4) * 0.05));
      for (const mesh of gulls) mesh.setMatrixAt(i, matrix);
    }
    for (const mesh of gulls) mesh.instanceMatrix.needsUpdate = true;
    for (const { puff, material, phase } of puffs) {
      const t = (time * 0.045 + phase) % 1;
      puff.position.set(
        ISLANDS.volcano.x + t * t * 34 + Math.sin(phase * 40) * 2,
        34 + t * 44,
        ISLANDS.volcano.z + Math.sin(phase * 22 + time * 0.1) * 5
      );
      puff.scale.setScalar(0.16 + t * 0.85);
      puff.rotation.y = phase * 9 + time * 0.05;
      material.opacity =
        Math.sin(Math.PI * Math.min(t * 1.6, 1)) ** 0.6 * (1 - t) * 0.62;
    }
    beam.rotation.y = time * 0.55;
    beam.visible = sharedUniforms.uNight.value > 0.02;
    for (const sail of sails ?? []) sail.rotation.z = -time * 0.7;
  };

  const setQuality = (share: number, birds: number) => {
    for (const { mesh, total } of plants) mesh.count = Math.ceil(total * share);
    for (const mesh of gulls) mesh.count = birds;
  };
  return {
    group,
    land,
    solids,
    furnish,
    wear,
    plant,
    focus,
    update,
    setQuality,
    cloudMaterial,
  };
}
export type Scenery = ReturnType<typeof createScenery>;
