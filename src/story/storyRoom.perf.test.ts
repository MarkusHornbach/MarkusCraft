// Story rooms a AC1.13: one room settle with four players, 64 triggers and 32 areas ≤ 0.2 ms
// (`npm run test:perf`, `story.room`).
import { describe, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { type StoryPlayer, StoryRunner } from '../actions/storyRunner';
import { EMPTY_PROGRESS } from '../progress/progress';
import { PROGRESS_TABLES } from '../progress/tables';
import { expectFasterThan } from '../testing/timing';
import { World } from '../world/World';
import { Block } from '../world/blocks';
import { AreaIndex, type Area } from './areas';
import { blockLookup } from './blockLookup';
import { type Condition, STORY_GENERATOR } from './conditions';
import type { Trigger } from './triggers';

describe('story room settle speed', () => {
  it('Story rooms AC1.13 four players, 64 triggers and 32 areas take at most 0.2 ms per settle', () => {
    const areas: Area[] = Array.from({ length: 32 }, (_, i) => ({
      id: `area-${i}`,
      boxes: [{ from: [i * 20, 60, 0], to: [i * 20 + 8, 80, 8] }],
    }));
    const index = new AreaIndex(areas);
    const triggers: Trigger[] = Array.from({ length: 64 }, (_, i) => {
      const inArea: Condition = { inArea: `area-${i % 32}` };
      // Every fourth trigger reads a block first, as in `storyStep.perf.test.ts`.
      const where: Condition =
        i % 4 === 0 ? { any: [{ blockAt: [i * 5, 60, 3], block: Block.STONE }, inArea] } : inArea;
      return {
        id: `t${i}`,
        when: { all: [where, { any: [{ flag: `f${i - 1}` }, { time: [0, 0.5] }] }] },
        set: [`f${i}`],
      };
    });
    const world = new World(1337, { version: 2, options: { terrain: 'flat', trees: 'few' } });
    for (let cx = 0; cx < 40; cx++) world.generate(cx, 0);
    const runner = new StoryRunner(
      {
        triggers,
        areas: index,
        tables: PROGRESS_TABLES,
        flags: [],
        gen: STORY_GENERATOR,
        spawn: { x: 0, z: 0 },
        time: 0,
      },
      { mode: () => 'gathering', progress: () => EMPTY_PROGRESS },
      blockLookup(world, null),
    );
    const record = createPlayerRecord('gathering');
    const players: StoryPlayer[] = [0, 1, 2, 3].map(() => ({
      feet: { x: 0, y: 64, z: 4 },
      record,
    }));
    const settles = 5_000;
    let best = Infinity;
    for (let round = 0; round < 3; round++) {
      const start = performance.now();
      for (let s = 0; s < settles; s++) {
        // Four players walk the row of areas at different places; time runs.
        for (let p = 0; p < 4; p++) {
          const feet = players[p].feet as { x: number };
          feet.x = ((s + p * 160) % 1280) / 2;
        }
        runner.time = (s % 600) / 600;
        runner.settle(
          () => players,
          () => {},
        );
      }
      best = Math.min(best, (performance.now() - start) / settles);
    }
    expectFasterThan(best, 0.2, 'story.room');
  });
});
