// Applying an action is quick: under 0.2 ms on average (Phase 3 AC2.8); `npm run test:perf`.
import { describe, it } from 'vitest';
import { randomAction, scene } from '../testing/actionScene';
import { expectFasterThan } from '../testing/timing';
import { mulberry32 } from '../util/rng';
import { LocalSession } from './Session';

describe('applyAction speed', () => {
  it('validates and applies an action in under 0.2 ms on average (Phase 3 AC2.8)', () => {
    const { world, ctx } = scene();
    const session = new LocalSession(
      { world, mode: 'creative', pose: () => ctx.pose, nowMs: () => 0 },
      ctx.record,
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
    );
    const rng = mulberry32(11);
    const actions = Array.from({ length: 10_000 }, () => randomAction(rng));
    let best = Infinity;
    for (let round = 0; round < 3; round++) {
      const start = performance.now();
      for (const action of actions) session.submit(action);
      best = Math.min(best, (performance.now() - start) / actions.length);
    }
    expectFasterThan(best, 0.2, 'actions.apply');
  });
});
