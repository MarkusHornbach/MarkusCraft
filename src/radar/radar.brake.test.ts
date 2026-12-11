// Emergency brake of the radar scan (Test 1b, plan 6.2): a warm scan costs less than 3 × its
// baseline (0.4 ms) and a cold one less than 3 × (5.5 ms).
import { describe, it } from 'vitest';
import { CHUNK_SIZE, RADAR_CIRCLE_PER_KIND, RADAR_FAR_RADIUS, RADAR_RADIUS } from '../game/config';
import { bestOf, expectBrake, timeOf } from '../testing/timing';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { World } from '../world/World';
import { ORE_LAYERS } from './layers/catalogue';
import { scanRadar, worldProbe } from './scan';
import { VeinIndex } from './veins';

const GEN = { version: 2, options: { terrain: 'balanced', trees: 'few' } } as const;

describe('brake: radar scan', () => {
  it('a warm and a cold scan stay within 3 × their baselines', () => {
    const spawn = findSpawn(getTerrain(1337, GEN));
    const world = new World(1337, GEN);
    const r = Math.ceil(64 / CHUNK_SIZE);
    const scx = Math.floor(spawn.x / CHUNK_SIZE);
    const scz = Math.floor(spawn.z / CHUNK_SIZE);
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) world.generate(scx + dx, scz + dz);
    const scan = (index: VeinIndex): number =>
      timeOf(() =>
        scanRadar({
          index,
          x: Math.floor(spawn.x),
          y: Math.floor(spawn.y),
          z: Math.floor(spawn.z),
          probe: worldProbe(world),
          kinds: ORE_LAYERS,
          perKind: RADAR_CIRCLE_PER_KIND,
          radius: RADAR_RADIUS,
          farRadius: RADAR_FAR_RADIUS,
        }),
      );
    const warmIndex = new VeinIndex(1337, GEN);
    const warm = bestOf(15, () => scan(warmIndex));
    const cold = bestOf(15, () => scan(new VeinIndex(1337, GEN)));
    expectBrake(warm, 1.2, 'radar.warm');
    expectBrake(cold, 16.5, 'radar.cold');
  });
});
