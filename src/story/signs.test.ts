// Kit 1c AC3.2: sign texts by cell, the first variant that holds, and checkStory's sign rules.
import { describe, expect, it } from 'vitest';
import { SIGN_LINE_CHARS, SIGN_LINES_MAX, SIGN_TEXT_MAX } from '../game/config';
import { Block } from '../world/blocks';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import type { Condition } from './conditions';
import { overlayBlockAt } from './layout';
import { SIGN_NOTHING, SignIndex, type StorySign, signCell, signText } from './signs';
import { settableFlags, type Story } from './story';
import { KIT_SIGNS } from './testStories';
import { enOnlyLines, enOnlyText } from '../text/text';

function holdsWith(flags: string[]): (rule: Condition) => boolean {
  return (rule) => 'flag' in rule && flags.includes(rule.flag);
}

const SIGN_B = KIT_SIGNS.signs?.[1] as StorySign;

function variant(signs: readonly StorySign[]): Story {
  return { ...KIT_SIGNS, signs };
}

describe('sign texts (Kit 1c AC3.2)', () => {
  it('Kit 1c AC3.2 shows the first variant whose condition holds', () => {
    expect(signText(SIGN_B, holdsWith([]))).toEqual({
      id: 'sign-b',
      title: enOnlyText('Test sign B'),
      lines: enOnlyLines(['Test text: read sign A first.']),
    });
    expect(signText(SIGN_B, holdsWith(['a.read'])).lines.en).toEqual([
      'Test text: sign A was read.',
    ]);
  });

  it('Kit 1c AC3.2 a sign none of whose variants holds reads "Nothing is written here."', () => {
    const sign: StorySign = {
      id: 's',
      at: [0, 0, 0],
      texts: [{ if: { flag: 'x' }, lines: enOnlyLines(['A']) }],
    };
    expect(signText(sign, holdsWith([]))).toEqual({ id: 's', title: null, lines: SIGN_NOTHING });
    expect(SIGN_NOTHING.en).toEqual(['Nothing is written here.']);
  });

  it('Kit 1c AC3.2 finds signs by cell, markers resolved; the blank board has no entry', () => {
    const layout = layoutOf(KIT_SIGNS);
    const index = new SignIndex(KIT_SIGNS.signs ?? [], layout);
    const a = layout.markers.get('signs.a')?.from ?? [0, 0, 0];
    const blank = layout.markers.get('signs.blank')?.from ?? [0, 0, 0];
    expect(index.signAt(a[0], a[1], a[2])?.id).toBe('sign-a');
    expect(index.signAt(blank[0], blank[1], blank[2])).toBeNull();
    expect(signCell(SIGN_B, layout)).toEqual(layout.markers.get('signs.b')?.from);
    expect(signCell({ ...SIGN_B, at: 'signs.nope' }, layout)).toBeNull();
    // The template writes the sign blocks where the markers are.
    expect(overlayBlockAt(layout, a[0], a[1], a[2])).toBe(Block.INSCRIBED_STONE);
    expect(overlayBlockAt(layout, blank[0], blank[1], blank[2])).toBe(Block.SIGN_BOARD);
    expect(overlayBlockAt(layout, a[0], a[1] + 1, a[2])).toBe(null);
  });

  it("Kit 1c a sign's sets count as settable flags", () => {
    expect(settableFlags(KIT_SIGNS)).toEqual(['a.read', 'b.read']);
  });
});

describe('checkStory on signs (Kit 1c AC3.2)', () => {
  const errors = (story: Story) => checkStory(story).errors.join('\n');

  it('Kit 1c AC3.2 refuses a sign cell without a sign block after stamping', () => {
    const story = variant([{ ...SIGN_B, at: [0, 54, 0] }]);
    expect(errors(story)).toContain('sign "sign-b": no sign block at 0,54,0 after stamping');
  });

  it('Kit 1c AC3.2 refuses an unknown marker, a twice listed id and two signs on one cell', () => {
    expect(errors(variant([{ ...SIGN_B, at: 'signs.nope' }]))).toContain('unknown marker');
    expect(errors(variant([SIGN_B, SIGN_B]))).toContain('is listed twice');
    expect(errors(variant([SIGN_B, { ...SIGN_B, id: 'other' }]))).toContain('the same cell');
  });

  it('Kit 1c AC3.2 checks the text limits', () => {
    const long = 'x'.repeat(SIGN_LINE_CHARS + 1);
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: enOnlyLines([long]) }] }]))).toContain(
      `a line longer than ${SIGN_LINE_CHARS}`,
    );
    const many = Array.from({ length: SIGN_LINES_MAX + 1 }, () => 'line');
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: enOnlyLines(many) }] }]))).toContain(
      `1–${SIGN_LINES_MAX} lines`,
    );
    const full = Array.from({ length: SIGN_LINES_MAX }, () => 'y'.repeat(SIGN_LINE_CHARS));
    expect(SIGN_LINES_MAX * SIGN_LINE_CHARS).toBeGreaterThan(SIGN_TEXT_MAX);
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: enOnlyLines(full) }] }]))).toContain(
      `more than ${SIGN_TEXT_MAX} characters`,
    );
    expect(errors(variant([{ ...SIGN_B, texts: [] }]))).toContain('has no text');
    expect(errors(variant([{ ...SIGN_B, title: enOnlyText('') }]))).toContain('bad title');
  });

  it("Kit 1c AC3.2 checks a variant's condition and the flags a sign sets", () => {
    const unknown = variant([
      {
        ...SIGN_B,
        texts: [
          { if: { flag: 'nobody.sets' }, lines: enOnlyLines(['A']) },
          { lines: enOnlyLines(['B']) },
        ],
      },
    ]);
    expect(errors(unknown)).toContain('unknown flag "nobody.sets"');
    expect(errors(variant([{ ...SIGN_B, sets: ['Bad Flag'] }]))).toContain('bad flag name');
  });

  it('Kit 1c AC3.2 warns when the last variant has a condition', () => {
    const story = variant([
      KIT_SIGNS.signs?.[0] as StorySign,
      { ...SIGN_B, texts: [{ if: { flag: 'a.read' }, lines: enOnlyLines(['A']) }] },
    ]);
    expect(checkStory(story).warnings).toContain('sign "sign-b": the last text has a condition');
  });
});

describe("a slate's second page (Trial 1f)", () => {
  const layout = layoutOf(KIT_SIGNS);
  const newest = [
    { if: { flag: 'a.read' }, lines: enOnlyLines(['Newer']) },
    { lines: enOnlyLines(['New']) },
  ] as const;
  const errors = (story: Story) => checkStory(story).errors.join('\n');

  it('Trial 1f: a stone or a board has none, whatever the story lists', () => {
    const index = new SignIndex(KIT_SIGNS.signs ?? [], layout, newest);
    const view = signText(SIGN_B, holdsWith([]));
    expect(index.withNewest(view, index.newestIndex(SIGN_B, holdsWith([])))).toBe(view);
  });

  it('Trial 1f: checkStory wants a last newest word for every case, within the limits', () => {
    expect(errors({ ...KIT_SIGNS, newest })).toBe('');
    expect(errors({ ...KIT_SIGNS, newest: [newest[0]] })).toContain('has a condition');
    expect(errors({ ...KIT_SIGNS, newest: [] })).toContain('newest has no text');
    const long = [{ lines: enOnlyLines(['x'.repeat(SIGN_LINE_CHARS + 1)]) }];
    expect(errors({ ...KIT_SIGNS, newest: long })).toContain('newest word 0: a line longer');
    const unknown = [
      { if: { flag: 'nobody.sets' }, lines: enOnlyLines(['A']) },
      { lines: enOnlyLines(['B']) },
    ];
    expect(errors({ ...KIT_SIGNS, newest: unknown })).toContain('unknown flag "nobody.sets"');
  });

  it('Trial 1f: checkStory refuses a start that no player can have', () => {
    const start = (more: Partial<Story['start']>): string =>
      errors({ ...KIT_SIGNS, start: { ...KIT_SIGNS.start, ...more } });
    expect(start({ xp: 70, items: [{ item: 269, count: 2 }], crafted: [1] })).toBe('');
    expect(start({ xp: -1 })).toContain('bad start xp');
    expect(start({ items: [{ item: 9999, count: 1 }] })).toContain('unknown item');
    expect(start({ items: [{ item: 259, count: 2 }] })).toContain('is not one stack');
    expect(start({ crafted: [1, 1] })).toContain('listed twice');
    expect(start({ crafted: [9999] })).toContain('unknown recipe');
  });
});
