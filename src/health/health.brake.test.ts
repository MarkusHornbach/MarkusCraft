// Emergency brake of health (Test 1b, plan 6.2): a step of fall, breath and regeneration at
// full health costs less than 3 × its baseline (0.00005 ms).
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { SIM_DT } from '../game/config';
import { bestOf, expectBrake, TIMING_ENFORCED, timeOf } from '../testing/timing';
import { BreathTracker } from './breath';
import { FallTracker } from './fallTracker';
import { regenerate } from './health';
import { FRESH_VITALS } from './vitals';

const STEPS = 100_000;

describe('brake: health', () => {
  it('a health step stays within 3 × its baseline', () => {
    const record = createPlayerRecord('gathering');
    const dt = SIM_DT * 1000;
    let sink = 0;
    expectBrake('health.step', 0.00015, () =>
      bestOf(10, () => {
        const fall = new FallTracker();
        const breath = new BreathTracker();
        return (
          timeOf(() => {
            for (let i = 0; i < STEPS; i++) {
              const air = i % 40 < 8;
              sink += fall.step(64 + (air ? 0.5 : 0), !air, false, false);
              sink += breath.step(false, dt);
              if (regenerate(record, FRESH_VITALS, i * dt).record !== record) sink++;
            }
          }) / STEPS
        );
      }),
    );
    // The measurement is skipped under coverage, so the sink stays 0 there.
    if (TIMING_ENFORCED) expect(sink).toBeGreaterThan(0);
  });
});
