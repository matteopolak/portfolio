/* Going somewhere at once: taken apart here, put together there. Also doors. */
import { backDoor } from '../art/fittings.ts';
import { APART, along, away, NEAR, tripOf, type Jump } from '../cast/actors.ts';
import { gates, drawGate, wayBack } from '../world/lairs.ts';
import { placeAt, type HallKind, type Lair } from '../world/generate.ts';
import { type Light } from '../engine/light.ts';
import { rgb, context, hash, makeCanvas, Pen, T } from '../engine/pix.ts';
import { inside, ease } from '../engine/parts.ts';
import { inks } from '../art/sprites.ts';
import { camp } from '../art/surface.ts';
import { type Machine, type Shrine } from '../state.ts';
import { hallColors, drawShrine, wayOut } from '../machines/halls.ts';
import { isLair, INTO, SHUT, still, GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

export class Trips extends System {
  shrines: Shrine[] = [];
  /** Where the hero was before he went to a hall. */
  private origin?: { x: number; y: number; facing: number };
  /** On the way through a door. */
  door?: {
    t: number;
    from: number;
    /** The middle of the door. */
    x: number;
    to: { x: number; y: number };
  };
  /** On the way through a teleporter, taken apart into pixels. */
  jump?: Jump;

  /** The door on the other side of the last one. */
  behind = { x: 0, y: 0 };

  /** Puts the hero in front of a region's machine. */
  warp(id: string) {
    const machine = this.hands.machines.find(({ region }) => region.id === id);
    if (!machine) return;
    const side = Math.sign(machine.pad - machine.x);
    this.hero.spawn = { x: machine.pad, y: machine.y };
    this.arrive(-side);
  }

  /** Off to one of the halls of fame. */
  visit(kind: HallKind | Lair) {
    if (this.jump || this.voyage.riding) return;
    const { me } = this;
    this.stall.market = undefined;
    if (!this.game.place?.hall && !this.game.place?.lair)
      this.origin = { x: me.x, y: me.y, facing: me.facing };
    const lair = this.cave.world.places.find((p) => p.lair === kind);
    const { x, y } = lair ? wayBack(lair) : wayOut(kind as HallKind);
    this.hero.spawn = { x: x + 24, y };
    this.arrive(1);
  }

  /** From a hall to where the hero came from. */
  leave() {
    const { origin } = this;
    if (!origin) return this.home();
    this.hero.spawn = { x: origin.x, y: origin.y };
    this.arrive(origin.facing);
  }

  /** Until the play button is pressed there is only the surface. */
  waiting = true;

  /** Puts the hero together, right where he starts. */
  begin() {
    if (!this.waiting) return;
    this.waiting = false;
    this.camera.tour = undefined;
    this.controls.releaseAll();
    const { x, y, facing } = this.me;
    this.jump = {
      t: APART,
      to: { x, y },
      facing,
      dots: this.apart(),
      trip: 0,
      gone: 0,
      vx: 0,
      vy: 0,
      stays: true,
    };
  }

  /** Back to the camp. */
  home() {
    if (this.voyage.riding) return;
    const { me } = this;
    const { ex } = this.cave;
    if (this.waiting) return this.begin();
    if (
      this.arcade.play ||
      (me.y <= GROUND && Math.abs(me.x - ex - camp.start) < 60)
    )
      return;
    this.hero.spawn = { x: this.cave.ex + camp.start, y: GROUND };
    this.arrive(-1);
  }

  /**
   * Puts him together again after the worst: outside of the gate if it was a
   * big one, or else at the nearest teleporter he has found, or at the camp.
   */
  rescue() {
    const { me } = this;
    const { lair, id } = this.game.place ?? {};
    const boss = !!this.combat.fight;
    const gate = lair && this.shrines.find((s) => s.kind === lair && !s.out);
    let to = { x: this.cave.ex + camp.start, y: GROUND };
    if (gate) to = { x: gate.x - 24, y: gate.y };
    else {
      let near = Infinity;
      for (const { region, pad, y } of this.hands.machines) {
        if (!this.save.seen.includes(region.id)) continue;
        // Not right in front of the one that has just won.
        if (boss && region.id === id) continue;
        const far = Math.hypot(pad - me.x, y - me.y);
        if (far < near) [near, to] = [far, { x: pad, y }];
      }
    }
    this.hero.spawn = to;
    me.hp = this.hero.hearts;
    this.arrive(gate ? 1 : me.facing);
    // There is nothing left to take apart.
    if (this.jump) this.jump.t = APART - 1;
    if (boss && !this.tools.tool)
      this.hud.say('The shop has weapons that hit from afar');
  }

  /** All of the hero's pixels, and when each of them goes. */
  private apart() {
    const canvas = makeCanvas(40, 40);
    const g = context(canvas);
    this.hero.doll.draw(new Pen(g), 20, 34, {
      flip: this.me.facing < 0,
      spaced: this.game.place?.id === 'moonqwake',
    });
    const { data } = g.getImageData(0, 0, 40, 40);
    const dots: Jump['dots'] = [];
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++) {
        const i = (y * 40 + x) * 4;
        if (data[i + 3] > 100)
          dots.push({
            x: x - 20,
            y: y - 34,
            color: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
            // From the head down, a little unevenly.
            wait: ((y - 8) / 28) * 0.35 + hash(x, y) * 0.15,
            spin: (hash(x, y, 2) - 0.5) * 5,
          });
      }
    return dots;
  }

  /** Takes the hero apart here, to put him together again at `spawn`. */
  private arrive(facing: number) {
    if (this.jump || this.voyage.riding) return;
    this.camera.tour = undefined;
    this.stall.market = undefined;
    this.jump = {
      // Nobody is there yet to be taken apart.
      t: this.waiting ? APART - 1 : 0,
      to: { ...this.hero.spawn },
      facing,
      dots: this.apart(),
      trip: 0,
      gone: 0,
      vx: 0,
      vy: 0,
    };
    this.waiting = false;
  }

  stepJump(jump: Jump) {
    const { me } = this;
    const { cam } = this.camera;
    me.vx = me.vy = 0;
    if (jump.path && jump.gone < jump.trip) {
      // The view follows the light that he is now, all the way there.
      jump.gone++;
      const { from, to, x, y } = jump.path;
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      const before = along(far, (jump.gone - 1) / jump.trip);
      const u = along(far, jump.gone / jump.trip);
      cam.x = from.x + (to.x - from.x) * u;
      cam.y = from.y + (to.y - from.y) * u;
      // Where the middle is left out, it looks no faster than just before.
      const v = Math.min(u - before, (NEAR * 0.075) / (far || 1));
      jump.vx = (to.x - from.x) * v;
      jump.vy = (to.y - from.y) * v;
      // Glides over the picture from where he was to where he will be, whatever
      // part of the way the view leaves out.
      const s = ease(jump.gone / jump.trip);
      const [ax, ay] = [x - from.x, y - from.y];
      jump.light = {
        x: cam.x + ax + (me.x - to.x - ax) * s,
        y:
          cam.y + ay + (me.y - 11 - to.y - ay) * s - Math.sin(s * Math.PI) * 26,
      };
      if (this.ticks % 2)
        this.litter.burst(
          jump.light.x,
          jump.light.y,
          1,
          ['#8fffe0', '#fff4dc'],
          1
        );
      return;
    }
    jump.light = undefined;
    if (jump.t === 1) this.sound.apart();
    if (++jump.t === APART) {
      this.litter.burst(me.x, me.y - 10, 10, ['#8fffe0', '#fff4dc'], 2);
      const from = { ...cam };
      const { x, y } = me;
      Object.assign(me, jump.to, {
        facing: jump.facing,
        dead: 0,
        hp: Math.max(1, me.hp),
        hurt: 0,
        swing: 0,
        climbing: false,
        on: undefined,
        ...still,
      });
      this.game.place = undefined;
      this.combat.fight = undefined;
      this.combat.shots = [];
      this.camera.snap();
      this.friends.gather();
      if (!this.calm) {
        const to = { ...cam };
        const far = Math.hypot(to.x - from.x, to.y - from.y);
        jump.path = { from, to, x, y: y - 11 };
        jump.trip = tripOf(far);
        Object.assign(cam, from);
      }
    }
    if (jump.t < APART * 2) return;
    this.jump = undefined;
    this.sound.together();
    this.litter.burst(me.x, me.y - 8, 14, ['#8fffe0', '#fff4dc'], 2);
  }

  get away() {
    return away(this.jump);
  }

  /** Walks into a door at `x`, and comes out of another one. */
  pass(x: number, to: { x: number; y: number }) {
    const { me } = this;
    if (this.door) return;
    me.facing = Math.sign(x - me.x) || me.facing;
    me.vx = me.vy = 0;
    Object.assign(me, still);
    this.sound.swing();
    this.hud.hint = '';
    this.door = { t: 0, from: me.x, x, to };
  }

  stepDoor(door: NonNullable<Trips['door']>) {
    const { me } = this;
    door.t++;
    if (door.t <= INTO) {
      me.x = door.from + (door.x - door.from) * ease(door.t / INTO);
      if (Math.abs(door.x - door.from) > 6) me.step += 0.22;
    }
    if (door.t === INTO + SHUT) {
      Object.assign(me, door.to, { facing: 1 });
      this.hero.spawn = { ...door.to };
      this.friends.gather();
      this.atlas.enter(placeAt(this.cave.world, me.x / T, me.y / T - 0.5));
      this.camera.snap();
    }
    if (door.t >= INTO + SHUT * 2) this.door = undefined;
  }

  /** Shrines wake up, and spin faster, while the hero is in front of them. */
  stepShrines() {
    for (const shrine of this.shrines) {
      const { x, y } = shrine;
      const here = Math.abs(this.me.x - x) < 10 && Math.abs(this.me.y - y) < 6;
      shrine.near += ((here ? 1 : 0) - shrine.near) * 0.08;
      shrine.turn += (1.5 + shrine.near * 2.2) / 60;
    }
  }

  /**
   * The last picture of a trip, what was seen before the middle, and the
   * streaks. With one dot per pixel of the game: finer ones are not seen at
   * that speed, and it is several times as many to paint.
   */
  private readonly trail = [0, 1, 2].map(() => context(makeCanvas(1, 1)));

  /** Streaks along the way of a trip, which also hide the part left out. */
  smear(jump: Jump) {
    const { g } = this;
    const { canvas } = this.game.screen;
    const { fine } = this.pen;
    const { vx, vy, path } = jump;
    const speed = Math.hypot(vx, vy);
    if (!path || speed < 5) return;
    const [now, old, all] = this.trail;
    const [w, h] = [
      Math.ceil(canvas.width / fine),
      Math.ceil(canvas.height / fine),
    ];
    for (const { canvas: each } of this.trail)
      if (each.width !== w || each.height !== h)
        Object.assign(each, { width: w, height: h });
    const keep = (to: CanvasRenderingContext2D) => {
      to.imageSmoothingEnabled = false;
      to.clearRect(0, 0, w, h);
      to.drawImage(canvas, 0, 0, canvas.width / fine, canvas.height / fine);
    };
    const past = jump.gone - Math.ceil(jump.trip / 2);
    // What was drawn last on the near side stays for a moment.
    if (past < 0) keep(old);
    g.save();
    g.setTransform(fine, 0, 0, fine, 0, 0);
    g.imageSmoothingEnabled = false;
    if (past >= 0 && past < 8) {
      g.globalAlpha = 1 - (past + 1) / 9;
      g.drawImage(old.canvas, -vx * (past + 1), -vy * (past + 1));
      g.globalAlpha = 1;
    }
    keep(now);
    // Each copy a little further back, by whole pixels. They are put together
    // first, so the screen itself is painted only once.
    all.clearRect(0, 0, w, h);
    const step = Math.min(7, speed / 6) / speed;
    for (let i = 1; i < 6; i++) {
      all.globalAlpha = 0.6 / (i + 1);
      const x = Math.round(vx * step * i);
      const y = Math.round(vy * step * i);
      all.drawImage(now.canvas, -x, -y);
      all.drawImage(now.canvas, x, y);
    }
    g.drawImage(all.canvas, 0, 0);
    g.restore();
  }

  drawPad(m: Machine, x: number, y: number, t: number, lights: Light[]) {
    const { pen } = this;
    const px = m.pad - x;
    const py = m.y - y;
    const lit = this.save.seen.includes(m.region.id);
    pen.box(px - 13, py - 4, 26, 4, '#5a5468', inks.k, '#8d93a6');
    pen.rect(px - 9, py - 5, 18, 2, lit ? '#8fffe0' : '#2b4a4e');
    if (!lit) return;
    pen.g.save();
    for (let i = 0; i < 3; i++) {
      const v = (t * 0.5 + i / 3) % 1;
      pen.g.globalAlpha = Math.sin(v * Math.PI) * 0.7;
      pen.rect(px - 8 + v * 2, py - 7 - v * 22, 16 - v * 4, 1, '#8fffe0');
    }
    pen.g.globalAlpha = 0.12;
    pen.rect(px - 8, py - 30, 16, 25, '#8fffe0');
    pen.g.restore();
    lights.push({
      x: m.pad,
      y: m.y - 12,
      r: 46,
      color: [143, 255, 224],
      power: 0.5,
    });
  }

  /** The gates and shrines, and the light that he is on the way. */
  drawShrines({ x, y, t, lights, seen, lost }: Frame) {
    const { pen } = this;
    const { light } = this.jump ?? {};
    if (light)
      lights.push(
        { ...light, r: 110, color: [143, 255, 224], power: 0.9 },
        { ...light, r: 26, color: [255, 255, 255], power: 1 }
      );
    for (const { kind, x: sx, y: sy, out, near, turn } of this.shrines) {
      // Sinks into the ground while there is a game in front of it.
      const down = ease(this.arcade.gone(sx, sy, 30));
      if (down === 1) continue;
      if (!seen(sx, sy) || lost(sx, sy)) continue;
      const draw = () => {
        const sunk = sy - y + down * 60;
        if (isLair(kind))
          drawGate(pen, kind, sx - x, sunk, t, near, {
            out,
            beaten: !out && this.save.beaten.includes(kind),
          });
        else drawShrine(pen, kind, sx - x, sunk, t, near, turn, out);
      };
      if (down) inside(pen, sx - x - 64, sy - y - 110, 128, 110, draw);
      else draw();
      lights.push({
        x: sx,
        y: sy - 32,
        r: isLair(kind) && !out ? 96 : 58,
        color: rgb(isLair(kind) ? gates[kind].hue : hallColors[kind][1]),
        power: 0.6 * (1 - down),
      });
    }
  }

  /** The other side of the last door. */
  drawBehind({ x, y, lights, seen }: Frame) {
    const { pen } = this;
    if (seen(this.behind.x, this.behind.y)) {
      const { behind } = this;
      backDoor(pen, behind.x - x, behind.y - y);
      lights.push({
        x: behind.x,
        y: behind.y - 30,
        r: 90,
        color: [255, 226, 160],
        power: 0.8,
      });
    }
  }

  drawBlur() {
    if (this.jump && this.away) this.smear(this.jump);
  }

  lead() {
    const { door, jump } = this;
    if (door) this.stepDoor(door);
    else if (jump) this.stepJump(jump);
    return !!door || !!jump;
  }

  tick() {
    this.stepShrines();
  }
}
