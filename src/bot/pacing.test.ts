// Story 2a AC1.5: the pacing measurement on hand-made runs, and the player-time formula.
import { describe, expect, it } from 'vitest';
import { PROGRESS_TABLES, type ProgressTables, type Task } from '../progress/tables';
import { SpeciesId } from '../creatures/species';
import {
  type PacedRun,
  type TaskPacing,
  estimatedPlayerMinutes,
  formatPacing,
  pacingChecks,
  pacingOf,
} from './pacing';
import { enOnlyText } from '../text/text';

function task(id: number, chapter: number, type: Task['type'] = 'flag', target = 0): Task {
  return { id, chapter, label: enOnlyText(`Test task ${id}`), type, target, count: 1, xp: 10 };
}

/** Two chapters of three tasks; a hostile hunt in the second. */
const TABLES: ProgressTables = {
  ...PROGRESS_TABLES,
  chapters: [
    { id: 1, title: enOnlyText('One') },
    { id: 2, title: enOnlyText('Two') },
  ],
  tasks: [
    task(1000, 1),
    task(1001, 1),
    task(1002, 1),
    task(1003, 2),
    task(1004, 2, 'hunt', SpeciesId.SNARLSTUMP),
    task(1005, 2),
  ],
};

function paced(
  t: number,
  chapter: number,
  kind: TaskPacing['kind'],
  ms: number,
  at: [number, number, number],
  cells = 0,
): TaskPacing {
  return { task: t, chapter, kind, ms, at, cells };
}

const RUN: PacedRun = {
  completed: true,
  totalMs: 100_000,
  start: [0, 64, 0],
  lowestHealth: 15,
  died: null,
  lightErrors: 0,
  timeline: [
    { ms: 10_000, kind: 'taskDone', detail: 'task 1000' },
    { ms: 10_000, kind: 'levelUp', detail: 'level 2' },
    { ms: 30_000, kind: 'storyChest', detail: 'chest a' },
    { ms: 70_000, kind: 'taskDone', detail: 'task 1001' },
    { ms: 80_000, kind: 'levelUp', detail: 'level 3' },
  ],
  openTasks: [
    { ms: 0, count: 3 },
    { ms: 40_000, count: 2 },
    { ms: 70_000, count: 1 },
  ],
  tasks: [
    paced(1000, 1, 'read', 10_000, [30, 64, 40]),
    paced(1001, 1, 'build', 20_000, [30, 64, 40], 6),
    paced(1002, 1, 'build', 30_000, [-50, 64, 40], 4),
    paced(1003, 2, 'mine', 50_000, [-50, 64, -40]),
    paced(1004, 2, 'hunt', 70_000, [60, 64, -80]),
    paced(1005, 2, 'place', 90_000, [60, 64, -80], 3),
  ],
};

describe('pacing', () => {
  it('Story 2a AC1.5: the formula multiplies (Story 1: 214 000 ms → 5.0 min at 1.4, 8.9 at 2.5)', () => {
    expect(estimatedPlayerMinutes(214_000, 1.4).toFixed(1)).toBe('5.0');
    expect(estimatedPlayerMinutes(214_000, 2.5).toFixed(1)).toBe('8.9');
    // Story 1b's mistake (a division) can never pass again.
    expect(estimatedPlayerMinutes(214_000, 2.5)).not.toBeCloseTo(214 / 2.5 / 60, 1);
  });

  it('Story 2a AC1.5: success gaps include the start and the end; one moment is one success', () => {
    const p = pacingOf(RUN, TABLES);
    // Marks 0, 10, 30, 70, 80, 100 (s; two events at 10 are one): gaps 10, 20, 40, 10, 20.
    expect(p.gapMaxMs).toBe(40_000);
    expect(p.gapMedianMs).toBe(20_000);
    expect(p.totalMs).toBe(100_000);
  });

  it('Story 2a AC1.5: open-task shares hold each sample until the next', () => {
    const p = pacingOf(RUN, TABLES);
    expect(p.open2).toBeCloseTo(0.7);
    expect(p.open3).toBeCloseTo(0.4);
  });

  it('Story 2a AC1.5: kinds, building per chapter and the longest run of one kind', () => {
    const p = pacingOf(RUN, TABLES);
    expect(p.chapters.map((c) => c.kinds)).toEqual([
      ['read', 'build', 'build'],
      ['mine', 'hunt', 'place'],
    ]);
    expect(p.chapters.map((c) => [c.buildTasks, c.buildCells])).toEqual([
      [2, 10],
      [1, 3],
    ]);
    expect(p.kinds).toEqual(['read', 'build', 'mine', 'hunt', 'place']);
    expect(p.sameKindRun).toBe(2);
    expect(p.fights).toBe(1);
  });

  it('Story 2a AC1.5: the tour, the farthest place and the directions', () => {
    const p = pacingOf(RUN, TABLES);
    // 50 (start → 30,40), 0, 80, 80, hypot(110, 40), 0.
    expect(p.tour).toBeCloseTo(50 + 80 + 80 + Math.hypot(110, 40));
    expect(p.farthest).toBeCloseTo(100);
    expect(p.quadrants).toBe(4);
  });

  it('Story 2a AC1.5: level-ups and the checks name what fails', () => {
    const p = pacingOf(RUN, TABLES);
    expect(p.levelUps).toEqual([
      { level: 2, ms: 10_000 },
      { level: 3, ms: 80_000 },
    ]);
    const checks = pacingChecks(p, RUN);
    expect(checks.map((c) => c.id)).toEqual([
      'P1',
      'P2',
      'P3',
      'P4',
      'P5',
      'P6',
      'P7',
      'P8',
      'P10',
      'P12',
    ]);
    // 100 s of bot time is far below two hours; the adventure's top level is never reached.
    expect(checks.find((c) => c.id === 'P1')?.ok).toBe(false);
    expect(checks.find((c) => c.id === 'P2')?.ok).toBe(false);
    expect(checks.find((c) => c.id === 'P12')?.ok).toBe(true);
    const text = formatPacing('test', RUN, TABLES);
    expect(text).toContain('- [ ] P1 length');
    expect(text).toContain('- [x] P12');
  });
});
