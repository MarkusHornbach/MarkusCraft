// Test helpers for leaf decay: felling a log like the sessions do, finding trees, counting orphans.
import { breakResult } from '../player/interaction';
import { Block } from '../world/blocks';
import type { WorldGen } from '../world/generation/worldOptions';
import { decayedLeaves, isEditedCell } from '../world/leafDecay';
import { World } from '../world/World';

/** Breaks a log the way the sessions do: the decayed leaves go in the same change. */
export function fell(world: World, x: number, y: number, z: number): number[] {
  const decayed = decayedLeaves(world, x, y, z, (kx, ky, kz) =>
    isEditedCell(world.edits, kx, ky, kz),
  );
  world.setBlock(x, y, z, Block.AIR);
  for (let i = 0; i < decayed.length; i += 3) {
    world.setBlock(
      decayed[i],
      decayed[i + 1],
      decayed[i + 2],
      breakResult(world, decayed[i], decayed[i + 1], decayed[i + 2]) ?? 0,
    );
  }
  return decayed;
}

/** Every log cell with a chunk in -1..1, grouped by trunk column, nearest to the origin first. */
export function trees(world: World): [number, number, number][][] {
  const columns = new Map<string, [number, number, number][]>();
  for (let cz = -1; cz <= 1; cz++) {
    for (let cx = -1; cx <= 1; cx++) {
      const chunk = world.getChunk(cx, cz);
      if (!chunk) continue;
      for (let i = 0; i < chunk.blocks.length; i++) {
        if (chunk.blocks[i] !== Block.LOG) continue;
        const x = cx * 16 + (i & 15);
        const z = cz * 16 + ((i >> 4) & 15);
        const key = `${x},${z}`;
        const list = columns.get(key) ?? [];
        list.push([x, i >> 8, z]);
        columns.set(key, list);
      }
    }
  }
  return [...columns.values()].sort(
    (a, b) => a[0][0] ** 2 + a[0][2] ** 2 - (b[0][0] ** 2 + b[0][2] ** 2),
  );
}

/** Leaves of a region with no log in their keep-alive box and no edit: the orphans. */
export function orphans(world: World, x0: number, x1: number, z0: number, z1: number): string[] {
  const out: string[] = [];
  for (let y = 0; y < 100; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        if (world.getBlock(x, y, z) !== Block.LEAVES || isEditedCell(world.edits, x, y, z))
          continue;
        let held = false;
        for (let dy = -1; dy <= 2 && !held; dy++) {
          for (let dz = -2; dz <= 2 && !held; dz++) {
            for (let dx = -2; dx <= 2 && !held; dx++) {
              held = world.getBlock(x + dx, y + dy, z + dz) === Block.LOG;
            }
          }
        }
        if (!held) out.push(`${x},${y},${z}`);
      }
    }
  }
  return out;
}

export function litWorld(seed: number, gen: WorldGen): World {
  const world = new World(seed, gen);
  for (let cz = -3; cz <= 3; cz++) for (let cx = -3; cx <= 3; cx++) world.generate(cx, cz);
  for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) world.light(cx, cz);
  return world;
}
