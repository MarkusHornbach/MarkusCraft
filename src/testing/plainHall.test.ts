import { describe, expect, it } from 'vitest';
import { safeLight } from '../enemies/safeLight';
import { HOSTILE_CAP } from '../game/config';
import { darkAreasOf } from '../story/dark';
import { checkStory } from '../story/check';
import { feetInGround } from '../creatures/ground';
import { STORIES } from '../story/story';
import { Block } from '../world/blocks';
import { putBack } from './hallRun';
import {
  type Cell,
  HALL_BOX,
  type HallSite,
  NICHE_SHIFTS,
  ROWS,
  ROW_IDS,
  type RowId,
  type HallPath,
  plainGallery,
  plainHall,
} from './plainHall';

/** Dark cells of each run of a row while the lights at both its ends burn, all others out. */
function darkOf(site: HallSite, { cells, lights }: HallPath): Cell[][] {
  return lights.slice(1).map((to, k) => {
    putBack(site);
    const from = lights[k];
    for (const l of [from, to]) if (l.cup) site.world.setBlock(...l.cell, Block.TORCH);
    return cells
      .slice(from.at, to.at + 1)
      .filter(([x, y, z]) => !safeLight(site.world.getLight(x, y, z) ?? 0, false));
  });
}

describe('the plain hall', () => {
  it('has the dark steps its rows say, inside a dark area, wherever the niches lie', () => {
    for (const row of ROW_IDS)
      for (const variant of NICHE_SHIFTS.keys()) {
        const hall = plainHall(row, row, variant);
        const { runs, steps } = ROWS[row];
        for (const [half, path] of hall.paths.entries()) {
          const dark = darkOf(hall, path);
          expect(dark.map((run) => run.length)).toEqual(new Array(runs).fill(steps));
          // All of a row's dark lies in the same one area, no other row's.
          const areas = darkAreasOf(hall.story).filter(({ ground }) =>
            dark.flat().some(([x, y, z]) => feetInGround(ground, { x: x + 0.5, y, z: z + 0.5 })),
          );
          expect(areas, `${row}, half ${half + 1}`).toHaveLength(1);
          for (const [x, y, z] of dark.flat())
            expect(feetInGround(areas[0].ground, { x: x + 0.5, y, z: z + 0.5 })).toBe(true);
        }
        putBack(hall);
        expect(hall.world.verifyLight()).toBe(0);
      }
  });

  it('is a sound story that fits under the Tor, and is on no list', () => {
    const pairs: [RowId, RowId][] = ROW_IDS.map((row, i) => [row, ROW_IDS[(i + 1) % 5]]);
    for (const { story, layout } of [...pairs.map((p) => plainHall(...p)), plainGallery()]) {
      expect(checkStory(story)).toMatchObject({ errors: [], warnings: [] });
      const { from, to } = layout.placed[0].box;
      expect(STORIES).not.toContain(story);
      if (story.id.startsWith('plain-gallery')) continue;
      for (const k of [0, 1, 2]) expect(to[k] - from[k] + 1).toBeLessThanOrEqual(HALL_BOX[k]);
      // More packs than may be awake would leave a row empty.
      const awake = (story.dark ?? []).slice(0, 2).reduce((n, d) => n + d.count, 0);
      expect(awake).toBeLessThanOrEqual(HOSTILE_CAP);
    }
  });

  it('has the gallery of the storybook: three cups, nine dark steps each', () => {
    const site = plainGallery();
    expect(darkOf(site, site.path).map((run) => run.length)).toEqual([9, 9, 9]);
    putBack(site);
    expect(site.world.verifyLight()).toBe(0);
  });
});
