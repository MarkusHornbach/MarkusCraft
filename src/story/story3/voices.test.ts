// Trial 1f: the two voices: every text's limits and words, who writes on what, the second page, the start.
import { describe, expect, it } from 'vitest';
import { storyStartRecord } from '../../actions/storyStart';
import { SIGN_TEXT_MAX } from '../../game/config';
import { Item } from '../../items/items';
import { levelOf, openChapter, recipeUnlocked } from '../../progress/progress';
import { RECIPES } from '../../items/recipes';
import { mapContext } from '../../testing/mapContext';
import { Block } from '../../world/blocks';
import { layoutOf } from '../baseLayout';
import { evalCondition } from '../conditions';
import { overlayBlockAt } from '../layout';
import { marksShown } from '../mapItems';
import { plainTextIssues } from '../plainText';
import { SignIndex, signCell, signText } from '../signs';
import { storyTables } from '../story';
import { STORY3_RULES } from './rules';
import { STORY_3_TRIAL } from './trial';
import { PLATE_FELT, SKETCH_READ, linesOf } from './voices';
import { english } from '../../text/text';

const story = STORY_3_TRIAL;
const layout = layoutOf(story);
const signs = story.signs ?? [];

/** Every text a player reads in the trial, with where it stands. */
function texts(): [string, string][] {
  const out: [string, string][] = [];
  for (const s of signs) {
    if (s.title) out.push([`${s.id} title`, s.title]);
    s.texts.forEach((t, i) => out.push([`${s.id} ${i}`, t.lines.join(' ')]));
  }
  (story.newest ?? []).forEach((t, i) => out.push([`newest ${i}`, t.lines.join(' ')]));
  for (const c of story.book.chapters) out.push([`chapter ${c.id}`, c.intro ?? '']);
  for (const t of story.book.tasks) {
    out.push([`task ${t.id}`, english(t.label)], [`about ${t.id}`, t.about ?? '']);
    (t.hints ?? []).forEach((h, i) => out.push([`hint ${t.id}.${i}`, h]));
  }
  for (const t of story.triggers) if (t.say) out.push([`say ${t.id}`, t.say]);
  const { fire, death } = STORY3_RULES;
  out.push(['fire', fire?.hint ?? ''], ...Object.entries(death?.says ?? {}));
  out.push(['ending', story.book.ending ?? ''], ['blurb', story.blurb ?? '']);
  return out;
}

describe('the texts of the trial (Trial 1f)', () => {
  it('Trial 1f AC6.1: every text follows the writing rule, every page fits a sign', () => {
    expect(texts().length).toBeGreaterThan(30);
    for (const [where, text] of texts()) {
      expect(text.length, where).toBeGreaterThan(0);
      expect(plainTextIssues(text), where).toEqual([]);
    }
    for (const v of [...signs.flatMap((s) => s.texts), ...(story.newest ?? [])]) {
      expect(v.lines.join(' ').length).toBeLessThanOrEqual(SIGN_TEXT_MAX);
    }
  });

  it('Trial 1f AC6.2: no text names a direction, a distance or what the trial does not have', () => {
    const direction = /\b(north|south|east|west|left|right)(ern|wards?)?\b/i;
    const distance = /\d|\b(steps|blocks|metres|meters|minutes) (away|from|to)\b/i;
    // Storybook places and things that later parts bring.
    const absent =
      /\b(oak|brow|delve|stone seat|eight stones|locker|levers?(?! house)|boat|moss)\b/i;
    for (const [where, text] of texts()) {
      expect(text, where).not.toMatch(direction);
      expect(text, where).not.toMatch(distance);
      expect(text, where).not.toMatch(absent);
    }
  });

  it('breaks a text into lines at spaces and loses no word', () => {
    const text = signs.find((s) => s.id === 'gate-slate')?.texts[0].lines ?? [];
    expect(text.join(' ')).toMatch(/^The Old Works\. .* never learned whose\.$/);
    expect(() => linesOf('word '.repeat(100).trim())).toThrow(/too long/);
  });
});

describe('the two voices (Trial 1f)', () => {
  const index = new SignIndex(signs, layout, story.newest);
  const read = (id: string, flags: string[] = [], carried: number[] = []) => {
    const sign = signs.find((s) => s.id === id);
    if (!sign) throw new Error(id);
    const inventory = carried.map((item) => ({ item, count: 1 }));
    const ctx = { ...mapContext({ flags: new Set(flags) }), inventory };
    const holds = (rule: Parameters<typeof evalCondition>[0]) => evalCondition(rule, ctx);
    return index.withNewest(sign, signText(sign, holds), holds);
  };

  it('writes the Writer on slates and Merrin, who signs, on stone', () => {
    let slates = 0;
    for (const sign of signs) {
      const cell = signCell(sign, layout);
      if (!cell) throw new Error(sign.id);
      const slate = overlayBlockAt(layout, ...cell) === Block.SLATE;
      if (slate) slates++;
      for (const t of sign.texts) {
        expect(t.lines.join(' ').endsWith(' M.'), sign.id).toBe(!slate);
      }
    }
    expect([slates, signs.length - slates]).toEqual([6, 6]);
  });

  it('gives every slate the same second page, by what the player carries, and no stone one', () => {
    for (const { id } of signs.filter((s) => s.id.endsWith('slate'))) {
      expect(read(id).newest?.join(' '), id).toMatch(/^I am far from you/);
      expect(read(id, [], [Block.TORCH]).newest?.join(' '), id).toMatch(/^You carry fire/);
    }
    for (const { id } of signs.filter((s) => s.id.endsWith('stone'))) {
      expect(read(id), id).not.toHaveProperty('newest');
    }
  });

  it("answers the first foot on a plate on the yard's slate", () => {
    // Trial 1h: while a stump lives the plates are dead, and the slate says so.
    expect(read('yard-slate').lines.join(' ')).toMatch(/no plate answers\.$/);
    expect(read('yard-slate', ['camp.count-yard.beaten']).lines.join(' ')).toMatch(/Nobody has/);
    expect(read('yard-slate', [PLATE_FELT]).lines.join(' ')).toMatch(/^A foot on a plate/);
  });

  it("puts three marks on the map once Merrin's sketch is read", () => {
    const at = (flags: string[]) =>
      marksShown(story.marks ?? [], layout, mapContext({ flags: new Set(flags) }));
    expect(at([])).toEqual([]);
    expect(at([SKETCH_READ])).toHaveLength(3);
  });
});

describe('the start of the trial (Trial 1f)', () => {
  const tables = storyTables(story);
  const start = storyStartRecord(story);

  it('is level 2 with 70 points, 22 health and two wooden tools; the meat lies in the shed (1g)', () => {
    expect([start.xp, levelOf(start.xp, tables), start.health]).toEqual([70, 2, 22]);
    expect(start.slots.filter((s) => s !== null)).toEqual([
      { item: Item.WOODEN_PICKAXE, count: 1 },
      { item: Item.WOODEN_AXE, count: 1 },
    ]);
    expect(story.chests?.map((c) => [c.at, c.items])).toEqual([
      ['gate.larder', [{ item: Item.COOKED_MEAT, count: 2 }]],
    ]);
    expect(start.crafted).toHaveLength(5);
  });

  it('Trial 1f AC6.4: the sword and the yard door make level 3, one of them alone does not', () => {
    const door = story.book.tasks[0].xp;
    expect(levelOf(start.xp + 5 + door, tables)).toBe(3);
    expect(levelOf(start.xp + door, tables)).toBe(2);
    expect(levelOf(start.xp + 5, tables)).toBe(2);
  });

  it("opens torches with the yard door's task, the sword before it", () => {
    const open = (name: string, done: number[]): boolean => {
      const recipe = RECIPES.find((r) => r.name === name);
      return recipe !== undefined && recipeUnlocked(recipe.id, start, { done, counts: [] }, tables);
    };
    expect(openChapter({ done: [], counts: [] }, tables)?.id).toBe(1000);
    expect([open('stone_sword', []), open('torch', []), open('coal', [])]).toEqual([
      true,
      false,
      false,
    ]);
    expect([open('torch', [1000]), open('coal', [1000])]).toEqual([true, true]);
  });
});
