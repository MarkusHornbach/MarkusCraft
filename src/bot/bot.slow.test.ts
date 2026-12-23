// The goal bot finishes the book on seed 1337, balanced terrain, few trees (Phase 8 AC6.2).
import { describe, expect, it } from 'vitest';
import { SAFE_RADIUS, BOT_MIN_HEALTH } from '../game/config';
import { TASKS } from '../progress/tables';
import { NEEDS_LOOT_WORLD } from '../progress/view';
import { runBot } from './Bot';
import { fightFailures } from './fightChecks';

describe('goal bot (Phase 8 AC6.2)', () => {
  it('finishes the book on seed 1337 balanced/few with valid actions only', () => {
    const run = runBot(1337, { version: 2, options: { terrain: 'balanced', trees: 'few' } });
    expect(run.error).toBeNull();
    // Phase 9E1 AC9.3: a world without guard camps ends the book at task 30, which says why.
    expect(run.completed).toBe(false);
    expect(run.stoppedAt).toEqual({ task: 30, text: NEEDS_LOOT_WORLD.en });
    expect(run.tasks.map((t) => t.id).sort((a, b) => a - b)).toEqual(
      TASKS.filter((t) => t.id !== 30)
        .map((t) => t.id)
        .sort((a, b) => a - b),
    );
    expect(run.allUnlocked).toBe(true);
    expect(run.levelUps.map((l) => l.level)).toEqual([2, 3, 4, 5, 6, 7]);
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
    // Phase 9E1 AC9.2: no guard camp exists here, so none ever wakes for the bot.
    for (const c of run.enemies.chapters) expect([c.guardAggro, c.guardStands]).toEqual([0, 0]);
    expect(run.actions).toBeGreaterThan(100);
    // Fix Adventure 1 AC2.3: dark breaks are reported until the torch is unlocked (task 11),
    // never after it. How many there are before it is a report, not a failure.
    expect(run.darkBreaks.filter((d) => d.task > 11)).toEqual([]);
    // Phase 8B1 AC2.4: the radar is unlocked at the end; at the start of tasks 12 and 16
    // its nearest vein is the nearest ore block of a brute-force scan (same cell).
    expect(run.radarUnlocked).toBe(true);
    expect(run.radarAtMs).not.toBeNull();
    expect(run.radar.map((c) => [c.task, c.kind])).toEqual([
      [12, 'coal'],
      [16, 'iron'],
    ]);
    for (const check of run.radar) {
      expect(check.bruteForce).not.toBeNull();
      expect(check.radar).toEqual(check.bruteForce);
    }
    // Phase 9A1 AC8.2: the book is played inside the safe zone, with a margin of 16.
    expect(run.maxSpawnDistance).toBeGreaterThan(0);
    expect(run.maxSpawnDistance).toBeLessThanOrEqual(SAFE_RADIUS - 16);
  });
});
