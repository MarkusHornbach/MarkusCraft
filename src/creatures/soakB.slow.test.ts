// The creature soak (Phase 9A1 AC3.1), worlds of seeds 42, 2024: 10 simulated minutes per world.
import { describe, expect, it } from 'vitest';
import { campWorlds } from '../testing/campWorlds';
import { soakWorld } from '../testing/creatureSoak';

const SEEDS = [42, 2024];

describe('creature soak, seeds 42, 2024 (Phase 9A1 AC3.1)', () => {
  it('keeps every rule in every tick, with at most 2 % stuck', () => {
    let spawned = 0;
    let stuck = 0;
    let ticks = 0;
    for (const w of campWorlds().filter((w) => SEEDS.includes(w.seed))) {
      const r = soakWorld(w.seed, w.gen, 10);
      expect(r.violations, w.name).toEqual([]);
      expect(r.camps, w.name).toBeGreaterThan(0);
      spawned += r.spawned;
      stuck += r.stuck;
      ticks += r.ticks;
    }
    console.log(
      `soak seeds ${SEEDS.join(', ')}: ${ticks} creature ticks, ${spawned} spawned, ${stuck} stuck`,
    );
    expect(stuck).toBeLessThanOrEqual(spawned * 0.02);
  });
});
