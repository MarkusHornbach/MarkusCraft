// Health: damage causes, the fall table, damage, death and regeneration. Pure (plan 6.3).
import {
  DEATH_OVERLAY_MS,
  FALL_DAMAGE_PER_BLOCK,
  FALL_FREE_BLOCKS,
  HEALTH_MAX,
  REGEN_DELAY_MS,
  REGEN_INTERVAL_MS,
  RESPAWN_PROTECTION_MS,
} from '../game/config';
import type { PlayerRecord } from '../actions/playerRecord';
import type { Vitals } from './vitals';

/**
 * Why a player was hurt. Append-only: the strings travel in actions and messages, so a
 * cause is never renamed or reused (9D adds `'creature'`).
 */
export type DamageCause = 'fall' | 'drown' | 'void' | 'creature';
/** Append-only (Phase 9 part D added `creature`: a hostile creature's slam). */
export const DAMAGE_CAUSES: readonly DamageCause[] = ['fall', 'drown', 'void', 'creature'];

export function isDamageCause(value: unknown): value is DamageCause {
  return typeof value === 'string' && (DAMAGE_CAUSES as readonly string[]).includes(value);
}

/** One hit: what caused it and how many points it takes. */
export interface Damage {
  cause: DamageCause;
  amount: number;
}

export interface DamageOutcome {
  record: PlayerRecord;
  vitals: Vitals;
  /** The cause when this hit killed the player (the record is already full again). */
  died: DamageCause | null;
}

/** Points a drop of `blocks` (highest point of the fall to the landing) takes. */
export function fallDamage(blocks: number): number {
  // The epsilon keeps a drop measured as 4.9999999 from rounding a block away.
  return Math.max(0, Math.floor(blocks - FALL_FREE_BLOCKS + 1e-6)) * FALL_DAMAGE_PER_BLOCK;
}

/** The record with another health; a change of the record ends a break in progress. */
function withHealth(record: PlayerRecord, health: number): PlayerRecord {
  return { ...record, health, breaking: null };
}

/**
 * Applies one hit: the one function every damage source uses (falls and drowning today,
 * a creature's hit in 9D). Never mutates its inputs. Inside the respawn protection, or
 * with nothing to take, returns the same objects. At 0 the player dies: the record is
 * back at `HEALTH_MAX` in the same step and the protection covers overlay and respawn.
 */
export function applyDamage(
  record: PlayerRecord,
  vitals: Vitals,
  damage: Damage,
  nowMs: number,
  regenIntervalMs: number = REGEN_INTERVAL_MS,
): DamageOutcome {
  if (damage.amount <= 0 || nowMs < vitals.protectedUntilMs) {
    return { record, vitals, died: null };
  }
  const health = record.health - damage.amount;
  if (health <= 0) {
    return {
      record: withHealth(record, HEALTH_MAX),
      vitals: {
        ...vitals,
        lastDamageMs: nowMs,
        protectedUntilMs: nowMs + DEATH_OVERLAY_MS + RESPAWN_PROTECTION_MS,
        regenDueMs: null,
      },
      died: damage.cause,
    };
  }
  return {
    record: withHealth(record, health),
    vitals: {
      ...vitals,
      lastDamageMs: nowMs,
      protectedUntilMs: vitals.protectedUntilMs,
      regenDueMs: nowMs + REGEN_DELAY_MS + regenIntervalMs,
    },
    died: null,
  };
}

export interface Regenerated {
  record: PlayerRecord;
  vitals: Vitals;
}

/**
 * One point per `REGEN_INTERVAL_MS` once `REGEN_DELAY_MS` has passed since the last hit,
 * up to `HEALTH_MAX`: the first point comes at delay + interval. Returns the same objects
 * when nothing changes, so a full player costs one comparison.
 */
export function regenerate(
  record: PlayerRecord,
  vitals: Vitals,
  nowMs: number,
  regenIntervalMs: number = REGEN_INTERVAL_MS,
): Regenerated {
  if (record.health >= HEALTH_MAX) return { record, vitals };
  const due = vitals.regenDueMs;
  if (due === null) {
    // Loaded or joined below full: the timer starts now, as if hit long ago.
    return { record, vitals: { ...vitals, regenDueMs: nowMs + regenIntervalMs } };
  }
  if (nowMs < due) return { record, vitals };
  const points = 1 + Math.floor((nowMs - due) / regenIntervalMs);
  const health = Math.min(HEALTH_MAX, record.health + points);
  return {
    // Regeneration changes only the health: a break in progress goes on.
    record: { ...record, health },
    vitals: { ...vitals, regenDueMs: due + points * regenIntervalMs },
  };
}

/**
 * Gives back `points` of health, up to `HEALTH_MAX` (eating, Phase 9 part C). Changes only
 * the health: a break in progress and the regeneration timer go on. Never mutates.
 */
export function heal(record: PlayerRecord, points: number): PlayerRecord {
  const health = Math.min(HEALTH_MAX, record.health + Math.max(0, Math.floor(points)));
  return health === record.health ? record : { ...record, health };
}

const DEATH_TEXTS: Record<DamageCause, string> = {
  fall: 'fell too far',
  drown: 'ran out of air',
  void: 'fell out of the world',
  creature: 'lost a fight',
};

/** The death overlay's line: "You fell too far". */
export function deathText(cause: DamageCause): string {
  return `You ${DEATH_TEXTS[cause]}`;
}

/** The room notice: "Anna fell too far"; a cause of a newer build gives "Anna died". */
export function roomDeathText(name: string, cause: string): string {
  return isDamageCause(cause) ? `${name} ${DEATH_TEXTS[cause]}` : `${name} died`;
}
