// Hostile camps: the safe zone, the spacing, tiers, windows and checksums (Phase 9D1 AC1.2).
import { describe, expect, it } from 'vitest';
import { HOSTILE_CAMP_SPACING, SAFE_RADIUS } from '../game/config';
import {
  type Camp,
  CampPlanner,
  campPlanner,
  creatureIdOf,
  TEST_CAMP_BASE,
} from '../creatures/camps';
import { hostileCampChecksum } from '../creatures/checksum';
import { SpeciesId } from '../creatures/species';
import { campWorlds } from '../testing/campWorlds';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN, type WorldGen } from '../world/generation/worldOptions';
import { HOSTILE_CAMP_BASE, hostileCampId, isHostileCampId } from './hostileCamps';
import { tierOf } from './tiers';

/**
 * Hostile camps within 448 of seed 1337's spawn (balanced, few trees on 2–4; 3 and 4
 * equal 2, as the animal camps). A deliberate
 * change of the hostile grid updates them and says why in its report.
 */
const HOSTILE_CHECKSUMS_1337: Readonly<Record<number, number>> = {
  1: 3050572893,
  2: 3468736773,
  3: 3468736773,
  4: 3468736773,
};

const balanced = (version: 2 | 3 | 4): WorldGen => ({
  version,
  options: { terrain: 'balanced', trees: 'few' },
});

function hostileIn(planner: CampPlanner, x0: number, z0: number, x1: number, z1: number): Camp[] {
  const out: Camp[] = [];
  planner.hostile.campsIn(x0, z0, x1, z1, out);
  return out;
}

describe('hostile camps (Phase 9D1 AC1.2)', () => {
  it('Phase 9D1 AC1.2: pins the hostile checksums of seed 1337 for generators 1–4', () => {
    expect(hostileCampChecksum(campPlanner(1337, CLASSIC_GEN))).toBe(HOSTILE_CHECKSUMS_1337[1]);
    for (const v of [2, 3, 4] as const) {
      expect(hostileCampChecksum(campPlanner(1337, balanced(v)))).toBe(HOSTILE_CHECKSUMS_1337[v]);
    }
  });

  it('Phase 9D1 AC1.2: on the 40 worlds none lies in the safe zone or near an animal camp, tiers follow the ring', () => {
    let count = 0;
    let tier2 = 0;
    for (const w of campWorlds()) {
      const planner = campPlanner(w.seed, w.gen);
      const { x, z } = planner.spawn;
      const r = 448;
      for (const c of hostileIn(planner, x - r, z - r, x + r, z + r)) {
        count++;
        const d = Math.hypot(c.x - x, c.z - z);
        expect(d, w.name).toBeGreaterThanOrEqual(SAFE_RADIUS);
        expect(c.ring).toBeGreaterThanOrEqual(1);
        expect(c.tier).toBe(tierOf(c.ring));
        if (c.tier === 2) tier2++;
        expect(c.species).toBe(SpeciesId.SNARLSTUMP);
        expect(c.count).toBeGreaterThanOrEqual(2);
        expect(c.count).toBeLessThanOrEqual(3);
        expect(isHostileCampId(c.id)).toBe(true);
        const s = HOSTILE_CAMP_SPACING;
        const animals: Camp[] = [];
        planner.animalCampsIn(c.x - s, c.z - s, c.x + s, c.z + s, animals);
        for (const a of animals) expect(Math.hypot(a.x - c.x, a.z - c.z)).toBeGreaterThan(s);
      }
    }
    expect(count).toBeGreaterThan(100);
    expect(tier2).toBeGreaterThan(0);
  });

  it('is independent of the query window, the order and the cache', () => {
    const gen = balanced(4);
    const terrain = getTerrain(42, gen);
    const spawn = findSpawn(terrain);
    const a = new CampPlanner(terrain, spawn);
    const whole = hostileIn(a, -500, -500, 500, 500);
    expect(whole.length).toBeGreaterThan(0);
    const b = new CampPlanner(terrain, spawn);
    const pieces: Camp[] = [];
    for (let z = 400; z >= -500; z -= 100) {
      for (let x = 400; x >= -500; x -= 100) pieces.push(...hostileIn(b, x, z, x + 99, z + 99));
    }
    const key = (c: Camp): string => JSON.stringify(c);
    expect(pieces.map(key).sort()).toEqual(whole.map(key).sort());
    expect(hostileIn(a, -500, -500, 500, 500)).toEqual(whole);
    // campsIn holds the animal camps, then the hostile ones.
    const all: Camp[] = [];
    a.campsIn(-500, -500, 500, 500, all);
    expect(all.filter((c) => isHostileCampId(c.id))).toEqual(whole);
  });

  it('gives JSON-safe ids between the animal grid and the test camps', () => {
    expect(hostileCampId(0, 0)).toBe(HOSTILE_CAMP_BASE + 2 ** 20 * 2 ** 21 + 2 ** 20);
    expect(hostileCampId(-400_000, -400_000)).toBeGreaterThan(2 ** 42);
    expect(hostileCampId(400_000, 400_000)).toBeLessThan(TEST_CAMP_BASE);
    expect(Number.isSafeInteger(creatureIdOf(hostileCampId(400_000, -400_000), 7))).toBe(true);
    expect(isHostileCampId(TEST_CAMP_BASE)).toBe(false);
  });

  it('a planner without natural camps has no hostile camps either', () => {
    const terrain = getTerrain(1337, CLASSIC_GEN);
    const planner = new CampPlanner(terrain, findSpawn(terrain), undefined, false);
    const out: Camp[] = [];
    planner.campsIn(-1000, -1000, 1000, 1000, out);
    expect(out).toEqual([]);
  });
});
