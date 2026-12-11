// Work counters of the generators (Test 1b AC2.1): what the millisecond tests of generation
// stood for, as exact values for seed 1337 and ratios between generators. They do not depend
// on the machine's speed; a deliberate change to a generator updates the pins with its reason.
import { describe, expect, it } from 'vitest';
import { findSpawn } from './spawn';
import { ALL_FEATURES, NO_FEATURES, Terrain } from './terrain';
import { TerrainV2 } from './terrainV2';
import { TerrainV3 } from './terrainV3';
import { TerrainV4 } from './terrainV4';
import type { GenStats } from './stats';

const OPTIONS = { terrain: 'balanced', trees: 'few' } as const;
const SEED = 1337;

/** The 15 × 15 chunks around the origin (the phone's default view), after the spawn search. */
function around(make: () => { stats: GenStats; generateChunk(cx: number, cz: number): unknown }) {
  const terrain = make();
  findSpawn(terrain as never);
  const before = { ...terrain.stats };
  for (let cz = -7; cz <= 7; cz++) {
    for (let cx = -7; cx <= 7; cx++) terrain.generateChunk(cx, cz);
  }
  const s = terrain.stats;
  return {
    terrain,
    chunks: s.chunks - before.chunks,
    columns: s.heightColumns - before.heightColumns,
    carved: s.carvedChunks - before.carvedChunks,
    shaft: s.shaftColumns - before.shaftColumns,
  };
}

describe('generator work counters (seed 1337, 15 × 15 chunks)', () => {
  const v2 = around(() => new TerrainV2(SEED, OPTIONS));
  const v3 = around(() => new TerrainV3(SEED, OPTIONS));
  const v4 = around(() => new TerrainV4(SEED, OPTIONS));

  it('pins the noise columns each generator evaluates', () => {
    const v1 = around(() => new Terrain(SEED));
    expect(v1.chunks).toBe(225);
    expect(v1.columns).toBe(58507);
    expect(v2.columns).toBe(58237);
    expect(v3.columns).toBe(62234);
    expect(v4.columns).toBe(62234);
  });

  it('Phase 1 features add no height work (Phase 3 AC1.10)', () => {
    const run = (features: typeof ALL_FEATURES): number => {
      const terrain = new Terrain(5);
      for (let cz = 0; cz < 7; cz++) {
        for (let cx = 0; cx < 7; cx++) terrain.generateChunk(cx, cz, features);
      }
      return terrain.stats.heightColumns;
    };
    expect(run(ALL_FEATURES)).toBeLessThanOrEqual(run(NO_FEATURES) * 1.2);
  });

  it('generator 2 evaluates at most 1.15 × version 1 columns (Phase 7 AC4.3)', () => {
    const one = new Terrain(5);
    const two = new TerrainV2(5, { terrain: 'balanced', trees: 'normal' });
    for (let cz = 0; cz < 7; cz++) {
      for (let cx = 0; cx < 7; cx++) {
        one.generateChunk(cx, cz);
        two.generateChunk(cx, cz);
      }
    }
    expect(two.stats.heightColumns).toBeLessThanOrEqual(one.stats.heightColumns * 1.15);
  });

  it('generator 3 and 4 do at most 1.35 × the height work of generator 2 (AC2.2, B3b AC1.5)', () => {
    expect(v3.columns).toBeLessThanOrEqual(v2.columns * 1.35);
    expect(v4.columns).toBeLessThanOrEqual(v2.columns * 1.35);
    expect(v4.columns).toBe(v3.columns);
  });

  it('pins the cave and shaft work of generators 3 and 4', () => {
    expect(v3.carved).toBe(97);
    expect(v3.shaft).toBe(49);
    expect(v4.carved).toBe(v3.carved);
    expect(v4.shaft).toBe(v3.shaft);
    expect(v2.carved).toBe(0);
    expect(v2.shaft).toBe(0);
  });

  it('pins the cave regions, masks and spans of generator 3 (a region costs once)', () => {
    const caves = (v3.terrain as TerrainV3).caves.stats;
    expect(caves).toEqual({ regions: 36, masks: 232, spans: 144276 });
  });

  it('the first chunk of a world (spawn and spawn shaft) stays cheap (B2a AC2.2)', () => {
    const terrain = new TerrainV3(SEED, OPTIONS);
    terrain.generateChunk(0, 0);
    expect(terrain.stats.heightColumns).toBe(3052);
    expect(terrain.caves.stats).toEqual({ regions: 8, masks: 19, spans: 8536 });
  });
});
