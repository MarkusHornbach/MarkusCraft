// Ghost blocks (Guide 1b): which empty sockets of the open build tasks are drawn. Pure; render only.
import { GHOST_MAX, GHOST_RANGE } from '../game/config';
import { openChapter, type WorldProgress } from '../progress/progress';
import type { ProgressTables } from '../progress/tables';
import { type SiteBlocks, type SiteCell, emptySockets, siteOf } from './buildSites';
import type { Story } from './story';

/** The ghosts to draw: the empty sockets within `range` of the eye, nearest first, at most `max`. */
export function ghostCells(
  story: Story,
  progress: WorldProgress,
  tables: ProgressTables,
  blocks: SiteBlocks,
  eye: { readonly x: number; readonly y: number; readonly z: number },
  range = GHOST_RANGE,
  max = GHOST_MAX,
): SiteCell[] {
  const chapter = openChapter(progress, tables);
  if (!chapter) return [];
  const found: { cell: SiteCell; d2: number }[] = [];
  for (const task of tables.tasks) {
    if (task.chapter !== chapter.id || progress.done.includes(task.id)) continue;
    const site = siteOf(story, task.id);
    if (!site) continue;
    for (const cell of emptySockets(site, blocks)) {
      const d2 =
        (cell.x + 0.5 - eye.x) ** 2 + (cell.y + 0.5 - eye.y) ** 2 + (cell.z + 0.5 - eye.z) ** 2;
      if (d2 <= range * range) found.push({ cell, d2 });
    }
  }
  found.sort(
    (a, b) => a.d2 - b.d2 || a.cell.x - b.cell.x || a.cell.y - b.cell.y || a.cell.z - b.cell.z,
  );
  return found.slice(0, max).map((f) => f.cell);
}
