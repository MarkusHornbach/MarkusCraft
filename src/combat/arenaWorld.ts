// The duel simulator's arena (Balance 1): a flat stone floor, open on all sides, no water.
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE, CHUNK_VOLUME } from '../game/config';
import { Block } from '../world/blocks';
import { blockIndex, createChunk } from '../world/chunk';
import type { TerrainSource } from '../world/generation/terrain';
import { World } from '../world/World';

/** The arena's feet height (the floor's top block is at `ARENA_G − 1`). */
export const ARENA_G = 40;

function floorBlocks(): Uint8Array {
  const blocks = new Uint8Array(CHUNK_VOLUME);
  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      blocks[blockIndex(lx, 0, lz)] = Block.BEDROCK;
      for (let y = 1; y < ARENA_G; y++) blocks[blockIndex(lx, y, lz)] = Block.STONE;
    }
  }
  return blocks;
}

/** The arena as terrain data: the camp planner's view (no natural camps are asked for). */
function arenaTerrain(): TerrainSource {
  return {
    seed: 1,
    heightAt: () => ARENA_G - 1,
    isUnderWater: () => false,
    isGrass: () => false,
    isRock: () => true,
    treeAt: () => 0,
    oreHost: () => false,
    generateChunk: () => floorBlocks(),
  };
}

export interface Arena {
  world: World;
  view: CreatureWorld;
  sim: CreatureSim;
}

/**
 * The arena: (2r + 1)² chunks of stone around the origin (r 3: 112 blocks across) and a
 * creature sim with test camps only. Not lit: nothing in a duel reads light.
 */
export function arenaWorld(r = 3): Arena {
  const world = new World(1);
  const blocks = floorBlocks();
  for (let cz = -r; cz <= r; cz++) {
    for (let cx = -r; cx <= r; cx++) world.addChunk(createChunk(cx, cz, blocks.slice()));
  }
  const planner = new CampPlanner(arenaTerrain(), { x: 0, y: ARENA_G, z: 0 }, undefined, false);
  return { world, view: creatureWorldOf(world), sim: new CreatureSim(planner) };
}
