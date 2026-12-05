// The two strengths of a hostile species, from the ring of its camp (Phase 9 part D).
import {
  CREATURE_LEASH_SLACK,
  SNARL_AGGRO_RADIUS_1,
  SNARL_AGGRO_RADIUS_2,
  SNARL_CHASE_SPEED_1,
  SNARL_CHASE_SPEED_2,
  SNARL_COOLDOWN_MS_1,
  SNARL_COOLDOWN_MS_2,
  SNARL_DAMAGE_1,
  SNARL_DAMAGE_2,
  SNARL_HEALTH_1,
  SNARL_HEALTH_2,
  SNARL_LEASH,
  SNARL_SCALE_2,
  SNARL_STRIKE_DY,
  SNARL_WINDUP_MS_1,
  SNARL_WINDUP_MS_2,
} from '../game/config';

/** 1 in ring 1, 2 in ring 2 and beyond. Animals have tier 1 and nothing reads it. */
export type Tier = 1 | 2;

export interface TierStats {
  health: number;
  /** Blocks per second while chasing. */
  chaseSpeed: number;
  /** Horizontal blocks to notice a player. */
  aggroRadius: number;
  windupMs: number;
  damage: number;
  cooldownMs: number;
  /** Box and drawing scale. */
  scale: number;
  /** The slam strikes when the feet heights differ by at most this (blocks). */
  strikeDy: number;
  /** The lunge (Phase 9 part E, the Cragkeeper), or null for a species without one. */
  lunge: LungeStats | null;
}

/** The lunge's values of one tier (Phase 9 part E, `src/guards/`). */
export interface LungeStats {
  telegraphMs: number;
  damage: number;
  dazedMs: number;
}

/** The feel values of 6.2 per tier. */
export const TIER_STATS: Readonly<Record<Tier, TierStats>> = {
  1: {
    health: SNARL_HEALTH_1,
    chaseSpeed: SNARL_CHASE_SPEED_1,
    aggroRadius: SNARL_AGGRO_RADIUS_1,
    windupMs: SNARL_WINDUP_MS_1,
    damage: SNARL_DAMAGE_1,
    cooldownMs: SNARL_COOLDOWN_MS_1,
    scale: 1,
    strikeDy: SNARL_STRIKE_DY,
    lunge: null,
  },
  2: {
    health: SNARL_HEALTH_2,
    chaseSpeed: SNARL_CHASE_SPEED_2,
    aggroRadius: SNARL_AGGRO_RADIUS_2,
    windupMs: SNARL_WINDUP_MS_2,
    damage: SNARL_DAMAGE_2,
    cooldownMs: SNARL_COOLDOWN_MS_2,
    scale: SNARL_SCALE_2,
    strikeDy: SNARL_STRIKE_DY,
    lunge: null,
  },
};

/** The tier of a camp in a ring: 1 for ring 1 (and ring 0, test camps), 2 beyond. */
export function tierOf(ring: number): Tier {
  return ring >= 2 ? 2 : 1;
}

/** The stats of a tier; anything but 2 reads as tier 1. */
export function tierStats(tier: number): TierStats {
  return TIER_STATS[tier === 2 ? 2 : 1];
}

/** A tier from untrusted input (test API, scenarios): 2 or else 1. */
export function toTier(value: unknown): Tier {
  return value === 2 ? 2 : 1;
}

/**
 * No hostile creature can notice a player farther than this from every hostile camp
 * centre: it wanders at most `SNARL_LEASH + CREATURE_LEASH_SLACK` from its centre before it
 * notices anyone, and notices within the largest aggro radius.
 */
export const HOSTILE_ZONE =
  SNARL_LEASH + CREATURE_LEASH_SLACK + Math.max(SNARL_AGGRO_RADIUS_1, SNARL_AGGRO_RADIUS_2);
