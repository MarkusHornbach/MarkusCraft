// Test 2b: the test font makes text the same width locally and in CI.
import { test, expect } from './fixtures';
import { openMenu } from './game';

/** One menu label's width with DejaVu Sans at the pinned size; measured locally, equal in CI. */
const EXPECTED_WIDTH = 102.11;

test('Test 2b AC-B7: a menu label has the same width on every machine', async ({ page }) => {
  await openMenu(page);
  const probe = await page.evaluate(() => {
    // The first visible label of the world menu (a text node's own box, no padding).
    const label =
      [...document.querySelectorAll('.world-menu button, .world-menu h2, .world-menu label')].find(
        (el) => el.getBoundingClientRect().width > 0 && (el.textContent ?? '').trim() !== '',
      ) ?? null;
    const range = document.createRange();
    if (label) range.selectNodeContents(label);
    const box = label ? range.getBoundingClientRect() : undefined;
    return {
      width: box?.width ?? -1,
      family: label ? getComputedStyle(label).fontFamily : '',
      text: label?.textContent ?? '',
    };
  });
  console.log(`text-width probe: "${probe.text}" ${probe.width.toFixed(2)} px (${probe.family})`);
  expect(probe.family).toContain('DejaVu Sans');
  expect(Math.abs(probe.width - EXPECTED_WIDTH)).toBeLessThanOrEqual(1);
});
