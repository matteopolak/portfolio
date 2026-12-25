/* The shop, wherever he calls it. */
import { isTool, items, wares } from '../cast/items.ts';
import { Market } from '../cast/market.ts';
import { T } from '../engine/pix.ts';
import { type Action } from '../state.ts';
import type { Fixture } from '../world/types.ts';
import { still } from '../world/measures.ts';
import { System } from './system.ts';

/** Ticks that a notice hangs there. */
export const OFFER = 420;

export class Stall extends System {
  market?: Market;
  /** Something he can pay for now, and has not been told about. */
  offer?: { item: Fixture; t: number };
  /** Calls the shop, or sends it away. */
  shop() {
    if (this.voyage.riding || this.trips.door) return;
    const { me, market } = this;
    if (this.trips.waiting) return;
    if (market) return this.trade('read');
    if (this.trips.jump || this.arcade.play || this.logbook.book || me.dead)
      return;
    if (this.combat.fight) return this.hud.say('Not in a fight');
    this.controls.releaseAll();
    this.camera.tour = undefined;
    Object.assign(me, still, { vx: 0 });
    // Starts at the first thing he can pay for and does not have.
    const offered = this.offer?.item;
    this.offer = undefined;
    const pick = wares.findIndex(({ item }) =>
      offered ? item === offered : !this.hero.has(item)
    );
    this.market = new Market(Math.max(0, pick));
    this.sound.unfold();
  }

  /** Says once for everything that he can pay for it by now. */
  private stepOffer() {
    const { save } = this;
    if (this.offer && ++this.offer.t > OFFER) this.offer = undefined;
    if (
      this.offer ||
      this.ticks % 20 ||
      this.trips.waiting ||
      this.trips.jump ||
      this.trips.door ||
      this.voyage.riding ||
      this.arcade.play ||
      this.combat.fight ||
      this.logbook.book ||
      this.hud.banner ||
      this.me.dead
    )
      return;
    const fresh = wares.filter(
      ({ item, price }) =>
        save.commits >= price &&
        !this.hero.has(item) &&
        !save.told.includes(item)
    );
    const best = fresh.at(-1);
    if (!best) return;
    save.told.push(...fresh.map(({ item }) => item));
    this.offer = { item: best.item, t: 0 };
    this.sound.banner();
    this.events.save(save);
  }

  get shopping() {
    return !!this.market;
  }

  stepMarket(market: Market) {
    const { me } = this;
    if (!me.climbing) {
      // Comes down first, if he was in the air.
      me.vy = Math.min(4, me.vy + 0.27);
      const y = me.y + me.vy;
      if (
        this.cave.ground.floor(me.x, y) ||
        me.on ||
        this.cave.blocked(me.x, y)
      ) {
        me.vy = me.air = 0;
        me.y = me.on ? me.on.y : Math.floor((y + 0.01) / T) * T;
      } else me.y = y;
    }
    if (market.step()) this.market = undefined;
  }

  /** A key while the shop is there. */
  trade(action: Action) {
    const { market, save } = this;
    if (!market || market.leaving) return;
    if (
      action === 'left' ||
      action === 'right' ||
      action === 'up' ||
      action === 'down'
    ) {
      market.move(action);
      this.sound.press();
      return;
    }
    if (action === 'run' || action === 'dodge') return;
    if (action === 'read') {
      market.leaving = true;
      this.sound.fold();
      return;
    }
    if (!market.ready) return;
    const { item, price } = wares[market.pick];
    if (this.hero.has(item)) {
      if (isTool(item)) save.tool = item;
      this.sound.press();
      market.answer(true);
    } else if (save.commits < price) {
      this.sound.deny();
      market.answer(false);
    } else {
      save.commits -= price;
      this.take(item);
      market.answer(true);
    }
  }

  /** A click or a tap while the shop is there. */
  browse(x: number, y: number) {
    const { market } = this;
    if (!market?.ready) return;
    const at = market.under(
      x * this.game.screen.view.w,
      y * this.game.screen.view.h,
      this.game.screen.view.w,
      this.game.screen.view.h
    );
    if (at === undefined) return;
    if (at === 'leave') this.trade('read');
    else if (at === 'buy' || at === market.pick) this.trade('jump');
    else {
      market.pick = at;
      this.sound.press();
    }
  }

  take(item: Fixture) {
    this.save.items.push(item);
    if (item === 'heart') this.me.hp = this.hero.hearts;
    if (isTool(item)) this.save.tool = item;
    const { name, does } = items[item];
    const how =
      item === 'dash' && this.controls.touch
        ? 'the arrow button in the air'
        : does.toLowerCase();
    if (!this.market) this.hud.say(`${name}: ${how}`);
    this.sound.buy();
    this.litter.burst(
      this.me.x,
      this.me.y - 16,
      16,
      ['#ffc93d', '#fff4dc'],
      2.4
    );
    this.events.save(this.save);
  }

  /** `w` and `h` are how big the picture is. */
  draw(w: number, h: number) {
    this.market?.draw(this.pen, w, h, {
      owned: (item) => this.hero.has(item),
      inHand: this.tools.tool,
      commits: this.save.commits,
      keys: !this.controls.touch,
      pad: this.controls.pad,
    });
  }

  lead() {
    const { market } = this;
    if (market) this.stepMarket(market);
    else this.stepOffer();
    return !!market;
  }
}
