/*
 * The machine of every room, by region. It is drawn every frame with its bottom
 * middle at (0, 0) and may use about 200 by 130 pixels.
 */
import * as last from './machines-more.ts';
import * as more from './machines-projects.ts';
import { axum, basket, owl, quasi, shopify, wary } from './machines.ts';
import type { Pen } from '../engine/pix.ts';
import type { MachineState } from '../world/types.ts';

const machines: Record<string, (pen: Pen, state: MachineState) => void> = {
  // The eval line: answers roll past a judge that stamps them.
  'mai-swe': more.judge,
  // A crafting table that puts a pickaxe together.
  minecraft: more.minecraft,
  'shopify-swe': shopify,
  // A timetable that shuffles its courses until nothing overlaps.
  uoplan: more.uoplan,
  // A hoop between two speakers, with the karaoke on its backboard.
  bronify: more.bronify,
  // The broker: one queue in, every subscriber gets a copy. Mail rides inside
  // the pipes, and only ever starts or ends behind a box or the hub.
  'solace-swe': more.solace,
  owl: owl,
  wary: wary,
  // The canvas gets closer to the painting with every pass.
  splat: more.splat,
  // A camera over a pizza that calls out the ingredients.
  grill: more.grill,
  'axum-codec': axum,
  // A slot machine for hashes: it wins on leading zeros.
  miner: more.miner,
  // The same cube as wires, then faces, then lit.
  ira: more.ira,
  basket: basket,
  // Endless logs printed out; errors get picked and filed.
  'ciena-swe': last.ciena,
  // A pot of recipes: the ones nearest to your taste float up.
  crave: more.crave,
  quasi: quasi,
  // A lander with a seismograph; hitting it starts a quake.
  moonqwake: last.moonqwake,
  // A sequencer: the bar sweeps over the tiles and they light up.
  noteboard: last.noteboard,
  // The renderer: numbers in, a card out of the slot.
  statpixel: last.statpixel,
  // The sequence itself, carved in rising and falling pillars.
  baerscript: last.baerscript,
  // A flap board that spells a word and says if it is free.
  'name-index': last.nameIndex,
  // The jukebox: bubbles, a spinning record and a queue.
  jukebox: last.jukebox,
  // The model: price goes in, a dotted line comes out.
  'stock-predict': last.stock,
  // The way out, once the conflict is resolved.
  core: last.core,
};

/** One that has not run yet, and nobody is near. */
const still: MachineState = { t: 0, run: 1e6, count: 1, beat: 0, dx: 0, dy: 0 };

export const drawMachine = (
  pen: Pen,
  id: string,
  state: Partial<MachineState> = {}
) => machines[id]?.(pen, { ...still, ...state });
