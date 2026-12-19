// Tests of the writing rule check (Guide 1a AC5.1).
import { describe, expect, it } from 'vitest';
import { KIT_GUIDE } from './testStories';
import { plainTextIssues } from './plainText';

function guideTexts(): string[] {
  const out: string[] = [];
  for (const c of KIT_GUIDE.book.chapters) if (c.intro) out.push(c.intro);
  for (const t of KIT_GUIDE.book.tasks) {
    if (t.about) out.push(t.about);
    out.push(...(t.hints ?? []));
  }
  if (KIT_GUIDE.book.ending) out.push(KIT_GUIDE.book.ending);
  return out;
}

describe('Guide 1a AC5.1: plainTextIssues', () => {
  it('passes short sentences and common words', () => {
    expect(plainTextIssues('Walk to the meadow. It is south of the start!')).toEqual([]);
  });

  it('lists a sentence of more than 15 words', () => {
    const long =
      'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen.';
    expect(plainTextIssues(long)).toHaveLength(1);
    expect(plainTextIssues(long.replace(' sixteen', ''))).toEqual([]);
  });

  it('lists a lower-case word of more than 12 letters, but a capitalized name passes', () => {
    expect(plainTextIssues('This is incomprehensible.')).toHaveLength(1);
    expect(plainTextIssues('Visit Incomprehensibleton today.')).toEqual([]);
    expect(plainTextIssues('A word of twelve: abcdefghijkl.')).toEqual([]);
  });

  it("kit-guide's texts have no issues", () => {
    const texts = guideTexts();
    expect(texts.length).toBeGreaterThan(10);
    for (const t of texts) expect(plainTextIssues(t), t).toEqual([]);
  });
});
