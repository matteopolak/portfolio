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
  type Camera,
  type Object3D,
  type Sprite,
} from 'three';
import { sharedUniforms } from './sky';
import { Models, textSprite } from './models';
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
  /** Horizontal direction the camera prefers to look from. */
  view: Vector3;
  /** Extra per-frame work (the blimp's route, word sprites). */
  animate?: (time: number, camera: Camera) => void;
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
    uniform vec3 uSun;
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
      vec3 h = normalize(uSun + v);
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

const golden = Math.PI * (3 - Math.sqrt(5));

/** Where everything floats: (x, height, z), and the side to look at it from. */
function layout(item: GameItem, index: number, total: number) {
  const t = total > 1 ? index / total : 0;
  switch (item.kind) {
    case 'job': {
      // A zigzag straight off the end of the runway, newest first.
      const side = index % 2 ? 1 : -1;
      return {
        at: new Vector3(side * 20, 30 + index * 4, -92 - index * 44),
        view: new Vector3(-side * 0.35, 0, 1),
      };
    }
    case 'project': {
      // A wide ring around the twin hills, rising and falling.
      const a = Math.PI * 0.95 + t * Math.PI * 2;
      return {
        at: new Vector3(
          165 + Math.cos(a) * 88,
          25 + Math.sin(a * 3) * 9 + (index % 2) * 5,
          -112 + Math.sin(a) * 88
        ),
        view: new Vector3(Math.cos(a), 0, Math.sin(a) + 0.5),
      };
    }
    case 'win': {
      // A spiral climb around the snowy peak.
      const a = 0.3 + t * Math.PI * 3.1;
      const r = 66 - t * 26;
      return {
        at: new Vector3(
          -165 + Math.cos(a) * r,
          17 + t * 47,
          -165 + Math.sin(a) * r
        ),
        // Along the slope, so the sea is behind it rather than the rock.
        view: new Vector3(
          Math.cos(a) * 0.35 - Math.sin(a),
          0,
          Math.sin(a) * 0.35 + Math.cos(a)
        ),
      };
    }
    case 'skills': {
      const a = 0.2 + index * (Math.PI / 2);
      return {
        at: new Vector3(110 + Math.cos(a) * 23, 24, 62 + Math.sin(a) * 23),
        view: new Vector3(Math.cos(a), 0, Math.sin(a) + 0.4),
      };
    }
    case 'education':
      return {
        at: new Vector3(-138, 36, 42),
        view: new Vector3(0.45, 0, 1),
      };
    case 'opensource':
      return { at: new Vector3(58, 24, -34), view: new Vector3(0.5, 0, 1) };
    case 'contact':
      return { at: new Vector3(-52, 20, -34), view: new Vector3(-0.2, 0, 1) };
    case 'blog':
      return { at: new Vector3(-62, 56, -92), view: new Vector3(0.2, 0, 1) };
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
  let animate: Thing['animate'];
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
    prize.add(
      sized(world.create(prizes[item.kind]), item.kind === 'skills' ? 3 : 2.4)
    );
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
    } else if (item.kind === 'skills') {
      const words = item.words ?? [];
      const balloons = words.map((word, index) => {
        const a = index * golden;
        const r = index === 0 ? 0 : 1.15 * Math.sqrt(index + 0.5);
        const at = new Vector3(
          Math.cos(a) * r,
          2.1 - r * r * 0.17 + (index % 2) * 0.5,
          Math.sin(a) * r
        );
        const skin = sized(
          world.create('party', { skin: index % 2 ? second : first }),
          1.28
        );
        skin.position.copy(at);
        skin.rotation.set(at.z * 0.12, a, -at.x * 0.12);
        const label = textSprite(word, 0.52, { ink: '#ffffff' });
        label.renderOrder = 3;
        shell.add(skin, label);
        shell.add(
          thread([
            [at.x, at.y - 1.4, at.z],
            [at.x * 0.3, -1.2, at.z * 0.3],
            [0, -4.2, 0],
          ])
        );
        const floating = textSprite(word, 0.62, {
          ink: '#15171a',
          paper: '#ffc20e',
        });
        const turn = (index / words.length) * Math.PI * 2;
        floating.position.set(
          Math.cos(turn) * 4,
          [-2.2, 0.3, 2.7][index % 3],
          Math.sin(turn) * 4
        );
        prize.add(floating);
        return { at, label };
      });
      radius = 4.2;
      prizeRadius = 4;
      const local = new Vector3();
      animate = (_time, camera) => {
        // Keep each word on the side of its balloon that faces the camera.
        for (const { at, label } of balloons as {
          at: Vector3;
          label: Sprite;
        }[]) {
          local.copy(camera.position);
          shell.worldToLocal(local);
          local.sub(at).normalize();
          label.position.copy(at).addScaledVector(local, 1.12);
          label.position.y += 0.22;
        }
      };
    }
  }
  return { shell, prize, radius, prizeRadius, animate };
}

export function createThings(items: GameItem[], world: Models): Thing[] {
  const counts = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const { kind } of items) totals.set(kind, (totals.get(kind) ?? 0) + 1);
  return items.map((item, order) => {
    const index = counts.get(item.kind) ?? 0;
    counts.set(item.kind, index + 1);
    const { at, view } = layout(item, index, totals.get(item.kind)!);
    const parts = build(item, world);
    const group = new Group();
    group.position.copy(at);
    group.add(parts.shell, parts.prize);
    parts.prize.visible = false;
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
      view: view.normalize(),
    };
  });
}

/** Puts a project's model inside its bubble once the second pack has loaded. */
export function fillBubble(thing: Thing, projects: Models) {
  if (!projects.has(thing.item.id)) return;
  const model: Object3D = sized(projects.create(thing.item.id), 1.95);
  // One model serves as both the bubble's content and the prize.
  thing.prize.add(model);
  thing.prizeRadius = 2.6;
}
