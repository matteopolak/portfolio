import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  FrontSide,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Models } from './models';

/*
 * The aeroplane that tows the name around the home island. The opening camera
 * flies beside it; afterwards it keeps going round.
 */
const RADIUS = 66;
const HEIGHT = 34;
const PACE = 9.5;
const COLUMNS = 56;
const ROWS = 8;
const PLANE = 1.1;
/** From the plane to the pole at the front of the cloth. */
const ROPE = 7;

export interface Lettering {
  lines: string[];
  small?: string;
}

function cloth({ lines, small }: Lettering) {
  const scale = 150;
  const pad = 70;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const font = `700 ${scale}px B612, sans-serif`;
  const set = () => {
    context.font = font;
    context.letterSpacing = '6px';
    context.textBaseline = 'middle';
    context.textAlign = 'center';
  };
  set();
  canvas.width = Math.ceil(
    Math.max(...lines.map((line) => context.measureText(line).width)) + pad * 2
  );
  const line = scale * 1.06;
  canvas.height = Math.ceil(lines.length * line + 64 + (small ? 74 : 0));
  const { width, height } = canvas;
  context.fillStyle = '#fbf6e9';
  context.fillRect(0, 0, width, height);
  // Red hems, and the seams between the panels.
  context.fillStyle = '#c8322b';
  context.fillRect(0, 0, width, 14);
  context.fillRect(0, height - 14, width, 14);
  context.strokeStyle = '#d9cfb8';
  context.lineWidth = 2;
  for (let x = 150; x < width; x += 150) {
    context.beginPath();
    context.moveTo(x, 14);
    context.lineTo(x, height - 14);
    context.stroke();
  }
  set();
  context.fillStyle = '#c8322b';
  lines.forEach((text, i) =>
    context.fillText(text, width / 2, 36 + line * (i + 0.5))
  );
  if (small) {
    context.font = '700 58px B612, sans-serif';
    context.letterSpacing = '3px';
    context.fillStyle = '#1d3a5f';
    context.fillText(small, width / 2, 36 + lines.length * line + 24);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, ratio: width / height };
}

export class Banner {
  readonly group = new Group();
  /** Middle of the whole train, for the camera to look at. */
  readonly middle = new Vector3();
  /** Outwards from the circle at the middle. */
  readonly side = new Vector3();
  readonly length: number;
  private plane = new Group();
  private prop: Group;
  private geometry: PlaneGeometry;
  private rope: Line<BufferGeometry, LineBasicMaterial>;
  private width: number;
  private height: number;
  private angle = 1.05;
  private at = new Vector3();

  constructor(world: Models, lettering: Lettering) {
    // The player's aeroplane in a red coat.
    const coat = (group: Group) =>
      group.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const tints = child.geometry.getAttribute('color');
        if (!tints) return;
        const color = new Color();
        const values = new Float32Array(tints.count * 3);
        const hsl = { h: 0, s: 0, l: 0 };
        for (let i = 0; i < tints.count; i++) {
          color.fromBufferAttribute(tints, i).getHSL(hsl);
          if (hsl.h > 0.08 && hsl.h < 0.17 && hsl.s > 0.7)
            color.setRGB(color.r * 0.72, color.r * 0.045, color.r * 0.035);
          color.toArray(values, i * 3);
        }
        child.geometry = child.geometry.clone();
        child.geometry.setAttribute(
          'color',
          new Float32BufferAttribute(values, 3)
        );
      });
    for (const part of [
      'plane',
      'aileron_l',
      'aileron_r',
      'elevator',
      'rudder',
    ])
      this.plane.add(world.create(part));
    this.prop = world.create('prop');
    this.prop.position.set(0, -0.02, 1.8);
    this.plane.add(this.prop);
    coat(this.plane);
    this.plane.scale.setScalar(PLANE);
    this.plane.rotation.order = 'YXZ';

    const { texture, ratio } = cloth(lettering);
    this.height = lettering.lines.length > 1 ? 7 : 4.6;
    this.width = this.height * ratio;
    this.length = this.width + ROPE + 6;
    this.geometry = new PlaneGeometry(1, 1, COLUMNS, ROWS);
    const front = new Mesh(
      this.geometry,
      new MeshStandardMaterial({
        map: texture,
        roughness: 0.9,
        side: FrontSide,
      })
    );
    // Written the right way round on the back as well.
    const mirrored = texture.clone();
    mirrored.wrapS = RepeatWrapping;
    mirrored.repeat.x = -1;
    const back = new Mesh(
      this.geometry,
      new MeshStandardMaterial({
        map: mirrored,
        roughness: 0.9,
        side: BackSide,
      })
    );
    for (const mesh of [front, back]) {
      // Sunlight glows through the cloth, so it is never in full shade.
      const material = mesh.material;
      material.emissiveMap = material.map;
      material.emissive.set('#ffffff');
      material.emissiveIntensity = 0.24;
      mesh.frustumCulled = false;
      mesh.castShadow = mesh === front;
    }

    this.rope = new Line(
      new BufferGeometry(),
      new LineBasicMaterial({ color: '#3a3f45' })
    );
    this.rope.geometry.setAttribute(
      'position',
      new Float32BufferAttribute(new Float32Array(15), 3)
    );
    this.rope.frustumCulled = false;
    this.group.add(this.plane, front, back, this.rope);
  }

  /** A point on the circle, `behind` metres after the plane. */
  private along(behind: number, height: number, out: number, to: Vector3) {
    const a = this.angle - behind / RADIUS;
    const r = RADIUS + out;
    return to.set(Math.cos(a) * r, height, Math.sin(a) * r);
  }

  update(time: number, dt: number) {
    // Clockwise seen from above, so the name reads forwards from outside.
    this.angle += (PACE / RADIUS) * dt;
    const { at } = this;
    const y = HEIGHT + Math.sin(time * 0.7) * 0.35;
    this.along(0, y, 0, this.plane.position);
    this.plane.rotation.set(
      Math.sin(time * 0.7 + 1) * 0.03,
      -this.angle,
      0.13 + Math.sin(time * 0.9) * 0.03
    );
    this.prop.rotation.z += dt * 36;

    const { position } = this.geometry.attributes;
    for (let row = 0; row <= ROWS; row++)
      for (let column = 0; column <= COLUMNS; column++) {
        const t = column / COLUMNS;
        const v = 0.5 - row / ROWS;
        const s = t * this.width;
        // Stiff at the pole, looser towards the tail.
        const loose = 0.12 + t * 0.62;
        const wave =
          Math.sin(s * 0.42 - time * 3.4 + v * 0.7) * loose +
          Math.sin(s * 0.95 - time * 5.6 - v) * loose * 0.28;
        const sag = -t * t * 0.7 + Math.sin(s * 0.3 - time * 2.2) * loose * 0.3;
        this.along(
          ROPE + 2.8 + s,
          y - 1.1 + v * this.height + sag,
          wave + v * 0.25,
          at
        );
        position.setXYZ(row * (COLUMNS + 1) + column, at.x, at.y, at.z);
      }
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();

    // From the tail, out to both ends of the pole.
    const line = this.rope.geometry.attributes.position;
    const corner = (index: number, column: number) =>
      line.setXYZ(
        index,
        position.getX(column),
        position.getY(column),
        position.getZ(column)
      );
    corner(0, 0);
    this.along(2.8, y + 0.1, 0, at);
    line.setXYZ(1, at.x, at.y, at.z);
    corner(2, ROWS * (COLUMNS + 1));
    corner(3, 0);
    corner(4, 0);
    line.needsUpdate = true;

    const half = MathUtils.lerp(0, this.length, 0.5);
    this.along(half - 2, y - 1, 0, this.middle);
    this.side.set(this.middle.x, 0, this.middle.z).normalize();
  }
}
