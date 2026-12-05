// Dev tool: camps per world, the spawn camp's distance and the nearest Bramblebuck camp
// over the 40 worlds of the creature tests (Phase 9A1 AC2.2).
// With `--bot`: the nearest Tufthop and Bramblebuck camp from the spawn on the bot's 12
// worlds (generator 4, trees "Few"; Phase 9C1 step 1, AC6.1).
// With `--hostile`: the nearest tier-1 and tier-2 hostile camp from the spawn on the bot's
// 12 worlds (Phase 9D1 step 1, AC1.3; the bot fights within `FIGHT_CAMP_RADIUS` 320).
// With `--guards`: the nearest guard camp per tier from the spawn on the bot's 12 worlds
// (Phase 9E1 step 1, AC1.3; the bot looks within `GUARD_TRIP_RADIUS` 480).
// Run: npx vite-node scripts/campStats.ts [--bot | --hostile | --guards]
import { type Camp, campPlanner } from '../src/creatures/camps';
import { SpeciesId } from '../src/creatures/species';
import { GUARD_TRIP_RADIUS } from '../src/game/config';
import { CAMP_SEEDS, campWorlds } from '../src/testing/campWorlds';
import { TERRAIN_SHAPES } from '../src/world/generation/worldOptions';

if (process.argv.includes('--guards')) {
  const far = 960;
  let within = 0;
  console.log('world | nearest tier 1 (floor) | nearest tier 2 (floor) | guard camps within 480');
  for (const seed of CAMP_SEEDS) {
    for (const terrain of TERRAIN_SHAPES) {
      const planner = campPlanner(seed, { version: 4, options: { terrain, trees: 'few' } });
      const { x, z } = planner.spawn;
      const camps: Camp[] = [];
      planner.guards.campsIn(x - far, z - far, x + far, z + far, camps);
      const dist = (c: Camp): number => Math.hypot(c.x - x, c.z - z);
      const nearest = (tier: number): Camp | null => {
        const list = camps.filter((c) => c.tier === tier).sort((a, b) => dist(a) - dist(b));
        return list[0] ?? null;
      };
      const f = (c: Camp | null): string =>
        c === null ? 'none' : `${dist(c).toFixed(0)} (${c.guard?.floorY ?? '?'})`;
      const t1 = nearest(1);
      const t2 = nearest(2);
      const near = camps.filter((c) => dist(c) <= GUARD_TRIP_RADIUS).length;
      if (near > 0) within++;
      console.log(`${seed} ${terrain} | ${f(t1)} | ${f(t2)} | ${near}`);
    }
  }
  console.log(`a guard camp within ${GUARD_TRIP_RADIUS}: ${within} of 12`);
  process.exit(0);
}

if (process.argv.includes('--hostile')) {
  const far = 640;
  const fight = 320;
  let tier1Near = 0;
  console.log('world | nearest tier 1 | nearest tier 2 | hostile camps within 320');
  for (const seed of CAMP_SEEDS) {
    for (const terrain of TERRAIN_SHAPES) {
      const planner = campPlanner(seed, { version: 4, options: { terrain, trees: 'few' } });
      const { x, z } = planner.spawn;
      const camps: Camp[] = [];
      planner.hostile.campsIn(x - far, z - far, x + far, z + far, camps);
      const dist = (c: Camp): number => Math.hypot(c.x - x, c.z - z);
      const nearest = (tier: number): number | null => {
        const d = camps.filter((c) => c.tier === tier).map(dist);
        return d.length > 0 ? Math.min(...d) : null;
      };
      const t1 = nearest(1);
      const t2 = nearest(2);
      if (t1 !== null && t1 <= fight) tier1Near++;
      const f = (v: number | null): string => (v === null ? 'none' : v.toFixed(0));
      const within = camps.filter((c) => dist(c) <= fight).length;
      console.log(`${seed} ${terrain} | ${f(t1)} | ${f(t2)} | ${within}`);
    }
  }
  console.log(`tier-1 camp within ${fight}: ${tier1Near} of 12`);
  process.exit(0);
}

if (process.argv.includes('--bot')) {
  const far = 256;
  let both = 0;
  console.log('world | nearest tufthop | nearest bramblebuck (within 256)');
  for (const seed of CAMP_SEEDS) {
    for (const terrain of TERRAIN_SHAPES) {
      const planner = campPlanner(seed, { version: 4, options: { terrain, trees: 'few' } });
      const { x, z } = planner.spawn;
      const camps: Camp[] = [];
      planner.campsIn(x - far, z - far, x + far, z + far, camps);
      const own = planner.spawnCamp();
      if (own) camps.push(own);
      const nearest = (species: number): number | null => {
        const d = camps
          .filter((c) => c.species === species)
          .map((c) => Math.hypot(c.x - x, c.z - z))
          .filter((v) => v <= far);
        return d.length > 0 ? Math.min(...d) : null;
      };
      const hop = nearest(SpeciesId.TUFTHOP);
      const buck = nearest(SpeciesId.BRAMBLEBUCK);
      if (hop !== null && buck !== null) both++;
      const f = (v: number | null): string => (v === null ? 'none' : v.toFixed(0));
      console.log(`${seed} ${terrain} | ${f(hop)} | ${f(buck)}`);
    }
  }
  console.log(`both within ${far}: ${both} of 12`);
  process.exit(0);
}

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
