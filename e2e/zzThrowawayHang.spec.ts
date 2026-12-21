// THROWAWAY (Test 2a, AC-A5): a test that never ends, to show the nightly naming a timeout.
import { test } from './fixtures';

test('Throwaway AC-A5: a test that hangs', async ({ page }) => {
  await page.goto('/?test=1');
  await new Promise<never>(() => {});
});
