// What a death costs in a story with `rules.death` (Trial 1c): the health at waking. Pure.
import type { DeathRules, StoryRules } from '../story/rules';
import type { HealthMark, Vitals } from './vitals';

/**
 * The health a player wakes with: half of `max` (rounded down) or `before`, its health
 * `historyMs` before it died, whichever is lower; never less than `minHealth`.
 */
export function wakingHealth(max: number, before: number, rules: DeathRules): number {
  return Math.max(rules.minHealth, Math.min(Math.floor(max / 2), before));
}

/**
 * The vitals with the player's health of now in their history, for `rules.death` only (else,
 * and while the health is as noted last, the same object). Marks older than `historyMs` go,
 * but the one that says what the health was then stays.
 */
export function noteHealth(
  vitals: Vitals,
  health: number,
  nowMs: number,
  rules?: StoryRules,
): Vitals {
  if (!rules?.death) return vitals;
  const past = vitals.past ?? [];
  if (past.length > 0 && past[past.length - 1].health === health) return vitals;
  const from = Math.max(0, markAt(past, nowMs - rules.death.historyMs));
  return { ...vitals, past: [...past.slice(from), { atMs: nowMs, health }] };
}

/** The index of the last mark at or before `atMs`, or −1. */
function markAt(past: readonly HealthMark[], atMs: number): number {
  for (let i = past.length - 1; i >= 0; i--) if (past[i].atMs <= atMs) return i;
  return -1;
}

/**
 * The health a player had at `atMs`; a history that began later answers with its first mark
 * (a world loaded, or a death, less than `historyMs` ago), an empty one with `fallback`.
 */
export function healthAt(vitals: Vitals, atMs: number, fallback: number): number {
  const past = vitals.past ?? [];
  if (past.length === 0) return fallback;
  return past[Math.max(0, markAt(past, atMs))].health;
}
