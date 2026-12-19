// Polish 4b AC7.1, AC7.2: the start sign of story-2 gives tiered hints for the first open task.
import { describe, expect, it } from 'vitest';
import { LocalSession, type SessionListener } from '../../actions/Session';
import { createPlayerRecord } from '../../actions/playerRecord';
import { FLAGS_MAX, STORY_TRIGGERS_MAX } from '../../game/config';
import { Block } from '../../world/blocks';
import { AreaIndex } from '../areas';
import { layoutOf } from '../baseLayout';
import { checkStory } from '../check';
import { type SignView, SignIndex } from '../signs';
import { storyTables } from '../story';
import { HINT_LINE, HINT_TASK_IDS, HINT_TEXTS, wrapLines } from './hints';
import { STORY_2 } from './story2';

const layout = layoutOf(STORY_2);
const marker = layout.markers.get('hold.ledger');
if (!marker) throw new Error('no ledger');
const LEDGER = marker.from;

function rig(flags: readonly string[] = []) {
  const pose = { x: LEDGER[0] + 1.5, y: LEDGER[1], z: LEDGER[2] + 0.5 };
  const signs: (SignView | null)[] = [];
  const listener: SessionListener = {
    onBlocks: () => {},
    onPlayer: () => {},
    onResult: () => {},
    onSign: (_cell, view) => signs.push(view),
  };
  const session = new LocalSession(
    {
      world: {
        getBlock: (x, y, z) =>
          x === LEDGER[0] && y === LEDGER[1] && z === LEDGER[2] ? Block.SIGN_BOARD : Block.AIR,
        setBlock: () => true,
      },
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => 0,
    },
    createPlayerRecord('gathering'),
    listener,
    undefined,
    undefined,
    {
      triggers: STORY_2.triggers,
      areas: new AreaIndex(layout.areas),
      tables: storyTables(STORY_2),
      flags,
      gen: 5,
      spawn: { x: 0, z: 0 },
      time: STORY_2.time,
      signs: new SignIndex(STORY_2.signs ?? [], layout),
    },
  );
  const read = (): readonly string[] => {
    session.submit({ kind: 'read', x: LEDGER[0], y: LEDGER[1], z: LEDGER[2] });
    return signs[signs.length - 1]?.lines ?? [];
  };
  return { session, read };
}

describe('the start sign gives tiered hints (Polish 4b AC7.1)', () => {
  it('every task has three levels, in the sign limits (the text check is in story2.test.ts)', () => {
    const ids = STORY_2.book.tasks.map((t) => t.id).filter((id) => id !== 1000);
    expect([...HINT_TASK_IDS].sort()).toEqual([...ids].sort());
  });

  it('per task: today with a hint line, the three levels, the precise one again; the next task starts over', () => {
    const { session, read } = rig();
    const tasks = STORY_2.book.tasks;
    // The first read finishes task 1000 and gives today's text.
    expect(read().at(-1)).toBe(HINT_LINE);
    for (let i = 1; i < tasks.length; i++) {
      const task = tasks[i];
      session.replaceProgress({ done: tasks.slice(0, i).map((t) => t.id), counts: [] });
      const levels = HINT_TEXTS[task.id];
      const first = read();
      expect(first.at(-1), `task ${task.id} first read`).toBe(HINT_LINE);
      expect(read(), `task ${task.id} level 1`).toEqual(wrapLines(levels[0]));
      expect(read(), `task ${task.id} level 2`).toEqual(wrapLines(levels[1]));
      expect(read(), `task ${task.id} level 3`).toEqual(wrapLines(levels[2]));
      expect(read(), `task ${task.id} again`).toEqual(wrapLines(levels[2]));
      expect(read(), `task ${task.id} and again`).toEqual(wrapLines(levels[2]));
    }
    // The finished ledger (the `road.open` text) has no task left to hint at.
    const ledger = STORY_2.signs?.find((x) => x.id === 'ledger');
    const last = ledger?.texts.find(
      (t) => t.if !== undefined && 'flag' in t.if && t.if.flag === 'road.open',
    );
    expect(last?.lines).not.toContain(HINT_LINE);
  });
});

describe('a world saved before the hints (Polish 4b AC7.3)', () => {
  it("opens with the ledger read: the next read is today's text with the hint line, then the first level", () => {
    const { session, read } = rig(['ledger.read']);
    session.replaceProgress({ done: [1000], counts: [] });
    // The game's story step runs every simulation step: the first one after the load.
    session.noteStory({ feet: { x: 0, y: 80, z: 0 }, time: 0.3 });
    expect(read().at(-1)).toBe(HINT_LINE);
    expect(read()).toEqual(wrapLines(HINT_TEXTS[1001][0]));
  });
});

describe('the hint data (Polish 4b AC7.2)', () => {
  it('checkStory passes with no warning and the counts stay in their limits', () => {
    const check = checkStory(STORY_2);
    expect(check.errors).toEqual([]);
    expect(check.warnings).toEqual([]);
    expect(STORY_2.triggers.length).toBeLessThanOrEqual(STORY_TRIGGERS_MAX);
    // Every hint flag and every once flag of a hint trigger, plus the story's own.
    const flags = new Set<string>();
    for (const t of STORY_2.triggers) {
      for (const f of t.set ?? []) flags.add(f);
      if (t.once) flags.add(`once.${t.id}`);
    }
    expect(flags.size).toBeLessThan(FLAGS_MAX);
  });
});
