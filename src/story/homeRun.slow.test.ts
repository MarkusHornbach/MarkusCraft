// Story 3 H4 AC4.4: what midnight costs in a lit home and behind a wall, with the fixed values.
import { describe, expect, it } from 'vitest';
import { WAKERS, buildHome, homeReadout } from '../testing/homeRun';

const SEED = 1346;

describe('AC4.4: midnight at home', () => {
  for (const kind of ['ring', 'wall', 'gap'] as const)
    it(kind, () => {
      const home = buildHome(kind);
      if (!home) throw new Error('nobody can sleep in it');
      for (const waker of WAKERS) {
        const r = homeReadout(home, waker, SEED, waker === 'unprepared' ? 40 : 15);
        if (waker !== 'unprepared' && kind !== 'gap') expect(r.bitten, waker).toBe(0);
        expect(r.deaths, waker).toBeLessThanOrEqual(waker === 'careful' ? 0.02 : 0.05);
        expect(r.medianLost, waker).toBeLessThanOrEqual(9);
        expect(r.medianRestS, waker).toBeLessThanOrEqual(120);
        expect(r.unslept, waker).toBe(0);
      }
    });

  it('four torches, however they stand, let nobody sleep: no midnight comes there', () => {
    expect(buildHome('four')).toBeNull();
  });
});
