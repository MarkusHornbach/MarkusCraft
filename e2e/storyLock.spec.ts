// Story 3 A1 (AC1.7): the test story `kit-lock`: a shut door says why, the key in the bag opens it; in both languages.
import { NOTICE_QUEUE_MIN_MS } from '../src/game/config';
import { Item } from '../src/items/items';
import { KIT_LOCK } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import {
  clickCenter,
  getBlock,
  getState,
  inventory,
  setPlayer,
  step,
  submit,
  whenIdle,
} from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt, toolsCell } from './toolsYard';

const at = (name: string): At => toolsCell(name, KIT_LOCK);
const [LOCK, DOOR, SHUT, STORE, STAND] = ['lock', 'door', 'shut', 'store', 'stand'].map(at);
const HINT = '.hud .crosshair-hint';
const NOTICE = '.pickup-notice';
/** A slot of the bag, not of the bar. */
const BAG_SLOT = 20;

const LANGUAGES = [
  {
    name: 'English',
    query: '',
    empty: 'The keyhole is empty. The key lies in the chest.',
    shut: 'This door has no keyhole. Try the other one.',
    open: 'This door stays shut. The other one is open.',
    unlock: 'Right click: Unlock',
  },
  {
    name: 'German',
    query: '&lang=de&help=de',
    empty: 'Das Schlüsselloch ist leer. Der Schlüssel liegt in der Truhe.',
    shut: 'Diese Tür hat kein Schlüsselloch. Versuch es bei der anderen.',
    open: 'Diese Tür bleibt zu. Die andere ist offen.',
    unlock: 'Rechtsklick: Aufschließen',
  },
];

for (const text of LANGUAGES) {
  test(`Story 3 A1 AC1.7: a shut door answers, the key in the bag opens it (${text.name})`, async ({
    page,
  }) => {
    await page.goto(`/?test=1&lab=story-lock${text.query}`);
    await untilReady(page);
    await whenIdle(page);
    await step(page, 2);
    const stand = async ([x, y, z]: At): Promise<void> => {
      await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
      await whenIdle(page);
    };
    const use = async (cell: At): Promise<void> => {
      await lookAt(page, cell);
      await clickCenter(page, 'right');
      await step(page, 2);
    };

    /** A notice waits until the one before it was there long enough to read. */
    const heard = async (words: string): Promise<void> => {
      await step(page, Math.ceil((NOTICE_QUEUE_MIN_MS * 60) / 1000) + 2);
      await expect(page.locator(NOTICE)).toHaveText(words);
    };

    // Without the key: no hint, and the door says what is missing.
    await stand(STAND);
    await lookAt(page, LOCK);
    await step(page, 1);
    await expect(page.locator(HINT)).toBeHidden();
    await use(LOCK);
    await heard(text.empty);
    expect(await getBlock(page, ...DOOR)).toBe(Block.WARDSTONE_BRICKS);
    await stand([SHUT[0], STAND[1], STAND[2]]);
    await use(SHUT);
    await heard(text.shut);

    // The key goes into the bag; the hand holds something else.
    await stand([STORE[0], STAND[1], STORE[2] - 1]);
    const [x, y, z] = STORE;
    expect(await submit(page, { kind: 'takeAll', x, y, z })).toBe(true);
    const from = (await inventory(page)).findIndex((s) => s?.item === Item.TOR_KEY);
    expect(await submit(page, { kind: 'moveStack', from, to: BAG_SLOT })).toBe(true);
    expect((await inventory(page))[BAG_SLOT]?.item).toBe(Item.TOR_KEY);

    await stand(STAND);
    await lookAt(page, LOCK);
    await step(page, 1);
    await expect(page.locator(HINT)).toHaveText(text.unlock);
    await use(LOCK);
    expect(await getBlock(page, ...DOOR)).toBe(Block.AIR);
    expect((await getState(page)).flags).toContain('door.open');
    expect((await inventory(page)).some((s) => s?.item === Item.TOR_KEY)).toBe(false);
    await step(page, 1);
    await expect(page.locator(HINT)).toBeHidden();

    // The other door knows it.
    await stand([SHUT[0], STAND[1], STAND[2]]);
    await use(SHUT);
    await heard(text.open);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}
