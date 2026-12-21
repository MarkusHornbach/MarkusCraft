// Camps: determinism, windows, checksums, the 40-world set, habitats (Phase 9A1 AC1.3, AC2.1–AC2.3).
import { describe, expect, it } from 'vitest';
import { SAFE_RADIUS } from '../game/config';
import { campWorlds } from '../testing/campWorlds';
import { Block } from '../world/blocks';
import { blockIndex, toChunkCoord, toLocalCoord } from '../world/chunk';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN, type WorldGen } from '../world/generation/worldOptions';
import {
  type Camp,
  CampPlanner,
  SPAWN_CAMP_ID,
  SPAWN_CAMP_MAX,
  SPAWN_CAMP_MIN,
  campPlanner,
  campsIn,
  creatureIdOf,
  gridCampId,
} from './camps';
import { campChecksum } from './checksum';
import { SPECIES, type Species, SpeciesId } from './species';

/**
 * Camps within 256 of the spawn of seed 1337 (balanced, few trees on 2–4). A deliberate
 * change of the camp rules updates them and says why in its report. Generators 3 and 4
 * equal 2: no camp centre near the spawn lies on a carved or shaft column.
 */
const CAMP_CHECKSUMS_1337: Readonly<Record<number, number>> = {
  1: 1044664823,
  2: 1507559219,
  3: 1507559219,
  4: 1507559219,
};

const balanced = (version: 2 | 3 | 4): WorldGen => ({
  version,
  options: { terrain: 'balanced', trees: 'few' },
});

function window(planner: CampPlanner, x0: number, z0: number, x1: number, z1: number): Camp[] {
  const out: Camp[] = [];
  planner.campsIn(x0, z0, x1, z1, out);
  return out;
}

describe('camp derivation (Phase 9A1 AC2.1)', () => {
  it('pins the camp checksums of seed 1337 for generators 1–4', () => {
    expect(campChecksum(campPlanner(1337, CLASSIC_GEN))).toBe(CAMP_CHECKSUMS_1337[1]);
    for (const v of [2, 3, 4] as const) {
      expect(campChecksum(campPlanner(1337, balanced(v)))).toBe(CAMP_CHECKSUMS_1337[v]);
    }
  });

  it('is independent of the query window, the order and the cache', () => {
    const gen = balanced(4);
    const terrain = getTerrain(42, gen);
    const spawn = findSpawn(terrain);
    const a = new CampPlanner(terrain, spawn);
    const whole = window(a, -300, -300, 300, 300);
    // Another planner, asked in small windows in reverse order, finds the same camps.
    const b = new CampPlanner(terrain, spawn);
    const pieces: Camp[] = [];
    for (let z = 200; z >= -300; z -= 100) {
      for (let x = 200; x >= -300; x -= 100) pieces.push(...window(b, x, z, x + 99, z + 99));
    }
    const key = (c: Camp): string => JSON.stringify(c);
    expect(pieces.map(key).sort()).toEqual(whole.map(key).sort());
    // Overlapping windows agree on their common camps.
    const left = window(b, -300, -300, 50, 300).filter((c) => c.x >= -50);
    const right = window(a, -50, -300, 300, 300).filter((c) => c.x <= 50);
    expect(left.map(key).sort()).toEqual(right.map(key).sort());
    // Repeated queries give the same order.
    expect(window(a, -300, -300, 300, 300)).toEqual(whole);
  });

  it('campsIn agrees with the planner, also for another spawn', () => {
    const gen = balanced(2);
    const planner = campPlanner(7, gen);
    const out: Camp[] = [];
    campsIn(7, gen, planner.spawn, -200, -200, 200, 200, out);
    expect(out).toEqual(window(planner, -200, -200, 200, 200));
    const moved: Camp[] = [];
    campsIn(7, gen, { x: 500, y: 60, z: 500 }, -200, -200, 200, 200, moved);
    expect(moved.every((c) => c.id !== SPAWN_CAMP_ID)).toBe(true);
  });

  it('gives JSON-safe stable ids', () => {
    expect(gridCampId(0, 0)).toBe(1 + 2 ** 20 * 2 ** 21 + 2 ** 20);
    const far = gridCampId(625_000, -625_000);
    expect(Number.isSafeInteger(creatureIdOf(far, 7))).toBe(true);
    expect(gridCampId(1, 0)).not.toBe(gridCampId(0, 1));
    expect(creatureIdOf(SPAWN_CAMP_ID, 3)).toBe(3);
  });
});

describe('the 40 worlds (Phase 9A1 AC2.2, AC2.3)', () => {
  const worlds = campWorlds();

  it('has 40 worlds', () => {
    expect(worlds.length).toBe(40);
  });

  it('gives every world a Tufthop spawn camp 12–64 from the spawn, and most a Bramblebuck camp within 160', () => {
    let withBuck = 0;
    for (const w of worlds) {
      const planner = campPlanner(w.seed, w.gen);
      const own = planner.spawnCamp();
      expect(own, w.name).not.toBeNull();
      if (!own) continue;
      expect(own.species).toBe(SpeciesId.TUFTHOP);
      const d = Math.hypot(own.x - planner.spawn.x, own.z - planner.spawn.z);
      expect(d).toBeGreaterThanOrEqual(SPAWN_CAMP_MIN - 1);
      expect(d).toBeLessThanOrEqual(SPAWN_CAMP_MAX + 1);
      const { x, z } = planner.spawn;
      const near = window(planner, x - 160, z - 160, x + 160, z + 160);
      if (
        near.some((c) => c.species === SpeciesId.BRAMBLEBUCK && Math.hypot(c.x - x, c.z - z) <= 160)
      ) {
        withBuck++;
      }
    }
    // Measured 31 of 40 (Phase 9A1 report).
    expect(withBuck).toBeGreaterThanOrEqual(30);
  });

  it('puts no camp centre on water, beach, rock, a carved column or a shaft', () => {
    for (const w of worlds.filter((w) => w.seed === 1337 || w.seed === 42)) {
      const planner = campPlanner(w.seed, w.gen);
      const terrain = planner.terrain;
      const { x, z } = planner.spawn;
      for (const c of window(planner, x - 128, z - 128, x + 128, z + 128)) {
        const blocks = terrain.generateChunk(toChunkCoord(c.x), toChunkCoord(c.z));
        const lx = toLocalCoord(c.x);
        const lz = toLocalCoord(c.z);
        const h = terrain.heightAt(c.x, c.z);
        expect(blocks[blockIndex(lx, h, lz)], `${w.name} ${c.x},${c.z}`).toBe(Block.GRASS);
        expect(blocks[blockIndex(lx, h + 1, lz)]).toBe(Block.AIR);
        expect(blocks[blockIndex(lx, h + 2, lz)]).toBe(Block.AIR);
        // No cave mouth or shaft below: solid ground for eight cells.
        for (let y = h - 8; y < h; y++) expect(blocks[blockIndex(lx, y, lz)]).not.toBe(Block.AIR);
      }
    }
  });
});

describe('the safe zone with a hostile test species (Phase 9A1 AC1.3, 9D1)', () => {
  const hostile = (min: number): Species => ({
    ...SPECIES[0],
    id: 200,
    name: 'Test hostile',
    hostile: true,
    rings: { min, max: Infinity },
    // Weighted far above the others, so it takes every meadow it may.
    weight: 100,
  });

  it('never puts a hostile species inside the safe radius, in 40 worlds', () => {
    // Since 9D1 hostile species live on their own grid, which never fills ring 0, even
    // for a table that breaks the rule (`checkSpeciesTable` catches that separately).
    for (const min of [1, 0]) {
      const table = [...SPECIES, hostile(min)];
      let outside = 0;
      for (const w of campWorlds()) {
        const terrain = getTerrain(w.seed, w.gen);
        const planner = new CampPlanner(terrain, campPlanner(w.seed, w.gen).spawn, table);
        const { x, z } = planner.spawn;
        const r = SAFE_RADIUS + 160;
        for (const c of window(planner, x - r, z - r, x + r, z + r)) {
          if (c.species !== 200) continue;
          expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThanOrEqual(SAFE_RADIUS);
          outside++;
        }
      }
      // The test species does appear, only outside.
      expect(outside).toBeGreaterThan(20);
    }
  });

  it('keeps hostile species off the animal grid', () => {
    const w = campWorlds()[1];
    const terrain = getTerrain(w.seed, w.gen);
    const planner = new CampPlanner(terrain, campPlanner(w.seed, w.gen).spawn, [
      ...SPECIES,
      hostile(0),
    ]);
    const { x, z } = planner.spawn;
    const animals: Camp[] = [];
    planner.animalCampsIn(x - 400, z - 400, x + 400, z + 400, animals);
    expect(animals.length).toBeGreaterThan(0);
    expect(animals.every((c) => c.species !== 200 && c.species !== SpeciesId.SNARLSTUMP)).toBe(
      true,
    );
  });
});
