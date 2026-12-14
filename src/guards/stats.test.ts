// A creature's full health for the target frame (Polish 3 AC2.2): as `initHostile` sets it, and the animals' species health.
import { describe, expect, it } from 'vitest';
import { Creature } from '../creatures/brain';
import { SPECIES, SpeciesId, speciesById } from '../creatures/species';
import { initHostile } from '../enemies/hostile';
import { maxHealthOf } from './stats';

describe('maxHealthOf', () => {
  it("equals initHostile's health for both tiers of both hostile species", () => {
    for (const species of [SpeciesId.SNARLSTUMP, SpeciesId.CRAGKEEPER]) {
      for (const tier of [1, 2]) {
        const c = new Creature();
        const s = speciesById(species);
        if (!s) throw new Error('species missing');
        c.species = s;
        initHostile(c, tier);
        expect(maxHealthOf(species, tier)).toBe(c.health);
      }
    }
    expect(maxHealthOf(SpeciesId.SNARLSTUMP, 2)).toBeGreaterThan(
      maxHealthOf(SpeciesId.SNARLSTUMP, 1),
    );
  });

  it('gives an animal its species health at any tier, 0 for an unknown species', () => {
    for (const s of SPECIES) {
      if (s.hostile) continue;
      expect(maxHealthOf(s.id, 1)).toBe(s.health);
      expect(maxHealthOf(s.id, 2)).toBe(s.health);
    }
    expect(maxHealthOf(999, 1)).toBe(0);
  });
});
