// Tiers and their feel values (Phase 9D1 AC1.1).
import { describe, expect, it } from 'vitest';
import { HOSTILE_ZONE, TIER_STATS, tierOf, tierStats, toTier } from './tiers';

describe('tiers (Phase 9D1 AC1.1)', () => {
  it('Phase 9D1 AC1.1: tierOf gives 1 for ring 1 and 2 for rings 2, 3, 10', () => {
    expect(tierOf(1)).toBe(1);
    for (const ring of [2, 3, 10]) expect(tierOf(ring)).toBe(2);
    // Test camps may lie in ring 0: tier 1.
    expect(tierOf(0)).toBe(1);
  });

  it('Phase 9D1 AC1.1: TIER_STATS equals plan 6.2 with the Balance 1a values', () => {
    expect(TIER_STATS).toEqual({
      1: {
        health: 27,
        chaseSpeed: 3.4,
        aggroRadius: 10,
        windupMs: 850,
        damage: 2,
        cooldownMs: 700,
        scale: 1,
        strikeDy: 1.5,
        lunge: null,
      },
      2: {
        health: 40,
        chaseSpeed: 3.8,
        aggroRadius: 12,
        windupMs: 850,
        damage: 2,
        cooldownMs: 700,
        scale: 1.2,
        strikeDy: 1.5,
        lunge: null,
      },
    });
    expect(HOSTILE_ZONE).toBe(26);
  });

  it('reads anything but 2 as tier 1', () => {
    expect(tierStats(2).health).toBe(40);
    expect(tierStats(1).health).toBe(27);
    expect(tierStats(7).health).toBe(27);
    expect(toTier(2)).toBe(2);
    expect(toTier('2')).toBe(1);
    expect(toTier(undefined)).toBe(1);
  });
});
