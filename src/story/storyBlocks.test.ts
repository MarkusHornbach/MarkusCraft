// Story rooms a 6.3: `blockAt` far from the host (StoryBlocks): loaded chunk, edits, terrain once.
import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { layoutOf } from './baseLayout';
import { StoryBlocks, blockAtCells, blockLookup } from './blockLookup';
import { STORY_GENERATOR } from './conditions';
import { KIT_EXTRAS } from './testStories';

const layout = layoutOf(KIT_EXTRAS);
const gen = { version: STORY_GENERATOR, story: KIT_EXTRAS.id, base: KIT_EXTRAS.base } as const;

function socket(): [number, number, number] {
  const m = layout.markers.get('altar.socket');
  if (!m) throw new Error('altar.socket');
  return [m.from[0], m.from[1], m.from[2]];
}

describe('StoryBlocks (Story rooms a 6.3)', () => {
  it('Story rooms AC1.6 reads unloaded chunks: terrain once per chunk, then edits', () => {
    const world = new World(KIT_EXTRAS.seed, gen);
    const cells = blockAtCells(KIT_EXTRAS, layout);
    expect(cells).toEqual([socket()]);
    const blocks = new StoryBlocks(world, layout, cells);
    const [x, y, z] = socket();
    // The single-player reader sees nothing in an unloaded chunk.
    expect(blockLookup(world, layout).blockAt('altar.socket')).toBeNull();
    const generated = blocks.blockAt('altar.socket');
    expect(generated).not.toBeNull();
    expect(generated).not.toBe(Block.GLOWING_WARDSTONE);
    for (let i = 0; i < 5; i++) blocks.blockAt([x, y, z]);
    expect(blocks.generated).toBe(1);
    // An edit far from any loaded chunk counts at once, without a new generation.
    world.setBlock(x, y, z, Block.GLOWING_WARDSTONE);
    expect(blocks.blockAt('altar.socket')).toBe(Block.GLOWING_WARDSTONE);
    world.setBlock(x, y, z, generated ?? Block.AIR);
    expect(blocks.blockAt('altar.socket')).toBe(generated);
    expect(blocks.generated).toBe(1);
    // A loaded chunk is read directly and agrees with the generated block.
    world.generate(Math.floor(x / 16), Math.floor(z / 16));
    expect(blocks.blockAt([x, y, z])).toBe(generated);
    expect(blocks.generated).toBe(1);
  });

  it('Story rooms a: an unknown marker gives null; outside the world air and bedrock', () => {
    const world = new World(KIT_EXTRAS.seed, gen);
    const blocks = new StoryBlocks(world, layout);
    expect(blocks.blockAt('altar.nothing')).toBeNull();
    expect(new StoryBlocks(world, null).blockAt('altar.socket')).toBeNull();
    expect(blocks.blockAt([0, 999, 0])).toBe(Block.AIR);
    expect(blocks.blockAt([0, -1, 0])).toBe(Block.BEDROCK);
    // A cell the story does not name is generated and kept too.
    blocks.blockAt([500, 40, 500]);
    blocks.blockAt([500, 40, 500]);
    expect(blocks.generated).toBe(1);
  });
});
