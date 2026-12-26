// Kit 1a AC1.4: one story step with 64 triggers and 32 areas ≤ 0.05 ms (`npm run test:perf`);
// Story 1a AC1.3: 16 of the triggers read a block (`blockAt`) every step.
import { describe, expect, it } from 'vitest';
import { StoryRunner } from '../actions/storyRunner';
import { createPlayerRecord } from '../actions/playerRecord';
import { PROGRESS_TABLES } from '../progress/tables';
import { mapContext } from '../testing/mapContext';
import { expectFasterThan } from '../testing/timing';
import { AreaIndex, type Area } from './areas';
import type { Condition } from './conditions';
import { loadedState, stepStory, type Trigger } from './triggers';
import { blockLookup } from './blockLookup';
import { World } from '../world/World';
import { Block } from '../world/blocks';

describe('story step speed', () => {
  it('Kit 1a AC1.4 64 triggers and 32 areas take at most 0.05 ms per step', () => {
    const areas: Area[] = Array.from({ length: 32 }, (_, i) => ({
      id: `area-${i}`,
      boxes: [{ from: [i * 20, 60, 0], to: [i * 20 + 8, 80, 8] }],
    }));
    const index = new AreaIndex(areas);
    const triggers: Trigger[] = Array.from({ length: 64 }, (_, i) => {
      const inArea: Condition = { inArea: `area-${i % 32}` };
      // Every fourth trigger reads a block first, so the leaf is evaluated in every step.
      const where: Condition =
        i % 4 === 0 ? { any: [{ blockAt: [i * 5, 60, 3], block: Block.STONE }, inArea] } : inArea;
      const when: Condition = {
        all: [where, { any: [{ flag: `f${i - 1}` }, { time: [0, 0.5] }] }],
      };
      return { id: `t${i}`, when, set: [`f${i}`] };
    });
    let state = loadedState([], triggers);
    const world = new World(1337, { version: 2, options: { terrain: 'flat', trees: 'few' } });
    for (let cx = 0; cx < 20; cx++) world.generate(cx, 0);
    const blocks = blockLookup(world, null);
    const base = { ...mapContext({}), areas: index, blocks };
    const steps = 20_000;
    let best = Infinity;
    for (let round = 0; round < 3; round++) {
      const start = performance.now();
      for (let s = 0; s < steps; s++) {
        // The player walks along the row of areas and back; time runs.
        const x = (s % 1280) / 2;
        const ctx = { ...base, feet: { x, y: 64, z: 4 }, time: (s % 600) / 600 };
        state = stepStory(triggers, state, ctx).state;
      }
      best = Math.min(best, (performance.now() - start) / steps);
    }
    expectFasterThan(best, 0.05, 'story.step');
  });

  it('Story 3 A2 AC2.6 the settle of a story that reads light and players takes at most 0.1 ms', () => {
    const areas: Area[] = Array.from({ length: 32 }, (_, i) => ({
      id: `area-${i}`,
      boxes: [{ from: [i * 5, 60, 0], to: [i * 5 + 4, 80, 8] }],
    }));
    // Eight doors at once, each with a marker of the most cells; a story has one or two.
    const doors = Array.from({ length: 8 }, (_, i) => i);
    const triggers = doors.flatMap((i): Trigger[] => [
      {
        id: `open-${i}`,
        when: { all: [{ lightAt: `m${i}`, atMost: 0 }, { anyIn: `area-${i}` }] },
        set: [`open-${i}`],
      },
      { id: `shut-${i}`, when: { lightAt: `m${i}`, atLeast: 1 }, clear: [`open-${i}`] },
      { id: `empty-${i}`, when: { not: { anyIn: `area-${i}` } }, clear: [`open-${i}`] },
    ]);
    const world = new World(1337, { version: 2, options: { terrain: 'flat', trees: 'few' } });
    for (let cx = -1; cx <= 6; cx++) for (let cz = -1; cz <= 1; cz++) world.generate(cx, cz);
    for (let cx = 0; cx <= 5; cx++) world.light(cx, 0);
    const markers = new Map(
      doors.map((i) => [
        `m${i}`,
        { from: [i * 5, 70, 2], to: [i * 5 + 3, 73, 2], closed: false } as const,
      ]),
    );
    const layout = {
      placed: [],
      markers,
      areas,
      filled: [],
      start: [0, 70, 0],
      errors: [],
    } as const;
    const runner = new StoryRunner(
      {
        triggers,
        areas: new AreaIndex(areas),
        tables: PROGRESS_TABLES,
        flags: [],
        gen: 5,
        spawn: { x: 0, z: 0 },
        time: 0.25,
        layout,
      },
      {
        mode: () => 'gathering',
        progress: () => ({ done: [], counts: [] }),
        lights: [{ getLight: () => null }, world],
      },
      blockLookup(world, layout),
    );
    const record = createPlayerRecord('gathering');
    const times: number[] = [];
    let changes = 0;
    for (let s = 0; s < 6000; s++) {
      const players = [0, 1, 2, 3].map((p) => ({
        feet: { x: ((s + p * 20) % 80) + 0.5, y: 64, z: 4 },
        record,
      }));
      runner.time = (s % 600) / 600;
      const start = performance.now();
      runner.settle(
        () => players,
        () => changes++,
      );
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(changes).toBeGreaterThan(100);
    expectFasterThan(times[times.length >> 1], 0.1, 'story.step.light');
  });
});
