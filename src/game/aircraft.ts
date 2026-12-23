import {
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { Models } from './models';

export const PLANE_SCALE = 1.25;

const { clamp, damp, smoothstep } = MathUtils;

/** Hinge lines of the control surfaces, as modelled (models/world.py, plane()). */
const HINGES: Record<string, [number, number, number]> = {
  aileron_l: [1.86, 0.8, -0.03],
  aileron_r: [-1.86, 0.8, -0.03],
  elevator: [0, 0.155, -2.09],
  rudder: [0, 0.5, -2.32],
};

/** The plane, with a stick: set `x`, `y` and call `update`. */
export class Aircraft {
  readonly group = new Group();
  /** What the bricks replace while the plane is in pieces. */
  readonly body = new Group();
  private prop: Group;
  private surfaces = new Map<string, Group>();
  private throttle = 0;

  constructor(world: Models) {
    this.body.add(world.create('plane'));
    for (const [name, at] of Object.entries(HINGES)) {
      const hinge = new Group();
      hinge.position.set(...at);
      const surface = world.create(name);
      surface.position.set(-at[0], -at[1], -at[2]);
      hinge.add(surface);
      this.surfaces.set(name, hinge);
      this.body.add(hinge);
    }
    this.prop = world.create('prop');
    this.prop.position.set(0, -0.02, 1.8);
    this.body.add(this.prop);
    this.group.add(this.body);
    this.group.scale.setScalar(PLANE_SCALE);
    this.group.rotation.order = 'YXZ';
  }

  /** `x` rolls right, `y` pulls up; `throttle` is 0..1. */
  update(dt: number, x: number, y: number, throttle: number) {
    const left = this.surfaces.get('aileron_l')!;
    const right = this.surfaces.get('aileron_r')!;
    // A raised aileron drops its wing.
    right.rotation.x = x * 0.5;
    left.rotation.x = -x * 0.5;
    this.surfaces.get('elevator')!.rotation.x = y * 0.48;
    this.surfaces.get('rudder')!.rotation.y = x * 0.42;
    this.throttle = damp(this.throttle, throttle, 1.6, dt);
    this.prop.rotation.z += dt * (3 + this.throttle * 38);
  }
}

// --- bricks ----------------------------------------------------------------------

interface Piece {
  /** Where it belongs on the plane, in the plane's own space. */
  home: Vector3;
  position: Vector3;
  velocity: Vector3;
  rotation: Quaternion;
  axis: Vector3;
  spin: number;
  /** Where it was when the rebuild called it back. */
  from: Vector3;
  fromRotation: Quaternion;
  /** 0..1 place in the queue to fly back, nose first. */
  order: number;
  resting: boolean;
  clicked: boolean;
}

const matrix = new Matrix4();
const point = new Vector3();
const size = new Vector3();
const turned = new Quaternion();

/**
 * The plane as toy bricks. Its surface is sampled into a grid once, so it can
 * burst into bricks of the right colours and be put together again in the air.
 */
export class Bricks {
  readonly mesh: InstancedMesh;
  private pieces: Piece[] = [];
  private scale: number;
  /** Seconds since the bang, or -1 when there is nothing to show. */
  time = -1;
  static readonly CALL = 1.7;
  static readonly DONE = 4.1;

  constructor(plane: Group, geometry: BufferGeometry, cell: number) {
    const cells = new Map<string, { at: Vector3; color: Color }>();
    plane.updateMatrixWorld(true);
    const inverse = plane.matrixWorld.clone().invert();
    const corners = [new Vector3(), new Vector3(), new Vector3()];
    const color = new Color();
    const flat = cell * 0.6;
    plane.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const material = child.material as MeshStandardMaterial;
      const { position, color: tints } = child.geometry.attributes;
      const index = child.geometry.index!;
      const toPlane = inverse.clone().multiply(child.matrixWorld);
      for (let i = 0; i < index.count; i += 3) {
        corners.forEach((corner, k) =>
          corner
            .fromBufferAttribute(position, index.getX(i + k))
            .applyMatrix4(toPlane)
        );
        const [a, b, c] = corners;
        const longest = Math.max(
          a.distanceTo(b),
          b.distanceTo(c),
          c.distanceTo(a)
        );
        const steps = Math.min(Math.ceil(longest / (cell * 0.7)), 40);
        for (let u = 0; u <= steps; u++)
          for (let v = 0; v <= steps - u; v++) {
            point
              .copy(a)
              .multiplyScalar(1 - (u + v) / steps)
              .addScaledVector(b, u / steps)
              .addScaledVector(c, v / steps);
            const x = Math.round(point.x / cell);
            const y = Math.round(point.y / flat);
            const z = Math.round(point.z / cell);
            const key = `${x},${y},${z}`;
            if (cells.has(key)) continue;
            if (tints) color.fromBufferAttribute(tints, index.getX(i));
            else color.copy(material.color);
            cells.set(key, {
              at: new Vector3(x * cell, y * flat, z * cell),
              color: color.clone(),
            });
          }
      }
    });
    this.scale = cell * PLANE_SCALE * 0.98;
    this.mesh = new InstancedMesh(
      geometry,
      new MeshStandardMaterial({ roughness: 0.32, vertexColors: true }),
      cells.size
    );
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    let i = 0;
    for (const { at, color: tint } of cells.values()) {
      this.mesh.setColorAt(i++, tint);
      this.pieces.push({
        home: at,
        position: new Vector3(),
        velocity: new Vector3(),
        rotation: new Quaternion(),
        axis: new Vector3(),
        spin: 0,
        from: new Vector3(),
        fromRotation: new Quaternion(),
        order: clamp(0.5 - at.z / 4.6 + (Math.random() - 0.5) * 0.24, 0, 1),
        resting: false,
        clicked: false,
      });
    }
  }

  /** Bursts from where the plane is, carrying some of its speed. */
  burst(plane: Group, momentum: Vector3) {
    this.time = 0;
    this.mesh.visible = true;
    for (const piece of this.pieces) {
      piece.position.copy(piece.home).applyMatrix4(plane.matrixWorld);
      piece.rotation.copy(plane.quaternion);
      const out = point.copy(piece.position).sub(plane.position).normalize();
      piece.velocity
        .copy(momentum)
        .multiplyScalar(0.15 + Math.random() * 0.4)
        .addScaledVector(out, 5 + Math.random() * 11);
      piece.velocity.x += (Math.random() - 0.5) * 9;
      piece.velocity.z += (Math.random() - 0.5) * 9;
      piece.velocity.y =
        Math.abs(piece.velocity.y) * 0.7 + 3 + Math.random() * 12;
      piece.axis.randomDirection();
      piece.spin = 4 + Math.random() * 14;
      piece.resting = piece.clicked = false;
    }
  }

  /**
   * `plane` is where the new one goes. Returns how many bricks landed or
   * snapped home this frame, for the sound; the caller swaps the real plane
   * back in when `time` passes DONE.
   */
  update(
    dt: number,
    plane: Group,
    heightAt: (x: number, z: number) => number,
    clock: number
  ) {
    if (this.time < 0) return { knocks: 0, clicks: 0 };
    this.time += dt;
    let knocks = 0;
    let clicks = 0;
    this.pieces.forEach((piece, index) => {
      const { position, velocity, rotation } = piece;
      const call = Bricks.CALL + piece.order * 1.35;
      const t = (this.time - call) / 0.95;
      if (t < 0) {
        if (!piece.resting) {
          velocity.y -= 24 * dt;
          position.addScaledVector(velocity, dt);
          rotation.premultiply(
            turned.setFromAxisAngle(piece.axis, piece.spin * dt)
          );
          const ground = heightAt(position.x, position.z);
          const floor = Math.max(ground, 0.05) + this.scale * 0.4;
          if (position.y < floor) {
            position.y = floor;
            if (velocity.y < -7) knocks++;
            const wet = ground <= 0.05;
            velocity.y *= wet ? -0.12 : -0.42;
            velocity.x *= wet ? 0.5 : 0.62;
            velocity.z *= wet ? 0.5 : 0.62;
            piece.spin *= 0.55;
            if (Math.abs(velocity.y) < 1) piece.resting = true;
          }
        } else if (position.y < 0.6)
          // Bricks that fell in the sea bob about.
          position.y = this.scale * 0.35 + Math.sin(clock * 2.4 + index) * 0.09;
        piece.from.copy(position);
        piece.fromRotation.copy(rotation);
      } else {
        const eased = smoothstep(t, 0, 1);
        point.copy(piece.home).applyMatrix4(plane.matrixWorld);
        // Up first, then in along a spiral.
        const swirl = Math.sin(eased * Math.PI) * 3.4;
        const angle = eased * 5 + index;
        position.lerpVectors(piece.from, point, eased);
        position.y += swirl * 0.8;
        position.x += Math.cos(angle) * swirl;
        position.z += Math.sin(angle) * swirl;
        rotation.slerpQuaternions(piece.fromRotation, plane.quaternion, eased);
        if (t >= 1 && !piece.clicked) {
          piece.clicked = true;
          clicks++;
        }
      }
      matrix.compose(position, rotation, size.setScalar(this.scale));
      this.mesh.setMatrixAt(index, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.time > Bricks.DONE) {
      this.time = -1;
      this.mesh.visible = false;
    }
    return { knocks, clicks };
  }

  /** Drops everything, as if nothing had happened. */
  clear() {
    this.time = -1;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}

// --- the arm -----------------------------------------------------------------------

const UPPER = 11;
const FORE = 9;
/** Wrist height above the plane's origin when the jaws hold it. */
const GRIP = 2.46 * PLANE_SCALE;

const basis = new Matrix4();
const along = new Vector3();
const across = new Vector3();
const other = new Vector3();

/** Lays a bone (modelled hanging down -Y, hinged about Z) from one joint to the next. */
function pose(bone: Group, from: Vector3, to: Vector3, hinge: Vector3) {
  along.copy(from).sub(to).normalize();
  across.copy(hinge).addScaledVector(along, -hinge.dot(along)).normalize();
  other.crossVectors(along, across);
  basis.makeBasis(other, along, across);
  bone.position.copy(from);
  bone.quaternion.setFromRotationMatrix(basis);
}

/** A crane that reaches out of a cloud and holds the plane while the game waits. */
export class Arm {
  readonly group = new Group();
  /** 0: up in the clouds. 1: jaws shut around the plane. */
  reach = 0;
  wanted = false;
  private upper: Group;
  private fore: Group;
  private wrist: Group;
  private jaws: [Group, Group];
  private cloud: Group;
  private shoulder = new Vector3();
  private elbow = new Vector3();
  private hand = new Vector3();
  private hinge = new Vector3();
  private side = new Vector3();

  constructor(extras: Models, world: Models) {
    this.upper = extras.create('arm_upper');
    this.fore = extras.create('arm_fore');
    this.wrist = extras.create('arm_wrist');
    this.wrist.scale.setScalar(PLANE_SCALE);
    this.wrist.rotation.order = 'YXZ';
    this.jaws = [0, 1].map((k) => {
      const turn = new Group();
      turn.position.y = -1.12;
      turn.rotation.y = k * Math.PI;
      const jaw = extras.create('arm_jaw');
      turn.add(jaw);
      this.wrist.add(turn);
      return jaw;
    }) as [Group, Group];
    this.cloud = world.create('cloud2');
    this.cloud.scale.set(0.72, 0.62, 0.95);
    this.group.add(this.upper, this.fore, this.wrist, this.cloud);
    this.group.visible = false;
  }

  /** The plane is held and moves with the arm. */
  get holding() {
    return this.reach > 0.86;
  }

  update(dt: number, plane: Vector3, yaw: number, calm: boolean) {
    const speed = this.wanted ? 0.62 : 0.9;
    this.reach = calm
      ? Number(this.wanted)
      : clamp(this.reach + (this.wanted ? dt : -dt) * speed, 0, 1);
    this.group.visible = this.reach > 0;
    if (!this.group.visible) return;

    // The cloud drifts down with the arm folded, the hand follows, then the jaws shut.
    const down = smoothstep(this.reach, 0, 0.62);
    const hand = smoothstep(this.reach, 0.12, 0.82);
    const shut = smoothstep(this.reach, 0.78, 1);
    this.side.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.hand.copy(plane);
    this.hand.y += GRIP + (1 - hand) * 15;
    this.shoulder.copy(plane).addScaledVector(this.side, 6.5);
    this.shoulder.x -= Math.sin(yaw) * 3;
    this.shoulder.z -= Math.cos(yaw) * 3;
    this.shoulder.y += 17.5 + (1 - down) * 42;
    this.hand.y = Math.max(
      this.hand.y,
      this.shoulder.y - (UPPER + FORE) * 0.985 + 1
    );

    // Two bones and a knee that points away from the camera side.
    along.copy(this.hand).sub(this.shoulder);
    const length = clamp(along.length(), 4, (UPPER + FORE) * 0.999);
    along.normalize();
    this.hinge.set(Math.sin(yaw), 0, Math.cos(yaw));
    across.crossVectors(along, this.hinge).normalize();
    const cos = clamp(
      (UPPER ** 2 + length ** 2 - FORE ** 2) / (2 * UPPER * length),
      -1,
      1
    );
    this.elbow
      .copy(this.shoulder)
      .addScaledVector(along, UPPER * cos)
      .addScaledVector(across, -UPPER * Math.sqrt(1 - cos * cos));
    this.hinge.crossVectors(along, across).normalize();
    pose(this.upper, this.shoulder, this.elbow, this.hinge);
    pose(this.fore, this.elbow, this.hand, this.hinge);
    this.wrist.position.copy(this.hand);
    this.wrist.rotation.y = yaw;
    // Forward by a fifth of the chord, so the fingers straddle the wing.
    this.wrist.translateZ(0.2 * PLANE_SCALE);
    const open = (1 - shut) * 0.95;
    this.jaws[0].rotation.z = this.jaws[1].rotation.z = open;
    this.cloud.position.copy(this.shoulder);
    this.cloud.position.y += 0.4;
    this.cloud.rotation.y = yaw + 0.6;
  }
}
