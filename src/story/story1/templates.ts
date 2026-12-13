// The templates of the chapter `story-1` (Story 1b): its places, built from existing blocks only.
import { Block } from '../../world/blocks';
import type { Template } from '../templates/template';

/**
 * The waystation: a roofless ruin of stone bricks with a plank floor, low broken walls, a
 * doorway in the south wall, a plank bench, the board on a log post facing the start and two
 * torches on the north corner posts. 11 × 4 × 9.
 */
export const S1_WAYSTATION: Template = {
  id: 's1-waystation',
  palette: {
    '#': Block.STONE_BRICKS,
    p: Block.PLANKS,
    l: Block.LOG,
    b: Block.SIGN_BOARD,
    t: Block.TORCH,
    '.': 'air',
  },
  layers: [
    [
      '###########',
      '#ppppppppp#',
      '#ppppppppp#',
      '#ppppppppp#',
      '#ppppppppp#',
      '#ppppppppp#',
      '#ppppppppp#',
      '#ppppppppp#',
      '###########',
    ],
    [
      'l#########l',
      '#....l....#',
      '#.........#',
      '#.........#',
      '#pp.......#',
      '#.........#',
      '#.........#',
      '#.........#',
      'l####.####l',
    ],
    [
      'l###...###l',
      '#....b....#',
      '#.........#',
      '..........#',
      '#.........#',
      '#..........',
      '#.........#',
      '..........#',
      'l##.....##l',
    ],
    [
      't.........t',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
    ],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    start: { at: [5, 1, 5] },
    board: { at: [5, 2, 1] },
    yard: { from: [1, 1, 1], to: [9, 3, 7] },
  },
};

/**
 * A keeper's stone: an inscribed stone on a short wardstone-brick column on a 3 × 3 plinth of
 * wardstone bricks with a glowing wardstone at one corner, so it shows at night. 3 × 3 × 3.
 */
export const S1_STONE: Template = {
  id: 's1-stone',
  palette: {
    '#': Block.WARDSTONE_BRICKS,
    o: Block.GLOWING_WARDSTONE,
    I: Block.INSCRIBED_STONE,
    '.': 'air',
  },
  layers: [
    ['o##', '###', '###'],
    ['...', '.#.', '...'],
    ['...', '.I.', '...'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: { stone: { at: [1, 2, 1] } },
};

/**
 * The barrow: a hall of wardstone bricks (5 wide, 4 high, 9 deep inside) dug into a slope,
 * entered from the north through a cut in the ground and a doorway sealed by planks; four
 * glowing wardstones in the walls, a chest on a plinth at the far end and an inscribed stone
 * beside it; a cover of dirt and grass on the roof. Placed with its floor at the foot of the
 * slope. 7 × 7 × 14.
 */
export const S1_BARROW: Template = {
  id: 's1-barrow',
  palette: {
    '#': Block.WARDSTONE_BRICKS,
    o: Block.GLOWING_WARDSTONE,
    p: Block.PLANKS,
    s: Block.STONE_BRICKS,
    C: Block.CHEST,
    I: Block.INSCRIBED_STONE,
    d: Block.DIRT,
    g: Block.GRASS,
    '.': 'air',
    ' ': 'keep',
  },
  layers: [
    // The floor: a path of stone bricks in the cut, wardstone bricks under the hall.
    [
      ' sssss ',
      ' sssss ',
      ' sssss ',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
    ],
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      '##ppp##',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.I#..#',
      '#######',
    ],
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      '##ppp##',
      '#.....#',
      '#.....#',
      'o.....o',
      '#.....#',
      '#.....#',
      '#.....#',
      'o.....o',
      '#.....#',
      '#..C..#',
      '#######',
    ],
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      '##ppp##',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#######',
    ],
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      '#######',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#######',
    ],
    // The roof.
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
    ],
    // The cover.
    [
      ' ..... ',
      ' ..... ',
      ' ..... ',
      'ggggggg',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
      'ddddddd',
    ],
  ],
  foundation: Block.STONE,
  markers: {
    seal: { from: [2, 1, 3], to: [4, 3, 3] },
    door: { at: [3, 1, 2] },
    hall: { from: [1, 1, 4], to: [5, 4, 12] },
    chest: { at: [3, 2, 12] },
    note: { at: [2, 1, 12] },
  },
};

/**
 * The beacon: a 7 × 7 platform of stone bricks, four short wardstone pillars with glowing
 * tops at the corners, a central pillar of wardstone bricks whose top holds the cup (an air
 * cell between two wardstones), stone-brick steps from the north edge up to a standing cell
 * beside the cup, and an inscribed stone at the south edge. 7 × 5 × 7.
 */
export const S1_BEACON: Template = {
  id: 's1-beacon',
  palette: {
    s: Block.STONE_BRICKS,
    '#': Block.WARDSTONE_BRICKS,
    w: Block.WARDSTONE,
    o: Block.GLOWING_WARDSTONE,
    I: Block.INSCRIBED_STONE,
    '.': 'air',
  },
  layers: [
    ['sssssss', 'sssssss', 'sssssss', 'sssssss', 'sssssss', 'sssssss', 'sssssss'],
    ['w..s..w', '...s...', '...s...', '...#...', '.......', '.......', 'w..I..w'],
    ['o.....o', '...s...', '...s...', '...#...', '.......', '.......', 'o.....o'],
    ['.......', '.......', '...s...', '...#...', '.......', '.......', '.......'],
    ['.......', '.......', '.......', '..w.w..', '.......', '.......', '.......'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    cup: { at: [3, 4, 3] },
    top: { from: [0, 0, 0], to: [6, 4, 6] },
    foot: { at: [3, 1, 5] },
    stone: { at: [3, 1, 6] },
  },
};

/**
 * The hollow oak: a big tree of logs and leaves whose 3 × 3 trunk is hollow at the bottom,
 * with a 1 × 2 opening to the south and a small chest inside. 7 × 11 × 7.
 */
export const S1_OAK: Template = {
  id: 's1-oak',
  palette: {
    l: Block.LOG,
    L: Block.LEAVES,
    C: Block.CHEST,
    '.': 'air',
    ' ': 'keep',
  },
  layers: [
    ['       ', '       ', '  lll  ', '  lll  ', '  lll  ', '       ', '       '],
    ['.......', '.......', '..lll..', '..lCl..', '..l.l..', '.......', '.......'],
    ['.......', '.......', '..lll..', '..l.l..', '..l.l..', '.......', '.......'],
    ['.......', '.......', '..lll..', '..lll..', '..lll..', '.......', '.......'],
    ['.......', '.......', '..lll..', '..lll..', '..lll..', '.......', '.......'],
    ['.......', '...l...', '..lll..', '.lllll.', '..lll..', '...l...', '.......'],
    ['.LLLLL.', 'LLLlLLL', 'LLlllLL', 'LlllllL', 'LLlllLL', 'LLLlLLL', '.LLLLL.'],
    ['.LLLLL.', 'LLLLLLL', 'LLLlLLL', 'LLlllLL', 'LLLlLLL', 'LLLLLLL', '.LLLLL.'],
    ['..LLL..', '.LLLLL.', 'LLLLLLL', 'LLLlLLL', 'LLLLLLL', '.LLLLL.', '..LLL..'],
    ['.......', '..LLL..', '.LLLLL.', '.LLLLL.', '.LLLLL.', '..LLL..', '.......'],
    ['.......', '.......', '...L...', '..LLL..', '...L...', '.......', '.......'],
  ],
  foundation: Block.DIRT,
  clearAbove: true,
  markers: { chest: { at: [3, 1, 3] }, inside: { from: [3, 1, 3], to: [3, 2, 3] } },
};

/** Every template of the chapter (the round trip runs over all of them). */
export const STORY1_TEMPLATES: readonly Template[] = [
  S1_WAYSTATION,
  S1_STONE,
  S1_BARROW,
  S1_BEACON,
  S1_OAK,
];
