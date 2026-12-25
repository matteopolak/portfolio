/* The animals that go along. */
import { drawHelper } from '../art/helper.ts';
import { APART } from '../cast/actors.ts';
import {
  drawPet,
  float,
  floatPet,
  helmet,
  stepPet,
  stroke,
  type Pet,
  Trail,
} from '../cast/pets.ts';
import { T } from '../engine/pix.ts';
import { ease } from '../engine/parts.ts';
import { friends, GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

const voices = {
  dog: 'bark',
  cat: 'meow',
  duck: 'quack',
  rabbit: 'squeak',
} as const;

export class Friends extends System {
  pets: Pet[] = [];
  /** Where he went: his friends go the same way. */
  private readonly track = new Trail();
  /** The helper; `turn` goes from -1, looking left, to 1, by `spin` a tick. */
  bot = { x: 0, y: 0, vx: 0, vy: 0, turn: 1, spin: 0, suit: 0 };

  /** Up in space, and until he is back on the ground. */
  get floating() {
    return ['drift', 'fall'].includes(this.voyage.ride.phase);
  }
  /** They come after him on rockets of their own. */
  private fly() {
    const { hero, phase, t } = this.voyage.ride;
    let n = 0;
    const { bot } = this;
    const starts = phase === 'drift' && t <= 1;
    // From below, where they came from.
    const start = (it: { x: number; y: number; vx: number; vy: number }) =>
      Object.assign(it, {
        x: hero.x + (n % 2 ? 1 : -1) * (30 + n * 14),
        y: hero.y + this.h * 0.7 + n * 24,
        vx: 0,
        vy: -4,
      });
    for (const pet of this.pets) {
      if (!pet.tame) continue;
      if (starts) start(pet);
      floatPet(pet, hero, n++);
    }
    if (starts) start(bot);
    float(bot, hero, 4, this.ticks);
    bot.suit = Math.min(1, bot.suit + 0.04);
  }
  /** Down again: each lands where it is, and takes its helmet off. */
  land() {
    this.track.clear();
    for (const pet of this.pets)
      if (pet.tame)
        Object.assign(pet, { vx: 0, vy: 1, y: Math.min(pet.y, GROUND) });
  }

  /** His friends are around him at once, next to each other on his floor. */
  gather() {
    const { me } = this;
    this.track.clear();
    let n = 0;
    for (const pet of this.pets) {
      if (!pet.tame) continue;
      const off = [-20, 20, -38, 38][n++ % 4];
      const all = [0.25, 0.5, 0.75, 1].every(
        (u) => this.cave.below(me.x + off * u, me.y) === me.y
      );
      Object.assign(pet, {
        x: me.x + (all ? off : off / 5),
        y: me.y,
        facing: -Math.sign(off),
        light: 0,
        next: -1,
        climb: false,
        air: false,
      });
    }
  }

  /** How much of his friends is there: they go along when he teleports. */
  get company() {
    const { jump } = this.trips;
    if (!jump || jump.stays) return 1;
    return ease(Math.abs(jump.t - APART) / (APART * 0.7));
  }

  stepPets() {
    const { me } = this;
    if (this.floating) return this.fly();
    this.bot.suit = Math.max(0, this.bot.suit - 0.02);
    if (this.trips.jump || this.arcade.play?.inside) return;
    // Nobody can keep up with the big drill: they wait.
    if (this.voyage.riding) {
      for (const pet of this.pets) if (pet.air) pet.air = pet.climb = false;
      return;
    }
    if (!this.arcade.play && !me.dead) {
      const how = me.climbing
        ? 'climb'
        : me.on || me.air === 0
          ? 'walk'
          : 'air';
      this.track.add(me.x, me.y, how, me.on, this.cave.below(me.x, me.y));
    }
    let n = 0;
    for (const pet of this.pets) {
      if (!pet.tame && Math.abs(pet.x - me.x) + Math.abs(pet.y - me.y) > 600)
        continue;
      // The cat goes for whatever is small and near.
      const prey =
        pet.kind === 'cat' && pet.tame && pet.work === 0
          ? this.combat.foes.find(
              (f) =>
                !f.dead &&
                f.kind !== 'fly' &&
                Math.abs(f.x - me.x) < 110 &&
                Math.abs(f.y - pet.y) < 20
            )
          : undefined;
      if (prey && Math.abs(prey.x - pet.x) < 12) {
        this.combat.beat(prey, pet.facing);
        Object.assign(pet, { work: 150, vy: -3, joy: 40 });
      }
      stepPet(pet, {
        me,
        trail: this.track,
        n: pet.tame ? n++ : 0,
        gravity: this.cave.regionAt(pet.x / T, pet.y / T - 0.5).gravity ?? 1,
        solid: this.cave.ground.solid,
        floor: this.cave.ground.floor,
        prey,
      });
      // The dog digs something up now and then.
      if (pet.kind !== 'dog' || !pet.tame || pet.work || pet.idle < 60)
        continue;
      Object.assign(pet, { work: 1500, joy: 60, idle: 0 });
      this.litter.burst(pet.x, pet.y, 10, ['#8a5a34', '#5c3823'], 2);
      this.litter.drop(pet.x, pet.y - 6, 2);
      this.sound.dig('grass');
    }
  }

  pet(pet: Pet) {
    const { me, save } = this;
    if (pet.x !== me.x) me.facing = Math.sign(pet.x - me.x);
    this.sound[voices[pet.kind]]();
    if (!stroke(pet)) return;
    save.pets.push(pet.kind);
    this.hud.say(friends[pet.kind]);
    this.sound.heart();
    this.events.save(save);
  }

  draw({ x, y, seen, lost }: Frame) {
    const { pen } = this;
    for (const pet of this.pets)
      if (seen(pet.x, pet.y) && !lost(pet.x, pet.y)) {
        const here = this.arcade.shows(pet.x, pet.y);
        if (!here) continue;
        pen.g.globalAlpha = here;
        const size = pet.tame ? this.company : 1;
        // On the launch pad, not in it.
        const top = GROUND - this.voyage.padAt(pet.x);
        const feet = pet.y > GROUND + 1 ? pet.y : Math.min(pet.y, top);
        if (size === 1) drawPet(pen, pet, pet.x - x, feet - y);
        else if (size > 0.03)
          pen.at(pet.x - x, feet - y, () => {
            pen.g.scale(size, size);
            drawPet(pen, pet, 0, 0);
          });
        pen.g.globalAlpha = 1;
      }
  }

  /** The helper that flies along. */
  drawHelper({ x, y, t, seen }: Frame) {
    const { pen } = this;
    if (
      this.hero.has('bot') &&
      !this.trips.waiting &&
      (!this.voyage.riding || this.floating) &&
      seen(this.bot.x, this.bot.y)
    ) {
      const { suit } = this.bot;
      drawHelper(pen, this.bot, this.bot.x - x, this.bot.y - y, t);
      if (!suit) return;
      pen.g.save();
      pen.g.globalAlpha = Math.min(1, suit * 3);
      helmet(pen, this.bot.x - x, this.bot.y - y - 1 - (1 - suit) * 26, 10);
      pen.g.restore();
    }
  }

  tick() {
    this.stepPets();
  }
}
