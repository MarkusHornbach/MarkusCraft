// Language 1b: the game in German: the choice, what every screen shows, and the layout.
import { expect, test } from './fixtures';
import { createWorld, openMenu, pauseWithMouse } from './game';

const row = '.pause-screen .language-row';

test('AC2.3: the language row reloads the page into the other language and keeps the choice', async ({
  page,
}) => {
  await openMenu(page, '?lang=');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.world-settings-button:visible, .world-form-settings-button:visible').click();
  await expect(page.locator(row)).toBeVisible();
  await expect(page.locator(`${row} .selected`)).toHaveText('English');
  await page.locator(`${row} [data-language="de"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('de');
  // Kept: an address that names no language of its own takes the stored one.
  await openMenu(page, '?lang=');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.locator('.world-settings-button:visible, .world-form-settings-button:visible').click();
  await expect(page.locator(`${row} .selected`)).toHaveText('Deutsch');
});

test('AC2.3, AC2.4: no choice in a world, and no row without `lang`', async ({ page }) => {
  await openMenu(page, '?lang=en');
  await createWorld(page);
  await pauseWithMouse(page);
  await expect(page.locator(`${row} [data-language="de"]`)).toBeDisabled();
  await openMenu(page);
  await page.locator('.world-settings-button:visible, .world-form-settings-button:visible').click();
  await expect(page.locator('.setting-row').first()).toBeVisible();
  await expect(page.locator(row)).toHaveCount(0);
});
