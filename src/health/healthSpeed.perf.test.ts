// Cost of health per simulation step (Phase 9B1 AC5.1). A solo file: a wall-clock limit on
// a busy machine says nothing.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { SIM_DT } from '../game/config';
import { expectFasterThan } from '../testing/timing';
import { BreathTracker } from './breath';
import { FallTracker } from './fallTracker';
import { regenerate } from './health';
import { FRESH_VITALS } from './vitals';

const STEPS = 100_000;

describe('cost (Phase 9B1 AC5.1)', () => {
  it('Phase 9B1 AC5.1: fall, breath and regeneration at full health take ≤ 0.002 ms a step', () => {
    const record = createPlayerRecord('gathering');
    const vitals = FRESH_VITALS;
    const dt = SIM_DT * 1000;
    let sink = 0;
    const run = (): number => {
      const fall = new FallTracker();
      const breath = new BreathTracker();
      const start = performance.now();
      for (let i = 0; i < STEPS; i++) {
        // Walking on flat ground with a jump now and then, the head dry.
        const air = i % 40 < 8;
        sink += fall.step(64 + (air ? 0.5 : 0), !air, false, false);
        sink += breath.step(false, dt);
        if (regenerate(record, vitals, i * dt).record !== record) sink++;
      }
      return (performance.now() - start) / STEPS;
    };
    for (let round = 0; round < 5; round++) run();
    let best = Infinity;
    for (let round = 0; round < 15; round++) best = Math.min(best, run());
    // Every landing of a jump is a drop of half a block; none of them hurts.
    expect(sink).toBeGreaterThan(0);
    expectFasterThan(best, 0.002, 'health.step');
  });
});
