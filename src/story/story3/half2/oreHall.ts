// The ore hall behind the Long Gallery (B2): a cave of iron, open land and dark, with Merrin's second camp in its last corner.
import { Block } from '../../../world/blocks';
import type { StoryDark } from '../../dark';
import type { StoryArea, StoryPlacement } from '../../layout';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import { DELVE_FEET, DELVE_FLOOR } from './delve';
import { GALLERY_DOOR_X, behindGallery } from './gallery';
import type { Half2Values } from './values';

/**
 * Seen from above, the gallery's doorway in the first row. "#" is the rock as it was, "j" and "c" are
 * rock with iron and coal at hand's height, "o" one of Merrin's lamps, long out, "x" the ashes of the
 * camp, "I" its words, cut into the rock.
 */
const PLAN: readonly string[] = [
  '###########.....####',
  '########.........j##',
  '#####.............##',
  '####...........o..c#',
  '##j................#',
  '##......##.........j',
  '#.......#j..........',
  '#...................',
  'j...................',
  '....................',
  '...........##......#',
  '..o........j#......#',
  '#..................j',
  '##................##',
  '##....#c...........#',
  '#.....##....o......#',
  '#...x...............',
  '##.................j',
  '###....j.........###',
  '####I.########..####',
];
/** The doorway's middle column in the plan. */
const DOOR = 13;
const HIGH = 6;
/** The roof comes down towards the walls. */
const LOW = 4;
const ORE_PALETTE = { ...LAND_PALETTE, j: Block.IRON_ORE } as const;

const X0 = GALLERY_DOOR_X - DOOR;

const drawn = (col: number, row: number): string => PLAN[row]?.[col] ?? '#';
const isRock = (col: number, row: number): boolean => '#jcI'.includes(drawn(col, row));
const besideRock = (col: number, row: number): boolean =>
  [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => isRock(col + dc, row + dr)));

export function oreHallPlacement({ gallery }: Half2Values): StoryPlacement {
  const south = behindGallery(gallery.row);
  const north = south - PLAN.length + 1;
  const east = X0 + (PLAN[0]?.length ?? 0) - 1;
  const top = DELVE_FEET + HIGH - 1;
  const k = new WorksPlan('ore-hall', [X0, DELVE_FLOOR, north], [east, top, south], ',', [0, 0]);
  PLAN.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      const [x, z] = [X0 + col, south - row];
      const at = (dy: number): WorkCell => [x, DELVE_FEET + dy, z];
      if (ch === '#') return;
      if (ch === 'j' || ch === 'c') {
        k.set(at(0), ch).set(at(1), ch);
        return;
      }
      if (ch === 'I') {
        // Not on a foot: what stands free makes a place on its top where a Murkling sits alone.
        k.set(at(1), 'I').mark('words', at(1)).mark('words-all', at(0), at(1));
        return;
      }
      k.box(at(0), at((besideRock(col, row) ? LOW : HIGH) - 1), '.');
      if (ch === 'o') k.set(at(0), 'o');
      if (ch === 'x') {
        k.box([x - 1, DELVE_FLOOR, z - 1], [x + 1, DELVE_FLOOR, z + 1], 's').set(at(-1), 'c');
        k.mark('camp', at(0));
      }
    });
  });
  k.mark('hall', [X0, DELVE_FEET, north], [east, top, south]);
  k.mark('in', [GALLERY_DOOR_X, DELVE_FEET, south]);
  return k.placement({ ...k.template(ORE_PALETTE), clearAbove: false });
}

export const ORE_HALL_AREA = 'ore-hall';
export const ORE_HALL_AREAS: readonly StoryArea[] = [
  { id: ORE_HALL_AREA, boxes: [{ marker: 'ore-hall.hall' }] },
  {
    id: 'ore-hall-words',
    boxes: [{ marker: 'ore-hall.words-all' }],
    protect: { always: true },
    secret: true,
  },
];

/** Six at a time wherever one comes in from; light takes the hall from them cell by cell, for good. */
export const oreHallDark = ({ packs }: Half2Values): StoryDark => ({
  id: ORE_HALL_AREA,
  area: ORE_HALL_AREA,
  count: packs.oreHall,
});
