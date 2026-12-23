// The bot's table and the balance targets (Phase 8 plan 5.10).
import { describe, expect, it } from 'vitest';
import { TASKS } from '../progress/tables';
import type { BotRun } from './Bot';
import {
  buildReport,
  darkBreakRows,
  formatDarkBreaks,
  formatPlaces,
  formatRadar,
  formatReport,
  formatHealth,
  formatFights,
  formatSafeZone,
  median,
  safeRadiusFor,
  spawnPlaces,
} from './report';
import { Block } from '../world/blocks';
import { emptyHunting } from './hunt';
import { emptyEnemies, fightEntry } from './fight';
import { fightFailures, guardFailures } from './fightChecks';
import { english } from '../text/text';

/** A run whose tasks each took `minutes` of estimated player time (bot time / 2.5). */
function run(minutes: number, completed = true): BotRun {
  const ms = (minutes * 60_000) / 2.5;
  return {
    seed: 1,
    gen: { version: 1 },
    completed,
    error: completed ? null : 'stuck',
    stoppedAt: null,
    guardTier: null,
    tasks: TASKS.map((t, i) => ({
      id: t.id,
      label: english(t.label),
      chapter: t.chapter,
      ms,
      atMs: ms * (i + 1),
    })),
    levelUps: [2, 3, 4, 5, 6, 7].map((level, i) => ({ level, atMs: ms * 3 * (i + 1) })),
    totalMs: ms * TASKS.length,
    actions: 300,
    broken: 120,
    allUnlocked: completed,
    lightErrors: 0,
    darkBreaks: [],
    maxSpawnDistance: 40 + minutes,
    maxTripSpawnDistance: 0,
    hunting: emptyHunting(),
    enemies: emptyEnemies(),
    recipesCrafted: [],
    health: {
      lowest: 20 - Math.round(minutes),
      falls: 1,
      largestDrop: 6,
      fallDamage: 2,
      drownTicks: 0,
      died: null,
      tasks: [{ task: 3, falls: 1, fallDamage: 2, drownTicks: 0 }],
    },
    radarAtMs: ms * 8,
    radarUnlocked: completed,
    radar: [
      {
        task: 12,
        kind: 'coal',
        radar: { dx: 3, dy: -2, dz: 1, dist: 3.74 },
        bruteForce: { dx: 3, dy: -2, dz: 1, dist: 3.74 },
      },
      {
        task: 16,
        kind: 'iron',
        radar: { dx: 9, dy: -6, dz: 2, dist: 11 },
        bruteForce: { dx: 9, dy: -6, dz: 2, dist: 11 },
      },
    ],
    places: [],
    accidentalLoots: 0,
    trips: [],
  };
}

describe('bot report', () => {
  it('median', () => {
    expect(median([])).toBe(0);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it('two minutes per task: every target holds', () => {
    const report = buildReport([run(2), run(2), run(1.5)]);
    expect(report.total.median).toBeCloseTo(42, 6);
    expect(report.tasks[0].max).toBeCloseTo(2, 6);
    expect(report.levels.map((l) => l.label)).toEqual([
      'Level 2',
      'Level 3',
      'Level 4',
      'Level 5',
      'Level 6',
      'Level 7',
    ]);
    expect(report.levelGap.median).toBeCloseTo(6, 6);
    expect(report.checks.every((c) => c.ok)).toBe(true);
    expect(formatReport(report)).toContain('| Total | 42.0 | 42.0 |');
  });

  it('a slow book and a failed run break the targets', () => {
    const report = buildReport([run(6), run(6, false)]);
    expect(report.failed).toEqual(['seed 1: stuck']);
    const failing = report.checks.filter((c) => !c.ok).map((c) => c.text);
    expect(failing.some((t) => t.startsWith('total'))).toBe(true);
    expect(failing.some((t) => t.startsWith('task'))).toBe(true);
    expect(failing.some((t) => t.startsWith('chapter'))).toBe(true);
    expect(failing.some((t) => t.startsWith('largest level gap'))).toBe(true);
    expect(failing.some((t) => t.startsWith('all 2 runs'))).toBe(true);
    expect(formatReport(report)).toContain('- [ ] all 2 runs complete');
  });
});

describe('dark-break report (Fix Adventure 1 AC2.4)', () => {
  it('median and maximum per task, all blocks and ores; tasks without any are left out', () => {
    const a = {
      ...run(2),
      darkBreaks: [
        { task: 6, block: Block.STONE, count: 50 },
        { task: 6, block: Block.COAL_ORE, count: 2 },
      ],
    };
    const b = { ...run(2), darkBreaks: [{ task: 6, block: Block.STONE, count: 10 }] };
    const c = run(2);
    const rows = darkBreakRows([a, b, c]);
    expect(rows).toEqual([
      {
        task: 6,
        label: '6 Mine 64 stone',
        all: { median: 10, max: 52 },
        ores: { median: 0, max: 2 },
      },
    ]);
    const text = formatDarkBreaks(rows, 3);
    expect(text).toContain('| 6 Mine 64 stone | 10 | 52 | 0 | 2 |');
    expect(formatDarkBreaks([], 3)).toContain('(none)');
  });

  it('Phase 8B1 AC2.5 the radar section', () => {
    const text = formatRadar([run(2), run(3)]);
    expect(text).toContain('Radar (2 runs)');
    expect(text).toContain('Unlocked in 2 runs: median 20 min, max 24 min');
    expect(text).toContain('| 12 Mine 32 coal | coal | 2 | 3.7 | -2 | yes |');
    expect(text).toContain('| 16 Mine 20 iron ore | iron | 2 | 11 | -6 | yes |');
    const off = run(2);
    off.radar = [{ ...off.radar[0], radar: null }];
    expect(formatRadar([off])).toContain('| NO |');
  });
});

describe('places in the report (Phase 8B2b AC5.3)', () => {
  it('prints the median distance from the spawn and the task 16 agreement', () => {
    const one = run(1);
    one.places = [
      { task: 16, kind: 'shaft', radar: null, bruteForce: null, block: null },
      {
        task: 16,
        kind: 'cave',
        radar: { dx: 1, dy: 2, dz: 3, dist: 3.7 },
        bruteForce: { dx: 1, dy: 2, dz: 3, dist: 3.7 },
        block: 0,
      },
    ];
    const text = formatPlaces(
      [one],
      [
        { shaft: 30, cave: 10 },
        { shaft: 50, cave: null },
        { shaft: 40, cave: 20 },
      ],
    );
    expect(text).toContain('| shaft | 3 | 40 | 50 | yes (1) |');
    expect(text).toContain('| cave | 2 | 15 | 20 | yes (1) |');
    const gen3 = spawnPlaces(
      1337,
      { version: 3, options: { terrain: 'balanced', trees: 'few' } },
      192,
    );
    expect(gen3.shaft).toBeGreaterThanOrEqual(24);
    expect(gen3.shaft).toBeLessThanOrEqual(64);
    expect(spawnPlaces(1337, { version: 1 }, 192)).toEqual({ shaft: null, cave: null });
  });
});

describe('the safe zone (Phase 9A1 AC8.1, AC8.2)', () => {
  it('rounds the largest distance plus 32 up to 16, at least 96', () => {
    expect(safeRadiusFor(10)).toBe(96);
    expect(safeRadiusFor(64)).toBe(96);
    expect(safeRadiusFor(64.5)).toBe(112);
    expect(safeRadiusFor(100)).toBe(144);
  });

  it('prints median and maximum, and the loot trips apart', () => {
    const text = formatSafeZone(
      [run(2), run(4), run(6)],
      [{ ...run(1), maxTripSpawnDistance: 150 }],
    );
    expect(text).toContain('median 44.0, maximum 46.0 over 3 runs; SAFE_RADIUS from it: 96.');
    expect(text).toContain('Loot trips (left out): median 150.0, maximum 150.0.');
  });
});

describe('the Health section (Phase 9B1 AC6.2)', () => {
  it('Phase 9B1 AC6.2: medians, maxima, the lowest health and the tasks with damage', () => {
    const text = formatHealth([run(2), run(4), run(6)]);
    expect(text).toContain('Runs: 3, deaths: 0, lowest health over all runs: 14 of 20');
    expect(text).toContain('| Fall damage (points) | 2 | 2 |');
    expect(text).toContain('| Lost from full (20 − lowest) | 4 | 6 |');
    expect(text).toContain('| 3 | 3 | 6 | 0 |');
    const calm = formatHealth([{ ...run(1), health: { ...run(1).health, tasks: [] } }]);
    expect(calm).toContain('No task took damage.');
  });
});

describe('the Fights section and checks (Phase 9D1 AC8.1–AC8.3)', () => {
  function fought(lowest: number, aggroBefore = 0): BotRun {
    const base = run(2);
    const enemies = emptyEnemies();
    const t = fightEntry(enemies, 27);
    Object.assign(t, { fights: 3, kills: 3, slamsTaken: 1, slamsDodged: 2, lowest, eats: 0 });
    enemies.chapters.push({ chapter: 7, aggro: 4, damage: 2, guardAggro: 0, guardStands: 0 });
    if (aggroBefore > 0)
      enemies.chapters.push({
        chapter: 6,
        aggro: aggroBefore,
        damage: 0,
        guardAggro: 0,
        guardStands: 0,
      });
    return { ...base, enemies, recipesCrafted: [25] };
  }

  it('Phase 9D1 AC8.3: medians per task, the lowest health, aggro and damage per chapter', () => {
    const text = formatFights([fought(18), fought(14), fought(20)]);
    expect(text).toContain('## Fights');
    expect(text).toContain('| 27 | 3 | 0 | 1 | 2 | 0 | 0 | 14 | 0 | 0 |');
    expect(text).toContain('| 7 | 12 | 6 | 0 | 0 |');
    expect(text).not.toContain('Cragkeepers defeated');
  });

  it('Phase 9E1 AC9.4: lunges taken and dodged, guard aggro per chapter, the tiers fought', () => {
    const runs = [fought(18), fought(14)].map((r, i) => {
      const t = fightEntry(r.enemies, 30);
      Object.assign(t, { fights: 1, kills: 1, lungesTaken: i, lungesDodged: 2 + i });
      r.enemies.chapters.push({ chapter: 8, aggro: 1, damage: 5, guardAggro: 1, guardStands: 0 });
      return { ...r, guardTier: i + 1 };
    });
    const text = formatFights(runs);
    expect(text).toContain('| 30 | 1 | 0 | 0 | 0 | 1 | 3 | 20 | 0 | 0 |');
    expect(text).toContain('| 8 | 2 | 10 | 2 | 0 |');
    expect(text).toContain('Cragkeepers defeated: 2 of 2 runs, tier 1 in 1, tier 2 in 1.');
  });

  it('Phase 9E1 AC9.2, AC9.3: the guard checks', () => {
    const r = { ...fought(18), tasks: [] };
    expect(guardFailures(r)).toEqual(['no Cragkeeper defeated', 'no iron sword crafted']);
    r.enemies.chapters.push({ chapter: 5, aggro: 0, damage: 0, guardAggro: 1, guardStands: 2 });
    const done: BotRun = {
      ...r,
      recipesCrafted: [25, 27],
      tasks: [{ id: 30, label: 'Defeat a Cragkeeper', chapter: 8, ms: 1000, atMs: 1000 }],
    };
    expect(guardFailures(done)).toEqual(['chapter 5: 1 guard aggro, 2 stands']);
  });

  it('Phase 9E1 AC9.3: a run stopped at a task the world cannot give is listed as failed', () => {
    const r = { ...run(2), completed: false, stoppedAt: { task: 30, text: 'Needs it' } };
    expect(buildReport([r]).failed).toEqual(['seed 1: task 30: Needs it']);
  });

  it('Phase 9D1 AC8.1: aggro before chapter 7 and a run without the block fail', () => {
    expect(fightFailures(fought(18))).toEqual([]);
    expect(fightFailures(fought(18, 2))).toEqual(['chapter 6: 2 aggro, 0 damage']);
    expect(fightFailures({ ...fought(18), recipesCrafted: [] })).toEqual([
      'no heartwood block crafted',
    ]);
    expect(fightFailures({ ...fought(18), maxSpawnDistance: 151 })).toHaveLength(1);
  });
});
