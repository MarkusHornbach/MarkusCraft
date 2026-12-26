// Story 3 A3: the test story `kit-road`: a full chest opens the road and the hall, a journey moves the screen, the lever ends the road and the bowl says so; in both languages.
import { SIM_HZ } from '../src/game/config';
import { Item } from '../src/items/items';
import { KIT_ROAD } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt, toolsCell } from './toolsYard';

const at = (name: string): At => toolsCell(name, KIT_ROAD);
const [FIRE, BIN, DOOR, HALL, LEVER] = ['fire', 'bin', 'door', 'hall-fire', 'lever'].map(at);
const NOTICE = '.pickup-notice';

const LANGUAGES = [
  {
    name: 'English',
    query: '',
    ended: 'The fires no longer lead to each other. You still wake here.',
  },
  {
    name: 'German',
    query: '&lang=de&help=de',
    ended: 'Die Feuer führen nicht mehr zueinander. Aber du wachst hier noch auf.',
  },
];

for (const text of LANGUAGES) {
  test(`Story 3 A3: from fire to fire, until the lever ends it (${text.name})`, async ({
    page,
  }) => {
    await page.goto(`/?test=1&lab=story-road${text.query}`);
    await untilReady(page);
    await whenIdle(page);
    const use = ([x, y, z]: At) => ({ x, y, z });
    const flags = async (): Promise<readonly string[]> => (await getState(page)).flags;

    // Four pieces are too few, six open the hall.
    expect(await getBlock(page, ...DOOR)).toBe(Block.WARDSTONE_BRICKS);
    const store = { kind: 'quickMove', ...use(BIN), fromChest: false } as const;
    expect(await submit(page, { ...store, slot: 0, item: Item.COOKED_MEAT })).toBe(true);
    await step(page, SIM_HZ / 2);
    expect(await flags()).not.toContain('larder.full');
    expect(await submit(page, { ...store, slot: 1, item: Item.RAW_MEAT })).toBe(true);
    await step(page, SIM_HZ / 2);
    expect(await flags()).toContain('larder.full');
    expect(await getBlock(page, ...DOOR)).toBe(Block.AIR);

    // To the far bowl, whose land no screen had loaded, and back into the hall.
    const [x, y, z] = FIRE;
    await setPlayer(page, { x: x + 1.5, y, z: z + 0.5, mode: 'walk' });
    await whenIdle(page);
    expect(await submit(page, { kind: 'travel', x, y, z, to: 'hall' })).toBe('noStop');
    const { health } = await getState(page);
    expect(await submit(page, { kind: 'travel', x, y, z, to: 'far' })).toBe(true);
    await whenIdle(page);
    await step(page, SIM_HZ);
    const there = await getState(page);
    expect(there.player.x).toBeGreaterThan(x + 100);
    expect([there.player.onGround, there.health]).toEqual([true, health]);
    const far = { x: Math.floor(there.player.x), y: there.player.y, z: there.player.z + 0.5 };
    expect(await submit(page, { kind: 'travel', ...far, to: 'yard' })).toBe(true);
    await whenIdle(page);
    await step(page, SIM_HZ);
    const back = (await getState(page)).player;
    expect([Math.round(back.x - x), Math.round(back.y - y)]).toEqual([1, 0]);

    // The lever in the hall; then its bowl is a fire like any other, and says so.
    await setPlayer(page, { x: LEVER[0] - 1.5, y, z: LEVER[2] + 0.5, mode: 'walk' });
    await whenIdle(page);
    await lookAt(page, LEVER);
    await clickCenter(page, 'right');
    await step(page, SIM_HZ / 2);
    expect(await flags()).toContain('road-end.pulled');
    expect(await submit(page, { kind: 'travel', ...use(HALL), to: 'far' })).toBe('noRoad');
    await lookAt(page, HALL);
    await clickCenter(page, 'right');
    await step(page, 2);
    await expect(page.locator(NOTICE)).toHaveText(text.ended);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}
