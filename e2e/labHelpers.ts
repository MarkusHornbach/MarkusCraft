// Lab 1a: helpers of the lab specs, and "every scenario opens" for one scenario (Test 2a).
import type { Page } from '@playwright/test';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario } from '../src/scenarios/resolve';
import { HEALTH_MAX } from '../src/game/config';
import { levelOf } from '../src/progress/progress';
import { type Story, storyById, storyTables } from '../src/story/story';
import type { ResolvedScenario, Scenario } from '../src/scenarios/types';
import { expect } from './fixtures';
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

/** The first chapter from `first` on with a task that is not done by one of the flags; null: none. */
function chapterFrom(story: Story, flags: readonly string[], first: number): number | null {
  const { chapters, tasks } = story.book;
  const rest = chapters.slice(chapters.findIndex((c) => c.id === first));
  const open = rest.find((c) =>
    tasks.some((t) => t.chapter === c.id && !(t.type === 'flag' && flags.includes(t.flag ?? ''))),
  );
  return open?.id ?? null;
}

/**
 * The health a scenario opens with. Trial 1e: where a level-up fills the health
 * (`healthPerLevel`), flags that finish tasks may bring a level at once, as `openStoryChapter`
 * knows for chapters. The book's done tasks count too: some end without a flag (Story 3 B3).
 */
function openHealth(
  story: Story | undefined,
  flags: readonly string[],
  done: readonly number[],
  stored: number,
): number {
  const each = story?.rules?.healthPerLevel ?? 0;
  if (!story || each === 0) return stored;
  const xp = story.book.tasks
    .filter((t) => done.includes(t.id) || (t.type === 'flag' && flags.includes(t.flag ?? '')))
    .reduce((sum, t) => sum + t.xp, 0);
  const level = levelOf(xp, storyTables(story));
  return level > 1 ? HEALTH_MAX + each * (level - 1) : stored;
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

/**
 * A safety net for a hang, not an assertion: `lab=leaf-decay` (seed 1337, many trees) took
 * 35 s to open on a nightly runner where the other labs took 8 to 17 s (Test 2b, nightly of
 * 2026-12-21, three tests at the 30 s limit), 4.8 s here.
 */
export async function untilReady(page: Page, timeout = 90_000): Promise<void> {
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
  // A story scenario (Kit 1a) opens its story's first chapter.
  const story = scenario.story === undefined ? undefined : storyById(scenario.story);
  expect(s.health).toBe(openHealth(story, scenario.flags ?? [], r.progress.done, r.record.health));
  // Story 2a: a story scenario with a book opens at its chapter; Story 3 H10: or at the next one
  // its flags leave open (none: the book is complete).
  const flags = scenario.flags ?? [];
  const chapter = scenario.book
    ? story
      ? chapterFrom(story, flags, scenario.book.openChapter)
      : scenario.book.openChapter
    : story
      ? openStoryChapter(story, flags)
      : 1;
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
 * Lab 1a AC3.1: one scenario opens with `lab=<id>` without `test=1`. The `test()` calls stay in
 * `lab.spec.ts` (one per scenario, generated from the registry), so a hang names its scenario.
 */
export async function opensWithoutTest(page: Page, id: string): Promise<void> {
  await storeSettings(page);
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

/** Lab 1a AC3.2: one scenario opens with `test=1&lab=<id>`. */
export async function opensInTest(page: Page, id: string): Promise<void> {
  await page.goto(`/?test=1&lab=${id}`);
  await untilReady(page);
  await expectScenario(page, id);
  // Step-driven: the camps wake once stepped.
  await expectCamps(page, id, true);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
}
