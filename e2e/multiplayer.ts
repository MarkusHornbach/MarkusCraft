// Several players in one test: each in its own browser context, every page with the
// console checks of `fixtures.ts`. All of them talk to the local PeerJS server.
import {
  type Browser,
  type BrowserContext,
  type Page,
  test as base,
  expect,
} from '@playwright/test';
import { ALLOWED_CONSOLE, useTestFont } from './fixtures';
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
  /**
   * The page rasterizes nothing (`skipDrawing`): for a player whose picture the test never
   * looks at, in a test with four pages.
   */
  unseen?: boolean;
}

/**
 * Turns WebGL's draw commands off, before the page loads. Everything else stays real: frames,
 * simulation, network, meshing, uploads, Three.js' counted draw calls. Four pages that all
 * rasterize in software take each other's time: the fourth took 30 s to load instead of 5, and
 * two tests ran past four minutes on a slow runner (Chain 1).
 */
function skipDrawing(): void {
  const gl = WebGL2RenderingContext.prototype;
  gl.drawArrays = () => undefined;
  gl.drawElements = () => undefined;
  gl.drawArraysInstanced = () => undefined;
  gl.drawElementsInstanced = () => undefined;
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
    if (options.unseen) await page.addInitScript(skipDrawing);
    await useTestFont(page);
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
export async function hostRoom(
  page: Page,
  options: { code?: string; build?: string } = {},
): Promise<string> {
  const code = await page.evaluate((o) => window.__mc.net.host(o), options);
  hosts.set(codeKey(code), page);
  // Only a step-clock room is settled by the barrier: on the wall clock pings never stop.
  if (await onStepClock(page)) rooms.set(page, [page]);
  return code;
}

/**
 * Joins a room and waits until the guest's world is ready. A test-mode guest of a test-mode
 * host (both on the step clock, the default) is then aligned with the room (`alignRoom`):
 * one room time, and every later wait on any of its pages is the delivery barrier.
 */
export async function joinRoom(
  page: Page,
  code: string,
  options: { name?: string; checksum?: number; build?: string; dropLinks?: number } = {},
): Promise<void> {
  // One join, no second try (Test 2b). The game itself may try a connection again that
  // closed before the world arrived (Fix Join 1): counted and named, never hidden.
  const before = (await netOf(page)).joinRetries;
  await page.evaluate(([c, o]) => window.__mc.net.join(c, o), [code, options] as const);
  const retries = (await netOf(page)).joinRetries - before;
  if (retries > 0) {
    base.info().annotations.push({ type: 'join retried by the game', description: `${retries}` });
  }
  // A safety net: on CI's slowest runners a guest's world took over 60 s (Test 1c2).
  await page.waitForFunction(() => window.__mc.isReady(), null, { timeout: 120_000 });
  const host = hosts.get(codeKey(code));
  if (!host || !(await onStepClock(host)) || !(await onStepClock(page))) return;
  const members: Page[] = [];
  for (const member of rooms.get(host) ?? [host]) {
    if (member !== page && (member === host || (await netOf(member)).role === 'guest')) {
      members.push(member);
    }
  }
  await alignRoom([...members, page]);
}

/** Joins and returns the error text instead of throwing. */
export function joinError(
  page: Page,
  code: string,
  options: { checksum?: number; build?: string; dropLinks?: number } = {},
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

// --- One room time and the delivery barrier (Test 1c, docs/test-1c-plan.md 6.1, 6.2) ---------

/** The pages of a room after `alignRoom`: `untilNet` on one of them settles all of them. */
const rooms = new WeakMap<Page, readonly Page[]>();

/** The host page of each room code a spec opened (`hostRoom`). */
const hosts = new Map<string, Page>();

function codeKey(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** True if the page's room clock is the step clock (test mode's default; never outside it). */
function onStepClock(page: Page): Promise<boolean> {
  return page.evaluate(() => window.__mc.net.clock() === 'step');
}

/** Steps per slice of `stepRoom` and `tickRoom` (100 ms: below the 400 ms break grace). */
export const ROOM_STEP_SLICE = 6;

/** The barrier's safety net; it fails with the counts that never became equal. */
const SETTLE_TIMEOUT_MS = 60_000;

export interface LinkRead {
  self: string | null;
  links: {
    peer: string;
    sent: number;
    received: number;
    connections?: number;
    open?: number;
  }[];
  /** The page's role; a page that left (`off`) is no longer part of the room. */
  role?: 'off' | 'host' | 'guest';
  /** The page's room time and clock (the room-time guard). */
  time?: number;
  clock?: 'step' | 'wall';
}

/** One read of every page: flush its queued messages, then its counts. */
async function readLinks(pages: readonly Page[]): Promise<LinkRead[]> {
  return Promise.all(
    pages.map((page) =>
      page.evaluate(() => {
        const net = window.__mc.net;
        net.flush();
        return {
          self: net.selfId(),
          links: net.links(),
          role: window.__mc.getState().net.role,
          time: net.roomTime(),
          clock: net.clock(),
        };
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
 * The connection guard (Test 1c2, AC2.8): no link may run over more than one open wrapped
 * connection. A doubled wrapper handles every message twice (`docs/fix-mp-dup-report.md`);
 * it is named at once instead of after the barrier's safety net. A closed link (0 open, a
 * guest that left) and a rejoin (a second connection after the first closed) are fine.
 * Empty when all is well.
 */
export function badConnections(reads: readonly LinkRead[]): string[] {
  const out: string[] = [];
  for (const read of reads) {
    for (const link of read.links) {
      if (link.open !== undefined && link.open > 1) {
        out.push(
          `page ${read.self ?? '?'}: ${link.open} open connection(s) to ${link.peer} ` +
            `(${link.connections ?? '?'} wrapped, sent ${link.sent}, received ${link.received})`,
        );
      }
    }
  }
  return out;
}

/**
 * The room-time guard (Test 1c2): every page of a room on the step clock shows the same room
 * time. A spec that stepped one page alone (`__mc.step` instead of `stepRoom`) is named here.
 */
export function unequalTimes(reads: readonly LinkRead[]): string | null {
  const stepped = reads.filter((r) => r.clock === 'step' && r.time !== undefined);
  if (stepped.length < 2 || stepped.every((r) => r.time === stepped[0].time)) return null;
  return `room times differ: ${stepped.map((r) => `${r.self ?? '?'} ${r.time ?? '?'}`).join(', ')}`;
}

/**
 * The delivery barrier: flushes every page and reads its link counts until every message
 * any page sent to another has been handled there and two reads in a row agree; then
 * `whenIdle` on every page. Room time does not move. Pages that left the room are skipped;
 * a doubled connection or (unless `checkTime` is false, before `alignRoom` has aligned)
 * unequal room times fail at once.
 */
export async function settleRoom(pages: readonly Page[], checkTime = true): Promise<void> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  let last = '';
  let live = pages;
  for (;;) {
    const all = await readLinks(live);
    const reads = all.filter((r) => r.role !== 'off');
    live = live.filter((_, i) => all[i].role !== 'off');
    const doubled = badConnections(reads);
    if (doubled.length > 0) {
      throw new Error(`settleRoom: a link without exactly one connection:\n${doubled.join('\n')}`);
    }
    const times = checkTime ? unequalTimes(reads) : null;
    if (times) throw new Error(`settleRoom: ${times} (step every page of a room: stepRoom)`);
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
  await Promise.all(live.map((page) => page.evaluate(() => window.__mc.whenIdle())));
}

/** `getState().net` room time of a page (ms on the room clock). */
function roomTimeOf(page: Page): Promise<number> {
  return page.evaluate(() => window.__mc.net.roomTime());
}

/**
 * After every join (`joinRoom` calls it for test-mode rooms): moves every page's step clock
 * forward to the latest of them (whole steps; normally the guest's to the host's), checks
 * that all pages show the same room time, and makes them one room for `untilNet`,
 * `stepRoom` and the barrier. `pages[0]` is the host.
 */
export async function alignRoom(pages: readonly Page[]): Promise<void> {
  await settleRoom(pages, false);
  const before = await Promise.all(pages.map(roomTimeOf));
  const latest = Math.max(...before);
  for (const [i, page] of pages.entries()) {
    const behind = Math.round(((latest - before[i]) * 60) / 1000);
    if (behind > 0) await page.evaluate((n) => window.__mc.net.tick(n), behind);
  }
  const times = await Promise.all(pages.map(roomTimeOf));
  expect(times, 'one room time on every page').toEqual(times.map(() => times[0]));
  for (const page of pages) rooms.set(page, pages);
  await settleRoom(pages);
}

/** The room `page` belongs to after `alignRoom`, or null. */
export function roomOf(page: Page): readonly Page[] | null {
  return rooms.get(page) ?? null;
}

/** The room of `page`, which must have one (a spec error otherwise). */
export function roomWith(page: Page): readonly Page[] {
  const room = rooms.get(page);
  if (!room) throw new Error('the page is in no aligned room (joinRoom on the step clock)');
  return room;
}

/**
 * Steps every page of a room by `steps` simulation steps: slices of `ROOM_STEP_SLICE`, every
 * page by the same slice, then the barrier. Room time moves the same on every page. Pages
 * that left the room are not stepped.
 */
export async function stepRoom(pages: readonly Page[], steps: number): Promise<void> {
  const live = await inRoom(pages);
  for (let done = 0; done < steps; done += ROOM_STEP_SLICE) {
    const slice = Math.min(ROOM_STEP_SLICE, steps - done);
    await Promise.all(live.map((page) => page.evaluate((n) => window.__mc.step(n), slice)));
    await settleRoom(live);
  }
}

/** As `stepRoom`, but room time passes without simulating (`net.tick`). */
export async function tickRoom(pages: readonly Page[], steps: number): Promise<void> {
  const live = await inRoom(pages);
  for (let done = 0; done < steps; done += ROOM_STEP_SLICE) {
    const slice = Math.min(ROOM_STEP_SLICE, steps - done);
    await Promise.all(live.map((page) => page.evaluate((n) => window.__mc.net.tick(n), slice)));
    await settleRoom(live);
  }
}

/** The pages still in the room (a guest that left is `off`). */
async function inRoom(pages: readonly Page[]): Promise<Page[]> {
  const roles = await Promise.all(pages.map(async (page) => (await netOf(page)).role));
  return pages.filter((_, i) => roles[i] !== 'off');
}

/**
 * Steps the room slice by slice (`stepRoom`) until `check` holds after a barrier; fails after
 * `maxSteps`. For outcomes that need room time of a length the spec does not fix (creatures
 * wandering, a fall); the outcome is read only over a settled room.
 */
export async function stepRoomUntil(
  pages: readonly Page[],
  check: () => Promise<boolean>,
  maxSteps: number,
  what = 'the condition',
): Promise<void> {
  await roomUntil(pages, check, maxSteps, what, stepRoom);
}

/**
 * As `stepRoomUntil`, but room time passes without simulating (`tickRoom`): for a pose set
 * by the test that must reach the others and be drawn (after the interpolation delay).
 */
export async function tickRoomUntil(
  pages: readonly Page[],
  check: () => Promise<boolean>,
  maxSteps: number,
  what = 'the condition',
): Promise<void> {
  await roomUntil(pages, check, maxSteps, what, tickRoom);
}

async function roomUntil(
  pages: readonly Page[],
  check: () => Promise<boolean>,
  maxSteps: number,
  what: string,
  move: (pages: readonly Page[], steps: number) => Promise<void>,
): Promise<void> {
  await settleRoom(await inRoom(pages));
  for (let done = 0; ; done += ROOM_STEP_SLICE) {
    if (await check()) return;
    if (done >= maxSteps) throw new Error(`${what} did not hold within ${maxSteps} room steps`);
    await move(pages, ROOM_STEP_SLICE);
  }
}

/**
 * Steps `page` by `steps`: its whole room (`stepRoom`) when it is in one, else the page
 * alone; then the page is idle. For helpers shared by room and single-page code.
 */
export async function stepPage(page: Page, steps: number): Promise<void> {
  const room = roomOf(page);
  if (room && (await inRoom(room)).includes(page)) {
    await stepRoom(room, steps);
  } else {
    await page.evaluate((n) => window.__mc.step(n), steps);
  }
  await page.evaluate(() => window.__mc.whenIdle());
}

/** Steps of the eat input (`EAT_MS` 1 200 ms plus one), as `__mc.eat()` steps alone. */
const EAT_STEPS = 73;

/**
 * `__mc.eat()` for a page of a room: the eat input is held while every page steps through
 * the eat time (`eat()` would step that page alone); the host's answer is settled.
 */
export async function eatInRoom(page: Page): Promise<void> {
  await page.evaluate(() => window.__mc.holdEat(true));
  try {
    await stepRoom(roomWith(page), EAT_STEPS);
  } finally {
    await page.evaluate(() => window.__mc.holdEat(false));
  }
  await settleRoom(roomWith(page));
}
