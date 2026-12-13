// The host's position history allocates nothing per tick (Phase 9C2 AC9.1): a heap bound,
// alone, because other files beside it delay the compiler and shift the heap.
import { expect, it } from 'vitest';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { SpeciesId } from '../creatures/species';
import { flatSim } from '../testing/creatureWorlds';
import { TIMING_ENFORCED } from '../testing/timing';
import { hitLimitOf } from './attack';

/** The limit of a hit with the hand (Balance 1). */
const HIT_REACH = hitLimitOf(null);
import { HIT_REWIND_TICKS, PositionHistory } from './history';

const G = 40;

it('Phase 9C2 AC9.1: the history allocates nothing per tick', () => {
  const { sim, view } = flatSim(G, 4, 1);
  sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 4);
  const far: PlayerPoint[] = [{ x: 40, y: G, z: 0.5 }];
  const history = new PositionHistory(sim);
  for (let i = 0; i <= HIT_REWIND_TICKS + 2; i++) {
    sim.tick(far, view);
    history.record();
  }
  expect(sim.count).toBe(4);
  const c = sim.creatures[0];
  c.state = CreatureState.IDLE;
  const eye = { x: 30, y: G, z: 0.5 };
  // Interpreted code boxes doubles: warm up until compiled, then the best of many rounds;
  // 50 000 rounds with even one small object each would be over 1.5 MB.
  const round = () => {
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 50_000; i++) {
      history.record();
      history.within(c.id, eye, HIT_REACH);
    }
    return process.memoryUsage().heapUsed - before;
  };
  let best = Infinity;
  for (let i = 0; i < 12; i++) best = Math.min(best, round());
  // Coverage instrumentation changes what the compiler makes of it: checked without it.
  if (TIMING_ENFORCED) expect(best).toBeLessThan(200_000);
});
