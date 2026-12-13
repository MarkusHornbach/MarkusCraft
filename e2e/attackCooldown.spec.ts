// Balance 1a AC1.3: the buffered press and the cooldown arc, through real mouse input.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { setPlayer, step, whenIdle } from './game';

const SNARLSTUMP = 3;
/** One simulation step in ms (60 Hz). */
const STEP_MS = 1000 / 60;
/** The stone sword: 6 damage, 650 ms (39 steps) between hits. */
const SWORD_DAMAGE = 6;
const SWORD_STEPS = 39;

interface Row {
  id: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
}

async function snarl(page: Page): Promise<Row | undefined> {
  return page.evaluate(
    (species) => window.__mc.creatures().find((c) => c.species === species),
    SNARLSTUMP,
  );
}

async function health(page: Page): Promise<number | null> {
  return (await snarl(page))?.health ?? null;
}

function cooldown(page: Page): Promise<{ readyInMs: number; buffered: boolean }> {
  return page.evaluate(() => window.__mc.attackCooldown());
}

/** Stands two blocks from the Snarlstump, aiming at it, from whichever side works. */
async function closeIn(page: Page): Promise<void> {
  const c = await snarl(page);
  if (!c) throw new Error('no Snarlstump');
  for (const [dx, dz] of [
    [0, 2],
    [2, 0],
    [0, -2],
    [-2, 0],
  ]) {
    await setPlayer(page, { x: c.x + dx, y: c.y, z: c.z + dz, mode: 'walk' });
    await step(page, 0);
    if (!(await page.evaluate((id) => window.__mc.aimAt(id), c.id))) continue;
    const target = await page.evaluate(() => window.__mc.target());
    if (target.kind === 'creature' && target.id === c.id) return;
  }
  throw new Error('the Snarlstump cannot be aimed at from any side');
}

/** Steps until the cooldown has `ms` left (to the step), keeping the aim. */
async function stepUntilLeft(page: Page, ms: number): Promise<void> {
  const left = (await cooldown(page)).readyInMs;
  const n = Math.round((left - ms) / STEP_MS);
  if (n > 0) await step(page, n);
  await closeIn(page);
}

/** The arena with the stone sword in hand, invulnerable, a strong Snarlstump nearby. */
async function openArena(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=arena');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await page.evaluate(() => window.__mc.devTools(true));
  await page.locator('.dev-invulnerable').click();
  await page.getByRole('button', { name: 'Single strong Snarlstump', exact: true }).click();
  await page.evaluate(() => window.__mc.devTools(false));
  await step(page, 6);
  await whenIdle(page);
  await page.keyboard.press('Digit1');
  await page.mouse.move(480, 270);
}

test('Balance 1a AC1.3: a press 200 ms early lands at the ready time, 400 ms early is dropped, held hits each ready time; the arc fills', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openArena(page);
  const full = await health(page);
  expect(full).toBe(40);
  expect(await page.locator('.attack-arc').isVisible()).toBe(false);

  // A click on a ready weapon hits at once; the arc appears, nearly empty.
  await closeIn(page);
  await page.mouse.click(480, 270);
  expect(await health(page)).toBe(40 - SWORD_DAMAGE);
  const after = await cooldown(page);
  expect(after.readyInMs).toBeGreaterThan(600);
  await step(page, 1);
  await whenIdle(page);
  await expect(page.locator('.attack-arc')).toBeVisible();

  // Halfway the arc is half full: the reference picture of the crosshair with the arc.
  await step(page, Math.round(SWORD_STEPS / 2) - 1);
  await closeIn(page);
  const fill = await page
    .locator('.attack-arc')
    .evaluate((e) => parseFloat(getComputedStyle(e).getPropertyValue('--fill')));
  expect(fill).toBeGreaterThanOrEqual(40);
  expect(fill).toBeLessThanOrEqual(60);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('attack-arc.png', {
    clip: { x: 420, y: 210, width: 120, height: 120 },
  });

  // 200 ms before ready: buffered, nothing yet; it lands at the ready time.
  await stepUntilLeft(page, 200);
  await page.mouse.click(480, 270);
  expect(await cooldown(page)).toMatchObject({ buffered: true });
  expect(await health(page)).toBe(40 - SWORD_DAMAGE);
  await stepUntilLeft(page, STEP_MS);
  await step(page, 2);
  expect(await health(page)).toBe(40 - 2 * SWORD_DAMAGE);
  expect((await cooldown(page)).buffered).toBe(false);

  // 400 ms before ready: older than 300 ms at the ready time, so dropped; no late hit.
  await stepUntilLeft(page, 400);
  await page.mouse.click(480, 270);
  expect((await cooldown(page)).buffered).toBe(true);
  await stepUntilLeft(page, STEP_MS);
  await step(page, 6);
  expect((await cooldown(page)).buffered).toBe(false);
  expect(await health(page)).toBe(40 - 2 * SWORD_DAMAGE);
  // Ready and not pressed: the arc is gone.
  await whenIdle(page);
  await expect(page.locator('.attack-arc')).toBeHidden();

  // Held: a hit at once, then one at each ready time.
  await closeIn(page);
  await page.mouse.down();
  expect(await health(page)).toBe(40 - 3 * SWORD_DAMAGE);
  for (let hit = 4; hit <= 5; hit++) {
    await stepUntilLeft(page, STEP_MS);
    await step(page, 1);
    expect(await health(page)).toBe(40 - hit * SWORD_DAMAGE);
  }
  await page.mouse.up();
});
