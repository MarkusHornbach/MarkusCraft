// The settle of a world that opens (Polish 4b AC5.2): earlier crafts and counts finish tasks.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import type { ProgressOutcome, WorldProgress } from '../progress/progress';
import { Block } from '../world/blocks';
import { createPlayerRecord } from './playerRecord';
import { LocalSession } from './Session';

function open(progress: WorldProgress, crafted: number[]) {
  const outcomes: ProgressOutcome[] = [];
  const books: WorldProgress[] = [];
  const session = new LocalSession(
    {
      world: { getBlock: () => Block.AIR, setBlock: () => true },
      mode: 'gathering',
      pose: () => ({ x: 0, y: 10, z: 0 }),
      nowMs: () => 0,
    },
    { ...createPlayerRecord('gathering'), crafted },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: () => {},
      onProgress: (p, o) => {
        books.push(p);
        outcomes.push(...o);
      },
    },
    progress,
  );
  session.settle();
  return { session, outcomes, books };
}

describe('LocalSession.settle', () => {
  const pickaxe = RECIPES.find((r) => r.result.item === Item.WOODEN_PICKAXE)?.id ?? 0;
  const chapter2 = { done: [1, 2, 3, 4], counts: [] };

  it('finishes an open count-1 craft task whose recipe was made before', () => {
    const { session, outcomes } = open(chapter2, [pickaxe]);
    expect(session.progress.done).toContain(5);
    expect(outcomes).toContainEqual({ kind: 'taskDone', task: 5, actor: 'local' });
    expect(session.record.xp).toBeGreaterThan(0);
  });

  it('reports nothing when there is nothing to finish', () => {
    const { session, books } = open(chapter2, []);
    expect(books).toEqual([]);
    expect(session.progress).toBe(session.progress);
    expect(session.progress.done).not.toContain(5);
  });
});
