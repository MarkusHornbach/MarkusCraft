// Progress tables: the task book, levels, recipe unlocks and XP sources, as plain data.
import { ACTION_REPEAT_MS, CRAFT_REPEAT_MS, SMELT_MS, WALK_SPEED } from '../game/config';
import type { ItemStack } from '../actions/playerRecord';
import { SPECIES } from '../creatures/species';
import { HUNT_DROPS } from '../hunting/attack';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import type { HelpText } from '../text/text';

/** What a task counts (plan 5.1). A new type is one union member and one `case` in the step. */
export type TaskType =
  | 'mine'
  | 'craft'
  | 'place'
  | 'reachBelow'
  | 'reachAbove'
  | 'store'
  | 'hunt'
  // Kit 1a: done when the world flag `Task.flag` is set (stories' own books only).
  | 'flag';
export const TASK_TYPES: readonly TaskType[] = [
  'mine',
  'craft',
  'place',
  'reachBelow',
  'reachAbove',
  'store',
  'hunt',
  'flag',
];

export interface Chapter {
  /** Stable id, written into saves through its tasks. Append-only, never reused. */
  readonly id: number;
  readonly title: HelpText;
  /** Guide 1a: the chapter's introduction (≤ `GUIDE_LONG_MAX`; table data, never saved). */
  readonly intro?: HelpText;
}

export interface Task {
  /** Stable id, written into saves. Append-only, never reused. */
  readonly id: number;
  readonly chapter: number;
  /** The text shown ("Mine 4 logs"). */
  readonly label: HelpText;
  readonly type: TaskType;
  /**
   * `mine`, `craft`, `store`: an item id; `place`: a block id; `reachBelow` / `reachAbove`:
   * a feet Y; `hunt` (Phase 9 part C): a species id.
   */
  readonly target: number;
  /** How many items or blocks; 1 for the reach tasks. */
  readonly count: number;
  readonly xp: number;
  /** Where the map points while the task is tracked (Map 1b; table data, never saved). */
  readonly mapTarget?: MapTarget;
  /** Kit 1a: the flag a `flag` task waits for (its `target` is 0, its count 1). */
  readonly flag?: string;
  /** Guide 1a: the description (≤ `GUIDE_ABOUT_MAX`, first sentence ≤ `GUIDE_NOTICE_MAX`). */
  readonly about?: HelpText;
  /** Guide 1a: three hint levels, rough to exact (each ≤ `GUIDE_HINT_MAX`); needs `about`. */
  readonly hints?: readonly [HelpText, HelpText, HelpText];
}

/** The kinds of task target the map can find (Map 1b, `src/radar/layers/targets.ts`). */
export type MapTargetKind = 'hostileCamp' | 'guardCamp' | 'huntCamp' | 'buildSite';
export const MAP_TARGET_KINDS: readonly MapTargetKind[] = [
  'hostileCamp',
  'guardCamp',
  'huntCamp',
  'buildSite',
];

/**
 * A task's map target: `hostileCamp` the nearest natural camp of the task's species (with
 * `filter`, only camps in a ring at most `elementRing`); `guardCamp` the nearest guard
 * camp's shaft. Guide 1b (story worlds): `huntCamp` the nearest camp of the task's species,
 * natural or a story camp that holds; `buildSite` the nearest empty socket of the task's site.
 */
export interface MapTarget {
  readonly kind: MapTargetKind;
  readonly filter?: { readonly elementRing: number };
}

/**
 * A recipe is unlocked by a level, or by a finished task: exactly one of them. Story 3 H5:
 * `later`: never in this story as it is now; the list says "later in the story".
 */
export type Unlock =
  { readonly level: number } | { readonly task: number } | { readonly later: true };

/**
 * A feature of the game that a level or task unlocks (Phase 8 part B1). Features are not
 * saved, but the table is append-only all the same.
 */
export type Feature = 'radar';
export const FEATURES: readonly Feature[] = ['radar'];
/** The feature's name on screen ("Unlocked: Radar"). */
export const FEATURE_LABELS: Readonly<Record<Feature, HelpText>> = {
  radar: { en: 'Radar', de: 'Radar' },
};

export interface FeatureUnlock {
  readonly feature: Feature;
  readonly unlock: Unlock;
}

export interface RecipeUnlock {
  readonly recipe: number;
  readonly unlock: Unlock;
}

/** Time model of the goal bot (plan 5.10); estimated player time = bot time × `humanFactor`. */
export interface BotTime {
  /** Milliseconds per craft of the hand or the workbench. */
  readonly craftRepeatMs: number;
  /** Milliseconds per placed block. */
  readonly actionRepeatMs: number;
  /** Milliseconds per smelted item. */
  readonly smeltMs: number;
  /** Blocks per second of walking. */
  readonly walkSpeed: number;
  /** Blocks per second climbing a pillar (one jump and one place per block). */
  readonly pillarSpeed: number;
  /** Straight-line distance × this stands for the path actually walked. */
  readonly pathFactor: number;
  readonly humanFactor: number;
}

/** Blocks the generator puts into every world, which a player can break. */
export const NATURAL_BLOCKS: readonly number[] = [
  Block.GRASS,
  Block.DIRT,
  Block.STONE,
  Block.SAND,
  Block.LOG,
  Block.LEAVES,
  Block.CLAY,
  Block.COAL_ORE,
  Block.IRON_ORE,
];

/**
 * Natural blocks a player normally finds only in the dark (underground): the static check
 * treats them as no source until a light source can be made (Fix Adventure 1).
 */
export const DARK_BLOCKS: readonly number[] = [Block.COAL_ORE, Block.IRON_ORE];

/** Everything the engine and the static check read; tests build broken variants of it. */
export interface ProgressTables {
  readonly chapters: readonly Chapter[];
  readonly tasks: readonly Task[];
  /** Total XP each level starts at; index 0 is level 1 (at 0 XP). */
  readonly levels: readonly number[];
  readonly recipeUnlocks: readonly RecipeUnlock[];
  /** Camp 1b: recipes that are never unlocked in this book (a story without campfires). */
  readonly lockedRecipes?: readonly number[];
  /** One unlock per feature. */
  readonly featureUnlocks: readonly FeatureUnlock[];
  /** Block id → XP for the first block of that kind a player mines with a yield. */
  readonly firstFindXp: ReadonlyMap<number, number>;
  /** XP for the first craft of each recipe by a player. */
  readonly firstCraftXp: number;
  /** Per-recipe overrides of `firstCraftXp` (recipe id → XP). */
  readonly firstCraftOverrides: ReadonlyMap<number, number>;
  /** Blocks found only in the dark (`DARK_BLOCKS`); the static check's light rule. */
  readonly darkBlocks: readonly number[];
  /**
   * What a kill of each species drops (Phase 9 part C, `HUNT_DROPS`): a source of items
   * like the natural blocks. Absent: nothing is hunted (the engine tests' tables).
   */
  readonly huntDrops?: ReadonlyMap<number, readonly ItemStack[]>;
  /** Species that live somewhere (have a habitat): only they can be hunted. */
  readonly habitatSpecies?: readonly number[];
  /**
   * Kit 1a (a story's book): the flags the story can set, so `checkTables` counts a `flag`
   * task naming one as possible.
   */
  readonly settableFlags?: readonly string[];
  /**
   * Kit 1a (a story's book): recipes and features may stay locked at the end of the book;
   * `checkTables` then does not name them (a short chapter never reaches the top level).
   */
  readonly partialUnlocks?: true;
  /** Guide 1a (a story's book): the text shown when the book is complete (≤ `GUIDE_LONG_MAX`). */
  readonly ending?: HelpText;
}

export const CHAPTERS: readonly Chapter[] = [
  { id: 1, title: { en: 'First wood', de: 'Erstes Holz' } },
  { id: 2, title: { en: 'Tools', de: 'Werkzeuge' } },
  { id: 3, title: { en: 'Stone and fire', de: 'Stein und Feuer' } },
  { id: 4, title: { en: 'Into the dark', de: 'Ins Dunkle' } },
  { id: 5, title: { en: 'Iron', de: 'Eisen' } },
  { id: 6, title: { en: 'Hunting', de: 'Jagd' } },
  { id: 7, title: { en: 'First fights', de: 'Erste Kämpfe' } },
  { id: 8, title: { en: 'Guarded shafts', de: 'Bewachte Schächte' } },
];

function task(
  id: number,
  chapter: number,
  label: HelpText,
  type: TaskType,
  target: number,
  count: number,
  xp: number,
): Task {
  return { id, chapter, label, type, target, count, xp };
}

/** The task book in book order. Counts and XP are tuned with the bot; ids and types stay. */
export const TASKS: readonly Task[] = [
  task(1, 1, { en: 'Mine 32 logs', de: '32 Stämme abbauen' }, 'mine', Block.LOG, 32, 10),
  task(2, 1, { en: 'Make 64 planks', de: '64 Bretter herstellen' }, 'craft', Block.PLANKS, 64, 10),
  task(
    3,
    1,
    { en: 'Make a workbench', de: 'Eine Werkbank herstellen' },
    'craft',
    Block.WORKBENCH,
    1,
    10,
  ),
  task(
    4,
    1,
    { en: 'Place a workbench', de: 'Eine Werkbank aufstellen' },
    'place',
    Block.WORKBENCH,
    1,
    10,
  ),
  task(
    5,
    2,
    { en: 'Make a wooden pickaxe', de: 'Eine Holzspitzhacke herstellen' },
    'craft',
    Item.WOODEN_PICKAXE,
    1,
    15,
  ),
  task(6, 2, { en: 'Mine 64 stone', de: '64 Stein abbauen' }, 'mine', Block.STONE, 64, 15),
  task(
    7,
    2,
    { en: 'Make a stone pickaxe', de: 'Eine Steinspitzhacke herstellen' },
    'craft',
    Item.STONE_PICKAXE,
    1,
    15,
  ),
  task(8, 2, { en: 'Climb to height 64', de: 'Auf Höhe 64 steigen' }, 'reachAbove', 64, 1, 15),
  task(9, 3, { en: 'Make a furnace', de: 'Einen Ofen herstellen' }, 'craft', Block.FURNACE, 1, 20),
  task(
    10,
    3,
    { en: 'Place a furnace', de: 'Einen Ofen aufstellen' },
    'place',
    Block.FURNACE,
    1,
    20,
  ),
  task(11, 3, { en: 'Make 16 coal', de: '16 Kohle herstellen' }, 'craft', Item.COAL, 16, 20),
  task(12, 3, { en: 'Mine 32 coal', de: '32 Kohle abbauen' }, 'mine', Item.COAL, 32, 20),
  // Phase 8 part B3a2; book 2 marks it done in worlds that had finished tasks 9–12.
  task(
    21,
    3,
    { en: 'Store 32 stone in a chest', de: '32 Stein in eine Truhe legen' },
    'store',
    Block.STONE,
    32,
    20,
  ),
  task(13, 4, { en: 'Make 32 torches', de: '32 Fackeln herstellen' }, 'craft', Block.TORCH, 32, 25),
  task(14, 4, { en: 'Reach depth 30', de: 'Tiefe 30 erreichen' }, 'reachBelow', 30, 1, 25),
  task(15, 4, { en: 'Place 32 torches', de: '32 Fackeln setzen' }, 'place', Block.TORCH, 32, 25),
  task(
    16,
    4,
    { en: 'Mine 20 iron ore', de: '20 Eisenerz abbauen' },
    'mine',
    Block.IRON_ORE,
    20,
    25,
  ),
  task(
    17,
    5,
    { en: 'Make 20 iron ingots', de: '20 Eisenbarren herstellen' },
    'craft',
    Item.IRON_INGOT,
    20,
    30,
  ),
  task(
    18,
    5,
    { en: 'Make an iron pickaxe', de: 'Eine Eisenspitzhacke herstellen' },
    'craft',
    Item.IRON_PICKAXE,
    1,
    30,
  ),
  task(19, 5, { en: 'Make 24 glass', de: '24 Glas herstellen' }, 'craft', Block.GLASS, 24, 30),
  task(
    20,
    5,
    { en: 'Place 64 stone bricks', de: '64 Steinziegel setzen' },
    'place',
    Block.STONE_BRICKS,
    64,
    30,
  ),
  // Phase 9 part C: after the last level, so nothing is unlocked by its XP.
  task(22, 6, { en: 'Hunt 4 Tufthops', de: '4 Flaumhopser jagen' }, 'hunt', 1, 4, 35),
  task(23, 6, { en: 'Hunt 2 Bramblebucks', de: '2 Dornböcke jagen' }, 'hunt', 2, 2, 35),
  task(
    24,
    6,
    { en: 'Make an antler spear', de: 'Einen Geweihspeer herstellen' },
    'craft',
    Item.ANTLER_SPEAR,
    1,
    35,
  ),
  task(
    25,
    6,
    { en: 'Make 8 cooked meat', de: '8 Stück Fleisch braten' },
    'craft',
    Item.COOKED_MEAT,
    8,
    35,
  ),
  task(
    26,
    6,
    { en: 'Make 4 tuft blocks', de: '4 Flaumblöcke herstellen' },
    'craft',
    Block.TUFT_BLOCK,
    4,
    35,
  ),
  // Phase 9 part D: `hunt` counts kills of species 3 (the Snarlstump), whatever the tier.
  {
    ...task(27, 7, { en: 'Defeat 3 Snarlstumps', de: '3 Knurrstümpfe besiegen' }, 'hunt', 3, 3, 40),
    mapTarget: { kind: 'hostileCamp', filter: { elementRing: 1 } },
  },
  task(
    28,
    7,
    { en: 'Make a heartwood block', de: 'Einen Herzholzblock herstellen' },
    'craft',
    Block.HEARTWOOD_BLOCK,
    1,
    40,
  ),
  // Phase 9 part E: task 30 counts kills of species 4 (the Cragkeeper), whatever the tier.
  task(
    29,
    8,
    { en: 'Make an iron sword', de: 'Ein Eisenschwert herstellen' },
    'craft',
    Item.IRON_SWORD,
    1,
    40,
  ),
  {
    ...task(
      30,
      8,
      { en: 'Defeat a Cragkeeper', de: 'Einen Felswächter besiegen' },
      'hunt',
      4,
      1,
      60,
    ),
    mapTarget: { kind: 'guardCamp' },
  },
];

/** Total XP at which each level starts: level 1 at 0; the last entry is the maximum level. */
export const LEVELS: readonly number[] = [0, 50, 125, 190, 270, 370, 460];

function byLevel(level: number, recipes: readonly number[]): RecipeUnlock[] {
  return recipes.map((recipe) => ({ recipe, unlock: { level } }));
}

/** One unlock per recipe id (`src/items/recipes.ts`). Level 1 recipes are open from the start. */
export const RECIPE_UNLOCKS: readonly RecipeUnlock[] = [
  // planks, sticks, workbench, wooden pickaxe
  ...byLevel(1, [1, 2, 3, 4]),
  // wooden axe, wooden shovel, stone pickaxe
  ...byLevel(2, [5, 6, 7]),
  // stone axe, stone shovel, furnace, coal
  ...byLevel(3, [8, 9, 10, 11]),
  // stone bricks, bricks
  ...byLevel(4, [16, 18]),
  // iron ingot, glass
  ...byLevel(5, [12, 17]),
  // iron pickaxe, iron axe, iron shovel
  ...byLevel(6, [13, 14, 15]),
  // iron block
  ...byLevel(7, [19]),
  // The torch comes with "Make 16 coal": coal from logs, without light.
  { recipe: 20, unlock: { task: 11 } },
  // The chest comes with "Mine 64 stone", when the inventory starts filling up.
  { recipe: 21, unlock: { task: 6 } },
  // Phase 9 part C: open from the start; hunting stays optional for chapters 1–5.
  ...byLevel(1, [22, 23, 24, 25]),
  // Phase 9 part E: the stone sword from the start, the iron sword once heartwood was used.
  ...byLevel(1, [26]),
  { recipe: 27, unlock: { task: 28 } },
  // Story 2a: Emberglass at the top level; nothing else in the adventure moves.
  ...byLevel(7, [28]),
  // Camp 1a: the campfire comes with the torch ("Make 16 coal").
  { recipe: 29, unlock: { task: 11 } },
];

/** One unlock per feature. The radar comes with task 8 "Climb to height 64". */
export const FEATURE_UNLOCKS: readonly FeatureUnlock[] = [
  { feature: 'radar', unlock: { task: 8 } },
];

export const FIRST_FIND_XP: ReadonlyMap<number, number> = new Map([
  [Block.COAL_ORE, 20],
  [Block.IRON_ORE, 40],
]);

export const FIRST_CRAFT_XP = 5;
export const FIRST_CRAFT_OVERRIDES: ReadonlyMap<number, number> = new Map();

/** The shipped tables. */
export const PROGRESS_TABLES: ProgressTables = {
  chapters: CHAPTERS,
  tasks: TASKS,
  levels: LEVELS,
  recipeUnlocks: RECIPE_UNLOCKS,
  featureUnlocks: FEATURE_UNLOCKS,
  firstFindXp: FIRST_FIND_XP,
  firstCraftXp: FIRST_CRAFT_XP,
  firstCraftOverrides: FIRST_CRAFT_OVERRIDES,
  darkBlocks: DARK_BLOCKS,
  huntDrops: HUNT_DROPS,
  // Every species of the table lives in a habitat (its camps).
  habitatSpecies: SPECIES.map((s) => s.id),
};

/** The bot's time model (plan 5.10). `humanFactor` is calibrated by device test PROG-1. */
export const BOT_TIME: BotTime = {
  craftRepeatMs: CRAFT_REPEAT_MS,
  actionRepeatMs: ACTION_REPEAT_MS,
  smeltMs: SMELT_MS,
  walkSpeed: WALK_SPEED,
  pillarSpeed: 2,
  pathFactor: 1.3,
  humanFactor: 2.5,
};

const TASK_BY_ID = new Map(TASKS.map((t) => [t.id, t]));
const CHAPTER_BY_ID = new Map(CHAPTERS.map((c) => [c.id, c]));
const UNLOCK_BY_RECIPE = new Map(RECIPE_UNLOCKS.map((u) => [u.recipe, u.unlock]));

export function getTask(id: number): Task | undefined {
  return TASK_BY_ID.get(id);
}

export function getChapter(id: number): Chapter | undefined {
  return CHAPTER_BY_ID.get(id);
}

/** The unlock of a recipe; a recipe without one (a newer table) counts as level 1. */
export function unlockOf(recipe: number): Unlock {
  return UNLOCK_BY_RECIPE.get(recipe) ?? { level: 1 };
}

/** The level of a total XP in a level table: 1-based, at most `levels.length`. */
export function levelIn(levels: readonly number[], xp: number): number {
  let level = 1;
  for (let i = 1; i < levels.length; i++) {
    if (xp >= levels[i]) level = i + 1;
    else break;
  }
  return level;
}
