import {
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Vector3,
} from 'three';
import scatter from './scatter.json';
import type { Models } from './models';

/** Where the islands sit; radii feed the sea's shallows. */
export const ISLANDS = {
  home: { x: 0, z: 0, r: 52, turn: 0 },
  school: { x: -138, z: 34, r: 44, turn: 0 },
  peak: { x: -165, z: -165, r: 58, turn: 0.6 },
  twins: { x: 165, z: -112, r: 36, turn: 0 },
  cay: { x: 110, z: 62, r: 20, turn: 0 },
} as const;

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

export function createScenery(world: Models) {
  const group = new Group();
  const ground: Group[] = [];
  let terrain: MeshStandardMaterial | undefined;

  for (const [name, place] of Object.entries(ISLANDS)) {
    const island = world.create(name);
    island.position.set(place.x, 0, place.z);
    island.rotation.y = place.turn;
    island.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      terrain ??= (child.material as MeshStandardMaterial).clone();
      child.material = terrain;
      child.castShadow = name === 'peak' || name === 'twins';
    });
    group.add(island);
    ground.push(island);
  }
  if (terrain) addGrain(terrain);
  group.updateMatrixWorld(true);

  const airfield = world.create('airfield');
  airfield.position.set(0, 3.2, 0);
  const lighthouse = world.create('lighthouse');
  lighthouse.position.set(-24, 4.4, -16);
  const campus = world.create('campus');
  campus.position.set(ISLANDS.school.x, 4.55, ISLANDS.school.z);
  group.add(airfield, lighthouse, campus);

  // Trees: one draw call per species.
  const matrix = new Matrix4();
  const euler = new Euler();
  const spin = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const tint = new Color();
  (['pine', 'oak'] as const).forEach((species, kind) => {
    const spots = Object.entries(scatter).flatMap(([name, list]) =>
      list
        .filter((spot) => spot[4] === kind)
        .map((spot) => ({ spot, place: ISLANDS[name as keyof typeof ISLANDS] }))
    );
    const node = world.node(species);
    node.updateMatrixWorld(true);
    node.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const trees = new InstancedMesh(
        child.geometry,
        child.material,
        spots.length
      );
      spots.forEach(({ spot, place }, index) => {
        const [x, y, z, size] = spot;
        position.set(x, y, z).applyAxisAngle(UP, place.turn);
        position.x += place.x;
        position.z += place.z;
        spin.setFromEuler(euler.set(0, index * 2.4, 0));
        matrix.compose(position, spin, scale.setScalar(size * 1.5));
        trees.setMatrixAt(index, matrix.multiply(child.matrixWorld));
        const shade = 0.82 + ((index * 37) % 17) / 45;
        trees.setColorAt(index, tint.setRGB(shade, shade, shade * 0.94));
      });
      trees.castShadow = true;
      trees.computeBoundingSphere();
      group.add(trees);
    });
  });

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

  const boats = [
    { x: 58, z: -92, r: 26, pace: 0.05, sail: '#fbfaf5' },
    { x: -78, z: 88, r: 34, pace: -0.04, sail: '#ffd36b' },
    { x: 70, z: 128, r: 30, pace: 0.045, sail: '#fbfaf5' },
    { x: -70, z: -205, r: 30, pace: -0.05, sail: '#bfe0f0' },
  ].map((route) => {
    const boat = world.create('boat', { sail: route.sail });
    boat.scale.setScalar(1.5);
    group.add(boat);
    return { boat, route };
  });

  // Ground height under the plane.
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const heightAt = (x: number, z: number) => {
    let height = 0;
    Object.values(ISLANDS).forEach((place, index) => {
      if (Math.hypot(x - place.x, z - place.z) > place.r * 1.35) return;
      ray.ray.origin.set(x, 200, z);
      const hit = ray.intersectObject(ground[index], true)[0];
      if (hit) height = Math.max(height, hit.point.y);
    });
    return height;
  };

  const update = (time: number, dt: number) => {
    for (const cloud of clouds) {
      cloud.position.x += dt * 0.9;
      if (cloud.position.x > 560) cloud.position.x -= 1120;
    }
    for (const { boat, route } of boats) {
      const a = time * route.pace;
      boat.position.set(
        route.x + Math.cos(a) * route.r,
        0.35 + Math.sin(time * 1.2 + route.x) * 0.12,
        route.z + Math.sin(a) * route.r
      );
      // The bow is +Z.
      boat.rotation.set(
        Math.sin(time * 0.9) * 0.03,
        (route.pace > 0 ? 0 : Math.PI) - a,
        0.09 + Math.sin(time * 1.1 + route.z) * 0.05
      );
    }
  };
  return { group, heightAt, update, cloudMaterial };
}
export type Scenery = ReturnType<typeof createScenery>;
