import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import scatter from './scatter.json';
import { sharedUniforms } from './sky';
import { unpacked, type Models } from './models';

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

/** Fine mottling so big vertex-coloured slopes do not look like plastic. */
function addGrain(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vGround;
        float grain(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          vec4 n = vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0));
          vec4 a = fract(sin(n) * 43758.5453), b = fract(sin(n + 1.0) * 43758.5453);
          vec4 x = mix(a, b, f.x);
          vec2 y = mix(x.xz, x.yw, f.y);
          return mix(y.x, y.y, f.z);
        }`
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        diffuseColor.rgb *= 0.74 + 0.3 * grain(vGround * 0.9) + 0.22 * grain(vGround * 3.7);`
      );
  };
}

/** Lets the tops of plants lean with the wind; `stiff` holds the trunk. */
function addWind(material: MeshStandardMaterial, stiff: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        #ifdef USE_INSTANCING
          vec4 planted = instanceMatrix * vec4(transformed, 1.0);
          vec3 root = instanceMatrix[3].xyz;
          float tall = max(planted.y - root.y - ${stiff.toFixed(1)}, 0.0);
          float gust = sin(uTime * 0.7 + root.x * 0.05 + root.z * 0.04) * 0.6 + 0.8;
          float sway = sin(uTime * 1.9 + root.x * 0.7 + root.z) + 0.35 * sin(uTime * 4.7 + planted.x * 1.6 + planted.y);
          planted.xz += vec2(0.013, 0.007) * tall * gust * (sway + 0.7);
          vec4 mvPosition = viewMatrix * modelMatrix * planted;
          gl_Position = projectionMatrix * mvPosition;
        #else
          #include <project_vertex>
        #endif`
      );
  };
  // Materials with different `stiff` must not share a program.
  material.customProgramCacheKey = () => `wind${stiff}`;
}

export function createScenery(world: Models) {
  const group = new Group();
  const land = new Group();
  const solids: Solid[] = [];
  let terrain: MeshStandardMaterial | undefined;

  for (const [name, place] of Object.entries(ISLANDS)) {
    const island = world.create(name);
    island.position.set(place.x, 0, place.z);
    island.rotation.y = place.turn;
    island.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      terrain ??= (child.material as MeshStandardMaterial).clone();
      child.material = terrain;
      child.castShadow = ['peak', 'twins', 'volcano', 'mesa'].includes(name);
    });
    land.add(island);
  }
  if (terrain) addGrain(terrain);
  group.add(land);

  const airfield = world.create('airfield');
  airfield.position.set(0, 3.2, 0);
  const lighthouse = world.create('lighthouse');
  lighthouse.position.set(-24, 4.4, -16);
  const campus = world.create('campus');
  campus.position.set(ISLANDS.school.x, 4.55, ISLANDS.school.z);
  group.add(airfield, lighthouse, campus);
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

  // Plants and rocks: one draw call per species and material.
  const matrix = new Matrix4();
  const euler = new Euler();
  const spin = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const tint = new Color();
  const beds = new Map<string, { at: Vector3; size: number }[]>();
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
      if (!beds.has(species)) beds.set(species, []);
      beds.get(species)!.push({ at, size: kind < 2 ? size * 1.5 : size * 1.3 });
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
  for (const [species, bedSpots] of beds) {
    // Mixed evenly across the islands, so drawing only the first part of the
    // list thins every island instead of clearing the last ones.
    const spots = bedSpots
      .map((spot, index) => ({ spot, order: (index * 0.618034) % 1 }))
      .sort((a, b) => a.order - b.order)
      .map(({ spot }) => spot);
    const node = world.node(species);
    node.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const material = (child.material as MeshStandardMaterial).clone();
      if (species !== 'rock' && species !== 'cactus')
        addWind(material, species === 'bush' ? 0.2 : 1.4);
      // Unpacked first, so the wind can work in metres.
      const geometry = unpacked(child);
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
      bed.castShadow = bed.receiveShadow = true;
      bed.computeBoundingSphere();
      group.add(bed);
      plants.push({ mesh: bed, total: spots.length });
    });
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
  const clouds: Group[] = [];
  for (let i = 0; i < 26; i++) {
    const cloud = world.create(`cloud${i % 3}`);
    cloud.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.material = cloudMaterial;
      child.castShadow = child.receiveShadow = false;
    });
    const a = i * 2.39996;
    const r = 110 + Math.sqrt(i) * 88;
    cloud.position.set(
      Math.cos(a) * r,
      74 + ((i * 29) % 38) + r * 0.05,
      Math.sin(a) * r - 80
    );
    cloud.rotation.y = i * 1.3;
    cloud.scale.setScalar(1.2 + ((i * 7) % 5) * 0.28 + r * 0.0012);
    clouds.push(cloud);
    group.add(cloud);
  }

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

  let sails: Group | undefined;

  /** The rest arrives with the second pack: the hamlet, its harbour, the arch. */
  const furnish = (
    extras: Models,
    heightAt: (x: number, z: number) => number
  ) => {
    const { hamlet, mesa } = ISLANDS;
    const settle = (
      model: Group,
      x: number,
      z: number,
      turn: number,
      sink = 0
    ) => {
      model.position.set(x, heightAt(x, z) - sink, z);
      model.rotation.y = turn;
      group.add(model);
      return model;
    };
    for (const { x, z, turn, wall, roof } of HOUSES) {
      settle(
        extras.create('house', { wall, roof }),
        hamlet.x + x,
        hamlet.z + z,
        turn,
        0.1
      );
      solids.push({ x: hamlet.x + x, z: hamlet.z + z, r: 3, top: 9.5 });
    }
    // The keeper's cottage by the lighthouse.
    settle(
      extras.create('house', { wall: '#f4f0e6', roof: '#b5402f' }),
      -17.7,
      -16.5,
      0,
      0.1
    );
    solids.push({ x: -17.7, z: -16.5, r: 3, top: 9.5 });

    const mill = settle(
      extras.create('windmill'),
      hamlet.x + 5.5,
      hamlet.z - 6.5,
      0.35,
      0.1
    );
    sails = extras.create('windmill_sails');
    sails.position.set(0, 8.35, 3.15);
    mill.add(sails);
    solids.push({ x: hamlet.x + 5.5, z: hamlet.z - 6.5, r: 3, top: 15 });

    let shore = hamlet.z + 14;
    while (shore < hamlet.z + 50 && heightAt(hamlet.x, shore) > 1.5)
      shore += 0.5;
    const pier = extras.create('pier');
    pier.position.set(hamlet.x, 0.75, shore - 1);
    group.add(pier);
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

    const arch = extras.create('arch');
    arch.scale.setScalar(1.35);
    settle(arch, mesa.x + 4, mesa.z + 15, 0.9, 1.2);
  };

  const update = (time: number, dt: number) => {
    for (const cloud of clouds) {
      cloud.position.x += dt * 0.9;
      if (cloud.position.x > 560) cloud.position.x -= 1120;
    }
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
    if (sails) sails.rotation.z = -time * 0.7;
  };

  const setQuality = (share: number, birds: number) => {
    for (const { mesh, total } of plants) mesh.count = Math.ceil(total * share);
    for (const mesh of gulls) mesh.count = birds;
  };
  return { group, land, solids, furnish, update, setQuality, cloudMaterial };
}
export type Scenery = ReturnType<typeof createScenery>;
