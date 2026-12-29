// Kit 1a: the story table, its book's tables and the adventure-level unlocks (plan 6.6).
import { describe, expect, it } from 'vitest';
import { checkTables } from '../progress/check';
import { PROGRESS_TABLES } from '../progress/tables';
import { adventureLevelUnlocks, settableFlags, storyById, storyTables, STORIES } from './story';
import { KIT_FLAGS } from './testStories';

describe('stories', () => {
  it('Kit 1a storyById finds every entry; unknown ids give undefined', () => {
    for (const s of STORIES) expect(storyById(s.id)).toBe(s);
    expect(storyById('nope')).toBeUndefined();
  });

  it("Kit 1a pins the test stories' task ids and versions (append-only)", () => {
    expect(KIT_FLAGS.book.tasks.map((t) => t.id)).toEqual([1000, 1001, 1002, 1003]);
    expect(STORIES.map((s) => [s.id, s.version, s.resetBelow ?? null])).toEqual([
      ['kit-flags', 1, null],
      ['kit-versions', 3, 2],
      ['kit-zones', 1, null],
      ['kit-templates', 1, null],
      ['kit-signs', 1, null],
      ['kit-all', 1, null],
      ['kit-extras', 1, null],
      ['kit-progress', 1, null],
      ['kit-guide', 1, null],
      ['kit-sites', 1, null],
      ['kit-plates', 1, null],
      ['kit-body', 1, null],
      ['kit-dark', 1, null],
      ['kit-room', 1, null],
      ['kit-home', 2, null],
      ['kit-tools', 1, null],
      ['kit-lock', 1, null],
      ['kit-dusk', 1, null],
      ['kit-road', 1, null],
      ['story-1', 1, null],
      ['story-2', 2, 2],
      ['story-3-trial', 10, null],
      ['story-3', 2, null],
      ['story-3-full', 1, null],
    ]);
  });

  it("Kit 1a 'all' opens every recipe and feature at level 1", () => {
    const tables = storyTables(KIT_FLAGS);
    expect(tables.recipeUnlocks.every((u) => 'level' in u.unlock && u.unlock.level === 1)).toBe(
      true,
    );
    expect(tables.featureUnlocks).toEqual([{ feature: 'radar', unlock: { level: 1 } }]);
    expect(tables.tasks).toBe(KIT_FLAGS.book.tasks);
    expect(storyTables(KIT_FLAGS)).toBe(tables);
    expect(checkTables(tables).ok).toBe(true);
    expect(settableFlags(KIT_FLAGS)).toEqual([
      'a.entered',
      'b.done',
      'evening.seen',
      'has.log',
      'once.got-log',
    ]);
  });

  it("Kit 1a 'adventureLevels' moves task unlocks to the level after the task's chapter", () => {
    const { recipes, features } = adventureLevelUnlocks();
    const levelOf = (recipe: number) => {
      const u = recipes.find((r) => r.recipe === recipe)?.unlock;
      return u && 'level' in u ? u.level : null;
    };
    // Level unlocks stay as they are.
    expect(levelOf(7)).toBe(2);
    // Task unlocks: torch (task 11, chapter 3), chest (task 6, chapter 2), iron sword (28, 7).
    const chapters = checkTables(PROGRESS_TABLES).chapters;
    const after = (c: number) => chapters.find((x) => x.chapter === c)?.level;
    expect(levelOf(20)).toBe(after(3));
    expect(levelOf(21)).toBe(after(2));
    expect(levelOf(27)).toBe(after(7));
    expect(recipes.every((r) => 'level' in r.unlock)).toBe(true);
    expect(features).toEqual([{ feature: 'radar', unlock: { level: after(2) } }]);
    // Pinned numbers of today's adventure tables.
    expect([levelOf(20), levelOf(21), levelOf(27), after(2)]).toEqual([4, 3, 7, 3]);
  });
});
