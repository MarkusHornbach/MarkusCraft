// Item table: everything a player can hold. A block is the item with the same id.
import {
  COOKED_MEAT_HEAL,
  IRON_SWORD_MELEE,
  type MeleeValues,
  RAW_MEAT_HEAL,
  SALVE_MOSS_HEAL,
  SALVE_MOSS_STACK,
  SPEAR_MELEE,
  STACK_SIZE,
  STONE_SWORD_MELEE,
} from '../game/config';
import { BLOCKS, isPlaceable } from '../world/blocks';

/** Items that are not blocks start here; block ids stay below. */
export const FIRST_ITEM_ID = 256;

/**
 * Ids of the items that are not blocks. They are written into save files: the table is
 * append-only, an id is never reused or renumbered (pinned by a unit test).
 */
export const Item = {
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
} as const;

/** What a tool is made for. A block names the class that breaks it faster. */
export type ToolClass = 'pickaxe' | 'axe' | 'shovel';
export const TOOL_CLASSES: readonly ToolClass[] = ['pickaxe', 'axe', 'shovel'];

/** Tool tiers: 1 wood, 2 stone, 3 iron. */
export type ToolTier = 1 | 2 | 3;
export const TOOL_TIERS: readonly ToolTier[] = [1, 2, 3];

export interface ToolDef {
  class: ToolClass;
  tier: ToolTier;
}

/** Food (Phase 9 part C): eating one piece gives back `heal` health points. */
export interface FoodDef {
  heal: number;
}

/**
 * A weapon (Phase 9 part C) is no tool: breaking with it counts as the hand. Balance 1 adds
 * its cooldown after a hit (ms) and its reach against creatures (blocks).
 */
export interface WeaponDef {
  damage: number;
  cooldownMs: number;
  reach: number;
}

export interface ItemDef {
  id: number;
  /** Lower-case key, stable for code and tests. */
  name: string;
  /** Name shown in the user interface. */
  label: string;
  /** How many of this item one slot holds. */
  stackSize: number;
  /** The block this item places, or null for items that cannot be placed. */
  block: number | null;
  /** Class and tier if the item is a tool, otherwise null. */
  tool: ToolDef | null;
  /** What eating it heals, or null for items that are no food. */
  food: FoodDef | null;
  /** The damage of a hit with it, or null for items that are no weapon. */
  weapon: WeaponDef | null;
}

const TABLE = new Map<number, ItemDef>();
// Every block a player can hold is an item with the block's id, name and label.
for (const def of BLOCKS) {
  if (!isPlaceable(def.id)) continue;
  TABLE.set(def.id, {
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

function material(id: number, name: string, label: string): void {
  TABLE.set(id, {
    id,
    name,
    label,
    stackSize: STACK_SIZE,
    block: null,
    tool: null,
    food: null,
    weapon: null,
  });
}

function food(id: number, name: string, label: string, heal: number, stack = STACK_SIZE): void {
  TABLE.set(id, {
    id,
    name,
    label,
    stackSize: stack,
    block: null,
    tool: null,
    food: { heal },
    weapon: null,
  });
}

/** Weapons do not stack and cannot be placed, like tools. */
function weapon(id: number, name: string, label: string, melee: MeleeValues): void {
  TABLE.set(id, {
    id,
    name,
    label,
    stackSize: 1,
    block: null,
    tool: null,
    food: null,
    weapon: { damage: melee.damage, cooldownMs: melee.cooldownMs, reach: melee.reach },
  });
}

/** Tools do not stack: one per slot. */
function tool(id: number, name: string, label: string, cls: ToolClass, tier: ToolTier): void {
  TABLE.set(id, {
    id,
    name,
    label,
    stackSize: 1,
    block: null,
    tool: { class: cls, tier },
    food: null,
    weapon: null,
  });
}

material(Item.COAL, 'coal', 'Coal');
material(Item.STICK, 'stick', 'Stick');
material(Item.IRON_INGOT, 'iron_ingot', 'Iron ingot');
tool(Item.WOODEN_PICKAXE, 'wooden_pickaxe', 'Wooden pickaxe', 'pickaxe', 1);
tool(Item.WOODEN_AXE, 'wooden_axe', 'Wooden axe', 'axe', 1);
tool(Item.WOODEN_SHOVEL, 'wooden_shovel', 'Wooden shovel', 'shovel', 1);
tool(Item.STONE_PICKAXE, 'stone_pickaxe', 'Stone pickaxe', 'pickaxe', 2);
tool(Item.STONE_AXE, 'stone_axe', 'Stone axe', 'axe', 2);
tool(Item.STONE_SHOVEL, 'stone_shovel', 'Stone shovel', 'shovel', 2);
tool(Item.IRON_PICKAXE, 'iron_pickaxe', 'Iron pickaxe', 'pickaxe', 3);
tool(Item.IRON_AXE, 'iron_axe', 'Iron axe', 'axe', 3);
tool(Item.IRON_SHOVEL, 'iron_shovel', 'Iron shovel', 'shovel', 3);
food(Item.RAW_MEAT, 'raw_meat', 'Raw meat', RAW_MEAT_HEAL);
food(Item.COOKED_MEAT, 'cooked_meat', 'Cooked meat', COOKED_MEAT_HEAL);
material(Item.ANTLER, 'antler', 'Antler');
material(Item.TUFT, 'tuft', 'Tuft');
weapon(Item.ANTLER_SPEAR, 'antler_spear', 'Antler spear', SPEAR_MELEE);
material(Item.HEARTWOOD, 'heartwood', 'Heartwood');
weapon(Item.STONE_SWORD, 'stone_sword', 'Stone sword', STONE_SWORD_MELEE);
weapon(Item.IRON_SWORD, 'iron_sword', 'Iron sword', IRON_SWORD_MELEE);
food(Item.SALVE_MOSS, 'salve_moss', 'Salve moss', SALVE_MOSS_HEAL, SALVE_MOSS_STACK);

/** All items in id order: the blocks first, then the other items. */
export const ITEMS: readonly ItemDef[] = [...TABLE.values()].sort((a, b) => a.id - b.id);

/** The items that place a block, in id order (the Creative palette). */
export const BLOCK_ITEMS: readonly number[] = ITEMS.filter((item) => item.block !== null).map(
  (item) => item.id,
);

/** The blocks of the Creative palette: every block item, in id order (the tuft block last). */
export const PALETTE_ITEMS: readonly number[] = BLOCK_ITEMS;

export function getItemDef(id: number): ItemDef | undefined {
  return TABLE.get(id);
}

export function isItem(id: number): boolean {
  return TABLE.has(id);
}

/** The name for the user interface; an id this build does not know reads "Unknown item". */
export function itemLabel(id: number): string {
  return TABLE.get(id)?.label ?? 'Unknown item';
}

export function stackSizeOf(id: number): number {
  return TABLE.get(id)?.stackSize ?? STACK_SIZE;
}

/** Class and tier of a tool; null for everything else, also for an empty hand. */
export function toolOf(id: number | null | undefined): ToolDef | null {
  return id === null || id === undefined ? null : (TABLE.get(id)?.tool ?? null);
}
