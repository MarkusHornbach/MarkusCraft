// Polish 3: the combat readout from `?lab=readout`: the target frame (look, hide timer, wall,
// hits, tones, "Defeated", "Strong"), the floating numbers, where it never shows, the DOM
// writes, the layout at three sizes, the references (AC2.3–AC2.7, AC3.2, AC3.3, AC5.1).
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import {
  getState,
  pauseWithMouse,
  setBlock,
  setPlayer,
  step,
  storeSmallSettings,
  untilPlaying,
  whenIdle,
} from './game';
import { untilReady } from './labHelpers';
import { BUTTON, Pad, installFakePads } from './gamepad';
import { TOUCH_DEVICE, swipe } from './touch';

const SNARLSTUMP = 3;
const STEPS_PER_S = 60;
/** `TARGET_FRAME_HIDE_MS` (4 s) in steps. */
const HIDE_STEPS = 240;

interface Row {
  id: number;
  species: number;
  x: number;
  y: number;
  z: number;
  state: string;
  tier: number;
}

type Frame = Awaited<ReturnType<typeof frame>>;

function frame(page: Page) {
  return page.evaluate(() => window.__mc.targetFrame());
}

function numbers(page: Page) {
  return page.evaluate(() => window.__mc.floatNumbers());
}

function snarls(page: Page): Promise<Row[]> {
  return page.evaluate(
    (species) =>
      window.__mc.creatures().filter((c) => c.species === species && c.state !== 'dying'),
    SNARLSTUMP,
  );
}

async function openReadout(page: Page, extra = ''): Promise<void> {
  await page.goto(`/?test=1&lab=readout&health=on${extra}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 3);
  await whenIdle(page);
}

/** The scenario's Snarlstump (the only one). */
async function theSnarl(page: Page): Promise<Row> {
  const [snarl] = await snarls(page);
  if (!snarl) throw new Error('no Snarlstump');
  return snarl;
}

async function aimAt(page: Page, id: number): Promise<void> {
  expect(await page.evaluate((cid) => window.__mc.aimAt(cid), id)).toBe(true);
}

/** The dev tools' "Invulnerable": a fight in the lab never ends in a death. */
async function invulnerable(page: Page): Promise<void> {
  await page.evaluate(() => window.__mc.devTools(true));
  await page.locator('.dev-invulnerable').click();
  await page.evaluate(() => window.__mc.devTools(false));
  expect((await getState(page)).devTools?.invulnerable).toBe(true);
}

/** Stands two blocks from the creature (+z side), aiming at it. */
async function closeIn(page: Page, id: number): Promise<void> {
  const c = (await snarls(page)).find((r) => r.id === id);
  if (!c) throw new Error('creature gone');
  await setPlayer(page, { x: c.x, y: c.y, z: c.z + 2, mode: 'walk' });
  await step(page, 0);
  await aimAt(page, id);
  const target = await page.evaluate(() => window.__mc.target());
  expect(target).toMatchObject({ kind: 'creature', id });
}

/** One hit with the item in bar slot `slot` (1–9), after its cooldown has passed. */
async function hitWith(page: Page, id: number, slot: number): Promise<void> {
  await page.keyboard.press(`Digit${slot}`);
  await step(page, STEPS_PER_S);
  await closeIn(page, id);
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  await step(page, 1);
}

test('Polish 3 AC2.3 AC5.1: the frame shows the Snarlstump looked at from 13 blocks, keeps it 4 s after looking away, a wall hides the look', async ({
  page,
}) => {
  await openReadout(page);
  const state = await getState(page);
  expect(state.lab?.id).toBe('readout');
  expect(state.health).toBe(13);
  await expect(page.locator('.health-count')).toHaveText('13 / 20');
  const snarl = await theSnarl(page);
  const p = state.player;
  const distance = Math.hypot(snarl.x - p.x, snarl.z - p.z);
  expect(distance).toBeGreaterThan(10);
  expect(distance).toBeLessThan(16);
  await aimAt(page, snarl.id);
  await step(page, 1);
  expect(await frame(page)).toMatchObject({
    id: snarl.id,
    name: 'Snarlstump',
    health: 27,
    max: 27,
    tone: 'green',
    defeated: false,
  });
  await expect(page.locator('.target-frame.visible .target-name')).toHaveText('Snarlstump');
  await expect(page.locator('.target-count')).toHaveText('27 / 27');
  // The sky: kept for 4 s of simulation time after the last look, then hidden.
  await setPlayer(page, { pitch: 1.3 });
  await step(page, HIDE_STEPS);
  expect((await frame(page))?.id).toBe(snarl.id);
  await step(page, 2);
  expect(await frame(page)).toBeNull();
  await expect(page.locator('.target-frame.visible')).toHaveCount(0);
  // A stone wall between: the look stops at it.
  const at = await theSnarl(page);
  const me = (await getState(page)).player;
  const wx = Math.floor((me.x + at.x) / 2);
  const wz = Math.floor((me.z + at.z) / 2);
  const fy = Math.floor(me.y);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dy = 0; dy <= 3; dy++) await setBlock(page, wx + dx, fy + dy, wz + dz, Block.STONE);
    }
  }
  await aimAt(page, at.id);
  await step(page, 1);
  expect(await frame(page)).toBeNull();
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dy = 0; dy <= 3; dy++) await setBlock(page, wx + dx, fy + dy, wz + dz, Block.AIR);
    }
  }
  await aimAt(page, at.id);
  await step(page, 1);
  expect((await frame(page))?.id).toBe(at.id);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Polish 3 AC2.4 AC3.2: hits set the frame and raise numbers; the tones; the kill reads "Defeated", hidden 1 s later', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openReadout(page);
  await invulnerable(page);
  const { id } = await theSnarl(page);
  const tones: [number, string][] = [];
  const view = page.viewportSize() ?? { width: 960, height: 540 };

  // Stone sword (6): 27 → 21; one live "-6" near the creature's head, above the centre.
  await hitWith(page, id, 1);
  let f: Frame = await frame(page);
  expect(f).toMatchObject({ id, health: 21, max: 27 });
  tones.push([27, 'green']);
  await expect(page.locator('.target-count')).toHaveText('21 / 27');
  expect(await numbers(page)).toEqual([{ text: '-6', kind: 'hit' }]);
  const label = await page.locator('.float-number.visible').evaluate((node) => {
    const style = (node as HTMLElement).style;
    return { left: parseFloat(style.left), top: parseFloat(style.top) };
  });
  // aimAt looks at the box's centre: the head lies straight above the crosshair.
  expect(Math.abs(label.left - view.width / 2)).toBeLessThanOrEqual(40);
  expect(label.top).toBeLessThan(view.height / 2);
  expect(view.height / 2 - label.top).toBeLessThan(view.height / 2);
  // The label writes the page only at its start and its end: none while it rises.
  await page.evaluate(() => {
    const w = window as unknown as { __floatWrites: number };
    w.__floatWrites = 0;
    const root = document.querySelector('.float-numbers');
    if (!root) throw new Error('no float numbers');
    new MutationObserver((records) => {
      w.__floatWrites += records.length;
    }).observe(root, { attributes: true, childList: true, subtree: true, characterData: true });
  });
  const writes = () =>
    page.evaluate(() => (window as unknown as { __floatWrites: number }).__floatWrites);
  await step(page, 40);
  expect(await writes()).toBe(0);
  expect(await numbers(page)).toHaveLength(1);
  // Gone after 0.8 s of simulation time (48 steps from the hit, one stepped before).
  await step(page, 8);
  expect(await numbers(page)).toEqual([]);
  expect(await writes()).toBe(1);

  // Iron sword (8): 13; the hand (1): 12, yellow; stone sword: 6, red.
  await hitWith(page, id, 2);
  expect((await frame(page))?.health).toBe(13);
  await hitWith(page, id, 5);
  f = await frame(page);
  expect(f).toMatchObject({ health: 12, tone: 'yellow' });
  tones.push([12, 'yellow']);
  await expect(page.locator('.target-frame')).toHaveAttribute('data-tone', 'yellow');
  await hitWith(page, id, 1);
  f = await frame(page);
  expect(f).toMatchObject({ health: 6, tone: 'red' });
  tones.push([6, 'red']);
  await expect(page.locator('.target-frame')).toHaveAttribute('data-tone', 'red');
  expect(tones.map(([, t]) => t)).toEqual(['green', 'yellow', 'red']);

  // The kill: a gold "-6", "Defeated" for 1 s, then hidden.
  await hitWith(page, id, 1);
  expect(await frame(page)).toMatchObject({ id, defeated: true, health: 0 });
  await expect(page.locator('.target-count')).toHaveText('Defeated');
  expect((await numbers(page)).at(-1)).toEqual({ text: '-6', kind: 'kill' });
  await step(page, STEPS_PER_S - 3);
  expect((await frame(page))?.defeated).toBe(true);
  await step(page, 3);
  expect(await frame(page)).toBeNull();
});

test('Polish 3 AC2.4: a tier-2 Snarlstump reads "Strong Snarlstump 40 / 40"', async ({ page }) => {
  await openReadout(page);
  await page.evaluate(() => window.__mc.devTools(true));
  await page.getByRole('button', { name: 'Clear creatures', exact: true }).click();
  await page.getByRole('button', { name: 'Single strong Snarlstump', exact: true }).click();
  await page.evaluate(() => window.__mc.devTools(false));
  await step(page, 6);
  const strong = (await snarls(page)).find((c) => c.tier === 2);
  if (!strong) throw new Error('no strong Snarlstump');
  await aimAt(page, strong.id);
  await step(page, 1);
  expect(await frame(page)).toMatchObject({ name: 'Strong Snarlstump', health: 40, max: 40 });
  await expect(page.locator('.target-count')).toHaveText('40 / 40');
});

test('Polish 3 AC2.5: never in Creative, with health=off, in the inventory or while dead', async ({
  page,
}) => {
  // health=off: no frame.
  await page.goto('/?test=1&lab=readout&health=off');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  await step(page, 3);
  let snarl = await theSnarl(page);
  await aimAt(page, snarl.id);
  await step(page, 1);
  expect(await frame(page)).toBeNull();
  // Health on: shown; hidden while the inventory is open, back when it closes.
  await openReadout(page);
  snarl = await theSnarl(page);
  await aimAt(page, snarl.id);
  await step(page, 1);
  expect(await frame(page)).not.toBeNull();
  await page.keyboard.press('KeyE');
  await step(page, 1);
  expect(await frame(page)).toBeNull();
  await page.keyboard.press('KeyE');
  await step(page, 1);
  expect(await frame(page)).not.toBeNull();
  // The pause screen: the controller test (Start pauses in test mode).
  // Dead: hidden.
  await page.evaluate(() => window.__mc.hurt('void'));
  await step(page, 1);
  expect((await getState(page)).dead).toBe(true);
  expect(await frame(page)).toBeNull();
  // Creative: an Adventure lab world cannot be Creative; a Creative test world with a camp.
  await page.goto('/?test=1&mode=creative&health=on&animals=on');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  const me = (await getState(page)).player;
  await page.evaluate(
    ([x, z]) => window.__mc.spawnCamp(3, Math.floor(x) + 5, Math.floor(z), 1),
    [me.x, me.z],
  );
  await step(page, 6);
  const [c] = await snarls(page);
  if (c) {
    await aimAt(page, c.id);
    await step(page, 1);
  }
  expect(await frame(page)).toBeNull();
  await expect(page.locator('.health.visible')).toHaveCount(0);
});

test('Polish 3 AC2.7: no DOM writes over 60 steps on an unchanging creature; a hit writes the bar and the count once each', async ({
  page,
}) => {
  await openReadout(page);
  await invulnerable(page);
  const { id } = await theSnarl(page);
  await closeIn(page, id);
  await step(page, 1);
  expect((await frame(page))?.health).toBe(27);
  await page.evaluate(() => {
    const w = window as unknown as { __frameWrites: MutationRecord[] };
    w.__frameWrites = [];
    const root = document.querySelector('.target-frame');
    if (!root) throw new Error('no frame');
    new MutationObserver((records) => {
      w.__frameWrites.push(...records);
    }).observe(root, { attributes: true, childList: true, subtree: true, characterData: true });
  });
  const writes = () =>
    page.evaluate(() =>
      (window as unknown as { __frameWrites: MutationRecord[] }).__frameWrites.map((r) =>
        r.target instanceof HTMLElement
          ? r.target.className
          : (r.target.parentElement?.className ?? ''),
      ),
    );
  // A stunned creature still moves: hold it still by looking at it with the frame on.
  await step(page, 60);
  expect(await writes()).toEqual([]);
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  await step(page, 1);
  const after = await writes();
  expect(after.filter((c) => c === 'target-fill')).toHaveLength(1);
  expect(after.filter((c) => c === 'target-count')).toHaveLength(1);
});

test('Polish 3 AC2.3: with the controller the frame follows the look: the right stick turns away, 4 s later it hides', async ({
  page,
}) => {
  await installFakePads(page);
  await openReadout(page);
  const pad = new Pad(page);
  await pad.connect();
  const snarl = await theSnarl(page);
  await aimAt(page, snarl.id);
  await step(page, 1);
  expect((await frame(page))?.name).toBe('Snarlstump');
  // Up, far away from the creature: the frame keeps it 4 s, then hides.
  await pad.stickFor('right', 0, -1, 4);
  await step(page, HIDE_STEPS + 2);
  expect(await frame(page)).toBeNull();
  expect((await getState(page)).pad.active).toBe(true);
  void BUTTON;
});

test('Polish 3 AC2.5: not on the pause screen (the real loop: test mode has no pause screen)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await storeSmallSettings(page);
  await page.goto('/?lab=readout');
  await untilReady(page, 60_000);
  // A lab world opens on its pause screen, looking at the Snarlstump: no frame.
  expect((await getState(page)).ui.screen).toBe('pause');
  expect(await frame(page)).toBeNull();
  await page.locator('.pause-screen .play-button').click();
  await untilPlaying(page);
  // It wanders: aim at it on every poll until a frame of the real loop shows it.
  await page.waitForFunction(
    () => {
      const snarl = window.__mc.creatures().find((c) => c.species === 3);
      if (snarl) window.__mc.aimAt(snarl.id);
      return window.__mc.targetFrame() !== null;
    },
    null,
    { timeout: 30_000, polling: 200 },
  );
  await pauseWithMouse(page);
  await page.waitForFunction(() => window.__mc.targetFrame() === null, null, { timeout: 30_000 });
  expect((await getState(page)).ui.screen).toBe('pause');
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);
  test('Polish 3 AC2.3: with touch the frame follows the look: a drag away, 4 s later it hides', async ({
    page,
  }) => {
    await openReadout(page, '&touch=1');
    const snarl = await theSnarl(page);
    await aimAt(page, snarl.id);
    await step(page, 1);
    expect((await frame(page))?.name).toBe('Snarlstump');
    const view = page.viewportSize() ?? { width: 960, height: 540 };
    // A drag on the right half, sideways: the view turns away.
    const yaw = (await getState(page)).player.yaw;
    await swipe(
      page,
      { x: view.width * 0.6, y: view.height * 0.45 },
      { x: view.width * 0.95, y: view.height * 0.45 },
    );
    await whenIdle(page);
    expect(Math.abs((await getState(page)).player.yaw - yaw)).toBeGreaterThan(0.5);
    await step(page, HIDE_STEPS + 2);
    expect(await frame(page)).toBeNull();
  });
});

interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate((sel) => {
    const out: Box[] = [];
    for (const node of document.querySelectorAll<HTMLElement>(sel)) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(node).visibility !== 'hidden') {
        out.push({ name: node.className, x: r.x, y: r.y, width: r.width, height: r.height });
      }
    }
    return out;
  }, selector);
}

/** The longest notice line of the game's tables: two lines on most screens. */
const LONG_NOTICE = 'Level 2 · Unlocked: Wooden axe, Wooden shovel, Stone pickaxe';

/**
 * The lab world in the real loop at the page's size (test mode draws a fixed 960 × 540
 * view): play, then the loop stops and the test steps it like test mode.
 */
async function openReadoutReal(page: Page, touch = false): Promise<void> {
  await storeSmallSettings(page);
  if (touch) {
    await page.addInitScript(() => {
      Object.defineProperty(Element.prototype, 'requestFullscreen', {
        configurable: true,
        value: undefined,
      });
    });
  }
  await page.goto('/?lab=readout');
  await untilReady(page, 60_000);
  const play = page.locator('.pause-screen .play-button');
  if (touch) {
    await play.tap();
    await page.waitForFunction(() => !window.__mc.getState().paused);
  } else {
    await play.click();
    await untilPlaying(page);
  }
  await whenIdle(page);
  await page.evaluate(() => window.__mc.suspendFrames(true));
  await step(page, 3);
}

/** The frame on the Snarlstump, the tracker and a two-line notice shown; none overlap. */
async function expectFrameClear(page: Page, size: { width: number; height: number }) {
  const snarl = await theSnarl(page);
  await aimAt(page, snarl.id);
  await page.evaluate((text) => window.__mc.queueNotice(text), LONG_NOTICE);
  await step(page, 1);
  await expect(page.locator('.progress-notice')).toHaveText(LONG_NOTICE);
  const [box] = await boxes(page, '.target-frame');
  expect(box).toBeDefined();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect(await boxes(page, '.task-tracker')).toHaveLength(1);
  const others = await boxes(
    page,
    '.task-tracker, .radar-circle, .touch-menu, .touch-button, .touch-stick, .progress-notice, .hotbar, .health-hearts, .net-notice',
  );
  expect(others.some((o) => o.name.includes('progress-notice'))).toBe(true);
  for (const other of others) {
    expect(overlap(box, other), `${box.name} / ${other.name}`).toBe(false);
  }
  // Once the notice is gone the frame is back in its CSS place.
  await aimAt(page, snarl.id);
  await step(page, 181);
  const [back] = await boxes(page, '.target-frame');
  expect(back.y).toBeLessThanOrEqual(box.y);
  return box;
}

test.describe('layout', () => {
  for (const size of [
    { width: 960, height: 540 },
    { width: 1280, height: 720 },
  ]) {
    test(`Polish 3 AC2.6: mouse ${size.width} × ${size.height}: the frame clears the tracker, the radar and a shown notice`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(size);
      await openReadoutReal(page);
      await expectFrameClear(page, size);
    });
  }

  test.describe('touch', () => {
    test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });
    test('Polish 3 AC2.6: touch 640 × 360: the one-line frame clears the menu button, every control and a shown notice', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await openReadoutReal(page, true);
      const box = await expectFrameClear(page, { width: 640, height: 360 });
      expect(box.width).toBe(160);
    });
  });
});

/** Holds every CSS rise at a quarter of its way (a screenshot would end them otherwise). */
async function freezeRises(page: Page): Promise<void> {
  await page.addStyleTag({
    content:
      '.float-number.visible, .health-change.rise { animation-play-state: paused !important; animation-delay: -0.2s !important; }',
  });
}

/** A hit (a rising "-6"), then a loss of 3 (the label "-3"); the world hidden. */
async function fightPicture(page: Page): Promise<void> {
  await freezeRises(page);
  await invulnerable(page);
  const { id } = await theSnarl(page);
  // `hitWith` without `whenIdle` (no frame comes while suspended; the chunks are loaded).
  await step(page, STEPS_PER_S);
  // Health comes back every 2 s of simulation time, from whenever the page loaded: start right
  // after a point, or the next one can fall between the loss and the picture (Trial 1c, seen
  // in CI as "11 / 20").
  const healthNow = async (): Promise<number> => (await getState(page)).health ?? 0;
  const before = await healthNow();
  for (let i = 0; i < 3 * STEPS_PER_S && (await healthNow()) === before; i++) await step(page, 1);
  expect(await healthNow()).toBe(before + 1);
  await page.evaluate(() => window.__mc.setHealth(13));
  await step(page, 1);
  const c = (await snarls(page)).find((r) => r.id === id);
  if (!c) throw new Error('creature gone');
  await page.evaluate((p) => window.__mc.setPlayer(p), { x: c.x, y: c.y, z: c.z + 2 });
  await step(page, 0);
  await aimAt(page, id);
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  await step(page, 1);
  await page.evaluate(() => window.__mc.setHealth(10));
  await step(page, 12);
  expect(await numbers(page)).toEqual([{ text: '-6', kind: 'hit' }]);
  expect(await page.evaluate(() => window.__mc.healthChange())).toEqual({
    text: '-3',
    kind: 'loss',
  });
  await expect(page.locator('.health-count')).toHaveText('10 / 20');
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
}

test('Polish 3 AC3.3: reference readout-fight (1280 × 720)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openReadoutReal(page);
  await fightPicture(page);
  await expect(page).toHaveScreenshot('readout-fight.png', {
    mask: [page.locator('.radar-circle')],
    animations: 'allow',
    maxDiffPixelRatio: 0.02,
  });
});

test.describe('phone reference', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });
  test('Polish 3 AC3.3: reference readout-phone (touch 640 × 360)', async ({ page }) => {
    test.setTimeout(120_000);
    await openReadoutReal(page, true);
    await fightPicture(page);
    await expect(page).toHaveScreenshot('readout-phone.png', {
      mask: [page.locator('.radar-circle')],
      animations: 'allow',
      maxDiffPixelRatio: 0.02,
    });
  });
});
