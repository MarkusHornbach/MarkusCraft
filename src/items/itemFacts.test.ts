// Item attributes on screen (Phase 9 part E1 AC4.2): the facts of every item of the table.
import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { itemFacts, itemLine } from './itemFacts';
import { ITEMS, Item } from './items';

const LINES: Record<number, string> = {
  [Item.WOODEN_PICKAXE]: 'Wooden pickaxe · 2× faster · Mines stone and coal ore · Damage 2',
  [Item.WOODEN_AXE]: 'Wooden axe · 2× faster · Damage 2',
  [Item.WOODEN_SHOVEL]: 'Wooden shovel · 2× faster · Damage 2',
  [Item.STONE_PICKAXE]: 'Stone pickaxe · 4× faster · Mines iron ore · Damage 2',
  [Item.STONE_AXE]: 'Stone axe · 4× faster · Damage 2',
  [Item.STONE_SHOVEL]: 'Stone shovel · 4× faster · Damage 2',
  [Item.IRON_PICKAXE]: 'Iron pickaxe · 8× faster · Mines iron ore · Damage 2',
  [Item.IRON_AXE]: 'Iron axe · 8× faster · Damage 2',
  [Item.IRON_SHOVEL]: 'Iron shovel · 8× faster · Damage 2',
  [Item.ANTLER_SPEAR]: 'Antler spear · Damage 5 · Reach 3.5',
  [Item.STONE_SWORD]: 'Stone sword · Damage 6 · Reach 3',
  [Item.IRON_SWORD]: 'Iron sword · Damage 8 · Reach 3',
  [Item.RAW_MEAT]: 'Raw meat · Heals 2',
  [Item.COOKED_MEAT]: 'Cooked meat · Heals 6',
  [Item.SALVE_MOSS]: 'Salve moss · Heals 12',
  [Item.TOR_KEY]: 'Tor key',
};

describe('item facts (Phase 9E1 AC4.2)', () => {
  it('every tool, weapon and food has its line; every other item its label only', () => {
    for (const item of ITEMS) {
      const expected = LINES[item.id];
      if (expected !== undefined) {
        expect(itemLine(item.id), item.name).toBe(expected);
      } else {
        expect(itemFacts(item.id), item.name).toEqual([]);
        expect(itemLine(item.id)).toBe(item.label.en);
      }
    }
    // Every listed item exists.
    for (const id of Object.keys(LINES)) expect(ITEMS.some((i) => i.id === Number(id))).toBe(true);
  });

  it('blocks and an unknown id', () => {
    expect(itemLine(Block.STONE)).toBe('Stone');
    expect(itemLine(Item.HEARTWOOD)).toBe('Heartwood');
    expect(itemLine(9999)).toBe('Unknown item');
    expect(itemFacts(9999)).toEqual([]);
  });
});
