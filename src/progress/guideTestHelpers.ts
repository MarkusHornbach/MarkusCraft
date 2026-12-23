// Small helpers of the guide tests (not game code).
import { type ProgressOutcome, type WorldProgress, completeProgress } from './progress';
import { PROGRESS_TABLES } from './tables';
import { english } from '../text/text';

export { completeProgress };
export const EMPTY_PROGRESS: WorldProgress = { done: [], counts: [] };

/** The Adventure's notice of an outcome list, spelled out: what the game said before Guide 1a. */
export function noticeTextsFor(outcomes: readonly ProgressOutcome[]): string[] {
  return outcomes.flatMap((o) => {
    if (o.kind !== 'chapterDone') return [];
    const chapter = PROGRESS_TABLES.chapters.find((c) => c.id === o.chapter);
    return chapter ? [`Chapter done: ${english(chapter.title)}`] : [];
  });
}
