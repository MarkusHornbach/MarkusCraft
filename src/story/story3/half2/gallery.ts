// The Long Gallery (B2): from the Delve's mouth round a corner and on in the dark, three lamp cups, a niche beside each run.
import { Block } from '../../../world/blocks';
import type { StoryDark } from '../../dark';
import type { StoryArea, StoryPlacement } from '../../layout';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import { DELVE_FEET, DELVE_FLOOR, MOUTH, MOUTH_LAMP } from './delve';
import {
  type Row,
  type Spot,
  around,
  nicheBeside,
  nicheStart,
  nicheWidth,
  rowLength,
  rowLights,
  wayThrough,
} from './row';
import type { Half2Values } from './values';

/** The long leg's middle: past the natural shaft beside the mouth, with rock between. */
const LEG_X = 148;
/** The template's box: from the mouth's chamber to the edge of the reserved ground. */
const BOX = { x0: 145, x1: 156, z1: -44 } as const;
const ROOF = DELVE_FEET + 3;
/** A template is at most 64 long; the ore hall behind it still has room in the reserved ground then (z −130). */
export const GALLERY_LONGEST = 64;
/** Cups on the left of the way in; the niches lie on the other side, where the ground is whole. */
const CUPS = -1;
/** The mouth's second lamp: the two together light just as far as a cup's torch would. */
const SECOND_LAMP: WorkCell = [MOUTH_LAMP[0] + 3, MOUTH_LAMP[1], MOUTH_LAMP[2]];

export interface GalleryWay {
  /** The middle of the way, from the mouth to the last cup: feet cells, a step each. */
  readonly cells: readonly WorkCell[];
  /** The lamps of the mouth, then the cups, by their step on the way. */
  readonly lights: readonly {
    readonly at: number;
    readonly cell: WorkCell;
    readonly cup: boolean;
  }[];
}

function planOf(row: Row) {
  const long = rowLength(row);
  if (long > GALLERY_LONGEST) throw new Error(`a gallery of ${long} steps has no room`);
  const [x, z] = MOUTH.middle;
  const way = wayThrough([x, z], [LEG_X, z], [LEG_X, z - (long - (LEG_X - x))]);
  const lights = rowLights(row, way, CUPS);
  const lane = new Set(
    way.flatMap(([wx, wz]) =>
      [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => `${wx + dx},${wz + dz}`)),
    ),
  );
  const { x0, x1, z1 } = BOX;
  const free = (cx: number, cz: number): boolean =>
    cx >= x0 && cx <= x1 && cz <= z1 && !lane.has(`${cx},${cz}`);
  const spots = lights.map((l) => l.spot);
  const niches = Array.from({ length: row.runs }, (_, k) =>
    around(nicheBeside(way, nicheStart(row, k), nicheWidth(row), spots, free)),
  );
  return { way, lights, niches, end: z - (long - (LEG_X - x)) };
}

/** The first row of the ore hall: behind the gallery's last cup and its doorway. */
export const behindGallery = (row: Row): number => planOf(row).end - 3;
/** The doorway's middle column. */
export const GALLERY_DOOR_X = LEG_X;

/** The way as players and tests walk it. */
export function galleryWay({ gallery }: Half2Values): GalleryWay {
  const { way, lights } = planOf(gallery.row);
  const cell = ([x, z]: Spot): WorkCell => [x, DELVE_FEET, z];
  return {
    cells: way.map(cell),
    lights: lights.map(({ at, spot }, k) => ({
      at,
      cell: k === 0 ? MOUTH_LAMP : cell(spot),
      cup: k > 0,
    })),
  };
}

const cupName = (k: number): string => `cup-${k}`;

export function galleryPlacement({ gallery }: Half2Values): StoryPlacement {
  const { lights, niches, end } = planOf(gallery.row);
  const { x0, x1, z1 } = BOX;
  const door = end - 2;
  const k = new WorksPlan('gallery', [x0, DELVE_FLOOR - 1, door], [x1, ROOF + 1, z1], ',', [0, 0]);
  const [near, far] = MOUTH.z;
  const lanes: readonly (readonly [Spot, Spot])[] = [
    [
      [x0, near],
      [LEG_X + 1, far],
    ],
    [
      [LEG_X - 1, door],
      [LEG_X + 1, far],
    ],
  ];
  // The shells first: the rooms cut into each other.
  for (const { from, to } of niches)
    k.box([from[0], DELVE_FLOOR, from[1] - 1], [to[0] + 1, ROOF, to[1] + 1], 'S');
  for (const [from, to] of lanes)
    k.box(
      [Math.max(x0, from[0] - 1), DELVE_FLOOR, Math.max(door, from[1] - 1)],
      [to[0] + 1, ROOF, to[1] + 1],
      's',
    );
  const air = (from: Spot, to: Spot): void => {
    k.box([from[0], DELVE_FEET, from[1]], [to[0], ROOF - 1, to[1]], '.');
  };
  lanes.forEach(([from, to], i) => {
    air(from, to);
    k.mark(`lane-${i + 1}`, [from[0], DELVE_FEET, from[1]], [to[0], ROOF - 1, to[1]]);
  });
  niches.forEach(({ from, to }, i) => {
    air(from, to);
    k.mark(`niche-${i + 1}`, [from[0], DELVE_FEET, from[1]], [to[0], ROOF - 1, to[1]]);
  });
  k.set(SECOND_LAMP, 'O');
  // An arch of wardstone at each cup and round the doorway: seen by the light in the hand from afar.
  const arch = (z: number): void => {
    for (const x of [LEG_X - 2, LEG_X + 2]) k.box([x, DELVE_FEET, z], [x, ROOF, z], 'W');
    k.box([LEG_X - 1, ROOF, z], [LEG_X + 1, ROOF, z], 'W');
  };
  lights.slice(1).forEach(({ spot: [x, z] }, i) => {
    arch(z);
    // Its foot lies in the floor, so that the flame stands where feet do.
    k.set([x, DELVE_FLOOR, z], 'o').mark(cupName(i + 1), [x, DELVE_FEET, z]);
  });
  arch(door);
  k.mark('all', [x0, DELVE_FLOOR - 1, door], [x1, ROOF + 1, z1]);
  k.mark('end', [LEG_X, DELVE_FEET, end]);
  return k.placement({ ...k.template(LAND_PALETTE), clearAbove: false });
}

/** The gallery's rooms: the Murklings' ground, and all the map shows inside. */
export const GALLERY_AREA = 'gallery';
export function galleryAreas({ gallery }: Half2Values): readonly StoryArea[] {
  const runs = Array.from({ length: gallery.row.runs }, (_, k) => k + 1);
  return [
    {
      id: GALLERY_AREA,
      boxes: ['shaft.chamber', 'gallery.lane-1', 'gallery.lane-2']
        .concat(runs.map((k) => `gallery.niche-${k}`))
        .map((marker) => ({ marker })),
    },
    {
      // Its outline shows once somebody was near; on the grass above nobody is.
      id: 'gallery-fixed',
      boxes: [{ marker: 'shaft.mouth' }, { marker: 'gallery.all' }],
      protect: { always: true },
      open: runs.map((k) => ({ at: `gallery.${cupName(k)}`, blocks: [Block.TORCH] })),
    },
  ];
}

export const galleryDark = ({ packs }: Half2Values): StoryDark => ({
  id: GALLERY_AREA,
  area: GALLERY_AREA,
  count: packs.gallery,
});
