// Kit 1a AC1.7 (unit part): a story's book and the `flag` task in the progress step.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { EMPTY_PROGRESS, openChapter, stepProgress } from '../progress/progress';
import { PROGRESS_TABLES } from '../progress/tables';
import { storyTables, tablesOf, type Story } from './story';
import { KIT_FLAGS } from './testStories';
import { enOnlyText } from '../text/text';

const actor = { id: 'local', record: createPlayerRecord('gathering') };

/** kit-flags with a second chapter whose task waits for "a.entered". */
const TWO_CHAPTERS: Story = {
  ...KIT_FLAGS,
  id: 'kit-two',
  book: {
    chapters: [...KIT_FLAGS.book.chapters, { id: 1001, title: enOnlyText('Test chapter: two') }],
    tasks: [
      ...KIT_FLAGS.book.tasks.slice(0, 1),
      {
        ...KIT_FLAGS.book.tasks[0],
        id: 1010,
        chapter: 1001,
        label: enOnlyText('Test task: has a log'),
        flag: 'has.log',
      },
    ],
  },
};

describe('story books (plan 6.7)', () => {
  it('Kit 1a tablesOf: the story book for a story world, the adventure otherwise', () => {
    expect(tablesOf({ story: null })).toBe(PROGRESS_TABLES);
    expect(tablesOf({})).toBe(PROGRESS_TABLES);
    expect(tablesOf({ story: { id: 'no-such' } })).toBe(PROGRESS_TABLES);
    expect(tablesOf({ story: { id: 'kit-flags' } }).tasks).toBe(KIT_FLAGS.book.tasks);
  });

  it('Kit 1a AC1.7 a flag task is done in the step its flag is set', () => {
    const tables = storyTables(KIT_FLAGS);
    const none = stepProgress(
      EMPTY_PROGRESS,
      actor,
      { kind: 'flag', flags: new Set() },
      [actor],
      tables,
    );
    expect(none.progress).toBe(EMPTY_PROGRESS);
    const step = stepProgress(
      EMPTY_PROGRESS,
      actor,
      { kind: 'flag', flags: new Set(['a.entered', 'unrelated']) },
      [actor],
      tables,
    );
    expect(step.progress.done).toEqual([1000]);
    expect(step.outcomes).toContainEqual({ kind: 'taskDone', task: 1000, actor: 'local' });
    // Other events never count for a flag task.
    const pose = stepProgress(EMPTY_PROGRESS, actor, { kind: 'pose', y: 3 }, [actor], tables);
    expect(pose.progress.done).toEqual([]);
  });

  it('Kit 1a AC1.7 a flag set before its chapter opens counts at the step the chapter opens', () => {
    const tables = storyTables(TWO_CHAPTERS);
    const flags = new Set(['has.log']);
    // Chapter 1000 open: the chapter 1001 task's flag is set but does not count yet.
    const early = stepProgress(EMPTY_PROGRESS, actor, { kind: 'flag', flags }, [actor], tables);
    expect(early.progress.done).toEqual([]);
    const opened = stepProgress(
      EMPTY_PROGRESS,
      actor,
      { kind: 'flag', flags: new Set(['has.log', 'a.entered']) },
      [actor],
      tables,
    );
    expect(opened.progress.done).toEqual([1000]);
    expect(openChapter(opened.progress, tables)?.id).toBe(1001);
    // The session steps the flags again when a chapter opens (Session.ts): now it counts.
    const next = stepProgress(opened.progress, actor, { kind: 'flag', flags }, [actor], tables);
    expect(next.progress.done).toEqual([1000, 1010]);
  });
});
