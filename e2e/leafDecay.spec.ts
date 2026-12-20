// Camp 1a AC1.10: in `lab=leaf-decay` the player fells the tree ahead: its canopy is gone, the
// hedge of placed leaves and the leaves the second tree still holds stay, light stays right.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getBlock, step, submit, whenIdle } from './game';
import { resolved, untilReady } from './labHelpers';

const LOG = 5;
const LEAVES = 6;
/** Stone axe on a log: 500 ms, 30 steps; a few more for the tolerance of the clock. */
const BREAK_STEPS = 36;

/** The leaves in a box of the world, counted in the page. */
function countLeaves(
  page: Page,
  box: [number, number, number, number, number, number],
): Promise<number> {
  return page.evaluate(([x0, x1, y0, y1, z0, z1]) => {
    let n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) if (window.__mc.getBlock(x, y, z) === 6) n++;
      }
    }
    return n;
  }, box);
}

test('Camp 1a AC1.10: felling the tree takes its canopy, not the hedge or the next tree', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/?test=1&lab=leaf-decay');
  await untilReady(page);
  await whenIdle(page);
  const { r } = resolved('leaf-decay');
  const sx = Math.floor(r.pose.x);
  const sz = Math.floor(r.pose.z);
  const sy = r.stand.y;

  // The trunk ahead (west of the stand) and its logs.
  let trunk = Number.NaN;
  for (const x of [sx - 1, sx - 2, sx - 3]) {
    if ((await getBlock(page, x, sy + 1, sz)) === LOG) {
      trunk = x;
      break;
    }
  }
  expect(trunk).not.toBeNaN();
  const logs: number[] = [];
  for (let y = sy - 2; y < sy + 12; y++) {
    if ((await getBlock(page, trunk, y, sz)) === LOG) logs.push(y);
  }
  expect(logs.length).toBeGreaterThanOrEqual(4);

  // The hedge stands within two of the trunk (placed leaves) and the canopy is above it.
  const hedge: [number, number, number][] = [0, 1].map((dy) => [trunk - 2, logs[0] + dy, sz]);
  for (const [x, y, z] of hedge) expect(await getBlock(page, x, y, z)).toBe(LEAVES);
  const box: [number, number, number, number, number, number] = [
    trunk - 6,
    trunk + 6,
    logs[0] - 2,
    logs[logs.length - 1] + 3,
    sz - 6,
    sz + 6,
  ];
  const before = await countLeaves(page, box);
  expect(before).toBeGreaterThan(40);

  // Bottom-up, as a player breaks a trunk. Every break is accepted.
  for (const y of logs) {
    expect(await submit(page, { kind: 'startBreak', x: trunk, y, z: sz })).toBe(true);
    await step(page, BREAK_STEPS);
    expect(await submit(page, { kind: 'break', x: trunk, y, z: sz })).toBe(true);
  }
  await whenIdle(page);

  const after = await countLeaves(page, box);
  // The felled tree's canopy went: many leaves, but the rest of the box still has leaves.
  expect(before - after).toBeGreaterThan(15);
  expect(after).toBeGreaterThan(10);
  for (const [x, y, z] of hedge) expect(await getBlock(page, x, y, z)).toBe(LEAVES);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
