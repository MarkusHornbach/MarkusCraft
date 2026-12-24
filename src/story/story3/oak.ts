// The Old Oak of Story 3 (H8): a paved yard held by three stumps, a hollow tree behind a door of roots, a lamp.
import { STORY_MARGIN } from '../../game/config';
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryCamp } from '../camps';
import type { StoryChest } from '../chests';
import type { StoryArea, StoryPlacement } from '../layout';
import { LAND_PALETTE } from './palette';
import { WorksPlan, type WorkCell } from './plan';
import { STORY3_OAK } from './site';

/** The middle of the yard; the floor blocks lie at this height. */
const [OX, FLOOR, OZ] = STORY3_OAK;
const FEET = FLOOR + 1;
/** Half the yard's side. */
const R = 7;
/** The trunk stands at the back of the yard (to −z), its door to the lamp and the path. */
const TRUNK = { x0: OX - 3, x1: OX + 3, z0: OZ - 7, z1: OZ - 1 };
const HOLLOW = { x0: OX - 1, x1: OX + 1, z0: OZ - 5, z1: OZ - 3 };
const TOP = FEET + 12;
/** The crown: a flat ball of leaves, high over the wood around it. */
const CROWN = { x: OX, y: FEET + 13, z: OZ - 4, rx: 8, ry: 4, rz: 7 };
const CHEST_CELL: WorkCell = [OX, FEET, HOLLOW.z0];
const LAMP: WorkCell = [OX + 4, FEET + 2, OZ + 2];
const STONE_CELL: WorkCell = [OX + 3, FEET + 1, OZ + 8];

function crown(k: WorksPlan): void {
  const { x, y, z, rx, ry, rz } = CROWN;
  for (let dy = -ry; dy <= ry; dy++)
    for (let dz = -rz; dz <= rz; dz++)
      for (let dx = -rx; dx <= rx; dx++)
        if ((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2 <= 1)
          k.set([x + dx, y + dy, z + dz], 'v');
}

function draw(): WorksPlan {
  const top = CROWN.y + CROWN.ry;
  const k = new WorksPlan(
    'oak',
    [OX - R - 1, FLOOR, CROWN.z - CROWN.rz],
    [OX + R + 1, top, STONE_CELL[2]],
    ',',
    [0, 0],
  );
  // The yard: paving, and nothing of the wood above it.
  k.box([OX - R, FLOOR, OZ - R], [OX + R, FLOOR, OZ + R], 's');
  k.box([OX - R, FEET, OZ - R], [OX + R, top, OZ + R], '.');
  crown(k);
  const { x0, x1, z0, z1 } = TRUNK;
  k.box([x0, FEET, z0], [x1, TOP, z1], 'l');
  // Rounded: no corners.
  for (const x of [x0, x1]) for (const z of [z0, z1]) k.box([x, FEET, z], [x, TOP, z], '.');
  for (const [x, z] of [
    [x0 - 1, z1 - 1],
    [x0 - 1, z0 + 2],
    [x1 + 1, z1 - 2],
    [x1 + 1, z0 + 1],
  ])
    k.set([x, FEET, z], 'l');
  k.box([HOLLOW.x0, FEET, HOLLOW.z0], [HOLLOW.x1, FEET + 2, HOLLOW.z1], '.');
  // The door of roots, two blocks through the front of the trunk.
  k.box([OX, FEET, HOLLOW.z1 + 1], [OX, FEET + 1, z1], 'p');
  k.set(CHEST_CELL, 'C');
  // The lamp of old glowing stone.
  const [lx, ly, lz] = LAMP;
  k.box([lx, FEET, lz], [lx, ly - 1, lz], 'S').set(LAMP, 'O');
  // Merrin's stone beside the path, on a foot.
  const [sx, sy, sz] = STONE_CELL;
  k.set([sx, sy - 1, sz], 'S').set([sx, sy, sz], 'I');
  return (
    k
      .mark('all', [OX - R - 1, FLOOR, CROWN.z - CROWN.rz], [OX + R + 1, top, STONE_CELL[2]])
      // The closed ground is all of the paving: one that stands on it is in the fight.
      .mark('inner', [OX - R, FEET, OZ - R], [OX + R, FEET + 2, OZ + R])
      .mark('camp', [OX, FEET, OZ + 3])
      .mark('door', [OX, FEET, HOLLOW.z1 + 1], [OX, FEET + 1, z1])
      .mark('chest', CHEST_CELL)
      .mark('lamp', LAMP)
      .mark('words', STONE_CELL)
      .mark('entry', [OX, FEET, OZ + R])
  );
}

const plan = draw();
// Dirt below: the box is wider than the yard, so what it fills must pass as ground.
export const S3_OAK = plan.template(LAND_PALETTE, Block.DIRT);
export const OAK_PLACEMENT: StoryPlacement = plan.placement(S3_OAK);

export const OAK_AREAS: readonly StoryArea[] = [
  { id: 'oak-yard', boxes: [{ marker: 'oak.inner' }] },
  {
    // Nothing is built or broken at the oak: no pillar, no way into the trunk.
    id: 'oak-zone',
    boxes: [{ marker: 'oak.all', margin: STORY_MARGIN, top: true }],
    protect: { always: true },
  },
];

export const OAK_CAMP: StoryCamp = {
  id: 'oak-yard',
  species: SpeciesId.SNARLSTUMP,
  count: 3,
  tier: 1,
  at: 'oak.camp',
  ground: 'oak-yard',
  height: 'marker',
};

/** The roots let go when all three are dead at once. */
export const OAK_APPEARING: readonly StoryAppearing[] = [
  { id: 'root-door', at: 'oak.door', block: Block.AIR, when: { campBeaten: OAK_CAMP.id } },
];

/** The keepers' box in the trunk. */
export const OAK_CHESTS: readonly StoryChest[] = [
  {
    id: 'oak-box',
    at: 'oak.chest',
    items: [
      { item: Block.TORCH, count: 8 },
      { item: Item.COAL, count: 4 },
      { item: Item.COOKED_MEAT, count: 3 },
      { item: Item.SALVE_MOSS, count: 1 },
    ],
  },
];
