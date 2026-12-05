// Reveal rules of the map's layers (Map 1a): a JSON-safe union over the player's progress and
// position, and one pure evaluator. A world flag rule later is one union member and one case.
import type { ItemStack, GameMode, PlayerRecord } from '../../actions/playerRecord';
import { openChapter, type WorldProgress } from '../../progress/progress';
import type { Feature, ProgressTables, Task, TaskType } from '../../progress/tables';
import { featureUnlocked, levelOf } from '../../progress/progress';

/** A layer's reveal rule (plan 6.3). Plain data, no closures. */
export type MapRule =
  | { readonly all: readonly MapRule[] }
  | { readonly any: readonly MapRule[] }
  | { readonly not: MapRule }
  | { readonly always: true }
  | { readonly feature: Feature }
  | { readonly taskDone: number }
  | { readonly chapterReached: number }
  | { readonly tracked: { readonly type: TaskType; readonly target?: number } }
  | { readonly playerRing: number }
  | { readonly generator: number }
  | { readonly mode: GameMode }
  | { readonly level: number }
  | { readonly hasItem: number }
  | { readonly inRoom: true }
  // Map 1b: the tracked task has a map target and one was found (`MapContext.target`).
  | { readonly hasTarget: true };

/** An element filter (not a layer rule): an element's ring at most `elementRing`. */
export interface ElementFilter {
  readonly elementRing: number;
}

/** Everything a rule may look at (plan 6.3). */
export interface MapContext {
  /** The world's book; null in Creative (no book). */
  readonly progress: WorldProgress | null;
  readonly tables: ProgressTables;
  readonly record: PlayerRecord | null;
  readonly tracked: Task | null;
  readonly mode: GameMode;
  /** The world's generator version. */
  readonly gen: number;
  readonly feet: { readonly x: number; readonly y: number; readonly z: number };
  readonly playerRing: number;
  readonly spawn: { readonly x: number; readonly z: number };
  readonly inRoom: boolean;
  readonly inventory: readonly (ItemStack | null)[];
  /**
   * Map 1b: the tracked task's map target (`taskTarget`), null or absent if it has none or
   * none was found.
   */
  readonly target?: { readonly x: number; readonly y: number; readonly z: number } | null;
  /** Room for a later story mode's world flags; absent in Map 1 and ignored by every rule. */
  readonly flags?: ReadonlySet<string>;
}

/**
 * Whether a rule holds. With `complete` (Creative, from `layerStates`) the book rules
 * (feature, task, chapter, level) hold: a world without a book counts as having it all.
 */
export function evalRule(rule: MapRule, ctx: MapContext, complete = false): boolean {
  if ('all' in rule) return rule.all.every((r) => evalRule(r, ctx, complete));
  if ('any' in rule) return rule.any.some((r) => evalRule(r, ctx, complete));
  if ('not' in rule) return !evalRule(rule.not, ctx, complete);
  if ('always' in rule) return true;
  if ('feature' in rule) {
    if (complete) return true;
    if (!ctx.record || !ctx.progress) return false;
    return featureUnlocked(rule.feature, ctx.record, ctx.progress, ctx.tables);
  }
  if ('taskDone' in rule) return complete || (ctx.progress?.done.includes(rule.taskDone) ?? false);
  if ('chapterReached' in rule) {
    if (complete) return ctx.tables.chapters.some((c) => c.id === rule.chapterReached);
    return chapterReached(rule.chapterReached, ctx);
  }
  if ('tracked' in rule) {
    const t = ctx.tracked;
    if (!t || t.type !== rule.tracked.type) return false;
    return rule.tracked.target === undefined || t.target === rule.tracked.target;
  }
  if ('playerRing' in rule) return ctx.playerRing >= rule.playerRing;
  if ('generator' in rule) return ctx.gen >= rule.generator;
  if ('mode' in rule) return ctx.mode === rule.mode;
  if ('level' in rule) {
    if (complete) return true;
    return ctx.record !== null && levelOf(ctx.record.xp, ctx.tables) >= rule.level;
  }
  if ('hasItem' in rule) return ctx.inventory.some((s) => s !== null && s.item === rule.hasItem);
  if ('hasTarget' in rule) return ctx.target !== undefined && ctx.target !== null;
  return ctx.inRoom;
}

/** The open chapter is at least `id` in book order, or the book is complete. */
function chapterReached(id: number, ctx: MapContext): boolean {
  if (!ctx.progress) return false;
  const open = openChapter(ctx.progress, ctx.tables);
  if (!open) return true;
  const order = ctx.tables.chapters.map((c) => c.id);
  const at = order.indexOf(id);
  return at >= 0 && order.indexOf(open.id) >= at;
}

/** Whether an element (a camp, a target) in ring `ring` passes a filter. */
export function passesFilter(filter: ElementFilter | undefined, ring: number): boolean {
  return filter === undefined || ring <= filter.elementRing;
}

/** Every rule nested in a rule, itself first (for the static check). */
export function eachRule(rule: MapRule, visit: (r: MapRule) => void): void {
  visit(rule);
  if ('all' in rule) for (const r of rule.all) eachRule(r, visit);
  else if ('any' in rule) for (const r of rule.any) eachRule(r, visit);
  else if ('not' in rule) eachRule(rule.not, visit);
}
