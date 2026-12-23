import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  type PerspectiveCamera,
  type Vector3,
} from 'three';

/*
 * Words that burst out of a ring: the letters fly apart, find their places,
 * stay long enough to be read and scatter. They hang in front of the camera
 * and are always drawn on top, one draw per phrase.
 */

const CELL = 112;
const FONT = 78;
/** Letters in one phrase, at most. */
const ROOM = 160;
/** Metres in front of the camera. */
const AWAY = 20;

interface Glyph {
  u: number;
  v: number;
  /** Share of the font size the letter takes up. */
  advance: number;
}

/** Every letter that will be needed, drawn once. */
export class Alphabet {
  readonly texture: CanvasTexture;
  readonly cell: Vector2;
  private glyphs = new Map<string, Glyph>();

  constructor(texts: string[]) {
    const letters = [...new Set(texts.join(' ').replaceAll('*', ''))];
    const columns = Math.ceil(Math.sqrt(letters.length));
    const rows = Math.ceil(letters.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = columns * CELL;
    canvas.height = rows * CELL;
    const context = canvas.getContext('2d')!;
    context.font = `700 ${FONT}px B612, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.lineJoin = 'round';
    context.lineWidth = 15;
    context.strokeStyle = '#10233d';
    context.fillStyle = '#ffffff';
    letters.forEach((letter, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = (column + 0.5) * CELL;
      const y = row * CELL + CELL * 0.72;
      context.strokeText(letter, x, y);
      context.fillText(letter, x, y);
      this.glyphs.set(letter, {
        u: column / columns,
        v: 1 - (row + 1) / rows,
        advance: context.measureText(letter).width / FONT,
      });
    });
    this.cell = new Vector2(1 / columns, 1 / rows);
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;
  }

  get(letter: string) {
    return this.glyphs.get(letter) ?? this.glyphs.get(' ');
  }

  width(text: string) {
    let width = 0;
    for (const letter of text.replaceAll('*', ''))
      width += this.get(letter)?.advance ?? 0;
    return width;
  }
}

export interface Phrase {
  text: string;
  /** Font size compared to the others. */
  size: number;
}

/** Breaks a line into as few rows as fit, all about equally long. */
function wrap(text: string, room: number, alphabet: Alphabet) {
  const words = text.split(' ');
  const fill = (goal: number) => {
    const out: string[] = [];
    let row = '';
    for (const word of words) {
      const longer = row ? `${row} ${word}` : word;
      if (row && alphabet.width(longer) > goal) {
        out.push(row);
        row = word;
      } else row = longer;
    }
    return [...out, row];
  };
  let best = fill(room);
  // Narrower for as long as it does not take another row.
  for (let goal = room * 0.95; goal > room * 0.4; goal *= 0.95) {
    const rows = fill(goal);
    if (rows.length > best.length) break;
    best = rows;
  }
  return best;
}

export class Words {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private age = 0;
  private stay = 0;
  private leaving = -1;
  private tint = new Color();

  constructor(
    private alphabet: Alphabet,
    private calm: boolean
  ) {
    const geometry = new BufferGeometry();
    const corner = new Float32Array(ROOM * 4 * 3);
    const index = new Uint16Array(ROOM * 6);
    for (let i = 0; i < ROOM; i++) {
      corner.set(
        [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
        i * 12
      );
      index.set(
        [0, 1, 2, 0, 2, 3].map((k) => k + i * 4),
        i * 6
      );
    }
    geometry.setAttribute('position', new BufferAttribute(corner, 3));
    for (const [name, size] of [
      ['place', 4],
      ['glyph', 2],
      ['tint', 3],
      ['chance', 4],
    ] as const)
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(ROOM * 4 * size), size)
      );
    geometry.setIndex(new BufferAttribute(index, 1));
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          uMap: { value: alphabet.texture },
          uCell: { value: alphabet.cell },
          uAge: { value: 0 },
          uLeave: { value: 0 },
          /** Where the ring was, in the plane of the words. */
          uFrom: { value: new Vector2() },
          uCalm: { value: calm ? 1 : 0 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        vertexShader: /* glsl */ `
          attribute vec4 place;
          attribute vec2 glyph;
          attribute vec3 tint;
          attribute vec4 chance;
          uniform vec2 uCell, uFrom;
          uniform float uAge, uLeave, uCalm;
          varying vec2 vUv;
          varying vec3 vTint;
          varying float vAlpha;
          void main() {
            vUv = glyph + (position.xy + 0.5) * uCell;
            vTint = tint;
            // Out of the ring in all directions first, then home with a bounce.
            float order = place.w;
            float fly = smoothstep(0.0, 0.32, uAge);
            float t = clamp((uAge - 0.2 - order * 0.3) / 0.5, 0.0, 1.0);
            float home = 1.0 + 2.2 * pow(t - 1.0, 3.0) + 1.2 * pow(t - 1.0, 2.0);
            vec2 out_ = uFrom + (chance.xy - 0.5) * vec2(17.0, 10.0) * (1.0 - pow(1.0 - fly, 3.0));
            vec2 at = mix(out_, place.xy, home);
            float turn = (chance.z - 0.5) * 9.0 * (1.0 - home);
            float size = place.z * mix(0.35 + chance.w * 0.5, 1.0, home) * smoothstep(0.0, 0.08, uAge);
            // A last glance, then off in every direction.
            float gone = clamp(uLeave * 1.5 - chance.w * 0.5, 0.0, 1.0);
            at += (normalize(chance.xy - 0.5 + 1e-3) * vec2(9.0, 5.0) + vec2(0.0, 2.5)) * gone * gone;
            turn += (chance.z - 0.5) * 7.0 * gone * gone;
            size *= 1.0 - gone * 0.75;
            vAlpha = 1.0 - gone;
            if (uCalm > 0.5) {
              at = place.xy; turn = 0.0; size = place.z;
              vAlpha = smoothstep(0.0, 0.3, uAge) * (1.0 - uLeave);
            }
            float c = cos(turn), s = sin(turn);
            at += mat2(c, s, -s, c) * position.xy * size;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          varying vec2 vUv;
          varying vec3 vTint;
          varying float vAlpha;
          void main() {
            vec4 ink = texture2D(uMap, vUv);
            gl_FragColor = vec4(ink.rgb * vTint, ink.a * vAlpha);
            #include <colorspace_fragment>
          }`,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 20;
  }

  /**
   * Bursts out of `from`. `room` is the free part of the screen, 0..1 across,
   * and `accent` colours what stands between asterisks.
   */
  show(
    phrases: Phrase[],
    from: Vector3,
    camera: PerspectiveCamera,
    room: number,
    accent: string,
    seconds?: number
  ) {
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2)) * AWAY;
    const wide = half * 2 * camera.aspect * room;
    const font = Math.min(half * 0.125, (wide * 0.92) / 10.5);
    const { geometry, material } = this.mesh;
    const { place, glyph, tint, chance } = geometry.attributes;
    let i = 0;
    let bright = false;
    const letters = phrases.reduce((sum, { text }) => sum + text.length, 0);
    const lines = phrases.flatMap(({ text, size }) =>
      wrap(text, (wide * 0.92) / (font * size), this.alphabet).map((row) => ({
        row,
        size: size * font,
      }))
    );
    // The block is centred around a line in the upper part of the view.
    const height = lines.reduce((sum, { size }) => sum + size * 1.22, 0);
    let y = Math.min(half * 0.5 + height / 2, half * 0.86);
    for (const { row, size } of lines) {
      y -= size * 1.22;
      let x = (-this.alphabet.width(row) * size) / 2;
      for (const letter of row) {
        if (letter === '*') {
          bright = !bright;
          continue;
        }
        const shape = this.alphabet.get(letter);
        if (!shape || i === ROOM) continue;
        const middle = x + (shape.advance * size) / 2;
        x += shape.advance * size;
        if (letter === ' ') continue;
        this.tint.set(bright ? accent : '#ffffff');
        const luck = [0, 0, 0, 0].map(() => Math.random());
        for (let k = i * 4; k < i * 4 + 4; k++) {
          place.setXYZW(
            k,
            middle,
            y + size * 0.36,
            (size * CELL) / FONT,
            i / letters
          );
          glyph.setXY(k, shape.u, shape.v);
          tint.setXYZ(k, this.tint.r, this.tint.g, this.tint.b);
          chance.setXYZW(k, luck[0], luck[1], luck[2], luck[3]);
        }
        i++;
      }
    }
    for (const attribute of [place, glyph, tint, chance])
      attribute.needsUpdate = true;
    geometry.setDrawRange(0, i * 6);

    const at = camera.worldToLocal(from.clone());
    const reach = AWAY / Math.max(-at.z, 4);
    const inView = at.z < 0;
    (material.uniforms.uFrom.value as Vector2).set(
      MathUtils.clamp(inView ? at.x * reach : 0, -half * 1.4, half * 1.4),
      MathUtils.clamp(inView ? at.y * reach : 0, -half, half * 0.8)
    );
    this.age = 0;
    this.leaving = -1;
    this.stay = seconds ?? 1.9 + letters * 0.045;
    this.mesh.visible = true;
  }

  /** Scatters now, to make room for the next phrase. */
  leave() {
    if (this.mesh.visible && this.leaving < 0) this.leaving = 0;
  }

  update(dt: number, camera: PerspectiveCamera) {
    if (!this.mesh.visible) return;
    this.age += dt;
    if (this.leaving < 0 && this.age > this.stay) this.leaving = 0;
    if (this.leaving >= 0) this.leaving += dt / (this.calm ? 0.3 : 0.6);
    if (this.leaving >= 1) {
      this.mesh.visible = false;
      return;
    }
    const { uniforms } = this.mesh.material;
    uniforms.uAge.value = this.age;
    uniforms.uLeave.value = Math.max(this.leaving, 0);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.position
      .set(0, 0, -AWAY)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
  }
}
