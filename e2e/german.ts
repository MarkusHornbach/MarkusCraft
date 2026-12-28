// Helpers of the German specs (Language 1b): what a page shows, and whether it fits its boxes.
import { type Page, expect } from '@playwright/test';
import type { DarkSpot } from '../src/health/rest';
import type { Story } from '../src/story/story';
import type { HelpText, Text } from '../src/text/text';
import { openGame, submit } from './game';
import { type Speech, langs } from './germanWalk';
import { NEWEST_TITLE } from '../src/ui/SignPanel';

/** One visible text of the page: the words, the element's class, and where the words stand. */
export interface Seen {
  text: string;
  where: string;
  kind: 'text' | 'title' | 'aria-label' | 'placeholder';
}

/**
 * Texts that may be cut: names a player typed (world, player), and the tracked task's line,
 * which ends in "…" by design.
 */
const MAY_BE_CUT = [
  '.task-tracker',
  '.quest-line',
  '.world-row-name',
  '.world-title-name',
  '.world-confirm-name',
  '.world-restart-name',
  '.room-player-name',
  '.world-line',
].join(', ');

/**
 * Asserts that no visible text of the page is wider than its box, cut by a box around it,
 * ended in "…" or outside the view, and that no button breaks its word into two lines.
 */
export async function expectFits(page: Page, screen: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  const problems = await page.evaluate((mayBeCut) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim();
      const parent = node.parentElement;
      if (text === '' || !parent || parent.closest(mayBeCut)) continue;
      if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const report = (what: string): void => {
        found.push(`"${text}" (${parent.className || parent.tagName}) ${what}`);
      };
      let vertical = true;
      let boxed = false;
      for (let el: Element | null = parent; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        // Visually hidden on purpose (screen readers).
        if (box.width <= 1 && style.position === 'absolute') break;
        const clipsX = style.overflowX !== 'visible';
        const clipsY = style.overflowY !== 'visible';
        if (!boxed && style.display !== 'inline' && style.display !== 'contents') {
          boxed = true;
          if (r.width > box.width + 1) report(`is ${Math.ceil(r.width - box.width)} px too wide`);
        }
        if (clipsX && (r.left < box.left - 1 || r.right > box.right + 1)) {
          report(`is cut by .${el.className}`);
          break;
        }
        // A list that scrolls down may hide rows; everything else must show them whole.
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') vertical = false;
        if (vertical && clipsY && (r.top < box.top - 2 || r.bottom > box.bottom + 2)) {
          report(`is cut above or below by .${el.className}`);
          break;
        }
      }
      if (r.left < -1 || r.right > innerWidth + 1) report('is outside the view');
      if (vertical && (r.top < -2 || r.bottom > innerHeight + 2)) report('is outside the view');
      const inButton = parent.closest('button.menu-button, button.play-button, button.inv-tab');
      const around = parent.closest('button')?.getBoundingClientRect();
      if (around && (r.left < around.left - 1 || r.right > around.right + 1)) {
        report('runs out of its button');
      }
      if (inButton && r.height > 1.7 * Number.parseFloat(getComputedStyle(parent).lineHeight)) {
        report('breaks into lines');
      }
    }
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const style = getComputedStyle(el);
      const scrolls = style.overflowX === 'auto' || style.overflowX === 'scroll';
      if (scrolls && el.scrollWidth > el.clientWidth + 1) {
        found.push(`.${el.className} scrolls sideways`);
      }
    }
    return [...new Set(found)];
  }, MAY_BE_CUT);
  expect.soft(problems, screen).toEqual([]);
}

/** Every text a player sees or hears: visible words, placeholders, tooltips, spoken labels. */
export function visibleTexts(page: Page): Promise<Seen[]> {
  return page.evaluate(() => {
    const seen: Seen[] = [];
    // Who else is at the signaling server right now, other tests' pages too: not this page's words.
    const others = '.net-other, .room-row';
    const shows = (el: Element): boolean =>
      !el.closest(others) && el.checkVisibility({ checkVisibilityCSS: true });
    const add = (text: string | null, el: Element, kind: Seen['kind']): void => {
      if (text && text.trim() !== '') {
        seen.push({ text: text.trim(), where: String(el.className) || el.tagName, kind });
      }
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (parent && shows(parent)) add(node.textContent, parent, 'text');
    }
    for (const el of document.querySelectorAll('[title], [aria-label], [placeholder]')) {
      if (!shows(el)) continue;
      for (const kind of ['title', 'aria-label', 'placeholder'] as const) {
        add(el.getAttribute(kind), el, kind);
      }
    }
    return seen;
  });
}

/** A story's texts as the sign panel, the guide panel, the notices and the quest book show them. */
export interface StoryPieces {
  signs: { title: string; lines: readonly string[] }[];
  notices: string[];
  guides: { title: string; text: string; tasks: { label: string; about?: string }[] }[];
  rows: { label: string; about: string }[];
}

/** The longest side and distance a fire names. */
const FAR_SPOT: DarkSpot = { side: 'nw', steps: 12, sides: 8, level: 'down' };

/** Every German text of a story, by the place that shows it. */
export function piecesOf(story: Story): StoryPieces {
  const { signs = [], newest = [], triggers, rules, book } = story;
  const darkAt = rules?.sleep?.says.darkAt;
  const farDark: HelpText | undefined = darkAt && {
    en: darkAt.en(FAR_SPOT),
    de: darkAt.de(FAR_SPOT),
  };
  const de = (text: Text | undefined): string => text?.de ?? '';
  const says = [
    ...triggers.map((trigger) => trigger.say),
    rules?.fire?.hint,
    rules?.fire?.firstPiece,
    rules?.fire?.wake,
    rules?.fire?.near?.say,
    ...Object.values(rules?.death?.says ?? {}),
    ...Object.values({ ...rules?.sleep?.says, darkAt: undefined }),
    farDark,
    ...(rules?.lessons ?? []).flatMap((row) => row.lines.map((line) => line.text)),
  ];
  const texts = [...signs.flatMap((s) => s.texts.map((v) => ({ title: s.title, ...v })))];
  const chapters = book.chapters.map((chapter) => {
    const tasks = book.tasks.filter((task) => task.chapter === chapter.id);
    return { title: de(chapter.title), text: de(chapter.intro), tasks };
  });
  return {
    signs: [
      ...texts.map((v) => ({ title: de(v.title), lines: v.lines.de })),
      ...newest.map((v) => ({ title: NEWEST_TITLE.de, lines: v.lines.de })),
    ],
    notices: says.map(de).filter((text) => text !== ''),
    guides: [
      ...chapters.map((c) => ({ ...c, tasks: c.tasks.map((task) => ({ label: de(task.label) })) })),
      { title: de(story.name), text: de(book.ending), tasks: [] },
    ],
    rows: book.tasks.map((task) => ({ label: de(task.label), about: de(task.about) })),
  };
}

/**
 * Puts each text of the stories where the open page shows such a text and asserts that it fits. All
 * stories in one call: the guide panel stays open at the end, and no notice shows behind it.
 */
export async function expectStoryFits(page: Page, stories: readonly Story[]): Promise<void> {
  const all = stories.map(piecesOf);
  const every = {
    signs: all.flatMap((p) => p.signs),
    notices: all.flatMap((p) => p.notices),
    guides: all.flatMap((p) => p.guides),
  };
  await page.evaluate(() => document.fonts.ready);
  const problems = await page.evaluate((pieces) => {
    const found: string[] = [];
    const get = (selector: string): HTMLElement => {
      const node = document.querySelector<HTMLElement>(selector);
      if (!node) throw new Error(selector);
      return node;
    };
    const inView = (name: string, selector: string): void => {
      const r = get(selector).getBoundingClientRect();
      if (r.width === 0) found.push(`${name}: not shown`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) {
        found.push(`${name}: outside the view`);
      }
    };
    const oneRow = (name: string, node: HTMLElement): void => {
      const height = node.getBoundingClientRect().height;
      if (height > 1.7 * Number.parseFloat(getComputedStyle(node).lineHeight)) {
        found.push(`${name}: breaks into rows`);
      }
      if (node.scrollWidth > node.clientWidth + 1) found.push(`${name}: is cut`);
    };
    /** Shows a layer that the page keeps hidden, for as long as `run` lasts. */
    const shown = (selector: string, run: () => void): void => {
      const node = get(selector);
      const before = node.className;
      node.classList.remove('hidden');
      node.classList.add('visible');
      run();
      node.className = before;
    };
    shown('.sign-screen', () => {
      get('.sign-turn').classList.remove('hidden');
      for (const { title, lines } of pieces.signs) {
        get('.sign-title').textContent = title;
        const rows = lines.map((line) => {
          const p = document.createElement('p');
          p.className = 'sign-line';
          p.textContent = line;
          return p;
        });
        get('.sign-lines').replaceChildren(...rows);
        const name = `sign "${lines[0]}"`;
        inView(name, '.sign-panel');
        oneRow(name, get('.sign-title'));
        for (const row of rows) oneRow(name, row);
      }
    });
    shown('.pickup-notice', () => {
      for (const text of pieces.notices) {
        get('.pickup-notice').textContent = text;
        inView(`notice "${text}"`, '.pickup-notice');
        const notice = get('.pickup-notice');
        // One row, on a phone two (German 1): never more.
        const rows = notice.clientHeight / Number.parseFloat(getComputedStyle(notice).fontSize);
        if (rows > 3.2) found.push(`notice "${text}": more than two rows`);
        const box = notice.getBoundingClientRect();
        for (const button of document.querySelectorAll('.touch-button')) {
          const b = button.getBoundingClientRect();
          const apart = b.left >= box.right || b.right <= box.left || b.top >= box.bottom;
          if (b.width > 0 && !apart && b.bottom > box.top) {
            found.push(`notice "${text}": under a button`);
          }
        }
      }
    });
    for (const guide of pieces.guides) {
      window.__mc.showGuidePanel(guide);
      const name = `guide "${guide.title}"`;
      inView(name, '.guide-panel');
      oneRow(name, get('.guide-title'));
      for (const label of document.querySelectorAll<HTMLElement>('.guide-task')) {
        oneRow(name, label);
      }
    }
    return found;
  }, every);
  expect.soft(problems, stories.map((s) => s.id).join(', ')).toEqual([]);
}

/** The same for the quest book's rows: a label on one line beside its state (the Tasks tab is open). */
export async function expectRowsFit(page: Page, story: Story): Promise<void> {
  const problems = await page.evaluate((rows) => {
    const found: string[] = [];
    const label = document.querySelector<HTMLElement>('.task-row:not(.done) .task-label');
    if (!label) throw new Error('no open task');
    const before = label.textContent;
    for (const row of rows) {
      label.textContent = row.label;
      const range = document.createRange();
      range.selectNodeContents(label);
      if (range.getClientRects().length > 1) found.push(`"${row.label}" breaks into rows`);
      if (range.getBoundingClientRect().width > label.getBoundingClientRect().width + 1) {
        found.push(`"${row.label}" is cut`);
      }
    }
    label.textContent = before;
    return found;
  }, piecesOf(story).rows);
  expect.soft(problems, story.id).toEqual([]);
}

/** What a page stored, without what differs between any two worlds: ids and times. */
export async function savedWorld(page: Page, speech: Speech): Promise<string> {
  await openGame(page, {
    mode: 'gathering',
    progress: 'fresh',
    save: true,
    world: 'Same',
    ...langs(speech),
  });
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

/**
 * Chooses a language in a settings row and waits for the page to come back. The menu shows the
 * form until the stored worlds arrive: a button found before that is hidden a moment later.
 */
export async function chooseLanguage(page: Page, row: string, language: string): Promise<void> {
  const reloaded = page.waitForEvent('load');
  await page.locator(`${row} [data-language="${language}"]`).click();
  await reloaded;
  await page.locator('.world-menu[data-ready]').waitFor();
}
