// Lab 1a: helpers of the lab specs, and "every scenario opens" in parts across shards (Story 1b).
import type { Page } from '@playwright/test';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario } from '../src/scenarios/resolve';
import { type Story, storyById } from '../src/story/story';
import type { ResolvedScenario, Scenario } from '../src/scenarios/types';
import { expect, test } from './fixtures';
import { getState, step, untilPlaying } from './game';

const SETTINGS_KEY = 'markuscraft.settings.v1';
const SMALL = { renderDistance: 2, mouseSensitivity: 1, fov: 75 };

/**
 * The chapter a story scenario opens on (Story 1b: scenario flags may finish chapters): the
 * first chapter with a task that is not a flag task whose flag the scenario sets.
 */
function openStoryChapter(story: Story, flags: readonly string[]): number {
  const open = story.book.chapters.find((c) =>
    story.book.tasks.some(
      (t) => t.chapter === c.id && !(t.type === 'flag' && flags.includes(t.flag ?? '')),
    ),
  );
  return (open ?? story.book.chapters[0]).id;
}

/** Stores settings once per profile (render distance 2, plus whatever is given). */
export async function storeSettings(
  page: Page,
  extra: Record<string, unknown> = {},
): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      try {
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
      } catch {
        // A page without storage needs nothing.
      }
    },
    [SETTINGS_KEY, JSON.stringify({ ...SMALL, ...extra })],
  );
}

export async function untilReady(page: Page, timeout = 30_000): Promise<void> {
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout,
  });
}

/** The world menu with "Developer tools" stored on. */
export async function openLabMenu(page: Page): Promise<void> {
  await storeSettings(page, { devTools: true });
  await page.goto('/');
  await page.locator('.world-menu[data-ready]').waitFor();
}

export function resolved(id: string): { scenario: Scenario; r: ResolvedScenario } {
  const scenario = scenarioById(id);
  if (!scenario) throw new Error(`no scenario ${id}`);
  return { scenario, r: resolveScenario(scenario) };
}

/** What every lab world must show right after it opened (AC3.1, AC3.2). */
export async function expectScenario(page: Page, id: string): Promise<void> {
  const { scenario, r } = resolved(id);
  const s = await getState(page);
  expect(s.mode).toBe('gathering');
  expect(s.lab).toEqual({ id, name: scenario.name });
  expect(s.world?.name).toBe(`Test lab: ${scenario.name}`);
  expect(s.inventory.slots).toEqual(r.record.slots);
  expect(s.health).toBe(r.record.health);
  // A story scenario (Kit 1a) opens its story's first chapter.
  const story = scenario.story === undefined ? undefined : storyById(scenario.story);
  const chapter = story
    ? openStoryChapter(story, scenario.flags ?? [])
    : (scenario.book?.openChapter ?? 1);
  expect(s.progress?.chapter).toBe(chapter);
  for (const key of ['x', 'y', 'z', 'pitch'] as const) {
    expect(Math.abs(s.player[key] - r.pose[key]), key).toBeLessThan(0.01);
  }
  // A yaw of 2π faces where 0 does (a look straight north resolves to either).
  const turn = Math.abs(s.player.yaw - r.pose.yaw) % (2 * Math.PI);
  expect(Math.min(turn, 2 * Math.PI - turn), 'yaw').toBeLessThan(0.01);
  expect(Math.abs(s.time - r.time)).toBeLessThan(0.01);
}

/** Creatures of each of the scenario's camps show up within 32 blocks of its centre. */
export async function expectCamps(page: Page, id: string, stepped: boolean): Promise<void> {
  const { r } = resolved(id);
  for (const c of r.camps) {
    if (stepped) await step(page, 30);
    await page.waitForFunction(
      (camp) =>
        window.__mc
          .creatures()
          .some((k) => k.species === camp.species && Math.hypot(k.x - camp.x, k.z - camp.z) <= 32),
      c,
      { timeout: 30_000 },
    );
  }
}

/**
 * Lab 1a AC3.1, AC3.2 for part `part` (1-based) of `parts`: every `parts`-th scenario of
 * the registry from the `part`-th on, so the parts share the scenarios across shards.
 */
export function everyScenarioOpens(part: number, parts: number): void {
  const mine = <T>(list: T[]): T[] => list.filter((_, i) => i % parts === part - 1);
  test.describe(`Lab 1a: every scenario opens (part ${part} of ${parts})`, () => {
    test('AC3.1: lab=<id> without test=1, for every registry entry', async ({ page }) => {
      test.setTimeout(300_000);
      await storeSettings(page);
      await page.goto('/?lab=fall');
      await page.waitForFunction(() => window.__mc !== undefined);
      const scenarios = await page.evaluate(() => window.__mc.labScenarios());
      expect(scenarios.length).toBeGreaterThanOrEqual(5);
      for (const { id } of mine(scenarios)) {
        await page.goto(`/?lab=${id}`);
        await untilReady(page);
        const s = await getState(page);
        // No gesture yet: the pause menu offers the play button.
        expect(s.ui.screen).toBe('pause');
        expect(s.paused).toBe(true);
        await expectScenario(page, id);
        expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
        // Played (the click is the gesture), the camps wake on the wall clock.
        await page.locator('.pause-screen .play-button').click();
        await untilPlaying(page);
        await expectCamps(page, id, false);
      }
    });

    test('AC3.2: test=1&lab=<id> for every registry entry', async ({ page }) => {
      test.setTimeout(300_000);
      await page.goto('/?test=1&lab=fall');
      await page.waitForFunction(() => window.__mc !== undefined);
      const scenarios = await page.evaluate(() => window.__mc.labScenarios());
      for (const { id } of mine(scenarios)) {
        await page.goto(`/?test=1&lab=${id}`);
        await untilReady(page);
        await expectScenario(page, id);
        // Step-driven: the camps wake once stepped.
        await expectCamps(page, id, true);
        expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
      }
    });
  });
}
