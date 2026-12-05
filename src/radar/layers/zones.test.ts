// Map 1b AC9.2 (the rule): a hostile camp's danger zone is its tier's aggro radius plus the
// leash, and the tier the map works out from the spawn equals the planner's.
import { describe, expect, it } from 'vitest';
import { SNARL_AGGRO_RADIUS_1, SNARL_AGGRO_RADIUS_2, SNARL_LEASH } from '../../game/config';
import { type Camp, campPlanner } from '../../creatures/camps';
import { dangerRadius, zoneRadiusAt } from './zones';

describe('danger zones', () => {
  it('Map 1b AC9.2 gives the aggro radius plus the leash per tier', () => {
    expect(dangerRadius(1)).toBe(SNARL_AGGRO_RADIUS_1 + SNARL_LEASH);
    expect(dangerRadius(2)).toBe(SNARL_AGGRO_RADIUS_2 + SNARL_LEASH);
    expect(dangerRadius(7)).toBe(dangerRadius(1));
  });

  it('Map 1b AC9.2 works out each camp tier like the planner (seed 1337, within 448)', () => {
    const planner = campPlanner(1337, {
      version: 4,
      options: { terrain: 'balanced', trees: 'few' },
    });
    const { x, z } = planner.spawn;
    const camps: Camp[] = [];
    planner.hostile.campsIn(x - 448, z - 448, x + 448, z + 448, camps);
    expect(camps.some((c) => c.tier === 1)).toBe(true);
    expect(camps.some((c) => c.tier === 2)).toBe(true);
    // Seen from a feet cell somewhere else: only differences count.
    const fx = x + 37;
    const fz = z - 120;
    for (const c of camps) {
      expect(zoneRadiusAt(c.x - fx, c.z - fz, x - fx, z - fz)).toBe(dangerRadius(c.tier));
    }
  });
});
