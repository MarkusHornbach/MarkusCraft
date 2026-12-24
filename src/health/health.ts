// Health: damage causes, the fall table, damage, death and regeneration. Pure (plan 6.3).
import {
  DEATH_OVERLAY_MS,
  FALL_DAMAGE_PER_BLOCK,
  FALL_FREE_BLOCKS,
  REGEN_DELAY_MS,
  REGEN_INTERVAL_MS,
  RESPAWN_PROTECTION_MS,
} from '../game/config';
import type { PlayerRecord } from '../actions/playerRecord';
import { withoutFood } from '../hunting/foodLimit';
import type { FireRules, StoryRules } from '../story/rules';
import { healthAt, noteHealth, wakingHealth } from './deathCost';
import { maxHealthOf } from './maxHealth';
import { type FedFire, type Vitals, withoutFire } from './vitals';
import { type HelpFn, type HelpText, type Shown, tHelp } from '../text/text';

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

/** Story 3 H6: the creature that struck, as a death remembers it. */
export interface Attacker {
  readonly species: number;
  /** The dark area of its pack; null for every other creature. */
  readonly area: string | null;
  /** Its camp holds a closed ground and one of it has fallen. */
  readonly closedFallen: boolean;
}

/** One hit: what caused it and how many points it takes. */
export interface Damage {
  cause: DamageCause;
  amount: number;
  by?: Attacker;
}

export interface DamageOutcome {
  record: PlayerRecord;
  vitals: Vitals;
  /** The cause when this hit killed the player (the record is already at its waking health). */
  died: DamageCause | null;
  /** Trial 1c: this death took food the player carried (`rules.death`). */
  foodLost?: true;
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
 * full again in the same step and the protection covers overlay and respawn. With a story's
 * `rules.death` it is not full but at `wakingHealth`, without any food, and its history starts
 * anew there. A hit ends a fed fire.
 */
export function applyDamage(
  record: PlayerRecord,
  vitals: Vitals,
  damage: Damage,
  nowMs: number,
  rules?: StoryRules,
): DamageOutcome {
  if (damage.amount <= 0 || nowMs < vitals.protectedUntilMs) {
    return { record, vitals, died: null };
  }
  const health = record.health - damage.amount;
  const calm = withoutFire(noteHealth(vitals, record.health, nowMs, rules));
  if (health <= 0) {
    const max = maxHealthOf(record, rules);
    const cost = rules?.death;
    const slots = cost ? withoutFood(record.slots) : record.slots;
    const waking = cost
      ? wakingHealth(max, healthAt(calm, nowMs - cost.historyMs, record.health), cost)
      : max;
    return {
      record: withHealth(slots === record.slots ? record : { ...record, slots }, waking),
      ...(slots === record.slots ? {} : { foodLost: true as const }),
      vitals: {
        ...calm,
        ...(cost ? { past: [{ atMs: nowMs, health: waking }] } : {}),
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
      ...calm,
      lastDamageMs: nowMs,
      protectedUntilMs: vitals.protectedUntilMs,
      regenDueMs: nowMs + REGEN_DELAY_MS + regenInterval(rules),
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
 * up to full health (`maxHealthOf`): the first point comes at delay + interval. Returns the
 * same objects when nothing changes, so a full player costs one comparison. While a fed fire
 * burns (Trial 1c) its points come instead, evenly over the rule's time.
 */
export function regenerate(
  record: PlayerRecord,
  vitals: Vitals,
  nowMs: number,
  rules?: StoryRules,
): Regenerated {
  const max = maxHealthOf(record, rules);
  if (record.health >= max) return { record, vitals: withoutFire(vitals) };
  if (vitals.fed && rules?.fire) return burn(record, vitals, vitals.fed, nowMs, rules.fire, max);
  const regenIntervalMs = regenInterval(rules);
  const due = vitals.regenDueMs;
  if (due === null) {
    // Loaded or joined below full: the timer starts now, as if hit long ago.
    return { record, vitals: { ...vitals, regenDueMs: nowMs + regenIntervalMs } };
  }
  if (nowMs < due) return { record, vitals };
  const points = 1 + Math.floor((nowMs - due) / regenIntervalMs);
  const health = Math.min(max, record.health + points);
  return {
    // Regeneration changes only the health: a break in progress goes on.
    record: { ...record, health },
    vitals: { ...vitals, regenDueMs: due + points * regenIntervalMs },
  };
}

function regenInterval(rules: StoryRules | undefined): number {
  return rules?.regenIntervalMs ?? REGEN_INTERVAL_MS;
}

/** A fed fire at `nowMs`: the points due since the last call; over with the last of them. */
function burn(
  record: PlayerRecord,
  vitals: Vitals,
  fed: FedFire,
  nowMs: number,
  rules: FireRules,
  max: number,
): Regenerated {
  const share = Math.min(1, (nowMs - fed.startMs) / rules.healMs);
  const due = Math.floor(share * fed.points + 1e-9);
  if (due <= fed.given) return { record, vitals };
  return {
    record: { ...record, health: Math.min(max, record.health + due - fed.given) },
    vitals: due >= fed.points ? withoutFire(vitals) : { ...vitals, fed: { ...fed, given: due } },
  };
}

/** Trial 1c: the vitals of a player whose fire was fed now: healed to full over the rule's time. */
export function feedFire(
  record: PlayerRecord,
  vitals: Vitals,
  nowMs: number,
  rules: StoryRules,
): Vitals {
  const points = maxHealthOf(record, rules) - record.health;
  return { ...vitals, fed: { startMs: nowMs, points, given: 0 } };
}

/**
 * Gives back `points` of health, up to full health (eating, Phase 9 part C). Changes only
 * the health: a break in progress and the regeneration timer go on. Never mutates.
 */
export function heal(record: PlayerRecord, points: number, rules?: StoryRules): PlayerRecord {
  const health = Math.min(
    maxHealthOf(record, rules),
    record.health + Math.max(0, Math.floor(points)),
  );
  return health === record.health ? record : { ...record, health };
}

const DEATH_TEXTS: Record<DamageCause, HelpText> = {
  fall: { en: 'You fell too far', de: 'Du bist zu tief gefallen' },
  drown: { en: 'You ran out of air', de: 'Dir ist die Luft ausgegangen' },
  void: { en: 'You fell out of the world', de: 'Du bist aus der Welt gefallen' },
  creature: { en: 'You lost a fight', de: 'Du hast einen Kampf verloren' },
};
const ROOM_DEATH_TEXTS: Record<DamageCause | 'other', HelpFn<[name: string]>> = {
  fall: { en: (n) => `${n} fell too far`, de: (n) => `${n} ist zu tief gefallen` },
  drown: { en: (n) => `${n} ran out of air`, de: (n) => `${n} ist die Luft ausgegangen` },
  void: { en: (n) => `${n} fell out of the world`, de: (n) => `${n} ist aus der Welt gefallen` },
  creature: { en: (n) => `${n} lost a fight`, de: (n) => `${n} hat einen Kampf verloren` },
  other: { en: (n) => `${n} died`, de: (n) => `${n} ist gestorben` },
};

/** The death overlay's line: "You fell too far". */
export function deathText(cause: DamageCause): Shown {
  return tHelp(DEATH_TEXTS[cause]);
}

/** The room notice: "Anna fell too far"; a cause of a newer build gives "Anna died". */
export function roomDeathText(name: string, cause: string): Shown {
  return tHelp(ROOM_DEATH_TEXTS[isDamageCause(cause) ? cause : 'other'], name);
}
