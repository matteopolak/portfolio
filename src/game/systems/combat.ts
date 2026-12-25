/* Creatures, bosses, and everything that is shot or thrown at somebody. */
import { gates } from '../world/lairs.ts';
import type { Lair } from '../world/generate.ts';
import type { Game } from '../game.ts';
import type { Arena, Boss } from '../bosses/index.ts';
import { extras } from '../games/extras.ts';
import { drawShot, makeShot, stepShot, type Shot } from '../cast/shots.ts';
import { drawFoe, makeFoe, stepFoe, type Foe } from '../cast/foes.ts';
import { isSolid } from '../world/generate.ts';
import { rgb, T } from '../engine/pix.ts';
import { type Machine } from '../state.ts';
import { still, HALF, TALL, CAN_JUMP } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

/** What comes off a shot where it hits. */
const SPARKS: Partial<Record<Shot['look'], string[]>> = {
  drop: ['#4ac8e8', '#a8f0ff'],
  egg: ['#b8d86a', '#e8f8a8'],
  beam: ['#8fffe0', '#ffffff'],
  chevron: ['#5ec26a', '#e23d3d'],
  letter: ['#fff4dc'],
};

/** Ticks until everything of it lies still. */
export const SETTLED = 90;
/** Ticks from asking for more until it comes. */
const STIRS = 60;
interface Remains {
  lair: Lair;
  x: number;
  y: number;
  t: number;
  /** Counts up once he wants to fight it again. */
  going: number;
  again: () => void;
}

export class Combat extends System {
  foes: Foe[] = [];
  /** The big one he is up against. */
  fight?: Boss;
  shots: Shot[] = [];
  /** What is left of one that has been beaten. */
  remains?: Remains;

  /** Hits the big one, if it is there. True if something was hit at all. */
  wound(x: number, y: number, r: number, power: number) {
    const { fight } = this;
    if (!fight) return false;
    const hit = fight.hit(x, y, r, power, this.arena);
    if (hit === true) this.sound.stomp();
    else if (hit) this.sound.clink();
    if (hit)
      this.litter.burst(
        x,
        y,
        hit === true ? 7 : 3,
        hit === true ? ['#fff4dc', '#ffc93d'] : ['#d7dbe6'],
        2
      );
    return !!hit;
  }

  /** Knocks a shot back where it came from. */
  parry(shot: Shot) {
    const { me, fight } = this;
    const speed = Math.hypot(shot.vx, shot.vy) * 1.7 + 1.5;
    const to = fight
      ? { x: fight.x, y: fight.y - 24 }
      : { x: shot.x + me.dir[0] * 50, y: shot.y + me.dir[1] * 50 };
    const far = Math.hypot(to.x - shot.x, to.y - shot.y) || 1;
    Object.assign(shot, {
      mine: true,
      vx: ((to.x - shot.x) / far) * speed,
      vy: ((to.y - shot.y) / far) * speed,
      pull: 0,
      seek: 0,
      life: 90,
      then: undefined,
    });
    this.sound.clink();
    this.litter.burst(shot.x, shot.y, 8, ['#ffffff', '#8fffe0'], 2);
  }

  /** What a boss gets to work with. */
  private readonly arena: Arena = ((game: Game): Arena => ({
    get me() {
      return game.me;
    },
    get crowd() {
      return game.combat.foes.filter((f) => Math.abs(f.y - game.me.y) < 300)
        .length;
    },
    shoot: (shot) => void game.combat.shots.push(shot),
    spawn: (kind, look, x, y) => {
      const foe = makeFoe(kind, look, x, y, true);
      foe.hp = 1;
      game.combat.foes.push(foe);
    },
    burst: (x, y, n, colors, speed) =>
      game.litter.burst(x, y, n, colors, speed),
    shake: (ticks) => {
      if (!game.calm) game.camera.shake = Math.max(game.camera.shake, ticks);
    },
    heart: (x, y) =>
      void game.litter.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2,
        vy: -3,
        life: 1500,
        color: '#e23d3d',
        size: 5,
        value: 0,
        ghost: false,
        heals: true,
      }),
    sound: game.sound,
  }))(this.game);

  stepFight() {
    const { fight, me } = this;
    if (!fight || this.trips.jump) return;
    const { x } = fight;
    if (fight.step(this.arena) === 'beaten') return this.triumph(fight, x);
    if (me.dead) return;
    // From above, or right through it.
    if (fight.state === 'fight' && (me.vy > 0.6 || me.dive === 'dive')) {
      const { dive } = me;
      const hit = fight.hit(me.x, me.y - 4, 5, dive ? 2 : 1, this.arena);
      if (hit) {
        this.sound.stomp();
        this.litter.burst(me.x, me.y, 8, ['#fff4dc', '#ffc93d'], 2);
        Object.assign(me, { ...still, vy: -4.9, jumps: 1, spin: 0.01 });
        if (dive === 'dive') me.vx = -me.facing * 1.8;
        me.hurt = Math.max(me.hurt, 14);
        me.air = CAN_JUMP;
        return;
      }
    }
    if (me.roll > 4) return;
    const from = fight.touches(me.x, me.y);
    if (from !== undefined) this.hero.hurt(from, fight.force);
  }

  private triumph(fight: Boss, x: number) {
    const { me, save } = this;
    this.shots = [];
    for (const f of this.foes) if (Math.abs(f.y - me.y) < 300) f.dead = true;
    this.sound.win();
    if (extras.bosses && fight instanceof extras.bosses.Conflict) {
      save.merged = true;
      const machine = this.hands.machines.find(
        (m) => m.region.id === 'core'
      ) as Machine;
      machine.count = 1;
      machine.since = 0;
      save.run.push('core');
      this.litter.drop(x, fight.y - 20, 30, machine.region.output);
      this.hud.banner = {
        title: 'Merged',
        line: 'The door to main is open',
        cloth: ['#2e7d4f', '#fff4dc'],
        t: 0,
      };
    } else {
      const lair = this.game.place?.lair as string;
      const first = !save.beaten.includes(lair);
      if (first) save.beaten.push(lair);
      this.litter.drop(x, fight.y - 24, first ? 40 : 15);
      this.hud.banner = {
        title: 'Fixed',
        line: first
          ? `One more heart, for beating ${fight.name}`
          : `${fight.name} is gone again`,
        cloth: ['#2e7d4f', '#fff4dc'],
        t: 0,
      };
    }
    me.hp = this.hero.hearts;
    const { place } = this.game;
    this.fight = undefined;
    if (place?.lair) {
      this.atlas.enter(place);
      // Not lying there yet: it comes down now.
      const left = this.remains as Remains | undefined;
      if (left) Object.assign(left, { x, t: 0 });
    }
    this.events.save(save);
  }

  /** Everything in the air. */
  stepShots() {
    const { me } = this;
    const at = { x: me.x, y: me.y - 8 };
    for (const s of this.shots) {
      stepShot(s, at);
      const wall = isSolid(this.cave.tile(s.x, s.y));
      const floor =
        !wall && s.pull > 0 && s.vy > 0 && this.cave.ground.floor(s.x, s.y + 4);
      if (s.look === 'bomb') {
        if (wall || floor) {
          s.x -= s.vx;
          s.y -= s.vy;
          if (isSolid(this.cave.tile(s.x + s.vx, s.y))) s.vx *= -0.5;
          else s.vy *= -0.45;
          s.vx *= 0.8;
        }
        if (s.life <= 0) {
          this.cave.explode(s.x, s.y + 6);
          this.wound(s.x, s.y, 34, 4);
          for (const f of this.foes)
            if (Math.hypot(f.x - s.x, f.y - s.y) < 46)
              for (let i = 0; i < 3 && !f.dead; i++)
                this.beat(f, Math.sign(f.x - s.x) || 1);
        }
        continue;
      }
      if (s.look === 'boomerang') {
        if (s.t > 20 && Math.hypot(s.x - at.x, s.y - at.y) < 12) {
          s.life = 0;
          me.caught = 0;
          this.sound.clink();
        }
        // Off the wall, and straight back.
        if (wall && s.t < 17) {
          Object.assign(s, { t: 17, vx: -s.vx * 0.6, vy: -s.vy * 0.6 });
          s.hits.clear();
          this.sound.clink();
        }
      } else if (wall || floor) {
        s.life = 0;
        s.then?.(s.x, s.y);
        this.litter.burst(
          s.x,
          s.y,
          4,
          SPARKS[s.look] ?? ['#ffd890', '#e2503a'],
          1.4
        );
      }
      if (s.mine) {
        for (const f of this.foes) {
          if (f.dead || s.hits.has(f)) continue;
          if (
            Math.abs(f.x - s.x) > f.w / 2 + s.r + 2 ||
            Math.abs(f.y - f.h / 2 - s.y) > f.h / 2 + s.r + 2
          )
            continue;
          s.hits.add(f);
          this.beat(f, Math.sign(s.vx) || 1);
          if (s.look !== 'boomerang') s.life = 0;
        }
        const { fight } = this;
        if (fight && !s.hits.has(fight) && this.wound(s.x, s.y, s.r, s.power)) {
          s.hits.add(fight);
          if (s.look !== 'boomerang') s.life = 0;
        }
      } else if (
        !me.dead &&
        me.roll <= 4 &&
        Math.abs(s.x - me.x) < s.r + HALF - 1 &&
        s.y > me.y - TALL - s.r + 2 &&
        s.y < me.y + s.r - 2
      ) {
        s.life = 0;
        this.hero.hurt(s.x);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  beat(f: Foe, way: number) {
    f.flash = 8;
    f.vx = way * 2.4;
    f.vy = -2;
    f.fuse = 0;
    this.sound.stomp();
    if (--f.hp > 0) return;
    f.dead = true;
    this.litter.burst(f.x, f.y - 5, 12, ['#fff4dc', '#ffc93d', '#8d93a6'], 2);
    this.litter.drop(f.x, f.y - 5, 1);
  }

  stepFoes() {
    const { me } = this;
    const slow = this.hero.has('limiter');
    for (const f of this.foes) {
      const far = Math.abs(f.x - me.x) + Math.abs(f.y - me.y);
      if (f.dead || far > 700) continue;
      if (slow && far < 190 && this.ticks % 3) continue;
      if (
        f.look === 'ghost' &&
        Math.sign(f.x - me.x) === me.facing &&
        f.flash === 0
      )
        f.t++;
      else {
        const { gravity: pull = 1 } = this.cave.regionAt(
          f.x / T,
          f.y / T - 0.5
        );
        const gravity = 0.25 * pull;
        const act = stepFoe(f, this.cave.ground, me.x, me.y, gravity);
        if (act === 'burnt') {
          f.dead = true;
          this.cave.explode(f.x, f.y);
          continue;
        }
        if (act) this.spit(f);
      }
      if (
        me.dead ||
        Math.abs(f.x - me.x) > f.w / 2 + HALF ||
        f.y - f.h > me.y ||
        f.y < me.y - TALL
      )
        continue;
      if (me.roll > 0 || me.dive === 'dive') {
        if (f.flash) continue;
        this.beat(f, me.facing);
        if (me.dive) {
          Object.assign(me, { dive: '', vy: -4.2, jumps: 1, spin: 0.01 });
          me.vx = me.facing * 2;
        }
      } else if (me.vy > 0.3 && me.y < f.y - f.h * 0.35) {
        me.vy = this.controls.held.has('jump') ? -5 : -3.4;
        me.air = CAN_JUMP;
        this.beat(f, 0);
      } else if (f.look === 'fuse') continue;
      else if (f.tough) this.hero.hurt(f.x);
      else if (f.rest === 0) {
        // The ones up here only bump into him.
        f.rest = 40;
        f.facing = Math.sign(f.x - me.x) || 1;
        me.vx = -f.facing * 2.4;
        me.vy = Math.min(me.vy, -1.6);
        this.sound.bump();
      }
    }
    this.foes = this.foes.filter((f) => !f.dead);
  }

  /** What a creature from the deep throws. */
  private spit(f: Foe) {
    const y = f.y - f.h / 2;
    const far = Math.hypot(this.me.x - f.x, this.me.y - 8 - y) || 1;
    this.shots.push(
      makeShot({
        look: f.look === 'spam' ? 'letter' : 'ball',
        x: f.x,
        y,
        vx: ((this.me.x - f.x) / far) * 2.3,
        vy: ((this.me.y - 8 - y) / far) * 2.3,
        life: 170,
      })
    );
    this.sound.swing();
  }

  drawFoes({ x, y, seen }: Frame) {
    const { pen, art } = this;
    for (const f of this.foes)
      if (seen(f.x, f.y)) {
        const here = this.arcade.shows(f.x, f.y);
        if (!here) continue;
        pen.g.globalAlpha = here;
        drawFoe(pen, art, f, x, y);
        pen.g.globalAlpha = 1;
      }
  }

  /** Hits what is left of it until it has had enough. */
  provoke() {
    const { remains } = this;
    if (!remains || remains.going) return;
    remains.going = 1;
    this.sound.stomp();
  }

  private stepRemains(remains: Remains) {
    remains.t++;
    if (!remains.going) return;
    if (remains.going % 12 === 0) {
      this.litter.burst(remains.x, remains.y - 8, 8, ['#d7dbe6', '#8a7a78'], 2);
      this.sound.stomp();
      if (!this.calm) this.camera.shake = 5 + remains.going / 8;
    }
    if (++remains.going > STIRS) remains.again();
  }

  drawFight({ x, y, t, lights }: Frame) {
    const { pen } = this;
    const { remains } = this;
    if (remains) {
      const { lair } = remains;
      extras.bosses?.drawRemains(
        pen,
        lair,
        remains.x - x,
        remains.y - y,
        remains.t,
        remains.going / STIRS,
        t
      );
      lights.push({
        x: remains.x,
        y: remains.y - 14,
        r: 70,
        color: rgb(gates[lair].hue),
        power: 0.5,
      });
    }
    if (this.fight) {
      this.fight.draw(pen, x, y, t);
      for (const light of this.fight.lights())
        lights.push({ ...light, color: rgb(light.color), power: 0.7 });
    }
  }

  drawShots({ x, y, lights }: Frame) {
    const { pen } = this;
    for (const s of this.shots) {
      drawShot(pen, s, s.x - x, s.y - y);
      lights.push({
        x: s.x,
        y: s.y,
        r: 34,
        color: s.mine ? [160, 255, 230] : [255, 190, 130],
        power: 0.7,
      });
    }
  }

  tick() {
    if (this.stall.market) return;
    this.stepFoes();
    this.stepShots();
    this.stepFight();
    if (this.remains) this.stepRemains(this.remains);
  }
}
