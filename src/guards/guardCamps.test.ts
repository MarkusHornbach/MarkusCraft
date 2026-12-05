// Guard camps: one per generator-4 grid shaft in ring ≥ 1, ids, windows, checksums (Phase 9E1 AC1.2, AC1.3).
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, GUARD_TRIP_RADIUS, SAFE_RADIUS } from '../game/config';
import {
  type Camp,
  CampPlanner,
  campPlanner,
  creatureIdOf,
  TEST_CAMP_BASE,
} from '../creatures/camps';
import { guardCampChecksum } from '../creatures/checksum';
import { SpeciesId, ringOf } from '../creatures/species';
import { tierOf } from '../enemies/tiers';
import { CAMP_SEEDS, campWorlds } from '../testing/campWorlds';
import { Block } from '../world/blocks';
import { shaftChestCell } from '../world/generation/shafts';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { TerrainV4 } from '../world/generation/terrainV4';
import { TERRAIN_SHAPES, type WorldGen } from '../world/generation/worldOptions';
import { GUARD_CAMP_BASE, guardCampId, isGuardCampId, nearestGuardCamp } from './guardCamps';
import { stairCellAt } from './chamber';
import { shaftBlock } from '../world/generation/shafts';

/**
 * Guard camps within 480 of seed 1337's spawn for the three generator-4 presets (few
 * trees). A deliberate change of the shafts or the guard rule updates them and says why.
 */
const GUARD_CHECKSUMS_1337: Readonly<Record<string, number>> = {
  flat: 1696114144,
  balanced: 2184216234,
  hilly: 1790479853,
};

const gen4 = (terrain: 'flat' | 'balanced' | 'hilly'): WorldGen => ({
  version: 4,
  options: { terrain, trees: 'few' },
});

function guardsIn(planner: CampPlanner, x0: number, z0: number, x1: number, z1: number): Camp[] {
  const out: Camp[] = [];
  planner.guards.campsIn(x0, z0, x1, z1, out);
  return out;
}

describe('guard camps (Phase 9E1 AC1.2)', () => {
  it('Phase 9E1 AC1.2: pins the guard checksums of seed 1337 (generator 4)', () => {
    for (const t of TERRAIN_SHAPES) {
      expect(guardCampChecksum(campPlanner(1337, gen4(t))), t).toBe(GUARD_CHECKSUMS_1337[t]);
    }
  });

  it('Phase 9E1 AC1.2: every guard camp is a grid shaft in ring ≥ 1, home beside the chest, count 1, tier by ring', () => {
    let count = 0;
    let tier2 = 0;
    for (const seed of [...CAMP_SEEDS]) {
      for (const t of TERRAIN_SHAPES) {
        const planner = campPlanner(seed, gen4(t));
        const terrain = planner.terrain as TerrainV4;
        const { x, z } = planner.spawn;
        const r = 480;
        for (const c of guardsIn(planner, x - r, z - r, x + r, z + r)) {
          count++;
          const g = c.guard;
          expect(g).toBeDefined();
          if (!g) continue;
          const s = terrain.shafts.shaftAt(g.shaftX, g.shaftZ);
          expect(s?.spawn).toBe(false);
          expect(s?.floor).toBe(g.floorY);
          const d = Math.hypot(g.shaftX - x, g.shaftZ - z);
          expect(d).toBeGreaterThanOrEqual(SAFE_RADIUS);
          expect(c.ring).toBe(ringOf(d));
          expect(c.tier).toBe(tierOf(c.ring));
          if (c.tier === 2) tier2++;
          expect(c.species).toBe(SpeciesId.CRAGKEEPER);
          expect(c.count).toBe(1);
          expect(isGuardCampId(c.id)).toBe(true);
          // The home is the chamber cell diagonal to the chest.
          if (s) {
            const chest = shaftChestCell(s);
            expect([c.x - chest.x, c.z - chest.z]).toEqual([1, -1]);
          }
        }
        // Never the spawn shaft.
        const own = terrain.shafts.spawnShaft();
        if (own) expect(planner.guards.campAt(own.x, own.z)).toBeNull();
      }
    }
    expect(count).toBeGreaterThan(20);
    expect(tier2).toBeGreaterThan(0);
  });

  it('Phase 9E1 AC1.2: the home cell is chamber air on the stone bricks next to the chest', () => {
    const planner = campPlanner(1337, gen4('balanced'));
    const terrain = planner.terrain;
    const { x, z } = planner.spawn;
    const camps = guardsIn(planner, x - 300, z - 300, x + 300, z + 300);
    expect(camps.length).toBeGreaterThan(0);
    for (const c of camps.slice(0, 3)) {
      const cx = Math.floor(c.x / CHUNK_SIZE);
      const cz = Math.floor(c.z / CHUNK_SIZE);
      const blocks = terrain.generateChunk(cx, cz);
      const at = (y: number): number =>
        blocks[
          c.x - cx * CHUNK_SIZE + (c.z - cz * CHUNK_SIZE) * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE
        ];
      const floor = c.guard?.floorY ?? 0;
      expect(at(floor - 1)).toBe(Block.STONE_BRICKS);
      for (let y = floor; y < floor + 3; y++) expect(at(y)).toBe(Block.AIR);
    }
  });

  it('none on generators 1–3', () => {
    for (const w of campWorlds()) {
      if (w.gen.version === 4) continue;
      const planner = campPlanner(w.seed, w.gen);
      const { x, z } = planner.spawn;
      expect(guardsIn(planner, x - 600, z - 600, x + 600, z + 600), w.name).toEqual([]);
      expect(planner.guards.active).toBe(false);
    }
  });

  it('is independent of the query window, the order and the cache', () => {
    const gen = gen4('balanced');
    const terrain = getTerrain(2024, gen);
    const spawn = findSpawn(terrain);
    const a = new CampPlanner(terrain, spawn);
    const whole = guardsIn(a, -700, -700, 700, 700);
    expect(whole.length).toBeGreaterThan(2);
    const b = new CampPlanner(terrain, spawn);
    const pieces: Camp[] = [];
    for (let z = 560; z >= -700; z -= 140) {
      for (let x = 560; x >= -700; x -= 140) pieces.push(...guardsIn(b, x, z, x + 139, z + 139));
    }
    const key = (c: Camp): string => JSON.stringify(c);
    expect(pieces.map(key).sort()).toEqual(whole.map(key).sort());
    // campsIn: animal, hostile, then guard camps.
    const all: Camp[] = [];
    a.campsIn(-700, -700, 700, 700, all);
    const guards = all.filter((c) => isGuardCampId(c.id));
    expect(guards).toEqual(whole);
    expect(all.slice(all.length - guards.length)).toEqual(guards);
  });

  it('gives JSON-safe ids between the hostile grid and the test camps', () => {
    expect(guardCampId(0, 0)).toBe(GUARD_CAMP_BASE + 2 ** 20 * 2 ** 21 + 2 ** 20);
    expect(guardCampId(-200_000, -200_000)).toBeGreaterThanOrEqual(2 ** 44);
    expect(guardCampId(200_000, 200_000)).toBeLessThan(TEST_CAMP_BASE);
    expect(Number.isSafeInteger(creatureIdOf(guardCampId(200_000, -200_000), 7))).toBe(true);
    expect(isGuardCampId(TEST_CAMP_BASE)).toBe(false);
  });
});

describe('guard camps on the bot worlds (Phase 9E1 AC1.3)', () => {
  it(`Phase 9E1 AC1.3: every bot world has a guard camp within ${GUARD_TRIP_RADIUS}`, () => {
    for (const seed of CAMP_SEEDS) {
      for (const t of TERRAIN_SHAPES) {
        const planner = campPlanner(seed, gen4(t));
        const { x, z } = planner.spawn;
        const r = GUARD_TRIP_RADIUS;
        const near = guardsIn(planner, x - r, z - r, x + r, z + r).filter(
          (c) => Math.hypot(c.x - x, c.z - z) <= r,
        );
        expect(near.length, `${seed} ${t}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('the nearest guard camp and the stair (Phase 9E1 6.12)', () => {
  it('Phase 9E1 AC8.1 nearestGuardCamp is the closest home within the radius; stairCellAt is a step', () => {
    const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
    const guards = campPlanner(1337, gen).guards;
    const out: Camp[] = [];
    guards.campsIn(-600, -600, 600, 600, out);
    const d = (c: Camp) => Math.hypot(c.x, c.z);
    const near = out.filter((c) => d(c) <= GUARD_TRIP_RADIUS).sort((a, b) => d(a) - d(b));
    expect(nearestGuardCamp(guards, 0, 0, GUARD_TRIP_RADIUS)).toEqual(near[0]);
    expect(nearestGuardCamp(guards, 0, 0, 10)).toBeNull();
    const shaft = guards.shaftOf(near[0]);
    if (!shaft) throw new Error('no shaft');
    for (let y = shaft.floor + 1; y < shaft.top; y++) {
      const cell = stairCellAt(shaft, y);
      if (!cell) throw new Error(`no step at ${y}`);
      expect(shaftBlock(shaft, cell.x, y - 1, cell.z)).toBe(Block.PLANKS);
      expect(shaftBlock(shaft, cell.x, y, cell.z)).not.toBe(Block.PLANKS);
    }
    expect(stairCellAt(shaft, shaft.floor)).toBeNull();
    expect(stairCellAt(shaft, shaft.top + 1)).toBeNull();
  });
});
