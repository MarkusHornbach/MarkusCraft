// Language 1b: the game in German: the choice, what every screen shows, and the layout.
import type { Page } from '@playwright/test';
import { LOOKS } from '../src/player/looks';
import { STORY_2 } from '../src/story/story2/story2';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { expect, test } from './fixtures';
import { createWorld, getState, openGame, openMenu, pauseWithMouse, submit } from './game';
import { expectFits, expectRowsFit, expectStoryFits, visibleTexts } from './german';
import {
  type Lang,
  type Visit,
  walkBook,
  walkMenus,
  walkPad,
  walkStory2,
  walkTrial,
  walkWorld,
} from './germanWalk';
import { TOUCH_DEVICE } from './touch';

const row = '.pause-screen .language-row';

const SETTINGS = '.world-settings-button:visible, .world-form-settings-button:visible';

test('AC2.3, AC6.1: the language row reloads the page into the other language and keeps the choice', async ({
  page,
}) => {
  await openMenu(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator(SETTINGS).click();
  await expect(page.locator(`${row} .selected`)).toHaveText('English');
  await page.locator(`${row} [data-language="de"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  // Kept by the settings alone: the address names no language.
  expect(new URL(page.url()).searchParams.get('lang')).toBeNull();
  await openMenu(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  // An address that names one is the language of this visit, and the row changes it too.
  await openMenu(page, '?lang=en');
  await page.locator(SETTINGS).click();
  await expect(page.locator(`${row} .selected`)).toHaveText('English');
  await page.locator(`${row} [data-language="de"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('de');
  // A world is played in one language.
  await createWorld(page);
  await pauseWithMouse(page);
  await expect(page.locator(`${row} [data-language="en"]`)).toBeDisabled();
});

test("AC6.1: a first start takes the browser's language: German, Austrian, French", async ({
  browser,
}) => {
  const first = async (locale: string, query = ''): Promise<string | null> => {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await openMenu(page, query);
    const lang = await page.locator('html').getAttribute('lang');
    await context.close();
    return lang;
  };
  const shown = await Promise.all([first('de-DE'), first('de-AT'), first('fr-FR')]);
  expect(shown).toEqual(['de', 'de', 'en']);
});

/**
 * What may read the same in both languages: names (the game, looks, what the walk typed), keys,
 * and words that German and English share.
 */
const SAME = new Set([
  ...['MarkusCraft', 'Probe', 'Language / Sprache', 'ABC123', 'English', 'Deutsch'],
  ...LOOKS.map((look) => look.name),
  ...['W A S D', 'F', 'C', 'E', 'M', 'Z', 'F3', 'Esc'],
  // The lettering on a controller, and the test lab's own buttons (a developer tool).
  ...['A', 'B', 'Y', 'LB', 'RB', 'LT', 'RT', 'Start', 'Select'],
  ...['Test lab: Splitting stacks', 'Restart scenario', 'Dev tools', 'Back to test lab'],
  ...['Name', 'Normal', 'Code', 'Pause', 'Sand', 'Version', '2 Chunks'],
]);
/** The build's commit: letters or not, as it happens. */
const BUILD = / \[[^\]]*net-build\]$/;
/** Numbers, codes, builds and addresses: no letters that make a word. */
const NO_WORDS = /^[^A-Za-zÄÖÜäöüß]*$/;

const WALKS = {
  menus: walkMenus,
  world: walkWorld,
  book: walkBook,
  pad: walkPad,
  trial: walkTrial,
  story2: walkStory2,
} as const;

/** Every text of each stop of a walk. */
async function textsOf(page: Page, walk: keyof typeof WALKS, lang: Lang) {
  const stops = new Map<string, string[]>();
  await WALKS[walk](page, lang, false, async (screen) => {
    stops.set(screen, [
      ...new Set((await visibleTexts(page)).map((s) => `${s.text} [${s.where}]`)),
    ]);
  });
  return stops;
}

/** Every text fits its box; outside CI (slow there, seen by nobody) also a picture of the stop. */
function fits(page: Page): Visit {
  return async (screen) => {
    await expectFits(page, screen);
    if (process.env.CI) return;
    const name = `${screen.replace(/[^A-Za-z]+/g, '-')}.png`;
    await page.screenshot({ path: test.info().outputPath(name) });
  };
}

/** The stories: after the walk, whose pages are real, every other text in the same places. */
const STORY_OF = { trial: STORY_3_TRIAL, story2: STORY_2 } as const;

/** The stops of the mouse walks that have a reference picture. */
const REFERENCES: Readonly<Record<string, string>> = {
  'form, Adventure': 'german-start',
  settings: 'german-settings',
  'inventory, items': 'german-inventory',
  chest: 'german-chest',
  'trial-slate': 'german-slate',
  'trial, task 1': 'german-quest-book',
};

/** A page's text without the moving world, the build's name and passing notices; CI has another font. */
async function expectReference(page: Page, name: string): Promise<void> {
  const style = await page.addStyleTag({
    content:
      '.game-canvas, .hud, .task-tracker, .progress-notice, .build-label ' +
      '{ visibility: hidden !important; }',
  });
  await expect(page).toHaveScreenshot(`${name}.png`, { maxDiffPixelRatio: 0.1 });
  await style.evaluate((node) => (node as HTMLElement).remove());
}

async function walkAndFit(page: Page, walk: keyof typeof WALKS, touch: boolean): Promise<void> {
  const look = fits(page);
  await WALKS[walk](page, 'de', touch, async (screen) => {
    await look(screen);
    const reference = touch ? undefined : REFERENCES[screen];
    if (reference) await expectReference(page, reference);
  });
  if (walk !== 'trial' && walk !== 'story2') return;
  const story = STORY_OF[walk];
  await expectRowsFit(page, story);
  await page.locator('.inventory-close').click();
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  await expectStoryFits(page, story);
}

for (const walk of ['menus', 'world', 'book', 'pad', 'trial', 'story2'] as const) {
  test(`AC3.1: no English text is left on a German page (${walk})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const [english, german] = await Promise.all(
      (['en', 'de'] as const).map(async (lang) => {
        const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
        const stops = await textsOf(await context.newPage(), walk, lang);
        await context.close();
        return stops;
      }),
    );
    expect([...german.keys()]).toEqual([...english.keys()]);
    const left: string[] = [];
    for (const [screen, texts] of german) {
      for (const text of texts) {
        const words = text.replace(/ \[[^\]]*\]$/, '');
        if (NO_WORDS.test(words) || SAME.has(words) || BUILD.test(text)) continue;
        if (english.get(screen)?.includes(text)) left.push(`${screen}: ${text}`);
      }
    }
    expect(left).toEqual([]);
  });

  test(`AC3.2: every German text fits, mouse 960 × 540 (${walk})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 960, height: 540 });
    await walkAndFit(page, walk, false);
  });
}

test.describe('touch 640 × 360', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });
  for (const walk of ['menus', 'world', 'trial', 'story2'] as const) {
    test(`AC3.2: every German text fits, touch 640 × 360 (${walk})`, async ({ page }) => {
      test.setTimeout(120_000);
      await walkAndFit(page, walk, true);
    });
  }
});

test('AC3.5: recipe rows are as high as the English ones, whatever the names', async ({ page }) => {
  const heights = async (lang: Lang): Promise<number[]> => {
    await openGame(page, { mode: 'gathering', progress: 'fresh', lang });
    await page.keyboard.press('KeyE');
    await page.locator('.inventory-tab[data-tab="crafting"]').click();
    const rows = page.locator('.recipe-row');
    await rows.first().waitFor();
    return rows.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
  };
  const german = await heights('de');
  expect(german).toEqual(await heights('en'));
  expect(new Set(german).size).toBe(1);
});

test('the font draws every German letter and mark', async ({ page }) => {
  await openGame(page, { lang: 'de' });
  const missing = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no canvas');
    const font = `32px ${getComputedStyle(document.body).fontFamily}`;
    const ink = (char: string): string => {
      ctx.canvas.width = 48;
      ctx.canvas.height = 48;
      ctx.font = font;
      ctx.fillText(char, 4, 36);
      return ctx.getImageData(0, 0, 48, 48).data.join();
    };
    // A code point no font has: what a missing letter looks like.
    const box = ink('\u{10FFFE}');
    return [...'äöüÄÖÜß„“–…·×'].filter((char) => ink(char) === box);
  });
  expect(missing).toEqual([]);
});

/** What a page stored, without what differs between any two worlds: ids and times. */
async function savedWorld(page: Page, lang: Lang): Promise<string> {
  await openGame(page, { mode: 'gathering', progress: 'fresh', save: true, world: 'Same', lang });
  const s = await page.evaluate(() => {
    const mc = window.__mc;
    mc.clearInventory();
    mc.give(5, 40);
    const p = mc.getState().player;
    const at = { x: Math.floor(p.x) + 1, y: Math.floor(p.y) + 3, z: Math.floor(p.z) };
    mc.setBlock(at.x, at.y, at.z, 20);
    return at;
  });
  expect(await submit(page, { kind: 'craft', recipe: 1 })).toBe(true);
  expect(await submit(page, { kind: 'craft', recipe: 3 })).toBe(true);
  expect(await submit(page, { kind: 'openChest', ...s })).toBe(true);
  await page.evaluate(() => window.__mc.saveNow());
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(new Error('open failed'));
        open.onsuccess = () => {
          const tx = open.result.transaction(['worlds', 'chunks']);
          const worlds = tx.objectStore('worlds').getAll();
          const chunks = tx.objectStore('chunks').getAll();
          tx.oncomplete = () => {
            open.result.close();
            const leaveOut = ['id', 'worldId', 'key', 'createdMs', 'playedMs'];
            resolve(
              JSON.stringify([worlds.result, chunks.result], (key, value: unknown) =>
                leaveOut.includes(key) ? undefined : value,
              ),
            );
          };
        };
      }),
  );
}

test('AC3.4: a German page saves the same bytes as an English page', async ({ browser }) => {
  const [english, german] = await Promise.all(
    (['en', 'de'] as const).map(async (lang) => {
      const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
      const saved = await savedWorld(await context.newPage(), lang);
      await context.close();
      return saved;
    }),
  );
  expect(german).toBe(english);
  // The world is in it: the workbench task is done, the chest stands.
  expect(german).toContain('"done":[3]');
});
