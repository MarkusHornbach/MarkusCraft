// Lab 1b: the dev tools panel of lab worlds (open and close, give, heal, invulnerable,
// camps, time, jumps) by mouse, touch and controller.
import type { Page } from '@playwright/test';
import { BLOCK_SOLID, Block } from '../src/world/blocks';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario } from '../src/scenarios/resolve';
import type { ResolvedScenario } from '../src/scenarios/types';
import { expect, test } from './fixtures';
import {
  createWorld,
  getBlock,
  getState,
  give,
  openMenu,
  pauseWithMouse,
  step,
  untilPlaying,
  whenIdle,
} from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

const SETTINGS_KEY = 'markuscraft.settings.v1';
const STONE = 3;
const DIRT = 2;
const STONE_PICKAXE = 262;
const RAW_MEAT = 268;
const TUFTHOP = 1;
const BRAMBLEBUCK = 2;
const SNARLSTUMP = 3;
const CRAGKEEPER = 4;
/** DROWN_INTERVAL_MS in steps. */
const DROWN_STEPS = 120;
const VOID_Y = -20;

async function storeSmall(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try {
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(
          key,
          JSON.stringify({ renderDistance: 2, mouseSensitivity: 1, fov: 75 }),
        );
      }
    } catch {
      // A page without storage needs nothing.
    }
  }, SETTINGS_KEY);
}

async function untilReady(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 30_000,
  });
}

/** A lab world in test mode with the panel open. */
async function openPanel(page: Page, id: string): Promise<ResolvedScenario> {
  await page.goto(`/?test=1&lab=${id}`);
  await untilReady(page);
  // One creature tick: the sim lists the scenario's camps (the camp jumps look for them).
  await step(page, 3);
  await page.evaluate(() => window.__mc.devTools(true));
  await page.locator('.dev-panel:not(.hidden)').waitFor();
  const scenario = scenarioById(id);
  if (!scenario) throw new Error(`no scenario ${id}`);
  return resolveScenario(scenario);
}

function count(slots: Awaited<ReturnType<typeof getState>>['inventory']['slots'], item: number) {
  return slots.reduce((n, s) => n + (s && s.item === item ? s.count : 0), 0);
}

async function message(page: Page): Promise<string> {
  return (await getState(page)).devTools?.message ?? '';
}

test.describe('Lab 1b: opening the panel', () => {
  test('AC6.1: F4 opens and closes it in a lab world only', async ({ page }) => {
    await page.goto('/?test=1&lab=fall');
    await untilReady(page);
    expect((await getState(page)).devTools).toEqual({
      open: false,
      invulnerable: false,
      message: '',
      map: { revealAll: false, layers: {}, ring: null, focus: null },
      zoneOutlines: 0,
    });
    await page.keyboard.press('F4');
    let s = await getState(page);
    expect(s.ui.screen).toBe('devtools');
    expect(s.devTools?.open).toBe(true);
    await expect(page.locator('.dev-panel')).toBeVisible();
    await expect(page.locator('.hud')).toBeHidden();
    await page.keyboard.press('F4');
    expect((await getState(page)).ui.screen).toBe('play');
    await page.keyboard.press('F4');
    await page.keyboard.press('Escape');
    s = await getState(page);
    expect(s.ui.screen).toBe('play');
    expect(s.devTools?.open).toBe(false);
    await page.keyboard.press('F4');
    await page.locator('.dev-close').click();
    expect((await getState(page)).ui.screen).toBe('play');

    // A normal test world: F4 does nothing.
    await page.goto('/?test=1');
    await untilReady(page);
    await page.keyboard.press('F4');
    s = await getState(page);
    expect(s.ui.screen).toBe('play');
    expect(s.devTools).toBeNull();
    await expect(page.locator('.dev-panel')).toHaveCount(0);
  });

  test('AC6.1: the pause menu has "Dev tools" in lab worlds only', async ({ page }) => {
    test.setTimeout(120_000);
    await storeSmall(page);
    await page.goto('/?lab=fall');
    await untilReady(page);
    expect((await getState(page)).ui.screen).toBe('pause');
    // The controls list names the key.
    await expect(page.locator('.pause-screen dt', { hasText: 'F4' })).toHaveCount(1);
    await page.locator('.pause-screen .dev-tools-button').click();
    await page.waitForFunction(() => window.__mc.getState().ui.screen === 'devtools');
    expect((await getState(page)).paused).toBe(false);
    await page.keyboard.press('Escape');
    // Closing asks for the mouse again, as after the inventory.
    await untilPlaying(page);
    expect((await getState(page)).ui.screen).toBe('play');

    await openMenu(page);
    await createWorld(page, { mode: 'gathering' });
    await pauseWithMouse(page);
    await expect(page.locator('.pause-screen .play-button')).toBeVisible();
    await expect(page.locator('.pause-screen .dev-tools-button')).toHaveCount(0);
    await expect(page.locator('.pause-screen dt', { hasText: 'F4' })).toHaveCount(0);
    await page.keyboard.press('F4');
    expect((await getState(page)).ui.screen).toBe('pause');
  });
});

test.describe('Lab 1b: the tools', () => {
  test('AC6.2: "Give" adds one stack of a block, a tool and a food; full says so', async ({
    page,
  }) => {
    await openPanel(page, 'fall');
    const before = (await getState(page)).inventory.slots;
    await page.locator(`.dev-item[data-item="${DIRT}"]`).click();
    await page.locator(`.dev-item[data-item="${STONE_PICKAXE}"]`).click();
    await page.locator(`.dev-item[data-item="${RAW_MEAT}"]`).click();
    const after = (await getState(page)).inventory.slots;
    expect(count(after, DIRT)).toBe(count(before, DIRT) + 99);
    expect(count(after, STONE_PICKAXE)).toBe(count(before, STONE_PICKAXE) + 1);
    expect(count(after, RAW_MEAT)).toBe(count(before, RAW_MEAT) + 99);
    expect(await message(page)).toBe('Given: 99 Raw meat');
    await expect(page.locator('.dev-message')).toHaveText('Given: 99 Raw meat');

    // A full inventory takes nothing and says so.
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 99 * 36);
    const full = (await getState(page)).inventory.slots;
    await page.locator(`.dev-item[data-item="${DIRT}"]`).click();
    expect((await getState(page)).inventory.slots).toEqual(full);
    expect(await message(page)).toBe('Inventory full');
  });

  test('AC6.3: "Heal" fills health; invulnerable takes no fall or drowning', async ({ page }) => {
    test.setTimeout(120_000);
    const r = await openPanel(page, 'fall');
    await page.evaluate(() => window.__mc.setHealth(5));
    await page.locator('.dev-heal').click();
    expect((await getState(page)).health).toBe(20);

    const invulnerable = page.locator('.dev-invulnerable');
    await expect(invulnerable).toHaveAttribute('aria-checked', 'false');
    await invulnerable.click();
    await expect(invulnerable).toHaveAttribute('aria-checked', 'true');
    expect((await getState(page)).devTools?.invulnerable).toBe(true);
    await page.evaluate(() => window.__mc.devTools(false));

    // A 20-block fall beside the pillar (the ground there is at the spawn's height).
    const ground = r.stand.y - 12;
    const drop = async () => {
      await page.evaluate((p) => window.__mc.setPlayer({ x: p.x + 1, y: p.y, z: p.z }), {
        ...r.pose,
        y: ground + 20,
      });
      for (let i = 0; i < 200; i++) {
        await step(page, 5);
        if ((await getState(page)).player.y <= ground + 0.001) break;
      }
      expect((await getState(page)).player.y).toBeCloseTo(ground, 3);
    };
    await drop();
    expect((await getState(page)).health).toBe(20);

    // Switched off, damage works again.
    await page.evaluate(() => window.__mc.devTools(true));
    await page.locator('.dev-invulnerable').click();
    expect((await getState(page)).devTools?.invulnerable).toBe(false);
    await page.evaluate(() => window.__mc.devTools(false));
    await drop();
    expect((await getState(page)).health).toBe(4);

    // A full drowning in the pool: the breath runs out, the ticks take nothing.
    await openPanel(page, 'drown');
    await page.locator('.dev-invulnerable').click();
    await page.evaluate(() => window.__mc.devTools(false));
    for (let i = 0; i < 40 && (await getState(page)).breath > 0; i++) await step(page, 60);
    expect((await getState(page)).breath).toBe(0);
    await step(page, 4 * DROWN_STEPS);
    let s = await getState(page);
    expect(s.breath).toBe(0);
    expect(s.health).toBe(20);
    expect(s.dead).toBe(false);
    // Off again, the next tick costs.
    await page.evaluate(() => window.__mc.devTools(true));
    await page.locator('.dev-invulnerable').click();
    await page.evaluate(() => window.__mc.devTools(false));
    await step(page, DROWN_STEPS + 1);
    s = await getState(page);
    expect(s.health).toBeLessThan(20);
  });

  test('AC6.4: invulnerable, the void puts the player back at the start, alive', async ({
    page,
  }) => {
    const r = await openPanel(page, 'fall');
    await page.locator('.dev-invulnerable').click();
    await page.evaluate(() => window.__mc.devTools(false));
    await page.evaluate((y) => window.__mc.setPlayer({ x: 0.5, y, z: 0.5 }), VOID_Y - 2);
    await step(page, 2);
    const s = await getState(page);
    expect(s.dead).toBe(false);
    expect(s.health).toBe(20);
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch'] as const) {
      expect(Math.abs(s.player[key] - r.pose[key]), key).toBeLessThan(0.01);
    }
  });

  test('AC6.5: a camp button places a camp ahead; over the sea there is no land', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPanel(page, 'hunting');
    // Facing south (+z), away from the scenario's camps.
    await page.evaluate(() => window.__mc.setPlayer({ yaw: Math.PI }));
    for (const [species, selector] of [
      [TUFTHOP, '.dev-camp[data-species="1"]'],
      [BRAMBLEBUCK, '.dev-camp[data-species="2"]'],
    ] as const) {
      const before = new Set((await page.evaluate(() => window.__mc.camps())).map((c) => c.id));
      await page.locator(selector).click();
      // The sim lists a new camp after its next tick (every third step).
      await step(page, 3);
      const added = (await page.evaluate(() => window.__mc.camps())).filter(
        (c) => !before.has(c.id),
      );
      expect(added).toHaveLength(1);
      const camp = added[0];
      expect(camp.species).toBe(species);
      const p = (await getState(page)).player;
      expect(Math.hypot(camp.x + 0.5 - p.x, camp.z + 0.5 - p.z)).toBeLessThanOrEqual(13);
      // Its creatures appear within 16 blocks once stepped.
      let near = 0;
      for (let i = 0; i < 20 && near === 0; i++) {
        await step(page, 30);
        near = await page.evaluate(
          ([sp, x, z]) =>
            window.__mc
              .creatures()
              .filter((k) => k.species === sp && Math.hypot(k.x - x, k.z - z) <= 16).length,
          [species, camp.x + 0.5, camp.z + 0.5] as const,
        );
      }
      expect(near).toBeGreaterThan(0);
    }

    // Out at sea to the west, facing further out.
    await page.evaluate(() =>
      window.__mc.setPlayer({ x: -30.5, y: 70, z: 0.5, yaw: Math.PI / 2, pitch: 0 }),
    );
    const before = (await page.evaluate(() => window.__mc.camps())).length;
    await page.locator('.dev-camp[data-species="1"]').click();
    expect(await message(page)).toBe('No land ahead');
    expect((await page.evaluate(() => window.__mc.camps())).length).toBe(before);
  });

  test('Phase 9D1 AC7.2: both Snarlstump camp buttons place a camp of their tier', async ({
    page,
  }) => {
    await openPanel(page, 'snarlstumps');
    // Facing south-west (+z), away from the scenario's camps (north-east and south-west).
    await page.evaluate(() => window.__mc.setPlayer({ yaw: Math.PI }));
    for (const tier of [1, 2]) {
      const before = new Set((await page.evaluate(() => window.__mc.camps())).map((c) => c.id));
      // The camp of the tier, not Balance 1a's single foe (which carries `data-count`).
      await page
        .locator(`.dev-camp[data-species="${SNARLSTUMP}"][data-tier="${tier}"]:not([data-count])`)
        .click();
      await step(page, 3);
      const added = (await page.evaluate(() => window.__mc.camps())).filter(
        (c) => !before.has(c.id),
      );
      expect(added).toHaveLength(1);
      expect(added[0].species).toBe(SNARLSTUMP);
      expect(added[0].tier).toBe(tier);
    }
    await expect(page.locator('.dev-camp')).toHaveText([
      'Tufthop camp',
      'Bramblebuck camp',
      'Snarlstump camp',
      'Strong snarlstump camp',
      'Single Snarlstump',
      'Single strong Snarlstump',
      'Cragkeeper camp',
      'Strong Cragkeeper camp',
    ]);
  });

  test('Phase 9E1 AC8.2: "Cragkeeper camp" places a guard camp; "Guarded chamber" lands on the stair', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPanel(page, 'cragkeeper');
    // From the scenario's start the chamber below is the nearest: the jump is there.
    const jump = page.locator('.dev-jump', { hasText: 'Guarded chamber' });
    await expect(jump).toBeEnabled();
    const start = (await getState(page)).player;
    await page.evaluate(() => window.__mc.setPlayer({ y: 120 }));
    await jump.click();
    expect(await message(page)).toBe('Jumped: Guarded chamber');
    const landed = (await getState(page)).player;
    expect([Math.floor(landed.x), Math.floor(landed.y), Math.floor(landed.z)]).toEqual([
      Math.floor(start.x),
      Math.floor(start.y),
      Math.floor(start.z),
    ]);
    const before = new Set((await page.evaluate(() => window.__mc.camps())).map((c) => c.id));
    await page.locator(`.dev-camp[data-species="${CRAGKEEPER}"][data-tier="1"]`).click();
    expect(await message(page)).toBe('Cragkeeper camp placed');
    await step(page, 3);
    const added = (await page.evaluate(() => window.__mc.camps())).filter((c) => !before.has(c.id));
    expect(added).toHaveLength(1);
    expect(added[0].species).toBe(CRAGKEEPER);
    expect(added[0].tier).toBe(1);
    // Its home is the chamber's guard cell; the chamber's centre is the shaft's log column
    // beside the stair step (Balance 1a, `guardSiteAt`), within one of the player's cell.
    const [cx, cz] = [added[0].x + 2, added[0].z - 2];
    expect(Math.abs(cx - Math.floor(landed.x))).toBeLessThanOrEqual(1);
    expect(Math.abs(cz - Math.floor(landed.z))).toBeLessThanOrEqual(1);
    expect(await getBlock(page, cx, Math.floor(landed.y), cz)).toBe(Block.LOG);
  });

  test('Phase 9D1 AC7.2: the Snarlstump camp jump faces a natural hostile camp', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPanel(page, 'snarlstumps');
    const jump = page.locator('.dev-jump', { hasText: 'Snarlstump camp' });
    // Seed 1337: the nearest natural camp lies within 256 of the spawn (none within 150, so
    // "None nearby" is the unit test's: `devTools.test.ts`).
    await expect(jump).toBeEnabled();
    await jump.click();
    expect(await message(page)).toBe('Jumped: Snarlstump camp');
    await whenIdle(page);
    await step(page, 3);
    const p = (await getState(page)).player;
    const natural = (await page.evaluate(() => window.__mc.camps(16))).filter(
      (c) => c.species === SNARLSTUMP && c.id < 2 ** 46,
    );
    expect(natural.length).toBeGreaterThan(0);
    const c = natural[0];
    // Facing it: the view (−sin yaw, −cos yaw) points at the camp's centre.
    const dx = c.x + 0.5 - p.x;
    const dz = c.z + 0.5 - p.z;
    const len = Math.hypot(dx, dz);
    expect((-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / len).toBeGreaterThan(0.95);
  });

  test('AC6.6: each time button sets the time of day', async ({ page }) => {
    await openPanel(page, 'caves');
    const buttons = page.locator('.dev-time');
    await expect(buttons).toHaveText(['Sunrise', 'Noon', 'Sunset', 'Midnight']);
    for (const [i, time] of [0, 0.25, 0.5, 0.75].entries()) {
      await buttons.nth(i).click();
      expect(Math.abs((await getState(page)).time - time)).toBeLessThan(0.01);
    }
  });

  for (const id of ['caves', 'hunting']) {
    test(`AC6.7: every jump in ${id} lands on a standable cell or says why not`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const r = await openPanel(page, id);
      const jumps = page.locator('.dev-jump');
      expect(await jumps.count()).toBe(9);
      for (let i = 0; i < 8; i++) {
        // The scenario's start each time: the targets are searched from there.
        await page.evaluate(() => window.__mc.devTools(true));
        await jumps.nth(0).click();
        const jump = jumps.nth(i);
        const name = (await jump.locator('.dev-jump-name').textContent()) ?? '';
        if (await jump.isDisabled()) {
          await expect(jump.locator('.dev-jump-line'), name).toHaveText('None nearby');
          continue;
        }
        await jump.click();
        expect(await message(page)).toBe(`Jumped: ${name}`);
        await whenIdle(page);
        const p = (await getState(page)).player;
        const x = Math.floor(p.x);
        const z = Math.floor(p.z);
        const y = Math.round(p.y);
        expect(Math.abs(p.y - y), name).toBeLessThan(1e-6);
        for (const [dy, solid] of [
          [0, false],
          [1, false],
          [-1, true],
        ] as const) {
          const block = await getBlock(page, x, y + dy, z);
          expect(BLOCK_SOLID[block] === 1, `${name} ${dy}`).toBe(solid);
          if (!solid) expect(block, `${name} ${dy}`).not.toBe(Block.WATER);
        }
        if (i === 0) {
          for (const key of ['x', 'y', 'z', 'yaw', 'pitch'] as const) {
            expect(Math.abs(p[key] - r.pose[key]), key).toBeLessThan(0.01);
          }
        }
        // Standing there: no fall, no damage.
        await step(page, 30);
        expect((await getState(page)).player.y, name).toBeCloseTo(y, 3);
      }
      expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
    });
  }
});

test.describe('Lab 1b: touch and controller', () => {
  test('AC6.8: reference dev-panel (960 × 540)', async ({ page }) => {
    await openPanel(page, 'hunting');
    await whenIdle(page);
    await expect(page).toHaveScreenshot('dev-panel.png', { maxDiffPixelRatio: 0.05 });
  });

  test.describe('touch', () => {
    test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

    test('AC6.8: on a phone (reference dev-panel-touch) the pause menu opens the panel and every button works', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await withoutFullscreen(page);
      await storeSmall(page);
      await page.goto('/?lab=hunting');
      await untilReady(page);
      await page.locator('.pause-screen .dev-tools-button').tap();
      await page.waitForFunction(() => window.__mc.getState().ui.screen === 'devtools');
      const s = await getState(page);
      expect(s.touch).toBe(true);
      expect(s.paused).toBe(false);
      // The panel fits the phone's width; its buttons wrap.
      const box = await page.locator('.dev-panel-body').boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(640);
      }
      await expect(page).toHaveScreenshot('dev-panel-touch.png', { maxDiffPixelRatio: 0.05 });
      // Every button can be scrolled to and tapped: each answers in the panel's line.
      // Kit 1b: not the hidden "Story" section's switch (no story here).
      const buttons = page.locator('.dev-panel button:not(.dev-close):not(.dev-zone-outlines)');
      const n = await buttons.count();
      expect(n).toBeGreaterThan(40);
      for (let i = 0; i < n; i++) {
        const b = buttons.nth(i);
        // A jump this world has not got from here is disabled with its reason.
        if (await b.isDisabled()) {
          await expect(b.locator('.dev-jump-line')).toHaveText('None nearby');
          continue;
        }
        await b.scrollIntoViewIfNeeded();
        await page.evaluate(() => {
          const line = document.querySelector('.dev-message');
          if (line) line.textContent = '';
        });
        await b.tap();
        // A jump closes nothing; time buttons say nothing but set the time.
        const cls = (await b.getAttribute('class')) ?? '';
        if (!cls.includes('dev-time')) {
          await page.waitForFunction(
            () => (document.querySelector('.dev-message')?.textContent ?? '') !== '',
          );
        }
      }
      await page.locator('.dev-close').tap();
      expect((await getState(page)).ui.screen).toBe('play');
    });
  });

  test('AC6.8: the controller reaches every button and B closes', async ({ page }) => {
    test.setTimeout(180_000);
    await installFakePads(page);
    await page.goto('/?test=1&lab=hunting');
    await untilReady(page);
    const pad = new Pad(page);
    await step(page, 3);
    await pad.connect();
    // A small look with the right stick makes the controller the active source.
    await pad.stickFor('right', 0.6, 0, 2);
    await page.waitForFunction(() => document.querySelector('.pad-active') !== null);
    await page.evaluate(() => window.__mc.devTools(true));
    await page.waitForFunction(() => window.__mc.getState().ui.focus !== undefined);
    // The default focus is the first "Give" button.
    expect((await getState(page)).ui.focus).toBe('Give Grass');
    // Every enabled button, in document order, reached by the D-pad as a player would.
    const targets = await page.evaluate(() =>
      // Kit 1b: the hidden "Story" section's switch is no target outside story worlds.
      [...document.querySelectorAll<HTMLButtonElement>('.dev-panel button:not(:disabled)')]
        .filter((b) => b.closest('[hidden]') === null)
        .map((b) => {
          const label =
            b.getAttribute('aria-label') ?? (b.textContent ?? '').replace(/\s+/g, ' ').trim();
          const section = b.closest('.dev-section')?.classList[1];
          const index = [...(b.parentElement?.children ?? [])].indexOf(b) + 1;
          const selector = section ? `.${section} .dev-row > :nth-child(${index})` : '.dev-close';
          return { label, selector };
        }),
    );
    // Phase 9D1 added five: "Give" heartwood and its block, two camps, one jump. Phase 9E1
    // four: "Give" the two swords and salve moss, the Cragkeeper camp ("Guarded chamber"
    // is disabled here: none within 256). Map 1a sixteen: "Reveal all", one per layer, five
    // rings, four focus buttons. Map 1b nine: one per new layer (animal1, animal2, players,
    // spawn, borders, target, self), two focus buttons (the animal camps). Kit 1b five:
    // "Give" the three wardstones, one per new layer (zones, marks). Kit 1c two: "Give" the
    // two signs. Balance 1a four: "Single Snarlstump", "Single strong Snarlstump", "Strong
    // Cragkeeper camp", "Clear creatures". Story 2a one: "Give" Emberglass. Camp 1a one: "Give" Campfire.
    // Camp 1b one: the layer "respawn". Trial 1a one: "Give" the plate. Trial 1f one: "Give" the slate.
    // Trial 1h two: "Give" the lamps. Story 3 H5 one: "Give" the Tor key.
    expect(targets.length).toBe(105);
    const focus = async () => (await getState(page)).ui.focus ?? '';
    for (const { label, selector } of targets) {
      await focusOn(page, pad, selector);
      expect(await focus()).toBe(label);
    }

    // A on a time button works; B closes.
    await page.evaluate(() => window.__mc.setTime(0.1));
    await focusOn(page, pad, '.dev-times .dev-time:nth-child(2)');
    expect(await focus()).toBe('Noon');
    await pad.tap(BUTTON.A);
    expect(Math.abs((await getState(page)).time - 0.25)).toBeLessThan(0.01);
    await pad.tap(BUTTON.B);
    expect((await getState(page)).ui.screen).toBe('play');
  });
});

test.describe('Map 1a: the Map section', () => {
  test('AC6.1: reveal all, force and hide a layer, ring and focus act on the next draw', async ({
    page,
  }) => {
    await openPanel(page, 'map');
    const radar = async () => {
      const r = (await getState(page)).radar;
      if (!r) throw new Error('no radar');
      return r;
    };
    const layer = async (key: string) => (await radar()).layers.find((l) => l.key === key);
    const close = async () => {
      await page.evaluate(() => window.__mc.devTools(false));
      await step(page, 20);
    };
    // Chapter 7 is open (task 27 tracked, no focus): all six layers are revealed.
    expect((await layer('coal'))?.state).toBe('revealed');
    const coal = page.locator('.dev-map-layer[data-layer="coal"]');
    await expect(coal).toHaveText('Coal: Auto');
    await coal.click();
    await expect(coal).toHaveText('Coal: Force');
    expect(await message(page)).toBe('Map layer coal: Force');
    await page.locator('.dev-map-layer[data-layer="iron"]').click();
    await page.locator('.dev-map-layer[data-layer="iron"]').click();
    await expect(page.locator('.dev-map-layer[data-layer="iron"]')).toHaveText('Iron: Hide');
    await page.getByRole('button', { name: 'Ring: 2' }).click();
    await page.getByRole('button', { name: 'Focus: Coal' }).click();
    await expect(page.getByRole('button', { name: 'Focus: Coal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect((await getState(page)).devTools?.map).toEqual({
      revealAll: false,
      layers: { coal: 'force', iron: 'hide' },
      ring: 2,
      focus: 'coal',
    });
    const draws = (await radar()).draws;
    await close();
    let r = await radar();
    expect(r.draws).toBeGreaterThan(draws);
    expect(r.focus).toBe('coal');
    expect(r.layers.find((l) => l.key === 'coal')?.state).toBe('forced');
    expect(r.layers.find((l) => l.key === 'iron')?.state).toBe('hidden');
    expect(r.entries.some((e) => e.kind === 'iron')).toBe(false);
    expect(r.entries.some((e) => e.kind === 'coal')).toBe(true);

    // Iron back to Auto, "Reveal all" on and no focus.
    await page.evaluate(() => window.__mc.devTools(true));
    await page.locator('.dev-map-layer[data-layer="iron"]').click();
    await expect(page.locator('.dev-map-layer[data-layer="iron"]')).toHaveText('Iron: Auto');
    await page.locator('.dev-map-reveal').click();
    await expect(page.locator('.dev-map-reveal')).toHaveText('Reveal all: on');
    await page.getByRole('button', { name: 'Focus: None' }).click();
    await close();
    r = await radar();
    expect(r.focus).toBeNull();
    expect(r.layers.find((l) => l.key === 'iron')?.state).toBe('revealed');
    // A restart of the world puts everything back to automatic.
    await page.goto('/?test=1&lab=map');
    await untilReady(page);
    expect((await getState(page)).devTools?.map).toEqual({
      revealAll: false,
      layers: {},
      ring: null,
      focus: null,
    });
  });
});
