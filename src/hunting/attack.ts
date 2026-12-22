// The attack (Phase 9 part C): damage of the held item, what a hunted species drops, the hit rules.
import {
  ATTACK_COOLDOWN_SLACK_MS,
  MELEE_HAND,
  MELEE_REACH_TOLERANCE,
  MELEE_TOOL,
  type MeleeValues,
} from '../game/config';
import type { CreatureGround } from '../creatures/ground';
import type { StoryRules } from '../story/rules';
import type { ItemStack } from '../actions/playerRecord';
import { SpeciesId, speciesById } from '../creatures/species';
import { Item, getItemDef } from '../items/items';

/**
 * The melee values of the held item (Balance 1; null: the empty hand): a weapon's own,
 * `MELEE_TOOL` for any tool, else `MELEE_HAND`.
 */
export function meleeOf(item: number | null): MeleeValues {
  if (item === null) return MELEE_HAND;
  const def = getItemDef(item);
  if (def?.weapon) return def.weapon;
  if (def?.tool) return MELEE_TOOL;
  return MELEE_HAND;
}

/** The damage of a hit with the held item (null: the empty hand). */
export function damageOf(item: number | null): number {
  return meleeOf(item).damage;
}

/**
 * The damage of a hit with the held item on a species under a story's rules (Trial 1b): a tool
 * hits a hostile creature for `rules.toolDamage` where the story sets it.
 */
export function hitDamageOf(item: number | null, species: number, rules?: StoryRules): number {
  const melee = meleeOf(item);
  if (rules?.toolDamage === undefined || melee !== MELEE_TOOL) return melee.damage;
  return speciesById(species)?.hostile === true ? rules.toolDamage : melee.damage;
}

/** The farthest an eye may be from a creature's box for a hit with the item to count. */
export function hitLimitOf(item: number | null): number {
  return meleeOf(item).reach + MELEE_REACH_TOLERANCE;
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

/**
 * The session's rules for a hit at `nowMs` from an eye: within `limit` of the box (the
 * item's reach plus the tolerance, `hitLimitOf`), and not before the ready time of the
 * last hit minus the slack (`hitReadyMs`: `-Infinity` for none yet).
 */
export function checkHit(
  eye: { x: number; y: number; z: number },
  box: CreatureBox,
  limit: number,
  hitReadyMs: number,
  nowMs: number,
): 'reach' | 'early' | null {
  if (distanceToBox(eye.x, eye.y, eye.z, box) > limit) return 'reach';
  return tooEarly(hitReadyMs, nowMs) ? 'early' : null;
}

/** Whether a hit at `nowMs` comes before the ready time minus the slack. */
export function tooEarly(
  hitReadyMs: number,
  nowMs: number,
  slackMs: number = ATTACK_COOLDOWN_SLACK_MS,
): boolean {
  return nowMs < hitReadyMs - slackMs;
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
  /** Trial 1b: the closed ground it keeps to: feet outside it cannot hit it; absent: none. */
  ground?: CreatureGround | null;
  /** Trial 1b: how many times a kill gives the drops (`CreatureSim.dropsOf`); absent: once. */
  drops?: number;
  /** Trial 1d: whether a hit from these feet cannot count (a Murkling, from safe light). */
  shelters?(feet: { readonly x: number; readonly y: number; readonly z: number }): boolean;
}

/**
 * Read access to the creatures of the acting player's world (`ActionContext.creatures`).
 * `within` (9C2, a room's host) says whether any recent position of the creature lies
 * within `limit` of the eye; without it the current position decides.
 */
export interface CreatureReader {
  get(id: number): CreatureView | null;
  within?(id: number, eye: { x: number; y: number; z: number }, limit: number): boolean;
  /**
   * The slack of the cooldown for this reader's hits (Balance 1b: a room guest's,
   * `ROOM_HIT_SLACK_MS`); absent: `ATTACK_COOLDOWN_SLACK_MS`.
   */
  earlySlackMs?: number;
}
