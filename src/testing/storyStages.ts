// Test data: the moments of Story 3 that decide which camps and dark areas are there (second half, B0). Each package adds its own.
import { campBeatenFlag, MIDNIGHT_DONE_FLAG } from '../story/flags';
import { KEY_FOUND } from '../story/story3/eightStones';
import { GATE_COURT } from '../story/story3/half2/court';
import { HALL_IN } from '../story/story3/half2/hall';
import { END_OPEN, END_SEALED } from '../story/story3/half2/voicesEnd';
import { HOME_HAUNTED, HOME_SLEPT } from '../story/story3/night';
import { BOWL_FED } from '../story/story3/voicesHalf1';
import { CLEFT_CROSSED, YARD_OPEN } from '../story/story3/works';
import type { Stage } from './awakeCount';

export const STORY3_STAGES: readonly Stage[] = [
  { name: 'the shore', sets: [BOWL_FED] },
  { name: 'the yard won', sets: [campBeatenFlag('count-yard'), YARD_OPEN] },
  { name: 'the cleft crossed', sets: [CLEFT_CROSSED] },
  { name: 'the key', sets: [KEY_FOUND] },
  { name: 'the first evening', sets: [HOME_HAUNTED] },
  { name: 'after midnight', sets: [MIDNIGHT_DONE_FLAG] },
  { name: 'the morning', sets: [HOME_SLEPT] },
  { name: 'the court won', sets: [campBeatenFlag(GATE_COURT)] },
  { name: 'the first half of the Hall', sets: [HALL_IN[1]] },
  { name: 'one in each half', sets: [HALL_IN[2]] },
  { name: 'the second half', sets: [], clears: [HALL_IN[1]] },
  { name: 'the open valley', sets: [END_OPEN], clears: [HALL_IN[2]] },
  { name: 'open, the first half of the Hall', sets: [HALL_IN[1]] },
  { name: 'open, one in each half', sets: [HALL_IN[2]] },
  { name: 'open, the second half', sets: [], clears: [HALL_IN[1]] },
  { name: 'the sealed valley', sets: [END_SEALED], clears: [END_OPEN, HALL_IN[2]] },
];

/** Nobody has to beat these camps: they are counted as standing all the time. */
export const STORY3_LEFT_STANDING: readonly string[] = ['oak-yard', 'thorn-heart'].map(
  campBeatenFlag,
);
