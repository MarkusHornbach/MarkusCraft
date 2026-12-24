// Ground kept for the second half of Story 3 (H7): closed, its caves filled, no word about it on the map.
import { WORLD_HEIGHT } from '../../game/config';
import type { CellBox } from '../areas';
import type { StoryArea } from '../layout';

const SKY = WORLD_HEIGHT - 1;

/** A box from (x0, z0) to (x1, z1), the whole height or from y0 to y1. */
function box(x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = SKY): CellBox {
  return { from: [x0, y0, z0], to: [x1, y1, z1] };
}

/**
 * The gallery's box is cut round a natural shaft (its mouth at 139, −55, its chest at 136, −52):
 * the chest stays the player's, and nobody digs into the gallery's ground from it.
 */
const GALLERY_Y = [10, 44] as const;
const GALLERY: readonly CellBox[] = [
  box(126, 156, -130, -60, ...GALLERY_Y),
  box(126, 134, -59, -49, ...GALLERY_Y),
  box(144, 156, -59, -49, ...GALLERY_Y),
  box(135, 143, -50, -49, ...GALLERY_Y),
];

/** By place: what the plan's table reserves. */
export const RESERVED: Readonly<Record<string, readonly CellBox[]>> = {
  // The wheel tower and the shaft under it.
  delve: [box(121, 161, -48, -8)],
  // The Long Gallery and the ore hall; the land above stays open.
  gallery: GALLERY,
  'gate-court': [box(260, 290, -46, -16)],
  // Under the Tor; the slope above stays open.
  'under-tor': [box(285, 345, -75, -10, 5, 60)],
  'tor-crown': [box(318, 328, -48, -38, 61)],
  'broken-road': [box(229, 239, -8, 26)],
};

export const RESERVED_AREAS: readonly StoryArea[] = Object.entries(RESERVED).map(([id, boxes]) => ({
  id: `kept-${id}`,
  boxes,
  protect: { always: true },
  secret: true,
}));

/** Nobody falls into ground where nobody can dig: every cave in it is filled. */
export const RESERVED_IDS: readonly string[] = RESERVED_AREAS.map((a) => a.id);
