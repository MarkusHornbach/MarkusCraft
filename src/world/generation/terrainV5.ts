// Generator 5 (Kit 1a): a story world, its story's frozen base generator plus the overlay.
import { storyById, type Story } from '../../story/story';
import { applyOverlay } from '../../story/overlay';
import { type StoryLayout, noPlaceAt, overlayWrites, storyLayout } from '../../story/layout';
import type { ChestState } from '../blockState';
import { StoryChestIndex } from '../../story/chests';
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
  /** The story's placed templates, markers and start (Kit 1b). */
  readonly layout: StoryLayout;
  readonly placesIn?: (
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    out: Place[],
  ) => void;
  readonly lootAt?: (x: number, y: number, z: number) => ChestState | null;
  /** Story 1a: the story's chests by cell. */
  readonly chests: StoryChestIndex;

  /** `story` defaults to the table's story of `storyId` (tests pass a variant). */
  constructor(base: TerrainSource, storyId: string, story = storyById(storyId)) {
    if (!story) throw new Error(`Unknown story ${storyId}`);
    this.seed = base.seed;
    this.story = story;
    this.base = base;
    this.layout = storyLayout(story, (x, z) => base.heightAt(x, z));
    const layout = this.layout;
    const places = base.placesIn?.bind(base);
    if (places) {
      // Kit 1b: places (caves, shafts, chests) inside a placement's box (H7: or in filled ground) are left out.
      this.placesIn = (minX, minZ, maxX, maxZ, out) => {
        const from = out.length;
        places(minX, minZ, maxX, maxZ, out);
        if (layout.placed.length === 0 && layout.filled.length === 0) return;
        let keep = from;
        for (let i = from; i < out.length; i++) {
          const p = out[i];
          if (!noPlaceAt(layout, p.x, p.y, p.z)) out[keep++] = p;
        }
        out.length = keep;
      };
    }
    const loot = base.lootAt?.bind(base);
    // Story 1a: a story chest's contents first (derived, never generated into the save),
    // then the base's loot.
    const chests = new StoryChestIndex(story.chests ?? [], layout);
    this.chests = chests;
    if (chests.size > 0) {
      this.lootAt = (x, y, z) => chests.contentsAt(x, y, z) ?? loot?.(x, y, z) ?? null;
    } else if (loot) {
      this.lootAt = loot;
    }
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

  /** Kit 1b: no ore where the overlay writes a cell (a template's, or one cleared above it). */
  oreHost(x: number, y: number, z: number): boolean {
    if (!this.base.oreHost(x, y, z)) return false;
    return this.layout.placed.length === 0 || !overlayWrites(this.layout, x, y, z);
  }

  generateChunk(cx: number, cz: number): Uint8Array {
    const blocks = this.base.generateChunk(cx, cz);
    applyOverlay(this.layout, cx, cz, blocks, this.base);
    return blocks;
  }

  /** The story's start cell (plan 6.8): the world's spawn and respawn point. */
  spawnPoint(): SpawnPoint {
    const [x, y, z] = this.layout.start;
    return { x, y, z };
  }
}
