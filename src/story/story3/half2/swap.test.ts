// Story 3, second half, B10: what the swap changes in the ground of a world of the first half (AC10.2), and the story's second name (AC10.6).
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, WORLD_HEIGHT } from '../../../game/config';
import { openChapter } from '../../../progress/progress';
import { encodeMeta } from '../../../save/saveFormat';
import { type Cell, landMarker, landWorld } from '../../../testing/landSite';
import { OLD_WORLDS } from '../../../testing/oldWorlds';
import { decoded, openOld, tableOf } from '../../../testing/openOld';
import { OLD, cellOf } from '../../../testing/savedWorlds';
import { isSolid } from '../../../world/blocks';
import { AreaIndex, type CellBox, inBox } from '../../areas';
import { layoutOf } from '../../baseLayout';
import { type Story, listedStories, rehearse, storyById, storyTables } from '../../story';
import { FIRST_HALF } from '../half1';
import { STORY_3, STORY_3_FULL } from '../story3';
import { CHAPTER_2 } from './book';

/** The first half under a name of its own: terrains are cached by the story's id. */
const BEFORE: Story = { ...FIRST_HALF, id: 'story-3-before' };
const always = new AreaIndex(layoutOf(FIRST_HALF).areas);
/** Closed from the first step to the last in the first half: no player ever changed a block there. */
const closed = ([x, y, z]: Cell): boolean =>
  always.protectedAt(x, y, z, (rule) => 'always' in rule);
const moved: readonly CellBox[] = (STORY_3.resettle ?? []).flatMap(
  (r) => layoutOf(STORY_3).areas.find((a) => a.id === r.area)?.boxes ?? expect.fail(r.area),
);

/** All the cells whose block the swap changes, and those one could stand in before and cannot now. */
function compared() {
  rehearse(BEFORE);
  const [first, whole] = [landWorld(undefined, BEFORE), landWorld()];
  const changed: Cell[] = [];
  const lost: Cell[] = [];
  let stood = 0;
  for (let cx = -4; cx <= 24; cx++)
    for (let cz = -10; cz <= 8; cz++) {
      first.generate(cx, cz);
      whole.generate(cx, cz);
      for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x++)
        for (let z = cz * CHUNK_SIZE; z < (cz + 1) * CHUNK_SIZE; z++) {
          let near = 0;
          for (let y = 1; y < WORLD_HEIGHT; y++) {
            if (first.getBlock(x, y, z) !== whole.getBlock(x, y, z)) {
              changed.push([x, y, z]);
              near = 3;
            }
            // Only beside a changed block can the place to stand have changed.
            if (near-- <= 0) continue;
            for (const at of [y + 1, y, y - 1]) {
              const stands = (w: typeof first): boolean =>
                isSolid(w.getBlock(x, at - 1, z)) &&
                !isSolid(w.getBlock(x, at, z)) &&
                !isSolid(w.getBlock(x, at + 1, z));
              if (!stands(first)) continue;
              stood++;
              const cell: Cell = [x, at, z];
              if (!stands(whole) && !moved.some((box) => inBox(box, ...cell)))
                if (!lost.some((c) => String(c) === String(cell))) lost.push(cell);
            }
          }
        }
    }
  return { changed, lost, stood, whole };
}
const { changed, lost, stood, whole } = compared();

describe('AC10.2: the ground of a world of the first half', () => {
  it('changes in the ground alone that was closed; the stone at the last lamp post has two cells of its own', () => {
    expect(changed.length).toBeGreaterThan(20_000);
    const [x, y, z] = landMarker('court-stone.all').from;
    const open = changed.filter((cell) => !closed(cell));
    // Whatever a player set there stays: an edit goes over the story's blocks.
    expect(open).toEqual([
      [x, y, z],
      [x, y + 1, z],
    ]);
  });

  it('nobody loses the ground: who stood where it is gone is moved, or comes down one block', () => {
    expect(stood).toBeGreaterThan(500);
    expect(lost.length).toBeLessThanOrEqual(2);
    for (const [x, y, z] of lost) {
      expect(isSolid(whole.getBlock(x, y - 2, z)), String([x, y, z])).toBe(true);
      for (const up of [-1, 0, 1]) expect(isSolid(whole.getBlock(x, y + up, z))).toBe(false);
    }
  });

  it.each(OLD_WORLDS)('%s: after the load everybody stands on firm ground', (id) => {
    const opened = openOld(OLD[id], STORY_3);
    const { pose, guests } = opened.now();
    for (const p of [pose, ...guests.map((g) => g.pose)]) {
      const [x, y, z] = cellOf(p);
      expect(isSolid(opened.block(x, y - 1, z))).toBe(true);
      expect([y, y + 1].map((at) => isSolid(opened.block(x, at, z)))).toEqual([false, false]);
    }
  });
});

describe('AC10.6: `story-3-full`, the name while it was built', () => {
  it('is the same story, in no list, without what a world of the first half needs', () => {
    const { resettle, news, ...rest } = STORY_3;
    expect(resettle && news).toBeTruthy();
    expect(STORY_3_FULL).toEqual({ ...rest, id: 'story-3-full', listed: false, version: 1 });
    expect(listedStories()).toContain(STORY_3);
    expect(listedStories()).not.toContain(STORY_3_FULL);
    expect(storyById('story-3-full')).toBe(STORY_3_FULL);
  });

  it('a world saved under it opens, and nothing is told', () => {
    const saved = openOld(OLD.finished, STORY_3).save();
    const { meta } = decoded(saved);
    const story = { id: 'story-3-full', version: 1, base: STORY_3.base };
    const stored = { ...saved, meta: encodeMeta({ ...meta, story }) };
    const opened = openOld(stored, STORY_3_FULL);
    expect([opened.page, opened.notices, opened.outcomes]).toEqual([null, [], []]);
    expect(tableOf(opened.save(), STORY_3_FULL)).toEqual(tableOf(stored, STORY_3_FULL));
    const tables = storyTables(STORY_3_FULL);
    expect(openChapter(opened.session.progress, tables)?.id).toBe(CHAPTER_2.iron);
    expect(opened.world.verifyLight()).toBe(0);
  });
});
