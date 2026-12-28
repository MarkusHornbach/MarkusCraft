// The Delve of the full story (B1): the open shaft under the wheel tower with its stair, the tunnel with the fallen floor, the gallery's mouth (B2), the fire bowl.
import { Block } from '../../../world/blocks';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { StoryMark } from '../../mapItems';
import { KEY_FOUND } from '../eightStones';
import { DELVE, placeLater, wheelTower } from '../later';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import type { Half2Values } from './values';

const { x: X, z: Z } = DELVE;
/** The template reaches so far beside the shaft's middle. */
const SHELL_X = 3;
/** The shaft's half width and its floor block: the gallery's level. */
const HALF = 2;
export const DELVE_FLOOR = 20;
export const DELVE_FEET = DELVE_FLOOR + 1;
const FEET = DELVE_FEET;
/** The first step down from the tower's paving. */
const TOP_STEP = DELVE.floor - 1;
/** The stair's cells round the wall for one turn, from the gap in the rim on; each lies a block lower. */
const TURN: readonly (readonly [dx: number, dz: number])[] = [
  ...[-2, -1, 0, 1, 2].map((d) => [d, HALF] as const),
  ...[1, 0, -1, -2].map((d) => [HALF, d] as const),
  ...[1, 0, -1, -2].map((d) => [d, -HALF] as const),
  ...[-1, 0, 1].map((d) => [-HALF, d] as const),
];
const STEPS = TOP_STEP - DELVE_FLOOR;
/** The old lift hangs here, a turn down: nobody falls the whole way, and the longest fall (18 blocks, from the rim) leaves full health alive. */
const LIFT = TOP_STEP - TURN.length;

/** The tunnel's rows towards −z, three wide: from the shaft's wall to the gallery's mouth. */
const TUNNEL = { from: Z - HALF - 1, to: Z - HALF - 16, half: 1, high: 3 } as const;
/** Whole floor on the near side of the gap. */
const NEAR_FLOOR = 6;
/**
 * The gallery's mouth: a chamber across the tunnel's end, open towards +x, where `gallery.ts` goes on.
 * Behind its far wall lies the player's own ground (`reserved.ts`).
 */
export const MOUTH = {
  x: [X - TUNNEL.half, X + SHELL_X],
  z: [TUNNEL.to - 3, TUNNEL.to - 1],
  middle: [X, TUNNEL.to - 2],
} as const;
const MOUTH_WORDS: WorkCell = [X, FEET + 1, MOUTH.z[0] - 1];
/** A keepers' lamp in the wall burns for good and shows the chamber from the tunnel; `gallery.ts` has the second. */
export const MOUTH_LAMP: WorkCell = [X + 1, FEET + 1, MOUTH.z[0] - 1];
const SHELL = SHELL_X;
const BOTTOM = DELVE_FLOOR - 6;
const ROOF = FEET + TUNNEL.high;

function shaft(k: WorksPlan): void {
  const [x0, x1, z0, z1] = [X - SHELL, X + SHELL, Z - SHELL, Z + SHELL];
  k.box([x0, DELVE_FLOOR, z0], [x1, TOP_STEP, z1], 'S');
  // Bricks at the corners and under the tower.
  for (const x of [x0, x1])
    for (const z of [z0, z1]) k.box([x, DELVE_FLOOR, z], [x, TOP_STEP, z], 's');
  k.box([x0, TOP_STEP - 2, z0], [x1, TOP_STEP, z1], 's');
  k.box([X - HALF, FEET, Z - HALF], [X + HALF, TOP_STEP, Z + HALF], '.');
  k.box([X - HALF, DELVE_FLOOR, Z - HALF], [X + HALF, DELVE_FLOOR, Z + HALF], 's');
  k.box([X - 1, LIFT, Z - 1], [X + 1, LIFT, Z + 1], 'p');
  for (let i = 0; i < STEPS; i++) {
    const [dx, dz] = TURN[i % TURN.length] ?? [0, 0];
    k.set([X + dx, TOP_STEP - i, Z + dz], 'p');
    // The lowest steps stand on stones: no hollow to creep into.
    if (i >= STEPS - 4 && TOP_STEP - i > FEET)
      k.box([X + dx, FEET, Z + dz], [X + dx, TOP_STEP - i - 1, Z + dz], 'S');
  }
}

/** A frame of the keepers' timber in the tunnel's walls. */
function frame(k: WorksPlan, z: number): void {
  for (const x of [X - TUNNEL.half - 1, X + TUNNEL.half + 1])
    k.box([x, FEET, z], [x, ROOF - 1, z], 'l');
  k.box([X - TUNNEL.half - 1, ROOF, z], [X + TUNNEL.half + 1, ROOF, z], 'p');
}

function tunnel(k: WorksPlan, { gapWide, gapDeep }: Half2Values['delve']): void {
  const [x0, x1] = [X - TUNNEL.half, X + TUNNEL.half];
  k.box([x0 - 2, BOTTOM, TUNNEL.to], [x1 + 2, ROOF + 2, TUNNEL.from - 1], 'S');
  k.box([x0, FEET, TUNNEL.to], [x1, ROOF - 1, TUNNEL.from], '.');
  k.box([x0, DELVE_FLOOR, TUNNEL.to], [x1, DELVE_FLOOR, TUNNEL.from], 's');
  const near = TUNNEL.from - NEAR_FLOOR;
  const far = near - gapWide + 1;
  k.box([x0, DELVE_FLOOR - gapDeep + 1, far], [x1, DELVE_FLOOR, near], '.');
  // Where the floor fell the ceiling did too.
  k.box([x0, ROOF, far + 1], [x1, ROOF, near - 1], '.');
  // Its stones lie at the near side, a block higher each step: the way back is always free.
  for (let i = 1; i < gapDeep; i++)
    k.box([x0, DELVE_FLOOR - gapDeep + 1, near + 1 - i], [x0, DELVE_FLOOR - i, near + 1 - i], 'S');
  for (const z of [TUNNEL.from - 2, near + 1, far - 1]) frame(k, z);
  k.mark('near', [X, FEET, near + 1])
    .mark('far', [X, FEET, far - 1])
    .mark('gap', [x0, DELVE_FLOOR - gapDeep + 1, far], [x1, DELVE_FLOOR, near])
    .mark('tunnel', [x0, FEET, TUNNEL.to], [x1, ROOF - 1, TUNNEL.from]);
}

/** The chamber, and an arch of wardstone at the tunnel's end: from it on nothing is dug or built. */
function mouth(k: WorksPlan): void {
  const [x0, x1] = [X - TUNNEL.half - 1, X + TUNNEL.half + 1];
  const [z0, z1] = MOUTH.z;
  const low: WorkCell = [X - SHELL, DELVE_FLOOR, z0 - 1];
  k.box([x0, FEET, TUNNEL.to], [x1, ROOF, TUNNEL.to], 'W');
  k.box([X - TUNNEL.half, FEET, TUNNEL.to], [X + TUNNEL.half, ROOF - 1, TUNNEL.to], '.');
  k.box(low, [X + SHELL, ROOF, z1], 's');
  k.box([MOUTH.x[0], FEET, z0], [MOUTH.x[1], ROOF - 1, z1], '.');
  k.set(MOUTH_WORDS, 'I').set(MOUTH_LAMP, 'O');
  k.mark('mouth', low, [X + SHELL, ROOF, TUNNEL.to])
    .mark('chamber', [MOUTH.x[0], FEET, z0], [MOUTH.x[1], ROOF - 1, z1])
    .mark('in', [MOUTH.middle[0], FEET, MOUTH.middle[1]])
    .mark('words', MOUTH_WORDS);
}

function under(values: Half2Values): StoryPlacement {
  const k = new WorksPlan(
    'shaft',
    [X - SHELL, BOTTOM, MOUTH.z[0] - 1],
    [X + SHELL, TOP_STEP, Z + SHELL],
    ',',
    [0, 0],
  );
  shaft(k);
  tunnel(k, values.delve);
  mouth(k);
  // Room for a fire between the steps.
  k.mark('foot', [X, FEET, Z])
    .mark('stair', [X - 1, TOP_STEP, Z + HALF])
    .mark('lift', [X - 1, LIFT + 1, Z - 1], [X + 1, LIFT + 1, Z + 1])
    .mark('shaft', [X - HALF, FEET, Z - HALF], [X + HALF, TOP_STEP, Z + HALF]);
  // The land above and the tower stay.
  return k.placement({ ...k.template(LAND_PALETTE), clearAbove: false });
}

/** The bowl on the grass before the tower, as at the shore: a square of stone in the ground. It always burns. */
const BOWL = { x: 144, ground: 51, z: -16 } as const;

function bowl(): StoryPlacement {
  const { x, ground, z } = BOWL;
  const words: WorkCell = [x + 2, ground + 2, z - 1];
  const k = new WorksPlan(
    'delve-bowl',
    [x - 1, ground, z - 1],
    [x + 2, ground + 3, z + 1],
    ',',
    [0, 0],
  );
  k.box([x - 1, ground, z - 1], [x + 1, ground, z + 1], 's').set([x, ground, z], 'd');
  k.box([x - 1, ground + 1, z - 1], [x + 1, ground + 3, z + 1], '.');
  k.set([x, ground + 1, z], 'F')
    .set([words[0], words[1] - 1, words[2]], 'S')
    .set(words, 'I');
  k.mark('fire', [x, ground + 1, z])
    .mark('bowl', [x - 1, ground, z - 1], [x + 1, ground + 1, z + 1])
    .mark('words', words)
    .mark('words-all', [words[0], words[1] - 1, words[2]], words);
  return k.placement(k.template(LAND_PALETTE, Block.DIRT));
}

export const delvePlacements = (values: Half2Values): readonly StoryPlacement[] => [
  placeLater(wheelTower(false)),
  under(values),
  bowl(),
];

/** What of the Delve stays closed; shaft, tunnel and the land round them are the player's to dig and build. */
export const DELVE_AREAS: readonly StoryArea[] = [
  {
    id: 'delve-fixed',
    boxes: ['delve.all', 'delve-bowl.bowl', 'delve-bowl.words-all'].map((marker) => ({ marker })),
    protect: { always: true },
    secret: true,
  },
];

/** On the map with the key: Merrin's stone beside it names the place. */
export const DELVE_MARK: StoryMark = {
  id: 'delve',
  at: 'delve.slate',
  symbol: 'mine',
  reveal: { flag: KEY_FOUND },
};
