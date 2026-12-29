// The Dusk Door (B5b): the end of the Quiet Hall, the glazed shaft over it with its slide and lever, and who opens it: only the dark, for somebody near.
import { Block } from '../../../world/blocks';
import type { StoryAppearing } from '../../appearing';
import type { Condition } from '../../conditions';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { StoryLever } from '../../levers';
import type { StoryLock } from '../../locks';
import type { Trigger } from '../../triggers';
import type { WorkCell } from '../plan';
import { FEET, HallPlan, LAST_Z, ROOF, WEST, floor } from './hallPlan';
import type { Half2Values } from './values';
import { DOOR_ANSWERS, DOOR_NOTICES } from './voicesDoor';

type DoorValues = Half2Values['door'];

/** The middle of the last stretch's northern leg, the door in its end. */
export const STRETCH_X = WEST - 5;
const [X0, X1] = [STRETCH_X - 1, STRETCH_X + 1];
/** Its steps from the last cup's place on the way; past 12 no light of the cup may reach the door. */
const CUP_STEPS = { least: 9, most: 12 } as const;

/** The row of the door: the last step before it is `lastCup` steps from the last cup. */
export function doorRow({ lastCup }: DoorValues): number {
  if (lastCup < CUP_STEPS.least || lastCup > CUP_STEPS.most)
    throw new Error(`a door ${lastCup} steps behind the last cup has no room in the Hall`);
  return LAST_Z - (lastCup - (WEST - STRETCH_X)) - 1;
}

/** Beside the last cup, in the lane's south wall. */
const LEVER: WorkCell = [WEST - 1, FEET + 1, LAST_Z + 2];
/** The land's own height over the door. */
const LAND = 54;
/** Where the Hall's second half ends in the north: the passage goes on in the Bar Room's template. */
export const WAY_NORTH = -66;

/** The marker of the door itself; its slide in the roof before it. */
export const DUSK_DOOR = 'hall-2.door';
export const DUSK_SLIDE = 'hall-2.slide';
const LIGHT = 'hall-2.light';

/** Into the second half's template: the door in a frame, the open slide, the first steps behind, the lever. */
export function drawDuskDoor(k: HallPlan, door: DoorValues): void {
  const z = doorRow(door);
  const behind = floor(X0, X1, WAY_NORTH, z - 1);
  const doorway = floor(X0, X1, z, z);
  k.shell(behind).room(behind).markRoom('behind', behind);
  k.box([X0 - 1, FEET, z], [X1 + 1, ROOF, z], 'W');
  k.box([X0, FEET, z], [X1, ROOF - 1, z], 'w').markRoom('door', doorway);
  k.markRoom('light', floor(X0, X1, z + 1, z + 1));
  k.box([X0, ROOF, z + 1], [X1, ROOF, z + 1], '.');
  k.mark('slide', [X0, ROOF, z + 1], [X1, ROOF, z + 1]);
  const slate: WorkCell = [X1 + 1, FEET + 1, z + 2];
  k.set(slate, 'L').mark('door-slate', slate);
  const plate: WorkCell = [LEVER[0], LEVER[1] - 1, LEVER[2]];
  k.set(LEVER, 'k').mark('eye-lever', LEVER).set(plate, 'I').mark('eye-plate', plate);
}

/** From the roof before the door up to the slope, a pane at each end: by day it lights the door. */
export function shaftPlacement(door: DoorValues): StoryPlacement {
  const z = doorRow(door) + 1;
  const k = new HallPlan('dusk-shaft', floor(X0 - 1, X1 + 1, z - 1, z + 1), {
    from: ROOF + 1,
    to: LAND + 3,
  });
  // No corner of its frame stands out of the slope.
  k.box([X0, ROOF + 1, z - 1], [X1, LAND, z + 1], 's');
  k.box([X0 - 1, ROOF + 1, z], [X1 + 1, LAND, z], 's');
  k.box([X0, ROOF + 1, z], [X1, LAND + 3, z], '.');
  for (const y of [ROOF + 1, LAND]) k.box([X0, y, z], [X1, y, z], 'G');
  k.mark('inside', [X0, ROOF + 2, z], [X1, LAND - 1, z]);
  k.mark('top', [X0, LAND, z], [X1, LAND, z]);
  return k.done();
}

const STRETCH = 'dusk-stretch';
const BEHIND = 'dusk-behind';
export const DOOR_AREAS: readonly StoryArea[] = [
  // With the doorway, so that nobody in it counts as gone.
  {
    id: STRETCH,
    boxes: ['hall-2.stretch', 'hall-2.before-door', DUSK_DOOR].map((marker) => ({ marker })),
    secret: true,
  },
  { id: BEHIND, boxes: [{ marker: 'hall-2.behind' }], secret: true },
];

/** The slide lies over the shaft: no day at the door. */
export const EYE_SHUT = 'dusk.eye-shut';
const OPEN = 'dusk.open';
/** Somebody went through: it stays open for good. */
export const DUSK_PASSED = 'dusk.passed';

const EYE_LEVER = 'hall-2.eye-lever';
export const DOOR_LEVERS: readonly StoryLever[] = [{ at: EYE_LEVER }];

export const DOOR_APPEARING: readonly StoryAppearing[] = [
  { id: 'dusk-slide', at: DUSK_SLIDE, block: Block.WARDSTONE_BRICKS, when: { flag: EYE_SHUT } },
  {
    id: 'dusk-door',
    at: DUSK_DOOR,
    block: Block.AIR,
    when: { any: [{ flag: OPEN }, { flag: DUSK_PASSED }] },
  },
];

/** A door without a key: used while it is shut it says why. */
export const DOOR_LOCKS: readonly StoryLock[] = [
  {
    id: 'dusk-door',
    at: DUSK_DOOR,
    answers: [
      { if: { lightAt: LIGHT, atLeast: 1 }, say: DOOR_ANSWERS.light },
      { say: DOOR_ANSWERS.shut },
    ],
  },
];

const NOT_PASSED: Condition = { not: { flag: DUSK_PASSED } };
/** The pattern of docs/story-kit.md, "A door that opens in the dark". */
export const DOOR_TRIGGERS: readonly Trigger[] = [
  {
    id: 'dusk-eye-shuts',
    when: { blockAt: EYE_LEVER, block: Block.LEVER_UP },
    set: [EYE_SHUT],
    say: DOOR_NOTICES.eyeShuts,
  },
  {
    id: 'dusk-eye-opens',
    when: { blockAt: EYE_LEVER, block: Block.LEVER_DOWN },
    clear: [EYE_SHUT],
    say: DOOR_NOTICES.eyeOpens,
  },
  { id: 'dusk-passed', when: { inArea: BEHIND }, set: [DUSK_PASSED], once: true },
  {
    id: 'dusk-opens',
    when: { all: [NOT_PASSED, { lightAt: LIGHT, atMost: 0 }, { anyIn: STRETCH }] },
    set: [OPEN],
    say: DOOR_NOTICES.opens,
  },
  {
    id: 'dusk-shuts',
    when: { all: [NOT_PASSED, { lightAt: LIGHT, atLeast: 1 }] },
    clear: [OPEN],
    say: DOOR_NOTICES.shuts,
  },
  {
    id: 'dusk-left',
    when: { all: [NOT_PASSED, { not: { anyIn: STRETCH } }] },
    clear: [OPEN],
  },
];
