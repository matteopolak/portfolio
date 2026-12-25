/* What he knows of the cave, and the map of it. */
import type { Ring } from '../bosses/boss.ts';
import { SETTLED } from './combat.ts';
import { loadExtras, extras } from '../games/extras.ts';
import { drawChart } from '../world/chart.ts';
import { placeAt, isRoom, MAP_W, SKY, type Place } from '../world/generate.ts';
import { T } from '../engine/pix.ts';
import { MH, MW, pack, type Room } from '../state.ts';
import { GROUND } from '../world/measures.ts';
import { System } from './system.ts';

export class Atlas extends System {
  /** The last room there was a banner for, and when it was left. */
  private left?: { place: Place; at: number };
  core!: Place;
  known = new Uint8Array(0);

  /** The room he is in, and how many metres down; a tile is one. */
  get where() {
    const { place } = this.game;
    const { me } = this;
    return {
      name: place ? this.cave.region(place.id).name : '',
      deep: Math.max(0, Math.round((me.y - GROUND) / T)),
    };
  }

  /** How many rows of tiles the map shows: down to just under the last room. */
  private get mapRows() {
    return this.core.y + this.core.h + 4 - (SKY - 6);
  }

  /** Every room, and where the hero is, as shares of the map. */
  map() {
    const high = this.mapRows * T;
    const top = GROUND - 6 * T;
    const wide = MAP_W * T;
    return {
      ratio: wide / high,
      rooms: this.cave.world.places.filter(isRoom).map((place): Room => ({
        id: place.id,
        name: this.cave.region(place.id).name,
        x: (place.x * T) / wide,
        y: (place.y * T - top) / high,
        w: (place.w * T) / wide,
        h: (place.h * T) / high,
        seen: this.save.seen.includes(place.id),
        run:
          place.id === 'core'
            ? this.save.merged
            : this.save.run.includes(place.id),
        here: this.game.place === place,
      })),
      hall: this.game.place?.hall,
      home: this.cave.ex / wide,
      ground: (GROUND - top) / high,
      x: this.me.x / wide,
      y: (this.me.y - 8 - top) / high,
    };
  }

  /** Paints the whole cave: what is known in colour, the rest dimmed. */
  drawMap(canvas: HTMLCanvasElement) {
    drawChart(canvas, {
      world: this.cave.world,
      rows: this.mapRows,
      known: (x, y) => {
        const i = (y >> 1) * MW + (x >> 1);
        return ((this.known[i >> 3] >> (i & 7)) & 1) === 1;
      },
      seen: (id) => this.save.seen.includes(id),
      region: (id) => this.cave.region(id),
      machines: this.hands.machines,
      tile: T,
    });
  }

  /** Uncovers the cave around the hero. */
  look() {
    const cx = Math.floor(this.me.x / T / 2);
    const cy = Math.floor((this.me.y - 8) / T / 2);
    let fresh = false;
    const [wide, high] = this.hero.has('lamp') ? [11, 8] : [6, 4];
    for (let dy = -high; dy <= high; dy++)
      for (let dx = -wide; dx <= wide; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if ((dx / wide) ** 2 + (dy / high) ** 2 > 1.1) continue;
        if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        const i = y * MW + x;
        if ((this.known[i >> 3] >> (i & 7)) & 1) continue;
        this.known[i >> 3] |= 1 << (i & 7);
        fresh = true;
      }
    if (fresh) this.save.known = pack(this.known);
  }

  enter(place?: Place) {
    const beaten = place?.lair && this.save.beaten.includes(place.lair);
    const guarded =
      place && (place.lair || (place.id === 'core' && !this.save.merged));
    // Whoever lives there is not here yet: asks again with the next tick.
    if (guarded && !extras.bosses) return void loadExtras();
    if (this.game.place) this.left = { place: this.game.place, at: this.ticks };
    this.game.place = place;
    this.combat.fight = this.combat.remains = undefined;
    if (!place) return;
    const ring = {
      left: (place.x + (place.lair ? 3 : 1)) * T,
      right: (place.x + place.w - (place.lair ? 3 : 1)) * T,
      top: (place.floor - 12) * T,
      floor: place.floor * T,
    };
    if (place.lair && beaten)
      // It stays beaten, until he asks for it.
      this.combat.remains = {
        lair: place.lair,
        x: place.machine * T,
        y: ring.floor,
        t: SETTLED,
        going: 0,
        again: () => this.challenge(place, ring),
      };
    else if (guarded) this.challenge(place, ring);
    if (place.lair) return;
    // Only stepped out for a moment.
    if (this.left?.place === place && this.ticks - this.left.at < 900) return;
    const region = this.cave.region(place.id);
    if (!this.combat.fight)
      this.hud.banner = {
        id: place.hall ? undefined : region.id,
        title: region.name,
        line:
          place.den && !this.tools.tool
            ? `${region.line}. The shop sells weapons for it`
            : region.line,
        cloth: region.cloth,
        t: 0,
      };
    if (!this.combat.fight) this.sound.banner();
    if (place.hall || place.bay) return;
    if (!this.save.seen.includes(region.id)) {
      this.save.seen.push(region.id);
      this.litter.earn(2);
    }
  }

  /** Whoever lives here comes out, and brings its name along itself. */
  private challenge(place: Place, ring: Ring) {
    const { combat } = this;
    combat.remains = undefined;
    combat.fight = extras.bosses?.makeBoss(place.lair ?? 'core', ring);
    combat.fight?.wake();
    this.hud.banner = undefined;
    this.sound.roar();
  }

  tick() {
    const { me } = this;
    if (this.voyage.riding) return;
    const place = placeAt(this.cave.world, me.x / T, me.y / T - 0.5);
    if (place !== this.game.place && !this.trips.away) this.enter(place);
    if (this.ticks % 12 === 0) this.look();
  }
}
