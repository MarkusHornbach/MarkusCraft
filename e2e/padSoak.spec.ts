// Controller soak (Phase 5 AC4.1): 2 000 seeded frames of random sticks, buttons,
// connects and disconnects, in play and in the menus, and (Part B) over the inventory and
// the recipe list, without a console message.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { createWorld, getState, openMenu } from './game';
import { installFakePads } from './gamepad';

test.describe.configure({ timeout: 600_000 });

const FRAMES = 2000;
const SEED = 5;
/** The inventory's tabs from left to right (Phase 8: Tasks; Phase 8B1: Map). */
const TABS = ['items', 'crafting', 'tasks', 'map'];

/**
 * The start screen's settings change the language, and a new language loads the page again: that would end
 * the soak, not the game. Without its box a button is nothing the controller can reach.
 */
async function openMenuWithoutLanguages(page: Page): Promise<void> {
  await openMenu(page);
  await page.addStyleTag({
    content: '.language-row, .help-language-row { display: none !important; }',
  });
}

interface SoakReport {
  screens: string[];
  tabs: string[];
  connects: number;
  presses: number;
}

/**
 * Plays `FRAMES` seeded random controller frames; `weights` lists the buttons to press. How many frames
 * a press lasts depends on the machine, so chance alone does not reach every tab in every run: from each
 * eighth of the run on, LB or RB is pressed between the random frames until the next of `tabsToVisit` shows.
 * Every tab in the report was reached by the controller.
 */
function soak(
  page: Page,
  seed: number,
  weights: number[],
  tabsToVisit: string[] = [],
): Promise<SoakReport> {
  return page.evaluate(
    async ([frames, seed, weights, tabsToVisit]) => {
      // A small seeded generator (mulberry32): the same run every time.
      let state = seed >>> 0;
      const random = (): number => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const op = window.__fakePadOp;
      if (!op) throw new Error('no fake pads');
      const nextFrame = (): Promise<void> =>
        new Promise((done) => requestAnimationFrame(() => done()));
      let connected = false;
      const screens = new Set<string>();
      const tabs = new Set<string>();
      let connects = 0;
      let presses = 0;
      let visited = 0;
      for (let i = 0; i < frames; i++) {
        const roll = random();
        if (!connected) {
          if (roll < 0.3) {
            op({ kind: 'connect', index: 0, mapping: 'standard', id: 'Soak', holding: [] });
            connected = true;
            connects++;
          }
        } else if (roll < 0.004) {
          op({ kind: 'disconnect', index: 0 });
          connected = false;
        } else if (roll < 0.5) {
          const button = weights[Math.floor(random() * weights.length)];
          op({ kind: 'button', index: 0, button, value: random() < 0.5 ? 1 : random() * 0.6 });
          presses++;
        } else if (roll < 0.8) {
          const which = random() < 0.5 ? 0 : 2;
          const x = random() < 0.3 ? 0 : random() * 2 - 1;
          const y = random() < 0.3 ? 0 : random() * 2 - 1;
          op({ kind: 'stick', index: 0, offset: which, x, y });
        }
        await nextFrame();
        // Every frame: a tab may be shown for only a few frames between two LB/RB.
        const s = window.__mc.getState();
        screens.add(s.ui.screen);
        if (s.ui.tab) tabs.add(s.ui.tab);
        const due = visited < tabsToVisit.length && i >= ((visited + 1) * frames) / 8;
        if (due && connected && s.ui.screen === 'inventory') {
          if (s.ui.tab === tabsToVisit[visited]) {
            visited++;
          } else {
            // `tabsToVisit` is in the order of the screen: RB goes to the right, LB to the left.
            const at = tabsToVisit.indexOf(s.ui.tab ?? '');
            const button = at < visited ? 5 : 4;
            // Up first: chance may hold the button already, and only a new press counts.
            for (const value of [0, 1, 0]) {
              op({ kind: 'button', index: 0, button, value });
              await nextFrame();
              await nextFrame();
              const { tab } = window.__mc.getState().ui;
              if (tab) tabs.add(tab);
            }
          }
        }
        if (i % 10 === 0) {
          // A performance test run would only make the soak slow; it is left at once.
          if (s.bench && connected) {
            op({ kind: 'button', index: 0, button: 1, value: 1 });
            await nextFrame();
            await nextFrame();
            op({ kind: 'button', index: 0, button: 1, value: 0 });
          }
        }
      }
      if (connected) op({ kind: 'disconnect', index: 0 });
      await nextFrame();
      await nextFrame();
      return { screens: [...screens].sort(), tabs: [...tabs].sort(), connects, presses };
    },
    [FRAMES, seed, weights, tabsToVisit] as const,
  );
}

/** After a soak: no pad left, and the light of the open world is still right. */
async function expectCleanEnd(page: Page): Promise<void> {
  const state = await getState(page);
  expect(state.pad).toMatchObject({ connected: 0, active: false });
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
}

// @nightly: a load or endurance test whose subject needs the wall clock (docs/test-tiers.md).
test(
  'Phase 5 AC4.1: 2 000 random controller frames in play and in the menus',
  { tag: '@nightly' },
  async ({ page }) => {
    await installFakePads(page);
    await openMenuWithoutLanguages(page);
    await createWorld(page);
    // Mostly the buttons of play and of the menus; Start and B less often.
    const report = await soak(
      page,
      SEED,
      [0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 7, 10, 12, 13, 14, 15, 1, 9],
    );
    // The run went through play and through menus, and connected more than once.
    expect(report.screens).toContain('play');
    expect(report.screens.some((screen) => screen !== 'play')).toBe(true);
    expect(report.connects).toBeGreaterThan(1);
    expect(report.presses).toBeGreaterThan(500);
    await expectCleanEnd(page);
  },
);

// @nightly: a load or endurance test whose subject needs the wall clock (docs/test-tiers.md).
test(
  'Phase 5 AC4.1 (Part B): 2 000 random controller frames over the inventory and the recipe list',
  { tag: '@nightly' },
  async ({ page }) => {
    await installFakePads(page);
    await openMenuWithoutLanguages(page);
    await createWorld(page, { mode: 'gathering' });
    // Something to move, merge, throw away and craft; every recipe unlocked (Phase 8).
    await page.evaluate(() => {
      window.__mc.setProgress({ xp: 480 });
      window.__mc.give(5, 20);
      window.__mc.give(7, 30);
      window.__mc.give(2, 40);
      window.__mc.give(257, 6);
    });
    // Y opens the inventory, LB/RB change the tab, A picks, puts and crafts (often held), the
    // D-pad moves; Start and B less often, so most of the run stays on the inventory.
    const report = await soak(
      page,
      SEED + 1,
      [0, 0, 0, 0, 0, 1, 3, 3, 3, 4, 5, 5, 5, 12, 13, 13, 14, 15, 15, 12, 13, 9],
      TABS,
    );
    expect(report.screens).toContain('inventory');
    expect(report.tabs).toEqual([...TABS].sort());
    expect(report.connects).toBeGreaterThan(1);
    expect(report.presses).toBeGreaterThan(500);
    await expectCleanEnd(page);
  },
);
