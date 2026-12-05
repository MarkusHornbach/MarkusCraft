// The goal bot's fight checks shared by its slow tests (Phase 9D1 AC8.1, AC8.2).
import { SAFE_RADIUS } from '../game/config';
import { HOSTILE_ZONE } from '../enemies/tiers';
import type { BotRun } from './Bot';
import { GUARD_CHAPTER } from './Bot';

/** The chapter whose tasks are fights; before it no hostile creature may reach the bot. */
export const FIGHT_CHAPTER = 7;

/**
 * What a complete run must show of the enemies: chapters 1–5 inside `SAFE_RADIUS −
 * HOSTILE_ZONE`, no aggro and no creature damage in chapters 1–6, chapter 7 fought and the
 * heartwood block crafted. Returns the failures (empty: passed).
 */
export function fightFailures(run: BotRun): string[] {
  const failures: string[] = [];
  if (run.maxSpawnDistance > SAFE_RADIUS - HOSTILE_ZONE) {
    failures.push(
      `max spawn distance ${run.maxSpawnDistance.toFixed(1)} beyond the safe radius minus the zone`,
    );
  }
  for (const c of run.enemies.chapters) {
    if (c.chapter < FIGHT_CHAPTER && (c.aggro > 0 || c.damage > 0)) {
      failures.push(`chapter ${c.chapter}: ${c.aggro} aggro, ${c.damage} damage`);
    }
  }
  const kills = run.enemies.tasks.reduce((n, t) => n + t.kills, 0);
  if (kills < 3) failures.push(`only ${kills} Snarlstumps defeated`);
  if (!run.recipesCrafted.includes(25)) failures.push('no heartwood block crafted');
  return failures;
}

/**
 * What a complete run on generator 4 must show of the guards (Phase 9E1 AC9.1, AC9.2): no
 * guard aggro and no step into a guarded shaft before chapter 8, a Cragkeeper defeated and
 * the iron sword (recipe 27) crafted. Returns the failures (empty: passed).
 */
export function guardFailures(run: BotRun): string[] {
  const failures: string[] = [];
  for (const c of run.enemies.chapters) {
    if (c.chapter < GUARD_CHAPTER && (c.guardAggro > 0 || c.guardStands > 0)) {
      failures.push(`chapter ${c.chapter}: ${c.guardAggro} guard aggro, ${c.guardStands} stands`);
    }
  }
  if (!run.tasks.some((t) => t.id === 30)) failures.push('no Cragkeeper defeated');
  if (!run.recipesCrafted.includes(27)) failures.push('no iron sword crafted');
  return failures;
}
