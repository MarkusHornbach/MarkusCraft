// The Bar Room (B5b, play section 14 before the choice): the way up behind the Dusk Door, a lit room with a bowl, a window, two levers, and the dark chamber behind the glass.
import type { CellBox } from '../../areas';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { Trigger } from '../../triggers';
import type { WorkCell } from '../plan';
import { CROWN_WAY_X } from './crown';
import { STRETCH_X, WAY_NORTH } from './duskDoor';
import { FEET, FLOOR, type Floor, HallPlan, floor } from './hallPlan';
import { BAR_SEEN } from './voicesDoor';

/** The feet's height in the room, seven steps over the Hall. */
const BAR = FEET + 7;
/** The passage turns away from the door here, so that no light of the room comes back to it. */
const [NORTH, SOUTH] = [WAY_NORTH - 4, WAY_NORTH - 2];
/** It climbs only where the land lies high enough over it. */
const STEPS_X = 303;
const LANDING = { x0: STEPS_X + 7, x1: STEPS_X + 9 } as const;

const ROOM = floor(306, 319, WAY_NORTH + 1, -52);
/** The wall with the window; its middle, seen from the bowl. */
const GLASS_X = ROOM.to[0] + 1;
const GLASS_Z = -59;
/** The chamber, its way round the corner, and the short passage to the last door's outer side. */
const CHAMBER = floor(GLASS_X + 1, GLASS_X + 7, -61, -55);
const ARM = floor(GLASS_X + 6, GLASS_X + 7, -65, -62);
const ARM_END = floor(GLASS_X + 2, GLASS_X + 5, -65, -64);
const OUTSIDE = floor(GLASS_X, GLASS_X + 7, -53, -52);
/** The last door in the chamber's south wall. */
const LAST = { x0: GLASS_X + 4, x1: GLASS_X + 6, z: CHAMBER.to[1] + 1 } as const;

/** What Merrin left stands here, against the window's side. */
const PACK: WorkCell = [GLASS_X + 3, BAR, CHAMBER.from[1] + 1];

/** From the door's level round the corner and up to the room's doorway. */
function barWay(): StoryPlacement {
  const [x0, x1] = [STRETCH_X - 1, STRETCH_X + 1];
  const k = new HallPlan('bar-way', floor(x0 - 1, LANDING.x1 + 1, NORTH - 1, WAY_NORTH - 1), {
    to: BAR + 5,
  });
  const north = floor(x0, x1, WAY_NORTH - 1, WAY_NORTH - 1);
  const passage = floor(x0, STEPS_X - 1, NORTH, SOUTH);
  const steps = Array.from({ length: BAR - FEET }, (_, i) => ({
    at: floor(STEPS_X + i, STEPS_X + i, NORTH, SOUTH),
    feet: FEET + 1 + i,
  }));
  const landing = floor(LANDING.x0, LANDING.x1, NORTH, SOUTH);
  const doorway = floor(LANDING.x0, LANDING.x1, WAY_NORTH - 1, WAY_NORTH - 1);
  for (const at of [north, passage]) k.shell(at);
  for (const { at, feet } of steps) k.shell(at, feet, 4);
  for (const at of [landing, doorway]) k.shell(at, BAR, 4);
  for (const at of [north, passage]) k.room(at);
  for (const { at, feet } of steps) k.room(at, feet, 4);
  k.room(landing, BAR, 4).room(doorway, BAR);
  k.markRoom('north', north).markRoom('passage', passage);
  k.markRoom('stair', floor(STEPS_X, LANDING.x0 - 1, NORTH, SOUTH), FEET + 1, BAR + 3 - FEET);
  k.markRoom('landing', landing, BAR, 4).markRoom('doorway', doorway, BAR);
  // The first of them is out of the door's sight, and too far for its light to come back there.
  for (const lamp of [
    [STRETCH_X + 7, FLOOR, NORTH + 1],
    [STEPS_X - 2, FLOOR, NORTH + 1],
    ...[NORTH - 1, SOUTH + 1].flatMap(
      (wall) =>
        [
          [STEPS_X - 1, FEET + 1, wall],
          [STEPS_X + 1, FEET + 4, wall],
          [STEPS_X + 4, FEET + 7, wall],
        ] as const,
    ),
    [LANDING.x1 + 1, BAR + 2, NORTH + 1],
    [LANDING.x1, BAR - 1, NORTH + 1],
  ] as const)
    k.set(lamp, 'g');
  return k.done();
}

const wide = ({ from, to }: Floor): number => to[0] - from[0] + 1;

function barRoom(): StoryPlacement {
  const ground = floor(ROOM.from[0] - 1, OUTSIDE.to[0] + 1, WAY_NORTH, ROOM.to[1] + 1);
  const k = new HallPlan('bar-room', ground, { from: BAR - 2, to: BAR + 5 });
  for (const at of [ARM, ARM_END, CHAMBER]) k.shell(at, BAR, 3, 'S');
  k.shell(OUTSIDE, BAR).shell(ROOM, BAR, 4);
  for (const at of [ARM, ARM_END, CHAMBER, OUTSIDE]) k.room(at, BAR);
  k.room(ROOM, BAR, 4);
  k.markRoom('room', ROOM, BAR, 4).markRoom('outside', OUTSIDE, BAR);
  k.markRoom('chamber', floor(CHAMBER.from[0], CHAMBER.to[0], ARM.from[1], CHAMBER.to[1]), BAR);
  const way = floor(LANDING.x0, LANDING.x1, WAY_NORTH, WAY_NORTH);
  k.box([LANDING.x0 - 1, BAR, WAY_NORTH], [LANDING.x1 + 1, BAR + 3, WAY_NORTH], 'W').room(way, BAR);
  k.markRoom('way-in', way, BAR);

  // The bowl in the floor, as the others: it always burns.
  const fire: WorkCell = [ROOM.from[0] + Math.floor(wide(ROOM) / 2) - 1, BAR, GLASS_Z];
  k.box([fire[0] - 1, BAR - 1, GLASS_Z - 1], [fire[0] + 1, BAR - 1, GLASS_Z + 1], 'S');
  k.set([fire[0], BAR - 1, GLASS_Z], 'd')
    .set(fire, 'F')
    .mark('fire', fire);

  // The window. Under it the gap that was walled up from within, and the stone that came through it.
  k.box([GLASS_X, BAR, GLASS_Z - 2], [GLASS_X, BAR + 3, GLASS_Z + 2], 'W');
  k.box([GLASS_X, BAR + 1, GLASS_Z - 1], [GLASS_X, BAR + 2, GLASS_Z + 1], 'G');
  // Keepers' lamps over it and over both levers, to read by; a little of their light falls into the chamber.
  for (const dz of [-4, -3, 0, 3, 4]) k.set([GLASS_X, BAR + 3, GLASS_Z + dz], 'O');
  k.mark('window', [GLASS_X, BAR + 1, GLASS_Z - 1], [GLASS_X, BAR + 2, GLASS_Z + 1]);
  k.box([GLASS_X, BAR, GLASS_Z - 1], [GLASS_X, BAR, GLASS_Z + 1], 'S');
  const words: WorkCell = [GLASS_X - 1, BAR, GLASS_Z];
  k.set(words, 'I').mark('words', words);
  const lever = (name: string, side: -1 | 1, sign: string): void => {
    const at: WorkCell = [GLASS_X, BAR + 1, GLASS_Z + 3 * side];
    const beside: WorkCell = [GLASS_X, BAR + 1, GLASS_Z + 4 * side];
    k.set(at, 'k').mark(`${name}-lever`, at).set(beside, sign).mark(`${name}-words`, beside);
  };
  lever('left', -1, 'I');
  lever('right', 1, 'L');

  // The last door, shut; within, two bars across it between their posts.
  const { x0, x1, z } = LAST;
  k.box([x0 - 1, BAR, z], [x1 + 1, BAR + 3, z], 'W').box([x0, BAR, z], [x1, BAR + 2, z], 'w');
  k.mark('last-door', [x0, BAR, z], [x1, BAR + 2, z]);
  for (const x of [x0 - 1, x1 + 1]) k.box([x, BAR, z - 1], [x, BAR + 2, z - 1], 'W');
  for (const y of [BAR, BAR + 2]) k.box([x0, y, z - 1], [x1, y, z - 1], 'i');
  k.mark('bars', [x0, BAR, z - 1], [x1, BAR + 2, z - 1]);
  // The way out to the crown, behind one stone until the choice is made.
  const [w0, w1] = CROWN_WAY_X;
  k.box([w0 - 1, BAR, ROOM.to[1] + 1], [w1 + 1, BAR + 3, ROOM.to[1] + 1], 'W');
  k.box([w0, BAR, ROOM.to[1] + 1], [w1, BAR + 2, ROOM.to[1] + 1], 'w');
  k.mark('crown-door', [w0, BAR, ROOM.to[1] + 1], [w1, BAR + 2, ROOM.to[1] + 1]);
  // What Merrin left: a pack, a bed of tuft, a ring of stones round cold ashes.
  k.set(PACK, 'C').mark('pack', PACK);
  k.box([CHAMBER.to[0], BAR, GLASS_Z], [CHAMBER.to[0], BAR, GLASS_Z + 1], 't');
  k.box([GLASS_X + 3, BAR - 1, GLASS_Z - 1], [GLASS_X + 5, BAR - 1, GLASS_Z + 1], 's');
  k.set([GLASS_X + 4, BAR - 1, GLASS_Z], 'c');

  const [west, south] = [ROOM.from[0] - 1, ROOM.to[1] + 1];
  for (const lamp of [
    [west, BAR + 2, -63],
    [west, BAR + 2, -55],
    [ROOM.from[0] + 2, BAR + 2, WAY_NORTH],
    [ROOM.to[0] - 2, BAR + 2, WAY_NORTH],
    [ROOM.to[0] - 5, BAR + 2, south],
  ] as const)
    k.set(lamp, 'g');
  // Brighter ones where nothing may stay unseen (B8): far from the window, and opposite the last door.
  k.set([ROOM.from[0] + 3, BAR + 2, south], 'O').set([OUTSIDE.to[0] - 2, BAR + 1, south], 'O');
  return k.done();
}

export const barPlacements = (): readonly StoryPlacement[] => [barWay(), barRoom()];

/**
 * The keepers' lamp over the window and the two nearest to it go out with the chamber (B6b): stone right
 * behind lit glass is brown, and the window is to be black. The outer two leave light on both levers.
 */
export const WINDOW_LAMPS: readonly { readonly from: WorkCell; readonly to: WorkCell }[] = [
  [-3, -3],
  [0, 0],
  [3, 3],
].map(([a, b]) => ({ from: [GLASS_X, BAR + 3, GLASS_Z + a], to: [GLASS_X, BAR + 3, GLASS_Z + b] }));

/**
 * What fills the chamber behind the bars when its roof comes down (B6b): on its own side of them. Five
 * boxes, because no block may appear in place of a chest: Merrin's pack stays where it is, in the stone.
 */
export function chamberFill(): readonly CellBox[] {
  const [x0, x1] = [CHAMBER.from[0], CHAMBER.to[0]];
  const [z0, z1] = [ARM.from[1], CHAMBER.to[1] - 1];
  const [px, py, pz] = PACK;
  return [
    { from: [x0, py + 1, z0], to: [x1, BAR + 2, z1] },
    { from: [x0, py, z0], to: [x1, py, pz - 1] },
    { from: [x0, py, pz + 1], to: [x1, py, z1] },
    { from: [x0, py, pz], to: [px - 1, py, pz] },
    { from: [px + 1, py, pz], to: [x1, py, pz] },
  ];
}

/** What shows on the map as one outline; the chamber is none of it. */
export const BAR_AREA = 'bar-room';
const BAR_IN = 'bar-in';
export const BAR_AREAS: readonly StoryArea[] = [
  {
    id: BAR_AREA,
    boxes: [
      'hall-2.behind',
      ...['north', 'passage', 'stair', 'landing', 'doorway'].map((name) => `bar-way.${name}`),
      ...['way-in', 'room', 'outside'].map((name) => `bar-room.${name}`),
    ].map((marker) => ({ marker })),
  },
  { id: BAR_IN, boxes: [{ marker: 'bar-room.room' }], secret: true },
];

export const BAR_TRIGGERS: readonly Trigger[] = [
  { id: 'bar-seen', when: { inArea: BAR_IN }, set: [BAR_SEEN], once: true },
];
