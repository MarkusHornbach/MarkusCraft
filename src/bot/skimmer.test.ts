import { describe, expect, it } from 'vitest';
import { firstSentence } from '../progress/guideText';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { STORY_3 } from '../story/story3/story3';
import { storyTexts } from '../story/texts';
import { type HalfGoal, SKIM_FACTS, hintsNeeded } from './skimmer';

// The first half's words as they are listed; a goal of the second half is the full story's.
const texts = [...storyTexts(STORY_3), ...storyTexts(STORY_3_FULL)];
const english = (where: (w: string) => boolean): string[] =>
  texts.filter((t) => where(t.where)).map((t) => (typeof t.text === 'string' ? t.text : t.text.en));

describe('what a player knows who reads no sign (Story 3 H12)', () => {
  it.each(SKIM_FACTS.map((f) => [`${f.goal}: ${f.fact}`, f] as const))('%s', (_name, f) => {
    const task = `task ${f.task}`;
    const source: Record<typeof f.source, () => string[]> = {
      name: () => english((w) => w === `${task} label`),
      about: () => english((w) => w === `${task} about`).map(firstSentence),
      notice: () => english((w) => ['trigger ', 'rules ', 'lock '].some((of) => w.startsWith(of))),
      'hint-1': () => english((w) => w === `${task} hint 1`),
      'hint-2': () => english((w) => w === `${task} hint 2`),
      'hint-3': () => english((w) => w === `${task} hint 3`),
      eyes: () => [f.words],
      sign: () => english((w) => w.startsWith('sign ')),
    };
    expect(source[f.source]().some((t) => t.includes(f.words))).toBe(true);
  });

  it('no fact stands on a sign alone, and each task of the book is covered', () => {
    expect(SKIM_FACTS.filter((f) => f.source === 'sign')).toEqual([]);
    const covered = new Set(SKIM_FACTS.map((f) => f.task));
    for (const task of STORY_3_FULL.book.tasks)
      expect(covered.has(task.id), String(task.id)).toBe(true);
  });

  it('a goal costs as many hints as its latest fact needs', () => {
    expect(hintsNeeded('brow')).toBe(0);
    expect(hintsNeeded('yard')).toBe(2);
    expect(hintsNeeded('key')).toBe(3);
    // The first hint of the lamp's task is already open for the small door.
    expect(hintsNeeded('lamp')).toBe(2);
    // Down the lit stair and out by the open one: `fire-room` and `after` need no fact.
    const second: HalfGoal[] = [
      ...([
        'sword',
        'stores',
        'gate',
        'fire-room',
        'hall',
        'dusk-door',
        'decide',
        'after',
      ] as const),
    ];
    expect(second.map(hintsNeeded)).toEqual([2, 0, 1, 0, 0, 0, 0, 0]);
  });
});
