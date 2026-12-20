// Dev tool: finds the sites of the lab scenarios `leaf-decay` and `campfire` (Camp 1a, plan 4.4):
// two trees of seed 1337, generator 4 (Balanced, Many) whose canopies overlap, within 12 blocks
// of the spawn, with a clear stand cell three blocks from the first one on the side away from
// the second. Prints the offsets from the spawn's feet cell.
// Run: npx vite-node scripts/campSites.ts
import { Block } from '../src/world/blocks';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { findSpawn } from '../src/world/generation/spawn';
import { getTerrain } from '../src/world/generation/terrain';
import type { WorldGen } from '../src/world/generation/worldOptions';

const SEED = 1337;
const GEN: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'many' } };
const REACH = 12;

const terrain = getTerrain(SEED, GEN);
const spawn = findSpawn(terrain);
const blocks = new ScenarioBlocks(SEED, GEN);

interface Tree {
  x: number;
  z: number;
  ground: number;
  top: number;
}

const trees: Tree[] = [];
for (let dz = -REACH; dz <= REACH; dz++) {
  for (let dx = -REACH; dx <= REACH; dx++) {
    const x = spawn.x + dx;
    const z = spawn.z + dz;
    const ground = blocks.surfaceY(x, z);
    if (blocks.get(x, ground, z) !== Block.LOG) continue;
    // surfaceY skips leaves but not logs: this column's highest solid is a log (a trunk top).
    let base = ground;
    while (blocks.get(x, base - 1, z) === Block.LOG) base--;
    trees.push({ x, z, ground: base - 1, top: ground });
  }
}
console.log(`spawn ${spawn.x},${spawn.y},${spawn.z}; trees: ${trees.length}`);
for (const a of trees) {
  for (const b of trees) {
    const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
    if (a === b || d < 3 || d > 4) continue;
    // Stand three blocks from A on the side away from B (along the larger axis).
    const sx = Math.abs(a.x - b.x) >= Math.abs(a.z - b.z) ? -Math.sign(a.x - b.x) : 0;
    const sz = sx === 0 ? -Math.sign(a.z - b.z) : 0;
    const stand = { x: a.x + sx * 3, z: a.z + sz * 3 };
    const sy = blocks.surfaceY(stand.x, stand.z) + 1;
    const free = [0, 1].every((h) => blocks.get(stand.x, sy + h, stand.z) === Block.AIR);
    const clear = [1, 2].every((i) => blocks.get(a.x + sx * i, sy, a.z + sz * i) === Block.AIR);
    if (!free || !clear) continue;
    console.log(
      `A ${a.x - spawn.x},${a.z - spawn.z} (ground ${a.ground - spawn.y}, top ${a.top - spawn.y}) ` +
        `B ${b.x - spawn.x},${b.z - spawn.z} d=${d} stand ${stand.x - spawn.x},${sy - spawn.y},${stand.z - spawn.z}`,
    );
  }
}
