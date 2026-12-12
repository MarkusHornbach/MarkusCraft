// Neutral test stories of the story kit (Kit 1): data only, no story content. Frozen once pinned.
import { Block } from '../world/blocks';
import type { Story } from './story';

const FLAT_FEW = { terrain: 'flat', trees: 'few' } as const;

/**
 * Kit 1a's test story: two areas east of the start, four `flag` tasks whose triggers use
 * `inArea`, `hasItem`, `time`, `taskDone` and `any` (the bot's sub-goals, AC1.14). The start
 * is generator 2's spawn of seed 1337 (flat, few trees), a standing cell on the base terrain.
 */
export const KIT_FLAGS: Story = {
  id: 'kit-flags',
  name: 'Test story: flags',
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  areas: [
    { id: 'area-a', boxes: [{ from: [6, 50, -2], to: [9, 70, 2] }] },
    { id: 'area-b', boxes: [{ from: [18, 50, 6], to: [21, 75, 9] }] },
  ],
  triggers: [
    { id: 'enter-a', when: { inArea: 'area-a' }, set: ['a.entered'] },
    { id: 'got-log', when: { hasItem: Block.LOG }, set: ['has.log'], once: true },
    {
      id: 'evening',
      when: { all: [{ flag: 'a.entered' }, { time: [0.45, 0.6] }] },
      set: ['evening.seen'],
    },
    {
      id: 'reach-b',
      when: {
        all: [{ taskDone: 1002 }, { any: [{ inArea: 'area-b' }, { hasItem: Block.PLANKS }] }],
      },
      set: ['b.done'],
    },
  ],
  book: {
    chapters: [{ id: 1000, title: 'Test chapter: flags' }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: 'Test task: enter area A',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'a.entered',
      },
      {
        id: 1001,
        chapter: 1000,
        label: 'Test task: get a log',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'has.log',
      },
      {
        id: 1002,
        chapter: 1000,
        label: 'Test task: wait for evening',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'evening.seen',
      },
      {
        id: 1003,
        chapter: 1000,
        label: 'Test task: reach area B',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'b.done',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Kit 1a's version test story (AC1.10): version 3, worlds below version 2 must restart.
 * One area and one task; the same base as `kit-flags`.
 */
export const KIT_VERSIONS: Story = {
  id: 'kit-versions',
  name: 'Test story: versions',
  version: 3,
  resetBelow: 2,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  areas: [{ id: 'area-a', boxes: [{ from: [6, 50, -2], to: [9, 70, 2] }] }],
  triggers: [{ id: 'enter-a', when: { inArea: 'area-a' }, set: ['a.entered'] }],
  book: {
    chapters: [{ id: 1000, title: 'Test chapter: versions' }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: 'Test task: enter area A',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'a.entered',
      },
    ],
  },
  recipes: 'all',
};

/** Every test story, in menu order. */
export const TEST_STORIES: readonly Story[] = [KIT_FLAGS, KIT_VERSIONS];
