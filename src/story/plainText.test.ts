// Tests of the writing rule check (Guide 1a AC5.1).
import { describe, expect, it } from 'vitest';
import { KIT_GUIDE } from './testStories';
import { plainTextIssues } from './plainText';

function guideTexts(): string[] {
  const out: string[] = [];
  for (const c of KIT_GUIDE.book.chapters) if (c.intro) out.push(c.intro.en);
  for (const t of KIT_GUIDE.book.tasks) {
    if (t.about) out.push(t.about.en);
    out.push(...(t.hints ?? []).map((h) => h.en));
  }
  if (KIT_GUIDE.book.ending) out.push(KIT_GUIDE.book.ending.en);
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

describe('Language 1c: the German writing rule', () => {
  const issues = (text: string) => plainTextIssues(text, 'de');

  it('passes short sentences, compounds up to 18 letters and "du"', () => {
    expect(issues('Geh zur Wiese. Sie liegt südlich von deinem Start!')).toEqual([]);
    expect(issues('Nimm die Steinspitzhacke mit, sie ist gut.')).toEqual([]);
    expect(issues('Das Bramblebuck-Lager und das Bramblebuck-Lagerfeuer.')).toEqual([]);
  });

  it('lists long sentences, a second comma and long words of either case', () => {
    expect(issues(`${'wort '.repeat(16).trim()}.`)).toHaveLength(1);
    expect(issues('Erst das, dann dies, dann jenes.')).toHaveLength(1);
    expect(issues('Das ist zurückgeschickt.')).toEqual(['long word: "zurückgeschickt"']);
    expect(issues('Die Donaudampfschifffahrt.')).toEqual(['long word: "Donaudampfschifffahrt"']);
  });

  it('lists the formal address inside a sentence, not "they" at its start', () => {
    for (const text of ['Nehmen Sie das.', 'Das gehört Ihnen.', 'Ist das Ihre Axt?']) {
      expect(issues(text), text).toHaveLength(1);
    }
    expect(issues('Sie kommen. Ihr Lager ist nah.')).toEqual([]);
  });
});
