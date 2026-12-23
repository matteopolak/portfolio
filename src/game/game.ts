import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  type Group,
} from 'three';
import {
  createSea,
  createSky,
  hazeColor,
  sharedUniforms,
  skyScene,
  SUN,
} from './sky';
import { createThings, fillBubble, type Thing } from './things';
import { createScenery, ISLANDS, type Scenery } from './scenery';
import { Controls } from './controls';
import { Effects } from './effects';
import { Models } from './models';
import { Sound } from './audio';
import worldUrl from './assets/world.bin?url';
import projectsUrl from './assets/projects.bin?url';
import type { GameItem } from './types';

export type Mode = 'idle' | 'takeoff' | 'fly' | 'focus';

export interface GameEvents {
  /** The world is on screen (projects may still be loading). */
  onReady(): void;
  /** Something popped for the first time. */
  onPop(id: string): void;
  /** The player hit something: show its card. */
  onOpen(id: string): void;
  onMode(mode: Mode): void;
  onHover(item: GameItem | undefined): void;
}

/** The part of the canvas not covered by the board or a card, in CSS pixels. */
export interface FreeArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Label {
  item: GameItem;
  x: number;
  y: number;
  near: number;
}

const CRUISE = 25;
const BOOST = 46;
const PLANE_SCALE = 1.25;
const RUNWAY_Y = 3.33 + 1.08 * PLANE_SCALE;
/** The world wraps the player back towards here. */
const CENTRE = new Vector3(0, 0, -80);
const EDGE = 330;

const clamp = MathUtils.clamp;
const damp = MathUtils.damp;
const angleTo = (from: number, to: number) =>
  MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
/** Overshoots a little, like something springing out of a box. */
const spring = (t: number) =>
  t <= 0 ? 0 : 1 - Math.exp(-6 * t) * Math.cos(9 * t);

interface Dart {
  model: Group;
  velocity: Vector3;
  target?: Thing;
  life: number;
}

export class Game {
  readonly sound = new Sound();
  things: Thing[] = [];
  mode: Mode = 'idle';
  focused?: Thing;
  /** Set by the page; shifts the view so the subject is centred in what is free. */
  freeArea: FreeArea = { left: 0, right: 0, top: 0, bottom: 0 };

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(52, 1, 0.3, 2600);
  private world = new Models();
  private effects = new Effects(this.scene);
  private scenery?: Scenery;
  private controls: Controls;
  private environments: { texture: Scene['environment'] }[] = [];
  private sunLight = new DirectionalLight('#fff1d6', 3);
  private skyLight = new HemisphereLight('#cfe8ff', '#6d7f63', 0.9);

  private plane?: Group;
  private prop?: Group;
  private position = new Vector3(0, RUNWAY_Y, 23);
  /** Parked at an angle, nose towards the camera; takeOff() lines it up. */
  private yaw = 0.95;
  private pitch = 0;
  private roll = 0;
  private speed = 0;
  private modeTime = 0;

  private darts: Dart[] = [];
  private reload = 0;
  private hovered?: Thing;
  private pending?: { thing: Thing; at: number; announce: boolean };
  private modelSpin = 0;

  private look = new Vector3();
  private cameraRoll = 0;
  private from = { position: new Vector3(), quaternion: new Quaternion() };
  private travel = { t: 1, length: 1, lift: 0 };
  private focusSide = new Vector3(0, 0, 1);
  private shift = { x: 0, y: 0 };

  private clock = 0;
  private slow = 1;
  private night = 0;
  private nightTarget = 0;
  private last = 0;
  private frame = 0;
  private slowFrames = 0;
  private ratio: number;
  private width = 1;
  private height = 1;
  private hidden = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private items: GameItem[],
    private events: GameEvents,
    private calm: boolean
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.ratio = Math.min(devicePixelRatio, coarse ? 1.75 : 2);

    this.scene.fog = new Fog('#b9dcec', 150, 980);
    this.scene.add(
      createSky(),
      this.skyLight,
      this.sunLight,
      this.sunLight.target
    );
    const shadow = this.sunLight.shadow;
    this.sunLight.castShadow = true;
    shadow.mapSize.setScalar(coarse ? 1024 : 2048);
    shadow.camera.left = shadow.camera.bottom = -46;
    shadow.camera.right = shadow.camera.top = 46;
    shadow.camera.far = 260;
    shadow.normalBias = 0.06;
    shadow.bias = -0.0004;

    this.controls = new Controls(canvas, {
      fire: (x, y) => this.fire(x, y),
      drag: (dx) => {
        this.modelSpin += dx * 0.01;
      },
      canSteer: () => this.mode === 'fly' || this.mode === 'takeoff',
    });
  }

  async start(night: boolean) {
    this.night = this.nightTarget = night ? 1 : 0;
    const generator = new PMREMGenerator(this.renderer);
    const sky = skyScene();
    this.environments = [0, 1].map((value) => {
      sharedUniforms.uNight.value = value;
      return { texture: generator.fromScene(sky, 0.02).texture };
    });
    generator.dispose();

    await Promise.all([
      this.world.load(worldUrl),
      // Balloon lettering is drawn to canvas, which does not wait for fonts.
      document.fonts?.load('700 44px B612').catch(() => undefined),
    ]);
    this.scenery = createScenery(this.world);
    this.scene.add(
      this.scenery.group,
      createSea(Object.values(ISLANDS).map(({ x, z, r }) => ({ x, z, r })))
    );
    this.plane = this.world.create('plane');
    this.prop = this.world.create('prop');
    this.prop.position.set(0, -0.04, 1.72);
    this.plane.add(this.prop);
    this.plane.scale.setScalar(PLANE_SCALE);
    this.plane.rotation.order = 'YXZ';
    this.scene.add(this.plane);
    this.things = createThings(this.items, this.world);
    for (const thing of this.things) {
      if (thing.item.kind === 'project') thing.prize.visible = true;
      this.scene.add(thing.group);
    }
    this.darts = Array.from({ length: 5 }, () => {
      const model = this.world.create('dart');
      model.visible = false;
      this.scene.add(model);
      return { model, velocity: new Vector3(), life: 0 };
    });

    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      this.sound.suspend(this.hidden);
      this.last = 0;
      if (!this.hidden) this.request();
    });
    this.request();
    this.events.onReady();

    const projects = new Models();
    await projects.load(projectsUrl);
    for (const thing of this.things)
      if (thing.item.kind === 'project') fillBubble(thing, projects);
  }

  // --- commands ----------------------------------------------------------------

  takeOff() {
    if (this.mode !== 'idle') return;
    this.sound.unlock();
    this.beginTravel(1.4);
    this.setMode('takeoff');
  }

  /** Marks what an earlier visit already popped, without the fireworks. */
  restore(ids: string[]) {
    for (const thing of this.things)
      if (ids.includes(thing.item.id)) this.open(thing, true);
  }

  /** Flies the camera to something and pops it on arrival. */
  select(id: string) {
    const thing = this.things.find(({ item }) => item.id === id);
    if (!thing) return;
    this.sound.unlock();
    this.focus(thing, false);
    if (!thing.popped)
      this.pending = {
        thing,
        at: this.clock + this.travel.length * 0.86,
        announce: false,
      };
  }

  /** Back to flying after a card closes. */
  resume() {
    if (this.mode !== 'focus') return;
    this.focused = undefined;
    this.pending = undefined;
    // Come out facing something that is still to pop.
    const next = this.things
      .filter(({ popped }) => !popped)
      .map(({ home }) => ({ home, distance: home.distanceTo(this.position) }))
      .filter(({ distance }) => distance > 30)
      .sort((a, b) => a.distance - b.distance)[0];
    if (next)
      this.yaw = Math.atan2(
        next.home.x - this.position.x,
        next.home.z - this.position.z
      );
    this.controls.recentre();
    this.beginTravel(1.1);
    this.setMode('fly');
  }

  reset() {
    this.resume();
    for (const thing of this.things) {
      thing.popped = false;
      thing.reveal = 0;
      thing.shell.visible = true;
      thing.prize.visible = thing.item.kind === 'project';
      thing.prize.scale.setScalar(1);
    }
  }

  setNight(night: boolean) {
    this.nightTarget = night ? 1 : 0;
  }

  celebrate() {
    const colors = ['#ffc20e', '#ffffff', '#e2452f', '#3d8bd9', '#2fa36b'];
    const forward = this.camera.getWorldDirection(new Vector3());
    for (let i = 0; i < 9; i++)
      setTimeout(() => {
        const at = this.camera.position
          .clone()
          .addScaledVector(forward, 34)
          .add(
            new Vector3(
              (Math.random() - 0.5) * 34,
              Math.random() * 14,
              (Math.random() - 0.5) * 34
            )
          );
        this.effects.burst(at, 3, colors, false);
        this.sound.pop(0.3);
      }, i * 280);
  }

  /** Throws a dart at whatever is under (x, y), or at the best target ahead. */
  fire(x?: number, y?: number) {
    this.sound.unlock();
    if (this.mode === 'idle' || this.mode === 'focus') {
      const thing = x === undefined ? undefined : this.pick(x, y!);
      if (thing && thing !== this.focused) this.events.onOpen(thing.item.id);
      return;
    }
    if (this.reload > 0 || !this.plane) return;
    const target =
      (x === undefined ? undefined : this.pick(x, y!)) ?? this.ahead();
    if (target?.popped) {
      this.events.onOpen(target.item.id);
      return;
    }
    const dart = this.darts.reduce((a, b) => (a.life < b.life ? a : b));
    this.reload = 0.22;
    dart.life = 3.2;
    dart.target = target;
    dart.model.visible = true;
    dart.model.position.copy(this.position);
    dart.model.position.y -= 0.6;
    const direction = target
      ? target.group.position.clone().sub(this.position)
      : this.forward(new Vector3());
    dart.velocity.copy(direction.normalize()).multiplyScalar(this.speed + 95);
    this.sound.throw();
  }

  /** What to name on screen: the hovered thing and the closest few ahead. */
  labels(): Label[] {
    if (this.mode === 'focus' || this.mode === 'idle') return [];
    const out: Label[] = [];
    for (const thing of this.things) {
      const distance = thing.group.position.distanceTo(this.camera.position);
      if (distance > 150 && thing !== this.hovered) continue;
      const point = this.project(thing, thing.radius + 1.6);
      if (!point) continue;
      out.push({ item: thing.item, x: point.x, y: point.y, near: distance });
    }
    out.sort((a, b) => a.near - b.near);
    const placed: Label[] = [];
    for (const label of out) {
      if (placed.length === 5) break;
      const clash = placed.some(
        ({ x, y }) => Math.abs(x - label.x) < 130 && Math.abs(y - label.y) < 28
      );
      if (!clash) placed.push(label);
    }
    return placed;
  }

  /** Positions relative to the plane, nose up, for the radar. */
  radar(range: number) {
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    return this.things.map(({ item, popped, group }) => {
      const dx = group.position.x - this.position.x;
      const dz = group.position.z - this.position.z;
      return {
        kind: item.kind,
        popped,
        x: (-dx * cos + dz * sin) / range,
        y: -(dx * sin + dz * cos) / range,
      };
    });
  }

  // --- picking -----------------------------------------------------------------

  private projected = new Vector3();

  private project(thing: Thing, above = 0) {
    const p = this.projected.copy(thing.group.position);
    p.y += above;
    const depth = p.distanceTo(this.camera.position);
    p.project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) return undefined;
    return {
      x: (p.x * 0.5 + 0.5) * this.width,
      y: (-p.y * 0.5 + 0.5) * this.height,
      depth,
    };
  }

  private pick(x: number, y: number) {
    const focal =
      this.height / 2 / Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    let best: Thing | undefined;
    let score = Infinity;
    for (const thing of this.things) {
      const point = this.project(thing);
      if (!point || point.depth > 420) continue;
      const reach = Math.max((thing.radius / point.depth) * focal * 1.25, 26);
      const off = Math.hypot(point.x - x, point.y - y);
      if (off > reach) continue;
      const value = point.depth * (0.4 + off / reach);
      if (value < score) {
        score = value;
        best = thing;
      }
    }
    return best;
  }

  /** The closest unpopped thing in a cone off the nose. */
  private ahead() {
    const forward = this.forward(new Vector3());
    const offset = new Vector3();
    let best: Thing | undefined;
    let score = Infinity;
    for (const thing of this.things) {
      if (thing.popped) continue;
      offset.copy(thing.group.position).sub(this.position);
      const distance = offset.length();
      const angle = offset.angleTo(forward);
      if (distance > 170 || angle > 0.55) continue;
      const value = distance * (1 + angle * 3);
      if (value < score) {
        score = value;
        best = thing;
      }
    }
    return best;
  }

  // --- popping -----------------------------------------------------------------

  private pop(thing: Thing, announce: boolean) {
    if (!thing.popped) {
      const { position } = thing.group;
      this.effects.burst(position, thing.radius, [
        ...thing.item.colors,
        '#ffc20e',
      ]);
      if (thing.item.kind === 'skills')
        for (let i = 1; i < 6; i++)
          setTimeout(() => this.sound.pop(0.1), i * 60 + Math.random() * 40);
      this.sound.pop(clamp(thing.radius / 7, 0.2, 1));
      this.sound.chime();
      if (!this.calm) this.slow = 0.3;
      this.open(thing, false);
      this.events.onPop(thing.item.id);
    }
    if (announce) {
      this.focus(thing, true);
      this.events.onOpen(thing.item.id);
    }
  }

  private open(thing: Thing, instantly: boolean) {
    thing.popped = true;
    thing.shell.visible = false;
    thing.prize.visible = true;
    thing.reveal = instantly ? 3 : 0;
  }

  private focus(thing: Thing, nearby: boolean) {
    const distance = this.camera.position.distanceTo(thing.group.position);
    this.focusSide.copy(thing.view);
    if (nearby) {
      // Keep looking from roughly where the player is.
      const side = this.camera.position
        .clone()
        .sub(thing.group.position)
        .setY(0);
      if (side.lengthSq() > 1)
        this.focusSide.lerp(side.normalize(), 0.75).normalize();
    }
    this.focused = thing;
    this.modelSpin = 0;
    this.beginTravel(
      nearby ? 1.15 : clamp(0.9 + distance / 260, 1, 2),
      clamp(distance / 9, 0, 26)
    );
    // Park the plane in a circle around it, out of the camera's way.
    if (
      this.position.distanceTo(thing.group.position) > 60 ||
      this.mode === 'idle'
    ) {
      const at = thing.group.position;
      this.position.set(
        at.x - this.focusSide.x * 30,
        Math.max(at.y + 5, 14),
        at.z - this.focusSide.z * 30
      );
      this.yaw = Math.atan2(this.focusSide.z, -this.focusSide.x);
      this.pitch = 0;
      this.speed = CRUISE;
    }
    this.setMode('focus');
  }

  private setMode(mode: Mode) {
    this.mode = mode;
    this.modeTime = 0;
    this.events.onMode(mode);
  }

  private beginTravel(length: number, lift = 0) {
    this.from.position.copy(this.camera.position);
    this.from.quaternion.copy(this.camera.quaternion);
    this.travel = {
      t: this.calm ? 1 : 0,
      length: this.calm ? 0.01 : length,
      lift,
    };
  }

  // --- simulation ----------------------------------------------------------------

  private forward(target: Vector3) {
    const level = Math.cos(this.pitch);
    return target.set(
      Math.sin(this.yaw) * level,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * level
    );
  }

  private fly(dt: number) {
    const { position } = this;
    let turn: number;
    let climb: number;
    let speed = CRUISE;

    if (this.mode === 'idle') return;
    if (this.mode === 'takeoff') {
      if (this.modeTime > 0.7)
        this.speed = Math.min(this.speed + dt * 15, CRUISE + 4);
      const airborne = position.z < -8;
      this.pitch = damp(this.pitch, airborne ? 0.3 : 0, 2.2, dt);
      // Swing round to face down the runway before the throttle opens.
      const turned = angleTo(this.yaw, Math.PI);
      this.yaw += turned * Math.min(1, dt * 4.5);
      position.addScaledVector(this.forward(new Vector3()), this.speed * dt);
      if (!airborne) position.y = RUNWAY_Y;
      if (position.y > 15) {
        this.controls.recentre();
        this.setMode('fly');
      }
      return;
    }
    if (this.mode === 'focus' && this.focused) {
      // Circle what is being read about.
      const dx = position.x - this.focused.home.x;
      const dz = position.z - this.focused.home.z;
      const distance = Math.hypot(dx, dz) || 1;
      const inward = clamp((distance - 30) / 20, -0.8, 0.8);
      const wanted = Math.atan2(
        dz / distance - (dx / distance) * inward,
        -dx / distance - (dz / distance) * inward
      );
      turn = clamp(-angleTo(this.yaw, wanted) * 2, -1, 1);
      climb = clamp((this.focused.home.y + 6 - position.y) / 14, -1, 1);
      speed = 19;
    } else {
      const input = this.controls.read();
      turn = input.x;
      climb = input.y;
      if (input.boost) speed = BOOST;
      // A gentle hand back towards the islands.
      const dx = CENTRE.x - position.x;
      const dz = CENTRE.z - position.z;
      const out = Math.hypot(dx, dz) - EDGE;
      if (out > 0) {
        const home = clamp(-angleTo(this.yaw, Math.atan2(dx, dz)) * 1.5, -1, 1);
        turn = MathUtils.lerp(turn, home, clamp(out / 60, 0, 1));
      }
    }

    this.speed = damp(this.speed, speed, 2, dt);
    this.yaw -= turn * 1.12 * dt;
    this.roll = damp(this.roll, turn * 0.85, 4.5, dt);
    let wantedPitch = climb * 0.62;
    if (position.y > 96)
      wantedPitch = Math.min(wantedPitch, (110 - position.y) * 0.02);

    // Never hit the ground: look ahead and pull up.
    const ahead = this.scenery
      ? Math.max(
          this.scenery.heightAt(position.x, position.z),
          this.scenery.heightAt(
            position.x + Math.sin(this.yaw) * 16,
            position.z + Math.cos(this.yaw) * 16
          )
        )
      : 0;
    const clearance = position.y - (ahead + 4);
    if (clearance < 7)
      wantedPitch = Math.max(wantedPitch, (7 - clearance) * 0.09);
    this.pitch = damp(this.pitch, clamp(wantedPitch, -0.7, 0.95), 3.6, dt);
    position.addScaledVector(this.forward(new Vector3()), this.speed * dt);
    if (clearance < 0) position.y = damp(position.y, ahead + 4, 5, dt);

    if (this.mode === 'fly')
      for (const thing of this.things)
        if (
          !thing.popped &&
          thing.group.position.distanceTo(position) < thing.radius + 1.7
        ) {
          this.pop(thing, true);
          break;
        }
  }

  private updateDarts(dt: number) {
    this.reload -= dt;
    const step = new Vector3();
    for (const dart of this.darts) {
      if (dart.life <= 0) continue;
      dart.life -= dt;
      const { position } = dart.model;
      if (dart.target)
        dart.velocity
          .copy(dart.target.group.position)
          .sub(position)
          .normalize()
          .multiplyScalar(this.speed + 95);
      else dart.velocity.y -= 9 * dt;
      position.add(step.copy(dart.velocity).multiplyScalar(dt));
      dart.model.lookAt(step.copy(position).add(dart.velocity));
      dart.model.rotateZ(this.clock * 14);
      if (this.mode === 'fly')
        for (const thing of this.things)
          if (
            !thing.popped &&
            thing.group.position.distanceTo(position) <
              thing.radius + this.speed * dt
          ) {
            dart.life = 0;
            this.pop(thing, true);
            break;
          }
      if (dart.life <= 0 || position.y < 0) {
        dart.life = 0;
        dart.model.visible = false;
      }
    }
  }

  private updateThings(dt: number) {
    const time = this.clock;
    for (const thing of this.things) {
      const { group, home, phase, prize, shell, item } = thing;
      group.position.set(
        home.x + Math.sin(time * 0.23 + phase) * 0.7,
        home.y + Math.sin(time * 0.6 + phase) * 0.8,
        home.z
      );
      const far = group.position.distanceTo(this.camera.position);
      const swing = Math.sin(time * 0.4 + phase) * 0.05;
      shell.rotation.z = swing;
      const focused = thing === this.focused;
      if (prize.visible) {
        if (thing.popped && thing.reveal < 3) thing.reveal += dt * 1.4;
        const grown = thing.popped ? spring(thing.reveal) : 0;
        prize.scale.setScalar(
          item.kind === 'project' ? 1 + grown * 0.33 : Math.max(grown, 0.001)
        );
        if (focused) {
          // Face the camera, swaying, plus whatever the player dragged.
          const facing =
            Math.atan2(this.focusSide.x, this.focusSide.z) +
            (item.kind === 'skills'
              ? time * 0.25
              : Math.sin((this.modeTime - 0.4) * 0.7) * 0.55) +
            this.modelSpin;
          prize.rotation.y +=
            angleTo(prize.rotation.y, facing) * Math.min(1, dt * 7);
        } else prize.rotation.y += dt * 0.45;
      }
      if (item.kind === 'blog' && shell.visible)
        shell.rotation.y =
          Math.atan2(thing.view.x, thing.view.z) + Math.sin(time * 0.08) * 0.5;
      if (item.kind === 'job') {
        const flame = 0.55 + 0.45 * Math.max(0, Math.sin(time * 0.7 + phase));
        for (const material of shell.userData.fabric as MeshStandardMaterial[])
          material.emissiveIntensity = this.night * 0.42 * flame;
      }
      if (far < 170) thing.animate?.(time, this.camera);
    }
  }

  // --- camera --------------------------------------------------------------------

  private goal = { position: new Vector3(), look: new Vector3() };

  private placeCamera(dt: number) {
    const { goal, camera } = this;
    const portrait = this.width < this.height;
    let roll = 0;
    if (this.mode === 'idle') {
      const a = 0.3 + (this.calm ? 0 : Math.sin(this.clock * 0.07) * 0.16);
      const reach = portrait ? 19 : 16;
      goal.position.set(
        this.position.x + Math.sin(a) * reach,
        this.position.y + 2 + Math.sin(this.clock * 0.11) * 0.25,
        this.position.z + Math.cos(a) * reach
      );
      goal.look.copy(this.position);
      // Low in the frame there is the invitation to take off.
      goal.look.y -= portrait ? 0.6 : 0.2;
    } else if (this.mode === 'focus' && this.focused) {
      const thing = this.focused;
      const free = {
        w: Math.max(this.width - this.freeArea.left - this.freeArea.right, 200),
        h: Math.max(
          this.height - this.freeArea.top - this.freeArea.bottom,
          160
        ),
      };
      const visible =
        Math.tan(MathUtils.degToRad(camera.fov / 2)) *
        (Math.min(free.w, free.h) / this.height);
      const size = thing.popped ? thing.prizeRadius : thing.radius;
      const reach = (Math.max(size, thing.prizeRadius) * 1.42) / visible;
      goal.position
        .copy(thing.group.position)
        .addScaledVector(this.focusSide, reach);
      goal.position.y = Math.max(goal.position.y + reach * 0.2, 4);
      goal.look.copy(thing.group.position);
    } else {
      const forward = this.forward(new Vector3());
      const fast = clamp((this.speed - CRUISE) / (BOOST - CRUISE), 0, 1);
      const back = (portrait ? 14.5 : 11.5) + fast * 3;
      goal.position
        .copy(this.position)
        .addScaledVector(forward, -back)
        .add(new Vector3(0, 3.9 - this.pitch * 2, 0));
      goal.look.copy(this.position).addScaledVector(forward, 16);
      goal.look.y += 3;
      roll = this.roll * 0.18;
    }

    // Follow with some give, except while travelling, where the path is explicit.
    const travel = this.travel;
    if (travel.t < 1) {
      travel.t = Math.min(1, travel.t + dt / travel.length);
      const t = travel.t;
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      camera.position.lerpVectors(this.from.position, goal.position, eased);
      camera.position.y += Math.sin(Math.PI * eased) * travel.lift;
      const position = camera.position.clone();
      camera.up.set(0, 1, 0);
      camera.position.copy(goal.position);
      camera.lookAt(goal.look);
      const end = camera.quaternion.clone();
      camera.position.copy(position);
      camera.lookAt(goal.look);
      // Turn towards the subject first, then settle into the final angle.
      camera.quaternion.slerp(end, eased);
      camera.quaternion.slerpQuaternions(
        this.from.quaternion,
        camera.quaternion.clone(),
        Math.min(1, eased * 1.6)
      );
      this.look.copy(goal.look);
      this.cameraRoll = 0;
    } else {
      const stiff = this.mode === 'fly' || this.mode === 'takeoff' ? 7 : 4;
      const k = 1 - Math.exp(-stiff * dt);
      camera.position.lerp(goal.position, k);
      this.look.lerp(goal.look, 1 - Math.exp(-9 * dt));
      this.cameraRoll = damp(this.cameraRoll, roll, 4, dt);
      camera.up.set(0, 1, 0);
      camera.lookAt(this.look);
      camera.rotateZ(-this.cameraRoll);
    }

    const wide =
      this.mode === 'fly'
        ? 52 + clamp((this.speed - CRUISE) / (BOOST - CRUISE), 0, 1) * 12
        : 52;
    const fov = damp(camera.fov, portrait ? wide + 8 : wide, 3, dt);
    if (Math.abs(fov - camera.fov) > 0.01) camera.fov = fov;

    const { left, right, top, bottom } = this.freeArea;
    this.shift.x = damp(this.shift.x, (left - right) / 2, 5, dt);
    this.shift.y = damp(this.shift.y, (top - bottom) / 2, 5, dt);
    camera.setViewOffset(
      this.width,
      this.height,
      -this.shift.x,
      -this.shift.y,
      this.width,
      this.height
    );
    this.controls.centre(
      left + (this.width - left - right) / 2,
      top + (this.height - top - bottom) / 2,
      Math.min(this.width - left - right, this.height) * 0.46
    );
  }

  // --- frame ----------------------------------------------------------------------

  private resize() {
    this.width = Math.max(this.canvas.clientWidth, 1);
    this.height = Math.max(this.canvas.clientHeight, 1);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  private request() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  private tick(now: number) {
    if (this.hidden) return;
    this.request();
    const elapsed = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    this.tuneResolution(elapsed);
    this.step(Math.min(elapsed, 0.05));
    this.renderer.render(this.scene, this.camera);
  }

  /** Drops the resolution on machines that cannot keep up. */
  private tuneResolution(elapsed: number) {
    if (elapsed > 0.5) return;
    this.slowFrames = clamp(
      this.slowFrames + (elapsed > 1 / 38 ? 1 : -2),
      0,
      60
    );
    if (this.slowFrames < 45 || this.ratio <= 0.7) return;
    this.slowFrames = 0;
    this.ratio = Math.max(this.ratio * 0.78, 0.7);
    if (this.ratio < 1) this.sunLight.castShadow = false;
    this.resize();
  }

  private haze = new Color();

  private step(real: number) {
    this.slow = damp(this.slow, 1, 3, real);
    const dt = real * this.slow;
    this.clock += real;
    this.modeTime += real;
    sharedUniforms.uTime.value = this.clock;

    this.night = damp(this.night, this.nightTarget, 3, real);
    if (Math.abs(this.night - this.nightTarget) < 0.002)
      this.night = this.nightTarget;
    sharedUniforms.uNight.value = this.night;
    hazeColor(this.night, this.haze);
    (this.scene.fog as Fog).color.copy(this.haze);
    this.scene.environment =
      this.environments[this.night > 0.5 ? 1 : 0].texture;
    this.scene.environmentIntensity = MathUtils.lerp(0.75, 1.9, this.night);
    this.sunLight.intensity = MathUtils.lerp(3, 1.15, this.night);
    this.sunLight.color.set(this.night > 0.5 ? '#a9c1ee' : '#fff0d4');
    this.skyLight.intensity = MathUtils.lerp(0.55, 0.42, this.night);
    if (this.scenery)
      this.scenery.cloudMaterial.emissiveIntensity = MathUtils.lerp(
        0.32,
        0.05,
        this.night
      );

    if (this.pending && this.clock >= this.pending.at) {
      const { thing, announce } = this.pending;
      this.pending = undefined;
      this.pop(thing, announce);
    }

    this.fly(dt);
    this.updateDarts(dt);
    this.updateThings(dt);
    this.scenery?.update(this.clock, dt);
    this.effects.update(dt, this.camera);

    if (this.plane && this.prop) {
      this.plane.position.copy(this.position);
      const bob = this.mode === 'fly' ? Math.sin(this.clock * 1.4) * 0.12 : 0;
      this.plane.position.y += bob;
      this.plane.rotation.set(-this.pitch, this.yaw, this.roll);
      this.prop.rotation.z += dt * (this.mode === 'idle' ? 5 : 34);
    }
    this.placeCamera(real);
    this.camera.updateMatrixWorld();

    const subject =
      this.mode === 'focus' && this.focused
        ? this.focused.group.position
        : this.position;
    this.sunLight.target.position.copy(subject);
    this.sunLight.position.copy(subject).addScaledVector(SUN, 120);
    this.sound.setSpeed(
      this.mode === 'idle'
        ? 0
        : clamp(this.speed / BOOST, 0, 1) * (this.mode === 'focus' ? 0.35 : 1)
    );

    const pointer = this.controls.pointer;
    const hovered = pointer ? this.pick(pointer.x, pointer.y) : undefined;
    if (hovered !== this.hovered) {
      this.hovered = hovered;
      this.events.onHover(hovered?.item);
    }
  }
}
