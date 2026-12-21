// Shared Playwright fixture: fails any test whose page logs errors/warnings or throws.
import { type Page, test as base, expect } from '@playwright/test';

/**
 * Messages proven to come from software WebGL itself, not from the game.
 * Keep this list minimal; every entry needs a comment.
 */
export const ALLOWED_CONSOLE: RegExp[] = [
  // Only with MC_CONTAINER_GPU_STALL=1: the cloud container's Chromium (SwiftShader over
  // Vulkan) logs this in every test; CI's own browser does not (docs/fix-pad-flaky-report.md).
  ...(process.env.MC_CONTAINER_GPU_STALL === '1'
    ? [/GL Driver Message \(OpenGL, Performance, .*\): GPU stall due to ReadPixels/]
    : []),
];

/**
 * One font for every page (Test 2b): `system-ui` resolves to Inter in the cloud container and to
 * a wider face on CI's runner, which moved text and the reference screenshots. DejaVu Sans is
 * installed in both (`fc-list` is checked in `ci.yml` and `nightly.yml`).
 */
export const TEST_FONT_FAMILY = 'DejaVu Sans';
const TEST_FONT_CSS = `*, *::before, *::after { font-family: "${TEST_FONT_FAMILY}" !important; }`;

/** Gives a page the test font before any of its scripts run (also for `players.open`). */
export async function useTestFont(page: Page): Promise<void> {
  await page.addInitScript((css) => {
    const style = document.createElement('style');
    style.dataset.testFont = '';
    style.textContent = css;
    // The script can run before the root element exists: wait for it.
    const add = (): boolean => {
      if (!document.documentElement) return false;
      document.documentElement.appendChild(style);
      return true;
    };
    if (!add()) {
      const observer = new MutationObserver(() => {
        if (add()) observer.disconnect();
      });
      observer.observe(document, { childList: true });
    }
  }, TEST_FONT_CSS);
}

export const test = base.extend<{ consoleProblems: string[]; allowConsole: RegExp[] }>({
  page: async ({ page }, use) => {
    await useTestFont(page);
    await use(page);
  },
  // Console messages one spec file allows on top of ALLOWED_CONSOLE (`test.use({ allowConsole })`).
  allowConsole: [[], { option: true }],
  consoleProblems: [
    async ({ page, allowConsole }, use) => {
      const problems: string[] = [];
      page.on('console', (msg) => {
        const type = msg.type();
        if (type !== 'error' && type !== 'warning') return;
        const text = msg.text();
        if (ALLOWED_CONSOLE.some((re) => re.test(text))) return;
        if (allowConsole.some((re) => re.test(text))) return;
        problems.push(`[console.${type}] ${text}`);
      });
      page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
      await use(problems);
      expect(problems, 'the page must not log errors or warnings').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
