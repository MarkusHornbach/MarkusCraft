// Story 3 A2 (AC2.8): the test story `kit-dusk`: the door answers in the light, opens in the dark and shuts when the torch is back; in both languages.
import { SIM_HZ } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_DUSK } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt } from './toolsYard';

const at = (name: string): At => {
  const m = layoutOf(KIT_DUSK).markers.get(`dusk.${name}`);
  if (!m) throw new Error(name);
  return m.from;
};
const [DOOR, LIGHT, CUP, LEVER] = ['door', 'light', 'cup-3', 'lever'].map(at);
const NOTICE = '.pickup-notice';
/** The torches of the scenario in the bar, counted from 0. */
const TORCH_SLOT = 1;

const LANGUAGES = [
  {
    name: 'English',
    query: '',
    light: 'Light falls on this door.',
    slide: 'Above you, something slides shut.',
    opens: 'Stone moves. The door is open.',
    shuts: 'Stone moves. The door is shut again.',
  },
  {
    name: 'German',
    query: '&lang=de&help=de',
    light: 'Auf diese Tür fällt Licht.',
    slide: 'Über dir schiebt sich etwas zu.',
    opens: 'Stein bewegt sich. Die Tür ist offen.',
    shuts: 'Stein bewegt sich. Die Tür ist wieder zu.',
  },
];

for (const text of LANGUAGES) {
  test(`Story 3 A2 AC2.8: the door in the dark answers, opens and shuts (${text.name})`, async ({
    page,
  }) => {
    await page.goto(`/?test=1&lab=story-dusk${text.query}`);
    await untilReady(page);
    await whenIdle(page);
    const stand = async ([x, y, z]: At, dz = 0): Promise<void> => {
      await setPlayer(page, { x: x + 0.5, y, z: z + 0.5 + dz, mode: 'walk' });
      await whenIdle(page);
      await step(page, 1);
    };
    /** Notices come one after the other, each for as long as it takes to read. */
    const heard = async (words: string): Promise<void> => {
      for (let i = 0; i < 30; i++) {
        if ((await page.locator(NOTICE).textContent()) === words) return;
        await step(page, 10);
      }
      await expect(page.locator(NOTICE)).toHaveText(words);
    };
    const door = (): Promise<number> => getBlock(page, ...DOOR);
    const [x, y, z] = CUP;

    // In the light of the last cup: the door is shut and says why.
    await stand(LIGHT);
    expect(await door()).toBe(Block.WARDSTONE_BRICKS);
    await lookAt(page, DOOR);
    await clickCenter(page, 'right');
    await step(page, 2);
    await heard(text.light);

    // The slide shuts the day out, the torch comes out of the cup: dark, but nobody is there.
    await stand(CUP, -2);
    await lookAt(page, LEVER);
    await clickCenter(page, 'right');
    await step(page, 2);
    expect(await getBlock(page, ...LEVER)).toBe(Block.LEVER_UP);
    await heard(text.slide);
    expect(await submit(page, { kind: 'startBreak', x, y, z })).toBe(true);
    await step(page, SIM_HZ);
    expect(await submit(page, { kind: 'break', x, y, z })).toBe(true);
    await step(page, SIM_HZ / 2);
    expect(await door()).toBe(Block.WARDSTONE_BRICKS);

    await stand(LIGHT);
    await step(page, SIM_HZ / 2);
    expect(await door()).toBe(Block.AIR);
    await heard(text.opens);

    // Back at the cup the door is shut again behind nobody; with the torch in it, it stays so.
    await stand(CUP, -2);
    expect(await submit(page, { kind: 'place', x, y, z, slot: TORCH_SLOT })).toBe(true);
    await stand(LIGHT);
    await step(page, SIM_HZ / 2);
    expect(await door()).toBe(Block.WARDSTONE_BRICKS);

    // Dark once more, and the torch comes back while somebody waits before the open door.
    await page.evaluate(([a, b, c]) => window.__mc.setBlock(a, b, c, 0), [...CUP]);
    await step(page, SIM_HZ / 2);
    expect(await door()).toBe(Block.AIR);
    await page.evaluate(
      ([a, b, c, id]) => window.__mc.setBlock(a, b, c, id),
      [...CUP, Block.TORCH],
    );
    await step(page, SIM_HZ / 2);
    expect(await door()).toBe(Block.WARDSTONE_BRICKS);
    await heard(text.shuts);
    expect((await getState(page)).flags).not.toContain('door.passed');
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}

test('Story 3 A2 AC2.8: lighting the next cup puts the last one out', async ({ page }) => {
  await page.goto('/?test=1&lab=story-flame');
  await untilReady(page);
  await whenIdle(page);
  const [first, second] = ['cup-1', 'cup-2'].map(at);
  expect(await getBlock(page, ...first)).toBe(Block.TORCH);
  await setPlayer(page, { x: second[0] - 1.5, y: second[1], z: second[2] + 0.5, mode: 'walk' });
  await whenIdle(page);
  // Onto the floor of the cup, with the torches in the hand.
  await lookAt(page, [second[0], second[1] - 1, second[2]]);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, ...second)).toBe(Block.TORCH);
  expect(await getBlock(page, ...first)).toBe(Block.AIR);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
