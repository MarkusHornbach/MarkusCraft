// The Thorn Heart of Story 3 (H9): six giant trees round a clearing, a chest, three strong stumps on open ground.
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import type { StoryCamp } from '../camps';
import type { StoryChest } from '../chests';
import type { StoryArea, StoryPlacement } from '../layout';
import type { Trigger } from '../triggers';
import { LAND_PALETTE } from './palette';
import { WorksPlan } from './plan';
import { STORY3_THORN } from './site';
import { THORN_SEEN } from './voicesHouse';

const [TX, GROUND, TZ] = STORY3_THORN;
const FEET = GROUND + 1;
/** The clearing's radius, and that of the ground the giants keep free of other trees. */
const CLEAR = 8;
const FREE = 11;
/** The giants' trunks from the clearing's middle, and how high each stands. */
const GIANTS = [
  { dx: 12, dz: 0, high: 13 },
  { dx: 6, dz: 11, high: 15 },
  { dx: -6, dz: 11, high: 12 },
  { dx: -12, dz: 0, high: 14 },
  { dx: -6, dz: -11, high: 16 },
  { dx: 6, dz: -11, high: 13 },
] as const;
/** Trees of the wood on lower ground beside the clearing: nothing of them is left. */
const FELLED = [
  [-169, 128],
  [-164, 122],
  [-160, 121],
  [-157, 122],
  [-151, 128],
  [-151, 132],
  [-150, 124],
] as const;
const CROWN = { r: 5, up: 3 };
const HALF_X = 12 + CROWN.r;
const HALF_Z = 11 + CROWN.r;
const BOTTOM = GROUND - 4;
const TOP = GROUND + 16 + CROWN.up;

function giant(k: WorksPlan, x: number, z: number, high: number): void {
  const top = GROUND + high;
  for (let dy = -CROWN.up; dy <= CROWN.up; dy++)
    for (let dx = -CROWN.r; dx <= CROWN.r; dx++)
      for (let dz = -CROWN.r; dz <= CROWN.r; dz++)
        if ((dx * dx + dz * dz) / (CROWN.r + 0.3) ** 2 + (dy / (CROWN.up + 0.3)) ** 2 <= 1)
          k.set([x + dx, top + dy, z + dz], 'v');
  // A trunk five thick in a cross, its foot below the lowest ground of the ring.
  for (const [dx, dz] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    k.box([x + dx, BOTTOM, z + dz], [x + dx, top - (dx || dz ? 1 : 0), z + dz], 'l');
}

function draw(): WorksPlan {
  const k = new WorksPlan(
    'thorn',
    [TX - HALF_X, BOTTOM, TZ - HALF_Z],
    [TX + HALF_X, TOP, TZ + HALF_Z],
    ',',
    [0, 0],
  );
  for (let dx = -FREE; dx <= FREE; dx++)
    for (let dz = -FREE; dz <= FREE; dz++) {
      const far = Math.hypot(dx, dz);
      if (far > FREE) continue;
      k.box([TX + dx, FEET, TZ + dz], [TX + dx, TOP, TZ + dz], '.');
      if (far > CLEAR) continue;
      k.box([TX + dx, BOTTOM, TZ + dz], [TX + dx, GROUND - 1, TZ + dz], 'd');
      k.set([TX + dx, GROUND, TZ + dz], 'm');
    }
  for (const [x, z] of FELLED)
    k.box([x, z === 128 && x === -151 ? GROUND : GROUND - 1, z], [x, GROUND, z], '.');
  for (const { dx, dz, high } of GIANTS) giant(k, TX + dx, TZ + dz, high);
  // The keepers' chest on a square of old stones, at the back of the clearing.
  k.box([TX - 5, GROUND, TZ - 1], [TX - 3, GROUND, TZ + 1], 's').set([TX - 4, FEET, TZ], 'C');
  return k
    .mark('chest', [TX - 4, FEET, TZ])
    .mark('camp', [TX, FEET, TZ])
    .mark('clearing', [TX - CLEAR, FEET - 1, TZ - CLEAR], [TX + CLEAR, FEET + 3, TZ + CLEAR]);
}

const plan = draw();
export const S3_THORN = plan.template(LAND_PALETTE);
export const THORN_PLACEMENT: StoryPlacement = plan.placement(S3_THORN);

export const THORN_AREAS: readonly StoryArea[] = [
  { id: 'thorn-heart', boxes: [{ marker: 'thorn.clearing' }], secret: true },
];

/** On open ground, with the ordinary leash: who runs far enough gets away. */
export const THORN_CAMP: StoryCamp = {
  id: 'thorn-heart',
  species: SpeciesId.SNARLSTUMP,
  count: 3,
  tier: 2,
  at: 'thorn.camp',
};

export const THORN_CHESTS: readonly StoryChest[] = [
  {
    id: 'thorn-box',
    at: 'thorn.chest',
    items: [
      { item: Item.SALVE_MOSS, count: 2 },
      { item: Item.HEARTWOOD, count: 4 },
    ],
  },
];

export const THORN_TRIGGERS: readonly Trigger[] = [
  { id: 'thorn-seen', when: { inArea: 'thorn-heart' }, set: [THORN_SEEN], once: true },
];
