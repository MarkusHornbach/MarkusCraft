// The one sleep at home that ends at midnight (Story 3 H4): its values and when it is due. Pure.
import type { CreatureGround } from '../creatures/ground';
import {
  MIDNIGHT_AWAKE,
  MIDNIGHT_GRACE_MS,
  MIDNIGHT_LAST,
  MIDNIGHT_ON,
  MIDNIGHT_TIME,
  REST_MORNING_TIME,
} from '../game/config';

/** What balancing turns; tests and `scripts/homeRun.ts` hand their own. */
export interface MidnightValues {
  readonly on: boolean;
  readonly graceMs: number;
  readonly awake: number;
}

export const MIDNIGHT: MidnightValues = {
  on: MIDNIGHT_ON,
  graceMs: MIDNIGHT_GRACE_MS,
  awake: MIDNIGHT_AWAKE,
};

/** What the Murklings round the home are held to after that waking (`CreatureSim.setMidnight`). */
export interface MidnightHold {
  /** The home: dark areas that touch it are held. */
  readonly home: CreatureGround;
  /** The first moments: nobody hunts, none is near a player. */
  readonly calm: boolean;
  /** Creatures awake at most. */
  readonly awake: number;
}

/**
 * How a rest at a home fire ends that began at `time` of a night while midnight is still to
 * come: `midnight`: at `until` (the clock never goes back); `late`: in the morning, but the
 * night does not count and midnight waits for the next one.
 */
export function restUntil(time: number): { readonly kind: 'midnight' | 'late'; until: number } {
  if (time >= MIDNIGHT_LAST) return { kind: 'late', until: REST_MORNING_TIME };
  return { kind: 'midnight', until: Math.max(time, MIDNIGHT_TIME) };
}
