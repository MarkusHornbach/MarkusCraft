// Story 3, second half, B6a, B6b (AC6a.5, AC6b.6): the step in which a lever ends the story costs at most 50 ms, alone and as a host (`npm run test:perf`).
import { describe, it } from 'vitest';
import { CHUNK_SIZE } from '../../../game/config';
import { duskDoorRig } from '../../../testing/duskDoorSite';
import { BAR_FLAGS, barRoomOf } from '../../../testing/endingSite';
import { builtHall } from '../../../testing/hallSite';
import type { Cell } from '../../../testing/landSite';
import { expectFasterThan } from '../../../testing/timing';
import type { World } from '../../../world/World';
import { leverOf } from './choice';
import { STORY_3_FULL } from './full';

const LIMIT_MS = 50;
const ROUNDS = 3;

/**
 * Lights what a screen has lit round the levers. Where a chunk beside an edit is dark, every edit works
 * out whole chunks again, which no game does; and in a dark world the step would cost no light at all.
 */
function lightRound(world: World, [x, , z]: Cell): void {
  const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
  const round = (far: number, each: (x: number, z: number) => void): void => {
    for (let dz = -far; dz <= far; dz++)
      for (let dx = -far; dx <= far; dx++) each(cx + dx, cz + dz);
  };
  round(4, (ax, az) => {
    if (!world.getChunk(ax, az)) world.generate(ax, az);
  });
  round(3, (ax, az) => world.light(ax, az));
}

describe.each(['right', 'left'] as const)('the step of the ending, the %s lever', (side) => {
  it('AC6a.5, AC6b.6 alone: the pull with all that appears and its light', () => {
    let worst = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const built = builtHall();
      const r = duskDoorRig({ built, flags: BAR_FLAGS });
      lightRound(built.world, r.cell(leverOf(side)));
      r.goTo('bar-room.words');
      r.steps(5);
      const [x, y, z] = r.cell(leverOf(side));
      const start = performance.now();
      r.rig.submit({ kind: 'pull', x, y, z });
      r.steps();
      worst = Math.max(worst, performance.now() - start);
    }
    expectFasterThan(worst, LIMIT_MS, `story.ending.${side}.alone`);
  });

  it('AC6a.5, AC6b.6 as a host with a guest beside it', async () => {
    let worst = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const { rig, cell } = await barRoomOf(STORY_3_FULL);
      const [x, y, z] = cell(leverOf(side));
      lightRound(rig.world, [x, y, z]);
      const start = performance.now();
      rig.host.local.submit({ kind: 'pull', x, y, z });
      await rig.run(17);
      worst = Math.max(worst, performance.now() - start);
    }
    expectFasterThan(worst, LIMIT_MS, `story.ending.${side}.host`);
  });
});
