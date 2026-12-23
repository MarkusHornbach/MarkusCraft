// Language 1a: splitting stacks by touch (AC1.5) and the layout at 640 × 360 (AC1.6): chest
// screen, inventory and picker without scrolling, every button at least 36 px high, also with
// the German words of the next part put in.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { storeSettings, untilReady } from './labHelpers';
import {
  STONE,
  chestSel,
  inChest,
  invSel,
  mine,
  mineSel,
  openSplitLab,
  openTheChest,
  ui,
} from './splitHelpers';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

const VIEW = { width: 640, height: 360 };
test.use(TOUCH_DEVICE);

/** The screen fits the view: nothing to scroll, no button out of it, low, or cut. */
async function expectFits(page: Page, screen: string): Promise<void> {
  const found = await page.evaluate((sel) => {
    const root = document.querySelector<HTMLElement>(sel);
    if (!root) return { problems: ['no screen'], buttons: 0 };
    const problems: string[] = [];
    if (root.scrollHeight > root.clientHeight) problems.push('scrolls down');
    if (root.scrollWidth > root.clientWidth) problems.push('scrolls sideways');
    const buttons = [...root.querySelectorAll('button')].filter((b) => b.offsetWidth > 0);
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      const name = `${b.className}: ${b.textContent}`;
      if (r.height < 36) problems.push(`${name} is ${r.height} px high`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) {
        problems.push(`${name} is outside`);
      }
      // One line of text, inside the button.
      const range = document.createRange();
      range.selectNodeContents(b);
      const text = range.getBoundingClientRect();
      if (b.classList.contains('menu-button')) {
        if (text.width > r.width) problems.push(`${name} is cut`);
        if (range.getClientRects().length > 1 && text.height > 30) problems.push(`${name} wraps`);
      }
    }
    return { problems, buttons: buttons.length };
  }, screen);
  expect(found.problems).toEqual([]);
  expect(found.buttons).toBeGreaterThan(5);
}

async function put(page: Page, words: Record<string, string>): Promise<void> {
  await page.evaluate((all) => {
    for (const [sel, text] of Object.entries(all)) {
      const node = document.querySelector(sel);
      if (!node) throw new Error(sel);
      node.textContent = text;
    }
  }, words);
}

test('Language 1a AC1.5: touch: out of the chest, back, inside the inventory, into the bin', async ({
  page,
}) => {
  await openSplitLab(page, '&touch=1');
  await openTheChest(page);
  await page.locator(chestSel(0)).tap();
  await page.locator('.chest-split').tap();
  await page.locator('.split-less').tap();
  await expect(page.locator('.split-count')).toHaveText('49 of 99');
  await page.locator('.split-choose').tap();
  await page.locator(mineSel(34)).tap();
  expect(await mine(page, 34)).toEqual({ item: STONE, count: 49 });
  await page.locator(mineSel(34)).tap();
  await page.locator('.chest-split').tap();
  await page.locator('.split-one').tap();
  await page.locator('.split-choose').tap();
  await page.locator(chestSel(9)).tap();
  expect(await inChest(page, 9)).toEqual({ item: STONE, count: 1 });
  await page.locator('.chest-close').tap();

  await page.locator('.touch-bag').tap();
  await page.locator(invSel(34)).tap();
  await page.locator('.inv-split').tap();
  await page.locator('.split-choose').tap();
  await page.locator(invSel(35)).tap();
  expect(await mine(page, 35)).toEqual({ item: STONE, count: 24 });
  await page.locator(invSel(35)).tap();
  await page.locator('.inv-split').tap();
  await page.locator('.split-all').tap();
  await page.locator('.split-choose').tap();
  await page.locator('.inv-bin').tap();
  await expect(page.locator('.trash-question')).toHaveText('Throw away 24 Stone?');
  await page.locator('.trash-confirm').tap();
  expect(await mine(page, 35)).toBeNull();
  expect((await ui(page)).screen).toBe('inventory');
});

test('Language 1a: matches the split references: the picker and the waiting amount', async ({
  page,
}) => {
  await openSplitLab(page, '&touch=1');
  await openTheChest(page);
  await page.locator(chestSel(0)).tap();
  await page.locator('.chest-split').tap();
  await expect(page).toHaveScreenshot('split-picker-touch.png');
  await page.locator('.split-choose').tap();
  await expect(page).toHaveScreenshot('split-chest-touch.png');
  await page.locator('.chest-close').tap();
  await page.locator('.touch-bag').tap();
  await expect(page).toHaveScreenshot('split-inventory-touch.png');
});

test('Language 1a AC1.6: chest screen, inventory and picker fit 640 × 360, in German too', async ({
  page,
}) => {
  // The test view is always 960 × 540, so this opens the lab world as a device does.
  await page.setViewportSize(VIEW);
  await storeSettings(page);
  await withoutFullscreen(page);
  await page.goto('/?lab=split');
  await untilReady(page);
  await page.getByRole('button', { name: 'Tap to play' }).tap();
  await page.waitForFunction(() => window.__mc.getState().player.onGround);
  await expect(async () => {
    await openTheChest(page);
  }).toPass({ timeout: 15_000 });
  await expectFits(page, '.chest-screen');
  await page.locator(chestSel(0)).tap();
  await page.locator('.chest-split').tap();
  await expectFits(page, '.split-screen');
  await put(page, {
    '.split-half': 'Hälfte',
    '.split-all': 'Alle',
    '.split-choose': 'Platz wählen',
    '.split-back': 'Zurück',
    '.split-title': 'Wachsteinziegel',
    '.split-count': '50 von 99',
  });
  await expectFits(page, '.split-screen');
  await page.locator('.split-choose').tap();
  await put(page, {
    '.chest-title': 'Truhe',
    '.chest-split': 'Teilen',
    '.chest-take-all': 'Alles nehmen',
    '.chest-close': 'Schließen',
  });
  await expectFits(page, '.chest-screen');
  // The tracked task keeps room beside three German buttons.
  const quest = await page.locator('.chest-quest').boundingBox();
  expect(quest?.width ?? 0).toBeGreaterThan(80);
  await page.screenshot({ path: test.info().outputPath('chest-640.png') });
  await page.locator('.chest-close').tap();

  await page.locator('.touch-bag').tap();
  await expectFits(page, '.inventory-screen');
  await put(page, { '.inv-split': 'Teilen', '.inventory-close': 'Schließen' });
  await expectFits(page, '.inventory-screen');
  await page.screenshot({ path: test.info().outputPath('inventory-640.png') });
});
