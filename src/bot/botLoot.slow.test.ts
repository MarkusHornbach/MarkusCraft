// The goal bot's loot run on generator 4 (Phase 8 part B3b AC6.2): both trips find a chest,
// the book completes, the light invariant holds.
import { describe, expect, it } from 'vitest';
import { TASKS } from '../progress/tables';
import { runBot } from './Bot';
import { fightFailures, guardFailures } from './fightChecks';
import { BOT_MIN_HEALTH } from '../game/config';

// Seed 1337 balanced has no rich chest within 192 blocks at the start of chapter 4 (its
// trip 2 finds none); flat has one 82 blocks away.
describe('goal bot loot run on generator 4', () => {
  it('Phase 8B3b AC6.2 finishes the book with --loot (seed 1337 flat/few: both trips find a chest)', () => {
    const run = runBot(
      1337,
      { version: 4, options: { terrain: 'flat', trees: 'few' } },
      { loot: true },
    );
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.stoppedAt).toBeNull();
    expect(run.tasks.map((t) => t.id).sort((a, b) => a - b)).toEqual(
      TASKS.map((t) => t.id).sort((a, b) => a - b),
    );
    expect(run.allUnlocked).toBe(true);
    expect(run.lightErrors).toBe(0);
    // Phase 9C1 AC6.2: chapter 6 is hunted (4 Tufthops, 2 Bramblebucks at least) and its
    // three recipes (spear, cooked meat, tuft block) are crafted.
    expect(run.hunting.kills).toBeGreaterThanOrEqual(6);
    expect(run.recipesCrafted).toEqual(expect.arrayContaining([22, 23, 24]));
    // Phase 9B1 AC6.1: the bot plays with health; it never dies and keeps at least 8 of 20.
    expect(run.health.died).toBeNull();
    expect(run.health.lowest).toBeGreaterThanOrEqual(BOT_MIN_HEALTH);
    // Phase 9D1 AC8.1, AC8.2: no enemy before chapter 7, then 3 fights and the block.
    expect(fightFailures(run)).toEqual([]);
    // Phase 9E1 AC9.1, AC9.2: no guard before chapter 8, then the Cragkeeper and the sword.
    expect(guardFailures(run)).toEqual([]);
    expect(run.trips.map((t) => t.label)).toEqual(['Loot trip 1', 'Loot trip 2']);
    for (const trip of run.trips) {
      expect(trip.distance, trip.label).not.toBeNull();
      expect(trip.items.length, trip.label).toBeGreaterThan(0);
    }
  });
});
