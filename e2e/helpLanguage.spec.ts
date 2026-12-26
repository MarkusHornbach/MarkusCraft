// Language 1d: signs and help in one language, the interface in the other: the choice, what every
// screen shows, the layout, and what is saved.
import type { Browser, BrowserContextOptions } from '@playwright/test';
import { SPECIES } from '../src/creatures/species';
import { ITEMS } from '../src/items/items';
import { LOOKS } from '../src/player/looks';
import { trackedNoticeText } from '../src/progress/guide';
import { TASKS } from '../src/progress/tables';
import { STORY_2 } from '../src/story/story2/story2';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { inLanguages } from '../src/testing/language';
import type { UiText } from '../src/text/text';
import { expect, test, useTestFont } from './fixtures';
import { createWorld, openMenu, pauseWithMouse } from './game';
import { type Seen, expectFits, savedWorld, visibleTexts, chooseLanguage } from './german';
import {
  type Lang,
  type Speech,
  walkBook,
  walkMenus,
  walkPad,
  walkRoad,
  walkStory2,
  walkTrial,
  walkWorld,
} from './germanWalk';
import { TEXT_NO_ROOMS } from '../src/ui/JoinSection';
import { TOUCH_DEVICE } from './touch';
import { skipDrawing } from './unseen';

const SETTINGS = '.world-settings-button:visible, .world-form-settings-button:visible';
const row = '.pause-screen .help-language-row';

test('AC7.2, AC7.3: the row sets signs and help apart, reloads, and keeps the choice', async ({
  page,
}) => {
  /** The name of the first block of a new page's palette, and the tab it is on. */
  const shown = async (): Promise<(string | null)[]> => {
    await createWorld(page);
    await page.keyboard.press('KeyE');
    const names = [
      await page.locator('.palette-slot').first().getAttribute('title'),
      await page.locator('.inventory-tab[data-tab="map"]').textContent(),
    ];
    await page.keyboard.press('Escape');
    return names;
  };
  await openMenu(page);
  await page.locator(SETTINGS).click();
  await expect(page.locator(`${row} .setting-label`)).toHaveText(
    'Signs and help / Schilder und Hilfe',
  );
  await expect(page.locator(`${row} .selected`)).toHaveText('Same as language');
  await chooseLanguage(page, row, 'de');
  // The page came back in the same interface language, with the choice kept.
  await page.locator(SETTINGS).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator(`${row} .selected`)).toHaveText('Deutsch');
  expect(new URL(page.url()).searchParams.get('help')).toBeNull();
  await page.locator('.pause-screen .back-button').click();
  expect(await shown()).toEqual(['Gras', 'Map']);

  // Inside a world neither language changes: the first row is locked, this one is not there.
  await pauseWithMouse(page);
  await expect(page.locator('.language-row [data-language="de"]')).toBeDisabled();
  await expect(page.locator(row)).toBeHidden();

  // An address wins over the stored choice for this visit, and the row changes it too.
  await openMenu(page, '?help=en');
  await page.locator(SETTINGS).click();
  await expect(page.locator(`${row} .selected`)).toHaveText('English');
  await chooseLanguage(page, row, 'same');
  await page.locator(SETTINGS).click();
  await expect(page.locator(`${row} .selected`)).toHaveText('Same as language');
  expect(new URL(page.url()).searchParams.get('help')).toBeNull();
});

/**
 * Where signs and help stand, by the class of the element. Everything else is the interface: a
 * new place for help fails the test until it is named here.
 */
const HELP = new RegExp(
  '^(' +
    [
      ...['sign-(title|line)', 'guide-(title|text|task).*', 'quest-.*', 'tracker-.*'],
      ...['tasks-(?!tab).*', 'task-.*', 'recipe-(name|note|ingredient|task-tag)'],
      ...['hud-message', 'chest-(title|hint)', 'inventory-hint', 'creative-note', 'info-line'],
      ...['road-name', 'map-locked-text', 'palette-slot', 'split-title', 'hotbar-.*'],
    ].join('|') +
    ')$',
);
/** Slots: the tooltip is the item's name alone, the spoken label a sentence of the interface. */
const SLOT = /^(chest|inv)-slot$/;
/** Notices of both groups come here (a controller, a story); each is in one language. */
const EITHER = /^(pickup-notice|progress-notice)$/;
/** The crosshair's hint is a bare `span`. */
const BARE = 'SPAN';
/**
 * Texts that come and go, so that one of the three pages may show them at no stop: the notice of
 * the tracked task, the save line, the network test's empty list, and what the crosshair says of
 * its block: the browser may send one mouse move as it locks the pointer, which turns the view.
 */
function fleeting(language: Lang): string[] {
  const tasks = [...TASKS, ...STORY_2.book.tasks, ...STORY_3_TRIAL.book.tasks];
  const hints: UiText[] = [
    { en: 'Saving…', de: 'Speichert …' },
    { en: 'Saved', de: 'Gespeichert' },
    { en: 'Right click: Open', de: 'Rechtsklick: Öffnen' },
    { en: 'Needs a pickaxe', de: 'Braucht eine Spitzhacke' },
    { en: 'Nobody else right now.', de: 'Gerade niemand sonst.' },
    TEXT_NO_ROOMS,
  ];
  return inLanguages(language, language, () => [
    ...tasks.map((task) => trackedNoticeText(task)),
    ...hints.map((text) => text[language]),
  ]);
}

/** Random, or changing with the build and the moment. */
const LEFT_OUT = /^(net-code|build-label|world-row-date)$/;

/** Words only: counts, distances and the look drawn by chance differ between two visits. */
function wordsOf(text: string): string {
  const looks = new RegExp(`\\b(${LOOKS.map((look) => look.name).join('|')})\\b`, 'g');
  return text.replace(/\d+/g, '#').replace(looks, '§');
}

/** What names of items and creatures follow signs and help also inside an interface text. */
const NAMES = [...ITEMS, ...SPECIES];

/** Such a name inside an interface text: put back into its language. */
function namesIn(text: string, from: Lang, to: Lang): string {
  const longestFirst = [...NAMES].sort((a, b) => b.label[from].length - a.label[from].length);
  const item = longestFirst.find(({ label }) =>
    new RegExp(`(^| )${label[from]}(\\?|$| |-)`).test(text),
  );
  return item ? text.replace(item.label[from], item.label[to]) : text;
}

/** The texts of a split page that are not in the language of their group. */
function wrongTexts(
  seen: readonly Seen[],
  split: { lang: Lang; help: Lang },
  en: Set<string>,
  de: Set<string>,
) {
  const all: Record<Lang, Set<string>> = { en, de };
  const other = (language: Lang): Lang => (language === 'en' ? 'de' : 'en');
  const wrong = new Set<string>();
  for (const { text, where, kind } of seen) {
    const words = wordsOf(text);
    const classes = where.split(' ');
    if (en.has(words) && de.has(words)) continue;
    if (classes.some((name) => LEFT_OUT.test(name))) continue;
    if (classes.some((name) => EITHER.test(name))) {
      if (!en.has(words) && !de.has(words)) wrong.add(`${where}: ${text}`);
      continue;
    }
    const slotName = classes.some((name) => SLOT.test(name)) && kind === 'title';
    // The bin is a slot that holds no item.
    const isName = slotName && !classes.includes('inv-bin');
    const isHelp = isName || where === BARE || classes.some((name) => HELP.test(name));
    const language = isHelp ? split.help : split.lang;
    if (all[language].has(words)) continue;
    // "Slot 3: Fackel", "Craft Fackel", "Throw away 5 Fackel?"
    if (!isHelp && all[language].has(wordsOf(namesIn(text, split.help, split.lang)))) continue;
    wrong.add(`${where}: ${text}${all[other(language)].has(words) ? ' (the other language)' : ''}`);
  }
  return [...wrong];
}

const WALKS = {
  menus: walkMenus,
  world: walkWorld,
  book: walkBook,
  pad: walkPad,
  trial: walkTrial,
  story2: walkStory2,
  road: walkRoad,
} as const;

/** Walks an English, a German and a split page and compares every text; the split page also fits. */
async function walkSplit(
  browser: Browser,
  walk: keyof typeof WALKS,
  split: { lang: Lang; help: Lang },
  touch: boolean,
): Promise<void> {
  const options: BrowserContextOptions = touch
    ? { ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } }
    : { viewport: { width: 960, height: 540 } };
  const textsOf = async (speech: Speech): Promise<Seen[]> => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await useTestFont(page);
    // Only texts and boxes are read, on three pages at once: the world behind them stays blank.
    await skipDrawing(page);
    const seen: Seen[] = [];
    await WALKS[walk](page, speech, touch, async (screen) => {
      seen.push(...(await visibleTexts(page)));
      if (typeof speech === 'string') return;
      await expectFits(page, screen);
      if (process.env.CI) return;
      const name = `${screen.replace(/[^A-Za-z]+/g, '-')}.png`;
      await page.screenshot({ path: test.info().outputPath(name) });
    });
    await context.close();
    return seen;
  };
  const [en, de, mixed] = await Promise.all([textsOf('en'), textsOf('de'), textsOf(split)]);
  const words = (language: Lang, seen: Seen[]) =>
    new Set([...seen.map(({ text }) => text), ...fleeting(language)].map(wordsOf));
  // The fire road's list alone is one small stop.
  expect(mixed.length).toBeGreaterThan(walk === 'road' ? 8 : 20);
  expect(wrongTexts(mixed, split, words('en', en), words('de', de))).toEqual([]);
}

const ENGLISH_WITH_GERMAN_HELP = { lang: 'en', help: 'de' } as const;

for (const walk of ['menus', 'world', 'book', 'pad', 'trial', 'story2', 'road'] as const) {
  test(`AC7.4: English with German help, mouse 960 × 540 (${walk})`, async ({ browser }) => {
    test.setTimeout(180_000);
    await walkSplit(browser, walk, ENGLISH_WITH_GERMAN_HELP, false);
  });
}

for (const walk of ['menus', 'world', 'trial', 'story2'] as const) {
  test(`AC7.4: English with German help, touch 640 × 360 (${walk})`, async ({ browser }) => {
    test.setTimeout(180_000);
    await walkSplit(browser, walk, ENGLISH_WITH_GERMAN_HELP, true);
  });
}

test('AC7.4: German with English help, touch 640 × 360 (world)', async ({ browser }) => {
  test.setTimeout(180_000);
  await walkSplit(browser, 'world', { lang: 'de', help: 'en' }, true);
});

test('AC7.5: a page with two languages saves the same bytes as an English page', async ({
  browser,
}) => {
  const [english, split] = await Promise.all(
    (['en', ENGLISH_WITH_GERMAN_HELP] as const).map(async (speech) => {
      const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
      const saved = await savedWorld(await context.newPage(), speech);
      await context.close();
      return saved;
    }),
  );
  expect(split).toBe(english);
});
