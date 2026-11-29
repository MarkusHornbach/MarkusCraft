// The drawn gait (Phase 9A1 step 5): phase by distance, amplitude by speed, snaps reset it.
import { describe, expect, it } from 'vitest';
import { CREATURE_WALK_STRIDE } from '../game/config';
import { advanceMotion, createMotion } from './creatureMotion';

describe('creature motion', () => {
  it('advances the phase by distance and rests when standing', () => {
    const m = createMotion();
    advanceMotion(m, 0, 0, 'walk', 16);
    expect(m.phase).toBe(0);
    for (let i = 1; i <= 30; i++) advanceMotion(m, i * 0.02, 0, 'walk', 16);
    expect(m.phase).toBeCloseTo(((0.6 / CREATURE_WALK_STRIDE) * Math.PI * 2) % (Math.PI * 2), 6);
    expect(m.amp).toBeGreaterThan(0.9);
    for (let i = 0; i < 60; i++) advanceMotion(m, 0.6, 0, 'walk', 16);
    expect(m.amp).toBeLessThan(0.01);
  });

  it('resets after a snap', () => {
    const m = createMotion();
    advanceMotion(m, 0, 0, 'hop', 16);
    for (let i = 1; i <= 10; i++) advanceMotion(m, i * 0.05, 0, 'hop', 16);
    expect(m.amp).toBeGreaterThan(0);
    advanceMotion(m, 10, 10, 'hop', 16);
    expect(m.phase).toBe(0);
    expect(m.amp).toBe(0);
  });
});
