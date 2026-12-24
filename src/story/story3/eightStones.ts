// The Eight Stones (Story 3 H10): the path from the Works' back door, the ring as the vault's eye sees it, Merrin's cellar.
import { WORLD_HEIGHT } from '../../game/config';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { CellBox } from '../areas';
import type { StoryChest } from '../chests';
import type { StoryArea, StoryPlacement } from '../layout';
import type { StoryMark } from '../mapItems';
import type { StoryKeepsake } from '../story';
import type { Trigger } from '../triggers';
import { VAULT_READ } from './leverHouse';
import { FULL_PALETTE } from './palette';
import { WALL_FOOT_Z, wallFoot } from './wallFoot';
import { WorksPlan, type WorkCell } from './plan';
import { STORY3_STONES } from './site';

const [CX, , CZ] = STORY3_STONES;
/** The lawn's ground block: the ring lies three lower than the land, so that all of a stone is seen. */
const LAWN = 50;
const FEET = LAWN + 1;
/** The lawn's radius; two steps lead up to the land round it. */
const RING = 8.4;
const RIM = [9.6, 10.8] as const;
/** The path: three wide, from the back door's apron; low enough for the look over it (floor 52 at most). */
const APRON = { x0: 199, x1: 200, z0: 50, z1: 60, floor: LAWN + 1 };
const PATH = { step: 204, end: CX - 9 };
/** The land is cut this far beside the path where it would rise into the eye's view. */
const CUT = { from: 224, half: 6 };

const HIGH = 3;
/**
 * The stones by their columns from the ring's middle, searched so that from the hole there is a gap
 * between each two and the last one is exactly behind the first (`eightStones.test.ts`).
 */
export const STONES: readonly (readonly [dx: number, dz: number])[] = [
  [-7, 0],
  [5, 2],
  [-5, 3],
  [0, 5],
  [6, -2],
  [-4, -3],
  [1, -5],
  [7, 0],
];
const EIGHTH = STONES[STONES.length - 1];
/** Every stone stands on the end of a slab flush with the lawn: its own cell and two towards the Works. */
const SLAB = 3;

/** Merrin's cellar under the middle of the lawn. */
const CELLAR = { half: 2, feet: 46, top: 48 };
const KEY_CHEST: WorkCell = [CX - CELLAR.half, CELLAR.feet, CZ];
const CELLAR_SIGN = CX - CELLAR.half - 1;
const RING_WORDS: WorkCell = [CX - 8, FEET + 2, CZ - 7];

/** Trees whose crowns reach over the ring or the path: they are gone with every leaf. */
const FELLED: readonly WorkCell[] = [
  [227, 51, 65],
  [231, 51, 58],
  [232, 52, 66],
  [235, 52, 54],
  [238, 53, 58],
  [240, 53, 65],
  [240, 53, 70],
  [241, 53, 60],
  [242, 52, 54],
  [243, 53, 70],
  [246, 52, 52],
  [246, 52, 55],
  [247, 53, 58],
  [248, 52, 48],
  [248, 52, 66],
  [250, 53, 61],
  [250, 52, 70],
  [251, 52, 64],
  [252, 52, 52],
  [254, 52, 58],
];
const TOP = 64;

/** The ground beside the path: level with it, then up in two steps. */
const besideFloor = (dz: number): number => LAWN + Math.max(0, Math.abs(dz) - (CUT.half - 2));

function path(k: WorksPlan): void {
  const lay = (x: number, z: number, floor: number, ch: string): void => {
    k.box([x, LAWN - 6, z], [x, floor - 1, z], 'd');
    k.set([x, floor, z], ch).box([x, floor + 1, z], [x, TOP, z], '.');
  };
  // Beside it no ground above the eye's line.
  for (let x = CUT.from; x <= PATH.end; x++)
    for (let dz = -CUT.half; dz <= CUT.half; dz++) {
      const floor = besideFloor(dz);
      k.box([x, floor + 1, CZ + dz], [x, TOP, CZ + dz], '.').set([x, floor, CZ + dz], 'm');
      k.set([x, floor - 1, CZ + dz], 'd');
    }
  for (let x = APRON.x0; x <= APRON.x1; x++)
    for (let z = APRON.z0; z <= APRON.z1; z++) lay(x, z, APRON.floor, 's');
  for (let x = APRON.x1 + 1; x <= PATH.end; x++)
    for (let dz = -1; dz <= 1; dz++) {
      // Old paving: here and there the grass came through.
      const gap = x > PATH.step && (x * 7 + dz * 3 + x * dz) % 5 === 0;
      lay(x, CZ + dz, x <= PATH.step ? APRON.floor : LAWN, gap ? 'm' : 's');
    }
}

function lawn(k: WorksPlan): void {
  const r = Math.ceil(RIM[1]);
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const far = Math.hypot(dx, dz);
      if (far > RIM[1]) continue;
      const rim = far <= RING ? LAWN : far <= RIM[0] ? LAWN + 1 : LAWN + 2;
      // Open towards the path, as wide as the eye sees.
      const floor = dx < 0 ? Math.min(rim, besideFloor(dz)) : rim;
      k.box([CX + dx, LAWN - 6, CZ + dz], [CX + dx, floor - 1, CZ + dz], 'd');
      k.set([CX + dx, floor, CZ + dz], 'm');
      k.box([CX + dx, floor + 1, CZ + dz], [CX + dx, TOP, CZ + dz], '.');
    }
}

function cellar(k: WorksPlan): void {
  const { half, feet, top } = CELLAR;
  const [ex] = [CX + EIGHTH[0]];
  k.box([CX - half - 1, feet - 1, CZ - half - 1], [CX + half + 1, top + 1, CZ + half + 1], 's');
  // The shell of the stair: whatever cave ran here, nothing opens into it.
  k.box([CX + half + 1, feet - 1, CZ - 1], [ex + 1, LAWN - 1, CZ + 1], 's');
  k.box([CX - half, feet, CZ - half], [CX + half, top, CZ + half], '.');
  // The slab's own cell is the first step. From there down towards the middle, a block each step.
  for (let i = 1; ex - i > CX + half; i++) {
    const at = LAWN - i;
    k.box([ex - i, at, CZ], [ex - i, Math.min(at + 2, LAWN - 1), CZ], '.');
    // H13: pale steps as in the tower: a player searched seven tries for the way out.
    k.set([ex - i, at - 1, CZ], 'W');
  }
  // Merrin's glass, set into the walls.
  for (const dz of [-half - 1, half + 1]) k.set([CX, feet + 1, CZ + dz], 'e');
  // H13: who digs straight down finds the word beside the way (a player stood there with an empty hole).
  k.set([ex, LAWN - 1, CZ], 'I');
  k.set(KEY_CHEST, 'C');
  for (const dz of [half, 0, -half]) k.set([CELLAR_SIGN, feet + 1, CZ + dz], 'I');
}

function draw(): WorksPlan {
  const reach = 13;
  const k = new WorksPlan(
    'stones',
    [APRON.x0, CELLAR.feet - 2, WALL_FOOT_Z],
    [CX + reach, TOP, CZ + reach],
    ',',
    [0, 0],
  );
  for (const [x, ground, z] of FELLED) {
    k.box([x - 2, ground + 3, z - 2], [x + 2, TOP, z + 2], '.');
    k.box([x, ground + 1, z], [x, TOP, z], '.').set([x, ground, z], 'm');
  }
  path(k);
  lawn(k);
  for (const [dx, dz] of STONES) {
    k.box([CX + dx - SLAB + 1, LAWN, CZ + dz], [CX + dx, LAWN, CZ + dz], 's');
    k.box([CX + dx, FEET, CZ + dz], [CX + dx, FEET + HIGH - 1, CZ + dz], 'S');
  }
  cellar(k);
  wallFoot(k);
  k.set(RING_WORDS, 'I');
  const [ex, ez] = [CX + EIGHTH[0], CZ + EIGHTH[1]];
  return k
    .mark('ring', [CX - 8, FEET, CZ - 8], [CX + 8, FEET + 2, CZ + 8])
    .mark('middle', [CX, FEET, CZ])
    .mark('entry', [PATH.end, FEET, CZ])
    .mark('door', [APRON.x0, APRON.floor + 1, APRON.z0 + 1])
    .mark('words', RING_WORDS)
    .mark('eighth', [ex, FEET, ez], [ex, FEET + HIGH - 1, ez])
    .mark('slab', [ex - SLAB + 1, LAWN, ez], [ex, LAWN, ez])
    .mark('under-words', [ex, LAWN - 1, ez])
    .mark('cellar', [CX - 2, CELLAR.feet, CZ - 2], [CX + 2, CELLAR.top, CZ + 2])
    .mark('key-chest', KEY_CHEST)
    .mark('cellar-first', [CELLAR_SIGN, CELLAR.feet + 1, CZ + 2])
    .mark('cellar-label', [CELLAR_SIGN, CELLAR.feet + 1, CZ])
    .mark('cellar-last', [CELLAR_SIGN, CELLAR.feet + 1, CZ - 2]);
}

const plan = draw();
export const STONES_PLACEMENT: StoryPlacement = plan.placement(plan.template(FULL_PALETTE));

const SKY = WORLD_HEIGHT - 1;
/** Closed under the path and the ring: nobody digs up into the cellar. */
const DEEP = 40;
/** So far beside the path nobody builds … */
const BESIDE = 3;
/** … and round the ring's middle. */
const ROUND = 12;

const box = (x: readonly number[], y: readonly number[], z: readonly number[]): CellBox => ({
  from: [x[0], y[0], z[0]],
  to: [x[1], y[1], z[1]],
});

/** The ring from the lawn's ground up, but for the eighth stone and its slab: those have an area of their own. */
function ringWithoutEighth(): CellBox[] {
  const x = [CX - ROUND, CX + ROUND];
  const [ex, ez] = [CX + EIGHTH[0], CZ + EIGHTH[1]];
  const s = ex - SLAB + 1;
  const row = [ez, ez];
  return [
    box(x, [LAWN, SKY], [CZ - ROUND, ez - 1]),
    box(x, [LAWN, SKY], [ez + 1, CZ + ROUND]),
    box([x[0], s - 1], [LAWN, SKY], row),
    box([ex + 1, x[1]], [LAWN, SKY], row),
    box([s, ex - 1], [FEET, SKY], row),
    box([ex, ex], [FEET + HIGH, SKY], row),
  ];
}

export const STONES_AREAS: readonly StoryArea[] = [
  {
    id: 'stones-zone',
    boxes: [
      box([APRON.x0, CUT.from - 3], [DEEP, SKY], [CZ - BESIDE, CZ + BESIDE]),
      // Here the eye sees wider than the path is.
      box([CUT.from - 2, CX - ROUND - 1], [DEEP, SKY], [CZ - CUT.half, CZ + CUT.half]),
      box([CX - ROUND, CX + ROUND], [DEEP, LAWN - 1], [CZ - ROUND, CZ + ROUND]),
    ],
    protect: { always: true },
  },
  // No outline of these two: a gap in it would show where to dig.
  { id: 'stones-ring', boxes: ringWithoutEighth(), protect: { always: true }, secret: true },
  {
    id: 'stones-eighth',
    boxes: [{ marker: 'stones.eighth' }, { marker: 'stones.slab' }],
    protect: { not: { flag: VAULT_READ } },
    secret: true,
    // The map sees seven, as the eye does; nor does it show the way down later.
    offMap: Block.GRASS,
  },
];

/** Somebody has carried the Tor key once. */
export const KEY_FOUND = 'key.found';

export const STONES_TRIGGERS: readonly Trigger[] = [
  { id: 'key-found', when: { hasItem: Item.TOR_KEY }, set: [KEY_FOUND], once: true },
];

export const STONES_CHESTS: readonly StoryChest[] = [
  {
    id: 'cellar',
    at: 'stones.key-chest',
    items: [
      { item: Item.TOR_KEY, count: 1 },
      { item: Block.EMBERGLASS, count: 4 },
    ],
  },
];

/** The key is never lost: it goes back into Merrin's chest. */
export const STONES_KEEPSAKES: readonly StoryKeepsake[] = [{ item: Item.TOR_KEY, chest: 'cellar' }];

/** On the map only once the riddle is solved. */
export const STONES_MARK: StoryMark = {
  id: 'eight-stones',
  at: 'stones.middle',
  symbol: 'riddle',
  reveal: { flag: KEY_FOUND },
};
