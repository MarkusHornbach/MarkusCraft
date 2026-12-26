// Block registry: a data table describing every block, plus fast lookup arrays.
import {
  CAMPFIRE_LIGHT,
  EMBERGLASS_LIGHT,
  HOTBAR_SLOTS,
  LEAVES_OPACITY,
  LIGHT_MAX,
  TORCH_LIGHT,
  KEEPERS_LAMP_LIGHT,
  WARDSTONE_LIGHT,
  WATER_OPACITY,
} from '../game/config';
import type { HelpText } from '../text/text';

/** Texture tiles. The painters live in `render/textures/tiles.ts`, keyed by these ids. */
export const Tile = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  LOG_END: 5,
  LOG_BARK: 6,
  LEAVES: 7,
  PLANKS: 8,
  BRICKS: 9,
  GLASS: 10,
  WATER: 11,
  BEDROCK: 12,
  COAL_ORE: 13,
  IRON_ORE: 14,
  CLAY: 15,
  WORKBENCH_TOP: 16,
  WORKBENCH_SIDE: 17,
  FURNACE_SIDE: 18,
  FURNACE_TOP: 19,
  STONE_BRICKS: 20,
  IRON_BLOCK: 21,
  TORCH: 22,
  CHEST_TOP: 23,
  CHEST_SIDE: 24,
  TUFT_BLOCK: 25,
  HEARTWOOD_BLOCK: 26,
  WARDSTONE: 27,
  WARDSTONE_BRICKS: 28,
  GLOWING_WARDSTONE: 29,
  INSCRIBED_STONE: 30,
  SIGN_BOARD: 31,
  EMBERGLASS: 32,
  CAMPFIRE_STONE: 33,
  CAMPFIRE_FLAME: 34,
  PLATE: 35,
  SLATE: 36,
  KEEPERS_LAMP: 37,
  KEEPERS_LAMP_LIT: 38,
  LEVER_DOWN: 39,
  LEVER_UP: 40,
  KEYHOLE: 41,
} as const;
export type TileId = (typeof Tile)[keyof typeof Tile];
export const TILE_COUNT = Object.keys(Tile).length;
export const TILE_NAMES: readonly string[] = Object.keys(Tile).map((k) => k.toLowerCase());

/**
 * Block ids are written into save files: the table is append-only. An id is never reused
 * or renumbered (pinned by a unit test).
 */
export const Block = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  LOG: 5,
  LEAVES: 6,
  PLANKS: 7,
  BRICKS: 8,
  GLASS: 9,
  WATER: 10,
  BEDROCK: 11,
  COAL_ORE: 12,
  IRON_ORE: 13,
  CLAY: 14,
  WORKBENCH: 15,
  FURNACE: 16,
  STONE_BRICKS: 17,
  IRON_BLOCK: 18,
  TORCH: 19,
  CHEST: 20,
  TUFT_BLOCK: 21,
  HEARTWOOD_BLOCK: 22,
  WARDSTONE: 23,
  WARDSTONE_BRICKS: 24,
  GLOWING_WARDSTONE: 25,
  INSCRIBED_STONE: 26,
  SIGN_BOARD: 27,
  EMBERGLASS: 28,
  CAMPFIRE: 29,
  PLATE: 30,
  SLATE: 31,
  KEEPERS_LAMP: 32,
  KEEPERS_LAMP_LIT: 33,
  LEVER_DOWN: 34,
  LEVER_UP: 35,
  KEYHOLE: 36,
} as const;
export type BlockId = (typeof Block)[keyof typeof Block];

export type RenderKind = 'none' | 'opaque' | 'cutout' | 'translucent';

/** How a block is drawn and aimed at: a full cube, the torch's stick and flame, or the campfire. */
export type BlockShape = 'cube' | 'torch' | 'campfire';

export interface BlockTiles {
  top: TileId;
  side: TileId;
  bottom: TileId;
}

export interface BlockDef {
  id: number;
  /** Lower-case key, stable for code and tests. */
  name: string;
  /** Name shown in the user interface. */
  label: HelpText;
  /** Solid blocks collide with the player (physics). */
  solid: boolean;
  /** Targetable blocks stop the crosshair: they can be broken and placed against. */
  targetable: boolean;
  shape: BlockShape;
  /** The block stands on the block below and comes off when that one is broken. */
  needsSupport: boolean;
  render: RenderKind;
  /** Null only for blocks that are never drawn. */
  tiles: BlockTiles | null;
  /** Hotbar slot 1..9, or null if the block cannot be placed by the player. */
  slot: number | null;
  breakable: boolean;
  /** Replaceable cells (air, water) can receive a placed block. */
  replaceable: boolean;
  /** Whether the block darkens neighbouring faces through ambient occlusion. */
  castsAo: boolean;
  /** Cutout blocks only: hide faces between two blocks of this kind (glass panes merge). */
  mergesFaces: boolean;
  /** How much light the block takes away on top of the one level per step: 0–15 (opaque). */
  opacity: number;
  /** Block light the block gives off: 0–15. */
  emission: number;
  /**
   * An unbreakable block that is an item all the same (Kit 1b: the wardstones), placed from
   * the Creative palette and the dev tools; absent means "an item if it is breakable".
   */
  item?: boolean;
}

/**
 * Something set in wardstone (Story 3 H5: a lever, A1: a keyhole): an unbreakable cube,
 * no item, with its picture on the four sides.
 */
function setInStone(id: number, name: string, label: HelpText, side: TileId): BlockDef {
  const tiles = { top: Tile.WARDSTONE, side, bottom: Tile.WARDSTONE };
  return { ...solidBlock(id, name, label, tiles, null), breakable: false };
}

/** An unbreakable cube that is still an item (Kit 1b: wardstones; 1c: signs). */
function wardstone(
  id: number,
  name: string,
  label: HelpText,
  tile: TileId,
  emission: number,
): BlockDef {
  return {
    ...solidBlock(id, name, label, uniform(tile), null),
    breakable: false,
    item: true,
    emission,
  };
}

function uniform(tile: TileId): BlockTiles {
  return { top: tile, side: tile, bottom: tile };
}

function solidBlock(
  id: number,
  name: string,
  label: HelpText,
  tiles: BlockTiles,
  slot: number | null,
  render: RenderKind = 'opaque',
  castsAo = true,
  mergesFaces = false,
): BlockDef {
  return {
    id,
    name,
    label,
    solid: true,
    targetable: true,
    shape: 'cube',
    needsSupport: false,
    render,
    tiles,
    slot,
    breakable: true,
    replaceable: false,
    castsAo,
    mergesFaces,
    opacity: LIGHT_MAX,
    emission: 0,
  };
}

/** The block table, indexed by block id. Later phases append rows; ids never change. */
export const BLOCKS: readonly BlockDef[] = [
  {
    id: Block.AIR,
    name: 'air',
    label: { en: 'Air', de: 'Luft' },
    solid: false,
    targetable: false,
    shape: 'cube',
    needsSupport: false,
    render: 'none',
    tiles: null,
    slot: null,
    breakable: false,
    replaceable: true,
    castsAo: false,
    mergesFaces: false,
    opacity: 0,
    emission: 0,
  },
  solidBlock(
    Block.GRASS,
    'grass',
    { en: 'Grass', de: 'Gras' },
    { top: Tile.GRASS_TOP, side: Tile.GRASS_SIDE, bottom: Tile.DIRT },
    1,
  ),
  solidBlock(Block.DIRT, 'dirt', { en: 'Dirt', de: 'Erde' }, uniform(Tile.DIRT), 2),
  solidBlock(Block.STONE, 'stone', { en: 'Stone', de: 'Stein' }, uniform(Tile.STONE), 3),
  solidBlock(Block.SAND, 'sand', { en: 'Sand', de: 'Sand' }, uniform(Tile.SAND), 4),
  solidBlock(
    Block.LOG,
    'log',
    { en: 'Log', de: 'Stamm' },
    { top: Tile.LOG_END, side: Tile.LOG_BARK, bottom: Tile.LOG_END },
    5,
  ),
  {
    ...solidBlock(
      Block.LEAVES,
      'leaves',
      { en: 'Leaves', de: 'Laub' },
      uniform(Tile.LEAVES),
      6,
      'cutout',
      true,
    ),
    opacity: LEAVES_OPACITY,
  },
  solidBlock(Block.PLANKS, 'planks', { en: 'Planks', de: 'Bretter' }, uniform(Tile.PLANKS), 7),
  solidBlock(Block.BRICKS, 'bricks', { en: 'Bricks', de: 'Ziegel' }, uniform(Tile.BRICKS), 8),
  {
    ...solidBlock(
      Block.GLASS,
      'glass',
      { en: 'Glass', de: 'Glas' },
      uniform(Tile.GLASS),
      9,
      'cutout',
      false,
      true,
    ),
    opacity: 0,
  },
  {
    id: Block.WATER,
    name: 'water',
    label: { en: 'Water', de: 'Wasser' },
    solid: false,
    targetable: false,
    shape: 'cube',
    needsSupport: false,
    render: 'translucent',
    tiles: uniform(Tile.WATER),
    slot: null,
    breakable: false,
    replaceable: true,
    castsAo: false,
    mergesFaces: false,
    opacity: WATER_OPACITY,
    emission: 0,
  },
  {
    ...solidBlock(
      Block.BEDROCK,
      'bedrock',
      { en: 'Bedrock', de: 'Grundgestein' },
      uniform(Tile.BEDROCK),
      null,
    ),
    breakable: false,
  },
  solidBlock(
    Block.COAL_ORE,
    'coal_ore',
    { en: 'Coal ore', de: 'Kohleerz' },
    uniform(Tile.COAL_ORE),
    null,
  ),
  solidBlock(
    Block.IRON_ORE,
    'iron_ore',
    { en: 'Iron ore', de: 'Eisenerz' },
    uniform(Tile.IRON_ORE),
    null,
  ),
  solidBlock(Block.CLAY, 'clay', { en: 'Clay', de: 'Ton' }, uniform(Tile.CLAY), null),
  solidBlock(
    Block.WORKBENCH,
    'workbench',
    { en: 'Workbench', de: 'Werkbank' },
    { top: Tile.WORKBENCH_TOP, side: Tile.WORKBENCH_SIDE, bottom: Tile.PLANKS },
    null,
  ),
  solidBlock(
    Block.FURNACE,
    'furnace',
    { en: 'Furnace', de: 'Ofen' },
    { top: Tile.FURNACE_TOP, side: Tile.FURNACE_SIDE, bottom: Tile.FURNACE_TOP },
    null,
  ),
  solidBlock(
    Block.STONE_BRICKS,
    'stone_bricks',
    { en: 'Stone bricks', de: 'Steinziegel' },
    uniform(Tile.STONE_BRICKS),
    null,
  ),
  solidBlock(
    Block.IRON_BLOCK,
    'iron_block',
    { en: 'Iron block', de: 'Eisenblock' },
    uniform(Tile.IRON_BLOCK),
    null,
  ),
  {
    // The first block that is not a cube: no collision, lit by itself, stands on the floor.
    id: Block.TORCH,
    name: 'torch',
    label: { en: 'Torch', de: 'Fackel' },
    solid: false,
    targetable: true,
    shape: 'torch',
    needsSupport: true,
    render: 'cutout',
    tiles: uniform(Tile.TORCH),
    slot: null,
    breakable: true,
    replaceable: false,
    castsAo: false,
    mergesFaces: false,
    opacity: 0,
    emission: TORCH_LIGHT,
  },
  // The first block with state (Phase 8 part B3a): 27 slots, kept in `World.states`.
  solidBlock(
    Block.CHEST,
    'chest',
    { en: 'Chest', de: 'Truhe' },
    { top: Tile.CHEST_TOP, side: Tile.CHEST_SIDE, bottom: Tile.CHEST_TOP },
    null,
  ),
  // Phase 9 part C: 4 tufts of a hunted Tufthop make one; soft, decorative.
  solidBlock(
    Block.TUFT_BLOCK,
    'tuft_block',
    { en: 'Tuft block', de: 'Flaumblock' },
    uniform(Tile.TUFT_BLOCK),
    null,
  ),
  // Phase 9 part D: 4 heartwood of defeated Snarlstumps make one; breaks like planks.
  solidBlock(
    Block.HEARTWOOD_BLOCK,
    'heartwood_block',
    { en: 'Heartwood block', de: 'Herzholzblock' },
    uniform(Tile.HEARTWOOD_BLOCK),
    null,
  ),
  // Kit 1b: boundary stones of story worlds, unbreakable like bedrock yet items (placeable
  // from the Creative palette and the dev tools; no recipe).
  wardstone(Block.WARDSTONE, 'wardstone', { en: 'Wardstone', de: 'Wachstein' }, Tile.WARDSTONE, 0),
  wardstone(
    Block.WARDSTONE_BRICKS,
    'wardstone_bricks',
    { en: 'Wardstone bricks', de: 'Wachsteinziegel' },
    Tile.WARDSTONE_BRICKS,
    0,
  ),
  wardstone(
    Block.GLOWING_WARDSTONE,
    'glowing_wardstone',
    { en: 'Glowing wardstone', de: 'Leuchtender Wachstein' },
    Tile.GLOWING_WARDSTONE,
    WARDSTONE_LIGHT,
  ),
  // Kit 1c: signs, read with the use input; unbreakable, since a story finds a sign's text
  // by its cell (`src/story/signs.ts`).
  wardstone(
    Block.INSCRIBED_STONE,
    'inscribed_stone',
    { en: 'Inscribed stone', de: 'Beschriebener Stein' },
    Tile.INSCRIBED_STONE,
    0,
  ),
  wardstone(Block.SIGN_BOARD, 'sign_board', { en: 'Sign board', de: 'Schild' }, Tile.SIGN_BOARD, 0),
  // Story 2a: a lit glass block, the late building reward; breaks and yields like glass.
  {
    ...solidBlock(
      Block.EMBERGLASS,
      'emberglass',
      { en: 'Emberglass', de: 'Glutglas' },
      uniform(Tile.EMBERGLASS),
      null,
      'cutout',
      false,
      true,
    ),
    opacity: 0,
    emission: EMBERGLASS_LIGHT,
  },
  // Camp 1a: a low fire on a ring of stones; walked through, stands on the floor, lights its cell.
  {
    id: Block.CAMPFIRE,
    name: 'campfire',
    label: { en: 'Campfire', de: 'Lagerfeuer' },
    solid: false,
    targetable: true,
    shape: 'campfire',
    needsSupport: true,
    render: 'cutout',
    // `side` is the ring's stone, `top` the flame (the mesher reads both).
    tiles: { top: Tile.CAMPFIRE_FLAME, side: Tile.CAMPFIRE_STONE, bottom: Tile.CAMPFIRE_STONE },
    slot: null,
    breakable: true,
    replaceable: false,
    castsAo: false,
    mergesFaces: false,
    opacity: 0,
    emission: CAMPFIRE_LIGHT,
  },
  // Trial 1a: a plate in the floor that feels a foot or a block (`pressed`,
  // `src/story/conditions.ts`); a full cube, unbreakable, an item like the wardstones.
  wardstone(Block.PLATE, 'plate', { en: 'Stone plate', de: 'Steinplatte' }, Tile.PLATE, 0),
  // Trial 1f: the other voice's sign: dark, with pale writing; it has a second page (`signs.ts`).
  wardstone(Block.SLATE, 'slate', { en: 'Slate', de: 'Schiefertafel' }, Tile.SLATE, 0),
  // Trial 1h: a keepers' lamp, dark and burning: each has a rim of its own, so nine side by side
  // are nine (the wardstone's band runs on from block to block).
  wardstone(
    Block.KEEPERS_LAMP,
    'keepers_lamp',
    { en: "Keepers' lamp", de: 'Hüterlampe' },
    Tile.KEEPERS_LAMP,
    0,
  ),
  wardstone(
    Block.KEEPERS_LAMP_LIT,
    'keepers_lamp_lit',
    { en: "Burning keepers' lamp", de: 'Brennende Hüterlampe' },
    Tile.KEEPERS_LAMP_LIT,
    KEEPERS_LAMP_LIGHT,
  ),
  setInStone(Block.LEVER_DOWN, 'lever_down', { en: 'Lever', de: 'Hebel' }, Tile.LEVER_DOWN),
  setInStone(
    Block.LEVER_UP,
    'lever_up',
    { en: 'Raised lever', de: 'Hochgestellter Hebel' },
    Tile.LEVER_UP,
  ),
  setInStone(Block.KEYHOLE, 'keyhole', { en: 'Keyhole', de: 'Schlüsselloch' }, Tile.KEYHOLE),
];

/** Story 3 H5: whether a block is a lever (the `pull` action's block). */
export function isLever(id: number): boolean {
  return id === Block.LEVER_DOWN || id === Block.LEVER_UP;
}

/** Kit 1c: whether a block is a sign (the `read` action's block). */
export function isSign(id: number): boolean {
  return id === Block.INSCRIBED_STONE || id === Block.SIGN_BOARD || id === Block.SLATE;
}

export const RENDER_NONE = 0;
export const RENDER_OPAQUE = 1;
export const RENDER_CUTOUT = 2;
export const RENDER_TRANSLUCENT = 3;
export const SHAPE_CUBE = 0;
export const SHAPE_TORCH = 1;
export const SHAPE_CAMPFIRE = 2;
const SHAPE_CODES: Record<BlockShape, number> = {
  cube: SHAPE_CUBE,
  torch: SHAPE_TORCH,
  campfire: SHAPE_CAMPFIRE,
};
const RENDER_CODES: Record<RenderKind, number> = {
  none: RENDER_NONE,
  opaque: RENDER_OPAQUE,
  cutout: RENDER_CUTOUT,
  translucent: RENDER_TRANSLUCENT,
};

// Flat lookup arrays for hot paths (meshing, physics). Unknown ids behave like air.
export const BLOCK_SOLID = new Uint8Array(256);
export const BLOCK_TARGETABLE = new Uint8Array(256);
/** `SHAPE_CUBE`, `SHAPE_TORCH` or `SHAPE_CAMPFIRE`. */
export const BLOCK_SHAPE = new Uint8Array(256);
export const BLOCK_NEEDS_SUPPORT = new Uint8Array(256);
export const BLOCK_RENDER = new Uint8Array(256);
export const BLOCK_CASTS_AO = new Uint8Array(256);
export const BLOCK_MERGES_FACES = new Uint8Array(256);
export const BLOCK_REPLACEABLE = new Uint8Array(256).fill(1);
export const BLOCK_TILE_TOP = new Uint8Array(256);
export const BLOCK_TILE_SIDE = new Uint8Array(256);
export const BLOCK_TILE_BOTTOM = new Uint8Array(256);
export const BLOCK_OPACITY = new Uint8Array(256);
export const BLOCK_EMISSION = new Uint8Array(256);
for (const def of BLOCKS) {
  BLOCK_OPACITY[def.id] = def.opacity;
  BLOCK_EMISSION[def.id] = def.emission;
  BLOCK_SOLID[def.id] = def.solid ? 1 : 0;
  BLOCK_TARGETABLE[def.id] = def.targetable ? 1 : 0;
  BLOCK_SHAPE[def.id] = SHAPE_CODES[def.shape];
  BLOCK_NEEDS_SUPPORT[def.id] = def.needsSupport ? 1 : 0;
  BLOCK_RENDER[def.id] = RENDER_CODES[def.render];
  BLOCK_CASTS_AO[def.id] = def.castsAo ? 1 : 0;
  BLOCK_MERGES_FACES[def.id] = def.mergesFaces ? 1 : 0;
  BLOCK_REPLACEABLE[def.id] = def.replaceable ? 1 : 0;
  if (def.tiles) {
    BLOCK_TILE_TOP[def.id] = def.tiles.top;
    BLOCK_TILE_SIDE[def.id] = def.tiles.side;
    BLOCK_TILE_BOTTOM[def.id] = def.tiles.bottom;
  }
}

/**
 * `BLOCK_SOLID` with leaves passable: the player's movement while "Collide with leaves" is
 * off (Phase 7 part A). Leaves stay solid everywhere else (support, placing, raycast).
 */
export const BLOCK_SOLID_PASSABLE_LEAVES = BLOCK_SOLID.slice();
BLOCK_SOLID_PASSABLE_LEAVES[Block.LEAVES] = 0;

/** Block ids of the hotbar, index 0 = slot 1. */
export const HOTBAR_BLOCKS: readonly number[] = Array.from({ length: HOTBAR_SLOTS }, (_, i) => {
  const def = BLOCKS.find((b) => b.slot === i + 1);
  if (!def) throw new Error(`No block assigned to hotbar slot ${i + 1}`);
  return def.id;
});

export function getBlockDef(id: number): BlockDef {
  return BLOCKS[id] ?? BLOCKS[Block.AIR];
}

export function isSolid(id: number): boolean {
  return BLOCK_SOLID[id] === 1;
}

/**
 * Blocks a player can hold and place: every targetable block that can also be broken again,
 * and the unbreakable blocks marked `item` (Kit 1b: the wardstones).
 */
export function isPlaceable(id: number): boolean {
  const def = BLOCKS[id];
  return def !== undefined && def.targetable && (def.breakable || def.item === true);
}

/** Whether a block can carry a block that needs support: a solid full cube. */
export function isSupport(id: number): boolean {
  return BLOCK_SOLID[id] === 1 && BLOCK_SHAPE[id] === SHAPE_CUBE;
}
