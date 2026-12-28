// Stories (Kit 1a): plain data per story id, the table of stories and each story's derived book.
import { checkTables } from '../progress/check';
import type { StoryFeed } from './feeds';
import type { StoryNews, StoryResettle } from './goesOn';
import type { StoryOneFlame } from './flames';
import type { StoryDark } from './dark';
import type { StoryCamp } from './camps';
import type { StoryMark } from './mapItems';
import type { SignVariant, StorySign } from './signs';
import type { StoryChest } from './chests';
import type { StoryAppearing } from './appearing';
import type { StoryLever } from './levers';
import type { StoryLock } from './locks';
import type { StoryFireRoad } from './fireRoad';
import type { StoryRules } from './rules';
import type { Condition } from './conditions';
import {
  FIRE_NEAR_SAID_FLAG,
  FIRE_NEAR_USED_FLAG,
  MIDNIGHT_COLD_FLAG,
  MIDNIGHT_DONE_FLAG,
  campBeatenFlag,
  roadFlag,
  seenFlag,
} from './flags';
import {
  type Chapter,
  type FeatureUnlock,
  FEATURES,
  PROGRESS_TABLES,
  type ProgressTables,
  type RecipeUnlock,
  type Task,
} from '../progress/tables';
import { RECIPES } from '../items/recipes';
import { Block } from '../world/blocks';
import type { WorldOptions } from '../world/generation/worldOptions';
import type { StartAt, StoryArea, StoryPlacement } from './layout';
import type { Trigger } from './triggers';
import type { HelpText, UiText } from '../text/text';
import { TEST_STORIES } from './testStories';
import { STORY_1 } from './story1/story1';
import { STORY_2 } from './story2/story2';
import { STORY_3_FULL } from './story3/half2/full';
import { STORY_3 } from './story3/story3';
import { STORY_3_TRIAL } from './story3/trial';

/** The frozen base generator a story's terrain comes from (plan 6.6, decision 2). */
export interface StoryBase {
  readonly version: 2 | 3 | 4;
  readonly options: WorldOptions;
}

/**
 * Where a story world's player starts and respawns: a feet cell (or, Kit 1b, a template
 * marker whose lowest cell is the feet cell) and a yaw (radians).
 */
export interface StoryStart {
  readonly at: StartAt;
  readonly yaw: number;
  /** Trial 1f: the experience points a new player starts with; absent: none. */
  readonly xp?: number;
  /** Trial 1f: what a new player carries, the bar first; absent: nothing. */
  readonly items?: readonly { readonly item: number; readonly count: number }[];
  /** Trial 1f: recipes a new player has made already (their first-craft points are in `xp`). */
  readonly crafted?: readonly number[];
}

/** A story's own task book: `ProgressTables` shape, task ids ≥ `STORY_TASK_MIN`. */
export interface StoryBook {
  readonly chapters: readonly Chapter[];
  readonly tasks: readonly Task[];
  /** Guide 1a: shown in the chapter panel once the book is complete (≤ `GUIDE_LONG_MAX`). */
  readonly ending?: HelpText;
}

/**
 * Story 2a (plan 6.1): a story's own unlock table, in the shapes of `src/progress/tables.ts`.
 * A recipe it does not name opens at the top level (so a recipe added later never opens in an
 * old story by accident); a feature it does not name opens at level 1.
 */
export interface StoryUnlocks {
  readonly unlocks: readonly RecipeUnlock[];
  readonly features?: readonly FeatureUnlock[];
}

/**
 * Story 3 H1: one thing of the story and the id of the story chest it belongs in. H5: nothing a
 * player does destroys one (`keepsake`); a chest may hold it.
 */
export interface StoryKeepsake {
  readonly item: number;
  readonly chest: string;
}

/**
 * A story (plan 6.6): data only. `id` is stable and never reused; `version` rises with every
 * content change; worlds made below `resetBelow` must restart.
 */
export interface Story {
  readonly id: string;
  readonly name: UiText;
  /** Story 1b: a spoiler-free line for the menu's Story view (≤ `STORY_BLURB_MAX`). */
  readonly blurb?: UiText;
  /** Story 1b: shown in the public "Story" view; test stories stay behind Developer tools. */
  readonly listed?: boolean;
  readonly version: number;
  readonly resetBelow?: number;
  /** Story 3 A5: where players of older worlds go whose ground a version took away (`goesOn.ts`). */
  readonly resettle?: readonly StoryResettle[];
  /** Story 3 A5: what each version added, for the first load of an older world. */
  readonly news?: readonly StoryNews[];
  readonly seed: number;
  readonly base: StoryBase;
  readonly naturalCamps: boolean;
  /** Trial 1h: areas (by id) no natural animal camp has its centre in; absent: anywhere. */
  readonly campsKeepOut?: readonly string[];
  /** Story 3 H5: areas no natural hostile camp and no guard of a shaft has its centre in. */
  readonly enemiesKeepOut?: readonly string[];
  /**
   * Story 3 H7: areas (by id) whose caves are filled up to the land's surface: ground kept for
   * later, which nobody can dig in, holds no pit to fall into either.
   */
  readonly filled?: readonly string[];
  /**
   * Story 3 H5: map layers (by key) that appear when the story's own condition holds instead of by
   * their reveal rule; a layer not named follows its rule.
   */
  readonly mapLayers?: Readonly<Record<string, Condition>>;
  /**
   * Story 3 H5: a closed place's outline is on the map only once a player was within
   * `SEEN_RANGE` blocks (the flag `seen.<area>`); absent: always while it is closed.
   */
  readonly outlinesSeen?: true;
  /**
   * Story 3 H5: areas in which a player's map shows the area's own outline and nothing else: no
   * land, no layers, no marks.
   */
  readonly mapNarrow?: readonly string[];
  /** Camp 1b: false refuses `rest` and locks the campfire recipe in this story; default true. */
  readonly campfires?: boolean;
  /** Trial 1c: false: played alone only, "Playing together" is not offered; default true. */
  readonly rooms?: boolean;
  /** The start time of day (0 sunrise, 0.25 noon). */
  readonly time: number;
  readonly start: StoryStart;
  /** Areas; from Kit 1b a box may name a template marker (`src/story/layout.ts`). */
  readonly areas: readonly StoryArea[];
  readonly triggers: readonly Trigger[];
  /** Kit 1b: templates laid over the base terrain by generator 5. */
  readonly placements?: readonly StoryPlacement[];
  /** Kit 1b: creature camps that exist while their condition holds (`camps.ts`). */
  readonly camps?: readonly StoryCamp[];
  /** Kit 1b: marks on the map while their `reveal` holds (`mapItems.ts`). */
  readonly marks?: readonly StoryMark[];
  /** Kit 1c: sign texts by cell, and the flags reading a sign sets (`signs.ts`). */
  readonly signs?: readonly StorySign[];
  /**
   * Trial 1f: the second page of every slate (`Block.SLATE`), one list for all of them: the
   * first text whose condition holds; the last one has none.
   */
  readonly newest?: readonly SignVariant[];
  /** Story 1a: chests with fixed contents, derived like generated loot (`chests.ts`). */
  readonly chests?: readonly StoryChest[];
  /**
   * Story 3 H1: things of the story that stay in its world: a guest who leaves a room gives them
   * back into the named story chest. One entry per thing.
   */
  readonly keepsakes?: readonly StoryKeepsake[];
  /** Trial 1a: cells that hold another block while a condition holds (`appearing.ts`). */
  readonly appearing?: readonly StoryAppearing[];
  /** Story 3 A2: cups of which at most one burns: lighting one puts the others out (`flames.ts`). */
  readonly oneFlame?: readonly StoryOneFlame[];
  /** Story 3 H4: cells that take a block and use it up: a fire bowl and its log (`feeds.ts`). */
  readonly feeds?: readonly StoryFeed[];
  /**
   * Story 3 H5: a burning keepers' lamp somebody placed, or one standing in an open cell of an
   * area, is taken by hand at once; absent: no lamp ever comes off.
   */
  readonly handLamps?: true;
  /** Story 3 H5: the levers a player pulls (`levers.ts`); one without an entry does nothing. */
  readonly levers?: readonly StoryLever[];
  /** Story 3 A1: what a key opens for good, and doors that say why they are shut (`locks.ts`). */
  readonly locks?: readonly StoryLock[];
  /** Story 3 A3: the bowls a player travels between (`fireRoad.ts`); absent: none. */
  readonly fireRoad?: StoryFireRoad;
  /** Trial 1d: the areas Murklings live in (`dark.ts`); absent: there are none. */
  readonly dark?: readonly StoryDark[];
  /** Trial 1a: the story's own body rules; every field absent: the adventure's. */
  readonly rules?: StoryRules;
  readonly book: StoryBook;
  /**
   * `'all'`: every recipe and feature open; `'adventureLevels'`: the adventure's levels;
   * Story 2a: the story's own table (`StoryUnlocks`).
   */
  readonly recipes: 'all' | 'adventureLevels' | StoryUnlocks;
}

/** The stories of this build, in menu order: the test stories, then the chapters (Story 1b). */
export const STORIES: readonly Story[] = [
  ...TEST_STORIES,
  STORY_1,
  STORY_2,
  STORY_3_TRIAL,
  STORY_3,
  STORY_3_FULL,
];

/** The stories of the public "Story" view (`listed`). */
export function listedStories(): Story[] {
  return STORIES.filter((s) => s.listed === true);
}

let rehearsal: Story | null = null;

/**
 * Test tool (Story 3 A5): from now on this story is the one with its id, for a page or a test file
 * that plays a build of tomorrow. Before any world of that id exists: terrains and camps are cached.
 */
export function rehearse(story: Story): void {
  rehearsal = story;
}

export function storyById(id: string): Story | undefined {
  return rehearsal?.id === id ? rehearsal : STORIES.find((s) => s.id === id);
}

/**
 * The adventure's unlocks moved to levels (plan 6.6, `'adventureLevels'`): a level unlock
 * stays; a task unlock opens at the level the adventure's static check guarantees at the end
 * of that task's chapter. Pure, pinned by `story.test.ts`.
 */
export function adventureLevelUnlocks(): {
  recipes: readonly RecipeUnlock[];
  features: readonly FeatureUnlock[];
} {
  const check = checkTables(PROGRESS_TABLES);
  const levelAfterTask = (task: number): number => {
    const chapter = PROGRESS_TABLES.tasks.find((t) => t.id === task)?.chapter;
    const level = check.chapters.find((c) => c.chapter === chapter)?.level;
    return level ?? PROGRESS_TABLES.levels.length;
  };
  return {
    recipes: PROGRESS_TABLES.recipeUnlocks.map(({ recipe, unlock }) => ({
      recipe,
      unlock: 'task' in unlock ? { level: levelAfterTask(unlock.task) } : unlock,
    })),
    features: PROGRESS_TABLES.featureUnlocks.map(({ feature, unlock }) => ({
      feature,
      unlock: 'task' in unlock ? { level: levelAfterTask(unlock.task) } : unlock,
    })),
  };
}

/** The flags a story can set: by triggers, `once`, signs, feeds, locks, bowls of the fire road, a night's sleep, beaten camps. */
export function settableFlags(story: Story): string[] {
  const out = new Set<string>();
  for (const t of story.triggers) {
    for (const f of t.set ?? []) out.add(f);
    if (t.once) out.add(`once.${t.id}`);
  }
  for (const sign of story.signs ?? []) for (const f of sign.sets ?? []) out.add(f);
  for (const mark of story.rules?.sleep?.marks ?? []) for (const f of mark.sets) out.add(f);
  if (story.rules?.sleep?.midnight)
    for (const f of [MIDNIGHT_DONE_FLAG, MIDNIGHT_COLD_FLAG]) out.add(f);
  for (const feed of story.feeds ?? []) for (const f of feed.sets ?? []) out.add(f);
  for (const lock of story.locks ?? []) for (const f of lock.sets ?? []) out.add(f);
  if (story.fireRoad) {
    for (const stop of story.fireRoad.stops) out.add(roadFlag(stop.id));
    if (story.rules?.fire?.near)
      for (const f of [FIRE_NEAR_USED_FLAG, FIRE_NEAR_SAID_FLAG]) out.add(f);
  }
  if (story.outlinesSeen)
    for (const a of story.areas) if (a.protect && !a.secret) out.add(seenFlag(a.id));
  for (const camp of story.camps ?? []) if (camp.ground) out.add(campBeatenFlag(camp.id));
  return [...out].sort();
}

/** Story 2a (plan 6.1): a story's own table, with the defaults for what it does not name. */
export function ownUnlocks(own: StoryUnlocks): {
  recipes: readonly RecipeUnlock[];
  features: readonly FeatureUnlock[];
} {
  const top = { level: PROGRESS_TABLES.levels.length };
  return {
    recipes: RECIPES.map((r) => ({
      recipe: r.id,
      unlock: own.unlocks.find((u) => u.recipe === r.id)?.unlock ?? top,
    })),
    features: FEATURES.map((feature) => ({
      feature,
      unlock: (own.features ?? []).find((u) => u.feature === feature)?.unlock ?? { level: 1 },
    })),
  };
}

const tableCache = new WeakMap<Story, ProgressTables>();

/** A story's progress tables (plan 6.7): its book, the adventure's levels and XP sources. */
export function storyTables(story: Story): ProgressTables {
  const cached = tableCache.get(story);
  if (cached) return cached;
  const derived =
    story.recipes === 'adventureLevels'
      ? adventureLevelUnlocks()
      : story.recipes === 'all'
        ? null
        : ownUnlocks(story.recipes);
  const tables: ProgressTables = {
    ...PROGRESS_TABLES,
    chapters: story.book.chapters,
    tasks: story.book.tasks,
    recipeUnlocks: derived?.recipes ?? RECIPES.map((r) => ({ recipe: r.id, unlock: { level: 1 } })),
    featureUnlocks:
      derived?.features ?? FEATURES.map((feature) => ({ feature, unlock: { level: 1 } })),
    settableFlags: settableFlags(story),
    partialUnlocks: true,
    ...(story.campfires === false ? { lockedRecipes: [Block.CAMPFIRE] } : {}),
    ...(story.book.ending !== undefined ? { ending: story.book.ending } : {}),
  };
  tableCache.set(story, tables);
  return tables;
}

/**
 * The progress tables of a world (plan 6.7): its story's book for a story world, the
 * adventure's (`PROGRESS_TABLES`) otherwise, also for a story this build does not know.
 */
export function tablesOf(meta: {
  readonly story?: { readonly id: string } | null;
}): ProgressTables {
  const story = meta.story ? storyById(meta.story.id) : undefined;
  return story ? storyTables(story) : PROGRESS_TABLES;
}
