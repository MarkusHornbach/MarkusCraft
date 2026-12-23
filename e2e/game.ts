// Helpers to open the game in test mode and talk to its test API.
import type { Page } from '@playwright/test';
import type { GameState, PlayerPatch } from '../src/game/testApi';

export const SEED = 1337;

export interface OpenOptions {
  seed?: number;
  time?: number;
  freeze?: boolean;
  test?: boolean;
  /** Force touch mode (`touch=1`). */
  touch?: boolean;
  /** Keep the world in IndexedDB (`save=1`) under this name (`world=`, default "Test"). */
  save?: boolean;
  world?: string;
  /** Game mode of a world the page creates (`mode=`, default Creative). */
  mode?: 'creative' | 'gathering';
  /** World options of the test world (Phase 7 part A); either one makes it generator 2. */
  terrain?: 'flat' | 'balanced' | 'hilly';
  trees?: 'none' | 'few' | 'normal' | 'many';
  /** The test world's generator (`gen=`, Phase 8 part B2a): 2 or 3. */
  gen?: 2 | 3 | 4;
  /** The book of an Adventure test world (Phase 8, `progress=`; the game's default `all`). */
  progress?: 'all' | 'fresh';
  /** Creatures (`animals=`, Phase 9 part A1): off on test pages unless asked for. */
  animals?: 'on' | 'off' | number;
  /** `radar=1`: the radar circle shows in a Creative test world (hidden there otherwise). */
  radar?: boolean;
  /** Health (`health=`, Phase 9 part B1): off on test pages unless asked for. */
  health?: 'on' | 'off';
  /** `story=` (Kit 1a): the test world is a new world of this story. */
  story?: string;
  /** `lang=` (Language 1b): the page's language; without it English and no row. */
  lang?: 'de' | 'en';
  /** `help=` (Language 1d): the language of signs and help; without it the page's. */
  help?: 'de' | 'en';
}

export function gameUrl(options: OpenOptions = {}): string {
  const query = new URLSearchParams();
  if (options.test ?? true) query.set('test', '1');
  query.set('seed', String(options.seed ?? SEED));
  query.set('time', String(options.time ?? 0.25));
  if (options.freeze ?? true) query.set('freeze', '1');
  if (options.touch) query.set('touch', '1');
  if (options.save) query.set('save', '1');
  if (options.world !== undefined) query.set('world', options.world);
  if (options.mode !== undefined) query.set('mode', options.mode);
  if (options.terrain !== undefined) query.set('terrain', options.terrain);
  if (options.trees !== undefined) query.set('trees', options.trees);
  if (options.gen !== undefined) query.set('gen', String(options.gen));
  if (options.progress !== undefined) query.set('progress', options.progress);
  if (options.animals !== undefined) query.set('animals', String(options.animals));
  if (options.radar) query.set('radar', '1');
  if (options.health !== undefined) query.set('health', options.health);
  if (options.story !== undefined) query.set('story', options.story);
  if (options.lang !== undefined) query.set('lang', options.lang);
  if (options.help !== undefined) query.set('help', options.help);
  return `/?${query.toString()}`;
}

/** Opens the game (test mode, fixed seed, noon, frozen clock by default) and waits until ready. */
export async function openGame(page: Page, options: OpenOptions = {}): Promise<void> {
  await page.goto(gameUrl(options));
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

export function getState(page: Page): Promise<GameState> {
  return page.evaluate(() => window.__mc.getState());
}

/** Applies a player patch and waits until chunks are loaded and a frame was rendered. */
export async function setPlayer(page: Page, patch: PlayerPatch): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, patch);
}

export async function whenIdle(page: Page): Promise<void> {
  await page.evaluate(() => window.__mc.whenIdle());
}

export async function setBlock(page: Page, x: number, y: number, z: number, id: number) {
  await page.evaluate(
    async ([bx, by, bz, bid]) => {
      window.__mc.setBlock(bx, by, bz, bid);
      await window.__mc.whenIdle();
    },
    [x, y, z, id],
  );
}

export function getBlock(page: Page, x: number, y: number, z: number): Promise<number> {
  return page.evaluate(([bx, by, bz]) => window.__mc.getBlock(bx, by, bz), [x, y, z]);
}

export function surfaceY(page: Page, x: number, z: number): Promise<number> {
  return page.evaluate(([bx, bz]) => window.__mc.surfaceY(bx, bz), [x, z]);
}

/**
 * Waits until `n` more frames were drawn after this call (`getState().frames`). A pixel
 * check or screenshot after a state change waits on it: the change reaches the screen with
 * the next frame, however slow software rendering is (Test 1c).
 */
export async function untilFrames(page: Page, n = 2, timeout = 60_000): Promise<void> {
  const from = await page.evaluate(() => {
    if (window.__mc === undefined) return null;
    const state = window.__mc.getState();
    // No frame comes while they are suspended (the references): the picture stands still.
    return state.framesSuspended ? null : state.frames;
  });
  if (from === null) return;
  await page.waitForFunction(
    ([start, count]) => {
      const state = window.__mc.getState();
      return state.framesSuspended || state.frames >= start + count;
    },
    [from, n] as const,
    { timeout },
  );
}

/**
 * Stops the page for a screenshot: two more frames, then `suspendFrames(true)`, so nothing
 * animated or redrawn can differ between the captures that `toHaveScreenshot` compares
 * (on a slow page it otherwise never settles within its timeout). `suspendFrames(false)` ends it.
 */
export async function holdStill(page: Page): Promise<void> {
  await untilFrames(page, 2);
  await page.evaluate(() => window.__mc.suspendFrames(true));
}

/** Advances the simulation by exactly `n` fixed steps and renders. */
export async function step(page: Page, n: number): Promise<void> {
  await page.evaluate((count) => window.__mc.step(count), n);
}

/** Test tool: puts items into the inventory. */
export async function give(page: Page, item: number, count: number): Promise<void> {
  await page.evaluate(([i, c]) => window.__mc.give(i, c), [item, count]);
}

/** The player's 36 slots as the game state reports them. */
export async function inventory(page: Page): Promise<GameState['inventory']['slots']> {
  return (await getState(page)).inventory.slots;
}

/** Hands an action to the session; returns `true` or the reason it was refused for. */
export function submit(page: Page, action: unknown): Promise<true | string> {
  return page.evaluate((a) => {
    const result = window.__mc.submit(a);
    return result === null ? 'no answer' : result.ok ? true : result.reason;
  }, action);
}

export const DEG = Math.PI / 180;

export const PLATFORM_Y = 110;

/**
 * Builds a runway of the given block high above the terrain and puts the player on it,
 * facing -Z. Returns the block column the player stands in.
 */
export async function standOnPlatform(
  page: Page,
  blockId = 3,
): Promise<{ px: number; pz: number }> {
  const { player } = await getState(page);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await page.evaluate(
    ([x0, y, z0, id]) => {
      for (let z = z0 - 12; z <= z0 + 2; z++) {
        for (let x = x0 - 3; x <= x0 + 3; x++) window.__mc.setBlock(x, y, z, id);
      }
    },
    [px, PLATFORM_Y, pz, blockId],
  );
  await setPlayer(page, { x: px + 0.5, y: PLATFORM_Y + 1, z: pz + 0.5, yaw: 0, pitch: 0 });
  await step(page, 5);
  return { px, pz };
}

/** Clicks the centre of the view (where the crosshair is). */
export async function clickCenter(page: Page, button: 'left' | 'right' = 'left'): Promise<void> {
  await page.mouse.click(480, 270, { button });
  await whenIdle(page);
}

const SETTINGS_KEY = 'markuscraft.settings.v1';
/** Software WebGL is slow: menu tests play with a small render distance. */
const SMALL_SETTINGS = { renderDistance: 2, mouseSensitivity: 1, fov: 75 };

/**
 * Opens the page as a player does: the world menu first, no world open. Unless
 * `storeSettings` is false, a render distance of 2 is stored first (once per profile).
 */
/**
 * Stores render distance 2 (unless settings are stored) before the page loads: pages without
 * `test=1` run the real loop, and three software-rendered ones at once starve each other.
 */
export async function storeSmallSettings(page: Page, devTools = false): Promise<void> {
  const settings = devTools ? { ...SMALL_SETTINGS, devTools: true } : SMALL_SETTINGS;
  await page.addInitScript(
    ([key, value]) => {
      try {
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
      } catch {
        // A page without storage (about:blank after leaving the game) needs nothing.
      }
    },
    [SETTINGS_KEY, JSON.stringify(settings)],
  );
}

/** `devTools`: also store "Developer tools" on, so the menu offers "New story world". */
export async function openMenu(
  page: Page,
  query = '',
  storeSettings = true,
  devTools = false,
): Promise<void> {
  if (storeSettings) await storeSmallSettings(page, devTools);
  await page.goto(`/${query}`);
  await page.waitForFunction(() => window.__mc !== undefined);
  // The form is on screen from the start and is reset when the list of stored worlds
  // arrives: wait for the list before typing into it.
  await page.locator('.world-menu[data-ready]').waitFor();
  await page.locator('.world-list-view:visible, .world-form:visible').waitFor();
}

export interface NewWorld {
  name?: string;
  seed?: string;
  /** Game mode; the helper chooses Creative unless told otherwise (the form: Gathering). */
  mode?: 'creative' | 'gathering';
  /** World options; the form's defaults (Balanced, Few) unless told otherwise. */
  terrain?: 'flat' | 'balanced' | 'hilly';
  trees?: 'none' | 'few' | 'normal' | 'many';
  /** Activate the button with a finger instead of the mouse. */
  tap?: boolean;
  /** Also wait until all chunks around the player are loaded (slow under software WebGL). */
  idle?: boolean;
}

/**
 * Fills the "New world" form (opening it from the list if needed), creates the world and
 * waits until it is being played.
 */
export async function createWorld(page: Page, world: NewWorld = {}): Promise<void> {
  const form = page.locator('.world-form');
  if (!(await form.isVisible())) {
    const open = page.locator('.world-new-button');
    await (world.tap ? open.tap() : open.click());
  }
  if (world.name !== undefined) await page.locator('#world-name').fill(world.name);
  if (world.seed !== undefined) await page.locator('#world-seed').fill(world.seed);
  const mode = page.locator(`.world-mode-button[data-mode="${world.mode ?? 'creative'}"]`);
  await (world.tap ? mode.tap() : mode.click());
  for (const [key, value] of [
    ['terrain', world.terrain],
    ['trees', world.trees],
  ] as const) {
    if (value === undefined) continue;
    const choice = page.locator(`.world-mode-button[data-${key}="${value}"]`);
    await (world.tap ? choice.tap() : choice.click());
  }
  const create = page.locator('.world-create-button');
  await (world.tap ? create.tap() : create.click());
  await untilPlaying(page);
  if (world.idle) await whenIdle(page);
}

/**
 * Waits until the game runs after a play button was activated. Browsers sometimes refuse
 * to capture the mouse again shortly after it was released; the game then shows the pause
 * menu with "The browser did not capture the mouse yet. Please click again." This helper
 * does what a player does: it clicks the offered play button again.
 */
export async function untilPlaying(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const running = await page
      .waitForFunction(() => !window.__mc.getState().paused, null, { timeout: 3000 })
      .then(
        () => true,
        () => false,
      );
    if (running) return;
    const again = page.locator('.pause-screen .play-button:visible');
    if ((await again.count()) > 0 && (await page.locator('.pause-hint').textContent()) !== '') {
      await again.click();
    }
  }
  throw new Error('The game did not start after the play button was activated');
}

/** Pauses a running game in mouse mode. Esc does this in a real browser. */
export async function pauseWithMouse(page: Page): Promise<void> {
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => window.__mc.getState().paused);
}

/** "Save and back to worlds" from the pause menu; waits for the world list. */
export async function backToWorlds(page: Page, tap = false): Promise<void> {
  const back = page.locator('.back-button');
  await (tap ? back.tap() : back.click());
  await page.locator('.world-list-view').waitFor();
}

/**
 * Menu 1b: opens the collapsed "Join a world" section (click, or tap) and waits for its fields.
 * The section also opens by itself when a room is listed, so a click that closed it is repeated.
 */
export async function openJoin(page: Page, tap = false): Promise<void> {
  const toggle = page.locator('.join-toggle');
  for (let i = 0; i < 3 && (await toggle.getAttribute('aria-expanded')) === 'false'; i++) {
    if (tap) await toggle.tap();
    else await toggle.click();
  }
  await page.locator('#player-name').waitFor({ state: 'visible' });
}
