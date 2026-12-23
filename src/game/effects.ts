import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Vector3,
  type Camera,
  type Object3D,
  type Scene,
} from 'three';

interface Scrap {
  position: Vector3;
  velocity: Vector3;
  axis: Vector3;
  spin: number;
  angle: number;
  size: number;
  life: number;
  drag: number;
  gravity: number;
}

const matrix = new Matrix4();
const rotation = new Quaternion();
const scale = new Vector3();
const color = new Color();
const random = (low: number, high: number) =>
  low + Math.random() * (high - low);

/** One instanced mesh of tumbling scraps, recycled oldest first. */
class Scraps {
  readonly mesh: InstancedMesh;
  private scraps: Scrap[];
  private next = 0;
  private live = 0;

  constructor(geometry: BufferGeometry, count: number, roughness: number) {
    this.mesh = new InstancedMesh(
      geometry,
      new MeshStandardMaterial({ side: DoubleSide, roughness }),
      count
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.scraps = Array.from({ length: count }, () => ({
      position: new Vector3(),
      velocity: new Vector3(),
      axis: new Vector3(1, 0, 0),
      spin: 0,
      angle: 0,
      size: 0,
      life: 0,
      drag: 1,
      gravity: 1,
    }));
    matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, matrix);
      this.mesh.setColorAt(i, color);
    }
  }

  spawn(
    origin: Vector3,
    radius: number,
    speed: number,
    size: number,
    life: number,
    drag: number,
    gravity: number,
    tint: string
  ) {
    const index = this.next;
    this.next = (this.next + 1) % this.scraps.length;
    const scrap = this.scraps[index];
    const direction = scrap.axis
      .set(random(-1, 1), random(-0.8, 1), random(-1, 1))
      .normalize();
    scrap.position.copy(origin).addScaledVector(direction, radius);
    scrap.velocity.copy(direction).multiplyScalar(speed * random(0.35, 1));
    scrap.axis.set(random(-1, 1), random(-1, 1), random(-1, 1)).normalize();
    scrap.angle = random(0, 6);
    scrap.spin = random(-9, 9);
    scrap.size = size * random(0.6, 1.25);
    scrap.life = life * random(0.7, 1.15);
    scrap.drag = drag;
    scrap.gravity = gravity;
    this.mesh.setColorAt(index, color.set(tint));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.live = Math.max(this.live, scrap.life);
    this.mesh.visible = true;
  }

  update(dt: number, eye: Vector3) {
    if (this.live <= 0) {
      this.mesh.visible = false;
      return;
    }
    this.live -= dt;
    this.scraps.forEach((scrap, index) => {
      if (scrap.size === 0) return;
      scrap.life -= dt;
      const { position, velocity } = scrap;
      velocity.multiplyScalar(Math.exp(-scrap.drag * dt));
      velocity.y -= scrap.gravity * dt;
      position.addScaledVector(velocity, dt);
      // Paper flutters sideways as it falls.
      position.x += Math.sin(scrap.angle * 1.7) * dt * 0.8;
      scrap.angle += scrap.spin * dt;
      const size =
        scrap.life <= 0 ? 0 : scrap.size * Math.min(1, scrap.life * 2);
      if (scrap.life <= 0) scrap.size = 0;
      // Shrink whatever flies at the lens, or it covers the view.
      const near = Math.min(1, Math.max(0, (position.distanceTo(eye) - 2) / 9));
      rotation.setFromAxisAngle(scrap.axis, scrap.angle);
      matrix.compose(position, rotation, scale.setScalar(size * near));
      this.mesh.setMatrixAt(index, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A curved, torn-looking piece of balloon skin. */
function shardGeometry() {
  const n = 5;
  const vertices: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const width = 0.5 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.03;
    const bend = Math.sin(t * Math.PI) * 0.22;
    const ragged = (i % 2 ? 1 : -1) * 0.05;
    vertices.push(
      -width + ragged,
      t - 0.5,
      bend,
      width + ragged,
      t - 0.5,
      bend
    );
    if (i < n) {
      const a = i * 2;
      faces.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** Smoke from the wingtips: a ribbon through the last places it was. */
class Trail {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private points: { at: Vector3; strength: number }[] = [];
  private static readonly LENGTH = 84;

  constructor() {
    const n = Trail.LENGTH;
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute(new Float32Array(n * 6), 3)
    );
    geometry.setAttribute(
      'color',
      new Float32BufferAttribute(new Float32Array(n * 8), 4)
    );
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(index);
    this.mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  clear() {
    this.points.length = 0;
  }

  update(tip: Vector3, strength: number, eye: Vector3, brightness: number) {
    const { points } = this;
    const last = points[0];
    if (!last || last.at.distanceToSquared(tip) > 0.5) {
      const reused =
        points.length >= Trail.LENGTH - 1 ? points.pop()! : undefined;
      const next = reused ?? { at: new Vector3(), strength: 0 };
      next.at.copy(tip);
      next.strength = strength;
      points.unshift(next);
    }
    this.mesh.visible = points.some((point) => point.strength > 0.01);
    if (!this.mesh.visible) return;
    const { position, color } = this.mesh.geometry.attributes;
    for (let i = 0; i < Trail.LENGTH; i++) {
      const point =
        i === 0 ? tip : points[Math.min(i - 1, points.length - 1)].at;
      const next = points[Math.min(i, points.length - 1)];
      const age = i / (Trail.LENGTH - 1);
      along.copy(point).sub(next.at);
      if (along.lengthSq() < 1e-6) along.set(0, 0, 1);
      across.copy(eye).sub(point).cross(along).normalize();
      const width = 0.03 + age * 0.13;
      position.setXYZ(
        i * 2,
        point.x + across.x * width,
        point.y + across.y * width,
        point.z + across.z * width
      );
      position.setXYZ(
        i * 2 + 1,
        point.x - across.x * width,
        point.y - across.y * width,
        point.z - across.z * width
      );
      const alpha =
        i >= points.length ? 0 : next.strength * (1 - age) ** 1.2 * 0.6;
      color.setXYZW(i * 2, brightness, brightness, brightness, alpha);
      color.setXYZW(i * 2 + 1, brightness, brightness, brightness, alpha);
    }
    position.needsUpdate = color.needsUpdate = true;
  }
}
const along = new Vector3();
const across = new Vector3();
const tip = new Vector3();

export class Effects {
  private trails = [new Trail(), new Trail()];
  private confetti = new Scraps(new PlaneGeometry(0.32, 0.2), 520, 0.5);
  private shards = new Scraps(shardGeometry(), 90, 0.45);
  private rings: { mesh: Mesh<RingGeometry, MeshBasicMaterial>; age: number }[];

  constructor(scene: Scene) {
    const ring = new RingGeometry(0.955, 1, 72);
    this.rings = Array.from({ length: 4 }, () => {
      const mesh = new Mesh(
        ring,
        new MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          side: DoubleSide,
        })
      );
      mesh.visible = false;
      return { mesh, age: 1 };
    });
    scene.add(
      this.confetti.mesh,
      this.shards.mesh,
      ...this.rings.map(({ mesh }) => mesh),
      ...this.trails.map(({ mesh }) => mesh)
    );
  }

  /** `radius` is the size of whatever popped. */
  burst(origin: Vector3, radius: number, colors: string[], shards = true) {
    const pick = () => colors[Math.floor(Math.random() * colors.length)];
    const pieces = Math.round(50 + radius * 16);
    for (let i = 0; i < pieces; i++)
      this.confetti.spawn(
        origin,
        radius * Math.random(),
        11 + radius * 3,
        0.7 + radius * 0.07,
        3.4,
        1.9,
        4.2,
        pick()
      );
    if (shards)
      for (let i = 0; i < 26; i++)
        this.shards.spawn(
          origin,
          radius * 0.8,
          8 + radius * 2.2,
          0.5 + radius * 0.27,
          2.2,
          1.7,
          6.5,
          pick()
        );
    const ring = this.rings.reduce((a, b) => (a.age > b.age ? a : b));
    ring.age = 0;
    ring.mesh.position.copy(origin);
    ring.mesh.userData.radius = radius;
    ring.mesh.visible = true;
  }

  clearTrails() {
    for (const trail of this.trails) trail.clear();
  }

  /** `strength` 0..1 of the smoke that `plane` leaves right now. */
  smoke(plane: Object3D, strength: number, camera: Camera, night: number) {
    this.trails.forEach((trail, index) => {
      tip.set(index ? -2.62 : 2.62, 0.82, -0.2);
      plane.localToWorld(tip);
      trail.update(tip, strength, camera.position, 1 - night * 0.45);
    });
  }

  /** Everything a card should not dim. */
  get objects(): Object3D[] {
    return [
      this.confetti.mesh,
      this.shards.mesh,
      ...this.rings.map(({ mesh }) => mesh),
      ...this.trails.map(({ mesh }) => mesh),
    ];
  }

  update(dt: number, camera: Camera) {
    this.confetti.update(dt, camera.position);
    this.shards.update(dt, camera.position);
    for (const ring of this.rings) {
      if (!ring.mesh.visible) continue;
      ring.age += dt / 0.45;
      if (ring.age >= 1) {
        ring.mesh.visible = false;
        continue;
      }
      const eased = 1 - (1 - ring.age) ** 3;
      ring.mesh.quaternion.copy(camera.quaternion);
      ring.mesh.scale.setScalar(
        (ring.mesh.userData.radius as number) * (0.8 + eased * 1.5)
      );
      ring.mesh.material.opacity = (1 - ring.age) * 0.22;
    }
  }
}
