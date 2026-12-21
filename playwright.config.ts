// Playwright configuration: Chromium with software WebGL against the production build.
import { defineConfig } from '@playwright/test';
import { gateGrepInvert, readQuarantine } from './scripts/ci/quarantine.mjs';

/** Spec files whose tests open two or more game pages (Phase 6 part B on). */
const MULTIPLAYER = /\/mp[A-Z]\w*\.spec\.ts$/;

export default defineConfig({
  testDir: 'e2e',
  // Two game loads and pictures need more than a minute on a slow CI runner; no test asserts a
  // time (docs/test-tiers.md), so the budget only decides how long a hung test is waited for.
  timeout: 120_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  // No second try, anywhere (docs/test-tiers.md): a failing test is fixed at its cause or
  // quarantined with a named cause.
  retries: 0,
  // Playwright stops before the job's time limit, so the report of the shard is always written
  // and the tests it cut off are named (MC_GLOBAL_TIMEOUT_MIN: the job limit minus 5 minutes).
  globalTimeout: process.env.MC_GLOBAL_TIMEOUT_MIN
    ? Number(process.env.MC_GLOBAL_TIMEOUT_MIN) * 60_000
    : 0,
  // The gate skips the quarantined tests (tests/quarantine.json; MC_QUARANTINE=run runs them)
  // and the nightly tier (@nightly; MC_NIGHTLY=1 runs them). A command line `--grep-invert`
  // would replace both, so the gate never passes one.
  grepInvert: gateGrepInvert(readQuarantine()),
  // In CI every shard writes a blob report; the `report` job merges them into HTML and JSON.
  reporter: process.env.CI ? [['list'], ['blob']] : [['list']],
  snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
  expect: {
    // Software WebGL is slow; stable screenshots need more than the default 5 s.
    timeout: 30_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, threshold: 0.2, animations: 'disabled' },
  },
  projects: [
    { name: 'game', testIgnore: MULTIPLAYER },
    {
      // Several software-rendered pages per test: run one test at a time, next to the rest.
      // With more, WebRTC connections between the pages starve on a 4-core machine.
      name: 'multiplayer',
      testMatch: MULTIPLAYER,
      workers: 1,
    },
  ],
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
    trace: 'off',
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: [
    {
      command: 'npm run preview',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // The local PeerJS server of the multiplayer tests (Phase 6); no test reaches outside.
      command: 'npm run signal',
      url: 'http://127.0.0.1:9000/',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      // The reference storage server of the Pi-storage specs (Storage 1b); the preview server
      // proxies /api/storage to it and each spec uses its own `pisite`.
      command: 'npm run storage',
      url: 'http://127.0.0.1:9100/api/storage/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
