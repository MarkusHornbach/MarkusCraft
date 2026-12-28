// Story 3, second half, B0: the full story beside the first half: what it shares, what differs, what a change of the first half does.
import { describe, expect, it } from 'vitest';
import { changedParts } from '../../../testing/storyDiff';
import { storyPin } from '../../../testing/storyPin';
import type { HelpText } from '../../../text/text';
import { checkStory } from '../../check';
import { STORIES, type Story, listedStories, storyById } from '../../story';
import { STORY_3 } from '../story3';
import { REPLACED, STORY_3_FULL, fullStory, swapById } from './full';
import { HALF2 } from './values';

/** What makes it a story of its own; every other difference has a line in `REPLACED`. */
const OWN = ['id', 'name', 'listed'];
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
  it('passes the check, is in the build and not on the menu', () => {
    expect(checkStory(STORY_3_FULL)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(storyById('story-3-full')).toBe(STORY_3_FULL);
    expect(STORIES).toContain(STORY_3_FULL);
    expect(listedStories()).not.toContain(STORY_3_FULL);
    expect(STORY_3_FULL.name).not.toEqual(STORY_3.name);
  });

  it('AC0.1: differs from the first half in its id, name and place on the menu and in what the packages built', () => {
    const [full, first] = [storyPin(STORY_3_FULL), storyPin(STORY_3)];
    const fields = [...new Set([...Object.keys(full), ...Object.keys(first)])];
    expect(fields.filter((f) => full[f] !== first[f]).sort()).toEqual([...OWN, ...TOUCHED].sort());
  });

  it('every entry of the first half that it has in another form is named, with its package', () => {
    const known = REPLACED.map((r) => r.what);
    expect(changedParts(STORY_3_FULL, STORY_3).sort()).toEqual([...OWN, ...known].sort());
    for (const { by } of REPLACED) expect(by).toMatch(/^[BF]\d+[ab]?$/);
  });

  it('one entry in another form, one taken away and one rule are found; a new one is none', () => {
    const [sign, ...signs] = STORY_3.signs ?? expect.fail('no signs');
    const [task, ...tasks] = STORY_3.book.tasks;
    const [chest, ...chests] = STORY_3.chests ?? expect.fail('no chests');
    const copy: Story = {
      ...STORY_3,
      signs: [{ ...sign, texts: sign.texts.slice(1) }, ...signs, { ...sign, id: 'new-sign' }],
      chests,
      rules: { ...STORY_3.rules, foodMax: 7 },
      book: { ...STORY_3.book, tasks: [{ ...task, xp: task.xp + 1 }, ...tasks] },
    };
    expect(changedParts(copy, STORY_3).sort()).toEqual(
      [`signs ${sign.id}`, `chests ${chest.id}`, 'rules foodMax', `book tasks ${task.id}`].sort(),
    );
  });

  it('lists whose entries have no id: a new one is none, a changed or dropped one is found', () => {
    const [lever, ...levers] = STORY_3.levers ?? expect.fail('no levers');
    const newest = STORY_3.newest ?? expect.fail('no newest words');
    const area = some(STORY_3.areas).id;
    const more: Story = {
      ...STORY_3,
      levers: [lever, ...levers, { ...lever, at: 'end.left' }],
      newest: [{ ...some(newest), if: { flag: 'new' } }, ...newest],
      campsKeepOut: [...(STORY_3.campsKeepOut ?? []), area],
    };
    expect(changedParts(more, STORY_3)).toEqual([]);
    const less: Story = {
      ...more,
      levers: [...levers, { ...lever, at: 'end.left' }],
      newest: [{ ...some(newest), if: { flag: 'new' } }, ...newest.slice(1)],
    };
    expect(changedParts(less, STORY_3)).toEqual([`levers ${String(lever.at)}`, 'newest #0']);
  });

  it('a later version of the first half with a word about it passes the check', () => {
    const news = [{ version: 2, chapters: [some(STORY_3.book.chapters).id] }];
    const full = fullStory(HALF2, { ...STORY_3, version: 2, news });
    expect(full.version).toBe(2);
    expect(checkStory(full).errors).toEqual([]);
  });

  it('AC0.2: a sign, a rule, a camp and a template changed in the first half arrive', () => {
    const sign = some(STORY_3.signs);
    const camp = some(STORY_3.camps);
    const place = some(STORY_3.placements);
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
      ...STORY_3,
      signs: swapById(STORY_3.signs ?? [], [changed.sign]),
      camps: swapById(STORY_3.camps ?? [], [changed.camp]),
      placements: swapById(STORY_3.placements ?? [], [changed.place]),
      rules: { ...STORY_3.rules, foodMax: 7 },
    };
    const full = fullStory(HALF2, first);
    expect(full.signs?.[0]).toBe(changed.sign);
    expect(full.camps?.[0]).toBe(changed.camp);
    expect(full.placements?.[0]).toBe(changed.place);
    expect(full.rules?.foodMax).toBe(7);
    // … and only those: the rest is as before.
    expect(changedParts(full, STORY_3_FULL).sort()).toEqual(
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
