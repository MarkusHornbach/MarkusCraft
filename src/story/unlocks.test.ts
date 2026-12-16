// Story 2a AC1.2: a story's own unlock table (plan 6.1): its defaults and checkStory's refusals.
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../items/recipes';
import { PROGRESS_TABLES } from '../progress/tables';
import { checkStory } from './check';
import { ownUnlocks, storyTables, type Story, type StoryUnlocks } from './story';
import { KIT_FLAGS } from './testStories';

const TOP = PROGRESS_TABLES.levels.length;

function own(recipes: StoryUnlocks): Story {
  return { ...KIT_FLAGS, recipes };
}

function errorsOf(story: Story): string {
  return checkStory(story).errors.join('\n');
}

describe("a story's own unlock table", () => {
  it('Story 2a AC1.2: an unnamed recipe opens at the top level, an unnamed feature at level 1', () => {
    const { recipes, features } = ownUnlocks({ unlocks: [{ recipe: 1, unlock: { level: 1 } }] });
    expect(recipes).toHaveLength(RECIPES.length);
    expect(recipes.find((u) => u.recipe === 1)?.unlock).toEqual({ level: 1 });
    expect(
      recipes
        .filter((u) => u.recipe !== 1)
        .every((u) => 'level' in u.unlock && u.unlock.level === TOP),
    ).toBe(true);
    expect(features).toEqual([{ feature: 'radar', unlock: { level: 1 } }]);
  });

  it('Story 2a AC1.2: named features and task unlocks reach the tables', () => {
    const story = own({
      unlocks: [
        { recipe: 1, unlock: { level: 1 } },
        { recipe: 2, unlock: { task: 1000 } },
      ],
      features: [{ feature: 'radar', unlock: { level: 2 } }],
    });
    const tables = storyTables(story);
    expect(tables.recipeUnlocks.find((u) => u.recipe === 2)?.unlock).toEqual({ task: 1000 });
    expect(tables.featureUnlocks).toEqual([{ feature: 'radar', unlock: { level: 2 } }]);
    expect(tables.partialUnlocks).toBe(true);
  });

  it('Story 2a AC1.2: refuses an unknown recipe, a recipe twice, a bad level and a bad task', () => {
    const errors = errorsOf(
      own({
        unlocks: [
          { recipe: 999, unlock: { level: 1 } },
          { recipe: 1, unlock: { level: 1 } },
          { recipe: 1, unlock: { level: 2 } },
          { recipe: 2, unlock: { level: 0 } },
          { recipe: 3, unlock: { level: TOP + 1 } },
          { recipe: 4, unlock: { task: 5 } },
          { recipe: 5, unlock: { level: 1.5 } },
        ],
      }),
    );
    expect(errors).toContain('unlock of recipe 999: unknown recipe');
    expect(errors).toContain('unlock of recipe 1: named twice');
    expect(errors).toContain(`unlock of recipe 2: level 0 is not 1–${TOP}`);
    expect(errors).toContain(`unlock of recipe 3: level ${TOP + 1} is not 1–${TOP}`);
    expect(errors).toContain('unlock of recipe 4: task 5 is not in the book');
    expect(errors).toContain('unlock of recipe 5: level 1.5');
  });

  it('Story 2a AC1.2: refuses an unknown feature and a feature twice', () => {
    const errors = errorsOf(
      own({
        unlocks: [{ recipe: 1, unlock: { level: 1 } }],
        features: [
          { feature: 'radar', unlock: { level: 1 } },
          { feature: 'radar', unlock: { task: 4242 } },
          // A feature this build does not know (a hand-written story file).
          { feature: 'compass' as 'radar', unlock: { level: 1 } },
        ],
      }),
    );
    expect(errors).toContain('unlock of feature "radar": named twice');
    expect(errors).toContain('unlock of feature "radar": task 4242 is not in the book');
    expect(errors).toContain('unlock of feature "compass": unknown feature');
  });
});
