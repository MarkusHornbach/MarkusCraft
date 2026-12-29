// Story 3, second half, B0: the full story against the first half: what it shares, what differs, what a change of the first half does.
import { describe, expect, it } from 'vitest';
import { changedParts } from '../../../testing/storyDiff';
import { storyPin } from '../../../testing/storyPin';
import type { HelpText } from '../../../text/text';
import { checkStory } from '../../check';
import { STORIES, type Story, listedStories, storyById } from '../../story';
import { FIRST_HALF } from '../half1';
import { STORY_3 } from '../story3';
import { REPLACED, fullStory, swapById } from './full';
import { HALF2 } from './values';

/** What makes it the next version; every other difference has a line in `REPLACED`. */
const OWN = ['version', 'resettle', 'news'];
/** The fields the packages so far have touched, with new entries or in `REPLACED` (B1 to B6a). */
const TOUCHED = [
  ...['blocks', 'areas', 'signs', 'marks', 'mapLayers', 'book', 'recipes'],
  ...['dark', 'mapNarrow'],
  ...['fireRoad', 'newest', 'triggers'],
  ...['appearing', 'camps', 'locks'],
  ...['enemiesKeepOut', 'levers', 'oneFlame', 'chests'],
];

const some = <T>(list: readonly T[] | undefined): T => list?.[0] ?? expect.fail('an empty list');

describe('the full story', () => {
  it('passes the check, is `story-3` on the menu, and resets nobody', () => {
    expect(checkStory(STORY_3)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(storyById('story-3')).toBe(STORY_3);
    expect(STORIES).toContain(STORY_3);
    expect(listedStories()).toContain(STORY_3);
    expect([STORY_3.id, STORY_3.name]).toEqual([FIRST_HALF.id, FIRST_HALF.name]);
    expect(STORY_3.version).toBe(2);
    expect(STORY_3.resetBelow).toBeUndefined();
  });

  it('AC0.1: differs from the first half in its version, whom it moves and what it tells, and in what the packages built', () => {
    const [full, first] = [storyPin(STORY_3), storyPin(FIRST_HALF)];
    const fields = [...new Set([...Object.keys(full), ...Object.keys(first)])];
    expect(fields.filter((f) => full[f] !== first[f]).sort()).toEqual([...OWN, ...TOUCHED].sort());
  });

  it('every entry of the first half that it has in another form is named, with its package', () => {
    const known = REPLACED.map((r) => r.what);
    expect(changedParts(STORY_3, FIRST_HALF).sort()).toEqual(['version', ...known].sort());
    for (const { by } of REPLACED) expect(by).toMatch(/^[BF]\d+[ab]?$/);
  });

  it('one entry in another form, one taken away and one rule are found; a new one is none', () => {
    const [sign, ...signs] = FIRST_HALF.signs ?? expect.fail('no signs');
    const [task, ...tasks] = FIRST_HALF.book.tasks;
    const [chest, ...chests] = FIRST_HALF.chests ?? expect.fail('no chests');
    const copy: Story = {
      ...FIRST_HALF,
      signs: [{ ...sign, texts: sign.texts.slice(1) }, ...signs, { ...sign, id: 'new-sign' }],
      chests,
      rules: { ...FIRST_HALF.rules, foodMax: 7 },
      book: { ...FIRST_HALF.book, tasks: [{ ...task, xp: task.xp + 1 }, ...tasks] },
    };
    expect(changedParts(copy, FIRST_HALF).sort()).toEqual(
      [`signs ${sign.id}`, `chests ${chest.id}`, 'rules foodMax', `book tasks ${task.id}`].sort(),
    );
  });

  it('lists whose entries have no id: a new one is none, a changed or dropped one is found', () => {
    const [lever, ...levers] = FIRST_HALF.levers ?? expect.fail('no levers');
    const newest = FIRST_HALF.newest ?? expect.fail('no newest words');
    const area = some(FIRST_HALF.areas).id;
    const more: Story = {
      ...FIRST_HALF,
      levers: [lever, ...levers, { ...lever, at: 'end.left' }],
      newest: [{ ...some(newest), if: { flag: 'new' } }, ...newest],
      campsKeepOut: [...(FIRST_HALF.campsKeepOut ?? []), area],
    };
    expect(changedParts(more, FIRST_HALF)).toEqual([]);
    const less: Story = {
      ...more,
      levers: [...levers, { ...lever, at: 'end.left' }],
      newest: [{ ...some(newest), if: { flag: 'new' } }, ...newest.slice(1)],
    };
    expect(changedParts(less, FIRST_HALF)).toEqual([`levers ${String(lever.at)}`, 'newest #0']);
  });

  it('a later version of the first half with a word about it passes the check', () => {
    const news = [{ version: 2, chapters: [some(FIRST_HALF.book.chapters).id] }];
    const full = fullStory(HALF2, { ...FIRST_HALF, version: 2, news });
    expect(full.version).toBe(2);
    expect(checkStory(full).errors).toEqual([]);
  });

  it('AC0.2: a sign, a rule, a camp and a template changed in the first half arrive', () => {
    const sign = some(FIRST_HALF.signs);
    const camp = some(FIRST_HALF.camps);
    const place = some(FIRST_HALF.placements);
    const title: HelpText = { en: 'Another title', de: 'Ein anderer Titel' };
    const changed = {
      sign: {
        ...sign,
        texts: sign.texts.slice(0, 1),
        title,
      },
      camp: { ...camp, count: camp.count + 1 },
      place: { ...place, template: { ...place.template, layers: place.template.layers.slice(1) } },
    };
    const first: Story = {
      ...FIRST_HALF,
      signs: swapById(FIRST_HALF.signs ?? [], [changed.sign]),
      camps: swapById(FIRST_HALF.camps ?? [], [changed.camp]),
      placements: swapById(FIRST_HALF.placements ?? [], [changed.place]),
      rules: { ...FIRST_HALF.rules, foodMax: 7 },
    };
    const full = fullStory(HALF2, first);
    expect(full.signs?.[0]).toBe(changed.sign);
    expect(full.camps?.[0]).toBe(changed.camp);
    expect(full.placements?.[0]).toBe(changed.place);
    expect(full.rules?.foodMax).toBe(7);
    // … and only those: the rest is as before.
    expect(changedParts(full, STORY_3).sort()).toEqual(
      [`signs ${sign.id}`, `camps ${camp.id}`, `placements ${place.id}`, 'rules foodMax'].sort(),
    );
  });

  it('swapById keeps the order and puts what is new at the end', () => {
    const list = [
      { id: 'a', n: 1 },
      { id: 'b', n: 2 },
      { id: 'c', n: 3 },
    ];
    const second = [
      { id: 'd', n: 4 },
      { id: 'b', n: 9 },
    ];
    expect(swapById(list, second).map((e) => `${e.id}${e.n}`)).toEqual(['a1', 'b9', 'c3', 'd4']);
  });
});
