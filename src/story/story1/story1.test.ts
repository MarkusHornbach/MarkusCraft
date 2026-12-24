// Story 1b AC2.1, AC2.4: the chapter `story-1` passes its check, uses the kit's tools, keeps its texts in limits.
import { describe, expect, it } from 'vitest';
import {
  SIGN_LINE_CHARS,
  SIGN_LINES_MAX,
  SIGN_TEXT_MAX,
  SIGN_TITLE_MAX,
  STORY_BLURB_MAX,
  STORY_SAY_MAX,
} from '../../game/config';
import { PROGRESS_TABLES } from '../../progress/tables';
import { checkStory } from '../check';
import { type Condition, eachCondition } from '../conditions';
import { listedStories, STORIES, storyById } from '../story';
import { STORY_1 } from './story1';
import { english, enOnlyText } from '../../text/text';

/** Labels at most (the adventure's longest is 25; the tracker cuts with an ellipsis). */

/** Every condition of the story (triggers, sign variants, camps, marks, protection). */
function conditions(): Condition[] {
  const out: Condition[] = [];
  const add = (c: Condition | undefined): void => {
    if (c) eachCondition(c, (leaf) => out.push(leaf));
  };
  for (const t of STORY_1.triggers) add(t.when);
  for (const s of STORY_1.signs ?? []) for (const v of s.texts) add(v.if);
  for (const c of STORY_1.camps ?? []) add(c.while);
  for (const m of STORY_1.marks ?? []) add(m.reveal);
  for (const a of STORY_1.areas) add(a.protect);
  return out;
}

/** Every text a player reads: name, blurb, sign titles and lines, notices, labels. */
function texts(): string[] {
  const out = [STORY_1.name.en, STORY_1.blurb?.en ?? ''];
  for (const s of STORY_1.signs ?? []) {
    out.push(s.title?.en ?? '');
    for (const v of s.texts) out.push(...v.lines.en);
  }
  for (const t of STORY_1.triggers) if (t.say) out.push(t.say.en);
  for (const c of STORY_1.book.chapters) out.push(english(c.title));
  for (const t of STORY_1.book.tasks) out.push(english(t.label));
  return out;
}

describe('the chapter story-1 (Story 1b)', () => {
  it('Story 1b AC2.1: checkStory passes with no error and no warning', () => {
    const result = checkStory(STORY_1);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(storyById('story-1')).toBe(STORY_1);
  });

  it('Story 1b AC2.1: uses every tool of the kit except time conditions and closed markers', () => {
    const kinds = new Set(conditions().map((c) => Object.keys(c)[0]));
    const used = {
      placements: (STORY_1.placements ?? []).length > 0,
      rotation: (STORY_1.placements ?? []).some((p) => p.rotation !== 0),
      onSurface: (STORY_1.placements ?? []).some((p) => p.onSurface),
      foundation: (STORY_1.placements ?? []).some((p) => p.template.foundation !== undefined),
      clearAbove: (STORY_1.placements ?? []).some((p) => p.template.clearAbove),
      keep: (STORY_1.placements ?? []).some((p) =>
        Object.values(p.template.palette).includes('keep'),
      ),
      startMarker: typeof STORY_1.start.at === 'string',
      markerAreas: STORY_1.areas.some((a) => a.boxes.some((b) => 'marker' in b)),
      protect: STORY_1.areas.some((a) => a.protect),
      once: STORY_1.triggers.some((t) => t.once),
      say: STORY_1.triggers.some((t) => t.say),
      signs: (STORY_1.signs ?? []).length > 0,
      signVariants: (STORY_1.signs ?? []).some((s) => s.texts.length > 1),
      signSets: (STORY_1.signs ?? []).some((s) => (s.sets ?? []).length > 0),
      chests: (STORY_1.chests ?? []).length > 0,
      camps: (STORY_1.camps ?? []).some((c) => c.while && c.tier === 1),
      marks: (STORY_1.marks ?? []).length > 0,
      flagTasks: STORY_1.book.tasks.some((t) => t.type === 'flag'),
      huntTask: STORY_1.book.tasks.some((t) => t.type === 'hunt'),
      naturalCampsOff: !STORY_1.naturalCamps,
      flag: kinds.has('flag'),
      inArea: kinds.has('inArea'),
      hasItem: kinds.has('hasItem'),
      taskDone: kinds.has('taskDone'),
      blockAt: kinds.has('blockAt'),
    };
    expect(Object.entries(used).filter(([, v]) => !v)).toEqual([]);
    // The two left out by choice (plan section 6).
    expect(kinds.has('time')).toBe(false);
    const closed = (STORY_1.placements ?? []).some((p) =>
      Object.values(p.template.markers ?? {}).some((m) => m.closed),
    );
    expect(closed).toBe(false);
  });

  it('Story 1b AC2.1: 7 tasks in 2 chapters, 5 templates in 7 placements, the counts of the plan', () => {
    expect(STORY_1.book.tasks.length).toBe(7);
    expect(STORY_1.book.chapters.length).toBe(2);
    const placements = STORY_1.placements ?? [];
    expect(placements.length).toBe(7);
    expect(new Set(placements.map((p) => p.template.id)).size).toBe(5);
    expect(STORY_1.areas.length).toBe(4);
    expect(STORY_1.triggers.length).toBe(7);
    expect((STORY_1.signs ?? []).length).toBe(6);
    expect((STORY_1.chests ?? []).length).toBe(2);
    expect((STORY_1.camps ?? []).length).toBe(1);
    expect((STORY_1.marks ?? []).length).toBe(6);
  });

  it('Story 1b AC2.4: every text within the limits, English letters and punctuation only', () => {
    // The tracker shares the top line with the notice: no label longer than the adventure's.
    const longestLabel = Math.max(...PROGRESS_TABLES.tasks.map((t) => english(t.label).length));
    const longestTitle = Math.max(...PROGRESS_TABLES.chapters.map((c) => english(c.title).length));
    for (const s of STORY_1.signs ?? []) {
      expect((s.title?.en ?? '').length, s.id).toBeLessThanOrEqual(SIGN_TITLE_MAX);
      for (const v of s.texts) {
        expect(v.lines.en.length, s.id).toBeLessThanOrEqual(SIGN_LINES_MAX);
        expect(v.lines.en.join('\n').length, s.id).toBeLessThanOrEqual(SIGN_TEXT_MAX);
        for (const line of v.lines.en)
          expect(line.length, line).toBeLessThanOrEqual(SIGN_LINE_CHARS);
      }
    }
    for (const t of STORY_1.triggers) {
      if (t.say) expect(t.say.en.length, t.id).toBeLessThanOrEqual(STORY_SAY_MAX);
    }
    for (const t of STORY_1.book.tasks)
      expect(english(t.label).length, english(t.label)).toBeLessThanOrEqual(longestLabel);
    for (const c of STORY_1.book.chapters)
      expect(english(c.title).length, english(c.title)).toBeLessThanOrEqual(longestTitle);
    expect((STORY_1.blurb?.en ?? '').length).toBeLessThanOrEqual(STORY_BLURB_MAX);
    for (const text of texts()) expect(text, text).toMatch(/^[A-Za-z0-9 .,'!?:;-]*$/);
  });

  it('Story 1b AC2.4: hard rule 1: no name of another game in any text', () => {
    // Built from parts, as in `repoHygiene.test.ts`, so this file does not hold the words.
    const banned = new RegExp(
      [
        'mine' + 'craft',
        'mo' + 'jang',
        'cree' + 'per',
        'ender',
        'neth' + 'er',
        'hero' + 'brine',
      ].join('|'),
      'i',
    );
    for (const text of texts()) expect(banned.test(text), text).toBe(false);
  });

  it('Polish 5 AC2.1: story-2 (and since Story 3 H13 "The Second Hand") is listed; story-1 and the test stories are not', () => {
    expect(listedStories().map((s) => s.id)).toEqual(['story-2', 'story-3']);
    expect(STORY_1.listed).toBe(false);
    for (const s of STORIES) if (s.id.startsWith('kit-')) expect(s.listed).toBeUndefined();
  });

  it('Story 1b: checkStory refuses a blurb over the limit and a listed story without one', () => {
    const long = { ...STORY_1, blurb: enOnlyText('x'.repeat(STORY_BLURB_MAX + 1)) };
    expect(checkStory(long).errors.some((e) => e.includes('blurb'))).toBe(true);
    const bare = { ...STORY_1, listed: true, blurb: undefined };
    expect(checkStory(bare).errors).toContain('a listed story needs a blurb');
  });
});
