// Neutral test templates of the story kit (Kit 1b): asymmetric shapes for the round trip, a walled yard.
import { Block } from '../../world/blocks';
import type { Template } from './template';

/**
 * A walled yard of wardstone bricks with glowing corners, a gate in the north wall and a
 * marked inner floor; the walls are a closed region (plan 6.10). 9 × 4 × 9.
 */
export const TEST_YARD: Template = {
  id: 'test-yard',
  palette: {
    '#': Block.WARDSTONE_BRICKS,
    o: Block.GLOWING_WARDSTONE,
    w: Block.WARDSTONE,
    '.': 'air',
    _: Block.STONE,
  },
  layers: [
    // Floor.
    [
      'wwwwwwwww',
      'w_______w',
      'w_______w',
      'w_______w',
      'w_______w',
      'w_______w',
      'w_______w',
      'w_______w',
      'wwwwwwwww',
    ],
    // Two wall layers with a gate (two cells high) in the north wall.
    [
      'o###.###o',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      'o#######o',
    ],
    [
      '####.####',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#########',
    ],
    [
      'o#######o',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#.......#',
      'o#######o',
    ],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    gate: { at: [4, 1, 0] },
    inner: { from: [1, 1, 1], to: [7, 2, 7] },
    walls: { from: [0, 0, 0], to: [8, 3, 8], closed: true },
    corner: { at: [0, 1, 0] },
  },
};

/** An L-shaped, asymmetric block of stone with a tower: every orientation looks different. */
export const TEST_ELL: Template = {
  id: 'test-ell',
  palette: { s: Block.STONE, b: Block.BRICKS, g: Block.GLASS, ' ': 'keep', '.': 'air' },
  layers: [
    ['sss.', 's   ', 'sbg '],
    ['b.. ', 'g   ', '    '],
    ['b   ', '    ', '    '],
  ],
  markers: { tip: { at: [0, 2, 0] }, foot: { from: [1, 0, 0], to: [2, 0, 0] } },
};

/** A small arch of planks with a torch: `keep` around it, a template without foundation. */
export const TEST_ARCH: Template = {
  id: 'test-arch',
  palette: { p: Block.PLANKS, t: Block.TORCH, l: Block.LOG, '.': 'air' },
  layers: [
    ['l.l', 'l.l'],
    ['ltl', 'l.l'],
    ['ppp', 'ppl'],
  ],
  markers: { light: { at: [1, 1, 0] } },
};

/**
 * Kit 1c: a row of three signs on a brick plinth: an inscribed stone (`a`), a sign board
 * without a story entry (`blank`) and a sign board (`b`). 5 × 2 × 1.
 */
export const TEST_SIGNS: Template = {
  id: 'test-signs',
  palette: {
    '#': Block.STONE_BRICKS,
    A: Block.INSCRIBED_STONE,
    B: Block.SIGN_BOARD,
    '.': 'air',
  },
  layers: [['#####'], ['A.B.B']],
  foundation: Block.STONE,
  clearAbove: true,
  markers: { a: { at: [0, 1, 0] }, blank: { at: [2, 1, 0] }, b: { at: [4, 1, 0] } },
};

/**
 * Story 1a: a brick plinth with a chest at the west end (`chest`) and a pedestal at the east
 * end whose top cell is the socket (`socket`, air: a block is placed there). 5 × 3 × 3.
 */
export const TEST_SOCKET: Template = {
  id: 'test-socket',
  palette: {
    '#': Block.STONE_BRICKS,
    C: Block.CHEST,
    P: Block.WARDSTONE_BRICKS,
    '.': 'air',
  },
  layers: [
    ['#####', '#####', '#####'],
    ['.....', 'C...P', '.....'],
    ['.....', '.....', '.....'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: { chest: { at: [0, 1, 1] }, socket: { at: [4, 2, 1] } },
};

/**
 * Story 2a: a brick pad with a chest and a row of six building cells (`w1` … `w6`) on its far
 * edge, for a `blockAt` build (`kit-progress`).
 */
export const TEST_PAD: Template = {
  id: 'test-pad',
  palette: {
    '#': Block.STONE_BRICKS,
    C: Block.CHEST,
    '.': 'air',
  },
  layers: [
    ['######', '######', '######'],
    ['C.....', '......', '......'],
    ['......', '......', '......'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    chest: { at: [0, 1, 0] },
    w1: { at: [0, 1, 2] },
    w2: { at: [1, 1, 2] },
    w3: { at: [2, 1, 2] },
    w4: { at: [3, 1, 2] },
    w5: { at: [4, 1, 2] },
    w6: { at: [5, 1, 2] },
  },
};

/**
 * Trial 1a: a small walled yard with two plates (`a`, `b`; the cells above are `on-a`, `on-b`),
 * a stone per plate over the door (`stone-a`, `stone-b`), the door in the south wall and a cell
 * where a block appears (`block`); the gate in the north wall. 7 × 6 × 7.
 */
export const TEST_PLATES: Template = {
  id: 'test-plates',
  palette: {
    '#': Block.STONE_BRICKS,
    _: Block.STONE,
    P: Block.PLATE,
    W: Block.WARDSTONE_BRICKS,
    w: Block.WARDSTONE,
    '.': 'air',
  },
  layers: [
    ['#######', '#_____#', '#_____#', '#_P_P_#', '#_____#', '#_____#', '#######'],
    ['###.###', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '###W###'],
    ['###.###', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '###W###'],
    ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '##w#w##'],
    ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    walls: { from: [0, 0, 0], to: [6, 3, 6], closed: true },
    inner: { from: [1, 1, 1], to: [5, 2, 5] },
    gate: { at: [3, 1, 0] },
    a: { at: [2, 0, 3] },
    b: { at: [4, 0, 3] },
    'on-a': { at: [2, 1, 3] },
    'on-b': { at: [4, 1, 3] },
    'stone-a': { at: [2, 3, 6] },
    'stone-b': { at: [4, 3, 6] },
    door: { from: [3, 1, 6], to: [3, 2, 6] },
    block: { at: [1, 1, 1] },
  },
};

/** Trial 1c: an open hearth: a floor with a fixed campfire and two chests. */
export const TEST_HEARTH: Template = {
  id: 'test-hearth',
  palette: {
    '#': Block.STONE_BRICKS,
    _: Block.STONE,
    F: Block.CAMPFIRE,
    C: Block.CHEST,
    '.': 'air',
  },
  layers: [
    ['#######', '#_____#', '#_____#', '#_____#', '#_____#', '#_____#', '#######'],
    ['.......', '.......', '.C...C.', '.......', '...F...', '.......', '.......'],
    ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    floor: { from: [0, 0, 0], to: [6, 2, 6] },
    stand: { at: [3, 1, 2] },
    fire: { at: [3, 1, 4] },
    food: { at: [1, 1, 2] },
    fuel: { at: [5, 1, 2] },
  },
};

/** Every test template (the round trip runs over all of them). */
export const TEST_TEMPLATES: readonly Template[] = [
  TEST_YARD,
  TEST_ELL,
  TEST_ARCH,
  TEST_SIGNS,
  TEST_SOCKET,
  TEST_PLATES,
  TEST_PAD,
  TEST_HEARTH,
];
