// Story 2b AC2.1, AC2.2, AC2.6: the chapter `story-2` passes its check, keeps its texts in limits, is listed (Polish 5).
import { describe, expect, it } from 'vitest';
import {
  SIGN_LINE_CHARS,
  SIGN_LINES_MAX,
  SIGN_TEXT_MAX,
  SIGN_TITLE_MAX,
  STORY_BLURB_MAX,
  STORY_SAY_MAX,
} from '../../game/config';
import { Block } from '../../world/blocks';
import { PROGRESS_TABLES } from '../../progress/tables';
import { checkTables } from '../../progress/check';
import { parseTemplate } from '../templates/template';
import { checkStory } from '../check';
import { listedStories, storyById, storyTables } from '../story';
import { STORY_2 } from './story2';
import { S2_TEMPLATES } from './templates';
import { Sketch } from './sketch';
import { english } from '../../text/text';

/** Every text a player reads: name, blurb, sign titles and lines, notices, labels. */
function texts(): string[] {
  const out = [STORY_2.name.en, STORY_2.blurb?.en ?? ''];
  for (const s of STORY_2.signs ?? []) {
    out.push(s.title?.en ?? '');
    for (const v of s.texts) out.push(...v.lines.en);
  }
  for (const t of STORY_2.triggers) if (t.say) out.push(t.say.en);
  for (const c of STORY_2.book.chapters) out.push(english(c.title));
  for (const t of STORY_2.book.tasks) out.push(english(t.label));
  return out;
}

describe('the chapter story-2 (Story 2b)', () => {
  it('Story 2b AC2.2: checkStory passes with no error and no warning', () => {
    const result = checkStory(STORY_2);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(storyById('story-2')).toBe(STORY_2);
  });

  it('Story 2b AC2.1: twelve templates in twelve placements, each valid and within its size', () => {
    const sizes: Record<string, [number, number, number]> = {
      's2-hold': [21, 9, 21],
      's2-meadow-light': [9, 8, 9],
      's2-adit': [11, 34, 40],
      's2-cleft': [9, 12, 31],
      's2-ridge-light': [9, 9, 9],
      's2-grove': [21, 16, 21],
      's2-far-light': [11, 14, 11],
      's2-lone-tree': [7, 10, 7],
      's2-cairn': [5, 3, 5],
      's2-skiff': [5, 3, 7],
      's2-lookout': [7, 12, 7],
      // Two layers above the content file's 4: the ring's stones stand on the ground over a
      // cellar three cells down (report, "Decisions and deviations").
      's2-stone-ring': [9, 7, 9],
    };
    expect(S2_TEMPLATES.map((t) => t.id)).toEqual(Object.keys(sizes));
    for (const t of S2_TEMPLATES) {
      const parse = parseTemplate(t);
      if (!parse.ok) throw new Error(`${t.id}: ${parse.errors.join('; ')}`);
      const p = parse.template;
      expect([p.sx, p.sy, p.sz], t.id).toEqual(sizes[t.id]);
    }
    const placements = STORY_2.placements ?? [];
    expect(placements.map((p) => p.template)).toEqual(S2_TEMPLATES);
    // clearAbove for all but the buried skiff, the stone ring and the adit under its hill.
    expect(placements.filter((p) => !p.template.clearAbove).map((p) => p.id)).toEqual([
      'adit',
      'skiff',
      'ring',
    ]);
  });

  it('Story 2c AC3.1: the six chapters of the book, the chapter unlock table, nine secrets', () => {
    expect(STORY_2.book.chapters.map((c) => c.id)).toEqual([1000, 1001, 1002, 1003, 1004, 1005]);
    // 1035: the sixth task of chapter 1000 (Story 2b's tuning), in table order after 1004.
    const ids = Array.from({ length: 35 }, (_, i) => 1000 + i);
    ids.splice(5, 0, 1035);
    expect(STORY_2.book.tasks.map((t) => t.id)).toEqual(ids);
    const tables = storyTables(STORY_2);
    // The level each chapter's first recipe needs is guaranteed by the chapters before it:
    // their tasks' XP and the first crafts they require (level 2 after 1000: the stone
    // pickaxe; level 3 after 1001: furnace, coal, torches).
    const xpOf = (chapter: number): number =>
      STORY_2.book.tasks.filter((t) => t.chapter === chapter).reduce((a, t) => a + t.xp, 0);
    const craft = PROGRESS_TABLES.firstCraftXp;
    expect(xpOf(1000) + 4 * craft).toBeGreaterThanOrEqual(tables.levels[1]);
    expect(xpOf(1000) + xpOf(1001) + 6 * craft).toBeGreaterThanOrEqual(tables.levels[2]);
    // Level 5 (iron ingots, first task of chapter 1003) is guaranteed by chapters 1000–1002:
    // their tasks' XP, nine first crafts and the first iron ore (Story 2c).
    expect(
      xpOf(1000) +
        xpOf(1001) +
        xpOf(1002) +
        9 * craft +
        (PROGRESS_TABLES.firstFindXp.get(Block.IRON_ORE) ?? 0),
    ).toBeGreaterThanOrEqual(tables.levels[4]);
    expect(checkTables(tables).ok).toBe(true);
    // Chapters 1003–1005 hold 4–6 tasks (plan P5); the book has 36 tasks in all.
    for (const c of [1003, 1004, 1005]) {
      const n = STORY_2.book.tasks.filter((t) => t.chapter === c).length;
      expect(n, `chapter ${c}`).toBeGreaterThanOrEqual(4);
      expect(n, `chapter ${c}`).toBeLessThanOrEqual(6);
    }
    expect(STORY_2.book.tasks).toHaveLength(36);
    const atStart = tables.recipeUnlocks.filter((u) => 'level' in u.unlock && u.unlock.level === 1);
    expect(atStart.map((u) => u.recipe)).toEqual([1, 2, 3, 4, 5, 24]);
    // Every level opens at least two recipes; the map is open from the start.
    for (let level = 2; level <= 7; level++) {
      const opened = tables.recipeUnlocks.filter(
        (u) => 'level' in u.unlock && u.unlock.level === level,
      );
      expect(opened.length, `level ${level}`).toBeGreaterThanOrEqual(2);
    }
    expect(tables.featureUnlocks).toEqual([{ feature: 'radar', unlock: { level: 1 } }]);
    expect((STORY_2.chests ?? []).map((c) => c.id)).toEqual(
      Array.from({ length: 9 }, (_, i) => `s${i + 1}`),
    );
    // Secrets are never marked (plan P11).
    const secrets = (STORY_2.chests ?? []).map((c) => String(c.at));
    for (const m of STORY_2.marks ?? []) expect(secrets).not.toContain(String(m.at));
  });

  it('Story 2b AC2.2: every text within the limits, English letters and punctuation only', () => {
    const longestLabel = Math.max(...PROGRESS_TABLES.tasks.map((t) => english(t.label).length));
    const longestTitle = Math.max(...PROGRESS_TABLES.chapters.map((c) => english(c.title).length));
    for (const s of STORY_2.signs ?? []) {
      expect((s.title?.en ?? '').length, s.id).toBeLessThanOrEqual(SIGN_TITLE_MAX);
      for (const v of s.texts) {
        expect(v.lines.en.length, s.id).toBeLessThanOrEqual(SIGN_LINES_MAX);
        expect(v.lines.en.join('\n').length, s.id).toBeLessThanOrEqual(SIGN_TEXT_MAX);
        for (const line of v.lines.en)
          expect(line.length, line).toBeLessThanOrEqual(SIGN_LINE_CHARS);
      }
    }
    for (const t of STORY_2.triggers) {
      if (t.say) expect(t.say.en.length, t.id).toBeLessThanOrEqual(STORY_SAY_MAX);
    }
    for (const t of STORY_2.book.tasks)
      expect(english(t.label).length, english(t.label)).toBeLessThanOrEqual(longestLabel);
    for (const c of STORY_2.book.chapters)
      expect(english(c.title).length, english(c.title)).toBeLessThanOrEqual(longestTitle);
    expect((STORY_2.blurb?.en ?? '').length).toBeLessThanOrEqual(STORY_BLURB_MAX);
    for (const text of texts()) expect(text, text).toMatch(/^[A-Za-z0-9 .,'!?:;-]*$/);
  });

  it('Story 2b AC2.2: hard rule 1: no name of another game in any text', () => {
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

  it('Polish 5 AC2.1: story-2 is listed with its blurb; the menu lists it first', () => {
    expect(STORY_2.listed).toBe(true);
    expect(STORY_2.blurb?.en).toBe('A longer tale full of exploring, building and a few fights.');
    expect((STORY_2.blurb?.en ?? '').length).toBeLessThanOrEqual(STORY_BLURB_MAX);
    expect(listedStories().map((s) => s.id)).toEqual(['story-2', 'story-3-trial']);
  });
});

describe('the story version (Guide 1c)', () => {
  it('Guide 1c AC1.1: a world made with version 1 needs a restart, one made now does not', () => {
    expect(STORY_2.version).toBe(2);
    expect(STORY_2.resetBelow).toBe(2);
    // The rule of `needsRestart` (the world menu, `e2e/storyMenu.spec.ts` covers the list).
    const needsRestart = (version: number): boolean =>
      STORY_2.resetBelow !== undefined && version < STORY_2.resetBelow;
    expect(needsRestart(1)).toBe(true);
    expect(needsRestart(STORY_2.version)).toBe(false);
  });
});

describe('Sketch (the chapter templates builder)', () => {
  it('Story 2b: boxes, discs, clipping and replace write the expected layers', () => {
    const k = new Sketch(4, 2, 3, '.');
    k.box([0, 0, 0], [3, 0, 2], 'a').set(9, 0, 0, 'x').disc(1, 1, 1, 1, 'b');
    k.replace('a', 'c', (x) => x === 3);
    expect(k.get(3, 0, 1)).toBe('c');
    expect(k.layers()).toEqual([
      ['aaac', 'aaac', 'aaac'],
      ['.b..', 'bbb.', '.b..'],
    ]);
  });
});
