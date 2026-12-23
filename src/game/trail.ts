import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type IUniform,
} from 'three';
import { matte } from './matte';
import { sharedUniforms } from './sky';

/*
 * What popping something leaves behind: a road drawn across the sky with a
 * ring for each thing there is to say. The game asks where the road goes, how
 * far along the plane is, and what it flew through.
 */

const { clamp, damp, smoothstep, lerp } = MathUtils;

/** Metres between points on the road. */
const STEP = 3;
/** Metres to the first ring, and from one to the next. */
const LEAD = 78;
const APART = 92;
/** Radius of a ring, and of what counts as flying through it. */
export const RING = 6.4;
const CATCH = 9.5;
const MOST = 6;
const LONGEST = Math.ceil((LEAD + APART * MOST + 40) / STEP);
/** The road lies this far below the way the plane takes. */
const BELOW = 2.9;

export interface Terrain {
  /** Lowest height that is safe to fly at. */
  floor(x: number, z: number): number;
  /** Things to keep away from. */
  others: Vector3[];
  centre: { x: number; z: number };
  /** Metres from the centre at which the plane is turned back. */
  edge: number;
  ceiling: number;
}

/** A point on the way, with the heading there. */
interface Way {
  at: Vector3;
  yaw: number;
}

/**
 * Tries a few bends from `start` and keeps the one that stays over open
 * country. It begins straight on, so nobody has to turn round to follow it.
 */
export function plan(
  start: Vector3,
  yaw: number,
  length: number,
  terrain: Terrain
): Way[] {
  const count = Math.ceil(length / STEP) + 1;
  let best: Way[] = [];
  let bestCost = Infinity;
  for (const bend of [0.3, -0.3, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4])
    for (const weave of [0.35, -0.35]) {
      const ways: Way[] = [];
      let heading = yaw;
      let { x, z } = start;
      let cost = Math.abs(bend) * 6;
      for (let i = 0; i < count; i++) {
        const s = i * STEP;
        ways.push({ at: new Vector3(x, 0, z), yaw: heading });
        // Radians a metre: a long curve with a lazy swing on top of it.
        const ease = smoothstep(s, 4, 42);
        heading +=
          ((bend / 100) * 1.0 + (weave / 60) * Math.cos(s / 46)) * ease * STEP;
        x += Math.sin(heading) * STEP;
        z += Math.cos(heading) * STEP;
        const far =
          Math.hypot(x - terrain.centre.x, z - terrain.centre.z) -
          (terrain.edge - 25);
        if (far > 0) cost += far * 0.5;
      }
      // Up in time for hills, and never steeper than the plane likes.
      const floors = ways.map(({ at }) => terrain.floor(at.x, at.z));
      let y = start.y;
      let climb = 0;
      ways.forEach(({ at }, i) => {
        let need = 0;
        for (let k = i; k < Math.min(i + 40, count); k += 2)
          need = Math.max(need, floors[k] - (k - i) * STEP * 0.3);
        const wish = clamp(
          Math.max(
            need,
            30 + Math.sin(i * STEP * 0.021 + start.x) * 9,
            start.y - i * STEP * 0.12
          ),
          14,
          terrain.ceiling - 22
        );
        climb = lerp(climb, clamp((wish - y) * 0.06, -0.24, 0.3), 0.14);
        y += climb * STEP;
        at.y = y;
        if (y < floors[i]) cost += (floors[i] - y) * 20;
        for (const other of terrain.others) {
          const gap = Math.hypot(other.x - at.x, other.y - y, other.z - at.z);
          if (gap < 24 && i > 5) cost += (24 - gap) * 2;
        }
      });
      // Back over its own start is confusing.
      const end = ways[count - 1].at;
      if (end.distanceTo(start) < 60) cost += 60;
      if (cost < bestCost) {
        bestCost = cost;
        best = ways;
      }
    }
  return best;
}

export type Passed = { ring: number; caught: boolean };

export class Trail {
  readonly group = new Group();
  /** Something to follow right now. */
  active = false;
  /** Rings on it, and the next one to reach. */
  count = 0;
  next = 0;
  /** Metres along it that the plane has come. */
  along = 0;
  private ways: Way[] = [];
  private road: Mesh<BufferGeometry, ShaderMaterial>;
  private rings: InstancedMesh;
  private popped: number[] = [];
  private shown = 0;
  private fade = 0;
  private drawn = 0;
  private astray = 0;
  private uniforms: Record<string, IUniform> = {
    ...sharedUniforms,
    uFirst: { value: new Color() },
    uSecond: { value: new Color() },
    uDrawn: { value: 0 },
    uAlong: { value: 0 },
    uFade: { value: 0 },
  };

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(LONGEST * 6), 3)
    );
    geometry.setAttribute(
      'lane',
      new BufferAttribute(new Float32Array(LONGEST * 4), 2)
    );
    const index: number[] = [];
    for (let i = 0; i < LONGEST - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(index);
    this.road = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec2 lane;
          varying vec2 vLane;
          varying float vFar;
          void main() {
            vLane = lane;
            vec4 at = viewMatrix * modelMatrix * vec4(position, 1.0);
            vFar = -at.z;
            gl_Position = projectionMatrix * at;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uFirst, uSecond;
          uniform float uTime, uDrawn, uAlong, uFade, uNight;
          varying vec2 vLane;
          varying float vFar;
          void main() {
            float s = vLane.x, side = abs(vLane.y);
            float soft = clamp(vFar * 0.0035, 0.04, 0.5);
            // Two bright kerbs, and arrows that run ahead between them.
            float kerb = smoothstep(0.8 - soft, 0.86, side) * smoothstep(1.0, 0.97, side);
            float beat = fract((s + side * 2.6) / 9.0 - uTime * 0.9);
            float arrow = smoothstep(0.0, 0.1, beat) * smoothstep(0.42, 0.3, beat) * smoothstep(0.72, 0.62, side);
            float glow = 0.2 * (1.0 - side * side * 0.4);
            // It unrolls with a bright front and is wound up behind the plane.
            float front = smoothstep(0.0, 14.0, uDrawn - s);
            float spark = exp(-abs(uDrawn - s) * 0.25);
            float behind = smoothstep(-26.0, 4.0, s - uAlong);
            vec3 c = mix(uSecond, uFirst, clamp(arrow + kerb, 0.0, 1.0));
            c = mix(c, vec3(1.0), arrow * 0.45 + kerb * 0.25 + spark * 0.6);
            float a = clamp(glow + kerb * 0.85 + arrow * 0.62 + spark, 0.0, 0.95);
            a *= front * behind * uFade * smoothstep(620.0, 260.0, vFar);
            gl_FragColor = vec4(c * mix(1.0, 0.85, uNight), a);
            #include <colorspace_fragment>
          }`,
      })
    );
    this.road.frustumCulled = false;
    this.road.renderOrder = 1;

    const torus = new TorusGeometry(RING, 0.42, 10, 72);
    const corners = torus.attributes.position.count;
    torus.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(corners * 3), 3)
    );
    torus.setAttribute(
      'glow',
      new BufferAttribute(new Float32Array(corners * 4), 4)
    );
    this.rings = new InstancedMesh(torus, matte({ glow: true }), MOST);
    this.rings.frustumCulled = false;
    this.group.add(this.road, this.rings);
    this.group.visible = false;
  }

  start(ways: Way[], count: number, colors: [string, string]) {
    this.ways = ways;
    this.count = Math.min(count, MOST);
    this.next = 0;
    this.along = this.drawn = this.astray = this.shown = 0;
    this.fade = 1;
    this.active = this.group.visible = true;
    this.popped = Array.from({ length: MOST }, () => 0);

    // It has to stand out against sky and sea: the stronger colour leads, and
    // two pale ones get the blue of the bubbles.
    let [first, second] = colors.map((color) => new Color(color));
    const strength = (color: Color) => {
      const { s, l } = color.getHSL({ h: 0, s: 0, l: 0 });
      return s * (1 - Math.abs(2 * l - 1));
    };
    if (strength(second) > strength(first)) [first, second] = [second, first];
    if (strength(first) < 0.12) {
      first = new Color('#1f9bf0');
      second = new Color('#ffffff');
    }
    (this.uniforms.uFirst.value as Color).copy(first);
    (this.uniforms.uSecond.value as Color).copy(second);

    const { position, lane } = this.road.geometry.attributes;
    ways.forEach(({ at, yaw }, i) => {
      const x = -Math.cos(yaw) * 1.9;
      const z = Math.sin(yaw) * 1.9;
      position.setXYZ(i * 2, at.x + x, at.y - BELOW, at.z + z);
      position.setXYZ(i * 2 + 1, at.x - x, at.y - BELOW, at.z - z);
      lane.setXY(i * 2, i * STEP, -1);
      lane.setXY(i * 2 + 1, i * STEP, 1);
    });
    position.needsUpdate = lane.needsUpdate = true;
    this.road.geometry.setDrawRange(0, (ways.length - 1) * 6);

    // Striped like a stick of rock, and lit a little from inside.
    const { color, glow, uv } = this.rings.geometry.attributes;
    for (let i = 0; i < color.count; i++) {
      const stripe = Math.floor(uv.getX(i) * 18 - 1e-4 + uv.getY(i) * 2) % 2;
      const tint = stripe ? second : first;
      color.setXYZ(i, tint.r, tint.g, tint.b);
      glow.setXYZW(
        i,
        Math.sqrt(tint.r * 0.05),
        Math.sqrt(tint.g * 0.05),
        Math.sqrt(tint.b * 0.05),
        0.5
      );
    }
    color.needsUpdate = glow.needsUpdate = true;
  }

  /** Winds everything up; the rings shrink away. */
  stop() {
    this.active = false;
  }

  /** A point `s` metres along, and the heading there. */
  point(s: number, to: Vector3) {
    const last = this.ways.length - 1;
    const i = clamp(s / STEP, 0, last - 0.001);
    const a = Math.floor(i);
    to.lerpVectors(this.ways[a].at, this.ways[a + 1].at, i - a);
    return this.ways[a].yaw;
  }

  private distanceOf(ring: number) {
    return LEAD + ring * APART;
  }
  ringAt(ring: number, to: Vector3) {
    this.point(this.distanceOf(ring), to);
    return to;
  }
  /** Metres left to the end, once past the last ring. */
  static lengthFor(rings: number) {
    return LEAD + (Math.min(rings, MOST) - 1) * APART + 30;
  }

  /**
   * Follows the plane. Returns the ring it has just gone through or past;
   * `lost` when it has flown off for good.
   */
  follow(plane: Vector3, dt: number): Passed | 'lost' | undefined {
    if (!this.active) return undefined;
    // The closest point a little way ahead: the road may cross itself.
    let gap = Infinity;
    let best = this.along;
    for (let s = this.along - STEP; s < this.along + 60; s += STEP / 2) {
      this.point(s, probe);
      const d = probe.distanceToSquared(plane);
      if (d < gap) {
        gap = d;
        best = s;
      }
    }
    this.along = Math.max(this.along, best);
    this.astray = gap > 75 * 75 ? this.astray + dt : 0;
    if (this.astray > 3) return 'lost';
    if (this.next >= this.count) return undefined;
    const ring = this.next;
    this.ringAt(ring, probe);
    const off = probe.distanceTo(plane);
    const ahead = this.distanceOf(ring) - this.along;
    if (ahead <= 0.8 && off < CATCH + 3) {
      this.next++;
      this.popped[ring] = 1e-3;
      return { ring, caught: true };
    }
    if (ahead < -12) {
      this.next++;
      this.popped[ring] = 1e-3;
      return { ring, caught: false };
    }
    return undefined;
  }

  update(time: number, dt: number) {
    if (!this.group.visible) return;
    this.fade = damp(this.fade, this.active ? 1 : 0, 4, dt);
    this.shown += dt;
    // Quick at first, so there is somewhere to go at once.
    this.drawn = Math.min(
      this.drawn + dt * (130 + this.along),
      this.ways.length * STEP + 30
    );
    this.uniforms.uDrawn.value = this.drawn;
    this.uniforms.uAlong.value = this.along;
    this.uniforms.uFade.value = this.fade;
    if (!this.active && this.fade < 0.02) {
      this.group.visible = false;
      return;
    }
    for (let i = 0; i < MOST; i++) {
      let size = 0;
      if (i < this.count) {
        const s = this.distanceOf(i);
        const yaw = this.point(s, probe);
        const born = clamp((this.drawn - s) / 60, 0, 1);
        size = born * (1 + Math.sin(born * Math.PI) * 0.35);
        if (this.popped[i]) {
          this.popped[i] += dt * 4;
          size = Math.max(0, 1 - this.popped[i]) * (1 + this.popped[i]);
        } else if (i === this.next) size *= 1 + Math.sin(time * 5) * 0.045;
        size *= this.active ? 1 : this.fade;
        turn.setFromAxisAngle(up, yaw);
        roll.setFromAxisAngle(front, time * 0.5 + i);
        turn.multiply(roll);
      }
      matrix.compose(probe, turn, scale.setScalar(Math.max(size, 1e-4)));
      this.rings.setMatrixAt(i, matrix);
    }
    this.rings.instanceMatrix.needsUpdate = true;
  }
}

const probe = new Vector3();
const matrix = new Matrix4();
const scale = new Vector3();
const turn = new Quaternion();
const roll = new Quaternion();
const up = new Vector3(0, 1, 0);
const front = new Vector3(0, 0, 1);
