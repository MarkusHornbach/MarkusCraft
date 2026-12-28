// Story 3, second half, B4 AC4.7: the Tor Gate on screen: the shut leaf says why, the grille lifts, the key opens it, the bowl below joins the road; in both languages.
import { NOTICE_QUEUE_MIN_MS, SIM_HZ } from '../src/game/config';
import { Item } from '../src/items/items';
import { layoutOf } from '../src/story/baseLayout';
import { GATE_COURT } from '../src/story/story3/half2/court';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { STOP_NAMES } from '../src/story/story3/half2/voicesRoad';
import { GATE_ANSWERS, GATE_OPEN, GRILLE_LIFTS } from '../src/story/story3/half2/voicesTor';
import type { UiText } from '../src/text/text';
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
import { type At, lookAt } from './toolsYard';

function marker(name: string): At {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}
const LOCK = marker('court.lock');
const LEAF = marker('court.leaf');
const FIRE = marker('fire-room.fire');
/** A block of the leaf at the height of the eyes. */
const SHUT: At = [LEAF[0], LEAF[1] + 1, LEAF[2] + 1];
/** A slot of the bag, not of the bar. */
const BAG_SLOT = 20;
const UNLOCK: UiText = { en: 'Right click: Unlock', de: 'Rechtsklick: Aufschließen' };

for (const lang of ['en', 'de'] as const) {
  test(`B4 AC4.7: the shut gate answers, the lock shows, the key opens it (${lang})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto(`/?test=1&lab=story-3-court&freeze=1&lang=${lang}&help=${lang}`);
    await untilReady(page);
    await whenIdle(page);
    await step(page, 2);
    const stand = async (x: number, y: number, z: number): Promise<void> => {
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
      await expect(async () => {
        await step(page, Math.ceil((NOTICE_QUEUE_MIN_MS * SIM_HZ) / 1000) + 2);
        await expect(page.locator('.pickup-notice')).toHaveText(words, { timeout: 200 });
      }).toPass({ timeout: 40_000 });
    };
    const flag = async (id: string): Promise<void> => {
      await page.evaluate(() => {
        window.__mc.devTools(true);
      });
      await page.locator(`.dev-flag[data-flag="${id}"]`).click();
      await page.evaluate(() => {
        window.__mc.devTools(false);
      });
      await step(page, 2);
      expect((await getState(page)).flags).toContain(id);
    };

    // While the court stands: iron over the keyhole, and the leaf says what is missing.
    await stand(LEAF[0] - 2, LEAF[1], SHUT[2]);
    expect(await getBlock(page, ...LOCK)).toBe(Block.IRON_BLOCK);
    await use(SHUT);
    await heard(GATE_ANSWERS.shut[lang]);

    // The court is won (the bot fights it in `courtWalk.slow.test.ts`): the lock lies free.
    await flag(`camp.${GATE_COURT}.beaten`);
    await heard(GRILLE_LIFTS[lang]);
    expect(await getBlock(page, ...LOCK)).toBe(Block.KEYHOLE);
    await use(SHUT);
    await heard(GATE_ANSWERS.beaten[lang]);

    // The key lies deep in the bag, not in the hand.
    const key = async (): Promise<number> =>
      (await inventory(page)).findIndex((s) => s?.item === Item.TOR_KEY);
    expect(await submit(page, { kind: 'moveStack', from: await key(), to: BAG_SLOT })).toBe(true);
    await stand(LEAF[0] - 2, LEAF[1], LOCK[2]);
    await lookAt(page, LOCK);
    await step(page, 1);
    await expect(page.locator('.hud .crosshair-hint')).toHaveText(UNLOCK[lang]);
    await use(LOCK);
    expect((await getState(page)).flags).toContain(GATE_OPEN);
    expect(await getBlock(page, ...SHUT)).toBe(Block.AIR);
    expect(await key()).toBe(-1);

    // Down the stair to the room, whose bowl joins the road.
    await stand(FIRE[0], FIRE[1], FIRE[2] + 2);
    await use(FIRE);
    await expect(page.locator('.road-name')).toContainText([STOP_NAMES.tor[lang]]);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}
