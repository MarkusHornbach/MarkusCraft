// Pins the species table, the spawn conditions and the rings (Phase 9A1 AC1.1, AC1.2).
import { describe, expect, it } from 'vitest';
import { RING_WIDTH, SAFE_RADIUS } from '../game/config';
import {
  SPECIES,
  SpeciesId,
  type Species,
  checkSpeciesTable,
  conditionHolds,
  ringOf,
  speciesById,
} from './species';

describe('species table (Phase 9A1 AC1.1)', () => {
  it('pins ids 1 to 5 and their names (Phase 9D1 AC1.1, Phase 9E1 AC1.1, Trial 1d)', () => {
    expect(SpeciesId).toEqual({
      NONE: 0,
      TUFTHOP: 1,
      BRAMBLEBUCK: 2,
      SNARLSTUMP: 3,
      CRAGKEEPER: 4,
      MURKLING: 5,
    });
    for (const s of SPECIES) expect(s.label.en).toBe(s.name);
    expect(SPECIES.map((s) => [s.id, s.name])).toEqual([
      [1, 'Tufthop'],
      [2, 'Bramblebuck'],
      [3, 'Snarlstump'],
      [4, 'Cragkeeper'],
      [5, 'Murkling'],
    ]);
  });

  it('Phase 9E1 AC1.1: the Cragkeeper is hostile, rings ≥ 1, habitat chamber, box 1.3 × 2.4', () => {
    const crag = speciesById(SpeciesId.CRAGKEEPER);
    expect(crag).not.toBeNull();
    expect(crag?.hostile).toBe(true);
    expect(crag?.rings).toEqual({ min: 1, max: Infinity });
    expect(crag?.habitat).toBe('chamber');
    expect(crag?.box).toEqual({ width: 1.3, height: 2.4 });
    expect(crag?.group).toEqual({ min: 1, max: 1 });
    expect(crag?.respawnMs).toBe(600_000);
    expect(checkSpeciesTable(SPECIES)).toEqual([]);
    // A chamber species must be hostile.
    const tame = SPECIES.map((s) =>
      s.id === 4 ? { ...s, hostile: false, fleeRadius: 1, calmRadius: 2 } : s,
    );
    expect(checkSpeciesTable(tame)).toContain('Cragkeeper: chamber not hostile');
  });

  it('pins the field types of every entry', () => {
    for (const s of SPECIES) {
      expect(Object.keys(s).sort()).toEqual(
        [
          'box',
          'calmRadius',
          'condition',
          'fleeRadius',
          'fleeSpeed',
          'gait',
          'group',
          'habitat',
          'health',
          'hostile',
          'id',
          'label',
          'leash',
          'name',
          'respawnMs',
          'rings',
          'walkSpeed',
          'weight',
        ].sort(),
      );
      expect(typeof s.box.width).toBe('number');
      expect(typeof s.box.height).toBe('number');
      expect(['hop', 'walk']).toContain(s.gait);
      expect(['meadow', 'forestEdge', 'open', 'chamber', 'dark']).toContain(s.habitat);
      expect(typeof s.hostile).toBe('boolean');
      expect(s.condition.kind).toBe('always');
      for (const key of ['walkSpeed', 'leash'] as const) expect(s[key]).toBeGreaterThan(0);
      // A hostile species never flees: its flee values are 0.
      for (const key of ['fleeSpeed', 'fleeRadius', 'calmRadius'] as const) {
        if (s.hostile) expect(s[key]).toBe(0);
        else expect(s[key]).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the values of the plan', () => {
    const [hop, buck] = SPECIES;
    expect([
      hop.box,
      hop.gait,
      hop.walkSpeed,
      hop.fleeSpeed,
      hop.fleeRadius,
      hop.calmRadius,
    ]).toEqual([{ width: 0.6, height: 0.6 }, 'hop', 1.6, 3.6, 4, 8]);
    expect([hop.leash, hop.group, hop.habitat, hop.respawnMs]).toEqual([
      10,
      { min: 3, max: 5 },
      'meadow',
      120_000,
    ]);
    expect([buck.box, buck.gait, buck.walkSpeed, buck.fleeSpeed, buck.fleeRadius]).toEqual([
      { width: 0.9, height: 1.5 },
      'walk',
      1.4,
      4.8,
      9,
    ]);
    expect([buck.calmRadius, buck.leash, buck.group, buck.habitat, buck.respawnMs]).toEqual([
      16,
      14,
      { min: 2, max: 3 },
      'forestEdge',
      180_000,
    ]);
    for (const s of SPECIES.slice(0, 2)) expect(s.rings).toEqual({ min: 0, max: Infinity });
  });

  it('Phase 9D1 AC1.1: pins the Snarlstump: hostile, rings ≥ 1, habitat open', () => {
    const snarl = SPECIES[2];
    expect([snarl.hostile, snarl.rings, snarl.habitat, snarl.gait]).toEqual([
      true,
      { min: 1, max: Infinity },
      'open',
      'walk',
    ]);
    expect([snarl.box, snarl.walkSpeed, snarl.leash, snarl.group, snarl.respawnMs]).toEqual([
      { width: 0.8, height: 1.1 },
      1.2,
      8,
      { min: 2, max: 3 },
      300_000,
    ]);
  });

  it('ignores unknown ids', () => {
    expect(speciesById(0)).toBeNull();
    expect(speciesById(6)).toBeNull();
    expect(speciesById(-1)).toBeNull();
    expect(speciesById(Number.NaN)).toBeNull();
    expect(speciesById(1)?.name).toBe('Tufthop');
  });

  it('is a valid table', () => {
    expect(checkSpeciesTable(SPECIES)).toEqual([]);
    // Phase 9C1 (plan 6.2): Tufthop 4, Bramblebuck 10; 9D1: the Snarlstump's tier 1, 12.
    expect(SPECIES.map((s) => s.health)).toEqual([4, 10, 27, 170, 8]);
  });
});

describe('conditions and rings (Phase 9A1 AC1.2)', () => {
  it('handles every member of the condition union', () => {
    const ctx = { timeOfDay: 0.75, skyLight: 0, blockLight: 0, mode: 'gathering' as const };
    expect(conditionHolds({ kind: 'always' }, ctx)).toBe(true);
    expect(conditionHolds({ kind: 'always' }, { ...ctx, mode: 'creative', skyLight: 15 })).toBe(
      true,
    );
  });

  it('gives ring 0 inside the safe radius, then one ring per ring width', () => {
    expect(ringOf(0)).toBe(0);
    expect(ringOf(SAFE_RADIUS - 0.01)).toBe(0);
    expect(ringOf(SAFE_RADIUS)).toBe(1);
    expect(ringOf(SAFE_RADIUS + RING_WIDTH - 0.01)).toBe(1);
    expect(ringOf(SAFE_RADIUS + RING_WIDTH)).toBe(2);
    expect(ringOf(SAFE_RADIUS + 5 * RING_WIDTH + 1)).toBe(6);
  });
});

describe('the safe zone rule (Phase 9A1 AC1.3, table part)', () => {
  const base = SPECIES[0];
  const hostile = (min: number): Species => ({
    ...base,
    id: 9,
    name: 'Test hostile',
    hostile: true,
    rings: { min, max: Infinity },
  });

  it('fails a table with a hostile species in ring 0', () => {
    expect(checkSpeciesTable([...SPECIES, hostile(0)])).toEqual([
      'Test hostile: hostile inside the safe zone',
    ]);
  });

  it('accepts a hostile species from ring 1', () => {
    expect(checkSpeciesTable([...SPECIES, hostile(1)])).toEqual([]);
  });

  it('finds duplicate ids and bad groups', () => {
    expect(checkSpeciesTable([base, { ...base, group: { min: 2, max: 9 } }])).toEqual([
      'Tufthop: id 1 used twice',
      'Tufthop: bad group',
    ]);
  });
});
