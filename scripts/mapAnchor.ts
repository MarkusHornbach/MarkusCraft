// Dev tool: finds the `mapView` anchor of the lab scenario `map` (Map 1a, plan 6.14): a dry
// surface cell 130–165 blocks from the spawn of seed 1337, generator 4 (Balanced, Few) with
// coal and iron within 48, a shaft, a cave and a chest within 96 and a hostile camp, the
// ring-1 border and the spawn within 192, and (Map 1b) a camp of both animal species within
// 192 (horizontal distances). Prints the cell that misses
// the fewest (ties: nearest to the middle of the band, then x, then z) as an offset.
// Run: npx vite-node scripts/mapAnchor.ts
import { SAFE_RADIUS } from '../src/game/config';
import { campPlanner } from '../src/creatures/camps';
import { MAP_LAYERS } from '../src/radar/layers/catalogue';
import { PlaceIndex } from '../src/radar/places';
import { scanRadar } from '../src/radar/scan';
import { VeinIndex } from '../src/radar/veins';
import { findSpawn } from '../src/world/generation/spawn';
import { getTerrain } from '../src/world/generation/terrain';
import { DEFAULT_WORLD_OPTIONS, type WorldGen } from '../src/world/generation/worldOptions';

const SEED = 1337;
const GEN: WorldGen = { version: 4, options: DEFAULT_WORLD_OPTIONS };
const NEAR = 130;
const FAR = 165;
const STEP = 3;
/** Horizontal reach each layer has to be found in. */
const WANT: Record<string, number> = {
  coal: 48,
  iron: 48,
  shaft: 96,
  cave: 96,
  chest: 96,
  camp: 192,
  animal1: 192,
  animal2: 192,
};

const terrain = getTerrain(SEED, GEN);
const spawn = findSpawn(terrain);
const sx = Math.floor(spawn.x);
const sz = Math.floor(spawn.z);
const veins = new VeinIndex(SEED, GEN);
const places = new PlaceIndex(SEED, GEN);

interface Candidate {
  dx: number;
  dz: number;
  misses: string[];
  dist: number;
}
let best: Candidate | null = null;
let looked = 0;
const nearestOf = (scan: ReturnType<typeof scanRadar>, key: string): number => {
  let d = Infinity;
  for (const e of scan.entries) if (e.kind === key) d = Math.min(d, Math.hypot(e.dx, e.dz));
  return d;
};
for (let dz = -FAR; dz <= FAR; dz += STEP) {
  for (let dx = -FAR; dx <= FAR; dx += STEP) {
    const dist = Math.hypot(dx, dz);
    if (dist < NEAR || dist > FAR) continue;
    const x = sx + dx;
    const z = sz + dz;
    if (terrain.isUnderWater(x, z)) continue;
    looked++;
    const scan = scanRadar({
      index: veins,
      x,
      y: terrain.heightAt(x, z) + 1,
      z,
      probe: () => null,
      kinds: MAP_LAYERS,
      perKind: 1,
      radius: 48,
      farRadius: 48,
      places,
      placesPerKind: 8,
      placeRadius: 192,
      placeFarRadius: 192,
      camps: campPlanner(SEED, GEN),
      campsPerKind: 8,
    });
    const misses = Object.keys(WANT).filter((k) => !(nearestOf(scan, k) <= WANT[k]));
    if (Math.abs(dist - SAFE_RADIUS) > 192) misses.push('ring-1 border');
    const c: Candidate = { dx, dz, misses, dist };
    const mid = (NEAR + FAR) / 2;
    if (
      best === null ||
      c.misses.length < best.misses.length ||
      (c.misses.length === best.misses.length && Math.abs(dist - mid) < Math.abs(best.dist - mid))
    )
      best = c;
  }
}
console.log(`spawn ${sx}, ${sz}; ${looked} cells looked at`);
if (best) {
  console.log(
    `best offset { x: ${best.dx}, z: ${best.dz} } at ${best.dist.toFixed(1)} blocks, misses: ${best.misses.join(', ') || 'none'}`,
  );
}
