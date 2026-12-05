// Hostile camps as danger zones (Map 1b, plan 6.12): how far around a Snarlstump camp its
// creatures can notice the player, worked out from the camp's tier like the sim does.
import { SNARL_LEASH } from '../../game/config';
import { ringOf } from '../../creatures/species';
import { tierOf, tierStats } from '../../enemies/tiers';

/** A danger zone's radius: the tier's aggro radius plus the wander leash (18 / 20). */
export function dangerRadius(tier: number): number {
  return tierStats(tier).aggroRadius + SNARL_LEASH;
}

/**
 * The danger radius of a hostile camp at (dx, dz) from the feet cell, with the spawn cell at
 * (spawnDx, spawnDz) from it: its ring (from the spawn) gives its tier, as `CampPlanner` does.
 */
export function zoneRadiusAt(dx: number, dz: number, spawnDx: number, spawnDz: number): number {
  return dangerRadius(tierOf(ringOf(Math.hypot(dx - spawnDx, dz - spawnDz))));
}
