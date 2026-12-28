// The sealed valley (B6b, play section 14, the left lever): stone fills the chamber, the keepers' lamps burn from the Tor to Lowfire, and no Murkling is left.
import { Block } from '../../../world/blocks';
import type { CellBox } from '../../areas';
import type { StoryAppearing } from '../../appearing';
import type { Condition } from '../../conditions';
import type { StoryDark } from '../../dark';
import type { StoryFireRoad } from '../../fireRoad';
import { type WorkCell, workCellAt } from '../plan';
import { WINDOW_LAMPS, chamberFill } from './barRoom';
import { DOOR_DARK, stretchLamps } from './hall';
import type { Half2Values } from './values';
import { END_SEALED, ONLY_WARMS } from './voicesEnd';

const SEALED: Condition = { flag: END_SEALED };

const works = (from: WorkCell, to: WorkCell = from): CellBox => ({
  from: workCellAt(from),
  to: workCellAt(to),
});
const land = (...cell: CellBox['from']): CellBox => ({ from: cell, to: cell });

/**
 * Every dead lamp from the Tor's foot to Lowfire but the yard's nine stones, which have an entry of
 * their own, and the feet of the lamp cups: those take the player's torch, and most of them have it.
 * The first half's templates have no markers for them and stay as pinned: `sealed.test.ts` finds a
 * lamp that is missing here.
 */
const DEAD_LAMPS: Readonly<Record<string, CellBox>> = {
  'post-a': land(213, 57, 27),
  'post-b': land(222, 56, 16),
  'post-c': land(254, 52, -18),
  'shore-1': land(-13, 53, 12),
  'shore-2': land(-5, 52, 12),
  // Of the gate's nine the four of those who did not come back.
  'gate-1': works([0, 51, -1], [1, 51, -1]),
  'gate-2': works([0, 51, 0]),
  'gate-3': works([2, 51, 0]),
  bunkhouse: works([55, 55, 18]),
};

export const sealedAppearing = (values: Half2Values): readonly StoryAppearing[] => [
  ...chamberFill().map((box, i) => ({
    id: `sealed-chamber-${i + 1}`,
    at: box,
    block: Block.STONE,
    when: SEALED,
  })),
  ...WINDOW_LAMPS.map((box, i) => ({
    id: `window-lamp-${i + 1}`,
    at: box,
    block: Block.KEEPERS_LAMP,
    when: SEALED,
  })),
  ...Object.entries({ ...DEAD_LAMPS, ...stretchLamps(values) }).map(([name, at]) => ({
    id: `lit-${name}`,
    at,
    block: Block.KEEPERS_LAMP_LIT,
    when: SEALED,
  })),
];

/** The yard's stones glow under a pressed plate, and all of them from then on. */
export const withYardLit = (first: readonly StoryAppearing[]): readonly StoryAppearing[] =>
  first
    .filter((entry) => entry.block === Block.KEEPERS_LAMP_LIT)
    .map((entry) => ({ ...entry, when: { any: [SEALED, entry.when] } }));

/**
 * No Murkling anywhere: whatever dark area the story has, it is gone. Only the one at the Dusk Door may
 * have no condition (a room must always know its light): there the two old lamps leave no dark cell.
 */
export const noneWhenSealed = (dark: readonly StoryDark[]): readonly StoryDark[] =>
  dark.map((d) => {
    if (d.id === DOOR_DARK) return d;
    const open: Condition = { not: SEALED };
    return { ...d, when: d.when ? { all: [d.when, open] } : open };
  });

/** The Writer's easy way ends: whoever comes home walks, as Merrin did. */
export const ROAD_ENDS: Pick<StoryFireRoad, 'ended'> = {
  ended: { when: SEALED, say: ONLY_WARMS },
};
