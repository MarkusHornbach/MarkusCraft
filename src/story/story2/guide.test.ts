// Guide 1c: Story 2's guidance texts, the hint chain's removal, the marks bound to tasks and the ending.
import { describe, expect, it } from 'vitest';
import { GUIDE_ABOUT_MAX, GUIDE_HINT_MAX, GUIDE_LONG_MAX } from '../../game/config';
import { checkStory } from '../check';
import { markShown } from '../mapItems';
import { plainTextIssues } from '../plainText';
import { mapContext } from '../../testing/mapContext';
import { siteOf } from '../buildSites';
import { getBlockDef } from '../../world/blocks';
import { settableFlags, storyTables } from '../story';
import type { Text } from '../../text/text';
import { BOOK_ENDING, CHAPTER_INTROS, TASK_ABOUT, TASK_HINTS } from './guide';
import { STORY_2 } from './story2';

/** The texts written or changed in Guide 1c (the moved hints of Polish 4b stay as they were). */
const NEW_TEXT_TASKS = [
  1000, 1002, 1008, 1010, 1012, 1019, 1020, 1021, 1022, 1023, 1025, 1031, 1033,
];

describe('Story 2 guidance (Guide 1c)', () => {
  it('Guide 1c AC4.1: every chapter has an intro, every task an about and three hints, the book an ending', () => {
    for (const c of STORY_2.book.chapters) {
      expect(c.intro, `chapter ${c.id}`).toBeTruthy();
      expect((c.intro?.en ?? '').length).toBeLessThanOrEqual(GUIDE_LONG_MAX);
    }
    for (const t of STORY_2.book.tasks) {
      expect(t.about, `task ${t.id}`).toBeTruthy();
      expect((t.about?.en ?? '').length).toBeLessThanOrEqual(GUIDE_ABOUT_MAX);
      expect(t.hints, `task ${t.id}`).toHaveLength(3);
      for (const h of t.hints ?? []) expect(h.en.length).toBeLessThanOrEqual(GUIDE_HINT_MAX);
    }
    expect(STORY_2.book.ending).toBe(BOOK_ENDING);
    expect(checkStory(STORY_2)).toMatchObject({ errors: [], warnings: [] });
  });

  it('Guide 1c AC4.2: every new or changed text follows the writing rule', () => {
    const texts: Text[] = [
      BOOK_ENDING,
      ...Object.values(CHAPTER_INTROS),
      ...Object.values(TASK_ABOUT),
    ];
    for (const id of NEW_TEXT_TASKS) texts.push(...TASK_HINTS[id]);
    for (const { en } of texts) expect(plainTextIssues(en), en).toEqual([]);
  });

  it('Guide 1c AC3.1: a build task names its block and its amount', () => {
    for (const id of [1008, 1019, 1022, 1025, 1031]) {
      const task = STORY_2.book.tasks.find((t) => t.id === id);
      const site = siteOf(STORY_2, id);
      if (!site) throw new Error(`no site for ${id}`);
      const about = (task?.about?.en ?? '').toLowerCase();
      expect(about, String(id)).toContain(String(site.cells.length));
      // The block's first word ("stone", "planks", "glass", "emberglass").
      expect(about, String(id)).toContain(
        getBlockDef(site.block).name.toLowerCase().replace(/_/g, ' '),
      );
    }
  });

  it('Guide 1c AC8.1: the start sign has no hint chain', () => {
    const flags = settableFlags(STORY_2);
    expect(flags.filter((f) => f.startsWith('hint.'))).toEqual([]);
    expect(STORY_2.triggers.filter((t) => t.id.startsWith('hint'))).toEqual([]);
    const ledger = (STORY_2.signs ?? []).find((s) => s.id === 'ledger');
    for (const v of ledger?.texts ?? []) {
      expect(v.lines.en.join(' ')).not.toContain('Read again for a hint');
    }
    expect(ledger?.texts[1].lines.en.at(-1)).toBe('Open the quest book for hints.');
    // The closing message is the ending: the trigger no longer says anything.
    expect(STORY_2.triggers.find((t) => t.id === 'road-open')?.say).toBeUndefined();
  });

  it('Guide 1c AC6.1: the Far Light flag shows only while its own task is tracked', () => {
    const tables = storyTables(STORY_2);
    const far = (STORY_2.marks ?? []).find((m) => m.id === 'far');
    if (!far) throw new Error('no far mark');
    const shown = (tracked: number): boolean =>
      markShown(far, {
        ...mapContext({ tracked: tables.tasks.find((t) => t.id === tracked) ?? null, done: [] }),
        tables,
      });
    expect(shown(1033)).toBe(true);
    expect(shown(1032)).toBe(true);
    // Another task of its chapter, and the Cragkeeper hunt in particular, hide it.
    for (const id of [1029, 1030, 1031, 1034]) expect(shown(id), String(id)).toBe(false);
    for (const m of STORY_2.marks ?? []) {
      expect(m.tasks?.length, m.id).toBeGreaterThan(0);
      expect(m.show ?? 'tracked', m.id).toBe('tracked');
    }
  });
});
