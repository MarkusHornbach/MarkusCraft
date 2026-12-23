// Guide 1a: the pure guidance rules (pages, calm, the tracked task's notice, hint levels).
import { describe, expect, it } from 'vitest';
import { GUIDE_PANEL_CALM_MS } from '../game/config';
import { storyTables } from '../story/story';
import { KIT_GUIDE } from '../story/testStories';
import {
  guideAfter,
  guideAtStart,
  guideBookView,
  guideCalm,
  guideContent,
  hintFlag,
  hintLevelsOpen,
  newChapterText,
  trackedNotice,
  trackedNoticeText,
} from './guide';
import { EMPTY_PROGRESS, completeProgress, noticeTextsFor } from './guideTestHelpers';
import { PROGRESS_TABLES } from './tables';
import { noticeTexts } from './view';
import { english, raw } from '../text/text';

const T = storyTables(KIT_GUIDE);

describe('Guide 1a AC2: the pages', () => {
  it('opens the next chapter after a chapterDone, the ending when the book is complete', () => {
    const done = { done: [1000, 1001], counts: [] };
    expect(guideAfter([{ kind: 'chapterDone', chapter: 1000 }], done, T)).toEqual({
      kind: 'chapter',
      chapter: 1001,
    });
    expect(guideAfter([{ kind: 'chapterDone', chapter: 1001 }], completeProgress(T), T)).toEqual({
      kind: 'ending',
    });
    // No chapter done, no page; a book without texts, no page.
    expect(guideAfter([{ kind: 'taskDone', task: 1000, actor: 'a' }], done, T)).toBeNull();
    expect(
      guideAfter(
        [{ kind: 'chapterDone', chapter: 1 }],
        { done: [1, 2, 3, 4], counts: [] },
        PROGRESS_TABLES,
      ),
    ).toBeNull();
  });

  it('the first page of a new world is its first chapter', () => {
    expect(guideAtStart(EMPTY_PROGRESS, T)).toEqual({ kind: 'chapter', chapter: 1000 });
    expect(guideAtStart(EMPTY_PROGRESS, PROGRESS_TABLES)).toBeNull();
  });

  it('the content: title, intro, task titles; finished chapters add each description', () => {
    const c = guideContent({ kind: 'chapter', chapter: 1000 }, T, raw('Story'));
    expect(c?.title).toBe('Test chapter: first');
    expect(c?.tasks.map((t) => t.label)).toEqual([
      'Test task: visit the meadow',
      'Test task: build the wall',
    ]);
    expect(c?.tasks[0].about).toBeUndefined();
    const finished = guideContent(
      { kind: 'chapter', chapter: 1000, finished: true },
      T,
      raw('Story'),
      true,
    );
    expect(finished?.tasks[0].about).toBe('Walk to the meadow. It lies south of the start.');
    expect(guideContent({ kind: 'ending' }, T, raw('Story'))).toEqual({
      title: 'Story',
      text: KIT_GUIDE.book.ending?.en,
      tasks: [],
    });
    expect(guideContent({ kind: 'ending' }, PROGRESS_TABLES, raw('x'))).toBeNull();
    expect(newChapterText({ kind: 'chapter', chapter: 1001 }, T)).toBe(
      'New chapter: Test chapter: second',
    );
  });
});

describe('Guide 1a AC2.3: calm', () => {
  it('waits while hurt in the last 4 s or while a hostile creature is aggroed', () => {
    expect(guideCalm(10_000, null, false)).toBe(true);
    expect(guideCalm(10_000, 10_000 - GUIDE_PANEL_CALM_MS + 1, false)).toBe(false);
    expect(guideCalm(10_000, 10_000 - GUIDE_PANEL_CALM_MS, false)).toBe(true);
    expect(guideCalm(10_000, null, true)).toBe(false);
  });
});

describe('Guide 1a AC3: the tracked task notice', () => {
  const [meadow, wall, logs] = T.tasks;
  it('says title and first sentence on a change, once, never on a load or a count change', () => {
    expect(trackedNoticeText(meadow)).toBe('Test task: visit the meadow – Walk to the meadow.');
    expect(trackedNotice(null, meadow)).toBe(trackedNoticeText(meadow)); // a created world
    expect(trackedNotice(undefined, meadow)).toBeNull(); // after a load
    expect(trackedNotice(meadow.id, meadow)).toBeNull(); // the same task: only a count moved
    expect(trackedNotice(meadow.id, wall)).toBe(trackedNoticeText(wall));
    expect(trackedNotice(wall.id, null)).toBeNull();
    expect(trackedNotice(null, logs)).toBe(trackedNoticeText(logs));
  });

  it('a task without about shows its title alone (the Adventure)', () => {
    const task = PROGRESS_TABLES.tasks[0];
    expect(trackedNoticeText(task)).toBe(english(task.label));
    // Every other Adventure notice is unchanged: no new line comes from `noticeTexts`.
    const outcomes = [{ kind: 'chapterDone', chapter: 1 } as const];
    expect(noticeTexts(outcomes, 'me', PROGRESS_TABLES)).toEqual(noticeTextsFor(outcomes));
  });
});

describe('Guide 1a AC4: hints', () => {
  it('counts the opened levels from level 1 without a gap', () => {
    const flags = new Set([hintFlag(1000, 1), hintFlag(1000, 3)]);
    expect(hintLevelsOpen(flags, 1000)).toBe(1);
    expect(hintLevelsOpen(new Set([1, 2, 3].map((l) => hintFlag(1000, l))), 1000)).toBe(3);
    expect(hintLevelsOpen(new Set(), 1000)).toBe(0);
  });

  it('the quest book view: the next button, the opened texts, the chapter pages', () => {
    const view = guideBookView(EMPTY_PROGRESS, T, new Set([hintFlag(1000, 1)]));
    expect(view.enabled).toBe(true);
    expect(view.open).toEqual({ id: 1000 });
    expect(view.tasks[0].button).toBe('Hint (2 of 3)');
    expect(view.tasks[0].hints).toEqual([KIT_GUIDE.book.tasks[0].hints?.[0].en]);
    expect(view.tasks[1].button).toBe('Hint (1 of 3)');
    const full = guideBookView(EMPTY_PROGRESS, T, new Set([1, 2, 3].map((l) => hintFlag(1000, l))));
    expect(full.tasks[0].button).toBeNull();
    const done = guideBookView(completeProgress(T), T, new Set());
    expect(done.ending).toBe(true);
    expect(done.finished.map((f) => f.page)).toEqual([true, true]);
    // The Adventure's book has nothing to show.
    expect(guideBookView(EMPTY_PROGRESS, PROGRESS_TABLES, new Set()).enabled).toBe(false);
  });
});
