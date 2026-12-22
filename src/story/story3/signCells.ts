// Where the slates and cut stones of the Old Works stand (Trial 1f), in work cells; the places draw them there.
import type { WorkCell } from './plan';
import { FEET_Y } from './plan';

/** Eye height: a sign in a wall or on a foot of stone. */
const EYE = FEET_Y + 1;

export const SIGN_CELLS = {
  // Before the gate: the slates in sight from the start, the stones beside what they speak of.
  'trial-slate': [-1, EYE, 2],
  'gate-slate': [0, EYE, -3],
  'gate-stone': [0, EYE, -5],
  'fire-stone': [-4, EYE, -7],
  // The inner side of a pillar: seen on the way through, or on the way back.
  'sketch-stone': [1, EYE, -2],
  'yard-slate': [19, EYE, 3],
  'well-stone': [5, EYE, 5],
  'walk-slate': [22, EYE, -2],
  'window-slate': [23, FEET_Y, 5],
  'stair-stone': [41, EYE, 0],
  'bunk-stone': [59, EYE, 22],
  'bunk-slate': [55, EYE, 22],
} as const satisfies Record<string, WorkCell>;

export type SignId = keyof typeof SIGN_CELLS;
