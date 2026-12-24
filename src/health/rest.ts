// Resting at a campfire (Camp 1b): the pure rules of night, danger and moving away.
import { REST_MOVE_SLACK, REST_SAFE_MS } from '../game/config';
import type { Vitals } from './vitals';

/** Whether a time of day (a fraction of a cycle) is night: [0.5, 1). */
export function isNight(time: number): boolean {
  return time >= 0.5 && time < 1;
}

/**
 * Whether a player is in danger and may not rest: hurt within `REST_SAFE_MS`, or a hostile
 * creature targets it (`targeted`).
 */
export function inDanger(vitals: Vitals, nowMs: number, targeted: boolean): boolean {
  return targeted || nowMs - vitals.lastDamageMs < REST_SAFE_MS;
}

/** Where a player rested: feet position. */
export interface RestSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Whether `now` is farther than `REST_MOVE_SLACK` from the spot the rest began at. */
export function movedAway(spot: RestSpot, now: RestSpot): boolean {
  const dx = now.x - spot.x;
  const dy = now.y - spot.y;
  const dz = now.z - spot.z;
  return dx * dx + dy * dy + dz * dz > REST_MOVE_SLACK * REST_MOVE_SLACK;
}

/**
 * What a `rest` decided: it only bound the point (day), started a rest, or was refused: an enemy
 * is near, or (Story 3 H3) a Murkling could stand near the fire, or (H4) the home's bowl is cold.
 */
export type RestOutcome = 'day' | 'resting' | 'danger' | 'dark' | 'cold';

/**
 * Story 3 H13: what a story's fire knows of the dark round it: no place for a Murkling (`false`),
 * a place that wants a torch and on how many of the eight sides there are such, or one it cannot
 * name yet (`true`).
 */
export type DarkNear = boolean | DarkPlace;
export interface DarkPlace {
  readonly at: readonly [x: number, y: number, z: number];
  readonly sides: number;
}

/** The eight sides of the compass, clockwise; codes of `sleep.dark.<side>.<steps>.<sides>`. */
export const SIDES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type Side = (typeof SIDES)[number];

/** Where a dark place lies, seen from a fire: the side, and the distance in whole steps. */
export interface DarkSpot {
  readonly side: Side;
  readonly steps: number;
  /** Sides with a dark place, this one counted. */
  readonly sides: number;
}

/** The side of a column, seen from the fire. */
export function sideOf(dx: number, dz: number): Side {
  // North is -z, east is +x.
  const turn = Math.round(Math.atan2(dx, -dz) / (Math.PI / 4));
  return SIDES[(turn + 8) % 8];
}

export function darkSpot(dx: number, dz: number, sides: number): DarkSpot {
  return { side: sideOf(dx, dz), steps: Math.max(2, Math.round(Math.hypot(dx, dz))), sides };
}

/**
 * The outcomes that start no rest: a guest's screen learns them (`result.rest`); `day` since
 * Story 3 H13, whose fires say that it is too early.
 */
export type RestRefusal = Exclude<RestOutcome, 'resting'>;

export function isRefusal(rest: unknown): rest is RestRefusal {
  return rest === 'day' || rest === 'danger' || rest === 'dark' || rest === 'cold';
}

/**
 * What the use of a campfire with a story's fuel in the hand did (Trial 1c): a piece burned, or
 * none because the player is at full health, a fed fire still heals, or an enemy is after it.
 */
export type FireOutcome = 'fed' | 'full' | 'burning' | 'danger';
