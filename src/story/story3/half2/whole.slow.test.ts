// Story 3, second half, B6b (AC6b.7): `story-3` whole, from the first log to each of its two endings, alone and as two; and from the saved end of the first half (B10, AC10.5).
import { beforeAll, describe, expect, it } from 'vitest';
import { openChapter } from '../../../progress/progress';
import type { SealedWalker } from '../../../testing/sealedRun';
import {
  type AtFireRoom,
  aloneToEnding,
  aloneToFireRoom,
  pairToEnding,
  pairToFireRoom,
  savedToFireRoom,
} from '../../../testing/wholeRun';
import { savedToMorning } from '../../../testing/savedKeeper';
import { decoded } from '../../../testing/openOld';
import { OLD } from '../../../testing/savedWorlds';
import { storyTables } from '../../story';
import { CHAPTER_2 } from './book';
import type { Side } from './choice';
import { STORY_3 } from '../story3';
import { END_OPEN, END_SEALED } from './voicesEnd';

const SEED = 1346;
const TIMEOUT_MS = 240_000;
const tables = storyTables(STORY_3);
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

describe('AC10.5: on from a world the first half has saved', () => {
  let played: AtFireRoom;
  beforeAll(() => {
    played = savedToFireRoom(OLD.finished, SEED);
  }, TIMEOUT_MS);

  it('through the wheel tower, home for the stores and through the Tor Gate', () => {
    expect(played.run.reason).toBeNull();
    // What it had left out of the first half it may look at on the way.
    const sections = new Set(played.run.sections.map((s) => s.section));
    expect([...sections].filter((n) => n >= 10)).toEqual([10, 11, 12]);
    const { done } = decoded(OLD.finished).meta.progress;
    expect(played.progress.done.slice(0, done.length)).toEqual(done);
  });

  it.each(['right', 'left'] as const)(
    'to the ending of the %s lever',
    (side) => {
      checkEnd(aloneToEnding(played, side), side);
    },
    TIMEOUT_MS,
  );
});

describe('AC10.3: on from a world saved in the middle of chapter 4', () => {
  it(
    'house, levers, key and the night are played, and in the morning chapter 8 opens',
    () => {
      const player = savedToMorning(OLD.chapter4, 1);
      player.checkEnd();
      expect(openChapter(player.bot.session.progress, tables)?.id).toBe(CHAPTER_2.iron);
    },
    TIMEOUT_MS,
  );
});
