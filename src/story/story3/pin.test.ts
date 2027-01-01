// Story 3, second half, A1 (AC1.1) and B10: `story-3` and the trial do not change by accident: not a text, not a number, not a block.
import { describe, expect, it } from 'vitest';
import { storyPin } from '../../testing/storyPin';
import type { Story } from '../story';
import type { Template } from '../templates/template';
import { FIRST_HALF } from './half1';
import { STORY_3 } from './story3';
import { STORY_3_TRIAL } from './trial';

/**
 * The owner plays these stories in saved worlds. **Never update a value here to get green:** a
 * red pin means that a change reached a story. Since the swap (B10) `story-3` is the whole story; only
 * a package that means to change it may touch its values, and says which field changed and why. The key
 * says which field of the story it is.
 */
const PINS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'story-3': {
    id: '0fc577f6e532c725',
    name: '5e50f5d1d63bd74c',
    blurb: 'ff092706e660bfca',
    listed: 'b5bea41b6c623f7c',
    version: 'd4735e3a265e16ee',
    seed: '5631e5efadc1db19',
    base: '3a7ce10455bdcf0e',
    naturalCamps: 'b5bea41b6c623f7c',
    campsKeepOut: '1d49daa2457f7e61',
    enemiesKeepOut: '96bec6eb890943a1',
    time: '221764976efe0413',
    start: '2809a95cd950b27a',
    areas: '7700451f2059f527',
    filled: '0f12583eb3bdd627',
    triggers: '21a2f28525d82e2a',
    appearing: '39c36ca0619f669c',
    levers: '558bedcb7b84d165',
    feeds: '8bba9aa8d338313e',
    chests: '3720e45b0e83d2b6',
    camps: '4019a50a7b52aadb',
    dark: '5ecfa6dbbaa295d9',
    signs: '8c6bc6456c09e25e',
    newest: '21ac652cf7d8c399',
    marks: '46ff58dbfd2f0d14',
    handLamps: 'b5bea41b6c623f7c',
    keepsakes: 'ebc21c084777ce16',
    outlinesSeen: 'b5bea41b6c623f7c',
    mapNarrow: 'b87b6e2a6bb5f021',
    mapLayers: '21b7dec54dd1534c',
    rules: '4142f9bfce6fcdbd',
    book: '9e8dd3529a5ca64a',
    recipes: '5470a00b6e2a1722',
    resettle: 'e6e55ea2ef11f02e',
    news: '21640d082888d181',
    locks: '5dcf801994252bd8',
    oneFlame: '03e9e4381c4fc165',
    fireRoad: 'b46193c4573498a8',
    blocks: 'cc38f9f5831f2699',
  },
  'the first half': {
    id: '0fc577f6e532c725',
    name: '5e50f5d1d63bd74c',
    blurb: 'ff092706e660bfca',
    listed: 'b5bea41b6c623f7c',
    version: '6b86b273ff34fce1',
    seed: '5631e5efadc1db19',
    base: '3a7ce10455bdcf0e',
    naturalCamps: 'b5bea41b6c623f7c',
    campsKeepOut: '1d49daa2457f7e61',
    enemiesKeepOut: 'ad616165e496c9d7',
    time: '221764976efe0413',
    start: '2809a95cd950b27a',
    areas: 'b8943cf85255f35f',
    filled: '0f12583eb3bdd627',
    triggers: '8d56404d79922beb',
    appearing: '364f31cd968c5df2',
    levers: '2a4a1fa611a38423',
    feeds: '8bba9aa8d338313e',
    chests: 'c5e53f903b4fb784',
    camps: 'fa39f7e7f3a2bfb7',
    dark: '86cdbcab588265ba',
    signs: '10e56a5dde5c121e',
    newest: '5b38181d75564824',
    marks: '49686b12db084185',
    handLamps: 'b5bea41b6c623f7c',
    keepsakes: 'ebc21c084777ce16',
    outlinesSeen: 'b5bea41b6c623f7c',
    mapNarrow: 'a618e4d352bfc1c8',
    mapLayers: 'ebb81f32b9e5d910',
    rules: '4142f9bfce6fcdbd',
    book: 'f7354c64c31be55f',
    recipes: '472e98943ccdaa35',
    blocks: '84087596808e649c',
  },
  'story-3-trial': {
    id: 'c79286cab951d067',
    name: 'e28a3bc0ef9e06f5',
    blurb: 'fae6e173abfe37aa',
    listed: 'fcbcf165908dd18a',
    version: '4a44dc15364204a8',
    seed: '5631e5efadc1db19',
    base: '3a7ce10455bdcf0e',
    naturalCamps: 'b5bea41b6c623f7c',
    campsKeepOut: 'f7f5b536ff2d1fe6',
    time: '0602d7c813c1f6e7',
    start: '3da36bc02c404869',
    areas: '15f522d6fc978dd7',
    triggers: 'e3e57909a7583f3a',
    appearing: 'a3007a1f46f4ebe0',
    chests: '293bff41bb26e1a7',
    camps: 'febd2fb1d115b690',
    dark: '2cc8fc9f28f9d0c4',
    signs: '97685f3452b40b21',
    newest: 'b5224dbbcc2fda59',
    marks: '9baecea1599b31a5',
    rules: '6cfed6e812736ff7',
    book: 'd6d4a7ac3a48c5e0',
    recipes: '0a65ac35c0820743',
    blocks: '967fb915a28a07e7',
  },
};

const changedFields = (story: Story, from: Story): string[] => {
  const [a, b] = [storyPin(story), storyPin(from)];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
};

/** The same template with one cell written as another block of its palette. */
function withOneBlockChanged(template: Template): Template {
  const layers = template.layers.map((rows) => [...rows]);
  const row = layers[0][0];
  const { palette } = template;
  const other =
    Object.keys(palette).find((c) => palette[c] !== palette[row[0]]) ??
    expect.fail('one block only');
  layers[0][0] = other + row.slice(1);
  return { ...template, layers };
}

describe('the played stories are pinned', () => {
  it.each([STORY_3, STORY_3_TRIAL])('$id is what it was', (story) => {
    expect(storyPin(story)).toEqual(PINS[story.id]);
  });

  /**
   * It stands for the build before the swap in the tests of old worlds (`swap.test.ts`, `goesOnBack.test.ts`), so it never changes
   * again: what changes in the first half is an entry of `half2/full.ts`.
   */
  it('the first half is what version 1 was', () => {
    expect(storyPin(FIRST_HALF)).toEqual(PINS['the first half']);
  });

  it('one letter of a sign turns it red', () => {
    const [first, ...rest] = STORY_3.signs ?? expect.fail('no signs');
    const [text, ...more] = first.texts;
    const lines = { ...text.lines, de: [`${text.lines.de[0]}x`, ...text.lines.de.slice(1)] };
    const copy: Story = {
      ...STORY_3,
      signs: [{ ...first, texts: [{ ...text, lines }, ...more] }, ...rest],
    };
    expect(changedFields(copy, STORY_3)).toEqual(['signs']);
  });

  it('one number of the rules turns it red, and one word of a text with a place in it', () => {
    const rules = STORY_3.rules ?? expect.fail('no rules');
    const more: Story = { ...STORY_3, rules: { ...rules, foodMax: (rules.foodMax ?? 0) + 1 } };
    expect(changedFields(more, STORY_3)).toEqual(['rules']);
    const sleep = rules.sleep ?? expect.fail('no sleep');
    const darkAt = sleep.says.darkAt ?? expect.fail('no words');
    const says = {
      ...sleep.says,
      darkAt: { ...darkAt, en: (spot: Parameters<typeof darkAt.en>[0]) => `${darkAt.en(spot)}!` },
    };
    const words: Story = { ...STORY_3, rules: { ...rules, sleep: { ...sleep, says } } };
    expect(changedFields(words, STORY_3)).toEqual(['rules']);
  });

  it('one block of a template turns it red, and so does a place moved by one', () => {
    const [first, ...rest] = STORY_3.placements ?? expect.fail('no placements');
    const block: Story = {
      ...STORY_3,
      placements: [{ ...first, template: withOneBlockChanged(first.template) }, ...rest],
    };
    expect(changedFields(block, STORY_3)).toEqual(['blocks']);
    const at = [first.at[0], first.at[1] + 1, first.at[2]] as const;
    const moved: Story = { ...STORY_3, placements: [{ ...first, at }, ...rest] };
    expect(changedFields(moved, STORY_3)).toEqual(['blocks']);
  });

  it('a field that the story did not have turns it red', () => {
    expect(changedFields({ ...STORY_3, campfires: true }, STORY_3)).toEqual(['campfires']);
  });
});
