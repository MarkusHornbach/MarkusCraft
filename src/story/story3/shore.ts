// The shore of Story 3 (H7): the keepers' old house, the cold bowl, the slate, two dead lamp posts, the broken boat.
import { STORY3_HOME_RADIUS } from '../../game/config';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryChest } from '../chests';
import type { StoryArea, StoryPlacement } from '../layout';
import { LAND_PALETTE } from './palette';
import { WorksPlan } from './plan';
import { STORY3_LOWFIRE } from './site';

const [BOWL_X, FEET, BOWL_Z] = STORY3_LOWFIRE;
const GROUND = FEET - 1;
/** The house stands one step above the bowl's ground, half in the slope behind it. */
const FLOOR = FEET;
/** Its inside: 6 wide, 5 deep, three high. */
const IN = { x0: BOWL_X - 3, x1: BOWL_X + 2, z0: BOWL_Z - 9, z1: BOWL_Z - 5 };
const ROOF = FLOOR + 4;
/** What is left of the roof, by row from the back: 10 of its 30 cells. */
const ROOF_LEFT = [5, 3, 2, 0, 0];
const POSTS = [BOWL_X - 4, BOWL_X + 4];
const POST_Z = BOWL_Z + 2;
/** The boat lies aground beside the way up from the water: its middle, its floor. */
const BOAT = { x: BOWL_X - 9, y: 49, z: BOWL_Z + 4 };

/** Drawn in world cells. */
function draw(): WorksPlan {
  const k = new WorksPlan(
    'shore',
    [BOAT.x - 4, BOAT.y - 1, IN.z0 - 2],
    [BOWL_X + 5, ROOF + 3, BOWL_Z + 6],
    ',',
    [0, 0],
  );
  // The ground before the house: sand from the water up to the bowl, then grass.
  k.box([BOWL_X - 4, GROUND, BOWL_Z - 3], [BOWL_X + 4, GROUND, BOWL_Z - 1], 'm');
  k.box([BOWL_X - 4, GROUND, BOWL_Z], [BOWL_X + 4, GROUND, BOWL_Z + 3], 'a');
  k.box([BOWL_X - 4, FEET, BOWL_Z - 3], [BOWL_X + 4, ROOF + 3, BOWL_Z + 3], '.');
  // The bowl: a square of stone in the ground, the fire on earth in its middle (as at the gate).
  k.box([BOWL_X - 1, GROUND, BOWL_Z - 1], [BOWL_X + 1, GROUND, BOWL_Z + 1], 's');
  k.set([BOWL_X, GROUND, BOWL_Z], 'd').set([BOWL_X, FEET, BOWL_Z], 'F');
  // The slate beside it, on a foot of stone, at the eyes' height.
  k.set([BOWL_X + 3, FEET, BOWL_Z - 1], 'w').set([BOWL_X + 3, FEET + 1, BOWL_Z - 1], 'L');
  // The post towards the Brow broke off and is one lower: over it one sees the cairn on waking.
  k.box([POSTS[0], FEET, POST_Z], [POSTS[0], FEET + 1, POST_Z], 's');
  k.set([POSTS[0], FEET + 2, POST_Z], 'o');
  k.set([POSTS[1], FEET, POST_Z], 's').set([POSTS[1], FEET + 1, POST_Z], 'o');
  house(k);
  boat(k);
  return k
    .mark('start', [BOWL_X, FEET, BOWL_Z + 3])
    .mark('fire', [BOWL_X, FEET, BOWL_Z])
    .mark('bowl', [BOWL_X - 1, FEET, BOWL_Z - 1], [BOWL_X + 1, FEET, BOWL_Z + 1])
    .mark('bowl-all', [BOWL_X - 1, GROUND, BOWL_Z - 1], [BOWL_X + 1, FEET, BOWL_Z + 1])
    .mark('slate', [BOWL_X + 3, FEET + 1, BOWL_Z - 1])
    .mark('slate-all', [BOWL_X + 3, FEET, BOWL_Z - 1], [BOWL_X + 3, FEET + 1, BOWL_Z - 1])
    .mark('post-1', [POSTS[0], FEET, POST_Z], [POSTS[0], FEET + 2, POST_Z])
    .mark('post-2', [POSTS[1], FEET, POST_Z], [POSTS[1], FEET + 1, POST_Z])
    .mark('floor', [IN.x0, FLOOR + 1, IN.z0], [IN.x1, FLOOR + 1, IN.z1])
    .mark('house', [IN.x0 - 1, FLOOR, IN.z0 - 1], [IN.x1 + 1, ROOF, IN.z1 + 1])
    .mark('name', [BOAT.x + 3, BOAT.y + 1, BOAT.z])
    .mark('locker', [BOAT.x, BOAT.y - 1, BOAT.z])
    .mark('boat', [BOAT.x - 2, BOAT.y, BOAT.z - 1], [BOAT.x + 2, BOAT.y + 3, BOAT.z + 1]);
}

function house(k: WorksPlan): void {
  const { x0, x1, z0, z1 } = IN;
  const [a, b, back, front] = [x0 - 1, x1 + 1, z0 - 1, z1 + 1];
  // Room around it, so that the slope does not lean over the walls.
  k.box([a, FLOOR + 1, back], [b, ROOF + 3, front], '.');
  // Nor from the slope: behind and at the hill's side the ground ends two steps below the walls.
  k.box([a, FLOOR + 1, back - 1], [b + 1, ROOF + 3, back - 1], '.');
  k.box([b + 1, FLOOR + 1, back], [b + 1, ROOF + 3, front], '.');
  k.box([a, GROUND, back], [b, FLOOR, front], 's').box([x0, FLOOR, z0], [x1, FLOOR, z1], 'S');
  k.box([a, FLOOR + 1, back], [b, FLOOR + 3, front], 's');
  k.box([a, FLOOR + 2, back], [b, FLOOR + 2, front], 'S');
  k.box([x0, FLOOR + 1, z0], [x1, FLOOR + 3, z1], '.');
  for (const x of [a, b])
    for (const z of [back, front]) k.box([x, FLOOR + 1, z], [x, FLOOR + 3, z], 's');
  // The doorway looks at the bowl; a window hole on each side.
  k.box([BOWL_X - 1, FLOOR + 1, front], [BOWL_X, FLOOR + 2, front], '.');
  k.set([x0, FLOOR + 2, front], '.').set([x1, FLOOR + 2, front], '.');
  // The front corner towards the hill broke off: a ruin from the shore too.
  k.box([x1, FLOOR + 3, front], [b, FLOOR + 3, front], '.').set([b, FLOOR + 3, z1], '.');
  // Broken so low that no step leads from the ground over the corner onto the walls and the roof.
  k.set([b, FLOOR + 2, front], '.').set([b, FLOOR + 2, z1], '.');
  // The roof fell in from the front; the beams on the walls are gone with it.
  ROOF_LEFT.forEach((n, row) => {
    if (n > 0) k.box([a, ROOF, z0 + row], [x0 + n - 1, ROOF, z0 + row], 'p');
  });
  k.box([a, ROOF, back], [x0 + ROOF_LEFT[0] - 1, ROOF, back], 'p');
}

/** Seven long, broken open at the bow; its name on the stern, which faces the bowl. */
function boat(k: WorksPlan): void {
  const { x, y, z } = BOAT;
  k.box([x - 3, y, z - 1], [x + 3, y + 3, z + 1], '.');
  k.box([x - 2, y, z - 1], [x + 2, y, z + 1], 'p');
  k.box([x - 2, y + 1, z - 1], [x + 3, y + 1, z - 1], 'p');
  k.box([x - 1, y + 1, z + 1], [x + 3, y + 1, z + 1], 'p');
  k.set([x + 3, y, z], 'p').set([x + 3, y + 1, z], 'B');
  k.set([x - 3, y, z], 'a')
    .set([x - 3, y, z - 1], 'a')
    .set([x - 3, y, z + 1], 'a');
  k.set([x + 3, y, z - 1], 'p').set([x + 3, y, z + 1], 'p');
  // The mast lies broken; sand came in through the floor and covers the locker.
  k.set([x + 2, y + 1, z], 'l').set([x + 2, y + 2, z], 'l');
  k.set([x, y, z], 'a')
    .set([x - 1, y, z], 'a')
    .set([x - 2, y, z + 1], 'a');
  k.set([x, y - 1, z], 'C');
}

const plan = draw();
export const S3_SHORE = plan.template(LAND_PALETTE, Block.SAND);
export const SHORE_PLACEMENT: StoryPlacement = plan.placement(S3_SHORE);

/** What drifted ashore with the player. */
export const SHORE_CHESTS: readonly StoryChest[] = [
  {
    id: 'locker',
    at: 'shore.locker',
    items: [
      { item: Block.PLANKS, count: 6 },
      { item: Item.COOKED_MEAT, count: 2 },
      { item: Item.COAL, count: 2 },
      { item: Item.WOODEN_AXE, count: 1 },
    ],
  },
];

const R = STORY3_HOME_RADIUS;

export const SHORE_AREAS: readonly StoryArea[] = [
  {
    // Everything else at home is the player's to build and dig.
    id: 'shore-fixed',
    boxes: [
      { marker: 'shore.bowl-all' },
      { marker: 'shore.slate-all' },
      { marker: 'shore.post-1' },
      { marker: 'shore.post-2' },
    ],
    protect: { always: true },
    // A few single cells: an outline on the map would say nothing.
    secret: true,
  },
  {
    id: 'home',
    boxes: [{ from: [BOWL_X - R, FEET - 8, BOWL_Z - R], to: [BOWL_X + R, FEET + 24, BOWL_Z + R] }],
  },
  {
    // The land the small ones come to by night (59 536 cells, `DARK_GRID_MAX` 60 000).
    id: 'home-night',
    boxes: [
      { from: [BOWL_X - 30, FEET - 5, BOWL_Z - 30], to: [BOWL_X + 30, FEET + 10, BOWL_Z + 30] },
    ],
  },
  { id: 'locker', boxes: [{ marker: 'shore.boat' }] },
];
