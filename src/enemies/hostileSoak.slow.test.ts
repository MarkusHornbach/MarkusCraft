// The hostile soak (Phase 9D1): one hour of simulation time through the ring-1 camps of
// seeds 1 and 1337 with two target players: every terrain rule each tick, no strike beyond
// reach, light invariant 0.
import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD_OPTIONS } from '../world/generation/worldOptions';
import { soakHostile } from '../testing/hostileSoak';

const GEN = { version: 4 as const, options: DEFAULT_WORLD_OPTIONS };

describe('hostile soak (Phase 9D1)', () => {
  it('keeps every rule for an hour of chases; no creature gets stuck', () => {
    let spawned = 0;
    let stuck = 0;
    const lines: string[] = [];
    for (const seed of [1, 1337]) {
      const r = soakHostile(seed, GEN, 30);
      expect(r.violations, `seed ${seed}`).toEqual([]);
      expect(r.camps, `seed ${seed}`).toBeGreaterThan(0);
      expect(r.aggro, `seed ${seed}`).toBeGreaterThan(0);
      expect(r.strikes, `seed ${seed}`).toBeGreaterThan(0);
      expect(r.lightErrors).toBe(0);
      spawned += r.spawned;
      stuck += r.stuck;
      lines.push(
        `seed ${seed}: ${r.camps} camps, ${r.ticks} creature ticks, ${r.spawned} spawned, ` +
          `${r.stuck} stuck, ${r.aggro} aggro, ${r.strikes} strikes, ${r.giveUps} give-ups`,
      );
    }
    console.log(`hostile soak (2 × 30 min):\n${lines.join('\n')}`);
    expect(stuck).toBe(0);
    expect(spawned).toBeGreaterThan(0);
  });
});
