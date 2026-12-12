// Lab 1a: the test lab (setting, menu entry, lab screen, lab worlds, `lab=`) and the
// scenarios doing what they say.
import type { Page } from '@playwright/test';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario } from '../src/scenarios/resolve';
import { storyById } from '../src/story/story';
import type { ResolvedScenario, Scenario } from '../src/scenarios/types';
import { expect, test } from './fixtures';
import { getBlock, getState, pauseWithMouse, step, submit, untilPlaying, whenIdle } from './game';

const SETTINGS_KEY = 'markuscraft.settings.v1';
const SMALL = { renderDistance: 2, mouseSensitivity: 1, fov: 75 };
const TUFTHOP = 1;
const SNARLSTUMP = 3;
const RAW_MEAT = 268;
const COOKED_MEAT_RECIPE = 23;
const CHEST = 20;
const COOLDOWN_STEPS = 24;
/** DROWN_INTERVAL_MS in steps. */
const DROWN_STEPS = 120;

/** Stores settings once per profile (render distance 2, plus whatever is given). */
async function storeSettings(page: Page, extra: Record<string, unknown> = {}): Promise<void> {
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

async function untilReady(page: Page, timeout = 30_000): Promise<void> {
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout,
  });
}

/** The world menu with "Developer tools" stored on. */
async function openLabMenu(page: Page): Promise<void> {
  await storeSettings(page, { devTools: true });
  await page.goto('/');
  await page.locator('.world-menu[data-ready]').waitFor();
}

function resolved(id: string): { scenario: Scenario; r: ResolvedScenario } {
  const scenario = scenarioById(id);
  if (!scenario) throw new Error(`no scenario ${id}`);
  return { scenario, r: resolveScenario(scenario) };
}

/** What every lab world must show right after it opened (AC3.1, AC3.2). */
async function expectScenario(page: Page, id: string): Promise<void> {
  const { scenario, r } = resolved(id);
  const s = await getState(page);
  expect(s.mode).toBe('gathering');
  expect(s.lab).toEqual({ id, name: scenario.name });
  expect(s.world?.name).toBe(`Test lab: ${scenario.name}`);
  expect(s.inventory.slots).toEqual(r.record.slots);
  expect(s.health).toBe(r.record.health);
  // A story scenario (Kit 1a) opens its story's first chapter.
  const story = scenario.story === undefined ? undefined : storyById(scenario.story);
  const chapter = story ? story.book.chapters[0].id : (scenario.book?.openChapter ?? 1);
  expect(s.progress?.chapter).toBe(chapter);
  for (const key of ['x', 'y', 'z', 'yaw', 'pitch'] as const) {
    expect(Math.abs(s.player[key] - r.pose[key]), key).toBeLessThan(0.01);
  }
  expect(Math.abs(s.time - r.time)).toBeLessThan(0.01);
}

/** Creatures of each of the scenario's camps show up within 32 blocks of its centre. */
async function expectCamps(page: Page, id: string, stepped: boolean): Promise<void> {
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

test.describe('Lab 1a: every scenario opens', () => {
  test('AC3.1: lab=<id> without test=1, for every registry entry', async ({ page }) => {
    test.setTimeout(300_000);
    await storeSettings(page);
    await page.goto('/?lab=fall');
    await page.waitForFunction(() => window.__mc !== undefined);
    const scenarios = await page.evaluate(() => window.__mc.labScenarios());
    expect(scenarios.length).toBeGreaterThanOrEqual(5);
    for (const { id } of scenarios) {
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
    for (const { id } of scenarios) {
      await page.goto(`/?test=1&lab=${id}`);
      await untilReady(page);
      await expectScenario(page, id);
      // Step-driven: the camps wake once stepped.
      await expectCamps(page, id, true);
      expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
    }
  });
});

test('AC3.7: an unknown lab id shows the world menu with a line and opens no world', async ({
  page,
}) => {
  await storeSettings(page);
  await page.goto('/?lab=nonsense');
  await page.locator('.world-menu[data-ready]').waitFor();
  await expect(page.locator('.world-message')).toHaveText("No test scenario named 'nonsense'.");
  const s = await getState(page);
  expect(s.ui.screen).toBe('worlds');
  expect(s.world).toBeNull();
  expect(s.lab).toBeNull();
});

test('AC1.2: "Test lab" appears with the setting and stays after a reload', async ({ page }) => {
  await storeSettings(page);
  await page.goto('/');
  await page.locator('.world-menu[data-ready]').waitFor();
  await expect(page.locator('.world-lab-button')).toHaveCount(0);
  await page.locator('.world-form-settings-button:visible, .world-settings-button:visible').click();
  // The last switch of the settings page.
  const inputs = page.locator('.pause-section:has(#setting-dev-tools) input');
  await expect(inputs.last()).toHaveAttribute('id', 'setting-dev-tools');
  await page.locator('#setting-dev-tools').check();
  await page.locator('.pause-screen .back-button').click();
  // No world is stored: the form is the only view and carries the button.
  await expect(page.locator('.world-lab-button:visible')).toHaveCount(1);
  await expect(page.locator('.world-lab-button')).toHaveText('Test lab');
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  await expect(page.locator('.world-lab-button:visible')).toHaveCount(1);
});

test('AC1.3, AC1.4: the lab screen lists every scenario; Back and Esc return', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await openLabMenu(page);
  // No world is stored: the form is the menu's only view and carries the button.
  await page.locator('.world-lab-button:visible').click();
  expect((await getState(page)).ui.screen).toBe('lab');
  const scenarios = await page.evaluate(() => window.__mc.labScenarios());
  const cards = page.locator('.lab-card');
  await expect(cards).toHaveCount(scenarios.length);
  for (let i = 0; i < scenarios.length; i++) {
    await expect(cards.nth(i).locator('.lab-card-name')).toHaveText(scenarios[i].name);
    await expect(cards.nth(i).locator('.lab-card-line')).toHaveText(scenarios[i].line);
  }
  await expect(page.locator('.lab-note')).toHaveText('Lab worlds are never saved.');
  await expect(page).toHaveScreenshot('lab-screen.png', { maxDiffPixelRatio: 0.05 });
  await page.locator('.lab-back-button').click();
  expect((await getState(page)).ui.screen).toBe('worlds');
  await page.locator('.world-lab-button:visible').click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__mc.getState().ui.screen === 'worlds');
});

test('AC3.3, AC3.4, AC3.5: a lab world from the menu: pause menu, restart, never stored', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await storeSettings(page);
  await page.goto('/');
  await page.locator('.world-menu[data-ready]').waitFor();
  // The switch writes the settings record; nothing else may be written from here on.
  await page.locator('.world-form-settings-button:visible, .world-settings-button:visible').click();
  await page.locator('#setting-dev-tools').check();
  await page.locator('.pause-screen .back-button').click();
  const storage = await page.evaluate(() => JSON.stringify({ ...window.localStorage }));
  await page.locator('.world-lab-button:visible').click();
  await page.locator('.lab-card[data-scenario="fall"]').click();
  await untilPlaying(page);
  await untilReady(page, 60_000);
  const { r } = resolved('fall');

  // Place a block and move: the world changes, but nothing is written.
  const top = { x: r.stand.x, y: r.stand.y - 1, z: r.stand.z };
  const at = { x: top.x + 1, y: top.y, z: top.z };
  expect(await submit(page, { kind: 'place', ...at, slot: 0 })).toBe(true);
  expect(await getBlock(page, at.x, at.y, at.z)).toBe(2);
  await page.evaluate((p) => window.__mc.setPlayer({ x: p.x + 0.5, y: p.y + 1, z: p.z + 0.5 }), at);
  await pauseWithMouse(page);

  // The pause menu of a lab world.
  await expect(page.locator('.pause-screen .pause-title')).toHaveText('Test lab: Fall damage');
  await expect(page.locator('.pause-screen .restart-button')).toBeVisible();
  await expect(page.locator('.pause-screen .back-button')).toHaveText('Back to test lab');
  await expect(page.locator('.pause-screen .room-panel')).toHaveCount(0);
  await expect(page.locator('.pause-screen .seed-line')).toBeHidden();
  await expect(page.locator('.pause-screen .seed-link')).toBeHidden();

  // Restart: the block, the inventory and the pose come back.
  await page.locator('.pause-screen .restart-button').click();
  await untilPlaying(page);
  expect(await getBlock(page, at.x, at.y, at.z)).not.toBe(2);
  const s = await getState(page);
  expect(s.inventory.slots).toEqual(r.record.slots);
  for (const key of ['x', 'y', 'z'] as const) {
    expect(Math.abs(s.player[key] - r.pose[key]), key).toBeLessThan(0.01);
  }

  // Past the autosave interval, then back to the lab and the world menu.
  await page.waitForTimeout(6_000);
  await pauseWithMouse(page);
  await page.locator('.pause-screen .back-button').click();
  await page.waitForFunction(() => window.__mc.getState().ui.screen === 'lab');
  expect((await getState(page)).world).toBeNull();
  await page.locator('.lab-back-button').click();
  await expect(page.locator('.world-row')).toHaveCount(0);
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('markuscraft');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const count = (name: string) =>
      new Promise<number>((resolve) => {
        if (!db.objectStoreNames.contains(name)) {
          resolve(0);
          return;
        }
        const req = db.transaction(name).objectStore(name).count();
        req.onsuccess = () => resolve(req.result);
      });
    const result = { worlds: await count('worlds'), chunks: await count('chunks') };
    db.close();
    return result;
  });
  expect(stored).toEqual({ worlds: 0, chunks: 0 });
  expect(await page.evaluate(() => JSON.stringify({ ...window.localStorage }))).toBe(storage);
});

test.describe('Lab 1a: the scenarios do what they say', () => {
  test('AC4.1: fall: stepping off the pillar leaves 12 health', async ({ page }) => {
    await page.goto('/?test=1&lab=fall');
    await untilReady(page);
    const { r } = resolved('fall');
    expect((await getState(page)).health).toBe(20);
    // One block over the edge (+x): a teleport is never a fall, the drop from there is.
    await page.evaluate((p) => window.__mc.setPlayer({ x: p.x + 1, y: p.y, z: p.z }), r.pose);
    for (let i = 0; i < 200; i++) {
      await step(page, 5);
      if ((await getState(page)).player.y <= r.stand.y - 12 + 0.001) break;
    }
    const s = await getState(page);
    expect(s.player.y).toBeCloseTo(r.stand.y - 12, 3);
    expect(s.health).toBe(12);
  });

  test('AC4.2: drown: under water until the breath is gone costs health', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/?test=1&lab=drown');
    await untilReady(page);
    for (let i = 0; i < 40 && (await getState(page)).breath > 0; i++) await step(page, 60);
    expect((await getState(page)).breath).toBe(0);
    await step(page, 2 * DROWN_STEPS);
    expect((await getState(page)).health).toBeLessThan(20);
  });

  test('AC4.3: hunting: a Tufthop falls to the spear, gives meat; cooking is craftable', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto('/?test=1&lab=hunting');
    await untilReady(page);
    const recipe = (await getState(page)).recipes.find((x) => x.id === COOKED_MEAT_RECIPE);
    expect(recipe?.craftable).toBe(true);
    await step(page, 30);
    await whenIdle(page);
    const { r } = resolved('hunting');
    const camp = r.camps.find((c) => c.species === TUFTHOP);
    const hops = (await page.evaluate(() => window.__mc.creatures())).filter(
      (c) => c.species === TUFTHOP && camp && Math.hypot(c.x - camp.x, c.z - camp.z) <= 16,
    );
    expect(hops.length).toBeGreaterThan(0);
    const id = hops[0].id;
    for (let tries = 0; tries < 8; tries++) {
      const c = (await page.evaluate(() => window.__mc.creatures())).find((x) => x.id === id);
      if (!c || c.state === 'dying') break;
      let aimed = false;
      for (const [dx, dz] of [
        [0, 2],
        [2, 0],
        [0, -2],
        [-2, 0],
      ]) {
        await page.evaluate(
          (p) => window.__mc.setPlayer({ x: p.x, y: p.y, z: p.z, mode: 'walk' }),
          { x: c.x + dx, y: c.y, z: c.z + dz },
        );
        await step(page, 0);
        if (!(await page.evaluate((cid) => window.__mc.aimAt(cid), id))) continue;
        const target = await page.evaluate(() => window.__mc.target());
        if (target.kind === 'creature' && target.id === id) {
          aimed = true;
          break;
        }
      }
      if (!aimed) continue;
      const answer = await page.evaluate(() => window.__mc.hit());
      expect(answer).toMatchObject({ ok: true });
      await step(page, COOLDOWN_STEPS);
    }
    const meat = (await getState(page)).inventory.slots
      .filter((s) => s?.item === RAW_MEAT)
      .reduce((n, s) => n + (s?.count ?? 0), 0);
    expect(meat).toBeGreaterThan(4);
  });

  test('AC4.4: loot: the crosshair is on the chest and it opens', async ({ page }) => {
    await page.goto('/?test=1&lab=loot');
    await untilReady(page);
    await step(page, 1);
    expect(await page.evaluate(() => window.__mc.target())).toMatchObject({ kind: 'block' });
    const t = (await getState(page)).target;
    expect(t?.id).toBe(CHEST);
    if (!t) return;
    expect(await submit(page, { kind: 'openChest', x: t.x, y: t.y, z: t.z })).toBe(true);
  });

  test('AC4.5: caves: the radar is unlocked and shows the cave', async ({ page }) => {
    await page.goto('/?test=1&lab=caves');
    await untilReady(page);
    await step(page, 10);
    await whenIdle(page);
    const radar = (await getState(page)).radar;
    if (!radar) throw new Error('no radar state');
    expect(radar.unlocked).toBe(true);
    const kinds = [...radar.entries.map((e) => e.kind), ...radar.beyond.map((e) => e.kind)];
    expect(kinds).toContain('cave');
  });

  test('Phase 9D1 AC7.1: snarlstumps: both camps hold their tier, the player stands between', async ({
    page,
  }) => {
    await page.goto('/?test=1&lab=snarlstumps');
    await untilReady(page);
    await step(page, 30);
    await whenIdle(page);
    const { r } = resolved('snarlstumps');
    const camps = (await page.evaluate(() => window.__mc.camps())).filter(
      (c) => c.species === SNARLSTUMP,
    );
    expect(camps.map((c) => [c.x, c.z, c.tier])).toEqual(r.camps.map((c) => [c.x, c.z, c.tier]));
    expect(camps.map((c) => c.tier)).toEqual([1, 2]);
    const creatures = (await page.evaluate(() => window.__mc.creatures())).filter(
      (c) => c.species === SNARLSTUMP,
    );
    expect(creatures.length).toBeGreaterThan(0);
    // Outside both aggro radii: nobody chases yet.
    expect(creatures.every((c) => c.target === null)).toBe(true);
  });
});
