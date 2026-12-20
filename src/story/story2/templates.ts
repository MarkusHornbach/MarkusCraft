// The templates of the chapter `story-2` (Story 2b): its places, drawn with `Sketch` from existing blocks.
import { Block } from '../../world/blocks';
import type { Cell3, Template, TemplateMarker } from '../templates/template';
import { Sketch } from './sketch';

/** One palette for every template of the chapter (`'.'` clears, `' '` keeps the base). */
const PALETTE = {
  '.': 'air',
  ' ': 'keep',
  W: Block.WARDSTONE_BRICKS,
  w: Block.WARDSTONE,
  g: Block.GLOWING_WARDSTONE,
  s: Block.STONE_BRICKS,
  S: Block.STONE,
  p: Block.PLANKS,
  l: Block.LOG,
  L: Block.LEAVES,
  C: Block.CHEST,
  b: Block.SIGN_BOARD,
  I: Block.INSCRIBED_STONE,
  t: Block.TORCH,
  d: Block.DIRT,
  G: Block.GRASS,
  a: Block.SAND,
  i: Block.IRON_ORE,
  c: Block.COAL_ORE,
  T: Block.TUFT_BLOCK,
} as const;

const at = (c: Cell3): TemplateMarker => ({ at: c });

/** Numbered one-cell markers (`wall-1` …), in the order the cells are listed. */
function numbered(name: string, cells: readonly Cell3[]): Record<string, TemplateMarker> {
  return Object.fromEntries(cells.map((c, i) => [`${name}-${i + 1}`, at(c)]));
}

// ---------------------------------------------------------------- Fernhold (15 × 9 × 15)

/** The hold's sockets, in the order the book's triggers list them (supported end first). */
export const HOLD_WALL: readonly Cell3[] = [
  ...[4, 5, 6, 7, 8, 9].map((x): Cell3 => [x, 1, 14]),
  ...[4, 5, 6, 7, 8, 9].map((x): Cell3 => [x, 2, 14]),
];
export const HOLD_WINDOWS: readonly Cell3[] = [
  [7, 2, 0],
  [5, 2, 0],
  [9, 2, 0],
  [11, 2, 0],
  [14, 2, 5],
  [14, 2, 9],
];
export const HOLD_CROWN: readonly Cell3[] = [
  [7, 5, 7],
  [6, 5, 7],
  [8, 5, 7],
  [7, 5, 6],
  [7, 5, 8],
];

/** Guide 1c: cells of base terrain cleared around the hold, so no tree leans over a window. */
const HOLD_APRON = 3;

function hold(): Template {
  const k = new Sketch(15, 9, 15, '.');
  k.box([0, 0, 0], [14, 0, 14], 'W').box([1, 0, 1], [13, 0, 13], 'p');
  // The frame: four walls 4 high, corner posts 5 high with torches on the north ones.
  k.box([0, 1, 0], [14, 4, 0], 'W').box([0, 1, 14], [14, 4, 14], 'W');
  k.box([0, 1, 0], [0, 4, 14], 'W').box([14, 1, 0], [14, 4, 14], 'W');
  for (const [x, z] of [
    [0, 0],
    [14, 0],
    [0, 14],
    [14, 14],
  ])
    k.box([x, 1, z], [x, 5, z], 'W');
  k.set(0, 6, 0, 't').set(14, 6, 0, 't');
  // Ruin: the top course broken in places; the doorway west; the south gap and the windows.
  k.box([6, 4, 0], [8, 4, 0], '.')
    .box([14, 4, 2], [14, 4, 3], '.')
    .box([0, 4, 10], [0, 4, 12], '.');
  k.box([3, 3, 14], [10, 4, 14], '.').set(3, 4, 14, '.');
  k.box([3, 3, 14], [10, 3, 14], 'W');
  k.box([0, 1, 7], [0, 2, 7], '.');
  for (const c of [...HOLD_WALL, ...HOLD_WINDOWS]) k.set(c[0], c[1], c[2], '.');
  // The bench nook (north-west) and the hearth niche (east).
  k.box([1, 1, 1], [1, 2, 1], 's').box([3, 1, 1], [3, 2, 1], 's').box([1, 3, 1], [3, 3, 1], 's');
  k.box([13, 1, 10], [13, 3, 10], 's').box([13, 1, 12], [13, 3, 12], 's').set(13, 3, 11, 's');
  // The pillar under the crown, the ledger on its post.
  k.box([7, 1, 7], [7, 4, 7], 'w');
  k.set(7, 1, 11, 'l').set(7, 2, 11, 'b');
  // The apron: the ground stays (`keep` at the floor's level), everything above it goes.
  const size = 15 + 2 * HOLD_APRON;
  const outer = new Sketch(size, 9, size, '.');
  outer.box([0, 0, 0], [size - 1, 0, size - 1], ' ');
  for (let y = 0; y < 9; y++)
    for (let z = 0; z < 15; z++)
      for (let x = 0; x < 15; x++) outer.set(x + HOLD_APRON, y, z + HOLD_APRON, k.get(x, y, z));
  const shift = (c: Cell3): Cell3 => [c[0] + HOLD_APRON, c[1], c[2] + HOLD_APRON];
  const m = (name: string, cells: readonly Cell3[]) => numbered(name, cells.map(shift));
  return {
    id: 's2-hold',
    palette: PALETTE,
    layers: outer.layers(),
    foundation: Block.STONE,
    clearAbove: true,
    markers: {
      start: at(shift([7, 1, 9])),
      ledger: at(shift([7, 2, 11])),
      yard: { from: shift([1, 1, 1]), to: shift([13, 7, 13]) },
      bench: at(shift([2, 1, 1])),
      hearth: at(shift([13, 1, 11])),
      ...m('wall', HOLD_WALL),
      ...m('win', HOLD_WINDOWS),
      ...m('crown', HOLD_CROWN),
    },
  };
}

// ---------------------------------------------------------------- The Meadow Light (9 × 8 × 9)

/** The broken stair's six steps, bottom up, each against the tower or on the plinth. */
export const MEADOW_STAIR: readonly Cell3[] = [
  [1, 1, 7],
  [1, 2, 6],
  [1, 3, 5],
  [1, 4, 4],
  [1, 5, 3],
  [1, 6, 2],
];

function meadowLight(): Template {
  const k = new Sketch(9, 8, 9, '.');
  k.box([0, 0, 0], [8, 0, 8], ' ').disc(4, 4, 0, 4.5, 's');
  k.box([2, 1, 2], [6, 6, 6], 's');
  k.box([6, 1, 2], [6, 6, 2], '.').box([6, 1, 6], [6, 6, 6], '.');
  for (const [x, z] of [
    [2, 2],
    [2, 6],
    [5, 2],
    [6, 4],
  ])
    k.box([x, 1, z], [x, 6, z], 'W');
  k.set(6, 3, 4, 'g').set(4, 3, 6, 'g').set(4, 6, 4, 'g');
  k.set(6, 7, 4, 'W').set(4, 7, 6, 'W').set(5, 7, 5, 'W');
  // Rubble of the fallen stair at its foot.
  k.set(0, 1, 6, 'S').set(0, 1, 4, 's');
  k.set(4, 1, 8, 'I');
  return {
    id: 's2-meadow-light',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE,
    clearAbove: true,
    markers: {
      ...numbered('stair', MEADOW_STAIR),
      cup: at([4, 7, 4]),
      top: { from: [2, 7, 2], to: [6, 7, 6] },
      ring: { from: [0, 1, 0], to: [8, 7, 8] },
      stone: at([4, 1, 8]),
    },
  };
}

// ---------------------------------------------------------------- The old adit (11 × 34 × 40)

/** The adit's mouth stands at this template height; the hall 26 below it. */
export const ADIT_MOUTH_Y = 28;

function adit(): Template {
  const k = new Sketch(11, 34, 40, ' ');
  const stand = (z: number): number => (z <= 1 ? ADIT_MOUTH_Y : ADIT_MOUTH_Y + 1 - z);
  // The tunnel 3 wide, 3 high, down one block per block: its shell first, then the air.
  for (let z = 0; z <= 27; z++) {
    const s = stand(z);
    const timber = z <= 3 || z % 4 === 0;
    k.box([3, s - 1, z], [7, s + 3, z], 'S');
    if (timber) k.box([3, s, z], [3, s + 2, z], 'l').box([7, s, z], [7, s + 2, z], 'l');
    if (timber) k.box([3, s + 3, z], [7, s + 3, z], 'p');
    k.box([4, s - 1, z], [6, s - 1, z], z <= 1 ? 'p' : 'S');
  }
  for (let z = 0; z <= 27; z++) {
    const s = stand(z);
    k.box([4, s, z], [6, s + 2, z], '.');
  }
  // The hall 9 × 4 × 9, its walls holding ore; the drift sealed to the south.
  k.box([0, 0, 27], [10, 6, 37], 'S');
  k.box([1, 1, 28], [9, 1, 36], 's');
  k.box([1, 2, 28], [9, 5, 36], '.');
  k.box([4, 2, 27], [6, 4, 27], '.');
  for (const [x, y, z] of [
    [0, 3, 29],
    [0, 2, 31],
    [0, 4, 33],
    [0, 3, 35],
    [10, 2, 30],
    [10, 4, 32],
    [10, 3, 34],
    [10, 2, 36],
  ])
    k.set(x, y, z, 'i');
  for (const [x, y, z] of [
    [0, 2, 34],
    [0, 4, 30],
    [10, 3, 29],
    [10, 4, 35],
    [2, 3, 37],
    [8, 2, 37],
  ])
    k.set(x, y, z, 'c');
  // Rusted gear: a plank stack and a stone-brick block; the slate on the floor.
  k.set(8, 2, 35, 'p').set(8, 2, 36, 'p').set(8, 3, 36, 'p').set(2, 2, 29, 's').set(2, 2, 35, 's');
  k.set(9, 2, 29, 'b');
  k.box([4, 1, 38], [6, 5, 39], 'S')
    .box([5, 2, 38], [5, 4, 38], '.')
    .box([5, 3, 39], [5, 4, 39], '.');
  k.set(5, 2, 39, 'C');
  k.box([4, 2, 37], [4, 4, 37], 'l').box([6, 2, 37], [6, 4, 37], 'l').set(5, 5, 37, 'p');
  return {
    id: 's2-adit',
    palette: PALETTE,
    layers: k.layers(),
    markers: {
      mouth: at([5, ADIT_MOUTH_Y, 0]),
      hall: { from: [1, 2, 28], to: [9, 5, 36] },
      note: at([9, 2, 29]),
      drift: { from: [5, 2, 37], to: [5, 4, 37] },
      s3: at([5, 2, 39]),
    },
  };
}

// ---------------------------------------------------------------- The Cleft (9 × 12 × 31)

/** The ground's top layer of the Cleft (the bridge's height): placed 9 below the surface. */
export const CLEFT_GROUND_Y = 9;
/** The bridge line from the near (west) abutment out. */
export const CLEFT_SPAN: readonly Cell3[] = [1, 2, 3, 4, 5, 6, 7].map((x): Cell3 => [
  x,
  CLEFT_GROUND_Y,
  15,
]);

function cleft(): Template {
  const k = new Sketch(9, 12, 31, '.');
  k.box([0, 0, 0], [8, 0, 30], 'S').box([1, 1, 0], [7, 1, 30], 'd');
  k.box([0, 1, 0], [0, 9, 30], 'S').box([8, 1, 0], [8, 9, 30], 'S');
  k.box([0, 1, 12], [0, 9, 18], 'W').box([8, 1, 12], [8, 9, 18], 'W');
  // The stair out at the far end, along the far wall.
  for (let i = 0; i <= 7; i++) k.set(7, 2 + i, 29 - i, 's');
  k.set(0, 10, 13, 'l').set(0, 11, 13, 'b');
  k.set(1, 2, 1, 'C').set(2, 2, 1, 'p').set(1, 3, 1, 'p');
  return {
    id: 's2-cleft',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE,
    clearAbove: true,
    markers: { ...numbered('span', CLEFT_SPAN), post: at([0, 11, 13]), s6: at([1, 2, 1]) },
  };
}

// ---------------------------------------------------------------- The Ridge Light (9 × 9 × 9)

function ridgeLight(): Template {
  const k = new Sketch(9, 9, 9, '.');
  k.box([0, 0, 0], [8, 0, 8], 's');
  k.box([3, 1, 3], [5, 3, 5], 's');
  for (const [x, z] of [
    [3, 3],
    [5, 3],
    [3, 5],
    [5, 5],
  ])
    k.set(x, 4, z, 'w');
  k.set(4, 2, 6, 's').set(4, 1, 7, 's').set(4, 1, 6, 's');
  for (const [x, z] of [
    [0, 0],
    [8, 0],
    [0, 8],
    [8, 8],
  ])
    k.set(x, 1, z, 'W').set(x, 2, z, 'g');
  k.set(1, 1, 4, 'I');
  return {
    id: 's2-ridge-light',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE,
    clearAbove: true,
    markers: {
      cup: at([4, 4, 4]),
      top: { from: [3, 4, 3], to: [5, 4, 5] },
      foot: at([4, 1, 1]),
      stone: at([1, 1, 4]),
    },
  };
}

// ---------------------------------------------------------------- The Thorn Grove (21 × 16 × 21)

function bigTree(k: Sketch, cx: number, cz: number, top: number, r: number): void {
  for (let y = top - 3; y <= top; y++) k.disc(cx, cz, y, y === top ? r - 1 : r, 'L');
  k.box([cx - 1, 1, cz - 1], [cx + 1, top - 1, cz + 1], 'l');
}

function grove(): Template {
  const k = new Sketch(21, 16, 21, ' ');
  for (let y = 1; y < 16; y++) k.disc(10, 10, y, 10, '.');
  k.disc(10, 10, 0, 10, 'G');
  for (const [x, z] of [
    [8, 14],
    [12, 15],
    [7, 7],
    [13, 6],
    [10, 5],
    [5, 11],
    [15, 12],
  ])
    k.set(x, 0, z, 'T');
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    bigTree(k, Math.round(10 + 7 * Math.cos(a)), Math.round(10 + 7 * Math.sin(a)), 9, 3.5);
  }
  bigTree(k, 10, 10, 13, 4.5);
  // The heart-tree's hollow, open to the south.
  k.set(10, 1, 10, 'C').set(10, 2, 10, '.').set(10, 1, 11, '.').set(10, 2, 11, '.');
  k.set(10, 1, 2, 'I');
  return {
    id: 's2-grove',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.DIRT,
    clearAbove: true,
    markers: { heart: at([10, 1, 15]), stone: at([10, 1, 2]), s7: at([10, 1, 10]) },
  };
}

// ---------------------------------------------------------------- The Far Light (11 × 14 × 11)

/** The summit's height in the template (placed 3 below the surface). */
export const FAR_SUMMIT_Y = 3;

function farLight(): Template {
  const k = new Sketch(11, 14, 11, '.');
  k.box([0, 0, 0], [10, 2, 10], 'S').box([0, 3, 0], [10, 3, 10], 's');
  // The undercroft and the way down to its sealed gap (east).
  k.box([3, 0, 3], [7, 3, 7], 's').box([4, 1, 4], [6, 2, 6], '.');
  k.box([7, 0, 4], [10, 3, 4], 's').box([7, 0, 6], [10, 3, 6], 's');
  k.set(10, 2, 5, 's').set(10, 3, 5, '.');
  k.set(9, 1, 5, 's').box([9, 2, 5], [9, 3, 5], '.');
  k.set(8, 0, 5, 's').box([8, 1, 5], [8, 3, 5], '.');
  k.set(5, 1, 5, 'C');
  // The tower, its stair winding up outside to the top.
  k.box([3, 4, 3], [7, 11, 7], 'W');
  for (let i = 0; i <= 5; i++) k.set(2 + i, 4 + i, 2, 's');
  k.set(8, 10, 2, 's').set(8, 11, 3, 's');
  for (const [x, z] of [
    [4, 4],
    [6, 4],
    [4, 6],
    [6, 6],
  ])
    k.set(x, 12, z, 'g');
  k.set(5, 4, 9, 'I');
  return {
    id: 's2-far-light',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE,
    clearAbove: true,
    markers: {
      cup: at([5, 12, 5]),
      top: { from: [3, 12, 3], to: [7, 12, 7] },
      foot: at([5, 4, 10]),
      stone: at([5, 4, 9]),
      s8: at([5, 1, 5]),
      gap: { from: [7, 1, 5], to: [7, 2, 5] },
    },
  };
}

// ---------------------------------------------------------------- Secrets

function loneTree(): Template {
  const k = new Sketch(7, 10, 7, '.');
  k.box([0, 0, 0], [6, 0, 6], ' ');
  for (let y = 5; y <= 7; y++) k.disc(3, 3, y, 3, 'L');
  k.disc(3, 3, 8, 2, 'L').disc(3, 3, 9, 1, 'L');
  k.box([3, 1, 3], [3, 7, 3], 'l');
  k.set(2, 1, 3, 'l').set(4, 1, 3, 'l').set(3, 1, 2, 'l');
  k.set(3, 1, 4, 'C').set(2, 1, 4, 'l').set(4, 1, 4, 'l').set(3, 2, 4, 'l');
  k.set(3, 0, 3, 'd').set(3, 0, 4, 'd');
  return {
    id: 's2-lone-tree',
    palette: PALETTE,
    layers: k.layers(),
    clearAbove: true,
    markers: { s1: at([3, 1, 4]) },
  };
}

function cairn(): Template {
  const k = new Sketch(5, 3, 5, '.');
  k.box([0, 0, 0], [4, 0, 4], ' ').set(2, 0, 2, 'S');
  k.box([1, 1, 1], [3, 1, 3], 'S').set(2, 1, 2, 'C');
  for (const [x, z] of [
    [2, 0],
    [0, 2],
    [4, 2],
    [2, 4],
    [1, 1],
    [3, 3],
  ])
    k.set(x, x === 1 || x === 3 ? 2 : 1, z, 'S');
  return {
    id: 's2-cairn',
    palette: PALETTE,
    layers: k.layers(),
    clearAbove: true,
    markers: { s2: at([2, 1, 2]) },
  };
}

function skiff(): Template {
  const k = new Sketch(5, 3, 7, ' ');
  k.box([1, 0, 1], [3, 0, 5], 'p').box([2, 0, 0], [2, 0, 6], 'l').set(2, 0, 3, 'C');
  k.box([0, 1, 1], [4, 1, 5], 'p').box([1, 1, 0], [3, 1, 6], 'p').box([1, 1, 1], [3, 1, 5], 'a');
  k.box([1, 2, 2], [3, 2, 4], 'a').set(2, 2, 0, 'p').set(2, 2, 6, 'p');
  return { id: 's2-skiff', palette: PALETTE, layers: k.layers(), markers: { s4: at([2, 0, 3]) } };
}

/** The lookout's top room floor: the inner stair ends 3 cells below the hatch. */
export const LOOKOUT_HATCH: Cell3 = [2, 8, 2];

function lookout(): Template {
  const k = new Sketch(7, 12, 7, '.');
  k.box([0, 0, 0], [6, 0, 6], ' ').box([1, 0, 1], [5, 0, 5], 's');
  k.box([1, 1, 1], [5, 10, 5], 'W').box([2, 1, 2], [4, 10, 4], '.');
  k.box([1, 11, 1], [5, 11, 5], 'W');
  k.box([2, 8, 2], [4, 8, 4], 'p').set(...LOOKOUT_HATCH, '.');
  k.box([3, 1, 1], [3, 2, 1], '.');
  for (const [x, z] of [
    [3, 1],
    [3, 5],
    [1, 3],
    [5, 3],
  ])
    k.set(x, 9, z, '.');
  for (const [x, y, z] of [
    [4, 1, 4],
    [4, 2, 3],
    [4, 3, 2],
    [3, 4, 2],
    [2, 5, 2],
  ])
    k.set(x, y, z, 's');
  k.set(4, 9, 4, 'C');
  return {
    id: 's2-lookout',
    palette: PALETTE,
    layers: k.layers(),
    clearAbove: true,
    markers: { s5: at([4, 9, 4]), door: at([3, 1, 1]), hatch: at(LOOKOUT_HATCH) },
  };
}

/** The stone ring's ground (placed 4 below the surface) and the dig down to its cellar. */
export const RING_GROUND_Y = 4;
export const RING_DIG: readonly Cell3[] = [
  [4, 4, 4],
  [4, 3, 4],
  [4, 2, 4],
];

function stoneRing(): Template {
  const k = new Sketch(9, 7, 9, ' ');
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7 - Math.PI / 2;
    const x = Math.round(4 + 3.5 * Math.cos(a));
    const z = Math.round(4 + 3.5 * Math.sin(a));
    k.box([x, 5, z], [x, 6, z], 'w');
  }
  k.set(1, 5, 7, 'I');
  k.box([3, 0, 3], [5, 2, 5], 'S').box([3, 1, 3], [5, 1, 5], '.').set(5, 1, 4, 'C');
  k.set(4, 4, 4, 'G').set(4, 3, 4, 'd').set(4, 2, 4, 'S');
  return {
    id: 's2-stone-ring',
    palette: PALETTE,
    layers: k.layers(),
    markers: { stone: at([1, 5, 7]), s9: at([5, 1, 4]), centre: at([4, 4, 4]) },
  };
}

export const S2_HOLD = hold();
export const S2_MEADOW_LIGHT = meadowLight();
export const S2_ADIT = adit();
export const S2_CLEFT = cleft();
export const S2_RIDGE_LIGHT = ridgeLight();
export const S2_GROVE = grove();
export const S2_FAR_LIGHT = farLight();
export const S2_LONE_TREE = loneTree();
export const S2_CAIRN = cairn();
export const S2_SKIFF = skiff();
export const S2_LOOKOUT = lookout();
export const S2_STONE_RING = stoneRing();

export const S2_TEMPLATES: readonly Template[] = [
  S2_HOLD,
  S2_MEADOW_LIGHT,
  S2_ADIT,
  S2_CLEFT,
  S2_RIDGE_LIGHT,
  S2_GROVE,
  S2_FAR_LIGHT,
  S2_LONE_TREE,
  S2_CAIRN,
  S2_SKIFF,
  S2_LOOKOUT,
  S2_STONE_RING,
];
