/* What can be found or bought, and what each of it is good for. */
import type { SpriteName } from '../art/sprites.ts';
import type { Fixture } from '../world/types.ts';

interface Item {
  name: string;
  /** What it does, in a few words. */
  does: string;
  art: SpriteName;
}

export const items: Record<Fixture, Item> = {
  lamp: { name: 'Lantern', does: 'See further, map more', art: 'lantern' },
  bot: { name: 'Helper', does: 'Fetches commits, zaps bugs', art: 'bot' },
  limiter: { name: 'Rate limiter', does: 'Slows creatures', art: 'limiter' },
  paint: { name: 'Paint', does: 'Sticks as a foothold', art: 'paint' },
  shield: { name: 'Guard', does: 'Takes a hit for you', art: 'shield' },
  heart: { name: 'Heart', does: 'One more, for good', art: 'heart' },
  drill: { name: 'Drill', does: 'Digs two deep at once', art: 'drill' },
  dash: { name: 'Dash', does: 'Run again in the air', art: 'dash' },
  jets: {
    name: 'Rocket boots',
    does: 'Hold jump in the air to fly',
    art: 'jets',
  },
  boomerang: {
    name: 'git revert',
    does: 'Comes back, hits twice',
    art: 'boomerang',
  },
  blaster: { name: 'Pinger', does: 'Quick shots from afar', art: 'blaster' },
  bombs: { name: 'rm -rf', does: 'Big bang, digs a hole', art: 'bomb' },
};

/** What is used with the throw key, one at a time. */
export const tools = ['boomerang', 'blaster', 'paint', 'bombs'] as const;
export type Tool = (typeof tools)[number];
export const isTool = (item: Fixture): item is Tool =>
  tools.some((tool) => tool === item);
/** Ticks until it can be used again. */
export const pause: Record<Tool, number> = {
  boomerang: 30,
  blaster: 15,
  paint: 18,
  bombs: 80,
};

/** For sale, from cheap to dear. */
export const wares: readonly { item: Fixture; price: number }[] = [
  { item: 'boomerang', price: 10 },
  { item: 'heart', price: 15 },
  { item: 'lamp', price: 30 },
  { item: 'blaster', price: 40 },
  { item: 'drill', price: 45 },
  { item: 'paint', price: 60 },
  { item: 'bombs', price: 75 },
];

/** For each of the wares, whether it is still on the shelf. */
export const goodsLeft = (save: { items: readonly string[] }) =>
  wares.map(({ item }) => !save.items.includes(item));
