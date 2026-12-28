// The full story (`story-3-full`): the first half's own data with the second half's entries, unlisted until the swap (docs/story-3-half-2b-plan.md, B10).
import type { Story } from '../../story';
import type { StoryRules } from '../../rules';
import { STORY_3 } from '../story3';
import { HALF2, type Half2Values } from './values';

/** An entry of the first half that the full story has in another form, and the package that did it. */
export interface Replaced {
  /** The field and the entry's id, as `src/testing/storyDiff.ts` names it: "signs delve-slate". */
  readonly what: string;
  readonly by: string;
}

/** Every one of them; `full.test.ts` compares the list with the two stories. New entries need no line. */
export const REPLACED: readonly Replaced[] = [];

/**
 * A list of the first half with entries of the second: one with a known id takes that entry's place, a
 * new one goes to the end. The order stays because camps, dark areas and triggers count by their index.
 */
export function swapById<T extends { readonly id: string | number }>(
  first: readonly T[],
  second: readonly T[],
): readonly T[] {
  const known = new Set(first.map((entry) => entry.id));
  return [
    ...first.map((entry) => second.find((other) => other.id === entry.id) ?? entry),
    ...second.filter((entry) => !known.has(entry.id)),
  ];
}

function rulesOf(rules: StoryRules, { sleepPart }: Half2Values): StoryRules {
  return rules.sleep ? { ...rules, sleep: { ...rules.sleep, part: sleepPart } } : rules;
}

/** The story made with these values from this first half, so that a change of the first half arrives by itself. */
export function fullStory(values: Half2Values = HALF2, first: Story = STORY_3): Story {
  return {
    ...first,
    id: 'story-3-full',
    // Nobody takes it for the real one.
    name: { en: 'The Second Hand (test)', de: 'Die zweite Handschrift (Test)' },
    listed: false,
    // Its own first version is the first half's: what a finding there tells a later version belongs to it.
    version: first.version,
    ...(first.rules ? { rules: rulesOf(first.rules, values) } : {}),
  };
}

export const STORY_3_FULL: Story = fullStory();
