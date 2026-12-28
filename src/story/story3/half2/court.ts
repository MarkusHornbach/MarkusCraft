// The Gate Court (B4, play section 12): old walls to eat behind, three strong stumps, the grille over the keyhole, the gate that opens.
import { SpeciesId } from '../../../creatures/species';
import { Item } from '../../../items/items';
import { Block } from '../../../world/blocks';
import type { StoryAppearing } from '../../appearing';
import type { StoryCamp } from '../../camps';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { StoryLock } from '../../locks';
import type { Trigger } from '../../triggers';
import { COURT, GATE_Z, gateCourt } from '../later';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import type { Half2Values } from './values';
import { GATE_ANSWERS, GATE_OPEN, GRILLE_LIFTS, LOCK_ANSWER } from './voicesTor';

/** The feet's height in the court and through the gate. */
export const COURT_FEET = COURT.bottom + 1;
/** What opens is as high as this; the rest of the leaf stays over it. */
const GATE_HIGH = 5;
/** The old wall across the court, and the first cell of each gap in it: a stump and a player pass, one at a time. */
const WALL_X = 273;
const GAPS = [-38, -32, -25] as const;
const GAP_WIDE = 2;
/** Beside the leaf, in the frame, where the hand reaches it. */
const KEYHOLE: WorkCell = [COURT.x1, COURT_FEET + 1, GATE_Z[1]];

const COURT_PALETTE = { ...LAND_PALETTE, K: Block.KEYHOLE } as const;

export function courtPlacement({ court }: Half2Values): StoryPlacement {
  const { x0, x1, z0, z1 } = COURT;
  const k = gateCourt(false);
  const gap = (z: number): boolean => GAPS.some((from) => z >= from && z < from + GAP_WIDE);
  for (let z = z0 + 1; z < z1; z++)
    if (!gap(z))
      k.box([WALL_X, COURT_FEET, z], [WALL_X, COURT_FEET + court.wallHeight - 1, z], 's');
  k.set(KEYHOLE, 'K').mark('lock', KEYHOLE);
  // A lintel, so that what opens is a doorway and no missing piece.
  const top = COURT_FEET + GATE_HIGH;
  k.box([x1, top, GATE_Z[0]], [x1, top, GATE_Z[1]], 'W');
  k.mark('leaf', [x1, COURT_FEET, GATE_Z[0] + 1], [x1, top - 1, GATE_Z[1] - 1]);
  k.mark('inner', [x0 + 1, COURT_FEET, z0 + 1], [x1 - 1, COURT_FEET + 2, z1 - 1]);
  k.mark('camp', [WALL_X + 5, COURT_FEET, -31]);
  return k.placement(k.template(COURT_PALETTE, Block.STONE));
}

/** Merrin's stone beside the last lamp post, on the land's own ground. */
export function courtStonePlacement(): StoryPlacement {
  const [x, ground, z] = [256, 49, -17];
  const k = new WorksPlan('court-stone', [x, ground + 1, z], [x, ground + 2, z + 1], ',', [0, 0]);
  k.set([x, ground + 1, z], 'S').set([x, ground + 2, z], 'I');
  k.mark('words', [x, ground + 2, z])
    .mark('all', [x, ground + 1, z], [x, ground + 2, z])
    .mark('firm', [x, ground + 1, z + 1]);
  return k.placement(k.template(LAND_PALETTE, Block.STONE));
}

export const GATE_COURT = 'gate-court';
export const COURT_AREAS: readonly StoryArea[] = [
  { id: GATE_COURT, boxes: [{ marker: 'court.inner' }], secret: true },
  {
    id: 'court-stone',
    boxes: [{ marker: 'court-stone.all' }],
    protect: { always: true },
    secret: true,
  },
];

/** Last of all camps: the others count by their index. */
export const courtCamp = ({ court }: Half2Values): StoryCamp => ({
  id: GATE_COURT,
  species: SpeciesId.SNARLSTUMP,
  count: court.count,
  tier: court.tier,
  at: 'court.camp',
  ground: GATE_COURT,
  height: 'marker',
  // Two pieces of heartwood for the whole court, however many stand in it.
  gives: 1,
});

/** The grille lies over the keyhole while one of them lives; the leaf answers for both. */
export const COURT_LOCKS: readonly StoryLock[] = [
  {
    id: 'tor-gate',
    at: 'court.lock',
    item: Item.TOR_KEY,
    sets: [GATE_OPEN],
    answers: [{ say: LOCK_ANSWER }],
  },
  {
    id: 'tor-gate-leaf',
    at: 'court.leaf',
    answers: [
      { if: { campBeaten: GATE_COURT }, say: GATE_ANSWERS.beaten },
      { say: GATE_ANSWERS.shut },
    ],
  },
];

export const COURT_APPEARING: readonly StoryAppearing[] = [
  {
    id: 'court-grille',
    at: 'court.lock',
    block: Block.IRON_BLOCK,
    when: { not: { campBeaten: GATE_COURT } },
  },
  { id: 'court-gate', at: 'court.leaf', block: Block.AIR, when: { flag: GATE_OPEN } },
];

export const COURT_TRIGGERS: readonly Trigger[] = [
  { id: 'court-beaten', when: { campBeaten: GATE_COURT }, once: true, say: GRILLE_LIFTS },
];
