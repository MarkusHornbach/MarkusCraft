// Helpers of the German specs (Language 1b): what a page shows, and whether it fits its boxes.
import { type Page, expect } from '@playwright/test';

/** One visible text of the page: the words, and the element's class for the report. */
export interface Seen {
  text: string;
  where: string;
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
    const shows = (el: Element): boolean => el.checkVisibility({ checkVisibilityCSS: true });
    const add = (text: string | null, el: Element): void => {
      if (text && text.trim() !== '') {
        seen.push({ text: text.trim(), where: String(el.className) || el.tagName });
      }
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (parent && shows(parent)) add(node.textContent, parent);
    }
    for (const el of document.querySelectorAll('[title], [aria-label], [placeholder]')) {
      if (!shows(el)) continue;
      add(el.getAttribute('title'), el);
      add(el.getAttribute('aria-label'), el);
      add(el.getAttribute('placeholder'), el);
    }
    return seen;
  });
}
