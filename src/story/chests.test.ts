// Story 1a AC1.4: story chests: derived contents in slot order, a change that stays, refusals.
import { describe, expect, it } from 'vitest';
import { CHEST_SLOTS, STORY_CHESTS_MAX } from '../game/config';
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { Item, stackSizeOf } from '../items/items';
import { Block } from '../world/blocks';
import { getTerrain } from '../world/generation/terrain';
import { World } from '../world/World';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { chestContents, storyChestCell } from './chests';
import type { Story } from './story';
import { KIT_EXTRAS } from './testStories';

const gen = { version: 5 as const, story: KIT_EXTRAS.id, base: KIT_EXTRAS.base };

function chestCell(): [number, number, number] {
  const cell = storyChestCell(
    KIT_EXTRAS.chests?.[0] ?? { id: '', at: '', items: [] },
    layoutOf(KIT_EXTRAS),
  );
  if (!cell) throw new Error('no chest cell');
  return [cell[0], cell[1], cell[2]];
}

/** A copy of kit-extras whose first chest is replaced (a fresh object for the caches). */
function withChest(patch: Partial<NonNullable<Story['chests']>[number]>): Story {
  const chests = KIT_EXTRAS.chests ?? [];
  return { ...KIT_EXTRAS, chests: [{ ...chests[0], ...patch }, ...chests.slice(1)] };
}

describe('story chests', () => {
  it('Story 1a AC1.4 a fresh world shows the contents in slot order', () => {
    const [x, y, z] = chestCell();
    const world = new World(KIT_EXTRAS.seed, gen);
    world.generate(Math.floor(x / 16), Math.floor(z / 16));
    expect(world.getBlock(x, y, z)).toBe(Block.CHEST);
    const slots = world.getState(x, y, z)?.slots ?? [];
    expect(slots).toHaveLength(CHEST_SLOTS);
    expect(slots.slice(0, 4)).toEqual([
      { item: Block.GLOWING_WARDSTONE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.COOKED_MEAT, count: 4 },
      null,
    ]);
    // The base's loot path stays: another chest cell reads nothing from the story.
    expect(getTerrain(KIT_EXTRAS.seed, gen).lootAt?.(x + 1, y, z)).toBeNull();
    expect(chestContents([]).slots.every((s) => s === null)).toBe(true);
  });

  it('Story 1a AC1.4 taking an item stores the chest; the stored state counts from then on', () => {
    const [x, y, z] = chestCell();
    const world = new World(KIT_EXTRAS.seed, gen);
    world.generate(Math.floor(x / 16), Math.floor(z / 16));
    const session = new LocalSession(
      { world, mode: 'gathering', pose: () => ({ x: x + 0.5, y, z: z + 2.5 }), nowMs: () => 0 },
      createPlayerRecord('gathering'),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
    );
    session.submit({ kind: 'openChest', x, y, z });
    session.submit({
      kind: 'quickMove',
      x,
      y,
      z,
      slot: 1,
      fromChest: true,
      item: Item.STONE_SWORD,
    });
    expect(session.record.slots.some((s) => s?.item === Item.STONE_SWORD)).toBe(true);
    // The chunk's states are what a save writes: the taken sword stays taken after a load.
    expect(world.storedState(x, y, z)?.slots[1]).toBeNull();
    expect(world.getState(x, y, z)?.slots[1]).toBeNull();
    expect(world.getState(x, y, z)?.slots[0]).toEqual({ item: Block.GLOWING_WARDSTONE, count: 1 });
  });

  it('Story 1a AC1.4 checkStory refuses a chest without a chest block, bad items and stacks', () => {
    const errors = (s: Story) => checkStory(s).errors.join('\n');
    expect(checkStory(KIT_EXTRAS).errors).toEqual([]);
    expect(errors(withChest({ at: 'altar.socket' }))).toContain('no chest block');
    expect(errors(withChest({ at: 'altar.nothing' }))).toContain('unknown marker');
    expect(errors(withChest({ items: [{ item: 9999, count: 1 }] }))).toContain('unknown item 9999');
    const over = stackSizeOf(Item.COOKED_MEAT) + 1;
    expect(errors(withChest({ items: [{ item: Item.COOKED_MEAT, count: over }] }))).toContain(
      'is not one stack',
    );
    expect(errors(withChest({ items: [] }))).toContain(`1–${CHEST_SLOTS} stacks`);
    const twice = {
      ...KIT_EXTRAS,
      chests: [...(KIT_EXTRAS.chests ?? []), { ...(KIT_EXTRAS.chests ?? [])[0], id: 'again' }],
    };
    expect(errors(twice)).toContain('another chest has the same cell');
    const many = {
      ...KIT_EXTRAS,
      chests: Array.from({ length: STORY_CHESTS_MAX + 1 }, (_, i) => ({
        ...(KIT_EXTRAS.chests ?? [])[0],
        id: `c${i}`,
      })),
    };
    expect(errors(many)).toContain(`more than ${STORY_CHESTS_MAX} chests`);
  });
});
