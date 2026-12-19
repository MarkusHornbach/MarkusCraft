import { describe, expect, it } from 'vitest';
import { GHOST_MAX } from '../game/config';
import { raycast } from '../world/raycast';
import { Block } from '../world/blocks';
import { siteOf } from './buildSites';
import { ghostCells } from './ghosts';
import { storyTables } from './story';
import { KIT_SITES } from './testStories';

const tables = storyTables(KIT_SITES);
const site = siteOf(KIT_SITES, 1001);
if (!site) throw new Error('site');
const first = site.cells[0];
const eye = { x: first.x, y: first.y + 2, z: first.z - 3 };
const air = { getBlock: () => Block.AIR, hasChunk: () => true };

describe('ghostCells (Guide 1b AC2.1)', () => {
  it('lists the empty sockets of the open chapter nearest first, and drops filled ones', () => {
    const all = ghostCells(KIT_SITES, { done: [], counts: [] }, tables, air, eye);
    expect(all).toHaveLength(6);
    const filled = new Set([`${first.x},${first.y},${first.z}`]);
    const some = ghostCells(
      KIT_SITES,
      { done: [], counts: [] },
      tables,
      { ...air, getBlock: (x, y, z) => (filled.has(`${x},${y},${z}`) ? first.block : Block.AIR) },
      eye,
    );
    expect(some).toHaveLength(5);
    expect(some.some((c) => c.x === first.x && c.y === first.y && c.z === first.z)).toBe(false);
  });

  it('draws nothing out of range, with the task done, in a later chapter or unloaded', () => {
    const far = { x: eye.x + 100, y: eye.y, z: eye.z };
    expect(ghostCells(KIT_SITES, { done: [], counts: [] }, tables, air, far)).toEqual([]);
    expect(ghostCells(KIT_SITES, { done: [1001], counts: [] }, tables, air, eye)).toEqual([]);
    const unloaded = { ...air, hasChunk: () => false };
    expect(ghostCells(KIT_SITES, { done: [], counts: [] }, tables, unloaded, eye)).toEqual([]);
    expect(GHOST_MAX).toBe(64);
    expect(ghostCells(KIT_SITES, { done: [], counts: [] }, tables, air, eye, 32, 2)).toHaveLength(
      2,
    );
  });

  it('a ghost is no block: a ray through it hits what lies behind', () => {
    const wall = (_x: number, _y: number, z: number): number =>
      z === first.z + 5 ? Block.STONE : Block.AIR;
    const hit = raycast(wall, first.x + 0.5, first.y + 0.5, first.z - 3, 0, 0, 1, 20);
    expect(hit?.z).toBe(first.z + 5);
  });
});
