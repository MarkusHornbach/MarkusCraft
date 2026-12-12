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
      title: 'Test sign B',
      lines: ['Test text: read sign A first.'],
    });
    expect(signText(SIGN_B, holdsWith(['a.read'])).lines).toEqual(['Test text: sign A was read.']);
  });

  it('Kit 1c AC3.2 a sign none of whose variants holds reads "Nothing is written here."', () => {
    const sign: StorySign = {
      id: 's',
      at: [0, 0, 0],
      texts: [{ if: { flag: 'x' }, lines: ['A'] }],
    };
    expect(signText(sign, holdsWith([]))).toEqual({ id: 's', title: null, lines: [SIGN_NOTHING] });
    expect(SIGN_NOTHING).toBe('Nothing is written here.');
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
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: [long] }] }]))).toContain(
      `a line longer than ${SIGN_LINE_CHARS}`,
    );
    const many = Array.from({ length: SIGN_LINES_MAX + 1 }, () => 'line');
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: many }] }]))).toContain(
      `1–${SIGN_LINES_MAX} lines`,
    );
    const full = Array.from({ length: SIGN_LINES_MAX }, () => 'y'.repeat(SIGN_LINE_CHARS));
    expect(SIGN_LINES_MAX * SIGN_LINE_CHARS).toBeGreaterThan(SIGN_TEXT_MAX);
    expect(errors(variant([{ ...SIGN_B, texts: [{ lines: full }] }]))).toContain(
      `more than ${SIGN_TEXT_MAX} characters`,
    );
    expect(errors(variant([{ ...SIGN_B, texts: [] }]))).toContain('has no text');
    expect(errors(variant([{ ...SIGN_B, title: '' }]))).toContain('bad title');
  });

  it("Kit 1c AC3.2 checks a variant's condition and the flags a sign sets", () => {
    const unknown = variant([
      { ...SIGN_B, texts: [{ if: { flag: 'nobody.sets' }, lines: ['A'] }, { lines: ['B'] }] },
    ]);
    expect(errors(unknown)).toContain('unknown flag "nobody.sets"');
    expect(errors(variant([{ ...SIGN_B, sets: ['Bad Flag'] }]))).toContain('bad flag name');
  });

  it('Kit 1c AC3.2 warns when the last variant has a condition', () => {
    const story = variant([
      KIT_SIGNS.signs?.[0] as StorySign,
      { ...SIGN_B, texts: [{ if: { flag: 'a.read' }, lines: ['A'] }] },
    ]);
    expect(checkStory(story).warnings).toContain('sign "sign-b": the last text has a condition');
  });
});
