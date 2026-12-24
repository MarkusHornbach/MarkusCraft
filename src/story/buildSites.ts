// Building sites (Guide 1b): the cells and wanted blocks of a build task, derived from the story's triggers.
import { CHUNK_SIZE } from '../game/config';
import type { Condition } from './conditions';
import { layoutOf } from './baseLayout';
import { isLever } from '../world/blocks';
import { type StoryLayout, refCell } from './layout';
import type { Story } from './story';

export interface SiteCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly block: number;
}

/** A flag task's building site: the `blockAt` cells (any depth under `all`) of its trigger. */
export interface BuildSite {
  readonly task: number;
  readonly flag: string;
  /** In the order the triggers list them. */
  readonly cells: readonly SiteCell[];
  /** The block most cells want (the one named in the tracker's line). */
  readonly block: number;
  /** The chunks the cells lie in, `cx,cz` keys. */
  readonly chunks: readonly [number, number][];
}

/** The `blockAt` leaves that must all hold: the condition itself or under `all`s only. */
function leaves(rule: Condition, out: { at: string | readonly number[]; block: number }[]): void {
  if ('blockAt' in rule) {
    // Story 3 H5: a lever is pulled, not built.
    if (!isLever(rule.block)) out.push({ at: rule.blockAt, block: rule.block });
  } else if ('all' in rule) for (const r of rule.all) leaves(r, out);
}

/** The sites of a story's flag tasks; a flag no `blockAt` trigger sets has none. */
function derive(story: Story, layout: StoryLayout): BuildSite[] {
  const sites: BuildSite[] = [];
  for (const task of story.book.tasks) {
    if (task.type !== 'flag' || task.flag === undefined) continue;
    const found: { at: string | readonly number[]; block: number }[] = [];
    for (const trigger of story.triggers) {
      if (trigger.set?.includes(task.flag)) leaves(trigger.when, found);
    }
    const cells: SiteCell[] = [];
    for (const leaf of found) {
      const cell = refCell(leaf.at as never, layout);
      if (cell) cells.push({ x: cell[0], y: cell[1], z: cell[2], block: leaf.block });
    }
    if (cells.length === 0) continue;
    const counts = new Map<number, number>();
    for (const c of cells) counts.set(c.block, (counts.get(c.block) ?? 0) + 1);
    let block = cells[0].block;
    for (const [b, n] of counts) if (n > (counts.get(block) ?? 0)) block = b;
    const chunkKeys = new Map<string, [number, number]>();
    for (const c of cells) {
      const cx = Math.floor(c.x / CHUNK_SIZE);
      const cz = Math.floor(c.z / CHUNK_SIZE);
      chunkKeys.set(`${cx},${cz}`, [cx, cz]);
    }
    sites.push({ task: task.id, flag: task.flag, cells, block, chunks: [...chunkKeys.values()] });
  }
  return sites;
}

const cache = new WeakMap<Story, readonly BuildSite[]>();

/** Every building site of the story, in book order; cached per story. */
export function buildSitesOf(story: Story): readonly BuildSite[] {
  let sites = cache.get(story);
  if (!sites) {
    sites = derive(story, layoutOf(story));
    cache.set(story, sites);
  }
  return sites;
}

/** The site of a task, or undefined. */
export function siteOf(story: Story, task: number): BuildSite | undefined {
  return buildSitesOf(story).find((s) => s.task === task);
}

export interface SiteCount {
  readonly filled: number;
  readonly total: number;
  readonly block: number;
}

/** What the world can say of blocks: a loaded-chunk test and a reader. */
export interface SiteBlocks {
  getBlock(x: number, y: number, z: number): number;
  hasChunk?(cx: number, cz: number): boolean;
}

/** The filled cells of a site, or null while any of its chunks is not loaded. */
export function siteCount(site: BuildSite, blocks: SiteBlocks): SiteCount | null {
  if (blocks.hasChunk)
    for (const [cx, cz] of site.chunks) if (!blocks.hasChunk(cx, cz)) return null;
  let filled = 0;
  for (const c of site.cells) if (blocks.getBlock(c.x, c.y, c.z) === c.block) filled++;
  return { filled, total: site.cells.length, block: site.block };
}

/** The empty cells (not the wanted block) of a site, for ghosts and targets; loaded chunks only. */
export function emptySockets(site: BuildSite, blocks: SiteBlocks): SiteCell[] {
  const out: SiteCell[] = [];
  for (const c of site.cells) {
    const cx = Math.floor(c.x / CHUNK_SIZE);
    const cz = Math.floor(c.z / CHUNK_SIZE);
    if (blocks.hasChunk && !blocks.hasChunk(cx, cz)) continue;
    if (blocks.getBlock(c.x, c.y, c.z) !== c.block) out.push(c);
  }
  return out;
}
