// Work counters of the radar scan (Test 1b AC2.1): what `scanCost.perf.test.ts` stood for, as
// exact cold-scan values for seed 1337 and the same ratios as the plan's ACs.
import { describe, expect, it } from 'vitest';
import { CampPlanner } from '../creatures/camps';
import {
  CHUNK_SIZE,
  MAP_ORE_RANGE,
  MAP_ZOOM_RADII,
  RADAR_CIRCLE_PER_KIND,
  RADAR_FAR_RADIUS,
  RADAR_MAP_CAMPS,
  RADAR_MAP_PLACES,
  RADAR_PLACE_FAR_RADIUS,
  RADAR_RADIUS,
} from '../game/config';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import type { WorldGen } from '../world/generation/worldOptions';
import { World } from '../world/World';
import { MAP_LAYERS, ORE_LAYERS } from './layers/catalogue';
import { PlaceIndex } from './places';
import { resetScanStats, scanRadar, scanStats, worldChestProbe, worldProbe } from './scan';
import { VeinIndex } from './veins';

const MAP_1A = MAP_LAYERS.filter((l) => l.source === 'veins' || l.source === 'places');
const WIDE_PLACES = MAP_ZOOM_RADII[MAP_ZOOM_RADII.length - 1];
const OPTIONS = { terrain: 'balanced', trees: 'few' } as const;

interface Counts {
  /** Ore cell columns looked at, veins in them, columns and place regions built (cold). */
  columns: number;
  veins: number;
  built: number;
  regions: number;
}

/** One cold scan around the spawn of seed 1337: fresh indexes, the counters read after. */
function coldScan(gen: WorldGen, places: boolean, chests: boolean, wide: boolean): Counts {
  const terrain = getTerrain(1337, gen);
  const spawn = findSpawn(terrain);
  const world = new World(1337, gen);
  const r = Math.ceil(64 / CHUNK_SIZE);
  const scx = Math.floor(spawn.x / CHUNK_SIZE);
  const scz = Math.floor(spawn.z / CHUNK_SIZE);
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) world.generate(scx + dx, scz + dz);
  const index = new VeinIndex(1337, gen);
  const placeIndex = places ? new PlaceIndex(1337, gen) : null;
  resetScanStats();
  scanRadar({
    index,
    x: Math.floor(spawn.x),
    y: Math.floor(spawn.y),
    z: Math.floor(spawn.z),
    probe: worldProbe(world),
    kinds: places ? (chests ? (wide ? MAP_LAYERS : MAP_1A) : MAP_LAYERS.slice(0, 4)) : ORE_LAYERS,
    perKind: RADAR_CIRCLE_PER_KIND,
    radius: wide ? MAP_ORE_RANGE : RADAR_RADIUS,
    farRadius: wide ? MAP_ORE_RANGE : RADAR_FAR_RADIUS,
    places: placeIndex,
    placesPerKind: RADAR_MAP_PLACES,
    ...(wide ? { placeRadius: WIDE_PLACES } : {}),
    placeFarRadius: wide ? WIDE_PLACES : RADAR_PLACE_FAR_RADIUS,
    chests: chests ? worldChestProbe(world) : undefined,
    camps: wide ? new CampPlanner(terrain, spawn) : null,
    campsPerKind: RADAR_MAP_CAMPS,
  });
  return {
    columns: scanStats.columns,
    veins: scanStats.veins,
    built: index.built,
    regions: placeIndex?.built ?? 0,
  };
}

describe('radar scan work counters (seed 1337)', () => {
  const g2 = coldScan({ version: 2, options: OPTIONS }, false, false, false);
  const g3 = coldScan({ version: 3, options: OPTIONS }, false, false, false);
  const g3places = coldScan({ version: 3, options: OPTIONS }, true, false, false);
  const g4places = coldScan({ version: 4, options: OPTIONS }, true, false, false);
  const g4chests = coldScan({ version: 4, options: OPTIONS }, true, true, false);
  const g4wide = coldScan({ version: 4, options: OPTIONS }, true, true, true);

  it('pins the cold scan around the spawn (Phase 8B1 AC1.7)', () => {
    expect(g2).toEqual({ columns: 76, veins: 315, built: 60, regions: 0 });
    expect(g3).toEqual({ columns: 76, veins: 314, built: 60, regions: 0 });
    expect(g3places).toEqual({ columns: 76, veins: 314, built: 60, regions: 4 });
    expect(g4places).toEqual({ columns: 76, veins: 314, built: 60, regions: 4 });
    expect(g4chests).toEqual({ columns: 76, veins: 314, built: 60, regions: 36 });
    expect(g4wide).toEqual({ columns: 76, veins: 314, built: 60, regions: 38 });
  });

  it('a generator 3 scan builds at most 1.5 × generator 2 (Phase 8B2a AC2.4)', () => {
    expect(g3.built).toBeLessThanOrEqual(g2.built * 1.5);
    expect(g3.columns).toBeLessThanOrEqual(g2.columns * 1.3);
  });

  it('places cost at most 1.2 × the ores of generator 3 (Phase 8B2b AC5.4)', () => {
    expect(g3places.built).toBeLessThanOrEqual(g3.built * 1.2);
    expect(g3places.columns).toBeLessThanOrEqual(g3.columns * 1.2);
  });

  it('the Chest kind costs at most 1.2 × the scan without it (Phase 8B3b AC5.3)', () => {
    expect(g4chests.built).toBeLessThanOrEqual(g4places.built * 1.2);
    expect(g4chests.columns).toBeLessThanOrEqual(g4places.columns * 1.2);
  });

  it('the widest zoom looks at at most 3 × today’s columns (Map 1a AC3.2, Map 1b AC12.1)', () => {
    expect(g4wide.columns).toBeLessThanOrEqual(g4chests.columns * 3);
  });
});
