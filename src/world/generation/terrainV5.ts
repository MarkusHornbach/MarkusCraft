// Generator 5 (Kit 1a): a story world, its story's frozen base generator plus the overlay.
import { storyById, type Story } from '../../story/story';
import { applyOverlay } from '../../story/overlay';
import type { ChestState } from '../blockState';
import type { SpawnPoint } from './spawn';
import type { Place, TerrainSource } from './terrain';

/**
 * Terrain of a story world: every question goes to the base terrain; a chunk gets the
 * story's overlay after the base generated it; the spawn is the story's start cell.
 */
export class TerrainV5 implements TerrainSource {
  readonly seed: number;
  readonly story: Story;
  readonly base: TerrainSource;
  readonly placesIn?: (
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    out: Place[],
  ) => void;
  readonly lootAt?: (x: number, y: number, z: number) => ChestState | null;

  constructor(base: TerrainSource, storyId: string) {
    const story = storyById(storyId);
    if (!story) throw new Error(`Unknown story ${storyId}`);
    this.seed = base.seed;
    this.story = story;
    this.base = base;
    const places = base.placesIn?.bind(base);
    if (places) this.placesIn = places;
    const loot = base.lootAt?.bind(base);
    if (loot) this.lootAt = loot;
  }

  heightAt(x: number, z: number): number {
    return this.base.heightAt(x, z);
  }

  isUnderWater(x: number, z: number): boolean {
    return this.base.isUnderWater(x, z);
  }

  isGrass(x: number, z: number): boolean {
    return this.base.isGrass(x, z);
  }

  isRock(x: number, z: number): boolean {
    return this.base.isRock(x, z);
  }

  treeAt(x: number, z: number): number {
    return this.base.treeAt(x, z);
  }

  oreHost(x: number, y: number, z: number): boolean {
    return this.base.oreHost(x, y, z);
  }

  generateChunk(cx: number, cz: number): Uint8Array {
    const blocks = this.base.generateChunk(cx, cz);
    applyOverlay(this.story, cx, cz, blocks);
    return blocks;
  }

  /** The story's start cell (plan 6.8): the world's spawn and respawn point. */
  spawnPoint(): SpawnPoint {
    const [x, y, z] = this.story.start.at;
    return { x, y, z };
  }
}
