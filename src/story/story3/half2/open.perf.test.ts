// Story 3, second half, B6a (AC6a.5): the step in which the right lever ends the story costs at most 50 ms, alone and as a host (`npm run test:perf`).
import { describe, it } from 'vitest';
import { duskDoorRig } from '../../../testing/duskDoorSite';
import { BAR_FLAGS, barRoomOf } from '../../../testing/endingSite';
import { builtHall } from '../../../testing/hallSite';
import { expectFasterThan } from '../../../testing/timing';
import { leverOf } from './choice';
import { STORY_3_FULL } from './full';

const LIMIT_MS = 50;
const ROUNDS = 3;

describe('the step of the ending', () => {
  it('B6a AC6a.5 alone: the pull with all that appears and its light', () => {
    let worst = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const r = duskDoorRig({ built: builtHall(), flags: BAR_FLAGS });
      r.goTo('bar-room.words');
      r.steps(5);
      const [x, y, z] = r.cell(leverOf('right'));
      const start = performance.now();
      r.rig.submit({ kind: 'pull', x, y, z });
      r.steps();
      worst = Math.max(worst, performance.now() - start);
    }
    expectFasterThan(worst, LIMIT_MS, 'story.ending.alone');
  });

  it('B6a AC6a.5 as a host with a guest beside it', async () => {
    let worst = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const { rig, cell } = await barRoomOf(STORY_3_FULL);
      const [x, y, z] = cell(leverOf('right'));
      const start = performance.now();
      rig.host.local.submit({ kind: 'pull', x, y, z });
      await rig.run(17);
      worst = Math.max(worst, performance.now() - start);
    }
    expectFasterThan(worst, LIMIT_MS, 'story.ending.host');
  });
});
