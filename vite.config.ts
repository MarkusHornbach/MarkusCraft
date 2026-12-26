// Vite build + Vitest configuration.
import { execSync } from 'node:child_process';
import { configDefaults, defineConfig } from 'vitest/config';
import { readQuarantine, vitestExcludes } from './scripts/ci/quarantine.mjs';
import { buildCommit } from './src/game/buildCommit.ts';

// Coverage runs skip wall-clock limits (see src/testing/timing.ts).
const withCoverage = process.argv.some((arg) => arg.startsWith('--coverage'));

/** The checkout's HEAD commit, or null without git. */
function gitHead(): string | null {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  } catch {
    return null;
  }
}

export default defineConfig({
  base: './',
  define: { __BUILD_COMMIT__: JSON.stringify(buildCommit(process.env, gitHead)) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1400 },
  // `/api/storage` reaches the reference storage server (`npm run storage`), as nginx does on
  // the Pi; headers pass through, so `pisite` works (Storage 1b).
  server: { proxy: { '/api/storage': 'http://127.0.0.1:9100' } },
  preview: { port: 4173, strictPort: true, proxy: { '/api/storage': 'http://127.0.0.1:9100' } },
  test: {
    environment: 'node',
    env: { MC_COVERAGE: withCoverage ? '1' : '0' },
    // The terrain property tests generate hundreds of chunks; allow for slow CI machines.
    // Coverage makes the slow tests several times slower still.
    testTimeout: withCoverage ? 240_000 : 60_000,
    include: ['src/**/*.test.ts', 'scripts/ci/**/*.test.ts', 'server/**/*.test.ts'],
    // Quarantined unit tests (tests/quarantine.json) are skipped by file; MC_QUARANTINE=run runs them.
    // `*.perf.test.ts` are the millisecond comparisons of `npm run test:perf` (MC_PERF=1).
    exclude: [
      ...configDefaults.exclude,
      ...(process.env.MC_PERF === '1' ? [] : ['src/**/*.perf.test.ts']),
      ...vitestExcludes(readQuarantine()),
    ],
    coverage: {
      provider: 'v8',
      include: [
        'src/world/**',
        'src/player/**',
        'src/util/**',
        'src/text/**',
        'src/actions/**',
        'src/items/**',
        'src/progress/**',
        'src/bot/**',
        'src/combat/**',
        'src/radar/**',
        'src/creatures/**',
        'src/health/**',
        'src/hunting/**',
        'src/enemies/**',
        'src/guards/**',
        'src/scenarios/**',
        'src/story/**',
        'src/save/**',
        'src/bench/**',
        'src/net/**',
        'src/render/textures/tiles.ts',
        'src/render/textures/itemIcons.ts',
        'src/render/textures/cracks.ts',
        'src/render/textures/figureTexture.ts',
        'src/render/textures/creatureTexture.ts',
        'src/input/TouchTracker.ts',
        'src/input/padMapping.ts',
        'src/input/focusMove.ts',
        'src/input/keyLabels.ts',
        'src/game/autosave.ts',
        'src/game/perfStats.ts',
        'src/game/netConfig.ts',
        'src/game/buildCommit.ts',
        'src/game/piStore.ts',
        'src/game/storageConfig.ts',
        'src/game/deviceId.ts',
        'src/game/piLock.ts',
        'src/game/saveProblem.ts',
        'src/game/journey.ts',
        'server/storage/*.mjs',
      ],
      // The folders' CLAUDE.md files are no code (they only fill the log with parse errors).
      exclude: ['**/*.test.ts', '**/*.md'],
      thresholds: { lines: 85 },
      reporter: ['text-summary', 'html'],
    },
  },
});
