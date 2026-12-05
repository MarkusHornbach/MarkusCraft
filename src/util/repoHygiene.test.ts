// Guards hard rule 1: no third-party game names or binary assets in the repository.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
  .split('\n')
  .filter((file) => file.length > 0);

// The asset rule itself has to name what it forbids; nothing else may.
const NAME_ALLOWED = (file: string): boolean =>
  file === 'CLAUDE.md' || file === 'README.md' || file.startsWith('docs/');
// Built from parts so this test file does not contain the words itself.
const FORBIDDEN = new RegExp(['mine' + 'craft', 'mo' + 'jang'].join('|'), 'i');

const BINARY_ASSET =
  /\.(png|jpe?g|gif|webp|bmp|ico|svg|avif|mp3|ogg|wav|flac|m4a|mp4|webm|ttf|otf|woff2?|eot)$/i;

describe('repository hygiene (AC12.4)', () => {
  it('lists tracked files', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain('src/main.ts');
  });

  it('contains no protected names outside the asset rule', () => {
    const offenders: string[] = [];
    for (const file of files) {
      if (FORBIDDEN.test(file)) offenders.push(file);
      if (NAME_ALLOWED(file) || BINARY_ASSET.test(file)) continue;
      if (FORBIDDEN.test(readFileSync(file, 'utf8'))) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('contains no image, audio or font files except the e2e reference screenshots (Phase 2 AC3.6)', () => {
    const assets = files.filter((file) => BINARY_ASSET.test(file));
    const unexpected = assets.filter((file) => !/^e2e\/screenshots\/[a-z0-9-]+\.png$/.test(file));
    expect(unexpected).toEqual([]);
    // Nineteen reference screenshots: nine from Phases 1 and 2, `rocky-hill` and `world-menu`
    // from Phase 3 part A, `gathering-hud`, `inventory`, `palette` and `inventory-touch`
    // from part B, `recipe-list`, `recipe-list-touch`, `item-icons` and `stations` from part C.
    // Phase 4 part A added three of the light; part P `bench-start` and `bench-result`.
    // Phase 5 part A added `pad-glyphs`, `pad-world-menu` and `pad-pause`; part B
    // `pad-inventory` and `pad-recipe-list`. Phase 6 part A added `net-test`; part B
    // `remote-player`, `remote-player-night`, `join-section` and `room-panel`; part D
    // `figure-sheet` and `player-section`. Phase 7 part A added `gen2-balanced-few`,
    // `gen2-flat-many` and `gen2-hilly-normal`. Phase 8 part A1 added `tasks-tab`,
    // `tasks-tab-touch`, `recipe-list-locked` and `progress-notice`. Polish 2 added
    // `task-tracker` and `task-tracker-touch`. Phase 8 part B2a added `cave-tunnel`,
    // `mine-shaft` and `ravine`. Phase 8 part B2b added `radar-places` and
    // `map-tab-places` and removed `map-tab-touch` (the same picture as `map-tab-places`).
    // Phase 8 part B3a2 added `chest-screen`, `chest-screen-touch`, `pad-chest-screen` and
    // `chest-block`. Phase 8 part B3b added `loot-chest`, `chest-hint` and `map-tab-loot`
    // and removed `map-tab-places` (the menu world is generator 4: the same screen with a
    // Chest row). Phase 9 part A1 added `creature-sheet` and `animals-meadow`; part B1
    // `hud-health`, `hud-health-phone` and `death-overlay`. Phase 9 part C1 added `hunt-target`, `hunt-hurt`, `eat-bar` and
    // `item-icons-hunting`. Lab 1a added `lab-screen` and `lab-screen-touch`; Lab 1b
    // `dev-panel` and `dev-panel-touch`. Phase 9 part D1 added `snarl-tiers`,
    // `snarl-windup` and `heartwood-items`; part E1 `crag-tiers`, `crag-telegraph`,
    // `sword-items` and `radar-camp`. Map 1a added `map-tab-wide`, `map-tab-phone`,
    // `radar-circle-zoom` and `map-legend-toggles`. Map 1b added `map-tab-rings`.
    expect(assets.length).toBe(87);
  });
});
