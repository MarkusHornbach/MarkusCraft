// Chapter 6 "Hunting" (Phase 9C1 AC4.1, AC4.2): the task type `hunt`, its static check and
// the book of older worlds.
import { describe, expect, it } from 'vitest';
import { BOOK_VERSION } from '../game/config';
import { createPlayerRecord } from '../actions/playerRecord';
import { SpeciesId } from '../creatures/species';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { upgradeBook } from './book';
import { checkTables } from './check';
import { openChapter, stepProgress } from './progress';
import { PROGRESS_TABLES, type ProgressTables, TASKS } from './tables';
import { english, enOnlyText } from '../text/text';

const me = { id: 'me', record: createPlayerRecord('gathering') };

/** A small book of its own: one chapter, one hunt task (the engine's tables stay apart). */
const SMALL: ProgressTables = {
  ...PROGRESS_TABLES,
  chapters: [{ id: 1, title: enOnlyText('Hunt') }],
  tasks: [
    {
      id: 1,
      chapter: 1,
      label: enOnlyText('Hunt 2 Tufthops'),
      type: 'hunt',
      target: SpeciesId.TUFTHOP,
      count: 2,
      xp: 10,
    },
  ],
  recipeUnlocks: PROGRESS_TABLES.recipeUnlocks.map((u) => ({
    recipe: u.recipe,
    unlock: { level: 1 },
  })),
  featureUnlocks: [{ feature: 'radar', unlock: { level: 1 } }],
};

describe('the task type hunt (Phase 9C1 AC4.1)', () => {
  it('counts one per kill of its species, nothing for another species', () => {
    const empty = { done: [], counts: [] };
    const other = stepProgress(
      empty,
      me,
      { kind: 'hunt', species: SpeciesId.BRAMBLEBUCK },
      [me],
      SMALL,
    );
    expect(other.progress).toEqual(empty);
    const one = stepProgress(empty, me, { kind: 'hunt', species: SpeciesId.TUFTHOP }, [me], SMALL);
    expect(one.progress).toEqual({ done: [], counts: [{ task: 1, count: 1 }] });
    const two = stepProgress(
      one.progress,
      me,
      { kind: 'hunt', species: SpeciesId.TUFTHOP },
      [me],
      SMALL,
    );
    expect(two.progress.done).toEqual([1]);
    expect(two.outcomes).toContainEqual({ kind: 'taskDone', task: 1, actor: 'me' });
  });

  it('chapter 6 of the shipped book: tasks 22–26, 35 XP each', () => {
    const chapter6 = TASKS.filter((t) => t.chapter === 6);
    expect(chapter6.map((t) => [t.id, english(t.label), t.type, t.target, t.count, t.xp])).toEqual([
      [22, 'Hunt 4 Tufthops', 'hunt', SpeciesId.TUFTHOP, 4, 35],
      [23, 'Hunt 2 Bramblebucks', 'hunt', SpeciesId.BRAMBLEBUCK, 2, 35],
      [24, 'Make an antler spear', 'craft', Item.ANTLER_SPEAR, 1, 35],
      [25, 'Make 8 cooked meat', 'craft', Item.COOKED_MEAT, 8, 35],
      [26, 'Make 4 tuft blocks', 'craft', Block.TUFT_BLOCK, 4, 35],
    ]);
  });

  it('the static check: hunt drops are a source; a species without a habitat cannot be hunted', () => {
    expect(checkTables(PROGRESS_TABLES).ok).toBe(true);
    const noBuck = checkTables({ ...PROGRESS_TABLES, habitatSpecies: [SpeciesId.TUFTHOP] });
    expect(noBuck.ok).toBe(false);
    expect(noBuck.errors).toEqual(
      expect.arrayContaining([
        'chapter 6 "Hunting" cannot be finished: task 23 "Hunt 2 Bramblebucks"',
        // The antler comes only from a Bramblebuck.
        'chapter 6 "Hunting" cannot be finished: task 24 "Make an antler spear"',
      ]),
    );
    // Without hunt drops the meat and the tufts have no source.
    const noDrops = checkTables({ ...PROGRESS_TABLES, huntDrops: new Map() });
    expect(noDrops.errors).toContain(
      'chapter 6 "Hunting" cannot be finished: task 26 "Make 4 tuft blocks"',
    );
  });

  it('structure: an unknown species is named', () => {
    const tasks = [
      ...PROGRESS_TABLES.tasks,
      { ...TASKS[0], id: 40, chapter: 6, type: 'hunt' as const, target: 99 },
    ];
    const result = checkTables({ ...PROGRESS_TABLES, tasks });
    expect(result.errors).toContain(`task 40 "${english(TASKS[0].label)}": unknown species 99`);
  });
});

describe('older books (Phase 9C1 AC4.2)', () => {
  it('a finished book of chapters 1–5 loads with chapter 6 open, without an upgrade', () => {
    const finished = {
      done: [...[...Array(21).keys()].map((i) => i + 1)],
      counts: [],
    };
    const loaded = upgradeBook(finished, BOOK_VERSION);
    expect(loaded.progress).toBe(finished);
    expect(loaded.book).toBe(BOOK_VERSION);
    expect(openChapter(loaded.progress)?.id).toBe(6);
  });

  it('a book in chapter 3 is unchanged', () => {
    const mid = { done: [1, 2, 3, 4, 5, 6, 7, 8, 9], counts: [{ task: 11, count: 4 }] };
    const loaded = upgradeBook(mid, BOOK_VERSION);
    expect(loaded.progress).toBe(mid);
    expect(openChapter(loaded.progress)?.id).toBe(3);
  });
});
