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
    return player;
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
  await page.waitForFunction(() => window.__mc.isReady(), null, { timeout: 60_000 });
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
 * Waits until `check` holds for the page's `getState().net`. On a page of a room made one by
 * `alignRoom` it first runs the delivery barrier (`settleRoom`) and then only observes: the
 * poll is a safety net for frame work such as meshing, and room time does not move.
 */
export async function untilNet(
  page: Page,
  check: (net: Awaited<ReturnType<typeof netOf>>) => boolean,
  timeout = 15_000,
): Promise<void> {
  const room = roomOf(page);
  if (room) await settleRoom(room);
  await expect.poll(async () => check(await netOf(page)), { timeout, intervals: [100] }).toBe(true);
}

/**
 * Advances a test-mode page by `steps` simulation steps no faster than real time (60 per
 * second). A room's host measures a guest's break on its own clock (Phase 6 part C), so a
 * guest that steps faster than time passes sends its `break` too early.
 */
export async function stepPaced(page: Page, steps: number): Promise<void> {
  await page.evaluate(async (n) => {
    const start = performance.now();
    let done = 0;
    while (done < n) {
      await new Promise((resolve) => setTimeout(resolve, 16));
      const due = Math.min(n, Math.floor(((performance.now() - start) * 60) / 1000));
      if (due > done) {
        window.__mc.step(due - done);
        done = due;
      }
    }
  }, steps);
}

// --- One room time and the delivery barrier (Test 1c, docs/test-1c-plan.md 6.1, 6.2) ---------

/** The pages of a room after `alignRoom`: `untilNet` on one of them settles all of them. */
const rooms = new WeakMap<Page, readonly Page[]>();

/** Steps per slice of `stepRoom` and `tickRoom` (100 ms: below the 400 ms break grace). */
export const ROOM_STEP_SLICE = 6;

/** The barrier's safety net; it fails with the counts that never became equal. */
const SETTLE_TIMEOUT_MS = 60_000;

interface LinkRead {
  self: string | null;
  links: { peer: string; sent: number; received: number; connections?: number }[];
}

/** One read of every page: flush its queued messages, then its counts. */
async function readLinks(pages: readonly Page[]): Promise<LinkRead[]> {
  return Promise.all(
    pages.map((page) =>
      page.evaluate(() => {
        window.__mc.net.flush();
        return { self: window.__mc.net.selfId(), links: window.__mc.net.links() };
      }),
    ),
  );
}

/** The pairs whose counts differ, as text; empty when every sent message was handled. */
export function unequalLinks(reads: readonly LinkRead[]): string[] {
  const byId = new Map(reads.filter((r) => r.self !== null).map((r) => [r.self, r]));
  const out: string[] = [];
  for (const a of reads) {
    if (a.self === null) continue;
    for (const link of a.links) {
      const b = byId.get(link.peer);
      // A peer of no page in this room (a room list query) is not waited for.
      if (!b) continue;
      const back = b.links.find((l) => l.peer === a.self);
      const received = back?.received ?? 0;
      if (link.sent !== received) {
        out.push(
          `${a.self} sent ${link.sent} to ${link.peer} over ${link.connections ?? '?'} ` +
            `connection(s), which handled ${received} over ${back?.connections ?? 0}`,
        );
      }
    }
  }
  return out;
}

/**
 * The delivery barrier: flushes every page and reads its link counts until every message
 * any page sent to another has been handled there and two reads in a row agree; then
 * `whenIdle` on every page. Room time does not move.
 */
export async function settleRoom(pages: readonly Page[]): Promise<void> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  let last = '';
  for (;;) {
    const reads = await readLinks(pages);
    const text = JSON.stringify(reads);
    if (unequalLinks(reads).length === 0 && text === last) break;
    last = text;
    if (Date.now() > deadline) {
      throw new Error(
        `settleRoom: counts never became equal within ${SETTLE_TIMEOUT_MS} ms:\n` +
          (unequalLinks(reads).join('\n') || 'equal, but still changing') +
          `\n${text}`,
      );
    }
  }
  await Promise.all(pages.map((page) => page.evaluate(() => window.__mc.whenIdle())));
}

/** `getState().net` room time of a page (ms on the room clock). */
function roomTimeOf(page: Page): Promise<number> {
  return page.evaluate(() => window.__mc.net.roomTime());
}

/**
 * After every join: moves each guest's step clock forward to the host's (whole steps),
 * checks that all pages show the same room time, and makes them one room for `untilNet`.
 * `pages[0]` is the host.
 */
export async function alignRoom(pages: readonly Page[]): Promise<void> {
  await settleRoom(pages);
  const host = await roomTimeOf(pages[0]);
  for (const page of pages.slice(1)) {
    const behind = Math.round(((host - (await roomTimeOf(page))) * 60) / 1000);
    expect(behind, 'a guest whose room clock is ahead of the host').toBeGreaterThanOrEqual(0);
    if (behind > 0) await page.evaluate((n) => window.__mc.net.tick(n), behind);
  }
  const times = await Promise.all(pages.map(roomTimeOf));
  expect(times, 'one room time on every page').toEqual(times.map(() => host));
  for (const page of pages) rooms.set(page, pages);
  await settleRoom(pages);
}

/** The room `page` belongs to after `alignRoom`, or null. */
export function roomOf(page: Page): readonly Page[] | null {
  return rooms.get(page) ?? null;
}

/**
 * Steps every page of a room by `steps` simulation steps: slices of `ROOM_STEP_SLICE`, every
 * page by the same slice, then the barrier. Room time moves the same on every page.
 */
export async function stepRoom(pages: readonly Page[], steps: number): Promise<void> {
  for (let done = 0; done < steps; done += ROOM_STEP_SLICE) {
    const slice = Math.min(ROOM_STEP_SLICE, steps - done);
    await Promise.all(pages.map((page) => page.evaluate((n) => window.__mc.step(n), slice)));
    await settleRoom(pages);
  }
}

/** As `stepRoom`, but room time passes without simulating (`net.tick`). */
export async function tickRoom(pages: readonly Page[], steps: number): Promise<void> {
  for (let done = 0; done < steps; done += ROOM_STEP_SLICE) {
    const slice = Math.min(ROOM_STEP_SLICE, steps - done);
    await Promise.all(pages.map((page) => page.evaluate((n) => window.__mc.net.tick(n), slice)));
    await settleRoom(pages);
  }
}
