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

/**
 * Story 3 H1: a small walled room with two chests (`store`, `spare`), a plate (`plate`, the
 * cell above is `on`) and a door in the south wall; the gate in the north wall. 7 × 5 × 7.
 */
export const TEST_ROOM: Template = {
  id: 'test-room',
  palette: {
    '#': Block.STONE_BRICKS,
    _: Block.STONE,
    P: Block.PLATE,
    W: Block.WARDSTONE_BRICKS,
    C: Block.CHEST,
    '.': 'air',
  },
  layers: [
    ['#######', '#_____#', '#_____#', '#__P__#', '#_____#', '#_____#', '#######'],
    ['###.###', '#C...C#', '#.....#', '#.....#', '#.....#', '#.....#', '###W###'],
    ['###.###', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '###W###'],
    ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
    ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    walls: { from: [0, 0, 0], to: [6, 3, 6], closed: true },
    gate: { at: [3, 1, 0] },
    store: { at: [1, 1, 1] },
    spare: { at: [5, 1, 1] },
    plate: { at: [3, 0, 3] },
    on: { at: [3, 1, 3] },
    door: { from: [3, 1, 6], to: [3, 2, 6] },
  },
};

/**
 * Story 3 H3: a ruin with a room of 5 × 6 (`floor`) and a third of its roof, a door in its south
 * wall, a chest in it (`store`) and a fire bowl before it (`bowl`): a square of stone in the
 * ground, the fire on one of its two cells of earth, a log goes in anywhere on it (H4). 7 × 5 × 13.
 */
export const TEST_HOME: Template = {
  id: 'test-home',
  palette: {
    '#': Block.STONE_BRICKS,
    '=': Block.PLANKS,
    _: Block.STONE,
    d: Block.DIRT,
    F: Block.CAMPFIRE,
    C: Block.CHEST,
    '.': 'air',
    '~': 'keep',
  },
  layers: [
    [
      '#######',
      '#_____#',
      '#_____#',
      '#_____#',
      '#_____#',
      '#_____#',
      '#_____#',
      '###_###',
      '~~___~~',
      '~~___~~',
      '~####~~',
      '~#dd#~~',
      '~####~~',
    ],
    [
      '#######',
      '#C....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '###.###',
      '.......',
      '.......',
      '.......',
      '...F...',
      '.......',
    ],
    [
      '#######',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '###.###',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
    ],
    [
      '#######',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#######',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
    ],
    [
      '#######',
      '#=====#',
      '#=====#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#######',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
    ],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    floor: { from: [1, 1, 1], to: [5, 1, 6] },
    // The cell of the roof over the door's side, the last one a player closes.
    ridge: { at: [3, 4, 6] },
    store: { at: [1, 1, 1] },
    bowl: { at: [3, 1, 11] },
    // Where a log goes in: over the whole bowl, so that nobody has to hit one cell of it.
    log: { from: [1, 1, 10], to: [4, 1, 12] },
    // The bowl itself and the air on it: nobody builds or digs there.
    hearth: { from: [1, 0, 10], to: [4, 1, 12] },
    stand: { at: [3, 1, 9] },
  },
};

/** Trial 1d: x of the dark hall's lights; between them 4, 7 and 9 dark cells on the middle line. */
export const DARK_HALL_LIGHTS = [3, 18, 36, 56] as const;
/** Its side niches (first and last x), one beside each dark run: room to wait in. */
const DARK_HALL_NICHES = [
  [10, 11],
  [26, 28],
  [45, 47],
] as const;
const DARK_HALL_X = 63;
const DARK_HALL_Z = 25;

/** One row of the dark hall at height `y`: walls, corridor (z 6–8), niches, window, chamber. */
function darkHallRow(y: number, z: number): string {
  let row = '';
  for (let x = 0; x < DARK_HALL_X; x++) {
    const corridor = z >= 6 && z <= 8 && x >= 1 && x <= DARK_HALL_X - 2;
    const door = x === 0 && z === 7 && y <= 2;
    const niche = z >= 1 && z <= 5 && DARK_HALL_NICHES.some(([a, b]) => x >= a && x <= b);
    const chamber = z >= 10 && z <= 23 && x >= 1 && x <= 6;
    const pane = z === 9 && x >= 2 && x <= 4 && y <= 2;
    if (y === 0 || y === 4) row += '#';
    else if (pane) row += 'G';
    else if (y === 1 && z === 8 && DARK_HALL_LIGHTS.some((l) => l === x)) row += 'T';
    else row += corridor || door || niche || chamber ? '.' : '#';
  }
  return row;
}

/**
 * Trial 1d: a roofed hall with four torches, side niches beside the dark runs between them, and
 * a window beside the first torch into a dark chamber nobody can enter.
 */
export const TEST_DARK_HALL: Template = {
  id: 'test-dark-hall',
  palette: { '#': Block.STONE_BRICKS, G: Block.GLASS, T: Block.TORCH, C: Block.CHEST, '.': 'air' },
  layers: [0, 1, 2, 3, 4].map((y) =>
    Array.from({ length: DARK_HALL_Z }, (_, z) => {
      const row = darkHallRow(y, z);
      // The supply chest beside the first light.
      return y === 1 && z === 6 ? `${row.slice(0, 5)}C${row.slice(6)}` : row;
    }),
  ),
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    hall: { from: [1, 1, 1], to: [DARK_HALL_X - 2, 3, DARK_HALL_Z - 2] },
    'light-1': { at: [DARK_HALL_LIGHTS[0], 1, 7] },
    'light-2': { at: [DARK_HALL_LIGHTS[1], 1, 7] },
    'light-3': { at: [DARK_HALL_LIGHTS[2], 1, 7] },
    'light-4': { at: [DARK_HALL_LIGHTS[3], 1, 7] },
    supply: { at: [5, 1, 6] },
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
  TEST_ROOM,
  TEST_HOME,
  TEST_DARK_HALL,
];

/**
 * Story 3 H5: a walled yard with an open west gate: three levers in its north wall (`lever`,
 * `asking`, `dead`), two chests under them (`store`, `own`), a keepers' lamp standing loose
 * (`loose`), a free cell (`cup`), one lamp set in the east wall (`fixed`), a door in the south
 * wall. 9 × 5 × 7.
 */
export const TEST_TOOLS: Template = {
  id: 'test-tools',
  palette: {
    '#': Block.STONE_BRICKS,
    _: Block.STONE,
    L: Block.LEVER_DOWN,
    H: Block.KEEPERS_LAMP_LIT,
    W: Block.WARDSTONE_BRICKS,
    C: Block.CHEST,
    '.': 'air',
  },
  layers: [
    ['#########', '#_______#', '#_______#', '_________', '#_______#', '#_______#', '#########'],
    ['#########', '#C.....C#', '#.......#', '........#', '#.......#', '#H......#', '####W####'],
    ['##L#L#L##', '#.......#', '#.......#', '........H', '#.......#', '#.......#', '####W####'],
    ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
    ['.........', '.........', '.........', '.........', '.........', '.........', '.........'],
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    walls: { from: [0, 0, 0], to: [8, 3, 6], closed: true },
    inner: { from: [1, 1, 1], to: [7, 2, 5] },
    gate: { at: [0, 1, 3] },
    stand: { at: [4, 1, 3] },
    lever: { at: [2, 2, 0] },
    asking: { at: [4, 2, 0] },
    dead: { at: [6, 2, 0] },
    store: { at: [1, 1, 1] },
    own: { at: [7, 1, 1] },
    loose: { at: [1, 1, 5] },
    cup: { at: [3, 1, 5] },
    fixed: { at: [8, 2, 3] },
    door: { from: [4, 1, 6], to: [4, 2, 6] },
  },
};

/**
 * Story 3 A1: a walled yard (`inner`, the ground of a camp at `den`) with an open gate in its south
 * wall and a chest set into it (`store`, opened from outside too). In its north wall a keyhole (`lock`) beside a door (`door`) to a small room
 * (`room`), and a second door that only answers (`shut`). Three rows of
 * pavement before the gate. 11 × 5 × 16.
 */
export const TEST_LOCK: Template = {
  id: 'test-lock',
  palette: {
    '#': Block.STONE_BRICKS,
    _: Block.STONE,
    K: Block.KEYHOLE,
    W: Block.WARDSTONE_BRICKS,
    C: Block.CHEST,
    '.': 'air',
  },
  layers: [
    [
      '###########',
      '#____######',
      '#____######',
      '##_########',
      '#_________#',
      '#_________#',
      '#_________#',
      '#_________#',
      '#_________#',
      '#_________#',
      '#_________#',
      '#_________#',
      '#####_#####',
      '___________',
      '___________',
      '___________',
    ],
    [
      '###########',
      '#....######',
      '#....######',
      '##W#####W##',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '###C#.#####',
      '...........',
      '...........',
      '...........',
    ],
    [
      '###########',
      '#....######',
      '#....######',
      '##WK####W##',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#####.#####',
      '...........',
      '...........',
      '...........',
    ],
    [
      '###########',
      '#....######',
      '#....######',
      '###########',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#.........#',
      '###########',
      '...........',
      '...........',
      '...........',
    ],
    Array.from({ length: 16 }, () => '...........'),
  ],
  foundation: Block.STONE,
  clearAbove: true,
  markers: {
    walls: { from: [0, 0, 0], to: [10, 3, 12], closed: true },
    inner: { from: [1, 1, 4], to: [9, 3, 11] },
    room: { from: [1, 1, 1], to: [4, 2, 2] },
    gate: { at: [5, 1, 12] },
    stand: { at: [3, 1, 5] },
    den: { at: [5, 1, 7] },
    store: { at: [3, 1, 12] },
    lock: { at: [3, 2, 3] },
    door: { from: [2, 1, 3], to: [2, 2, 3] },
    shut: { from: [8, 1, 3], to: [8, 2, 3] },
  },
};
