// What stands in the first half for places of the second (H8): the wheel tower, the Tor road, the court, the broken road.
import { Block } from '../../world/blocks';
import type { StoryArea, StoryPlacement } from '../layout';
import { LAND_PALETTE } from './palette';
import { WorksPlan, type WorkCell } from './plan';

/** The wheel tower at the Delve: the floor blocks' height and the middle of its shaft. */
export const DELVE = { x: 141, z: -28, floor: 53 } as const;

/** `filled`: old stones close the mouth, as in the first half alone. */
export function wheelTower(filled = true): WorksPlan {
  const { x, z, floor } = DELVE;
  const feet = floor + 1;
  const beam = floor + 9;
  const wheel = beam + 3;
  const k = new WorksPlan('delve', [x - 6, floor, z - 6], [x + 6, floor + 17, z + 6], ',', [0, 0]);
  k.box([x - 4, floor, z - 4], [x + 4, floor, z + 6], 's');
  k.box([x - 5, feet, z - 5], [x + 5, floor + 17, z + 6], '.');
  // The shaft's rim, and the stones that fill its mouth.
  k.box([x - 3, feet, z - 3], [x + 3, feet, z + 3], 's');
  if (filled) {
    k.box([x - 2, floor, z - 2], [x + 2, feet, z + 2], 'S');
    for (const [dx, dz] of [
      [0, 0],
      [-1, -1],
      [1, 0],
      [0, 1],
      [-2, 1],
    ])
      k.set([x + dx, feet + 1, z + dz], 'S');
  } else {
    k.box([x - 2, floor, z - 2], [x + 2, feet, z + 2], '.');
    // A gap in the rim, level with the paving: here the stair begins.
    k.set([x - 2, feet, z + 3], '.');
    k.mark('firm', [x + 2, feet, z + 5]).mark('gap', [x - 2, feet, z + 3]);
    k.mark('all', [x - 5, floor, z - 5], [x + 5, floor + 17, z + 6]);
  }
  // Four posts, a frame, a beam across it and the wheel over the mouth.
  for (const dx of [-4, 4])
    for (const dz of [-4, 4]) k.box([x + dx, feet, z + dz], [x + dx, beam, z + dz], 'l');
  for (const d of [-4, 4]) {
    k.box([x - 4, beam, z + d], [x + 4, beam, z + d], 'p');
    k.box([x + d, beam, z - 4], [x + d, beam, z + 4], 'p');
  }
  k.box([x - 3, beam, z], [x + 3, beam, z], 'p');
  for (let dz = -2; dz <= 2; dz++)
    for (let dy = -2; dy <= 2; dy++)
      if (Math.abs(dz) === 2 ? Math.abs(dy) < 2 : Math.abs(dy) === 2)
        k.set([x, wheel + dy, z + dz], 'p');
  k.box([x, beam + 1, z], [x, wheel + 1, z], 'l');
  const slate: WorkCell = [x, feet + 1, z + 6];
  k.set([x, feet, z + 6], 'S').set(slate, 'L');
  return k.mark('slate', slate).mark('mouth', [x - 2, feet, z - 2], [x + 2, feet + 1, z + 2]);
}

/** The Gate Court at the Tor's foot: from the road's side (−x) to the back wall with the gate. */
const COURT = { x0: 262, x1: 284, z0: -42, z1: -20, bottom: 48, wall: 57 };
/** The gate's columns, in both walls. */
const GATE_Z = [-33, -29] as const;
/**
 * The stones' top, uneven: two heights by a fixed pattern. One block under the walls at most, so that
 * whoever steps in from the slope behind (nobody can dig here) steps out again.
 */
// Uneven as tipped rubble, one block at most, so nobody is caught in a hollow of it.
const heap = (x: number, z: number): number =>
  56 + ((Math.imul(x * 73 + z * 179, 2654435761) >>> 28) % 3 === 0 ? 1 : 0);

/** The cells of the gate's leaf. */
export const GATE_LEAF = {
  from: [COURT.x1, COURT.bottom + 1, GATE_Z[0] + 1],
  to: [COURT.x1, COURT.wall + 5, GATE_Z[1] - 1],
} as const;

/** `filled`: stones fill the court and choke its way in, as in the first half alone. */
export function gateCourt(filled = true): WorksPlan {
  const { x0, x1, z0, z1, bottom, wall } = COURT;
  const k = new WorksPlan('court', [x0 - 2, bottom, z0 - 1], [x1 + 1, 63, z1 + 1], ',', [0, 0]);
  k.box([x0, bottom, z0], [x1, bottom, z1], 'S');
  k.box([x0, bottom + 1, z0], [x1, 63, z1], '.');
  for (const [a, b] of [
    [
      [x0, z0],
      [x1, z0],
    ],
    [
      [x0, z1],
      [x1, z1],
    ],
    [
      [x0, z0],
      [x0, z1],
    ],
  ] as const)
    k.box([a[0], bottom + 1, a[1]], [b[0], wall, b[1]], 's');
  // The back wall is higher: it carries the gate.
  k.box([x1, bottom + 1, z0], [x1, wall + 2, z1], 's');
  if (filled)
    for (let x = x0 + 1; x < x1; x++)
      for (let z = z0 + 1; z < z1; z++) k.box([x, bottom + 1, z], [x, heap(x, z), z], 'S');
  // The way in: the front wall is broken down to the stones that choke it.
  for (let z = GATE_Z[0]; z <= GATE_Z[1]; z++) {
    if (filled) k.box([x0, bottom + 1, z], [x0, heap(x0, z), z], 'S');
    k.box([x0, filled ? heap(x0, z) + 1 : bottom + 1, z], [x0, wall, z], '.');
  }
  // The Tor Gate: a frame of wardstone bricks, its leaf of wardstone.
  k.box([x1, bottom + 1, GATE_Z[0]], [x1, wall + 6, GATE_Z[1]], 'W');
  k.box([x1, bottom + 1, GATE_Z[0] + 1], [x1, wall + 5, GATE_Z[1] - 1], 'w');
  const slate: WorkCell = [x0 - 2, bottom + 3, -31];
  k.box([slate[0], bottom + 1, slate[2]], [slate[0], bottom + 2, slate[2]], 'S').set(slate, 'L');
  // On the land's own ground before the way in.
  if (!filled)
    k.mark('firm', [x0 - 1, bottom + 2, GATE_Z[1]]).mark(
      'way-in',
      [x0, bottom + 1, GATE_Z[0]],
      [x0, wall, GATE_Z[1]],
    );
  return k.mark('slate', slate).mark('stones', [x0 + 1, bottom + 1, z0 + 1], [x1 - 1, 57, z1 - 1]);
}

/** A dead lamp post of the Tor road, `ground` its foot's ground block. */
function post(id: string, x: number, ground: number, z: number): WorksPlan {
  const k = new WorksPlan(id, [x, ground + 1, z], [x, ground + 4, z], '.', [0, 0]);
  k.box([x, ground + 1, z], [x, ground + 2, z], 'S').set([x, ground + 3, z], 'o');
  return k.mark('post', [x, ground + 1, z], [x, ground + 3, z]);
}

/** The broken road: nine wide, twelve deep, 31 long, with fallen stones at one end. */
const CLEFT = { x0: 230, x1: 238, z0: -6, z1: 24, floor: 41 };
/** The stairs of fallen stones: at the +z end, against the −x wall, a block higher each step. */
const STEPS = 12;

/** Merrin's stone at the edge. */
export const BRIDGE_WORDS: WorkCell = [CLEFT.x0 - 1, 55, 11];

function brokenRoad(): WorksPlan {
  const { x0, x1, z0, z1, floor } = CLEFT;
  const k = new WorksPlan('broken', [x0 - 1, floor, z0 - 2], [x1 + 1, 62, z1 + 2], ',', [0, 0]);
  k.box([x0, floor + 1, z0], [x1, 62, z1], '.');
  k.box([x0, floor, z0], [x1, floor, z1], 'S');
  for (let i = 1; i < STEPS; i++) {
    const z = z1 - STEPS + 1 + i;
    k.box([x0, floor + 1, z], [x0 + 2, floor + i, z], 'S');
  }
  // What is left of the bridge on both sides, and the stone at the edge.
  const stump = (x: number, ground: number, z: number): void => {
    k.box([x, ground + 1, z - 1], [x, ground + 2, z + 1], 's').set([x, ground + 3, z], 's');
  };
  stump(x0 - 1, 53, 8);
  stump(x1 + 1, 52, -1);
  const words = BRIDGE_WORDS;
  k.set([words[0], words[1] - 1, words[2]], 'S').set(words, 'I');
  return k
    .mark('words', words)
    .mark('cleft', [x0, floor + 1, z0], [x1, floor + STEPS, z1])
    .mark('steps', [x0, floor + 1, z1 - STEPS + 1], [x0 + 2, floor + STEPS, z1]);
}

const POSTS = [
  post('post-a', 213, 54, 27),
  post('post-b', 222, 53, 16),
  post('post-c', 254, 49, -18),
];

/** Tower, court or cleft as a placement. */
export const placeLater = (p: WorksPlan): StoryPlacement =>
  p.placement(p.template(LAND_PALETTE, p.id === 'court' ? Block.STONE : undefined));

export const LATER_PLACEMENTS: readonly StoryPlacement[] = [
  ...[wheelTower(), gateCourt(), brokenRoad()].map(placeLater),
  ...POSTS.map((p) => p.placement(p.template(LAND_PALETTE, Block.STONE))),
];

/** The posts' own cells; the other three places lie in the ground kept for the second half. */
export const LATER_AREAS: readonly StoryArea[] = [
  {
    id: 'road-posts',
    boxes: POSTS.map((p) => ({ marker: `${p.id}.post` })),
    protect: { always: true },
    secret: true,
  },
];
