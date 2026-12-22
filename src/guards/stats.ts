// The Cragkeeper's fight values per tier (Phase 9 part E): the hostile brain reads them like the Snarlstump's.
import {
  CRAG_AGGRO_RADIUS,
  CRAG_CHASE_SPEED_1,
  CRAG_CHASE_SPEED_2,
  CRAG_COOLDOWN_MS_1,
  CRAG_COOLDOWN_MS_2,
  CRAG_DAZED_MS_1,
  CRAG_DAZED_MS_2,
  CRAG_HEALTH_1,
  CRAG_HEALTH_2,
  CRAG_LUNGE_DAMAGE_1,
  CRAG_LUNGE_DAMAGE_2,
  CRAG_SLAM_DAMAGE_1,
  CRAG_SLAM_DAMAGE_2,
  CRAG_STRIKE_DY,
  CRAG_TELEGRAPH_MS_1,
  CRAG_TELEGRAPH_MS_2,
  CRAG_WINDUP_MS_1,
  CRAG_WINDUP_MS_2,
  MURKLING_BITE,
  MURKLING_COOLDOWN_MS,
  MURKLING_FOLLOW,
  MURKLING_HEALTH,
  MURKLING_SPEED,
  MURKLING_STRIKE_DY,
  MURKLING_WINDUP_MS,
} from '../game/config';
import { SpeciesId, speciesById } from '../creatures/species';
import { type Tier, type TierStats, tierStats } from '../enemies/tiers';

/** Both tiers have the same size (scale 1); the tier picks the look. */
export const CRAG_STATS: Readonly<Record<Tier, TierStats>> = {
  1: {
    health: CRAG_HEALTH_1,
    chaseSpeed: CRAG_CHASE_SPEED_1,
    aggroRadius: CRAG_AGGRO_RADIUS,
    windupMs: CRAG_WINDUP_MS_1,
    damage: CRAG_SLAM_DAMAGE_1,
    cooldownMs: CRAG_COOLDOWN_MS_1,
    scale: 1,
    strikeDy: CRAG_STRIKE_DY,
    lunge: {
      telegraphMs: CRAG_TELEGRAPH_MS_1,
      damage: CRAG_LUNGE_DAMAGE_1,
      dazedMs: CRAG_DAZED_MS_1,
    },
  },
  2: {
    health: CRAG_HEALTH_2,
    chaseSpeed: CRAG_CHASE_SPEED_2,
    aggroRadius: CRAG_AGGRO_RADIUS,
    windupMs: CRAG_WINDUP_MS_2,
    damage: CRAG_SLAM_DAMAGE_2,
    cooldownMs: CRAG_COOLDOWN_MS_2,
    scale: 1,
    strikeDy: CRAG_STRIKE_DY,
    lunge: {
      telegraphMs: CRAG_TELEGRAPH_MS_2,
      damage: CRAG_LUNGE_DAMAGE_2,
      dazedMs: CRAG_DAZED_MS_2,
    },
  },
};

/** The Murkling's (Trial 1d): one strength; `DarkPack` moves it. */
export const MURKLING_STATS: TierStats = {
  health: MURKLING_HEALTH,
  chaseSpeed: MURKLING_SPEED,
  aggroRadius: MURKLING_FOLLOW,
  windupMs: MURKLING_WINDUP_MS,
  damage: MURKLING_BITE,
  cooldownMs: MURKLING_COOLDOWN_MS,
  scale: 1,
  strikeDy: MURKLING_STRIKE_DY,
  lunge: null,
};

/** The fight values of a hostile species at a tier (anything but 2 reads as tier 1). */
export function fightStats(species: number, tier: number): TierStats {
  if (species === SpeciesId.CRAGKEEPER) return CRAG_STATS[tier === 2 ? 2 : 1];
  if (species === SpeciesId.MURKLING) return MURKLING_STATS;
  return tierStats(tier);
}

/**
 * A creature's full health (Polish 3, the target frame): a hostile species' at its tier
 * (`initHostile` sets it), an animal's its species' health; 0 for an unknown species.
 */
export function maxHealthOf(species: number, tier: number): number {
  const s = speciesById(species);
  if (!s) return 0;
  if (s.hostile) return fightStats(species, tier).health;
  return s.health;
}
