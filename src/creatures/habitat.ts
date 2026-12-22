// Camp habitats and group sizes: the terrain tests every camp grid shares.
import { SEA_LEVEL } from '../game/config';
import { hash32 } from '../util/rng';
import type { TerrainSource } from '../world/generation/terrain';
import type { Habitat, Species } from './species';

/** Habitat tests (blocks, Chebyshev): water, height spread, trees. */
const WATER_CLEAR = 3;
const FLAT_HALF = 2;
const FLAT_SPREAD = 2;
const MEADOW_TREE_CLEAR = 4;
const EDGE_TREE_CLEAR = 2;
const EDGE_TREE_REACH = 8;

/** Heights of the 7 × 7 columns around a candidate, reused by its tests. */
const AROUND = 2 * WATER_CLEAR + 1;
const aroundHeights = new Int16Array(AROUND * AROUND);

/** Whether column (x, z) suits a camp of the habitat; reads terrain data only. */
export function habitatFits(
  terrain: TerrainSource,
  x: number,
  z: number,
  habitat: Habitat,
): boolean {
  // Only guard camps hold a chamber species (Phase 9 part E): no grid ever picks it.
  if (habitat === 'chamber' || habitat === 'dark') return false;
  if (!terrain.isGrass(x, z)) return false;
  // Every generator's "under water" is a ground height below the sea.
  const heights = aroundHeights;
  for (let dz = -WATER_CLEAR; dz <= WATER_CLEAR; dz++) {
    for (let dx = -WATER_CLEAR; dx <= WATER_CLEAR; dx++) {
      const h = terrain.heightAt(x + dx, z + dz);
      if (h < SEA_LEVEL) return false;
      heights[dx + WATER_CLEAR + (dz + WATER_CLEAR) * AROUND] = h;
    }
  }
  let min = Infinity;
  let max = -Infinity;
  for (let dz = -FLAT_HALF; dz <= FLAT_HALF; dz++) {
    for (let dx = -FLAT_HALF; dx <= FLAT_HALF; dx++) {
      const h = heights[dx + WATER_CLEAR + (dz + WATER_CLEAR) * AROUND];
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  if (max - min > FLAT_SPREAD) return false;
  if (habitat === 'open') return true;
  return habitat === 'meadow' ? meadowTrees(terrain, x, z) : edgeTrees(terrain, x, z);
}

function meadowTrees(terrain: TerrainSource, x: number, z: number): boolean {
  const r = MEADOW_TREE_CLEAR;
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) if (terrain.treeAt(x + dx, z + dz) > 0) return false;
  }
  return true;
}

/** At least one trunk 3–8 away (Chebyshev), none within 2. */
function edgeTrees(terrain: TerrainSource, x: number, z: number): boolean {
  const r = EDGE_TREE_REACH;
  let found = false;
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dz));
      if (found && d > EDGE_TREE_CLEAR) continue;
      if (terrain.treeAt(x + dx, z + dz) === 0) continue;
      if (d <= EDGE_TREE_CLEAR) return false;
      found = true;
    }
  }
  return found;
}

/** Group size of a camp: hashed within the species' range. */
export function groupCount(species: Species, hash: number): number {
  const span = species.group.max - species.group.min + 1;
  return species.group.min + (hash32(hash ^ 0x6c8e9cf5) % span);
}
