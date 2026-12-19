import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { CHUNK_SIZE } from '../game/config';
import { buildSitesOf, emptySockets, siteCount, siteOf } from './buildSites';
import { STORIES, storyById } from './story';

function world(filled: Set<string>, loaded = true) {
  return {
    getBlock: (x: number, y: number, z: number) =>
      filled.has(`${x},${y},${z}`) ? Block.PLANKS : Block.AIR,
    hasChunk: () => loaded,
  };
}

describe('buildSitesOf (Guide 1b AC1.1)', () => {
  const guide = storyById('kit-guide');
  if (!guide) throw new Error('kit-guide missing');

  it('finds the six-cell site of kit-guide, in trigger order', () => {
    const site = siteOf(guide, 1001);
    expect(site?.cells).toHaveLength(6);
    expect(site?.flag).toBe('wall.built');
    expect(site?.block).toBe(Block.PLANKS);
    expect(site?.chunks.length).toBeGreaterThan(0);
  });

  it('gives no site to a flag task without a blockAt trigger', () => {
    expect(siteOf(guide, 1000)).toBeUndefined();
  });

  it('is cached per story', () => {
    expect(buildSitesOf(guide)).toBe(buildSitesOf(guide));
  });

  it('every site of every story has cells of placeable blocks', () => {
    for (const story of STORIES) {
      for (const site of buildSitesOf(story)) {
        expect(site.cells.length).toBeGreaterThan(0);
        for (const c of site.cells) expect(c.block).toBeGreaterThan(0);
      }
    }
    const s2 = storyById('story-2');
    expect(s2 && buildSitesOf(s2).length).toBeGreaterThan(3);
  });

  it('counts filled cells and is null for an unloaded chunk', () => {
    const site = siteOf(guide, 1001);
    if (!site) throw new Error('no site');
    const filled = new Set(site.cells.slice(0, 3).map((c) => `${c.x},${c.y},${c.z}`));
    expect(siteCount(site, world(filled))).toEqual({ filled: 3, total: 6, block: Block.PLANKS });
    expect(emptySockets(site, world(filled))).toHaveLength(3);
    expect(siteCount(site, world(filled, false))).toBeNull();
    expect(emptySockets(site, world(filled, false))).toHaveLength(0);
    expect(CHUNK_SIZE).toBe(16);
  });
});
