// Several players in one test: each in its own browser context, every page with the
// console checks of `fixtures.ts`. All of them talk to the local PeerJS server.
import {
  type Browser,
  type BrowserContext,
  type Page,
  test as base,
  expect,
} from '@playwright/test';
import { ALLOWED_CONSOLE } from './fixtures';
import { openMenu } from './game';

/** The local signaling server that Playwright starts (`scripts/signalServer.mjs`). */
export const SIGNAL_URL = 'http://127.0.0.1:9000/';

/** URL parameters of a multiplayer page: the local server, no STUN, plus `extra`. */
export function netQuery(extra: Record<string, string> = {}): string {
  const query = new URLSearchParams({ signal: SIGNAL_URL, stun: 'none', ...extra });
  return `?${query.toString()}`;
}

export interface PlayerOptions {
  viewport?: { width: number; height: number };
  /** Touch device (`hasTouch`, `isMobile`). */
  touch?: boolean;
  permissions?: string[];
  /** Console messages this page may log (each needs a reason at the call). */
  allowConsole?: RegExp[];
}

export interface Player {
  context: BrowserContext;
  page: Page;
}

/** The pages of one test's players, found from any of them (`untilNet` ticks them all). */
const groups = new WeakMap<Page, Players>();

export class Players {
  private readonly all: { player: Player; problems: string[] }[] = [];

  constructor(private readonly browser: Browser) {}

  async open(options: PlayerOptions = {}): Promise<Player> {
    const context = await this.browser.newContext({
      viewport: options.viewport ?? { width: 960, height: 540 },
      ...(options.touch ? { hasTouch: true, isMobile: true } : {}),
      permissions: options.permissions ?? [],
    });
    const page = await context.newPage();
    const problems: string[] = [];
    const allowed = [...ALLOWED_CONSOLE, ...(options.allowConsole ?? [])];
    page.on('console', (msg) => {
      const type = msg.type();
      if (type !== 'error' && type !== 'warning') return;
      if (allowed.some((re) => re.test(msg.text()))) return;
      problems.push(`[console.${type}] ${msg.text()}`);
    });
    page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
    const player = { context, page };
    this.all.push({ player, problems });
    groups.set(page, this);
    return player;
  }

  pages(): Page[] {
    return this.all.map((p) => p.player.page);
  }

  problems(): string[] {
    return this.all.flatMap((p, i) => p.problems.map((text) => `player ${i + 1}: ${text}`));
  }

  async close(): Promise<void> {
    for (const { player } of this.all) await player.context.close();
  }
}

/** `players.open()` makes a player; at the end every page must have logged nothing. */
export const test = base.extend<{ players: Players }>({
  players: async ({ browser }, use) => {
    const players = new Players(browser);
    await use(players);
    const problems = players.problems();
    await players.close();
    expect(problems, 'no page may log errors or warnings').toEqual([]);
  },
});

export { expect };

/** Opens the world menu with `query`, then the settings page, then the network test. */
export async function openNetTest(page: Page, query: string): Promise<void> {
  await openMenu(page, query);
  await page.locator('.world-settings-button:visible, .world-form-settings-button:visible').click();
  await page.locator('.pause-screen .net-test-button').click();
  await page.locator('.net-test-screen:not(.hidden)').waitFor();
}

export type NetTest = NonNullable<Awaited<ReturnType<typeof netState>>>;

/** `getState().net.test` of a page. */
export function netState(page: Page) {
  return page.evaluate(() => window.__mc.getState().net.test);
}

/** Waits until the network test of `page` satisfies `check`; returns its state. */
export async function untilNetTest(
  page: Page,
  check: (state: NetTest) => boolean,
  timeout = 20_000,
): Promise<NetTest> {
  let last: NetTest | null = null;
  try {
    await expect
      .poll(
        async () => {
          last = await netState(page);
          return last !== null && check(last);
        },
        { timeout, intervals: [100] },
      )
      .toBe(true);
  } catch (error) {
    // The state the wait ended on says where a run stopped (CI run #168 gave no clue).
    if (error instanceof Error)
      error.message += `\nLast network test state: ${JSON.stringify(last)}`;
    throw error;
  }
  if (!last) throw new Error('the network test is not open');
  return last;
}

/** URL parameters of a multiplayer test page: test mode, seed 1337, noon, frozen clock. */
export function testQuery(extra: Record<string, string> = {}): string {
  return netQuery({ test: '1', seed: '1337', time: '0.25', freeze: '1', ...extra });
}

/** A player in test mode on the local server; waits until its world is ready. */
export async function openTestPlayer(
  players: Players,
  options: PlayerOptions & { query?: Record<string, string> } = {},
): Promise<Player> {
  const player = await players.open(options);
  await player.page.goto(`/${testQuery(options.query)}`);
  await player.page.waitForFunction(
    () => window.__mc !== undefined && window.__mc.isReady(),
    null,
    {
      timeout: 60_000,
    },
  );
  return player;
}

/** Opens the page's world to others; returns the room code. */
export function hostRoom(
  page: Page,
  options: { code?: string; build?: string } = {},
): Promise<string> {
  return page.evaluate((o) => window.__mc.net.host(o), options);
}

/** Joins a room and waits until the guest's world is ready. */
export async function joinRoom(
  page: Page,
  code: string,
  options: { name?: string; checksum?: number; build?: string } = {},
): Promise<void> {
  await page.evaluate(([c, o]) => window.__mc.net.join(c, o), [code, options] as const);
  // The guest's room clock moves on while it waits: under the step clock a sync that waits
  // for room time would otherwise stall on a slow runner.
  await untilTicking(page, () => page.evaluate(() => window.__mc.isReady()), 60_000);
}

/** Joins and returns the error text instead of throwing. */
export function joinError(
  page: Page,
  code: string,
  options: { checksum?: number; build?: string } = {},
): Promise<string | null> {
  return page.evaluate(
    ([c, o]) =>
      window.__mc.net.join(c, o).then(
        () => null,
        (e: Error) => e.message,
      ),
    [code, options] as const,
  );
}

/** `getState().net` of a page. */
export function netOf(page: Page) {
  return page.evaluate(() => window.__mc.getState().net);
}

/**
 * Moves the room clock of every page of `page`'s test on by `steps` simulation steps, without
 * simulating (`net.tick`): what a wait for pings, the time of day or interpolated poses needs
 * under `roomclock=step`, where time passes only on request. A wall-clock room ignores it.
 */
export async function tickRoom(page: Page, steps = 6): Promise<void> {
  const pages = groups.get(page)?.pages() ?? [page];
  // In slices, as `stepRoom`: a guest whose clock leaps ahead of the messages in flight sees
  // a starved host (creatures vanish after 2 s without news).
  for (let done = 0; done < steps; done += TICK_SLICE) {
    const slice = Math.min(TICK_SLICE, steps - done);
    await Promise.all(
      pages.map((p) => p.evaluate((n) => window.__mc?.net?.tick(n), slice).catch(() => {})),
    );
  }
}

const TICK_SLICE = 6;

/**
 * Waits until `host` draws another player at this height (feet): the host has the pose that
 * the guest's next action is judged against (a fall's start, the reach of a place).
 */
export async function untilPeerAt(host: Page, y: number): Promise<void> {
  await untilNet(host, (n) => n.players.some((p) => !p.self && Math.abs(p.renderY - y) < 0.6));
}

/**
 * Waits until `check` holds. While it does not, the room's step clock moves on a little
 * between polls (`tickRoom`), so the wait never depends on wall time passing in the room.
 */
export async function untilTicking(
  page: Page,
  check: () => Promise<boolean>,
  timeout = 15_000,
): Promise<void> {
  await expect
    .poll(
      async () => {
        if (await check()) return true;
        await tickRoom(page);
        return false;
      },
      { timeout, intervals: [100] },
    )
    .toBe(true);
}

/**
 * Reads a value for an `expect.poll` and moves the room's step clock on a little after each
 * read: `expect.poll(() => ticking(page, read)).toBe(…)`.
 */
export async function ticking<T>(page: Page, read: () => Promise<T>): Promise<T> {
  const value = await read();
  // `expect.poll` slows down to one poll a second: a tick of a second of room time keeps the
  // room as fast as the wall clock was, which creature spawns and interpolation delays need.
  await tickRoom(page, 60);
  return value;
}

/** Waits until `check` holds for the page's `getState().net` (ticking the room, as above). */
export function untilNet(
  page: Page,
  check: (net: Awaited<ReturnType<typeof netOf>>) => boolean,
  timeout = 15_000,
): Promise<void> {
  return untilTicking(page, async () => check(await netOf(page)), timeout);
}

/** Steps per slice of `stepRoom`: small enough that the pages never drift far apart. */
export const ROOM_STEP_SLICE = 15;

/**
 * Steps every page of a room by `steps` simulation steps in lockstep: slices of
 * `ROOM_STEP_SLICE`, all pages at once, and a wait for each page between slices. Each
 * page's room clock moves with its own steps (`?roomclock=step`), so a guest's timed break
 * and the host's view of it agree without a wall-clock pace.
 */
export async function stepRoom(pages: readonly Page[], steps: number): Promise<void> {
  for (let done = 0; done < steps; done += ROOM_STEP_SLICE) {
    const slice = Math.min(ROOM_STEP_SLICE, steps - done);
    await Promise.all(pages.map((page) => page.evaluate((n) => window.__mc.step(n), slice)));
  }
}
