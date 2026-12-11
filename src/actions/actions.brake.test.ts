// Emergency brake of the action layer (Test 1b, plan 6.2): validating and applying an action
// costs less than 3 × its baseline (0.001 ms; the floor is 0.003 ms, below timer noise).
import { describe, it } from 'vitest';
import { randomAction, scene } from '../testing/actionScene';
import { bestOf, expectBrake, timeOf } from '../testing/timing';
import { mulberry32 } from '../util/rng';
import { LocalSession } from './Session';

describe('brake: actions', () => {
  it('an action is applied within 3 × its baseline', () => {
    const { world, ctx } = scene();
    const session = new LocalSession(
      { world, mode: 'creative', pose: () => ctx.pose, nowMs: () => 0 },
      ctx.record,
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
    );
    const rng = mulberry32(11);
    const actions = Array.from({ length: 5000 }, () => randomAction(rng));
    expectBrake('actions.apply', 0.003, () =>
      bestOf(
        8,
        () =>
          timeOf(() => {
            for (const action of actions) session.submit(action);
          }) / actions.length,
      ),
    );
  });
});
