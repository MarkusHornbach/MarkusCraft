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
import { type HelpText, type Shown, tHelp } from '../text/text';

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
  TOR_KEY: 277,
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
  label: HelpText;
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

const UNKNOWN_ITEM: HelpText = { en: 'Unknown item', de: 'Unbekannter Gegenstand' };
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

function material(id: number, name: string, label: HelpText, stack = STACK_SIZE): void {
  TABLE.set(id, {
    id,
    name,
    label,
    stackSize: stack,
    block: null,
    tool: null,
    food: null,
    weapon: null,
  });
}

function food(id: number, name: string, label: HelpText, heal: number, stack = STACK_SIZE): void {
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
function weapon(id: number, name: string, label: HelpText, melee: MeleeValues): void {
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
function tool(id: number, name: string, label: HelpText, cls: ToolClass, tier: ToolTier): void {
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

material(Item.COAL, 'coal', { en: 'Coal', de: 'Kohle' });
material(Item.STICK, 'stick', { en: 'Stick', de: 'Stock' });
material(Item.IRON_INGOT, 'iron_ingot', { en: 'Iron ingot', de: 'Eisenbarren' });
tool(
  Item.WOODEN_PICKAXE,
  'wooden_pickaxe',
  { en: 'Wooden pickaxe', de: 'Holzspitzhacke' },
  'pickaxe',
  1,
);
tool(Item.WOODEN_AXE, 'wooden_axe', { en: 'Wooden axe', de: 'Holzaxt' }, 'axe', 1);
tool(Item.WOODEN_SHOVEL, 'wooden_shovel', { en: 'Wooden shovel', de: 'Holzschaufel' }, 'shovel', 1);
tool(
  Item.STONE_PICKAXE,
  'stone_pickaxe',
  { en: 'Stone pickaxe', de: 'Steinspitzhacke' },
  'pickaxe',
  2,
);
tool(Item.STONE_AXE, 'stone_axe', { en: 'Stone axe', de: 'Steinaxt' }, 'axe', 2);
tool(Item.STONE_SHOVEL, 'stone_shovel', { en: 'Stone shovel', de: 'Steinschaufel' }, 'shovel', 2);
tool(
  Item.IRON_PICKAXE,
  'iron_pickaxe',
  { en: 'Iron pickaxe', de: 'Eisenspitzhacke' },
  'pickaxe',
  3,
);
tool(Item.IRON_AXE, 'iron_axe', { en: 'Iron axe', de: 'Eisenaxt' }, 'axe', 3);
tool(Item.IRON_SHOVEL, 'iron_shovel', { en: 'Iron shovel', de: 'Eisenschaufel' }, 'shovel', 3);
food(Item.RAW_MEAT, 'raw_meat', { en: 'Raw meat', de: 'Rohes Fleisch' }, RAW_MEAT_HEAL);
food(
  Item.COOKED_MEAT,
  'cooked_meat',
  { en: 'Cooked meat', de: 'Gebratenes Fleisch' },
  COOKED_MEAT_HEAL,
);
material(Item.ANTLER, 'antler', { en: 'Antler', de: 'Geweih' });
material(Item.TUFT, 'tuft', { en: 'Tuft', de: 'Flaum' });
weapon(Item.ANTLER_SPEAR, 'antler_spear', { en: 'Antler spear', de: 'Geweihspeer' }, SPEAR_MELEE);
material(Item.HEARTWOOD, 'heartwood', { en: 'Heartwood', de: 'Herzholz' });
weapon(
  Item.STONE_SWORD,
  'stone_sword',
  { en: 'Stone sword', de: 'Steinschwert' },
  STONE_SWORD_MELEE,
);
weapon(Item.IRON_SWORD, 'iron_sword', { en: 'Iron sword', de: 'Eisenschwert' }, IRON_SWORD_MELEE);
food(
  Item.SALVE_MOSS,
  'salve_moss',
  { en: 'Salve moss', de: 'Heilmoos' },
  SALVE_MOSS_HEAL,
  SALVE_MOSS_STACK,
);
// Story 3 H5: one of a kind, for the last gate of the story.
material(Item.TOR_KEY, 'tor_key', { en: 'Tor key', de: 'Schlüssel zum Tor Gate' }, 1);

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
export function itemLabel(id: number): Shown {
  return tHelp(itemText(id));
}

/** The same in both languages, for sentences around it and for the developer tools. */
export function itemText(id: number): HelpText {
  return TABLE.get(id)?.label ?? UNKNOWN_ITEM;
}

export function stackSizeOf(id: number): number {
  return TABLE.get(id)?.stackSize ?? STACK_SIZE;
}

/** Class and tier of a tool; null for everything else, also for an empty hand. */
export function toolOf(id: number | null | undefined): ToolDef | null {
  return id === null || id === undefined ? null : (TABLE.get(id)?.tool ?? null);
}
