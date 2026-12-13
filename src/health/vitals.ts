// Vitals: the per-player health state that is never saved (last hit, protection, regeneration).

/**
 * Held next to a player's record by the session that applies actions (`LocalSession`, the
 * host). Immutable like the record: the health functions return new objects.
 */
export interface Vitals {
  /** Simulation time of the last damage taken; `-Infinity` for none since load or join. */
  readonly lastDamageMs: number;
  /** No damage before this time (a respawn's protection); `-Infinity` for none. */
  readonly protectedUntilMs: number;
  /**
   * When the next point of regeneration is due; null while no timer runs (a fresh player,
   * whose first `regenerate` below full health starts one).
   */
  readonly regenDueMs: number | null;
  /**
   * When the player may hit a creature again (Balance 1): the last accepted hit's time plus
   * the cooldown of the item that made it; `-Infinity` for none.
   */
  readonly hitReadyMs: number;
}

/** The vitals of a player that was just loaded or joined: no damage, no protection. */
export const FRESH_VITALS: Vitals = Object.freeze({
  lastDamageMs: -Infinity,
  protectedUntilMs: -Infinity,
  regenDueMs: null,
  hitReadyMs: -Infinity,
});

/**
 * The same vitals on another clock: every time moved by `deltaMs` (the host's clock and
 * a screen's simulation clock differ when a room opens or closes, 9B2).
 */
export function shiftVitals(vitals: Vitals, deltaMs: number): Vitals {
  return {
    lastDamageMs: vitals.lastDamageMs + deltaMs,
    protectedUntilMs: vitals.protectedUntilMs + deltaMs,
    regenDueMs: vitals.regenDueMs === null ? null : vitals.regenDueMs + deltaMs,
    hitReadyMs: vitals.hitReadyMs + deltaMs,
  };
}
