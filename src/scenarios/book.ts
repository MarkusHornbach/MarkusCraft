// The task book of a lab scenario: every task of the chapters before the open one done.
import type { WorldProgress } from '../progress/progress';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';

/** The book with chapters 1 to `openChapter` − 1 done (table order) and the sum of their XP. */
export function scenarioBook(
  openChapter: number,
  tables: ProgressTables = PROGRESS_TABLES,
): { progress: WorldProgress; xp: number } {
  const done = tables.tasks.filter((t) => t.chapter < openChapter);
  return {
    progress: { done: done.map((t) => t.id), counts: [] },
    xp: done.reduce((sum, t) => sum + t.xp, 0),
  };
}
