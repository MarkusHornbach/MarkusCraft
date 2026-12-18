// Polish 4b AC7.1: reading the start sign of story-2 again gives tiered hints for the first open task.
import { expect, test } from './fixtures';
import { getState, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { layoutOf } from '../src/story/baseLayout';
import { HINT_LINE, HINT_TEXTS, wrapLines } from '../src/story/story2/hints';
import { STORY_2 } from '../src/story/story2/story2';

const ledger = layoutOf(STORY_2).markers.get('hold.ledger');
if (!ledger) throw new Error('no ledger');
const CELL = { x: ledger.from[0], y: ledger.from[1], z: ledger.from[2] };

test('story-2 start sign: today with a hint line, then three levels, then the precise one again', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/?test=1&lab=story2-a');
  await untilReady(page);
  await whenIdle(page);

  const read = async (): Promise<readonly string[]> => {
    expect(await submit(page, { kind: 'read', ...CELL })).toBe(true);
    await step(page, 2);
    const sign = (await getState(page)).ui.sign;
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
    return sign?.lines ?? [];
  };

  // The first read finishes "Read the warden's ledger" and shows today's text.
  expect((await read()).at(-1)).toBe(HINT_LINE);
  expect((await getState(page)).progress?.done).toContain(1000);
  // The first open task is now task 1001: its first read is today's text, then its levels.
  const levels = HINT_TEXTS[1001];
  expect((await read()).at(-1)).toBe(HINT_LINE);
  expect(await read()).toEqual(wrapLines(levels[0]));
  expect(await read()).toEqual(wrapLines(levels[1]));
  expect(await read()).toEqual(wrapLines(levels[2]));
  expect(await read()).toEqual(wrapLines(levels[2]));
});
