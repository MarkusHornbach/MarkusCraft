// Test helper: the 40 worlds of the creature tests (Phase 9A1 AC2.2).
import { CLASSIC_GEN, TERRAIN_SHAPES, type WorldGen } from '../world/generation/worldOptions';

export interface CampWorld {
  name: string;
  seed: number;
  gen: WorldGen;
}

export const CAMP_SEEDS: readonly number[] = [1, 1337, 42, 2024];

/** Seeds 1, 1337, 42, 2024, each on generators 2–4 × flat, balanced, hilly (few trees), and 1. */
export function campWorlds(): CampWorld[] {
  const worlds: CampWorld[] = [];
  for (const seed of CAMP_SEEDS) {
    worlds.push({ name: `${seed} v1`, seed, gen: CLASSIC_GEN });
    for (const version of [2, 3, 4] as const) {
      for (const terrain of TERRAIN_SHAPES) {
        worlds.push({
          name: `${seed} v${version} ${terrain}`,
          seed,
          gen: { version, options: { terrain, trees: 'few' } },
        });
      }
    }
  }
  return worlds;
}
