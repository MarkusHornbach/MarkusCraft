// The Old Cut of Story 3 (H9): the keepers' coal pit in terraces, its crane, and the buried lamp store at the bottom.
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryChest } from '../chests';
import type { StoryKeepsake } from '../story';
import type { StoryArea, StoryPlacement } from '../layout';
import type { StoryMark } from '../mapItems';
import { LAND_PALETTE } from './palette';
import { WorksPlan, type WorkCell } from './plan';
import { STORY3_CUT } from './site';
import { CUT_KNOWN } from './voicesHouse';

const [CX, TOP, CZ] = STORY3_CUT;
/** The opening, 20 wide; three columns of rim round it. */
const PIT = { x0: CX - 10, x1: CX + 9, z0: CZ - 10, z1: CZ + 9 };
const RIM = 3;
/** Columns beside the rim the drawing reaches into. */
const BESIDE = 2;
/**
 * The ground block of each terrace, two wide, and of the floor. The land's top is 50 to 52 round the
 * pit: no step down is more than four.
 */
const TERRACES = [TOP - 4, TOP - 8, TOP - 12] as const;
const FLOOR = TOP - 15;
const FEET = FLOOR + 1;
const BOTTOM = FLOOR - 2;
/** Up to here a cave of the land beside the pit is closed. */
const SHELL = TOP - 5;
/** The crane: 12 high on the rim at −z, its jib over the pit, side-on for who comes from the Works. */
const CRANE = { x: CX - 3, z: PIT.z0 - 2, top: TOP + 12, reach: 11 };
/** The lamp store behind the wall at +x: three high under the terraces. */
const STORE = { x0: CX + 6, x1: CX + 9, z0: CZ - 2, z1: CZ + 2 };
const LAMP: WorkCell = [CX + 7, FEET, CZ];
const CHEST: WorkCell = [STORE.x1, FEET, STORE.z0 + 1];
const STORE_WORDS: WorkCell = [STORE.x1, FEET + 1, STORE.z1 - 1];
/** What the clearing leaves of four trees on the low ground of the rim. */
const STUMPS: readonly WorkCell[] = [
  [238, 52, 95],
  [240, 52, 102],
  [259, 52, 89],
  [261, 52, 93],
];
/**
 * H13: the keepers' way out, planks on the pit's grey: one short flight up each terrace, zigzag at
 * the side towards the Works. Each row: the column and the height of its step's top.
 */
const STEPS: readonly WorkCell[] = [
  [PIT.x0 + 6, FLOOR + 1, CZ + 1],
  [PIT.x0 + 6, FLOOR + 2, CZ],
  ...[1, 2, 3].map((n): WorkCell => [PIT.x0 + 4, TERRACES[2] + n, CZ - n]),
  ...[1, 2, 3].map((n): WorkCell => [PIT.x0 + 2, TERRACES[1] + n, CZ - 3 + n]),
  ...[1, 2, 3].map((n): WorkCell => [PIT.x0, TERRACES[0] + n, CZ - n]),
];
/** The ledges between two flights are planks too, so the way does not seem to end there. */
const LANDINGS: readonly WorkCell[] = [4, 2, 0].flatMap((dx, i): WorkCell[] => {
  const [y, z] = [TERRACES[2 - i], i === 1 ? CZ - 3 : CZ];
  return [
    [PIT.x0 + dx + 1, y, z],
    [PIT.x0 + dx, y, z],
  ];
});
/** Merrin's stone on the rim towards the Works. */
const WORDS: WorkCell = [PIT.x0 - 1, TOP + 2, CZ - 6];

/** Fixed noise: 0 to 15 for a cell. */
const noise = (x: number, y: number, z: number): number =>
  Math.imul(x * 73 + y * 151 + z * 179, 2654435761) >>> 28;

/** The rock of the pit: stone with two seams of coal that run up and down through it. */
function rock(x: number, y: number, z: number): string {
  const wave = Math.abs(((((x + z) % 12) + 12) % 12) - 6) >> 1;
  const seam = y === FLOOR + 5 + wave || y === FLOOR + 1 + (wave >> 1);
  return seam && noise(x, y, z) < 7 ? 'c' : 'S';
}

/** Steps from the pit's edge inwards; below 0 the land. The edge is uneven, but not at the store and the steps. */
function inset(x: number, z: number): number {
  const jog = (at: number, side: number): number => noise(at >> 2, side, 0) & 1;
  const straight = Math.abs(z - CZ) <= 5;
  const dx = Math.min(
    x - PIT.x0 - (straight ? 0 : jog(z, 1)),
    PIT.x1 - x - (straight ? 0 : jog(z, 2)),
  );
  const dz = Math.min(z - PIT.z0 - jog(x, 3), PIT.z1 - z - jog(x, 4));
  return Math.min(dx, dz, dx + dz - 3);
}

function pit(k: WorksPlan): void {
  for (let x = PIT.x0 - RIM; x <= PIT.x1 + RIM; x++) {
    for (let z = PIT.z0 - RIM; z <= PIT.z1 + RIM; z++) {
      const d = inset(x, z);
      const ground = d < 0 ? SHELL : (TERRACES[d >> 1] ?? FLOOR);
      for (let y = BOTTOM; y <= ground; y++) k.set([x, y, z], rock(x, y, z));
      if (d >= 0) k.box([x, ground + 1, z], [x, CRANE.top, z], '.');
      // No tree stands so near the edge, nor over it.
      else k.box([x, TOP + 1, z], [x, CRANE.top, z], '.');
    }
  }
}

function crane(k: WorksPlan): void {
  const { x, z, top, reach } = CRANE;
  k.box([x, TOP + 1, z], [x + 1, top, z + 1], 'l');
  // A foot on each side, the jib, its brace and a box on the rope.
  k.box([x - 1, TOP + 1, z], [x + 2, TOP + 1, z + 1], 'l');
  k.box([x, top, z - 1], [x + 1, top, z + reach], 'p');
  for (let i = 1; i <= 3; i++)
    k.box([x, top - 4 + i, z + 1 + i], [x + 1, top - 4 + i, z + 1 + i], 'p');
  k.box([x, top - 5, z + reach], [x, top - 1, z + reach], 'l');
  k.box([x, top - 7, z + reach - 1], [x + 1, top - 6, z + reach], 'p');
}

function steps(k: WorksPlan): void {
  for (const [x, y, z] of STEPS) {
    k.box([x, FLOOR, z], [x, y - 1, z], 'S');
    k.set([x, y, z], 'p');
  }
  for (const cell of LANDINGS) k.set(cell, 'p');
}

function store(k: WorksPlan): void {
  const { x0, x1, z0, z1 } = STORE;
  k.box([x0, FEET - 1, z0 - 1], [x1 + 1, FEET + 3, z1 + 1], 's');
  k.box([x0, FEET, z0], [x1, FEET + 2, z1], '.');
  // The wall that came down: two thick, between the posts of the old door.
  k.box([x0 - 2, FEET, z0], [x0 - 1, FEET + 2, z1], 'S');
  for (const z of [z0 - 1, z1 + 1]) k.box([x0 - 2, FEET, z], [x0 - 2, FEET + 2, z], 'l');
  // Its beam still lies across, two above the floor: nobody slips in from above.
  k.box([x0, FEET + 2, z0], [x0, FEET + 2, z1], 'l');
  // Gaps too small for a player: two at the floor, one that looks up to the pit's edge.
  for (const z of [CZ - 1, CZ + 1]) k.box([x0 - 2, FEET, z], [x0 - 1, FEET, z], '.');
  k.box([x0 - 2, FEET + 2, CZ], [x0 - 1, FEET + 2, CZ], '.').set([x0 - 1, FEET + 1, CZ], '.');
  // A stone over it: nobody falls in.
  k.set([x0 - 1, FEET + 3, CZ], 'S');
  for (const [dx, dz] of [
    [3, -2],
    [3, 2],
    [4, 3],
  ])
    k.set([x0 - dx, FEET, CZ + dz], 'S');
  k.set(LAMP, 'O').set(CHEST, 'C');
  k.set([STORE_WORDS[0], FEET, STORE_WORDS[2]], 'S').set(STORE_WORDS, 'I');
}

function draw(): WorksPlan {
  const k = new WorksPlan(
    'cut',
    [PIT.x0 - RIM - BESIDE, BOTTOM, PIT.z0 - RIM],
    [PIT.x1 + RIM + BESIDE, CRANE.top, PIT.z1 + RIM + BESIDE],
    ',',
    [0, 0],
  );
  // The crowns of three trees that stood on the rim: without this they hang in the air.
  const [near, far] = [PIT.x0 - RIM, PIT.z1 + RIM];
  k.box([near - BESIDE, TOP + 1, CZ - 12], [near - 1, CRANE.top, CZ - 6], '.');
  k.box([CX + 7, TOP + 1, far + 1], [CX + 12, CRANE.top, far + BESIDE], '.');
  k.box([PIT.x1 + RIM + 1, TOP + 1, CZ - 3], [PIT.x1 + RIM + BESIDE, CRANE.top, CZ + 1], '.');
  pit(k);
  for (const cell of STUMPS) k.set(cell, '.');
  steps(k);
  crane(k);
  store(k);
  k.set([WORDS[0], WORDS[1] - 1, WORDS[2]], 'S').set(WORDS, 'I');
  return k
    .mark('all', [PIT.x0 - RIM, BOTTOM, PIT.z0 - RIM], [PIT.x1 + RIM, TOP, PIT.z1 + RIM])
    .mark('floor', [CX, FEET, CZ])
    .mark('crane', [CRANE.x, CRANE.top, CRANE.z])
    .mark('edge', [PIT.x0 - 1, TOP, CZ])
    .mark('words', WORDS)
    .mark('words-foot', [WORDS[0], WORDS[1] - 1, WORDS[2]])
    .mark('store', [STORE.x0, FEET, STORE.z0], [STORE.x1, FEET + 2, STORE.z1])
    .mark('store-words', STORE_WORDS)
    .mark('store-foot', [STORE_WORDS[0], FEET, STORE_WORDS[2]])
    .mark('chest', CHEST)
    .mark('lamp', LAMP);
}

const plan = draw();
export const S3_CUT = plan.template(LAND_PALETTE);
export const CUT_PLACEMENT: StoryPlacement = plan.placement(S3_CUT);

export const CUT_AREAS: readonly StoryArea[] = [
  {
    // All else is the player's to dig. The lamp's place takes a lamp, so its first one comes off by hand.
    id: 'cut-fixed',
    boxes: ['words', 'words-foot', 'store-words', 'store-foot', 'chest', 'lamp'].map((m) => ({
      marker: `cut.${m}`,
    })),
    protect: { always: true },
    open: [{ at: 'cut.lamp', blocks: [Block.KEEPERS_LAMP_LIT] }],
    secret: true,
  },
];

export const CUT_CHESTS: readonly StoryChest[] = [
  {
    id: 'lamp-store',
    at: 'cut.chest',
    items: [
      { item: Block.KEEPERS_LAMP_LIT, count: 2 },
      { item: Item.COOKED_MEAT, count: 2 },
    ],
  },
];

/** The three lamps of the store: one entry each. */
export const CUT_KEEPSAKES: readonly StoryKeepsake[] = [1, 2, 3].map(() => ({
  item: Block.KEEPERS_LAMP_LIT,
  chest: 'lamp-store',
}));

/** Merrin's stone at the inner door puts the pit on the map. */
export const CUT_MARK: StoryMark = {
  id: 'old-cut',
  at: 'cut.words',
  symbol: 'mine',
  reveal: { flag: CUT_KNOWN },
};
