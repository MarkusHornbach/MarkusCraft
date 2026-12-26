// Story 3 A5, the way back: a world that a build with more chapters saved, opened with today's `story-3`. Its own file: here nothing is rehearsed.
import { describe, expect, it } from 'vitest';
import { openChapter, stepProgress } from '../progress/progress';
import { encodeMeta } from '../save/saveFormat';
import { NEXT_READ, NEXT_TASK, SHAFT } from '../testing/nextHalf';
import type { StoredWorld } from '../testing/oldWorlds';
import { decoded, openOld, startOf } from '../testing/openOld';
import finished from '../testing/saved/finished.json';
import { Block, isSolid } from '../world/blocks';
import { storyTables } from './story';
import { STORY_3 } from './story3/story3';

const OLD = finished as unknown as StoredWorld;

/** The finished world after chapter 8 in a build of version 2, saved at the bottom of the shaft. */
function later(): StoredWorld {
  const { meta } = decoded(OLD);
  if (!meta.story) throw new Error('no story');
  const next = {
    ...meta,
    story: { ...meta.story, version: 2 },
    progress: { ...meta.progress, done: [...meta.progress.done, NEXT_TASK] },
    flags: [...(meta.flags ?? []), NEXT_READ].sort(),
    pose: { x: SHAFT.x + 0.5, y: SHAFT.floor + 1, z: SHAFT.z + 0.5, yaw: 0, pitch: 0 },
  };
  return { ...OLD, meta: encodeMeta(next) };
}

describe('the way back to an older build (A5)', () => {
  it('AC5.7: a world of version 2 loads with version 1, complete, and nobody is inside a block', () => {
    const world = later();
    const opened = openOld(world, STORY_3);
    const [x, y, z] = startOf(STORY_3);
    // The shaft is ground in this build: the player stands at the story's start,
    expect(isSolid(opened.block(SHAFT.x, SHAFT.floor + 1, SHAFT.z))).toBe(true);
    // The bot dug one block out at the start itself, so it is the cell beside it.
    expect(opened.block(x, y - 1, z)).toBe(Block.AIR);
    const { pose } = opened.now();
    expect(pose).toMatchObject({ x: x + 0.5, y, z: z - 0.5 });
    expect(isSolid(opened.block(x, y - 1, z - 1))).toBe(true);
    expect([opened.block(x, y, z - 1), opened.block(x, y + 1, z - 1)]).toEqual([0, 0]);
    const { meta } = decoded(opened.save());
    expect(meta.story?.version).toBe(1);
    expect(meta.progress.done).toContain(NEXT_TASK);
    expect(meta.flags).toContain(NEXT_READ);
    expect(meta.player).toEqual(decoded(OLD).meta.player);
    expect(openChapter(meta.progress, storyTables(STORY_3))).toBeNull();
    expect([opened.page, opened.notices, opened.outcomes]).toEqual([null, [], []]);
  });

  it('a count of a task this build does not know survives a step of the book', () => {
    const counts = [{ task: NEXT_TASK + 1, count: 3 }];
    const tables = storyTables(STORY_3);
    const { progress, player } = decoded(OLD).meta;
    const book = { done: progress.done.slice(0, -1), counts };
    const last = tables.tasks.find((t) => !book.done.includes(t.id));
    expect(last?.type).toBe('flag');
    const me = { id: 'me', record: player };
    const event = { kind: 'flag', flags: new Set([last?.flag ?? '']) } as const;
    const step = stepProgress(book, me, event, [me], tables);
    expect(step.progress).toEqual({ done: progress.done, counts });
  });

  it('AC5.7: who stands where this build has room stays there', () => {
    const world = later();
    const pose = { ...decoded(OLD).meta.pose };
    const stayed = { ...world, meta: encodeMeta({ ...decoded(world).meta, pose }) };
    expect(openOld(stayed, STORY_3).now().pose).toEqual(pose);
  });
});
