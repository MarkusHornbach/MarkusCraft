// The attack (Phase 9 part C): damage of the held item, what a hunted species drops, the hit rules.
import {
  ATTACK_COOLDOWN_MS,
  ATTACK_COOLDOWN_SLACK_MS,
  HIT_DAMAGE_HAND,
  HIT_DAMAGE_TOOL,
  REACH,
  REACH_TOLERANCE,
} from '../game/config';
import type { ItemStack } from '../actions/playerRecord';
import { SpeciesId } from '../creatures/species';
import { Item, getItemDef } from '../items/items';

/** The damage of a hit with the held item (null: the empty hand). */
export function damageOf(item: number | null): number {
  if (item === null) return HIT_DAMAGE_HAND;
  const def = getItemDef(item);
  if (def?.weapon) return def.weapon.damage;
  if (def?.tool) return HIT_DAMAGE_TOOL;
  return HIT_DAMAGE_HAND;
}

/**
 * What a hunted creature puts into the hunter's inventory, by species id, in order (a
 * hostile species: its tier 1). A source of items like `NATURAL_BLOCKS` for the static
 * check and the bot.
 */
export const HUNT_DROPS: ReadonlyMap<number, readonly ItemStack[]> = new Map([
  [
    SpeciesId.TUFTHOP,
    [
      { item: Item.RAW_MEAT, count: 1 },
      { item: Item.TUFT, count: 4 },
    ],
  ],
  [
    SpeciesId.BRAMBLEBUCK,
    [
      { item: Item.RAW_MEAT, count: 3 },
      { item: Item.ANTLER, count: 1 },
    ],
  ],
  [SpeciesId.SNARLSTUMP, [{ item: Item.HEARTWOOD, count: 1 }]],
  // Phase 9 part E: the Cragkeeper's salve moss.
  [SpeciesId.CRAGKEEPER, [{ item: Item.SALVE_MOSS, count: 1 }]],
]);

/** The drops of a tier-2 creature where they differ from `HUNT_DROPS` (Phase 9 part D). */
const TIER_2_DROPS: ReadonlyMap<number, readonly ItemStack[]> = new Map([
  [SpeciesId.SNARLSTUMP, [{ item: Item.HEARTWOOD, count: 2 }]],
  [SpeciesId.CRAGKEEPER, [{ item: Item.SALVE_MOSS, count: 2 }]],
]);

/** The drops of a species at a tier (none for an unknown one; animals have tier 1). */
export function huntDropsOf(species: number, tier = 1): readonly ItemStack[] {
  if (tier === 2) {
    const strong = TIER_2_DROPS.get(species);
    if (strong) return strong;
  }
  return HUNT_DROPS.get(species) ?? [];
}

/** A creature's box: its feet at the bottom centre. */
export interface CreatureBox {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
}

/** Distance from a point to a creature's box (0 inside it). */
export function distanceToBox(ex: number, ey: number, ez: number, box: CreatureBox): number {
  const h = box.width / 2;
  const dx = Math.max(box.x - h - ex, 0, ex - (box.x + h));
  const dy = Math.max(box.y - ey, 0, ey - (box.y + box.height));
  const dz = Math.max(box.z - h - ez, 0, ez - (box.z + h));
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** The farthest an eye may be from a creature's box for a hit to count. */
export const HIT_REACH = REACH + REACH_TOLERANCE;

/**
 * The session's rules for a hit at `nowMs` from an eye: within reach of the box, and not
 * closer to the last hit than the cooldown minus the slack (`lastHitMs` null: none yet).
 */
export function checkHit(
  eye: { x: number; y: number; z: number },
  box: CreatureBox,
  lastHitMs: number | null,
  nowMs: number,
): 'reach' | 'early' | null {
  if (distanceToBox(eye.x, eye.y, eye.z, box) > HIT_REACH) return 'reach';
  return tooEarly(lastHitMs, nowMs) ? 'early' : null;
}

/** Whether a hit at `nowMs` comes before the cooldown minus the slack has passed. */
export function tooEarly(lastHitMs: number | null, nowMs: number): boolean {
  return lastHitMs !== null && nowMs - lastHitMs < ATTACK_COOLDOWN_MS - ATTACK_COOLDOWN_SLACK_MS;
}

/** What the action layer reads of a creature. */
export interface CreatureView {
  species: number;
  x: number;
  y: number;
  z: number;
  health: number;
  dying: boolean;
  /** Phase 9 part D: a hostile creature's tier (its drops); absent: 1. */
  tier?: number;
}

/**
 * Read access to the creatures of the acting player's world (`ActionContext.creatures`).
 * `within` (9C2, a room's host) says whether any recent position of the creature lies
 * within `limit` of the eye; without it the current position decides.
 */
export interface CreatureReader {
  get(id: number): CreatureView | null;
  within?(id: number, eye: { x: number; y: number; z: number }, limit: number): boolean;
}
