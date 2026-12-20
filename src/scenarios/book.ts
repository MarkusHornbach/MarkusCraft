// The task book of a lab scenario: every task of the chapters before the open one done.
import type { WorldProgress } from '../progress/progress';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';

/**
 * The book with every chapter before `openChapter` done (table order) and the sum of their
 * XP. Story 2a: a story's tables, whose chapter ids start at 1000.
 */
export function scenarioBook(
  openChapter: number,
  tables: ProgressTables = PROGRESS_TABLES,
  leaveLast = false,
): { progress: WorldProgress; xp: number } {
  const index = tables.chapters.findIndex((c) => c.id === openChapter);
  const before = new Set(tables.chapters.slice(0, Math.max(0, index)).map((c) => c.id));
  const last = tables.tasks[tables.tasks.length - 1];
  const done = leaveLast
    ? tables.tasks.filter((t) => t !== last)
    : tables.tasks.filter((t) => before.has(t.chapter));
  return {
    progress: { done: done.map((t) => t.id), counts: [] },
    xp: done.reduce((sum, t) => sum + t.xp, 0),
  };
}
