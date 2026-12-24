/* The big drill, all the way up and back. */
import { camp } from '../art/surface.ts';
import { PH, PW } from '../games/play.ts';
import { aside, drawWreck, tidy, WRECKED } from '../games/wreck.ts';
import { PAD, Ride } from '../cast/escape.ts';
import { BEAT } from '../world/platforms.ts';
import { drawMachine } from '../machines/machinery.ts';
import { type Action, type Machine } from '../state.ts';
import { GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

export class Voyage extends System {
  /** The big drill behind the last door. */
  ride!: Ride;
  /** What it has run into, and since when. */
  readonly smashed = new Map<Machine, number>();

  /** On his way out, or flying: nothing else goes on then. */
  get riding() {
    return this.ride.on;
  }
  /** Up in the sky, where the contact details are shown. */
  get ending() {
    return this.flying || this.ride.phase === 'drift';
  }

  board(launch = false) {
    this.controls.releaseAll();
    this.hud.banner = undefined;
    this.hud.hint = '';
    this.hands.replay = false;
    this.controls.aim = undefined;
    this.smashed.clear();
    this.ride.begin(this.me, launch);
  }

  /** On the way through space, still in the drill. */
  get flying() {
    return this.ride.phase === 'cruise' && this.ride.t > 40;
  }

  /** Down again from up there. */
  descend() {
    if (this.ending) this.controls.pressed.add('jump');
  }

  stepRide(ride: Ride) {
    const { me } = this;
    const { held, pressed, cursor } = this.controls;
    const way = (a: Action, b: Action) =>
      (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    // The button held down points the way too.
    const by =
      this.controls.digging && cursor
        ? Math.sign(Math.round((cursor.x - 0.5) * 6))
        : 0;
    ride.step({
      tiles: this.cave.world.tiles,
      sound: this.sound,
      calm: this.calm,
      steer: { x: way('right', 'left') || by, y: way('down', 'up') },
      go: pressed.has('jump') || pressed.has('use'),
      opened: (x0, y0, x1, y1) => this.cave.terrain.touch(x0, y0, x1, y1),
      shake: (n) =>
        (this.camera.shake = this.calm ? 0 : Math.max(this.camera.shake, n)),
      camp: this.cave.ex,
      matter: (x, y) => this.cave.matter(x, y),
      view: { w: this.w, h: this.h },
    });
    const { x, y } = ride.aboard ? ride : ride.hero;
    Object.assign(me, { x, y, vx: 0, vy: 0, hurt: 0, on: undefined });
    for (const [machine, t] of this.smashed) this.smashed.set(machine, t + 1);
    if (ride.phase === 'dig' || ride.phase === 'mad') {
      for (const m of this.hands.machines)
        if (
          !this.smashed.has(m) &&
          Math.abs(m.y - 60 - y) < 150 &&
          [-60, 0, 60].some((dx) => ride.gone(m.x + dx, m.y - 40))
        ) {
          this.smashed.set(m, 1);
          this.sound.boom();
        }
      for (const f of this.combat.foes)
        if (ride.gone(f.x, f.y - 6)) f.dead = true;
    }
    if (ride.phase !== 'over') return;
    const { launch } = ride;
    // All of it back where it was.
    const cut = [...ride.cut.keys()];
    ride.restore(this.cave.world.tiles);
    this.cave.terrain.forget(cut);
    this.smashed.clear();
    tidy();
    this.controls.releaseAll();
    this.controls.poked = false;
    this.hero.spawn = { x, y: GROUND };
    Object.assign(me, this.hero.spawn, {
      hp: this.hero.hearts,
      facing: -1,
      land: 14,
    });
    this.camera.focus = { ...this.hero.spawn };
    this.friends.land();
    this.game.place = undefined;
    this.litter.burst(x, GROUND, 14, ['#fff4dc', '#c8b89a'], 1.6);
    this.hud.banner = {
      title: launch ? 'Back on earth' : 'Reverted',
      line: launch
        ? 'And here comes another one'
        : 'The cave is back to how it was',
      cloth: ['#2e7d4f', '#fff4dc'],
      t: 0,
    };
    this.sound.banner();
  }

  /** A machine that the big drill went through. */
  drawSmashed(m: Machine, since: number, x: number, y: number, t: number) {
    const { pen } = this;
    if (since > WRECKED || this.calm) return;
    pen.at(m.x - PW / 2 - x, m.y - PH - y, () =>
      drawWreck(
        pen,
        'the drill',
        aside(
          pen,
          `game ${m.region.id}`,
          { l: -24, t: -80, w: PW + 48, h: PH + 80 },
          this.ticks,
          () =>
            pen.at(PW / 2, PH, () =>
              drawMachine(pen, m.region.id, {
                t,
                run: m.since,
                count: m.count,
                beat: t / BEAT,
                dx: 0,
                dy: 0,
              })
            ),
          { still: since > 4 }
        ),
        since + 12,
        { l: -24, r: PW + 24, top: -80 },
        m.region.rock
      )
    );
  }

  draw({ x, y, t, lights, seen }: Frame) {
    const { pen } = this;
    if (this.save.merged && seen(this.cave.ex + camp.pad, GROUND - 80, 200))
      this.ride.drawPad(pen, x, y, t);
    this.ride.drawSilk(pen, x, y);
    if (this.riding || seen(this.ride.x, this.ride.y, 120)) {
      this.ride.draw(pen, x, y, t, this.hero.doll);
      lights.push(...this.ride.lights());
    }
  }

  drawSky({ x, y, w, h, t }: Frame) {
    if (this.riding) this.ride.drawSky(this.pen, x, y, w, h, t);
  }

  /** How high the pad at the camp is there, which is 0 beside it. */
  padAt(x: number) {
    if (!this.save.merged) return 0;
    const far = Math.abs(x - this.cave.ex - camp.pad);
    return Math.max(0, Math.min(PAD.high, (PAD.wide / 2 - far) / 2));
  }

  /** The big drill has been here. */
  gone(x: number, y: number) {
    return this.riding && this.ride.gone(x, y - 6);
  }

  lead() {
    const { riding, ride } = this;
    if (riding) this.stepRide(ride);
    return riding;
  }

  tick() {
    if (this.riding) return;
    this.ride.land();
    // The next one comes down on its engines, louder the closer he is.
    const { landing } = this.ride;
    const far = Math.abs(this.me.x - this.cave.ex - camp.pad);
    if (landing && far < 600 && this.me.y < GROUND + 60)
      this.sound.engine(0.5 * landing * (1 - far / 600));
  }
}
