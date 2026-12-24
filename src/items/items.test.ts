import { describe, expect, it } from 'vitest';
import { STACK_SIZE } from '../game/config';
import { BLOCKS, Block, isPlaceable } from '../world/blocks';
import {
  BLOCK_ITEMS,
  PALETTE_ITEMS,
  FIRST_ITEM_ID,
  ITEMS,
  Item,
  TOOL_CLASSES,
  TOOL_TIERS,
  getItemDef,
  isItem,
  itemLabel,
  stackSizeOf,
  toolOf,
} from './items';

describe('item table (Phase 3 AC6.4)', () => {
  it('pins the ids of all items: they are written into save files', () => {
    expect(Object.fromEntries(ITEMS.map((item) => [item.name, item.id]))).toEqual({
      grass: 1,
      dirt: 2,
      stone: 3,
      sand: 4,
      log: 5,
      leaves: 6,
      planks: 7,
      bricks: 8,
      glass: 9,
      coal_ore: 12,
      iron_ore: 13,
      clay: 14,
      workbench: 15,
      furnace: 16,
      stone_bricks: 17,
      iron_block: 18,
      torch: 19,
      chest: 20,
      tuft_block: 21,
      heartwood_block: 22,
      wardstone: 23,
      wardstone_bricks: 24,
      glowing_wardstone: 25,
      inscribed_stone: 26,
      sign_board: 27,
      emberglass: 28,
      campfire: 29,
      plate: 30,
      slate: 31,
      keepers_lamp: 32,
      keepers_lamp_lit: 33,
      coal: 256,
      stick: 257,
      iron_ingot: 258,
      wooden_pickaxe: 259,
      wooden_axe: 260,
      wooden_shovel: 261,
      stone_pickaxe: 262,
      stone_axe: 263,
      stone_shovel: 264,
      iron_pickaxe: 265,
      iron_axe: 266,
      iron_shovel: 267,
      raw_meat: 268,
      cooked_meat: 269,
      antler: 270,
      tuft: 271,
      antler_spear: 272,
      heartwood: 273,
      stone_sword: 274,
      iron_sword: 275,
      salve_moss: 276,
      tor_key: 277,
    });
    expect(Item).toEqual({
      COAL: 256,
      STICK: 257,
      IRON_INGOT: 258,
      WOODEN_PICKAXE: 259,
      WOODEN_AXE: 260,
      WOODEN_SHOVEL: 261,
      STONE_PICKAXE: 262,
      STONE_AXE: 263,
      STONE_SHOVEL: 264,
      IRON_PICKAXE: 265,
      IRON_AXE: 266,
      IRON_SHOVEL: 267,
      RAW_MEAT: 268,
      COOKED_MEAT: 269,
      ANTLER: 270,
      TUFT: 271,
      ANTLER_SPEAR: 272,
      HEARTWOOD: 273,
      STONE_SWORD: 274,
      IRON_SWORD: 275,
      SALVE_MOSS: 276,
      TOR_KEY: 277,
    });
  });

  it('makes every placeable block an item with the same id, name and label', () => {
    for (const def of BLOCKS) {
      const item = getItemDef(def.id);
      if (!isPlaceable(def.id)) {
        expect(item, def.name).toBeUndefined();
        continue;
      }
      expect(item).toEqual({
        id: def.id,
        name: def.name,
        label: def.label,
        stackSize: STACK_SIZE,
        block: def.id,
        tool: null,
        food: null,
        weapon: null,
      });
    }
    expect(BLOCK_ITEMS).toEqual(BLOCKS.filter((b) => isPlaceable(b.id)).map((b) => b.id));
    // Part B3a2: the chest joins the Creative palette; Phase 9C1: the tuft block after it;
    // Phase 9D1: the heartwood block after that.
    expect(PALETTE_ITEMS).toEqual(BLOCK_ITEMS);
    expect(PALETTE_ITEMS.slice(-13)).toEqual([
      Block.TUFT_BLOCK,
      Block.HEARTWOOD_BLOCK,
      // Kit 1b AC2.4: the wardstones, unbreakable but items.
      Block.WARDSTONE,
      Block.WARDSTONE_BRICKS,
      Block.GLOWING_WARDSTONE,
      // Kit 1c AC3.1: the signs.
      Block.INSCRIBED_STONE,
      Block.SIGN_BOARD,
      // Story 2a AC1.7: Emberglass.
      Block.EMBERGLASS,
      // Camp 1a AC1.7: the campfire (the palette is in id order).
      Block.CAMPFIRE,
      // Trial 1a: the plate, unbreakable but an item like the wardstones.
      Block.PLATE,
      // Trial 1f: the slate, a sign like the two before.
      Block.SLATE,
      // Trial 1h: the keepers' lamps, dark and burning.
      Block.KEEPERS_LAMP,
      Block.KEEPERS_LAMP_LIT,
    ]);
    expect(isItem(Block.CHEST)).toBe(true);
    expect(isItem(Block.AIR)).toBe(false);
    expect(isItem(Block.WATER)).toBe(false);
    expect(isItem(Block.BEDROCK)).toBe(false);
  });

  it('keeps items that are not blocks at ids from 256 and has unique ids and names', () => {
    for (const item of ITEMS) {
      expect(item.block === null).toBe(item.id >= FIRST_ITEM_ID);
      // Tools, weapons and the Tor key (Story 3 H5) do not stack; salve moss up to 16 (9E);
      // everything else up to 99.
      const single = item.tool || item.weapon || item.id === Item.TOR_KEY;
      const stack = single ? 1 : item.id === Item.SALVE_MOSS ? 16 : STACK_SIZE;
      expect(item.stackSize).toBe(stack);
      expect(item.label.en.length).toBeGreaterThan(0);
    }
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length);
    expect(getItemDef(Item.COAL)?.label.en).toBe('Coal');
  });

  it('has pickaxe, axe and shovel in wood, stone and iron (plan 5.6)', () => {
    const tools = ITEMS.filter((item) => item.tool !== null);
    expect(tools.map((item) => [item.name, item.tool?.class, item.tool?.tier])).toEqual([
      ['wooden_pickaxe', 'pickaxe', 1],
      ['wooden_axe', 'axe', 1],
      ['wooden_shovel', 'shovel', 1],
      ['stone_pickaxe', 'pickaxe', 2],
      ['stone_axe', 'axe', 2],
      ['stone_shovel', 'shovel', 2],
      ['iron_pickaxe', 'pickaxe', 3],
      ['iron_axe', 'axe', 3],
      ['iron_shovel', 'shovel', 3],
    ]);
    expect(TOOL_CLASSES).toEqual(['pickaxe', 'axe', 'shovel']);
    expect(TOOL_TIERS).toEqual([1, 2, 3]);
    for (const item of tools) {
      expect(item.block).toBeNull();
      expect(stackSizeOf(item.id)).toBe(1);
      expect(toolOf(item.id)).toEqual(item.tool);
    }
    expect(getItemDef(Item.IRON_PICKAXE)?.label.en).toBe('Iron pickaxe');
    expect(getItemDef(Item.STICK)?.label.en).toBe('Stick');
    expect(getItemDef(Item.IRON_INGOT)?.label.en).toBe('Iron ingot');
    expect(toolOf(Item.COAL)).toBeNull();
    expect(toolOf(Block.STONE)).toBeNull();
    expect(toolOf(null)).toBeNull();
    expect(toolOf(undefined)).toBeNull();
    expect(toolOf(9999)).toBeNull();
  });

  it('Phase 9C1 AC3.1: has two foods, two materials and the spear, a weapon that is no tool', () => {
    const hunted = ITEMS.filter((item) => item.id >= Item.RAW_MEAT);
    expect(hunted.map((i) => [i.id, i.label.en, i.food, i.weapon, i.block, i.tool])).toEqual([
      [268, 'Raw meat', { heal: 2 }, null, null, null],
      [269, 'Cooked meat', { heal: 6 }, null, null, null],
      [270, 'Antler', null, null, null, null],
      [271, 'Tuft', null, null, null, null],
      [272, 'Antler spear', null, { damage: 5, cooldownMs: 700, reach: 3.5 }, null, null],
      // Phase 9D1 AC4.1: the Snarlstump's drop, a material of stack 64.
      [273, 'Heartwood', null, null, null, null],
      // Phase 9E1 AC4.1 (Balance 1: cooldown and reach): the swords and the Cragkeeper's salve moss.
      [274, 'Stone sword', null, { damage: 6, cooldownMs: 650, reach: 3 }, null, null],
      [275, 'Iron sword', null, { damage: 8, cooldownMs: 650, reach: 3 }, null, null],
      [276, 'Salve moss', { heal: 12 }, null, null, null],
      // Story 3 H5.
      [277, 'Tor key', null, null, null, null],
    ]);
    expect(stackSizeOf(Item.SALVE_MOSS)).toBe(16);
    expect(stackSizeOf(Item.IRON_SWORD)).toBe(1);
    expect(toolOf(Item.IRON_SWORD)).toBeNull();
    expect(stackSizeOf(Item.HEARTWOOD)).toBe(STACK_SIZE);
    expect(stackSizeOf(Item.ANTLER_SPEAR)).toBe(1);
    expect(stackSizeOf(Item.RAW_MEAT)).toBe(STACK_SIZE);
    expect(toolOf(Item.ANTLER_SPEAR)).toBeNull();
    // Only these items are food or weapons.
    expect(ITEMS.filter((i) => i.food || i.weapon).map((i) => i.id)).toEqual([
      268, 269, 272, 274, 275, 276,
    ]);
  });

  it('answers for unknown ids without throwing', () => {
    expect(getItemDef(9999)).toBeUndefined();
    expect(itemLabel(9999)).toBe('Unknown item');
    expect(itemLabel(Block.STONE)).toBe('Stone');
    expect(stackSizeOf(9999)).toBe(STACK_SIZE);
  });
});
