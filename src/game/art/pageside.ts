/* Who lives on the pages around the game: animals that walk along a ledge, a
 * camp at the bottom, and the robot on the ladder beside a long text. */
import { drawPet, makePet, type Pet, type PetKind } from '../cast/pets.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { fire, tent } from './camp.ts';
import { drawDigging } from './digging.ts';
import { Doll } from './hero.ts';

/** Goes for a walk now and then, and sits down in between. */
class Stroller {
  readonly pet: Pet;
  private left = 0;
  private legs = 0;
  private turn = 0;
  constructor(kind: PetKind, x: number, y: number) {
    this.pet = makePet(kind, x, y, true);
    this.pet.idle = 120;
  }
  /** `from` and `to` are as far as it goes; `t` runs in seconds. */
  step(t: number, from: number, to: number) {
    const { pet } = this;
    const ticks = Math.min(6, Math.round((t - this.legs) * 60));
    this.legs = t;
    for (let i = 0; i < ticks; i++) {
      pet.t++;
      if (pet.joy > 0) pet.joy--;
      if (--this.left < 0) {
        const chance = hash(++this.turn, pet.kind.length, 7);
        this.left = 140 + chance * 420;
        pet.vx = this.turn % 2 ? (chance > 0.5 ? 0.55 : -0.55) : 0;
      }
      if (pet.x < from) pet.vx = Math.abs(pet.vx);
      if (pet.x > to) pet.vx = -Math.abs(pet.vx);
      pet.x += pet.vx;
      if (pet.vx) {
        pet.facing = Math.sign(pet.vx);
        pet.idle = 0;
      } else pet.idle++;
    }
  }
  love() {
    this.pet.joy = 80;
    this.pet.idle = 0;
  }
}

/** Moss and stones on top of a ledge, over what the page draws under it. */
function turf(p: Pen, y: number, w: number) {
  for (let x = 0; x < w; x += 2) {
    const high = hash(x, 3, 2);
    p.rect(x, y, 2, 2, high > 0.4 ? '#4f9a4a' : '#6fbf5a');
    p.rect(x, y, 2, 1, '#9be07a');
    if (high > 0.55) p.rect(x, y + 2, 2, high > 0.8 ? 2 : 1, '#37753c');
    if (hash(x, 9, 2) > 0.86) p.rect(x, y - 2, 1, 2, '#6fbf5a');
  }
}

/** One animal on a ledge. */
export const WALK_H = 30;
export function walker(kind: PetKind, start: number) {
  let who: Stroller | undefined;
  return {
    draw(p: Pen, t: number, w: number) {
      who ??= new Stroller(kind, Math.min(w - 20, w * start), WALK_H - 5);
      // In front of the rock at both ends.
      const side = Math.min(48, w * 0.2);
      who.step(t, side, w - side);
      turf(p, WALK_H - 5, w);
      drawPet(p, who.pet, who.pet.x, WALK_H - 5);
    },
    touch: () => who?.love(),
  };
}

/** The end of the page: a fire, and everybody around it. */
export const CAMP_H = 96;
export function campfire() {
  const doll = new Doll();
  let dog: Stroller | undefined;
  let cat: Stroller | undefined;
  return {
    draw(p: Pen, t: number, w: number) {
      const y = CAMP_H - 6;
      const mid = Math.round(w / 2);
      dog ??= new Stroller('dog', mid - 70, y);
      cat ??= new Stroller('cat', mid + 34, y);
      dog.step(t, Math.max(12, mid - 190), mid - 48);
      cat.step(t, mid + 26, mid + 52);
      // The light of the fire on the wall, in steps.
      const flicker = Math.sin(t * 9) * 1.5 + Math.sin(t * 5.3);
      const { g } = p;
      g.save();
      g.globalAlpha = 0.03;
      for (const r of [104, 95, 86, 77, 68, 59, 50, 41, 32])
        p.ellipse(mid, y - 8, r + flicker, r * 0.72 + flicker, '#ff9a4a');
      g.restore();
      if (w > 250) p.at(mid + 112, y, () => tent(p, t));
      turf(p, y, w);
      drawPet(p, dog.pet, dog.pet.x, y);
      drawPet(p, cat.pet, cat.pet.x, y);
      p.at(mid, y, () => fire(p, t));
      doll.step('stand', 0, t, 1.15 + Math.sin(t * 1.6) * 0.12);
      doll.draw(p, mid - 30, y, { blink: t % 3.7 < 0.13 });
    },
    touch(x: number, w: number) {
      (x < w / 2 ? dog : cat)?.love();
    },
  };
}

/** The robot on a ladder; `at` is how far down he is, in pixels of the art. */
export const CLIMB_W = 26;
export const CLIMB_H = 30;
export function climber(at: () => number) {
  const doll = new Doll();
  return (p: Pen, t: number) => {
    // His feet are a little above the end of the picture.
    doll.step('climb', at() - 4, t);
    doll.draw(p, CLIMB_W / 2, CLIMB_H - 4, { back: true });
  };
}

/** The drill, for as long as something loads. */
export { DIG_H, DIG_W } from './digging.ts';
export const digger = (share: () => number, still: boolean) => {
  let dug = 0;
  return (p: Pen, t: number) => {
    dug += (share() - dug) * 0.12;
    drawDigging(p, dug, t, still);
  };
};
