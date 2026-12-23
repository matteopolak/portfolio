import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderChunk,
  Vector3,
  WebGLRenderer,
  type Group,
  type WebGLRenderTarget,
} from 'three';
import {
  createSea,
  createSky,
  LIGHT,
  setSun,
  sharedUniforms,
  skyScene,
  type Daylight,
} from './sky';
import { surveyGround, upload, type Survey } from './ground';
import { groundUniforms } from './matte';
import { fixedSun, guessPlace, sunAt } from './sun';
import { levelFor, levels, Pacer, timeFrame } from './quality';
import { createThings, fillBubbles, fillPrizes, type Thing } from './things';
import { createScenery, type Scenery } from './scenery';
import { Aircraft, Arm, Bricks, PLANE_SCALE } from './aircraft';
import { Banner, type Lettering } from './banner';
import { Controls } from './controls';
import { Effects } from './effects';
import { plan, Trail } from './trail';
import { Alphabet, Words, type Phrase } from './words';
import { Models, unpacked } from './models';
import { Sound } from './audio';
import worldUrl from './assets/world.bin?url';
import extrasUrl from './assets/extras.bin?url';
import projectsUrl from './assets/projects.bin?url';
import type { GameItem, SkySetting } from './types';

/*
 * three turns the shadow filter by a different angle at every pixel, which
 * shows up as grain that swims over anything that moves. One fixed angle is
 * as soft and stays still.
 */
ShaderChunk.shadowmap_pars_fragment =
  ShaderChunk.shadowmap_pars_fragment.replace(
    'interleavedGradientNoise( gl_FragCoord.xy ) * PI2',
    '0.4'
  );

/** held: the arm has the plane. crash: it is in pieces and being rebuilt. */
export type Mode = 'idle' | 'takeoff' | 'fly' | 'focus' | 'held' | 'crash';

export interface GameEvents {
  /** The world is on screen (more models may still be loading). */
  onReady(): void;
  /** Something popped for the first time. */
  onPop(id: string): void;
  /** A trail begins, or a ring on it was reached; `line` is what it said. */
  onTrail(item: GameItem, passed: number, count: number, line?: string): void;
  onTrailEnd(item: GameItem, finished: boolean): void;
  /** The player asked for the card of something. */
  onOpen(id: string): void;
  onMode(mode: Mode): void;
  onHover(item: GameItem | undefined): void;
  /** It got dark or light in the game. */
  onNight(night: boolean): void;
}

/** The parts of the canvas covered by the list or a card, in CSS pixels. */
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
const BOOST = 44;
const RUNWAY_Y = 3.33 + 1.08 * PLANE_SCALE;
/** The middle of the map, and how far out the plane turns back by itself. */
const CENTRE = new Vector3(10, 0, -60);
const EDGE = 330;
const CEILING = 112;
const UP = new Vector3(0, 1, 0);
/** A card's subject fills this share of the height around it. */
const RING = 2.95;

const { clamp, damp, lerp, smoothstep } = MathUtils;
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
  /** Set by the page; the view centres on what is left free. */
  freeArea: FreeArea = { left: 0, right: 0, top: 0, bottom: 0 };
  level = 1;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(52, 1, 0.3, 2600);
  private world = new Models();
  private effects = new Effects(this.scene);
  private trail = new Trail();
  private leader?: Thing;
  /** Where the plane heads when nobody steers, and the stick for it. */
  private destination?: Thing;
  private guided?: { x: number; y: number };
  private steered = -9;
  private lastLeader?: Thing;
  /** When the last trail ended, so its model is not run into at once. */
  private trailEnd = -99;
  private words: Words[] = [];
  private scenery?: Scenery;
  private survey?: Survey;
  private sea?: ReturnType<typeof createSea>;
  private controls: Controls;
  private sunLight = new DirectionalLight('#ffffff', 3);
  private skyLight = new HemisphereLight('#cfe8ff', '#6d7f63', 0.5);

  private aircraft!: Aircraft;
  private arm?: Arm;
  private banner?: Banner;
  private bricks?: Bricks;
  private position = new Vector3(0, RUNWAY_Y, 23);
  private yaw = Math.PI;
  private pitch = 0;
  private roll = 0;
  private speed = 0;
  /** Where the stick is; it takes a moment to follow the hand. */
  private stick = { x: 0, y: 0 };
  private modeTime = 0;
  private orbit = { angle: 0, blend: 0 };
  private jawsShut = false;

  private darts: Dart[] = [];
  private reload = 0;
  private hovered?: Thing;
  private pending?: { thing: Thing; at: number };
  /** How the player has turned the model on show, and how fast it still spins. */
  private turned = new Quaternion();
  private spin = { x: 0, y: 0, touched: false };

  private look = new Vector3();
  private lift = 0;
  private cameraRoll = 0;
  private from = { position: new Vector3(), quaternion: new Quaternion() };
  private travel = { t: 1, length: 1, lift: 0 };
  private focusSide = new Vector3(0, 0, 1);
  private shift = { x: 0, y: 0 };

  private clock = 0;
  private slow = 1;
  private last = 0;
  private frame = 0;
  private pacer = new Pacer();
  /** Everything has arrived; until then slow frames say little. */
  private loaded = false;
  /** Share of the level's resolution that is drawn; the first thing to give. */
  private sharpness = 1;
  private bestLevel = 0;
  private ratio = 1;
  private width = 1;
  private height = 1;
  private hidden = false;

  private skySetting: SkySetting = 'live';
  private place = guessPlace(
    new Date(),
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  private sun = fixedSun(false);
  private sunGoal = this.sun;
  private sunCheck = 0;
  private baked = { elevation: 999, direction: new Vector3() };
  private bakery?: PMREMGenerator;
  private bakedSky = skyScene();
  private environment?: WebGLRenderTarget;
  private isNight?: boolean;
  private daylight: Daylight = {
    night: 0,
    power: 3,
    ambient: 0.75,
    light: new Color(),
    haze: new Color(),
  };

  /** Darkens everything but the subject of a card. */
  private dim = 0;
  private dimScene = new Scene();
  private dimCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private dimMaterial = new MeshBasicMaterial({
    color: '#050b14',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  constructor(
    private canvas: HTMLCanvasElement,
    private items: GameItem[],
    private lettering: Lettering,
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
    this.renderer.autoClear = false;

    this.scene.fog = new Fog('#b9dcec', 170, 1050);
    this.scene.add(
      createSky(),
      this.skyLight,
      this.sunLight,
      this.sunLight.target
    );
    const { shadow } = this.sunLight;
    this.sunLight.castShadow = true;
    shadow.camera.near = 20;
    shadow.camera.far = 300;
    shadow.radius = 1.6;
    this.dimScene.add(new Mesh(new PlaneGeometry(2, 2), this.dimMaterial));
    // Layer 1 is drawn again on top of the dimming.
    this.sunLight.layers.enable(1);
    this.skyLight.layers.enable(1);
    this.lift1(...this.effects.objects);
    this.scene.add(this.trail.group);

    this.controls = new Controls(canvas, {
      fire: (x, y) => this.fire(x, y),
      drag: (dx, dy) => {
        this.spin.touched = true;
        this.spin.y = clamp(dx * 0.12, -1.2, 1.2);
        this.spin.x = clamp(dy * 0.12, -1.2, 1.2);
        this.turnModel(dx * 0.0042, dy * 0.0042);
      },
      canSteer: () => this.mode === 'fly' || this.mode === 'takeoff',
    });
  }

  private lift1(...objects: Object3D[]) {
    for (const object of objects)
      object.traverse((child) => child.layers.enable(1));
  }

  async start(sky: SkySetting) {
    this.setSky(sky, true);
    await Promise.all([
      this.world.load(worldUrl),
      // The banner is drawn to a canvas, which does not wait for fonts.
      document.fonts?.load('700 100px B612').catch(() => undefined),
    ]);
    const scenery = (this.scenery = createScenery(this.world));
    this.scene.add(scenery.group);
    scenery.group.updateMatrixWorld(true);
    this.survey = surveyGround(this.renderer, scenery.land);
    scenery.wear(this.survey);
    this.sea = createSea();
    this.scene.add(this.sea.sea);

    this.aircraft = new Aircraft(this.world);
    this.scene.add(this.aircraft.group);
    this.lift1(this.aircraft.group);
    this.things = createThings(this.items, this.world);
    for (const thing of this.things) this.scene.add(thing.group);
    this.banner = new Banner(this.world, this.lettering);
    this.scene.add(this.banner.group);
    this.darts = Array.from({ length: 5 }, () => {
      const model = this.world.create('dart');
      model.visible = false;
      this.scene.add(model);
      return { model, velocity: new Vector3(), life: 0 };
    });

    const alphabet = new Alphabet(
      this.items.flatMap(({ label, subtitle, lines }) => [
        label,
        subtitle,
        ...lines,
      ])
    );
    this.words = [0, 1].map(() => new Words(alphabet, this.calm));
    for (const { mesh } of this.words) this.scene.add(mesh);
    this.renderer.initTexture(alphabet.texture);

    this.width = Math.max(this.canvas.clientWidth, 1);
    this.height = Math.max(this.canvas.clientHeight, 1);
    this.chooseLevel();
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
    const extras = new Models();
    const rest = () =>
      new Promise<void>((done) => requestAnimationFrame(() => done()));
    await Promise.all([
      extras.load(extrasUrl).then(async () => {
        const survey = this.survey!;
        await scenery.furnish(extras, survey, rest);
        await rest();
        scenery.wear(survey);
        await scenery.plant(survey);
        const { plants, gulls } = levels[this.level];
        scenery.setQuality(plants, gulls);
        await rest();
        fillPrizes(this.things, extras);
        this.arm = new Arm(extras, this.world);
        this.lift1(this.arm.group);
        await this.renderer.compileAsync(
          this.arm.group,
          this.camera,
          this.scene
        );
        this.scene.add(this.arm.group);
        await rest();
        this.makeBricks(extras);
        this.highlight();
      }),
      projects.load(projectsUrl).then(async () => {
        const models = fillBubbles(this.things, projects);
        for (const [thing, model] of models) {
          await this.renderer.compileAsync(model, this.camera, this.scene);
          thing.prize.add(model);
          await rest();
        }
        this.highlight();
      }),
    ]);
    // What is still hidden goes to the graphics card now rather than on the
    // frame it bursts into view.
    for (const { prize } of this.things) {
      await this.renderer.compileAsync(prize, this.camera, this.scene);
      upload(this.renderer, prize);
      await rest();
    }
    this.loaded = true;
  }

  // --- quality -------------------------------------------------------------------

  private brick?: Mesh['geometry'];
  private brickLevel = -1;

  private makeBricks(extras?: Models) {
    if (extras) {
      extras.node('brick').traverse((child) => {
        if (child instanceof Mesh) this.brick = unpacked(child);
      });
    }
    if (!this.brick || (this.bricks?.time ?? -1) >= 0) return;
    this.brickLevel = this.level;
    this.bricks?.dispose();
    this.bricks = new Bricks(
      this.aircraft.body,
      this.brick,
      levels[this.level].brick
    );
    this.scene.add(this.bricks.mesh);
  }

  /** Times a few frames and settles on a level of detail. */
  private chooseLevel() {
    const asked = new URLSearchParams(location.search).get('quality');
    if (asked !== null && levels[Number(asked)]) {
      this.setLevel(Number(asked));
      this.bestLevel = this.level;
      return;
    }
    const touch = matchMedia('(pointer: coarse)').matches;
    this.step(1 / 60);
    const draw = () => this.draw();
    this.setLevel(1);
    const quick = timeFrame(this.renderer, draw);
    if (quick > 13) {
      this.setLevel(quick > 26 ? 0 : 1);
      this.bestLevel = this.level;
      return;
    }
    this.setLevel(2);
    this.setLevel(levelFor(timeFrame(this.renderer, draw), touch));
    this.bestLevel = this.level;
  }

  private setLevel(level: number) {
    this.level = level;
    const quality = levels[level];
    this.ratio = Math.min(devicePixelRatio, quality.ratio) * this.sharpness;
    const { shadow } = this.sunLight;
    this.sunLight.castShadow = quality.shadow > 0;
    if (quality.shadow && shadow.mapSize.x !== quality.shadow) {
      shadow.mapSize.setScalar(quality.shadow);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.scenery?.setQuality(quality.plants, quality.gulls);
    if (this.brickLevel !== level) this.makeBricks();
    this.resize();
  }

  /** Steps down on machines that cannot keep up after all. */
  private tune(elapsed: number) {
    const advice = this.pacer.frame(elapsed, this.loaded);
    if (!advice) return;
    if (advice === 'restore') {
      this.sharpness = 1;
      this.setLevel(this.bestLevel);
    } else if (this.sharpness > (this.level ? 0.8 : 0.6)) {
      this.sharpness *= 0.85;
      this.setLevel(this.level);
    } else if (this.level > 0) {
      this.sharpness = 1;
      this.setLevel(this.level - 1);
    }
  }

  // --- commands ----------------------------------------------------------------

  takeOff() {
    if (this.mode !== 'idle') return;
    this.sound.unlock();
    this.beginTravel(1.6);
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
    this.leaveTrail();
    this.focus(thing, false);
    if (!thing.popped)
      this.pending = { thing, at: this.clock + this.travel.length * 0.86 };
  }

  /** Back to flying after a card closes. */
  resume() {
    if (this.mode !== 'focus') return;
    this.leave();
    this.pending = undefined;
    // Come out facing something that is still to pop.
    const next = this.things
      .filter(({ popped, item }) => !popped && !item.unlisted)
      .map(({ home }) => ({ home, distance: home.distanceTo(this.position) }))
      .filter(({ distance }) => distance > 75)
      .sort((a, b) => a.distance - b.distance)[0];
    if (next)
      this.yaw = Math.atan2(
        next.home.x - this.position.x,
        next.home.z - this.position.z
      );
    this.yaw = this.clearHeading(this.yaw);
    this.pitch = this.roll = 0;
    this.speed = Math.max(this.speed, CRUISE * 0.8);
    this.effects.clearTrails();
    this.beginTravel(1.3);
    this.setMode('fly');
  }

  /** The arm comes down and holds the plane; the world goes on around it. */
  hold() {
    if (this.mode !== 'fly' && this.mode !== 'takeoff') return false;
    this.beginTravel(1.5);
    this.setMode('held');
    this.sound.servo(false);
    return true;
  }

  letGo() {
    if (this.mode !== 'held') return;
    this.sound.servo(true);
    this.yaw = this.clearHeading(this.yaw);
    this.pitch = -0.12;
    this.beginTravel(1.2);
    this.setMode('fly');
  }

  reset() {
    this.leaveTrail();
    this.resume();
    for (const thing of this.things) {
      thing.popped = false;
      thing.reveal = 0;
      thing.shell.visible = true;
      thing.prize.visible = thing.item.kind === 'project';
      thing.prize.scale.setScalar(1);
    }
  }

  setSky(setting: SkySetting, instantly = false) {
    this.skySetting = setting;
    this.sunGoal =
      setting === 'live'
        ? sunAt(new Date(), this.place)
        : fixedSun(setting === 'night');
    if (instantly || this.calm) this.sun = this.sunGoal;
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
    if (this.mode === 'crash') return;
    if (this.mode === 'focus') return;
    if (this.mode === 'idle' || this.mode === 'held') {
      const thing = x === undefined ? undefined : this.pick(x, y!);
      if (thing) this.events.onOpen(thing.item.id);
      return;
    }
    if (this.reload > 0) return;
    const picked = x === undefined ? undefined : this.pick(x, y!);
    // On a trail only what is clicked on purpose is a target.
    const target = picked ?? (this.leader ? undefined : this.ahead());
    if (target?.popped) {
      if (target !== this.leader) this.startTrail(target);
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

  /** What to name on screen: the closest few things in view. */
  labels(): Label[] {
    if ((this.mode !== 'fly' && this.mode !== 'takeoff') || this.leader)
      return [];
    const out: Label[] = [];
    for (const thing of this.things) {
      if (!thing.group.visible) continue;
      const distance = thing.group.position.distanceTo(this.camera.position);
      if (
        distance > 170 &&
        thing !== this.hovered &&
        thing !== this.destination
      )
        continue;
      const point = this.project(thing, thing.radius + 1.8);
      if (!point) continue;
      out.push({
        item: thing.item,
        x: point.x,
        y: point.y,
        near: thing === this.destination ? 0 : distance,
      });
    }
    out.sort((a, b) => a.near - b.near);
    const placed: Label[] = [];
    for (const label of out) {
      if (placed.length === 5) break;
      const clash = placed.some(
        ({ x, y }) => Math.abs(x - label.x) < 130 && Math.abs(y - label.y) < 34
      );
      if (!clash) placed.push(label);
    }
    return placed;
  }

  /** Positions relative to the plane, nose up, for the radar. */
  radar(range: number) {
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    return this.things
      .filter(({ item }) => !item.unlisted)
      .map(({ item, popped, group }) => {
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

  /** Compass heading in radians, clockwise from north (-Z). */
  get heading() {
    return Math.PI - this.yaw;
  }

  /** Radius, in CSS pixels, of the circle a card has to leave free. */
  get ringRadius() {
    return this.height * (0.5 / RING) * 1.5;
  }

  /** The drag in progress, for the page to draw. */
  get stickOnScreen() {
    return this.controls.stick;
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
      if (!thing.group.visible) continue;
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
      if (thing.popped || !thing.group.visible) continue;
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
      if (!thing.item.unlisted) {
        this.effects.burst(position, thing.radius, [
          ...thing.item.colors,
          '#ffc20e',
        ]);
        this.sound.pop(clamp(thing.radius / 7, 0.2, 1));
        if (!this.calm) this.slow = 0.3;
      }
      this.sound.chime();
      this.open(thing, false);
      this.events.onPop(thing.item.id);
    }
    if (!announce) return;
    if (thing.item.lines.length) this.startTrail(thing);
    else {
      this.focus(thing, true);
      this.events.onOpen(thing.item.id);
    }
  }

  // --- trails ------------------------------------------------------------------

  /** Flies off along the trail of the card that is open. */
  followTrail(id: string) {
    const thing = this.things.find(({ item }) => item.id === id);
    if (!thing) return;
    this.sound.unlock();
    this.resume();
    if (this.mode === 'fly') this.startTrail(thing);
  }

  /** Gives up on the trail; the plane flies on. */
  leaveTrail() {
    if (this.trail.active) this.endTrail(false);
  }

  private startTrail(thing: Thing) {
    if (this.leader) this.endTrail(false);
    if (!thing.popped) this.pop(thing, false);
    const { item } = thing;
    // Off in the direction of what popped, if that is about where it is going.
    const { position } = thing.group;
    const aim =
      position.distanceTo(this.position) < 14
        ? 0
        : angleTo(
            this.yaw,
            Math.atan2(
              position.x - this.position.x,
              position.z - this.position.z
            )
          );
    const solids = this.scenery?.solids ?? [];
    const ways = plan(
      this.position,
      this.yaw + (Math.abs(aim) < 0.7 ? aim : 0),
      Trail.lengthFor(item.lines.length),
      {
        floor: (x, z) => {
          let top = this.heightAt(x, z);
          for (const solid of solids) {
            if (solid.top <= top || solid.top < 9) continue;
            if (Math.hypot(solid.x - x, solid.z - z) < solid.r + 9)
              top = solid.top;
          }
          return top + 12;
        },
        others: this.things
          .filter((other) => other !== thing && other.group.visible)
          .map(({ home }) => home),
        centre: CENTRE,
        edge: EDGE,
        ceiling: CEILING,
      }
    );
    this.trail.start(ways, item.lines.length, item.colors);
    this.leader = thing;
    thing.group.visible = true;
    thing.lead.on = true;
    thing.lead.at.copy(position);
    this.say(
      [
        { text: item.label, size: 1.45 },
        { text: item.subtitle, size: 0.72 },
      ],
      position,
      2.5
    );
    this.events.onTrail(item, 0, this.trail.count);
  }

  private say(phrases: Phrase[], from: Vector3, seconds?: number) {
    const [old, next] = this.words;
    old.leave();
    this.words = [next, old];
    const free = 1 - (this.freeArea.left + this.freeArea.right) / this.width;
    next.show(
      phrases,
      from,
      this.camera,
      free * (this.width < this.height ? 1 : 0.8),
      '#ffc20e',
      seconds
    );
  }

  private followOn(dt: number) {
    const { trail, leader } = this;
    if (!leader) return;
    // The model flies ahead and shows the way.
    trail.point(
      Math.max(trail.along, 0) + 44 + (this.speed - CRUISE) * 0.6,
      leader.lead.at
    );
    leader.lead.at.y += 0.6;
    const passed = trail.follow(this.position, dt);
    if (!passed) return;
    if (passed === 'lost') {
      this.endTrail(false);
      return;
    }
    const { item } = leader;
    const line = item.lines[passed.ring];
    if (passed.caught) {
      const at = trail.ringAt(passed.ring, new Vector3());
      this.effects.burst(at, 5, [...item.colors, '#ffc20e', '#ffffff'], false);
      this.sound.ring(passed.ring);
      this.say([{ text: line, size: 1 }], at);
    }
    this.events.onTrail(
      item,
      trail.next,
      trail.count,
      passed.caught ? line : undefined
    );
    if (trail.next >= trail.count) this.endTrail(true);
  }

  private endTrail(finished: boolean) {
    const { leader } = this;
    if (!leader) return;
    this.trail.stop();
    this.trailEnd = this.clock;
    leader.lead.on = false;
    this.leader = undefined;
    this.lastLeader = leader;
    if (finished) {
      this.sound.chime();
      this.effects.burst(
        leader.group.position,
        leader.prizeRadius,
        [...leader.item.colors, '#ffc20e'],
        false
      );
    }
    this.events.onTrailEnd(leader.item, finished);
  }

  private open(thing: Thing, instantly: boolean) {
    thing.popped = true;
    thing.shell.visible = false;
    thing.prize.visible = true;
    thing.reveal = instantly ? 3 : 0;
  }

  /** Size of what is on show. */
  private sizeOf(thing: Thing) {
    return Math.max(thing.prizeRadius, thing.popped ? 0 : thing.radius * 0.8);
  }

  private focusReach(thing: Thing) {
    const free = {
      w: Math.max(this.width - this.freeArea.left - this.freeArea.right, 200),
      h: Math.max(this.height - this.freeArea.top - this.freeArea.bottom, 160),
    };
    const half = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    // Tall screens show the ring edge to edge instead of top to bottom.
    const visible =
      half * Math.min(free.h / this.height, (free.w / this.height) * 1.25);
    return (this.sizeOf(thing) * RING) / visible;
  }

  private focus(thing: Thing, nearby: boolean) {
    this.leave();
    const at = thing.group.position;
    const distance = this.camera.position.distanceTo(at);
    this.focusSide.copy(thing.view);
    if (nearby) {
      // Keep looking from roughly where the player is.
      const side = this.camera.position.clone().sub(at).setY(0);
      if (side.lengthSq() > 1)
        this.focusSide.lerp(side.normalize(), 0.75).normalize();
    }
    // Turn until neither a hill nor a tree is in the way.
    const reach = this.focusReach(thing);
    const wanted = this.focusSide.clone();
    const eye = new Vector3();
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3]) {
      this.focusSide.copy(wanted).applyAxisAngle(UP, turn);
      eye.copy(at).addScaledVector(this.focusSide, reach);
      eye.y += reach * 0.34;
      if (this.blocked(at, eye) < 0.5) break;
    }
    this.focused = thing;
    thing.group.visible = true;
    this.turned.identity();
    this.spin = { x: 0, y: 0, touched: false };
    this.highlight();
    this.beginTravel(
      nearby ? 1.5 : clamp(1 + distance / 240, 1.2, 2.2),
      clamp(distance / 9, 0, 26)
    );
    this.orbit.angle = Math.atan2(
      this.position.z - at.z,
      this.position.x - at.x
    );
    this.orbit.blend = 0;
    if (this.position.distanceTo(at) > 60 || this.mode === 'idle') {
      // Out of sight, the plane skips ahead to its circle.
      const angle = Math.atan2(-this.focusSide.z, -this.focusSide.x);
      const radius = this.sizeOf(thing) * 3.3;
      this.orbit.angle = angle;
      this.orbit.blend = 1;
      this.position.set(
        at.x + Math.cos(angle) * radius,
        at.y,
        at.z + Math.sin(angle) * radius
      );
      this.yaw = -angle;
      this.roll = 0.72;
      this.pitch = 0;
      this.speed = CRUISE * 0.5;
      this.bricks?.clear();
      this.aircraft.body.visible = true;
    }
    this.effects.clearTrails();
    this.setMode('focus');
  }

  /** Marks the subject so that it is drawn above the dimming. */
  private highlight() {
    if (this.focused) this.lift1(this.focused.group);
  }

  private leave() {
    const { focused } = this;
    if (!focused) return;
    focused.group.traverse((child) => child.layers.disable(1));
    if (focused.item.unlisted) focused.group.visible = false;
    this.focused = undefined;
  }

  private turnModel(dx: number, dy: number) {
    const q = new Quaternion();
    const axis = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.turned.premultiply(q.setFromAxisAngle(axis, dx));
    axis.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.turned.premultiply(q.setFromAxisAngle(axis, dy)).normalize();
  }

  private setMode(mode: Mode) {
    this.mode = mode;
    this.modeTime = 0;
    this.controls.release();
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

  // --- the ground ------------------------------------------------------------------

  private heightAt(x: number, z: number) {
    return this.survey?.heightAt(x, z) ?? 0;
  }

  /** How far `to` has to rise before nothing solid is between it and `from`. */
  private blocked(from: Vector3, to: Vector3) {
    let rise = 0;
    const solids = this.scenery?.solids ?? [];
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y, to.y, t);
      const z = lerp(from.z, to.z, t);
      let top = this.heightAt(x, z) + 1.2;
      for (const solid of solids) {
        if (solid.top + 0.8 < y) continue;
        const reach = solid.r + 1.6;
        const dx = solid.x - x;
        const dz = solid.z - z;
        if (dx * dx + dz * dz < reach * reach)
          top = Math.max(top, solid.top + 1);
      }
      if (top > y) rise = Math.max(rise, (top - y) / t);
    }
    return rise;
  }

  /** The heading closest to `yaw` with nothing tall in the way. */
  private clearHeading(yaw: number) {
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3]) {
      let free = true;
      for (let reach = 10; reach < 110 && free; reach += 8) {
        const x = this.position.x + Math.sin(yaw + turn) * reach;
        const z = this.position.z + Math.cos(yaw + turn) * reach;
        free = this.heightAt(x, z) + 8 < this.position.y;
      }
      if (free) return yaw + turn;
    }
    return yaw;
  }

  private hitsSomething() {
    const { x, y, z } = this.position;
    if (y < this.heightAt(x, z) + 0.75) return true;
    return (this.scenery?.solids ?? []).some(
      (solid) =>
        y < solid.top - 0.4 &&
        Math.hypot(solid.x - x, solid.z - z) < solid.r * 0.8 + 0.9
    );
  }

  private crash() {
    if (!this.bricks) {
      this.pitch = 0.5;
      this.position.y += 1;
      return;
    }
    this.aircraft.group.updateMatrixWorld(true);
    this.bricks.burst(
      this.aircraft.group,
      this.forward(new Vector3()).multiplyScalar(this.speed)
    );
    this.sound.crash();
    const splash = this.heightAt(this.position.x, this.position.z) < 0.05;
    this.effects.burst(
      this.position.clone().setY(this.position.y + 0.6),
      2,
      splash
        ? ['#ffffff', '#cfeef5', '#8fd0dd']
        : ['#d8c9a0', '#a48f63', '#8a8a80'],
      false
    );
    const step = new Vector3();
    this.aircraft.body.visible = false;
    // The new one is put together above, back along the way it came.
    this.position.addScaledVector(
      new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)),
      -14
    );
    let ground = 0;
    for (let a = 0; a < 6.3; a += 0.7)
      ground = Math.max(
        ground,
        this.heightAt(
          this.position.x + Math.sin(a) * 14,
          this.position.z + Math.cos(a) * 14
        )
      );
    this.position.y = Math.min(Math.max(ground + 13, 17), CEILING - 8);
    if (this.leader) {
      this.trail.point(this.trail.along + 30, step);
      this.yaw = Math.atan2(step.x - this.position.x, step.z - this.position.z);
    } else this.yaw = this.clearHeading(this.yaw);
    this.pitch = this.roll = this.speed = 0;
    this.stick = { x: 0, y: 0 };
    this.effects.clearTrails();
    this.beginTravel(1.1);
    this.setMode('crash');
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
    const { position, stick } = this;
    const step = new Vector3();
    if (this.mode === 'idle') return;

    if (this.mode === 'takeoff') {
      if (this.modeTime > 0.7)
        this.speed = Math.min(this.speed + dt * 13, CRUISE + 2);
      const airborne = position.z < -10;
      stick.y = damp(stick.y, airborne ? 0.55 : 0, 3, dt);
      this.pitch = damp(this.pitch, airborne ? 0.3 : 0, 1.5, dt);
      // Swing round to face down the runway before the throttle opens.
      this.yaw += angleTo(this.yaw, Math.PI) * Math.min(1, dt * 3.4);
      position.addScaledVector(this.forward(step), this.speed * dt);
      if (!airborne) position.y = RUNWAY_Y;
      if (position.y > 17) this.setMode('fly');
      return;
    }

    if (this.mode === 'held') {
      // Slow down, level out and wait for the arm.
      this.speed = damp(this.speed, 0, 1.9, dt);
      this.roll = damp(this.roll, 0, 2.4, dt);
      this.pitch = damp(this.pitch, 0, 2.4, dt);
      stick.x = damp(stick.x, 0, 4, dt);
      stick.y = damp(stick.y, 0, 4, dt);
      position.addScaledVector(this.forward(step), this.speed * dt);
      const safe = this.heightAt(position.x, position.z) + 11;
      if (position.y < safe) position.y = damp(position.y, safe, 1.6, dt);
      return;
    }

    if (this.mode === 'crash') return;

    if (this.mode === 'focus' && this.focused) {
      const { home } = this.focused;
      const size = this.sizeOf(this.focused);
      const radius = size * 3.3;
      const pace = clamp(radius * 1.05, 9, 17);
      this.orbit.angle += (pace / radius) * dt;
      this.orbit.blend = Math.min(1, this.orbit.blend + dt / 2.2);
      const a = this.orbit.angle;
      // Tipped, so the near side dips below what is on show.
      const near =
        Math.cos(a) * this.focusSide.x + Math.sin(a) * this.focusSide.z;
      step.set(
        home.x + Math.cos(a) * radius,
        home.y + size * (0.1 - near * 0.42),
        home.z + Math.sin(a) * radius
      );
      const before = position.clone();
      const k = this.orbit.blend;
      if (k >= 1) position.copy(step);
      else {
        // Carry on forwards at first, then bend into the circle.
        position.addScaledVector(
          this.forward(new Vector3()),
          this.speed * dt * (1 - k)
        );
        position.lerp(step, 1 - Math.exp(-(0.4 + k * k * 9) * dt));
      }
      const moved = position.clone().sub(before);
      if (dt > 0 && moved.lengthSq() > 1e-7) {
        const turn = angleTo(this.yaw, Math.atan2(moved.x, moved.z));
        this.yaw += turn * (1 - Math.exp(-9 * dt));
        const climb = Math.asin(clamp(moved.y / moved.length(), -1, 1));
        this.pitch = damp(this.pitch, clamp(climb, -0.6, 0.6), 7, dt);
      }
      this.speed = damp(this.speed, pace, 3, dt);
      this.roll = damp(this.roll, 0.72, 2.2, dt);
      stick.x = damp(stick.x, 0.35, 3, dt);
      stick.y = damp(stick.y, 0.25, 3, dt);
      return;
    }

    const input = this.controls.read();
    let turn = input.x;
    let climb = input.y;
    if (this.trail.active) {
      this.guided = undefined;
      // Hands off, the plane drifts along the trail; steering comes first.
      this.trail.point(this.trail.along + 20 + this.speed * 0.45, step);
      step.sub(position);
      const want = clamp(
        -angleTo(this.yaw, Math.atan2(step.x, step.z)) * 1.9,
        -1,
        1
      );
      const rise = clamp(
        Math.atan2(step.y, Math.hypot(step.x, step.z)) / 0.5,
        -1,
        1
      );
      turn = clamp(turn + want * (Math.abs(turn) > 0.05 ? 0.25 : 0.8), -1, 1);
      climb = clamp(
        climb + rise * (Math.abs(climb) > 0.05 ? 0.25 : 0.8),
        -1,
        1
      );
    }
    if (Math.abs(input.x) > 0.05 || Math.abs(input.y) > 0.05)
      this.steered = this.clock;
    if (!this.trail.active) this.guide(step);
    if (this.guided) {
      turn = this.guided.x;
      climb = this.guided.y;
    }
    // A gentle hand back towards the islands.
    const dx = CENTRE.x - position.x;
    const dz = CENTRE.z - position.z;
    const out = Math.hypot(dx, dz) - EDGE;
    if (out > 0) {
      const home = clamp(-angleTo(this.yaw, Math.atan2(dx, dz)) * 1.5, -1, 1);
      turn = lerp(turn, home, clamp(out / 60, 0, 1));
    }
    if (position.y > CEILING - 16)
      climb = Math.min(climb, (CEILING - position.y) / 16);

    // The hand moves the stick, the stick moves the fins, the fins roll the
    // plane, and only then does its bank carry it round.
    stick.x = damp(stick.x, turn, 4.2, dt);
    stick.y = damp(stick.y, climb, 3.6, dt);
    const bank = stick.x * 0.98;
    this.roll = damp(this.roll, bank, Math.abs(turn) > 0.05 ? 1.9 : 2.3, dt);
    this.yaw -= Math.tan(clamp(this.roll, -1.1, 1.1)) * 0.68 * dt;
    // Let go and the nose settles back on the horizon.
    this.pitch = damp(this.pitch, stick.y * 0.58, 1.9, dt);
    this.speed = damp(
      this.speed,
      (input.boost ? BOOST : CRUISE) - Math.sin(this.pitch) * 7,
      1.1,
      dt
    );
    position.addScaledVector(this.forward(step), this.speed * dt);

    // A moment's grace after the arm or a card lets go.
    if (this.hitsSomething() && this.clock > this.steered + 4) {
      // Nobody is at the stick, so it is not their crash: lift over it.
      position.y += dt * 24;
    } else if (this.modeTime > 1.2 && this.hitsSomething()) {
      this.crash();
      return;
    }
    if (
      position.y < this.heightAt(position.x, position.z) + 2.5 &&
      this.modeTime <= 1.2
    )
      position.y += dt * 20;
    this.followOn(dt);
    // One thing at a time: the rest waits until the trail is done.
    if (this.leader) return;
    for (const thing of this.things) {
      if (!thing.group.visible) continue;
      if (thing === this.lastLeader && this.clock < this.trailEnd + 6) continue;
      const size = thing.popped ? thing.prizeRadius * 0.8 : thing.radius + 1.5;
      if (thing.group.position.distanceTo(position) > size + 1.7) continue;
      this.pop(thing, true);
      break;
    }
  }

  /**
   * Hands off, the plane flies itself to the closest thing left to pop and
   * keeps clear of the ground. Any steering takes over for a moment.
   */
  private guide(step: Vector3) {
    this.guided = undefined;
    const { position } = this;
    if (
      !this.destination ||
      this.destination.popped ||
      this.clock < this.steered + 1.2
    )
      this.destination = this.nextThing();
    if (this.clock < this.steered + 1.2) return;
    const { destination } = this;
    if (destination) step.copy(destination.group.position).sub(position);
    else step.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(60);
    const far = Math.hypot(step.x, step.z);
    const off = angleTo(this.yaw, Math.atan2(step.x, step.z));
    // Too close to turn in: fly on, then come round again.
    const tight = Math.abs(off) > 0.9 && far < 60;
    let rise = Math.atan2(step.y, Math.max(far, 1)) / 0.5;
    for (let reach = 8; reach < 90; reach += 8) {
      const floor =
        this.heightAt(
          position.x + Math.sin(this.yaw) * reach,
          position.z + Math.cos(this.yaw) * reach
        ) + 13;
      rise = Math.max(rise, Math.atan2(floor - position.y, reach) / 0.4);
    }
    this.guided = {
      x: tight ? 0 : clamp(-off * 1.6, -0.8, 0.8),
      y: clamp(rise, -0.7, 1),
    };
  }

  /** The closest thing left, with a preference for what is ahead. */
  private nextThing() {
    let best: Thing | undefined;
    let score = Infinity;
    for (const thing of this.things) {
      if (thing.popped || thing.item.unlisted) continue;
      const { home } = thing;
      const x = home.x - this.position.x;
      const z = home.z - this.position.z;
      const value =
        Math.hypot(x, z) *
        (1 + Math.abs(angleTo(this.yaw, Math.atan2(x, z))) * 0.5);
      if (value < score) {
        score = value;
        best = thing;
      }
    }
    return best;
  }

  private updateBricks(dt: number) {
    const { bricks, aircraft } = this;
    if (!bricks || bricks.time < 0) return;
    const before = bricks.time;
    const { knocks, clicks } = bricks.update(
      dt,
      aircraft.group,
      (x, z) => this.heightAt(x, z),
      this.clock
    );
    if (knocks) this.sound.knock();
    if (clicks) this.sound.click((bricks.time - Bricks.CALL - 0.95) / 1.35);
    if (before >= 0 && bricks.time < 0 && this.mode === 'crash') {
      aircraft.body.visible = true;
      this.sound.chime();
      this.speed = CRUISE * 0.55;
      this.beginTravel(0.9);
      this.setMode('fly');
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
            thing.group.visible &&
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

  private base = new Quaternion();

  private updateThings(dt: number, real: number) {
    const time = this.clock;
    for (const thing of this.things) {
      const { group, home, phase, prize, shell, item } = thing;
      if (!group.visible) continue;
      const focused = thing === this.focused;
      // Settles while it is being looked at.
      thing.calm = damp(thing.calm, focused ? 0.12 : 1, 2, dt);
      group.position.set(
        home.x + Math.sin(time * 0.23 + phase) * 0.7 * thing.calm,
        home.y + Math.sin(time * 0.6 + phase) * 0.8 * thing.calm,
        home.z
      );
      const { lead } = thing;
      if (lead.on || lead.share > 0.002) {
        lead.share = damp(lead.share, lead.on ? 1 : 0, lead.on ? 2.2 : 1.1, dt);
        group.position.lerp(lead.at, lead.share);
      } else if (item.unlisted && !focused) group.visible = false;
      shell.rotation.z = Math.sin(time * 0.4 + phase) * 0.05;
      if (prize.visible) {
        if (thing.popped && thing.reveal < 3) thing.reveal += dt * 1.4;
        const grown = thing.popped ? spring(thing.reveal) : 0;
        prize.scale.setScalar(
          item.kind === 'project' ? 1 + grown * 0.33 : Math.max(grown, 0.001)
        );
        if (focused) {
          // Face the camera, swaying until the player takes over.
          const sway = this.spin.touched
            ? 0.35
            : Math.sin((this.modeTime - 0.4) * 0.6) * 0.5;
          thing.sway = damp(thing.sway, sway, 2.5, dt);
          this.base.setFromAxisAngle(
            UP,
            Math.atan2(this.focusSide.x, this.focusSide.z) + thing.sway
          );
          const goal = this.base.premultiply(this.turned);
          prize.quaternion.slerp(
            goal,
            1 - Math.exp(-(this.spin.touched ? 11 : 6) * real)
          );
        } else prize.rotateY(dt * (lead.on ? 1.1 : 0.45));
      }
      if (item.kind === 'blog' && shell.visible)
        shell.rotation.y =
          Math.atan2(thing.view.x, thing.view.z) + Math.sin(time * 0.08) * 0.5;
      if (item.kind === 'job') {
        const flame = 0.55 + 0.45 * Math.max(0, Math.sin(time * 0.7 + phase));
        for (const material of shell.userData.fabric as MeshStandardMaterial[])
          material.emissiveIntensity = this.daylight.night * 0.42 * flame;
      }
    }
    // A flick keeps the model turning for a moment.
    if (!this.controls.stick && (this.spin.x || this.spin.y)) {
      const k = Math.exp(-4.5 * real);
      this.turnModel(this.spin.y * real, this.spin.x * real);
      this.spin.x = Math.abs(this.spin.x) < 0.01 ? 0 : this.spin.x * k;
      this.spin.y = Math.abs(this.spin.y) < 0.01 ? 0 : this.spin.y * k;
    }
  }

  // --- camera --------------------------------------------------------------------

  private anchor = new Vector3();
  private anchorMode?: Mode;
  private goal = { position: new Vector3(), look: new Vector3() };

  private placeCamera(dt: number) {
    const { goal, camera } = this;
    const portrait = this.width < this.height;
    let roll = 0;
    let subject = this.position;
    if (this.mode === 'idle') {
      // Beside the aeroplane that tows the name, with the islands behind it.
      const { middle, side, length } = this.banner!;
      subject = middle;
      const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
      const aspect = (this.width - this.freeArea.left) / this.height;
      const reach = clamp((length * 0.62) / (half * aspect), 17, 60);
      goal.position.copy(middle).addScaledVector(side, reach);
      goal.position.y += reach * 0.1 + Math.sin(this.clock * 0.13) * 0.4;
      goal.look.copy(middle);
      // Leaves room under it for the button.
      goal.look.y -= half * reach * (portrait ? 0.2 : 0.3);
    } else if (this.mode === 'focus' && this.focused) {
      const reach = this.focusReach(this.focused);
      subject = this.focused.group.position;
      goal.position
        .copy(this.focused.home)
        .addScaledVector(this.focusSide, reach);
      goal.position.y = Math.max(goal.position.y + reach * 0.34, 4);
      goal.look.copy(this.focused.home);
    } else if (this.mode === 'held') {
      const a =
        this.yaw +
        0.75 +
        (this.calm ? 0 : Math.sin(this.modeTime * 0.13) * 0.35);
      const reach = portrait ? 24 : 19;
      goal.position.set(
        this.position.x + Math.sin(a) * reach,
        this.position.y + 3.4,
        this.position.z + Math.cos(a) * reach
      );
      goal.look.copy(this.position);
      goal.look.y += 3.2;
    } else if (this.mode === 'crash') {
      // Watch the pieces fall, then follow them up.
      const t = smoothstep(this.bricks?.time ?? 9, 1.2, 3);
      const a = this.yaw + Math.PI - 0.55 + this.modeTime * 0.16;
      const reach = lerp(17, 13.5, t);
      goal.position.set(
        this.position.x + Math.sin(a) * reach,
        this.position.y + lerp(-1, 3.4, t),
        this.position.z + Math.cos(a) * reach
      );
      goal.look.copy(this.position);
      goal.look.y -= lerp(7, 0, t);
      goal.look.x += Math.sin(this.yaw) * lerp(9, 0, t);
      goal.look.z += Math.cos(this.yaw) * lerp(9, 0, t);
    } else {
      const fast = clamp((this.speed - CRUISE) / (BOOST - CRUISE), 0, 1);
      const back = (portrait ? 15.5 : 12.2) + fast * 2.5;
      // Behind the plane, but it does not nod along with every dip.
      const pitch = this.pitch * 0.55;
      goal.position.set(
        this.position.x - Math.sin(this.yaw) * back,
        this.position.y + 3.7 - Math.sin(pitch) * back,
        this.position.z - Math.cos(this.yaw) * back
      );
      goal.look.set(
        this.position.x + Math.sin(this.yaw) * 16,
        this.position.y + 2.6 + Math.sin(pitch) * 16,
        this.position.z + Math.cos(this.yaw) * 16
      );
      roll = this.roll * 0.2;
    }

    // Climb over whatever would hide the plane.
    const rise = clamp(this.blocked(subject, goal.position), 0, 22);
    this.lift = damp(this.lift, rise, rise > this.lift ? 6 : 1.6, dt);
    const first = this.clock < 0.1;
    if (first) this.lift = rise;
    goal.position.y += this.lift;

    // Follow with some give, except while travelling, where the path is explicit.
    const { travel } = this;
    if (travel.t < 1) {
      travel.t = Math.min(1, travel.t + dt / travel.length);
      const { t } = travel;
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      camera.position.lerpVectors(this.from.position, goal.position, eased);
      camera.position.y += Math.sin(Math.PI * eased) * travel.lift;
      camera.position.y = Math.max(
        camera.position.y,
        this.heightAt(camera.position.x, camera.position.z) + 2
      );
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
      const flying = this.mode === 'fly' || this.mode === 'takeoff';
      // Beside the banner it keeps station exactly; lag would lose the view.
      const give = (rate: number) =>
        first || this.mode === 'idle' ? 1 : 1 - Math.exp(-rate * dt);
      // Carried along with its subject, the camera only has to settle its place
      // beside it. Chasing the subject itself turns uneven frames into judder.
      if (this.anchorMode === this.mode) {
        const moved = this.anchor.subVectors(subject, this.anchor);
        camera.position.add(moved);
        this.look.add(moved);
      }
      camera.position.lerp(goal.position, give(flying ? 3.4 : 4));
      this.look.lerp(goal.look, give(flying ? 4.6 : 7));
      this.cameraRoll = damp(this.cameraRoll, roll, 3, dt);
      camera.up.set(0, 1, 0);
      camera.lookAt(this.look);
      camera.rotateZ(-this.cameraRoll);
    }

    this.anchor.copy(subject);
    this.anchorMode = this.mode;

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
  }

  // --- light -----------------------------------------------------------------------

  private updateSky(dt: number) {
    if (this.skySetting === 'live' && this.clock > this.sunCheck) {
      this.sunCheck = this.clock + 20;
      this.sunGoal = sunAt(new Date(), this.place);
    }
    const { sun, sunGoal } = this;
    if (sun !== sunGoal) {
      const k = 1 - Math.exp(-2.4 * dt);
      const elevation = lerp(sun.elevation, sunGoal.elevation, k);
      if (
        Math.abs(elevation - sunGoal.elevation) < 0.05 &&
        sun.direction.distanceTo(sunGoal.direction) < 0.002
      )
        this.sun = sunGoal;
      else
        this.sun = {
          elevation,
          direction: sun.direction
            .clone()
            .lerp(sunGoal.direction, k)
            .normalize(),
        };
    }
    const { daylight } = this;
    setSun(this.sun, daylight);
    // The reflections on glass and paint need their own copy of the sky.
    if (
      Math.abs(this.baked.elevation - this.sun.elevation) >
        (this.sun === this.sunGoal ? 1.5 : 5) ||
      this.baked.direction.distanceTo(this.sun.direction) > 0.12
    ) {
      this.baked.elevation = this.sun.elevation;
      this.baked.direction.copy(this.sun.direction);
      this.bakery ??= new PMREMGenerator(this.renderer);
      const target = this.bakery.fromScene(this.bakedSky, 0.02);
      this.environment?.dispose();
      this.environment = target;
      this.scene.environment = target.texture;
    }
    const { night } = daylight;
    (this.scene.fog as Fog).color.copy(daylight.haze);
    this.scene.environmentIntensity = daylight.ambient;
    this.sunLight.intensity = daylight.power;
    this.sunLight.color.copy(daylight.light);
    const { uLow, uHigh } = groundUniforms;
    const { uHorizon, uMiddle, uZenith } = sharedUniforms;
    uLow.value.copy(uHorizon.value).multiplyScalar(daylight.ambient);
    uHigh.value
      .copy(uMiddle.value)
      .lerp(uZenith.value, 0.35)
      .multiplyScalar(daylight.ambient);
    this.skyLight.intensity = lerp(0.5, 0.42, night);
    if (this.scenery)
      this.scenery.cloudMaterial.emissiveIntensity = lerp(0.32, 0.05, night);
    const isNight = night > 0.5;
    if (isNight !== this.isNight) {
      this.isNight = isNight;
      this.events.onNight(isNight);
    }
  }

  private lightView = new Matrix4();
  private lightAt = new Vector3();

  /**
   * Fits the shadow map around the subject. It moves in whole shadow pixels,
   * so edges hold still instead of crawling as the view drifts.
   */
  private placeShadow() {
    const { shadow, target } = this.sunLight;
    const thing = this.mode === 'focus' ? this.focused : undefined;
    const reach = thing
      ? this.sizeOf(thing) * 4.2
      : this.mode === 'idle'
        ? 34
        : 52;
    if (shadow.camera.right !== reach) {
      shadow.camera.left = shadow.camera.bottom = -reach;
      shadow.camera.right = shadow.camera.top = reach;
      shadow.camera.updateProjectionMatrix();
      shadow.normalBias = (reach / shadow.mapSize.x) * 3.2;
      shadow.bias = -0.00012 - reach * 0.000006;
    }
    const at = this.lightAt;
    if (thing) at.copy(thing.home);
    else if (this.mode === 'idle') at.copy(this.banner!.middle);
    else
      at.copy(this.position).addScaledVector(
        new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)),
        this.mode === 'fly' ? 26 : 0
      );
    this.lightView.lookAt(LIGHT, new Vector3(), UP);
    const inverse = this.lightView.clone().invert();
    const pixel = (reach * 2) / shadow.mapSize.x;
    at.applyMatrix4(inverse);
    at.x = Math.round(at.x / pixel) * pixel;
    at.y = Math.round(at.y / pixel) * pixel;
    at.applyMatrix4(this.lightView);
    target.position.copy(at);
    this.sunLight.position.copy(at).addScaledVector(LIGHT, 150);
  }

  // --- frame ----------------------------------------------------------------------

  private resize() {
    this.width = Math.max(this.canvas.clientWidth, 1);
    this.height = Math.max(this.canvas.clientHeight, 1);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    const quality = levels[this.level];
    this.sea?.setQuality(
      quality.waves,
      quality.mirror,
      this.width * this.ratio,
      this.height * this.ratio
    );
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
    this.tune(elapsed);
    this.step(this.pacer.step);
    this.draw();
  }

  private draw() {
    const { renderer, scene, camera } = this;
    renderer.clear();
    renderer.render(scene, camera);
    if (this.dim < 0.01) return;
    this.dimMaterial.opacity = this.dim;
    renderer.render(this.dimScene, this.dimCamera);
    renderer.clearDepth();
    camera.layers.set(1);
    renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    camera.layers.set(0);
  }

  private step(real: number) {
    this.slow = damp(this.slow, 1, 3, real);
    const dt = real * this.slow;
    this.clock += real;
    this.modeTime += real;
    sharedUniforms.uTime.value = this.clock;
    this.updateSky(real);

    if (this.pending && this.clock >= this.pending.at) {
      const { thing } = this.pending;
      this.pending = undefined;
      this.pop(thing, false);
    }

    this.fly(dt);
    this.updateDarts(dt);
    this.updateThings(dt, real);
    this.scenery?.update(this.clock, dt);
    this.banner?.update(this.clock, dt);
    this.effects.update(dt, this.camera);
    this.trail.update(this.clock, dt);

    const { aircraft, arm } = this;
    const bob =
      this.mode === 'fly' || this.mode === 'crash'
        ? Math.sin(this.clock * 1.4) * 0.1
        : 0;
    aircraft.group.position.copy(this.position);
    aircraft.group.position.y += bob;
    aircraft.group.rotation.set(-this.pitch, this.yaw, this.roll);
    if (arm) {
      arm.wanted = this.mode === 'held' && this.modeTime > 0.35;
      arm.update(real, this.position, this.yaw, this.calm);
      if (arm.holding !== this.jawsShut) {
        this.jawsShut = arm.holding;
        if (arm.holding) this.sound.servo(true);
      }
      if (this.mode === 'held' && arm.holding) {
        // It hangs in the jaws and rocks a little.
        const sway = Math.sin(this.clock * 1.3) * 0.022;
        aircraft.group.rotation.z += sway;
        aircraft.group.rotation.x += Math.sin(this.clock * 0.9) * 0.018;
      }
    }
    const throttle =
      this.mode === 'idle' || (this.mode === 'held' && this.arm?.holding)
        ? 0.06
        : 1;
    aircraft.update(dt, this.stick.x, this.stick.y, throttle);
    aircraft.group.updateMatrixWorld(true);
    this.updateBricks(dt);
    this.placeCamera(real);
    this.camera.updateMatrixWorld();
    this.scenery?.focus(this.camera.position);
    for (const words of this.words) words.update(real, this.camera);
    const smoke =
      this.mode === 'focus'
        ? smoothstep(this.orbit.blend, 0.3, 1)
        : this.mode === 'fly'
          ? Math.max(
              smoothstep(this.speed, CRUISE + 5, BOOST) * 0.8,
              smoothstep(Math.abs(this.roll), 0.7, 0.98) * 0.45
            )
          : 0;
    this.effects.smoke(aircraft.group, smoke, this.camera, this.daylight.night);
    this.dim = damp(
      this.dim,
      this.mode === 'focus' ? 0.56 : 0,
      this.mode === 'focus' ? 2.6 : 5,
      real
    );
    this.placeShadow();
    this.sound.setSpeed(
      this.mode === 'idle' || this.mode === 'crash'
        ? 0
        : clamp(this.speed / BOOST, 0, 1) * (this.mode === 'focus' ? 0.35 : 1)
    );

    const { pointer } = this.controls;
    const hovered =
      pointer && this.mode !== 'focus'
        ? this.pick(pointer.x, pointer.y)
        : undefined;
    if (hovered !== this.hovered) {
      this.hovered = hovered;
      this.events.onHover(hovered?.item);
    }
  }
}
