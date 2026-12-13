// Lab 1a AC3.1, AC3.2: every scenario opens, the second of two parts (the first is in `lab.spec.ts`).
import { test } from './fixtures';
import { opensInTest, opensWithoutTest } from './labHelpers';

test.describe('Lab 1a: every scenario opens (part 2 of 2)', () => {
  test('AC3.1: lab=<id> without test=1, for every registry entry', async ({ page }) => {
    test.setTimeout(300_000);
    await opensWithoutTest(page, 2, 2);
  });

  test('AC3.2: test=1&lab=<id> for every registry entry', async ({ page }) => {
    test.setTimeout(300_000);
    await opensInTest(page, 2, 2);
  });
});
