import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { sharedUniforms } from './sky';
import type { Models } from './models';
import { CANOPY, ENVELOPE, logoTexture, wrapLogo } from './logos';
import type { GameItem } from './types';

/** Something in the sky: a shell to pop and the prize inside. */
export interface Thing {
  item: GameItem;
  /** Rest position; `group.position` bobs around it. */
  home: Vector3;
  group: Group;
  shell: Group;
  prize: Group;
  /** Radius of the shell, for darts, collisions and picking. */
  radius: number;
  /** Radius of the prize, for framing. */
  prizeRadius: number;
  popped: boolean;
  /** 0..1 pop-in of the prize. */
  reveal: number;
  phase: number;
  /** Flying ahead along its trail: where, and how much (0..1). */
  lead: { at: Vector3; share: number; on: boolean };
  /** How much it bobs, and how far it is turned while on show. */
  calm: number;
  sway: number;
  /** Horizontal direction the camera prefers to look from. */
  view: Vector3;
}

const bubbleGeometry = new SphereGeometry(1, 40, 28);
const bubbleMaterial = new ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vNormal2;
    varying vec3 vView;
    void main() {
      vec3 offset = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float w = sin(position.y * 3.0 + uTime * 1.7 + offset.x) * sin(position.x * 2.6 - uTime * 1.3 + offset.z);
      vec4 world = modelMatrix * vec4(position * (1.0 + w * 0.018), 1.0);
      vNormal2 = normalize(mat3(modelMatrix) * normal);
      vView = cameraPosition - world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uNight;
    uniform float uTime;
    uniform vec3 uLight;
    varying vec3 vNormal2;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(vNormal2);
      vec3 v = normalize(vView);
      float facing = max(dot(n, v), 0.0);
      float rim = pow(1.0 - facing, 2.6);
      // Thin-film colours that slide down the skin.
      float film = 2.2 / max(facing + 0.25, 0.25) + n.y * 2.0 + sin(n.x * 4.0 + uTime * 0.4) * 0.6;
      vec3 hue = 0.5 + 0.5 * cos(film * 1.9 + vec3(0.0, 2.1, 4.2));
      vec3 h = normalize(uLight + v);
      float spark = pow(max(dot(n, h), 0.0), 420.0) * 2.2 + pow(max(dot(-n, h), 0.0), 60.0) * 0.12;
      // A soft window-shaped highlight.
      vec3 w = normalize(v + vec3(-0.5, 0.75, 0.0));
      spark += smoothstep(0.93, 0.965, dot(n, w)) * 0.13;
      vec3 skin = mix(vec3(0.8, 0.93, 1.0), hue, 0.5) + spark * 2.0;
      float cover = clamp(rim * 1.15 + 0.07 + spark * 1.4, 0.0, 0.95);
      gl_FragColor = vec4(min(skin, 1.0) * mix(1.0, 0.62, uNight), cover);
      #include <colorspace_fragment>
    }`,
});

function thread(points: [number, number, number][]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(points.flat(), 3)
  );
  return new Line(
    geometry,
    new LineBasicMaterial({ color: '#e9ecef', transparent: true, opacity: 0.7 })
  );
}

type Spot = [x: number, y: number, z: number, viewX: number, viewZ: number];

/** Projects spread over the outer islands; the rest of the list shares a spot. */
const PROJECT_SPOTS: Spot[] = [
  [84, 27, -112, -0.5, 1],
  [176, 40, -52, 0.3, 1],
  [226, 30, -140, 0.9, 0.6],
  [118, 30, -186, -0.6, 1],
  [52, 34, -262, -1, 0.5],
  [186, 42, -238, 1, 0.6],
  [118, 27, 66, 0.5, 1],
  [62, 32, 118, 0.6, -1],
  [-20, 28, 104, -0.6, 1],
  [-106, 34, 116, 0.4, -1],
  [-152, 36, 176, -1, 0.3],
  [0, 40, 196, 0, 1],
];
/** Where anything that is not in the sky appears when picked from the list. */
const SHOWCASE: Spot = [86, 44, -26, -0.35, 1];

/** Where everything floats: (x, height, z), and the side to look at it from. */
function layout(item: GameItem, index: number, total: number): Spot {
  if (item.unlisted) return SHOWCASE;
  switch (item.kind) {
    case 'job': {
      // A zigzag straight off the end of the runway, newest first.
      const side = index % 2 ? 1 : -1;
      return [side * 20, 30 + index * 4, -92 - index * 44, -side * 0.35, 1];
    }
    case 'project':
      return PROJECT_SPOTS[index % PROJECT_SPOTS.length];
    case 'win': {
      // A spiral climb around the snowy peak.
      const t = total > 1 ? index / (total - 1) : 0;
      const a = 0.2 + t * Math.PI * 1.7;
      const r = 66 - t * 14;
      return [
        -165 + Math.cos(a) * r,
        22 + t * 40,
        -165 + Math.sin(a) * r,
        // Along the slope, so the sea is behind it rather than the rock.
        Math.cos(a) * 0.35 - Math.sin(a),
        Math.sin(a) * 0.35 + Math.cos(a),
      ];
    }
    case 'education':
      return [-138, 37, 42, 0.45, 1];
    case 'opensource':
      return [58, 26, -34, 0.5, 1];
    case 'contact':
      return [-54, 24, -38, -0.2, 1];
    case 'blog':
      return [-62, 56, -92, 0.2, 1];
    case 'skills':
      return SHOWCASE;
  }
}

const prizes: Record<Exclude<GameItem['kind'], 'job' | 'project'>, string> = {
  win: 'trophy',
  skills: 'toolbox',
  education: 'diploma',
  opensource: 'branches',
  contact: 'mailbox',
  blog: 'typewriter',
};

function sized(model: Group, scale: number, y = 0) {
  model.scale.setScalar(scale);
  model.position.y = y;
  return model;
}

function build(item: GameItem, world: Models) {
  const shell = new Group();
  const prize = new Group();
  const [first, second] = item.colors;
  const slots = { envA: first, envB: second };
  let radius = 2.7;
  let prizeRadius = 2.5;

  if (item.kind === 'job') {
    const scale = 1.55;
    const envelope = world.create('envelope', slots);
    // Lit from inside by the burner at night (see game.ts). Only the fabric:
    // every other material is shared with the rest of the world.
    const fabric = new Set<MeshStandardMaterial>();
    envelope.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const material = child.material as MeshStandardMaterial;
      if (material.name in slots) fabric.add(material);
    });
    for (const material of fabric) material.emissive.copy(material.color);
    shell.userData.fabric = [...fabric];
    shell.add(sized(envelope, scale, -5.4 * scale));
    shell.add(sized(world.create('basket'), scale, -7.7 * scale));
    prize.add(sized(world.create('parachute', slots), scale, -3.2 * scale));
    prize.add(sized(world.create('basket'), scale, -3.2 * scale));
    if (item.logo)
      void logoTexture(item.logo).then((texture) => {
        shell.add(
          sized(
            wrapLogo(texture, ENVELOPE, 0.51, 1.75, 3, 1.075),
            scale,
            -5.4 * scale
          )
        );
        prize.add(
          sized(
            wrapLogo(texture, CANOPY, 0.4, 1.0, 4, 1.075),
            scale,
            -3.2 * scale
          )
        );
      });
    radius = 6;
    prizeRadius = 6.2;
  } else if (item.kind === 'project') {
    const bubble = new Mesh(bubbleGeometry, bubbleMaterial);
    bubble.scale.setScalar(2.9);
    bubble.renderOrder = 2;
    shell.add(bubble);
    radius = 2.9;
  } else {
    if (item.kind === 'win') {
      shell.add(sized(world.create('star'), 1.6));
      shell.add(
        thread([
          [0, -1.7, 0],
          [0.2, -3.2, 0.1],
          [-0.1, -4.8, 0],
        ])
      );
    } else if (item.kind === 'education') {
      shell.add(sized(world.create('cap'), 2.7));
      radius = 4.2;
    } else if (item.kind === 'opensource') {
      shell.add(sized(world.create('heart'), 1.9));
      shell.add(
        thread([
          [0, -3, 0],
          [0.3, -5, 0.1],
          [-0.1, -7.5, 0],
        ])
      );
      radius = 3.4;
    } else if (item.kind === 'contact') {
      shell.add(sized(world.create('mail'), 1.9));
      shell.add(
        thread([
          [0, -2.1, 0],
          [-0.3, -4.5, 0.1],
          [0.1, -7, 0],
        ])
      );
      radius = 3.6;
    } else if (item.kind === 'blog') {
      const blimp = sized(world.create('blimp'), 1.15);
      shell.add(blimp);
      radius = 7;
    }
  }
  return { shell, prize, radius, prizeRadius };
}

export function createThings(items: GameItem[], world: Models): Thing[] {
  const counts = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const { kind, unlisted } of items)
    if (!unlisted) totals.set(kind, (totals.get(kind) ?? 0) + 1);
  return items.map((item, order) => {
    const index = counts.get(item.kind) ?? 0;
    if (!item.unlisted) counts.set(item.kind, index + 1);
    const [x, y, z, viewX, viewZ] = layout(item, index, totals.get(item.kind)!);
    const at = new Vector3(x, y, z);
    const view = new Vector3(viewX, 0, viewZ).normalize();
    const parts = build(item, world);
    const group = new Group();
    group.position.copy(at);
    group.add(parts.shell, parts.prize);
    group.visible = !item.unlisted;
    parts.prize.visible = item.kind === 'project';
    // Labelled sides face the way players arrive from.
    parts.shell.rotation.y = Math.atan2(view.x, view.z);
    return {
      item,
      home: at,
      group,
      ...parts,
      popped: false,
      reveal: 0,
      phase: order * 1.7,
      lead: { at: at.clone(), share: 0, on: false },
      calm: 1,
      sway: 0,
      view,
    };
  });
}

/** Adds what comes with the later packs: prizes, and the models in bubbles. */
export function fillPrizes(things: Thing[], extras: Models) {
  for (const { item, prize } of things)
    if (item.kind !== 'job' && item.kind !== 'project')
      prize.add(
        sized(
          extras.create(prizes[item.kind]),
          item.kind === 'skills' ? 3 : 2.4
        )
      );
}
/** The models for the bubbles, to add when they are ready to be drawn. */
export function fillBubbles(
  things: Thing[],
  projects: Models
): [Thing, Group][] {
  // One model serves as both the bubble's content and the prize.
  return things
    .filter(({ item }) => item.kind === 'project' && projects.has(item.id))
    .map((thing) => [thing, sized(projects.create(thing.item.id), 1.95)]);
}
