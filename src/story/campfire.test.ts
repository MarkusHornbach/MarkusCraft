// Campfires in story worlds (Camp 1b AC2.10): the switch, the rest and the protected cells.
import { describe, expect, it } from 'vitest';
import { type ActionContext, applyAction } from '../actions/apply';
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession, type SessionListener } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { REST_MORNING_TIME } from '../game/config';
import { checkTables } from '../progress/check';
import { EMPTY_PROGRESS, recipeUnlocked } from '../progress/progress';
import { Block } from '../world/blocks';
import { STORY_1 } from './story1/story1';
import { STORY_2 } from './story2/story2';
import { type Story, storyTables } from './story';
import { KIT_SIGNS } from './testStories';

const FIRE = [2, 10, 0] as const;
const pose = { x: 0.5, y: 10, z: 0.5 };
const world = {
  getBlock: (x: number, y: number, z: number): number =>
    x === FIRE[0] && y === FIRE[1] && z === FIRE[2]
      ? Block.CAMPFIRE
      : y <= 9
        ? Block.STONE
        : Block.AIR,
  setBlock: (): boolean => true,
};
const REST = { kind: 'rest', x: FIRE[0], y: FIRE[1], z: FIRE[2] } as const;

function sessionOf(story: Story) {
  const times: number[] = [];
  const listener: SessionListener = {
    onBlocks: () => {},
    onPlayer: () => {},
    onResult: () => {},
    onTime: (t) => times.push(t),
  };
  const session = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: () => 0 },
    createPlayerRecord('gathering'),
    listener,
    undefined,
    undefined,
    sessionStoryOf(story),
  );
  return { session, times };
}

describe('Story.campfires (AC2.10)', () => {
  const NO_FIRES: Story = { ...KIT_SIGNS, campfires: false };

  it('a story without campfires refuses rest (locked) and locks recipe 29', () => {
    const times: number[] = [];
    const answers: string[] = [];
    const listener: SessionListener = {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => answers.push(r.ok ? 'ok' : r.reason),
      onTime: (t) => times.push(t),
    };
    const local = new LocalSession(
      { world, mode: 'gathering', pose: () => pose, nowMs: () => 0 },
      createPlayerRecord('gathering'),
      listener,
      undefined,
      undefined,
      sessionStoryOf(NO_FIRES),
    );
    local.noteStory({ feet: pose, time: 0.7 });
    local.submit(REST);
    expect(answers).toEqual(['locked']);
    expect(local.record.respawn).toBeNull();
    expect(times).toEqual([]);
    const tables = storyTables(NO_FIRES);
    expect(tables.lockedRecipes).toEqual([Block.CAMPFIRE]);
    const record = { ...createPlayerRecord('gathering'), xp: 1e6 };
    expect(recipeUnlocked(Block.CAMPFIRE, record, EMPTY_PROGRESS, tables)).toBe(false);
    expect(
      recipeUnlocked(
        Block.CAMPFIRE,
        { ...record, crafted: [Block.CAMPFIRE] },
        EMPTY_PROGRESS,
        tables,
      ),
    ).toBe(false);
    // The switch does not break the book's static check.
    expect(checkTables(tables).ok).toBe(checkTables(storyTables(KIT_SIGNS)).ok);
  });

  it('Story 1 and Story 2 keep the default: rest works and the skip runs the story step', () => {
    for (const story of [STORY_1, STORY_2]) {
      expect(story.campfires).toBeUndefined();
      expect(storyTables(story).lockedRecipes).toBeUndefined();
      const { session, times } = sessionOf(story);
      session.noteStory({ feet: pose, time: 0.7 });
      session.submit(REST);
      expect(times, story.id).toEqual([REST_MORNING_TIME]);
      expect(session.record.respawn).toEqual([...FIRE]);
      // The story saw the new time at once.
      expect(session.conditionContext().time).toBeCloseTo(REST_MORNING_TIME, 5);
    }
  });

  it('a protected cell still refuses a campfire', () => {
    const record = createPlayerRecord('gathering');
    const slots = [...record.slots];
    slots[0] = { item: Block.CAMPFIRE, count: 1 };
    const ctx: ActionContext = {
      world,
      mode: 'gathering',
      pose,
      record: { ...record, slots },
      players: [pose],
      progress: EMPTY_PROGRESS,
      protectedAt: (x, y, z) => x === 1 && y === 10 && z === 0,
    };
    expect(applyAction(ctx, { kind: 'place', x: 1, y: 10, z: 0, slot: 0 }, 0)).toEqual({
      ok: false,
      reason: 'protected',
    });
    // Standing in a protected box is fine: a rest there is no edit.
    expect(applyAction({ ...ctx, protectedAt: () => true }, REST, 0).ok).toBe(true);
  });
});
