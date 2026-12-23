// The goal bot on generator 3 (Phase 8 part B2a AC3.5): a file of its own, so it runs beside
// the generator 2 run instead of after it.
import { describe, expect, it } from 'vitest';
import { TASKS } from '../progress/tables';
import { NEEDS_LOOT_WORLD } from '../progress/view';
import { Block } from '../world/blocks';
import { runBot } from './Bot';
import { fightFailures } from './fightChecks';
import { BOT_MIN_HEALTH } from '../game/config';

describe('goal bot on generator 3', () => {
  it('Phase 8B2a AC3.5 finishes the book on generator 3 (seed 1337 balanced/few)', () => {
    const run = runBot(1337, { version: 3, options: { terrain: 'balanced', trees: 'few' } });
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
    expect(run.darkBreaks.filter((d) => d.task > 11)).toEqual([]);
    expect(run.radarUnlocked).toBe(true);
    for (const check of run.radar) expect(check.radar).toEqual(check.bruteForce);
    // Phase 8B2b AC5.3: at the start of task 16 the radar's nearest shaft and cave equal a
    // brute-force search of `placesIn` over the far radius; the shaft's top is a frame log.
    expect(run.places.map((c) => [c.task, c.kind])).toEqual([
      [16, 'shaft'],
      [16, 'cave'],
    ]);
    for (const check of run.places) {
      expect(check.bruteForce, check.kind).not.toBeNull();
      expect(check.radar, check.kind).toEqual(check.bruteForce);
    }
    expect([Block.PLANKS, Block.LOG]).toContain(run.places[0].block);
    expect(run.places[1].block).toBe(Block.AIR);
  });
});
