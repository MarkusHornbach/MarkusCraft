// Story 3, second half, B6b (AC6b.7): `story-3-full` whole, from the first log to each of its two endings, alone and as two.
import { beforeAll, describe, expect, it } from 'vitest';
import { openChapter } from '../../../progress/progress';
import type { SealedWalker } from '../../../testing/sealedRun';
import {
  type AtFireRoom,
  aloneToEnding,
  aloneToFireRoom,
  pairToEnding,
  pairToFireRoom,
} from '../../../testing/wholeRun';
import { storyTables } from '../../story';
import type { Side } from './choice';
import { STORY_3_FULL } from './full';
import { END_OPEN, END_SEALED } from './voicesEnd';

const SEED = 1346;
const TIMEOUT_MS = 240_000;
const tables = storyTables(STORY_3_FULL);
const ENDS = { right: END_OPEN, left: END_SEALED } as const;

/** The whole book is done, by this lever and not by the other. */
function checkEnd({ bot, lowest }: SealedWalker, side: Side): void {
  const { flags, progress } = bot.session;
  expect(Object.values(ENDS).filter((flag) => flags.has(flag))).toEqual([ENDS[side]]);
  expect(openChapter(progress, tables)).toBeNull();
  expect([...progress.done].sort()).toEqual(tables.tasks.map((t) => t.id).sort());
  expect(lowest).toBeGreaterThan(0);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('alone, from the first log', () => {
  let played: AtFireRoom;
  beforeAll(() => {
    played = aloneToFireRoom(SEED);
  }, TIMEOUT_MS);

  it.each(['right', 'left'] as const)(
    'to the ending of the %s lever',
    (side) => {
      expect(played.run.completed).toBe(true);
      checkEnd(aloneToEnding(played, side), side);
    },
    TIMEOUT_MS,
  );
});

describe('as two, from the first log', () => {
  let played: AtFireRoom;
  beforeAll(async () => {
    played = await pairToFireRoom(SEED);
  }, TIMEOUT_MS);

  it.each(['right', 'left'] as const)(
    'to the ending of the %s lever',
    async (side) => {
      expect(played.run.completed).toBe(true);
      const { runner, guest } = await pairToEnding(played, side);
      checkEnd(runner, side);
      expect([guest.ends, guest.deaths]).toEqual([[], []]);
      expect(guest.client.flags.has(ENDS[side])).toBe(true);
    },
    TIMEOUT_MS,
  );
});
