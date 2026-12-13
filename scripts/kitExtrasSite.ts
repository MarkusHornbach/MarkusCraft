// Dev tool (Story 1a): the site of the test story `kit-extras`. Prints the altar's markers and
// the blocks there, and picks the den's centre: a dry, flat grass column 30–38 blocks from the
// start with a way on foot from the start (no trees within 4), nearest to 34; ties by x, z.
// Run: npx vite-node scripts/kitExtrasSite.ts
import { walkTo } from '../src/bot/walk';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { layoutOf } from '../src/story/baseLayout';
import { storyById } from '../src/story/story';
import { getTerrain } from '../src/world/generation/terrain';

const story = storyById('kit-extras');
if (!story) throw new Error('no kit-extras');
const gen = { version: 5 as const, story: story.id, base: story.base };
const blocks = new ScenarioBlocks(story.seed, gen);
const terrain = getTerrain(story.seed, gen);
const layout = layoutOf(story);
console.log('start', layout.start.join(','));
for (const [name, m] of layout.markers) {
  const [x, y, z] = m.from;
  console.log(
    name,
    m.from.join(','),
    'block',
    blocks.get(x, y, z),
    'below',
    blocks.get(x, y - 1, z),
  );
}
const [sx, sy, sz] = layout.start;
const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
let best: { x: number; z: number; d: number } | null = null;
for (let x = sx - 38; x <= sx + 38; x++) {
  for (let z = sz - 38; z <= sz + 38; z++) {
    const d = Math.hypot(x - sx, z - sz);
    if (d < 30 || d > 38) continue;
    let ok = true;
    const h = terrain.heightAt(x, z);
    for (let dx = -4; dx <= 4 && ok; dx++) {
      for (let dz = -4; dz <= 4 && ok; dz++) {
        if (terrain.isUnderWater(x + dx, z + dz) || terrain.treeAt(x + dx, z + dz) > 0) ok = false;
        if (Math.abs(terrain.heightAt(x + dx, z + dz) - h) > 1) ok = false;
      }
    }
    if (!ok || !terrain.isGrass(x, z)) continue;
    const reach = walkTo(world, { x: sx, y: sy, z: sz }, (gx, _gy, gz) => gx === x && gz === z, {
      maxCells: 20_000,
    });
    if (reach === null) continue;
    const score = Math.abs(d - 34);
    if (!best || score < Math.abs(best.d - 34)) best = { x, z, d };
  }
}
if (!best) throw new Error('no den site');
const y = blocks.surfaceY(best.x, best.z) + 1;
console.log(`den [${best.x}, ${y}, ${best.z}] at ${best.d.toFixed(1)} from the start`);
