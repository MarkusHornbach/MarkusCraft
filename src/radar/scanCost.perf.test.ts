// Phase 8B1 AC1.7: the cost of a radar scan in Node (warm and cold index, loaded world).
import { describe, it } from 'vitest';
import {
  CHUNK_SIZE,
  MAP_ORE_RANGE,
  MAP_ZOOM_RADII,
  RADAR_CIRCLE_PER_KIND,
  RADAR_FAR_RADIUS,
  RADAR_MAP_PLACES,
  RADAR_PLACE_FAR_RADIUS,
  RADAR_RADIUS,
  RADAR_MAP_CAMPS,
} from '../game/config';
import { CampPlanner } from '../creatures/camps';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { World } from '../world/World';
import type { WorldGen } from '../world/generation/worldOptions';
import { TIMING_ENFORCED, expectFasterThan } from '../testing/timing';
import { MAP_LAYERS, ORE_LAYERS } from './layers/catalogue';
import { PlaceIndex } from './places';
import { scanRadar, worldChestProbe, worldProbe, type ScanInput } from './scan';
import { VeinIndex } from './veins';

/** Map 1a's six layers: the baseline of the scan costs. */
const MAP_1A = MAP_LAYERS.filter((l) => l.source === 'veins' || l.source === 'places');

/** Warm scans per sample in `scanTimes`. */
const WARM_BATCH = 10;

/** The map's widest zoom (Map 1a). */
const WIDE_PLACES = MAP_ZOOM_RADII[MAP_ZOOM_RADII.length - 1];

const GEN = { version: 2, options: { terrain: 'balanced', trees: 'few' } } as const;

describe('radar scan cost', () => {
  it('Phase 8B1 AC1.7 a scan around the spawn stays cheap', () => {
    const spawn = findSpawn(getTerrain(1337, GEN));
    const world = new World(1337, GEN);
    const r = Math.ceil(64 / CHUNK_SIZE);
    const scx = Math.floor(spawn.x / CHUNK_SIZE);
    const scz = Math.floor(spawn.z / CHUNK_SIZE);
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) world.generate(scx + dx, scz + dz);
    const make = (index: VeinIndex): ScanInput => ({
      index,
      x: Math.floor(spawn.x),
      y: Math.floor(spawn.y),
      z: Math.floor(spawn.z),
      probe: worldProbe(world),
      kinds: ORE_LAYERS,
      perKind: RADAR_CIRCLE_PER_KIND,
      radius: RADAR_RADIUS,
      farRadius: RADAR_FAR_RADIUS,
    });
    const warmIndex = new VeinIndex(1337, GEN);
    const time = (index: VeinIndex): number => {
      const start = performance.now();
      scanRadar(make(index));
      return performance.now() - start;
    };
    for (let i = 0; i < 20; i++) {
      time(warmIndex);
      time(new VeinIndex(1337, GEN));
    }
    const warm: number[] = [];
    const cold: number[] = [];
    for (let round = 0; round < 30; round++) {
      warm.push(time(warmIndex));
      cold.push(time(new VeinIndex(1337, GEN)));
    }
    const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1];
    console.log(
      `radar scan: warm best ${Math.min(...warm).toFixed(2)} ms, median ${median(warm).toFixed(2)} ms; cold best ${Math.min(...cold).toFixed(2)} ms, median ${median(cold).toFixed(2)} ms`,
    );
    expectFasterThan(Math.min(...warm), WARM_LIMIT_MS, 'radar.warm');
    expectFasterThan(Math.min(...cold), COLD_LIMIT_MS, 'radar.cold');
  });
});

/**
 * Warm and cold best times of a scan around the spawn of a world of `gen`; with `places`
 * the place kinds too (cold: a new place index as well).
 */
function scanTimes(
  gen: WorldGen,
  places = false,
  chests = false,
  wide = false,
): { warm: number; cold: number } {
  // Map 1b: the widest zoom scans every layer, the animal camps too (a new planner when
  // cold); today's scans keep Map 1a's six layers, so their times stay the baseline.
  const terrain = getTerrain(1337, gen);
  const planner = (): CampPlanner | null =>
    wide ? new CampPlanner(terrain, findSpawn(terrain)) : null;
  const spawn = findSpawn(getTerrain(1337, gen));
  const world = new World(1337, gen);
  const r = Math.ceil(64 / CHUNK_SIZE);
  const scx = Math.floor(spawn.x / CHUNK_SIZE);
  const scz = Math.floor(spawn.z / CHUNK_SIZE);
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) world.generate(scx + dx, scz + dz);
  // A warm scan takes about 0.2 ms, where one run is mostly noise: a warm sample is the mean
  // of `WARM_BATCH` scans in a row (a cold one stays a single scan with fresh indexes).
  const scan = (
    index: VeinIndex,
    placeIndex: PlaceIndex | null,
    camps: CampPlanner | null,
    runs = 1,
  ): number => {
    const start = performance.now();
    for (let run = 0; run < runs; run++) scanOnce(index, placeIndex, camps);
    return (performance.now() - start) / runs;
  };
  const scanOnce = (
    index: VeinIndex,
    placeIndex: PlaceIndex | null,
    camps: CampPlanner | null,
  ): void => {
    scanRadar({
      index,
      x: Math.floor(spawn.x),
      y: Math.floor(spawn.y),
      z: Math.floor(spawn.z),
      probe: worldProbe(world),
      kinds: places ? (chests ? (wide ? MAP_LAYERS : MAP_1A) : MAP_LAYERS.slice(0, 4)) : ORE_LAYERS,
      perKind: RADAR_CIRCLE_PER_KIND,
      // Map 1a's widest zoom: ores to `MAP_ORE_RANGE`, places to the map's 192.
      radius: wide ? MAP_ORE_RANGE : RADAR_RADIUS,
      farRadius: wide ? MAP_ORE_RANGE : RADAR_FAR_RADIUS,
      places: placeIndex,
      placesPerKind: RADAR_MAP_PLACES,
      ...(wide ? { placeRadius: WIDE_PLACES } : {}),
      placeFarRadius: wide ? WIDE_PLACES : RADAR_PLACE_FAR_RADIUS,
      chests: chests ? worldChestProbe(world) : undefined,
      camps,
      campsPerKind: RADAR_MAP_CAMPS,
    });
  };
  const fresh = (): PlaceIndex | null => (places ? new PlaceIndex(1337, gen) : null);
  const warmIndex = new VeinIndex(1337, gen);
  const warmPlaces = fresh();
  const warmCamps = planner();
  let warm = Infinity;
  let cold = Infinity;
  for (let i = 0; i < (TIMING_ENFORCED ? 10 : 0); i++) {
    scan(warmIndex, warmPlaces, warmCamps, WARM_BATCH);
    scan(new VeinIndex(1337, gen), fresh(), planner());
  }
  for (let i = 0; i < (TIMING_ENFORCED ? 30 : 1); i++) {
    warm = Math.min(warm, scan(warmIndex, warmPlaces, warmCamps, WARM_BATCH));
    cold = Math.min(cold, scan(new VeinIndex(1337, gen), fresh(), planner()));
  }
  return { warm, cold };
}

describe('radar scan cost on generator 3', () => {
  it('Phase 8B2a AC2.4 a scan costs at most 1.5 × (cold) and 1.3 × (warm) generator 2', () => {
    const options = { terrain: 'balanced', trees: 'few' } as const;
    // Each side measured twice, in turn; the best of each counts.
    let two = { warm: Infinity, cold: Infinity };
    let three = { warm: Infinity, cold: Infinity };
    for (let round = 0; round < (TIMING_ENFORCED ? 2 : 1); round++) {
      const a = scanTimes({ version: 2, options });
      const b = scanTimes({ version: 3, options });
      two = { warm: Math.min(two.warm, a.warm), cold: Math.min(two.cold, a.cold) };
      three = { warm: Math.min(three.warm, b.warm), cold: Math.min(three.cold, b.cold) };
    }
    console.log(
      `radar scan generator 2 → 3: warm ${two.warm.toFixed(2)} → ${three.warm.toFixed(2)} ms, cold ${two.cold.toFixed(2)} → ${three.cold.toFixed(2)} ms`,
    );
    expectFasterThan(three.cold, two.cold * 1.5, 'radar.g3.cold');
    expectFasterThan(three.warm, two.warm * 1.3, 'radar.g3.warm');
  });
});

describe('radar scan cost with places', () => {
  it('Phase 8B2b AC5.4 a scan with places costs at most 1.2 × the generator 3 scan of B2a (cold and warm)', () => {
    const gen: WorldGen = { version: 3, options: { terrain: 'balanced', trees: 'few' } };
    let ores = { warm: Infinity, cold: Infinity };
    let all = { warm: Infinity, cold: Infinity };
    // Four rounds like AC5.3: since Map 1a's ring walks the places add about 0.003 ms to a
    // 0.2 ms scan, so the two sides differ by little and a busy machine shifts one of them.
    for (let round = 0; round < (TIMING_ENFORCED ? 4 : 1); round++) {
      const a = scanTimes(gen, false);
      const b = scanTimes(gen, true);
      ores = { warm: Math.min(ores.warm, a.warm), cold: Math.min(ores.cold, a.cold) };
      all = { warm: Math.min(all.warm, b.warm), cold: Math.min(all.cold, b.cold) };
    }
    console.log(
      `radar scan generator 3, ores → with places: warm ${ores.warm.toFixed(2)} → ${all.warm.toFixed(2)} ms, cold ${ores.cold.toFixed(2)} → ${all.cold.toFixed(2)} ms`,
    );
    expectFasterThan(all.cold, ores.cold * 1.2, 'radar.ores.cold');
    expectFasterThan(all.warm, ores.warm * 1.2, 'radar.ores.warm');
  });
});

describe('radar scan cost with chests', () => {
  it('Phase 8B3b AC5.3 a generator 4 scan with the Chest kind costs at most 1.2 × the scan without it', () => {
    const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
    let without = { warm: Infinity, cold: Infinity };
    let withChests = { warm: Infinity, cold: Infinity };
    // Four rounds: the two sides differ by little and a busy machine shifts one of them.
    for (let round = 0; round < (TIMING_ENFORCED ? 4 : 1); round++) {
      const a = scanTimes(gen, true, false);
      const b = scanTimes(gen, true, true);
      without = { warm: Math.min(without.warm, a.warm), cold: Math.min(without.cold, a.cold) };
      withChests = {
        warm: Math.min(withChests.warm, b.warm),
        cold: Math.min(withChests.cold, b.cold),
      };
    }
    console.log(
      `radar scan generator 4, places → with chests: warm ${without.warm.toFixed(2)} → ${withChests.warm.toFixed(2)} ms, cold ${without.cold.toFixed(2)} → ${withChests.cold.toFixed(2)} ms`,
    );
    expectFasterThan(withChests.cold, without.cold * 1.2, 'radar.chests.cold');
    expectFasterThan(withChests.warm, without.warm * 1.2, 'radar.chests.warm');
  });
});

/** At least three times the measured median (numbers in docs/phase-8b1-report.md). */
const WARM_LIMIT_MS = 10;
const COLD_LIMIT_MS = 80;

describe('radar scan cost at the widest zoom', () => {
  it('Map 1a AC3.2 Map 1b AC12.1 ores to 96, places and animal camps to 192 cost at most 3 × today’s warm scan, cold ≤ 60 ms', () => {
    const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
    let today = { warm: Infinity, cold: Infinity };
    let wide = { warm: Infinity, cold: Infinity };
    for (let round = 0; round < (TIMING_ENFORCED ? 3 : 1); round++) {
      const a = scanTimes(gen, true, true);
      const b = scanTimes(gen, true, true, true);
      today = { warm: Math.min(today.warm, a.warm), cold: Math.min(today.cold, a.cold) };
      wide = { warm: Math.min(wide.warm, b.warm), cold: Math.min(wide.cold, b.cold) };
    }
    console.log(
      `radar scan generator 4, today → widest zoom: warm ${today.warm.toFixed(2)} → ${wide.warm.toFixed(2)} ms, cold ${today.cold.toFixed(2)} → ${wide.cold.toFixed(2)} ms`,
    );
    expectFasterThan(wide.warm, today.warm * 3, 'radar.wide.warm');
    expectFasterThan(wide.cold, 60, 'radar.wide.cold');
  });
});
