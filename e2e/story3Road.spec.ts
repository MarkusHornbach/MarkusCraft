// Story 3, second half, B3 AC3.6: six pieces of food in the chest at home join the bowls: the notice, the list with its three names, one journey; in both languages.
import { SIM_HZ } from '../src/game/config';
import { Item } from '../src/items/items';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { ROAD_OPENS, STOP_NAMES } from '../src/story/story3/half2/voicesRoad';
import { expect, test } from './fixtures';
import { clickCenter, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt } from './toolsYard';

function marker(name: string): At {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}
const FLOOR = marker('shore.floor');
/** The chest of the lab's house (`KEEPERS_HOUSE`). */
const CHEST: At = [FLOOR[0] + 1, FLOOR[1], FLOOR[2]];
const [HOME, DELVE] = [marker('shore.fire'), marker('delve-bowl.fire')];

for (const lang of ['en', 'de'] as const) {
  test(`B3 AC3.6: the stores at home open the road, a click leads to the wheel tower (${lang})`, async ({
    page,
  }) => {
    await page.goto(`/?test=1&lab=story-3-stores&lang=${lang}&help=${lang}`);
    await untilReady(page);
    await whenIdle(page);
    const store = async (slot: number, item: number): Promise<void> => {
      const [x, y, z] = CHEST;
      const action = { kind: 'quickMove', x, y, z, slot, fromChest: false, item } as const;
      expect(await submit(page, action)).toBe(true);
      await step(page, SIM_HZ / 2);
    };
    await store(3, Item.COOKED_MEAT);
    expect((await getState(page)).flags).not.toContain('home.stage-4');
    await store(4, Item.RAW_MEAT);
    expect((await getState(page)).flags).toContain('home.stage-4');
    // The lab's finished house has its own notices first; each has its time (simulation time).
    await expect(async () => {
      await step(page, SIM_HZ);
      await expect(page.locator('.pickup-notice')).toHaveText(ROAD_OPENS[lang], { timeout: 200 });
    }).toPass({ timeout: 40_000 });

    // Chapter 10 has its page once.
    const guide = page.locator('.guide-close');
    await guide.click();
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');

    const [x, y, z] = HOME;
    await setPlayer(page, { x: x + 0.5, y, z: z + 2.5, mode: 'walk' });
    await whenIdle(page);
    await lookAt(page, HOME);
    await clickCenter(page, 'right');
    await expect(page.locator('.road-name')).toHaveText([
      STOP_NAMES.shore[lang],
      STOP_NAMES.gate[lang],
      STOP_NAMES.delve[lang],
    ]);
    await page.locator('.road-stop[data-stop="delve"]').click();
    await whenIdle(page);
    await step(page, SIM_HZ / 2);
    const { player, respawn, ui } = await getState(page);
    expect(Math.hypot(player.x - DELVE[0] - 0.5, player.z - DELVE[2] - 0.5)).toBeLessThan(2);
    expect([respawn, ui.screen]).toEqual([[...DELVE], 'play']);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}
