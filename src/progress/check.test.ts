// The static check names the culprit of each broken table (Phase 8 AC1.2).
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { checkTables } from './check';
import { STARTING_TABLES } from '../testing/startingTables';
import {
  PROGRESS_TABLES as SHIPPED,
  type ProgressTables,
  type RecipeUnlock,
  type Task,
} from './tables';
import { enOnlyText } from '../text/text';

/** Broken variants start from the plan's starting values, which the tuning leaves alone. */
const PROGRESS_TABLES = STARTING_TABLES;

function variant(change: Partial<ProgressTables>): ProgressTables {
  return { ...PROGRESS_TABLES, ...change };
}

function unlocks(edit: (list: RecipeUnlock[]) => RecipeUnlock[]): Partial<ProgressTables> {
  return { recipeUnlocks: edit([...PROGRESS_TABLES.recipeUnlocks]) };
}

function errorsOf(tables: ProgressTables): string[] {
  const result = checkTables(tables);
  expect(result.ok).toBe(false);
  return result.errors;
}

describe('static check (Phase 8 AC1.2)', () => {
  it('passes on the shipped tables', () => {
    expect(checkTables(SHIPPED).ok).toBe(true);
  });

  it('passes on the starting tables with the planned XP per chapter', () => {
    const result = checkTables(PROGRESS_TABLES);
    expect(result.ok).toBe(true);
    // Chapter 6 (Phase 9 part C): five tasks of 35 and three first crafts of 5; chapter 8
    // (9E1): 40 + 60 and the iron sword's first craft of 5.
    expect(result.chapters.map((c) => c.xp)).toEqual([50, 125, 260, 405, 545, 735, 820, 925]);
  });

  it('a recipe without unlock', () => {
    const errors = errorsOf(variant(unlocks((l) => l.filter((u) => u.recipe !== 17))));
    expect(errors).toContain('recipe 17 (glass) has no unlock');
  });

  it('a recipe with two unlocks', () => {
    const errors = errorsOf(variant(unlocks((l) => [...l, { recipe: 5, unlock: { level: 3 } }])));
    expect(errors).toContain('recipe 5 (wooden_axe) has 2 unlocks');
  });

  it('an unknown task in an unlock', () => {
    const errors = errorsOf(
      variant(
        unlocks((l) => l.map((u) => (u.recipe === 20 ? { recipe: 20, unlock: { task: 77 } } : u))),
      ),
    );
    expect(errors).toContain('recipe 20: unknown task 77');
  });

  it('a task whose item cannot be obtained before its chapter', () => {
    const tasks = PROGRESS_TABLES.tasks.map((t) =>
      t.id === 1
        ? {
            ...t,
            label: enOnlyText('Make an iron pickaxe'),
            type: 'craft' as const,
            target: Item.IRON_PICKAXE,
          }
        : t,
    );
    const errors = errorsOf(variant({ tasks }));
    expect(errors).toEqual([
      'chapter 1 "First wood" cannot be finished: task 1 "Make an iron pickaxe"',
    ]);
  });

  it('a level table that falls', () => {
    const errors = errorsOf(variant({ levels: [0, 30, 80, 70, 240, 350, 480] }));
    expect(errors).toContain('level 4 does not rise above level 3');
  });

  it('a recipe only unlocked by a level the book never reaches', () => {
    const errors = errorsOf(variant({ levels: [0, 30, 80, 150, 240, 350, 5000] }));
    expect(errors).toEqual([
      'recipe 19 (iron_block) is never unlocked',
      'recipe 28 (emberglass) is never unlocked',
    ]);
  });

  it('more structural faults', () => {
    const tasks = [
      ...PROGRESS_TABLES.tasks,
      { ...PROGRESS_TABLES.tasks[0], id: 1 },
      { ...PROGRESS_TABLES.tasks[0], id: 40, chapter: 99 },
      { ...PROGRESS_TABLES.tasks[0], id: 41, type: 'place' as const, target: Item.STICK },
      { ...PROGRESS_TABLES.tasks[0], id: 42, type: 'reachBelow' as const, target: 500 },
      { ...PROGRESS_TABLES.tasks[0], id: 43, type: 'craft' as const, target: 9999, count: 0 },
      // Map 1b AC11.1: an unknown map target kind (a table typed elsewhere could carry one).
      {
        ...PROGRESS_TABLES.tasks[0],
        id: 44,
        mapTarget: JSON.parse('{"kind":"chestCamp"}') as Task['mapTarget'],
      },
    ];
    const errors = errorsOf(
      variant({
        tasks,
        chapters: [
          ...PROGRESS_TABLES.chapters,
          { id: 1, title: enOnlyText('Again') },
          { id: 10, title: enOnlyText('Empty') },
        ],
        levels: [5, 10],
        recipeUnlocks: [...PROGRESS_TABLES.recipeUnlocks, { recipe: 99, unlock: { level: 9 } }],
      }),
    );
    expect(errors).toEqual(
      expect.arrayContaining([
        'chapter 1 is listed twice',
        'task 1 "Mine 4 logs": id is used twice',
        'task 40 "Mine 4 logs": unknown chapter 99',
        'task 41 "Mine 4 logs": unknown block 257',
        'task 42 "Mine 4 logs": bad height',
        'task 43 "Mine 4 logs": unknown item 9999',
        'task 43 "Mine 4 logs": bad count',
        'task 44 "Mine 4 logs": unknown map target chestCamp',
        'chapter 10 "Empty" has 0 tasks (1–6)',
        'level 1 must start at 0 XP',
        'unlock of unknown recipe 99',
        'recipe 99: unknown level 9',
      ]),
    );
  });
});

describe('the light rule (Fix Adventure 1 AC2.1)', () => {
  // Camp 1a: the campfire emits light too (a light source for the rule), so it moves with the torch.
  const torchOn = (unlock: RecipeUnlock['unlock']): Partial<ProgressTables> =>
    unlocks((l) =>
      l.map((u) => (u.recipe === 20 || u.recipe === 29 ? { recipe: u.recipe, unlock } : u)),
    );

  it('Fix Adventure 1 AC2.1: the shipped tables pass with the guaranteed XP per chapter', () => {
    expect(SHIPPED.darkBlocks).toEqual([Block.COAL_ORE, Block.IRON_ORE]);
    const result = checkTables(SHIPPED);
    expect(result.errors).toEqual([]);
    // Chapter 6 (Phase 9 part C): five tasks of 35 and three first crafts of 5; chapter 8
    // (9E1): 40 + 60 and the iron sword's first craft of 5.
    expect(result.chapters.map((c) => c.xp)).toEqual([50, 125, 260, 405, 545, 735, 820, 925]);
  });

  it('Phase 8B3a AC6.4: the chest recipe is unlocked before chapter 3, where task 21 needs it', () => {
    const result = checkTables(SHIPPED);
    const [first, second] = result.chapters;
    expect(first.recipes).not.toContain(21);
    expect(second.recipes).toContain(21);
    // Without the chest recipe task 21 cannot be done.
    const errors = errorsOf(variant(unlocks((l) => l.filter((u) => u.recipe !== 21))));
    expect(errors).toContain('recipe 21 (chest) has no unlock');
    const late = errorsOf(
      variant(
        unlocks((l) => l.map((u) => (u.recipe === 21 ? { recipe: 21, unlock: { task: 13 } } : u))),
      ),
    );
    expect(late).toEqual([
      'chapter 3 "Stone and fire" cannot be finished: task 21 "Store 4 stone in a chest"',
    ]);
  });

  it('Fix Adventure 1 AC2.1: the torch on task 12 (the tables before) fails: task 12 needs light', () => {
    expect(errorsOf(variant(torchOn({ task: 12 })))).toEqual([
      'chapter 3 "Stone and fire" cannot be finished: task 12 "Mine 3 coal": needs light (coal ore), no light source before it',
    ]);
  });

  it('Fix Adventure 1 AC2.1: the torch on task 14 fails: a reach below without light', () => {
    expect(errorsOf(variant(torchOn({ task: 14 })))).toEqual(
      expect.arrayContaining([
        'chapter 3 "Stone and fire" cannot be finished: task 12 "Mine 3 coal": needs light (coal ore), no light source before it',
      ]),
    );
    // Without coal ore in the dark, the depth task is what fails (and the torch tasks,
    // whose recipe is still locked).
    const errors = errorsOf(variant({ ...torchOn({ task: 14 }), darkBlocks: [Block.IRON_ORE] }));
    expect(errors).toContain(
      'chapter 4 "Into the dark" cannot be finished: task 14 "Reach depth 30": needs light (depth 30), no light source before it',
    );
  });

  it('Fix Adventure 1 AC2.1: coal ore in the dark and the torch at level 7 fails at task 12', () => {
    const errors = errorsOf(variant({ ...torchOn({ level: 7 }), darkBlocks: [Block.COAL_ORE] }));
    expect(errors).toEqual([
      'chapter 3 "Stone and fire" cannot be finished: task 12 "Mine 3 coal": needs light (coal ore), no light source before it',
    ]);
  });

  it('Camp 1a AC1.9: the campfire alone on task 12 passes: the torch is the first light source', () => {
    const late = unlocks((l) =>
      l.map((u) => (u.recipe === 29 ? { recipe: 29, unlock: { task: 12 } } : u)),
    );
    expect(checkTables(variant(late)).errors).toEqual([]);
  });

  it('Fix Adventure 1 AC2.1: without dark blocks the torch on task 12 passes: the rule catches it', () => {
    const result = checkTables(variant({ ...torchOn({ task: 12 }), darkBlocks: [] }));
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });
});

describe('Guide 1a AC1.1: guidance texts in the tables', () => {
  const chapter = SHIPPED.chapters[0];
  const first = SHIPPED.tasks[0];

  it('the shipped tables pass and carry no guidance texts', () => {
    expect(checkTables(SHIPPED).ok).toBe(true);
    expect(SHIPPED.chapters.some((c) => c.intro !== undefined)).toBe(false);
    expect(SHIPPED.tasks.some((t) => t.about !== undefined || t.hints !== undefined)).toBe(false);
  });

  it('refuses a text over its limit, a blank text and a control character', () => {
    const tasks = (patch: Partial<Task>) => [{ ...first, ...patch }, ...SHIPPED.tasks.slice(1)];
    const short = enOnlyText('Ok.');
    const bad = (t: ProgressTables) => checkTables(t).errors.join('\n');
    expect(
      bad({
        ...SHIPPED,
        chapters: [
          { ...chapter, intro: enOnlyText('x'.repeat(401)) },
          ...SHIPPED.chapters.slice(1),
        ],
      }),
    ).toContain('intro');
    expect(bad({ ...SHIPPED, ending: enOnlyText(' ') })).toContain('ending');
    expect(bad({ ...SHIPPED, tasks: tasks({ about: enOnlyText('x'.repeat(201)) }) })).toContain(
      'about',
    );
    expect(bad({ ...SHIPPED, tasks: tasks({ about: enOnlyText('a\tb') }) })).toContain('control');
    expect(bad({ ...SHIPPED, tasks: tasks({ hints: [short, short, short] }) })).toContain(
      'hints need an about',
    );
    expect(
      bad({
        ...SHIPPED,
        tasks: tasks({ about: short, hints: [short, short, enOnlyText('x'.repeat(201))] }),
      }),
    ).toContain('hint 3');
  });
});
