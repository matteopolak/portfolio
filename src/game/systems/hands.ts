/* What he can use where he stands: levers, chests, exhibits, trophies. */
import { SETTLED } from './combat.ts';
import { BEAT } from '../world/platforms.ts';
import { drawMachine } from '../machines/machinery.ts';
import { hum } from '../machines/noises.ts';
import { extras } from '../games/extras.ts';
import { items } from '../cast/items.ts';
import { gates } from '../world/lairs.ts';
import { type HallKind, isSolid } from '../world/generate.ts';
import { type Light } from '../engine/light.ts';
import { rgb, T } from '../engine/pix.ts';
import { inks } from '../art/sprites.ts';
import { camp } from '../art/surface.ts';
import { type Machine, type Prop } from '../state.ts';
import {
  hallColors,
  drawExhibit,
  exhibits,
  hallNames,
  type Exhibit,
} from '../machines/halls.ts';
import type { Fixture } from '../world/types.ts';
import { isLair, GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

export class Hands extends System {
  props: Prop[] = [];
  machines: Machine[] = [];
  /** The machine here can be played again. */
  replay = false;

  /** One stroke with the pick at a machine, which digs nothing. */
  private knock() {
    const { me } = this;
    if (me.swing > 0) return;
    me.swing = 15;
    me.dir = [me.facing, 0];
    this.hero.mark = 'air';
    this.sound.swing();
  }

  /** Starts the game of a display in a hall. */
  show({ id, x, y }: Exhibit) {
    if (this.arcade.soon) return;
    this.knock();
    this.sound.clink();
    this.arcade.soon = { id, at: { x, y }, left: 14 };
  }

  /** Starts a machine, and then its game. */
  crank(machine: Machine) {
    const { me } = this;
    const { region } = machine;
    const shut = region.id === 'core' && !this.save.merged;
    if (this.arcade.soon || shut) return;
    this.knock();
    this.sound.clink();
    // Lets go of the lever, then the game comes up.
    if (extras.plays[region.id])
      this.arcade.soon = {
        id: region.id,
        at: { x: machine.x, y: machine.y },
        left: machine.cooldown > 0 ? 14 : 48,
      };
    if (machine.cooldown > 0) return;
    machine.since = 0;
    machine.count++;
    // As long as it runs faster, see `moved`.
    machine.cooldown = 360;
    const first = !this.save.run.includes(region.id);
    if (first) {
      this.save.run.push(region.id);
      this.hud.say(
        `${this.save.run.length} of ${this.machines.length} machines running`
      );
    }
    this.sound.start();
    this.litter.drop(
      machine.x + 60 * Math.sign(me.x - machine.x || 1) * 0.4,
      machine.y - 60,
      first ? 10 : 3,
      region.output
    );
    this.litter.burst(
      machine.x,
      machine.y - 60,
      14,
      [region.glow, '#fff4dc'],
      2.6
    );
    if (region.quakes) for (let i = 0; i < 5; i++) this.cave.quake();
    if (region.quakes && !this.calm) this.camera.shake = 40;
    this.events.save(this.save);
  }

  /** The display the hero stands in front of, in a hall. */
  exhibit(): Exhibit | undefined {
    const hall = this.game.place?.hall;
    return (
      hall &&
      exhibits[hall].find(
        ({ x, y, w }) =>
          Math.abs(this.me.x - x) < w / 2 && Math.abs(this.me.y - y) < 40
      )
    );
  }

  /** For the touch buttons: whether `use` does anything here. */
  get usable() {
    return (
      !this.arcade.play &&
      !this.trips.jump &&
      !this.me.dead &&
      (this.replay ||
        this.hero.blocks > 0 ||
        (!!this.hud.hint && !this.hud.hint.startsWith('fossil')))
    );
  }

  /** What there is to throw right now. */
  get inHand() {
    const { tool } = this.tools;
    return tool && this.tools.aims ? this.game.art[items[tool].art] : undefined;
  }

  /** Works out what `use` would do here, and does it. */
  reach() {
    const { me } = this;
    const { pressed } = this.controls;
    this.hud.hint = '';
    this.replay = false;
    const use = pressed.has('use');
    const read = pressed.has('read');
    const near = (tame: boolean) =>
      this.friends.pets.find(
        (pet) =>
          pet.tame === tame &&
          !pet.light &&
          Math.abs(pet.x - me.x) < 14 &&
          Math.abs(pet.y - me.y) < 10
      );
    const wild = near(false);
    if (wild) {
      this.hud.hint = `pet the ${wild.kind}`;
      if (use) this.friends.pet(wild);
      return;
    }
    // The launch pad is a step higher than the grass around it.
    if (Math.abs(me.y + this.voyage.padAt(me.x) - GROUND) < 4) {
      const at = me.x - this.cave.ex;
      if (at > camp.shop && at < camp.shop + 116) {
        this.hud.hint = 'shop';
        if (use) this.stall.shop();
        return;
      }
      if (
        this.save.merged &&
        Math.abs(at - camp.pad) < 66 &&
        !this.voyage.ride.landing
      ) {
        this.hud.hint = 'climb aboard';
        if (use) this.voyage.board(true);
        return;
      }
      if (Math.abs(at - camp.mail) < 16 || Math.abs(at - camp.trophies) < 34) {
        const mail = at > 0;
        this.hud.hint = mail ? 'write to me' : 'hackathon wins';
        if (use) this.logbook.read(mail ? 'contact' : 'wins');
        return;
      }
    }
    if (
      !this.combat.fight &&
      this.machines.some(
        (m) => Math.abs(me.x - m.pad) < 10 && Math.abs(me.y - m.y) < 6
      )
    ) {
      this.hud.hint = 'teleport';
      if (use) this.events.map();
      if (use || this.hero.blocks === 0) return;
    }
    const shrine = this.trips.shrines.find(
      ({ x, y }) => Math.abs(me.x - x) < 10 && Math.abs(me.y - y) < 6
    );
    if (shrine) {
      const { kind } = shrine;
      this.hud.hint = shrine.out
        ? 'go back'
        : isLair(kind)
          ? gates[kind].hint
          : hallNames[kind];
      if (use && shrine.out) this.trips.leave();
      else if (use) this.trips.visit(shrine.kind);
      if (use || this.hero.blocks === 0) return;
    }
    const { remains } = this.combat;
    if (remains && Math.abs(me.x - remains.x) < 44) {
      if (remains.t < SETTLED || remains.going) return;
      this.hud.hint = 'fight it again';
      if (use) this.combat.provoke();
      if (use || this.hero.blocks === 0) return;
    }
    if (this.game.place?.bay) {
      const { ride } = this.voyage;
      const { behind } = this.trips;
      if (Math.abs(me.x - behind.x) < 24) {
        this.hud.hint = 'go back';
        const { x, y } = this.machines.find(
          ({ region }) => region.id === 'core'
        ) as Machine;
        if (use) this.trips.pass(behind.x, { x, y });
      } else if (Math.abs(me.x - ride.x) < 70 && me.y > behind.y - 6) {
        this.hud.hint = 'climb aboard';
        if (use) this.voyage.board();
      }
      return;
    }
    const shown = this.exhibit();
    if (shown) {
      this.hud.hint = 'read more';
      this.replay = !!this.arcade.gameOf(shown.id);
      if (read || (use && (this.controls.touch || !this.replay)))
        this.logbook.read(shown.id);
      else if (use) this.show(shown);
      return;
    }
    const machine = this.machines.find(
      (m) => Math.abs(me.x - m.x) < 66 && Math.abs(me.y - m.y) < 40
    );
    if (machine) {
      const { id } = machine.region;
      if (id === 'core') {
        if (this.save.merged) this.hud.hint = 'go through';
        if (this.hud.hint && use)
          return this.trips.pass(machine.x, this.trips.behind);
      } else {
        this.replay = true;
        if (this.save.run.includes(id)) this.hud.hint = 'read more';
        // On a touch screen a tap plays, and the button reads.
        if (this.hud.hint && (read || (use && this.controls.touch)))
          return this.logbook.read(id);
        if (use) return this.crank(machine);
      }
      if ((this.hud.hint || this.replay) && this.hero.blocks === 0) return;
    }
    const friend = near(true);
    if (friend && this.hero.blocks === 0 && friend.idle > 30) {
      this.hud.hint = `pet the ${friend.kind}`;
      if (use) this.friends.pet(friend);
      return;
    }
    if (use && this.hero.blocks > 0) this.tools.lay();
  }

  drawProp(prop: Prop, x: number, y: number, t: number, lights: Light[]) {
    const { pen } = this;
    const { art } = this.game;
    const px = prop.x - x;
    const py = prop.y - y;
    const bob = Math.sin(t * 2.4 + prop.x) * 1.5;
    if (prop.kind === 'lamp') {
      // Hangs from whatever is above it.
      let top = prop.y - T;
      while (top > prop.y - 90 && !isSolid(this.cave.tile(prop.x, top)))
        top -= T;
      pen.rect(
        px,
        Math.floor(top / T) * T + T - y,
        1,
        py - 8 - (Math.floor(top / T) * T + T - y),
        '#17111f'
      );
      pen.sprite(art.lantern, px, py);
      lights.push({
        x: prop.x,
        y: prop.y - 5,
        r: 95,
        color: rgb(prop.region.glow),
        power: 0.75,
      });
    } else if (prop.kind === 'commit') {
      if (!prop.done) pen.sprite(art.commit, px, py - 4 + bob);
    } else if (prop.kind === 'chest')
      pen.sprite(prop.done ? art.chestOpen : art.chest, px, py);
    else if (prop.kind === 'fossil')
      pen.sprite(art.fossil, px, py - 2, { alpha: 0.75 });
    else {
      const [light, mid, dark] = prop.region.platform;
      pen.box(px - 9, py - 5, 18, 5, mid, inks.k, light, dark);
      pen.box(px - 6, py - 9, 12, 4, mid, inks.k, light, dark);
      if (prop.done) return;
      pen.sprite(
        prop.kind === 'trophy'
          ? art.trophy
          : art[items[prop.what as Fixture].art],
        px,
        py - 12 + bob
      );
      lights.push({
        x: prop.x,
        y: prop.y - 14,
        r: 56,
        color: [255, 220, 140],
        power: 0.7,
      });
      if (Math.floor(t * 4) % 3 === 0)
        pen.rect(
          px + 8 * Math.sin(t * 9),
          py - 18 + 6 * Math.cos(t * 7),
          1,
          1,
          '#ffffff'
        );
    }
  }

  drawMachines({ x, y, t, lights, seen, lost }: Frame) {
    const { pen, me } = this;
    for (const m of this.machines) {
      if (seen(m.pad, m.y) && !lost(m.pad, m.y))
        this.trips.drawPad(m, x, y, t, lights);
      if (!seen(m.x, m.y - 60, 130)) continue;
      const broken = this.voyage.smashed.get(m);
      if (broken) {
        this.voyage.drawSmashed(m, broken, x, y, t);
        continue;
      }
      const jolt = m.since < 0.4 && !this.calm ? Math.sin(m.since * 60) : 0;
      this.arcade.yielding(this.arcade.gone(m.x, m.y, 0), () =>
        pen.at(m.x - x + jolt, m.y - y, () =>
          drawMachine(pen, m.region.id, {
            t,
            run: m.since,
            count: m.count,
            beat: t / BEAT,
            dx: me.x - m.x,
            dy: me.y - m.y + 60,
          })
        )
      );
      lights.push({
        x: m.x,
        y: m.y - 62,
        r: 150,
        color: rgb(m.region.glow),
        power: m.since < 8 ? 0.85 : 0.6,
      });
    }
  }

  drawExhibits({ x, y, t, lights, seen, lost }: Frame) {
    const { pen, me } = this;
    for (const kind of Object.keys(exhibits) as HallKind[])
      for (const e of exhibits[kind]) {
        if (!seen(e.x, e.y - 60, e.w / 2 + 30) || lost(e.x, e.y - 40)) continue;
        const near =
          Math.abs(me.x - e.x) < e.w / 2 && Math.abs(me.y - e.y) < 40;
        this.arcade.yielding(this.arcade.gone(e.x, e.y, e.w / 2), () =>
          drawExhibit(pen, kind, e, e.x - x, e.y - y, t, near, me.x - e.x)
        );
        lights.push({
          x: e.x,
          y: e.y - 62,
          r: e.w * 0.62 + (near ? 26 : 0),
          color: rgb(hallColors[kind][2]),
          power: near ? 0.7 : 0.5,
        });
      }
  }

  drawProps({ x, y, t, lights, seen, lost }: Frame) {
    for (const prop of this.props)
      if (seen(prop.x, prop.y) && !lost(prop.x, prop.y)) {
        const here = this.arcade.shows(prop.x, prop.y);
        if (!here) continue;
        this.pen.g.globalAlpha = here;
        this.drawProp(prop, x, y, t, lights);
        this.pen.g.globalAlpha = 1;
      }
  }

  tick() {
    for (const machine of this.machines) {
      machine.since += 1 / 60;
      if (machine.cooldown <= 0) continue;
      machine.cooldown--;
      // Heard from close by, and not over a game.
      const { me } = this;
      if (
        !this.arcade.play &&
        Math.abs(me.x - machine.x) < 210 &&
        Math.abs(me.y - machine.y) < 130
      )
        hum(this.sound, machine.region.id, 360 - machine.cooldown);
    }
  }
}
