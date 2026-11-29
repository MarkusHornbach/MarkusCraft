// Test helper: small hand-made worlds for the creature tests (flat ground, steps, water).
import { CampPlanner } from '../creatures/camps';
import { CreatureSim, type CreatureSimOptions } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE, CHUNK_VOLUME } from '../game/config';
import { Block } from '../world/blocks';
import { blockIndex, createChunk } from '../world/chunk';
import type { TerrainSource } from '../world/generation/terrain';
import { World } from '../world/World';

/** Blocks of a flat chunk: bedrock, stone up to `ground - 2`, grass at `ground - 1`. */
function flatBlocks(ground: number): Uint8Array {
  const blocks = new Uint8Array(CHUNK_VOLUME);
  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      blocks[blockIndex(lx, 0, lz)] = Block.BEDROCK;
      for (let y = 1; y < ground - 1; y++) blocks[blockIndex(lx, y, lz)] = Block.STONE;
      blocks[blockIndex(lx, ground - 1, lz)] = Block.GRASS;
    }
  }
  return blocks;
}

/** Terrain data of the flat world: grass everywhere at `ground - 1`, no trees, no water. */
export function flatTerrain(ground: number, seed = 1): TerrainSource {
  return {
    seed,
    heightAt: () => ground - 1,
    isUnderWater: () => false,
    isGrass: () => true,
    isRock: () => false,
    treeAt: () => 0,
    oreHost: () => false,
    generateChunk: () => flatBlocks(ground),
  };
}

/**
 * A world of (2r + 1)² chunks around the origin: bedrock, stone up to `ground - 2`, grass
 * at `ground - 1`, air above (feet stand at `ground`). Lit, so tests that edit it can check
 * the light.
 */
export function flatWorld(ground: number, r = 2): World {
  const world = new World(1);
  for (let cz = -r; cz <= r; cz++) {
    for (let cx = -r; cx <= r; cx++) world.addChunk(createChunk(cx, cz, flatBlocks(ground)));
  }
  for (let cz = -r + 1; cz <= r - 1; cz++) {
    for (let cx = -r + 1; cx <= r - 1; cx++) world.light(cx, cz);
  }
  return world;
}

/** A sim over a flat world with test camps only (no derived camps). */
export function flatSim(
  ground: number,
  r: number,
  seed = 1,
  options: CreatureSimOptions = {},
): { world: World; view: CreatureWorld; sim: CreatureSim } {
  const world = flatWorld(ground, r);
  const planner = new CampPlanner(
    flatTerrain(ground, seed),
    { x: 0, y: ground, z: 0 },
    undefined,
    false,
  );
  return { world, view: creatureWorldOf(world), sim: new CreatureSim(planner, options) };
}
