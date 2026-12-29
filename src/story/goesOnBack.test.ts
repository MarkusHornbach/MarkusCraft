// Story 3 A5 and B10 (AC10.4), the way back: every world that the build with the whole story saved opens in the one before it, and again in this one. The two builds are two module graphs, as terrains are cached.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { openChapter, stepProgress } from '../progress/progress';
import { encodeMeta } from '../save/saveFormat';
import { OLD_WORLDS, type StoredWorld } from '../testing/oldWorlds';
import { decoded, openOld, startOf, tableOf } from '../testing/openOld';
import { OLD, allAt, changed } from '../testing/savedWorlds';
import { landMarker } from '../testing/landSite';
import { Block, isSolid } from '../world/blocks';
import { storyTables } from './story';
import { FIRST_HALF } from './story3/half1';
import { CHAPTER_2, TASK_2 } from './story3/half2/book';
import { GATE_OPEN } from './story3/half2/voicesTor';
import { STORY_3 } from './story3/story3';

/** `openOld` of the build before the swap. */
let openBefore: (stored: StoredWorld) => ReturnType<typeof openOld>;
beforeAll(async () => {
  vi.resetModules();
  const { rehearse } = await import('./story');
  const { FIRST_HALF: first } = await import('./story3/half1');
  const { openOld: open } = await import('../testing/openOld');
  rehearse(first);
  openBefore = (stored) => open(stored, first);
});

const FOOT = landMarker('shaft.foot').from;

/** The finished world after the Tor Gate, saved by this build at the bottom of the shaft. */
function later(): StoredWorld {
  const world = openOld(OLD.finished, STORY_3).save();
  return changed(allAt(world, FOOT), (m) => ({
    progress: { ...m.progress, done: [...m.progress.done, TASK_2.sword, TASK_2.gate] },
    flags: [...(m.flags ?? []), GATE_OPEN].sort(),
  }));
}

describe('the way back to an older build (A5, B10)', () => {
  it('the build before has the first half’s ground', () => {
    const solid = (opened: ReturnType<typeof openOld>) => isSolid(opened.block(...FOOT));
    expect(solid(openBefore(OLD.finished))).toBe(true);
    expect(solid(openOld(OLD.finished, STORY_3))).toBe(false);
  });

  it.each(OLD_WORLDS)('AC10.4: %s: saved by this build, there and back, nothing is lost', (id) => {
    const saved = openOld(OLD[id], STORY_3).save();
    const table = tableOf(saved, FIRST_HALF);
    const back = openBefore(saved);
    expect([back.page, back.notices, back.outcomes]).toEqual([null, [], []]);
    expect(back.world.verifyLight()).toBe(0);
    const old = back.save();
    expect(decoded(old).meta.story?.version).toBe(1);
    expect(tableOf(old, FIRST_HALF)).toEqual(table);
    const again = openOld(old, STORY_3);
    expect(tableOf(again.save(), FIRST_HALF)).toEqual(table);
    expect(again.world.verifyLight()).toBe(0);
  });

  it('AC5.7: a world played on loads with version 1, complete, and nobody is inside a block', () => {
    const world = later();
    const opened = openBefore(world);
    const [x, y, z] = startOf(FIRST_HALF);
    // The shaft is ground in that build: the player stands at the story's start, where the bot had
    // dug one block out, so in the cell beside it.
    expect(opened.block(x, y - 1, z)).toBe(Block.AIR);
    expect(opened.now().pose).toMatchObject({ x: x + 0.5, y, z: z - 0.5 });
    expect(isSolid(opened.block(x, y - 1, z - 1))).toBe(true);
    expect([opened.block(x, y, z - 1), opened.block(x, y + 1, z - 1)]).toEqual([0, 0]);
    const { meta } = decoded(opened.save());
    expect(meta.story?.version).toBe(1);
    expect(meta.progress.done).toEqual(expect.arrayContaining([TASK_2.sword, TASK_2.gate]));
    expect(meta.flags).toContain(GATE_OPEN);
    expect(meta.player).toEqual(decoded(world).meta.player);
    expect(openChapter(meta.progress, storyTables(FIRST_HALF))).toBeNull();
    expect([opened.page, opened.notices, opened.outcomes]).toEqual([null, [], []]);
    // … and in this build it goes on where it was.
    const again = openOld(opened.save(), STORY_3);
    expect(openChapter(again.session.progress, storyTables(STORY_3))?.id).toBe(CHAPTER_2.before);
  });

  it('a count of a task the older build does not know survives a step of the book', () => {
    const counts = [{ task: TASK_2.sword, count: 3 }];
    const tables = storyTables(FIRST_HALF);
    const { progress, player } = decoded(OLD.finished).meta;
    const book = { done: progress.done.slice(0, -1), counts };
    const last = tables.tasks.find((t) => !book.done.includes(t.id));
    expect(last?.type).toBe('flag');
    const me = { id: 'me', record: player };
    const event = { kind: 'flag', flags: new Set([last?.flag ?? '']) } as const;
    const step = stepProgress(book, me, event, [me], tables);
    expect(step.progress).toEqual({ done: progress.done, counts });
  });

  it('AC5.7: who stands where the older build has room stays there', () => {
    const world = later();
    const pose = { ...decoded(OLD.finished).meta.pose };
    const stayed = { ...world, meta: encodeMeta({ ...decoded(world).meta, pose }) };
    expect(openBefore(stayed).now().pose).toEqual(pose);
  });
});
