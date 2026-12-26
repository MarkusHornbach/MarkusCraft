// The shared condition language (Kit 1a): map reveal rules, story triggers and later sign texts.
import type { ItemStack, GameMode, PlayerRecord } from '../actions/playerRecord';
import { featureUnlocked, levelOf, openChapter, type WorldProgress } from '../progress/progress';
import { campBeatenFlag } from './flags';
import type { Feature, ProgressTables, Task, TaskType } from '../progress/tables';

/**
 * A condition (plan 6.2): a JSON-safe union, no closures. The union stays open: a new kind
 * is one member, one case in `evalCondition`, its check in `checkStory` and `checkLayers`
 * and a true and a false case in `conditions.test.ts`.
 */
export type Condition =
  | { readonly all: readonly Condition[] }
  | { readonly any: readonly Condition[] }
  | { readonly not: Condition }
  | { readonly always: true }
  | { readonly feature: Feature }
  | { readonly taskDone: number }
  | { readonly chapterReached: number }
  // Polish 5: the book has a hunt task of this species whose chapter is reached.
  | { readonly huntReached: number }
  | { readonly tracked: { readonly type: TaskType; readonly target?: number } }
  | { readonly playerRing: number }
  | { readonly generator: number }
  | { readonly mode: GameMode }
  | { readonly level: number }
  | { readonly hasItem: number }
  | { readonly inRoom: true }
  // Map 1b: the tracked task has a map target and one was found (`target`).
  | { readonly hasTarget: true }
  // Kit 1a: a world flag is set.
  | { readonly flag: string }
  // Kit 1a: the time of day lies in [from, to); from > to wraps over 0.
  | { readonly time: readonly [number, number] }
  // Kit 1a: the player's feet cell lies in the named area.
  | { readonly inArea: string }
  // Kit 1a: the world is a story world (generator 5).
  | { readonly storyWorld: true }
  // Story 1a: the block in a cell (or a marker's lowest cell) has this id.
  | { readonly blockAt: CellRef; readonly block: number }
  // Trial 1a: the plate at this marker is pressed: by a solid block on it or by any player.
  | { readonly pressed: string }
  // Story 3 H5: the springing lever at this marker is being pulled: true for that one settle.
  | { readonly pulled: string }
  // Trial 1b: the camp of this id (one with a closed ground) was beaten.
  | { readonly campBeaten: string }
  // Story 3 H3: at least `atLeast` cells of the marker have a solid block among the `up` above.
  | { readonly covered: string; readonly atLeast: number; readonly up: number }
  // Story 3 H3: somebody placed a block of this id in the area, and it stands.
  | { readonly blockIn: string; readonly block: number }
  // Story 3 A3: one single chest in the area holds this much food, all kinds together. Only a chest
  // whose contents a player has changed counts.
  | { readonly foodIn: string; readonly atLeast: number }
  // Story 3 A2: the brightest cell of the marker has at most, or at least, this light (block light,
  // by day sky light too). Where the light is not known neither holds.
  | { readonly lightAt: string; readonly atMost: number }
  | { readonly lightAt: string; readonly atLeast: number }
  // Story 3 A2: at least one living player of the world is in the area (`inArea` asks one player).
  | { readonly anyIn: string };

/** A cell `[x, y, z]`, or a template marker's name (its lowest cell). */
export type CellRef = readonly [number, number, number] | string;

/**
 * Story 1a: the blocks a `blockAt` leaf reads. `blockAt` gives null for an unknown marker
 * or a cell whose chunk is not loaded; the leaf then does not hold.
 */
export interface BlockLookup {
  blockAt(at: CellRef): number | null;
}

/** Trial 1a: the plates a `pressed` leaf reads (the story runner knows blocks and players). */
export interface PlateLookup {
  pressed(marker: string): boolean;
  /** Story 3 H5: whether this settle is that of a pull of the springing lever `marker`. */
  pulled?(marker: string): boolean;
}

/** Story 3 H3: what `covered`, `blockIn` and `foodIn` leaves read (`src/story/places.ts`). */
export interface PlaceLookup {
  /** Cells of a marker with a solid block among the `up` cells above them. */
  coveredCells(marker: string, up: number): number;
  /** Whether a placed block of this id stands in the area. */
  blockIn(area: string, block: number): boolean;
  /** Story 3 A3: the pieces of food in the area's fullest chest. */
  foodIn(area: string): number;
}

/** Story 3 A2: the light a `lightAt` leaf reads (`src/story/lights.ts`). */
export interface LightLookup {
  /** The light of the marker's brightest cell; null: not all of it is loaded and lit. */
  brightest(marker: string): number | null;
}

/** Story 3 A2: what an `anyIn` leaf asks about everybody in the world. */
export interface CrowdLookup {
  anyIn(area: string): boolean;
}

/** The world's areas as a condition sees them (`src/story/areas.ts` builds one per story). */
export interface AreaLookup {
  has(id: string): boolean;
  /** Whether cell (x, y, z) lies in area `id`; false for an unknown id. */
  contains(id: string, x: number, y: number, z: number): boolean;
}

/** No areas: every world that is not a story world. */
export const NO_AREAS: AreaLookup = Object.freeze({
  has: () => false,
  contains: () => false,
});

/** The empty flag set of worlds without flags. */
export const NO_FLAGS: ReadonlySet<string> = new Set<string>();

/** The generator version of story worlds (`{ storyWorld: true }`). */
export const STORY_GENERATOR = 5;

/** Everything a condition may look at (plan 6.2). */
export interface ConditionContext {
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
  /** Map 1b: the tracked task's map target, null or absent if it has none or none was found. */
  readonly target?: { readonly x: number; readonly y: number; readonly z: number } | null;
  /** The world's flags (Kit 1a); empty outside story and lab worlds. */
  readonly flags: ReadonlySet<string>;
  /** The time of day, 0..1 (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight). */
  readonly time: number;
  /** The world's areas; `NO_AREAS` outside story worlds. */
  readonly areas: AreaLookup;
  /** Story 1a: the world's blocks; absent (the map) a `blockAt` leaf never holds. */
  readonly blocks?: BlockLookup;
  /** Trial 1a: the world's plates; absent (the map) a `pressed` leaf never holds. */
  readonly plates?: PlateLookup;
  /** Story 3 H3: roofs and placed blocks; absent (the map) such a leaf never holds. */
  readonly places?: PlaceLookup;
  /** Story 3 A2: the world's light; absent (the map) a `lightAt` leaf never holds. */
  readonly light?: LightLookup;
  /** Story 3 A2: everybody in the world; absent (the map) an `anyIn` leaf never holds. */
  readonly crowd?: CrowdLookup;
}

/** Whether a `time` condition's range is valid: two times of day in [0, 1). */
export function isTimeRange(range: readonly unknown[]): boolean {
  return (
    range.length === 2 &&
    range.every((t) => typeof t === 'number' && Number.isFinite(t) && t >= 0 && t < 1)
  );
}

/** Whether `time` lies in `[from, to)`, wrapping over 0 when `from > to`. */
export function inTimeRange(time: number, from: number, to: number): boolean {
  return from <= to ? time >= from && time < to : time >= from || time < to;
}

/**
 * Whether a condition holds. With `complete` (Creative, from `layerStates`) the book rules
 * (feature, task, chapter, level) hold: a world without a book counts as having it all.
 * `complete` never applies to `flag`, `time` or `inArea`.
 */
export function evalCondition(rule: Condition, ctx: ConditionContext, complete = false): boolean {
  if ('all' in rule) return rule.all.every((r) => evalCondition(r, ctx, complete));
  if ('any' in rule) return rule.any.some((r) => evalCondition(r, ctx, complete));
  if ('not' in rule) return !evalCondition(rule.not, ctx, complete);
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
  if ('huntReached' in rule) {
    for (const t of ctx.tables.tasks) {
      if (t.type !== 'hunt' || t.target !== rule.huntReached) continue;
      if (complete || chapterReached(t.chapter, ctx)) return true;
    }
    return false;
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
  if ('flag' in rule) return ctx.flags.has(rule.flag);
  if ('time' in rule) return inTimeRange(ctx.time, rule.time[0], rule.time[1]);
  if ('inArea' in rule) {
    const f = ctx.feet;
    return ctx.areas.contains(rule.inArea, Math.floor(f.x), Math.floor(f.y), Math.floor(f.z));
  }
  if ('storyWorld' in rule) return ctx.gen === STORY_GENERATOR;
  if ('blockAt' in rule) {
    const block = ctx.blocks?.blockAt(rule.blockAt) ?? null;
    return block !== null && block === rule.block;
  }
  if ('covered' in rule)
    return (ctx.places?.coveredCells(rule.covered, rule.up) ?? 0) >= rule.atLeast;
  if ('blockIn' in rule) return ctx.places?.blockIn(rule.blockIn, rule.block) ?? false;
  if ('foodIn' in rule) return (ctx.places?.foodIn(rule.foodIn) ?? 0) >= rule.atLeast;
  if ('lightAt' in rule) {
    const light = ctx.light?.brightest(rule.lightAt) ?? null;
    if (light === null) return false;
    return 'atMost' in rule ? light <= rule.atMost : light >= rule.atLeast;
  }
  if ('anyIn' in rule) return ctx.crowd?.anyIn(rule.anyIn) ?? false;
  if ('campBeaten' in rule) return ctx.flags.has(campBeatenFlag(rule.campBeaten));
  if ('pressed' in rule) return ctx.plates?.pressed(rule.pressed) ?? false;
  if ('pulled' in rule) return ctx.plates?.pulled?.(rule.pulled) ?? false;
  return ctx.inRoom;
}

/** The open chapter is at least `id` in book order, or the book is complete. */
function chapterReached(id: number, ctx: ConditionContext): boolean {
  if (!ctx.progress) return false;
  const open = openChapter(ctx.progress, ctx.tables);
  if (!open) return true;
  const order = ctx.tables.chapters.map((c) => c.id);
  const at = order.indexOf(id);
  return at >= 0 && order.indexOf(open.id) >= at;
}

/** Every condition nested in a condition, itself first (for the static checks). */
export function eachCondition(rule: Condition, visit: (r: Condition) => void): void {
  visit(rule);
  if ('all' in rule) for (const r of rule.all) eachCondition(r, visit);
  else if ('any' in rule) for (const r of rule.any) eachCondition(r, visit);
  else if ('not' in rule) eachCondition(rule.not, visit);
}

/** The flags a condition reads, in visiting order (may repeat). */
export function flagsRead(rule: Condition): string[] {
  const out: string[] = [];
  eachCondition(rule, (r) => {
    if ('flag' in r) out.push(r.flag);
    if ('campBeaten' in r) out.push(campBeatenFlag(r.campBeaten));
  });
  return out;
}
