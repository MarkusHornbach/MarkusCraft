// Dev tool: camps per world, the spawn camp's distance and the nearest Bramblebuck camp
// over the 40 worlds of the creature tests (Phase 9A1 AC2.2).
// Run: npx vite-node scripts/campStats.ts
import { type Camp, campPlanner } from '../src/creatures/camps';
import { SpeciesId } from '../src/creatures/species';
import { campWorlds } from '../src/testing/campWorlds';

const RADIUS = 160;
let withBuck = 0;
let withSpawnCamp = 0;
const start = performance.now();
console.log('world | camps ≤160 | tufthop | bramblebuck | spawn camp | nearest bramblebuck');
for (const world of campWorlds()) {
  const planner = campPlanner(world.seed, world.gen);
  const { x, z } = planner.spawn;
  const camps: Camp[] = [];
  planner.campsIn(x - RADIUS, z - RADIUS, x + RADIUS, z + RADIUS, camps);
  const near = camps.filter((c) => Math.hypot(c.x - x, c.z - z) <= RADIUS);
  const dist = (c: Camp): number => Math.hypot(c.x - x, c.z - z);
  const own = planner.spawnCamp();
  const bucks = near.filter((c) => c.species === SpeciesId.BRAMBLEBUCK).map(dist);
  const nearest = bucks.length > 0 ? Math.min(...bucks) : null;
  if (nearest !== null) withBuck++;
  if (own) withSpawnCamp++;
  const hops = near.filter((c) => c.species === SpeciesId.TUFTHOP).length;
  console.log(
    `${world.name} | ${near.length} | ${hops} | ${bucks.length} | ${
      own ? dist(own).toFixed(0) : 'none'
    } | ${nearest === null ? 'none' : nearest.toFixed(0)}`,
  );
}
console.log(`spawn camp: ${withSpawnCamp} of 40; Bramblebuck within ${RADIUS}: ${withBuck} of 40`);
console.log(`time ${(performance.now() - start).toFixed(0)} ms`);
