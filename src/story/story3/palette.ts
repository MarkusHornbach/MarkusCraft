// The blocks the Old Works are drawn with (Trial 1e).
import { Block } from '../../world/blocks';

export const WORKS_PALETTE = {
  '.': 'air',
  // The land as it was.
  ',': 'keep',
  s: Block.STONE_BRICKS,
  S: Block.STONE,
  W: Block.WARDSTONE_BRICKS,
  w: Block.WARDSTONE,
  g: Block.GLOWING_WARDSTONE,
  o: Block.KEEPERS_LAMP,
  O: Block.KEEPERS_LAMP_LIT,
  P: Block.PLATE,
  i: Block.IRON_BLOCK,
  I: Block.INSCRIBED_STONE,
  L: Block.SLATE,
  G: Block.GLASS,
  p: Block.PLANKS,
  l: Block.LOG,
  t: Block.TUFT_BLOCK,
  b: Block.WORKBENCH,
  C: Block.CHEST,
  F: Block.CAMPFIRE,
  m: Block.GRASS,
  d: Block.DIRT,
  c: Block.COAL_ORE,
} as const;

/** The land's own places add what lies at a shore. */
export const LAND_PALETTE = {
  ...WORKS_PALETTE,
  a: Block.SAND,
  B: Block.SIGN_BOARD,
  v: Block.LEAVES,
} as const;

/** The full story's Works (H10) add the five materials' bricks, the fire behind a mouth and levers. */
export const FULL_PALETTE = {
  ...LAND_PALETTE,
  r: Block.BRICKS,
  e: Block.EMBERGLASS,
  k: Block.LEVER_DOWN,
} as const;

/** The Quiet Hall (B5a) adds a cup's torch, for a half that is lit from the start. */
export const HALL_PALETTE = { ...FULL_PALETTE, T: Block.TORCH } as const;
