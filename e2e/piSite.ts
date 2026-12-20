// Helpers of the Pi-storage specs (Storage 1b): one storage site per test on the shared server.
import type { Page, TestInfo } from '@playwright/test';
import { getState } from './game';

/** A site name unique to this test run (the server's pattern: lower case, digits, hyphens). */
export function piSite(info: TestInfo): string {
  const id = info.testId.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `t-${id.slice(-20)}-${info.repeatEachIndex}${info.retry}`;
}

/** The query that turns the Pi option on for this site. */
export function piQuery(site: string, extra = ''): string {
  return `?pistore=1&pisite=${site}${extra}`;
}

export const BRICKS = 8;

/** Places a marker block next to the player (test tool) and returns its position. */
export async function mark(page: Page, id = BRICKS): Promise<{ x: number; y: number; z: number }> {
  const { player } = await getState(page);
  const cell = { x: Math.floor(player.x) + 1, y: 100, z: Math.floor(player.z) };
  await page.evaluate(
    ([x, y, z, block]) => window.__mc.setBlock(x, y, z, block),
    [cell.x, cell.y, cell.z, id],
  );
  return cell;
}

/** Forces the autosave to write now. */
export function saveNow(page: Page): Promise<void> {
  return page.evaluate(() => window.__mc.saveNow());
}
