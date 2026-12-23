// Story rooms a 6.1: the shared story runner: the any rule over players, reads, protection, restore.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { SIGN_NOTHING, signView } from '../story/signs';
import { KIT_ALL } from '../story/testStories';
import { type Trigger, loadedState, stepStory } from '../story/triggers';
import { type PlayerRecord, createPlayerRecord } from './playerRecord';
import {
  type StoryPlayer,
  StoryRunner,
  protectedFor,
  sessionStoryOf,
  storyConditionContext,
} from './storyRunner';
import { english, enOnlyText } from '../text/text';

const NO_BLOCKS = { blockAt: () => null };
const ENV = { mode: () => 'gathering' as const, progress: () => EMPTY_PROGRESS };

function withItem(item: number): PlayerRecord {
  const record = createPlayerRecord('gathering');
  const slots = record.slots.slice();
  slots[0] = { item, count: 1 };
  return { ...record, slots };
}

const plain = createPlayerRecord('gathering');
const at = (x: number, y: number, z: number, record = plain): StoryPlayer => ({
  feet: { x, y, z },
  record,
});
/** Inside `kit-all`'s meadow (x −3..3, z 6..10). */
const MEADOW = at(0.5, 55, 8.5);
const AWAY = at(0.5, 55, -20.5);

describe('the list form of stepStory (Story rooms a, decision 3)', () => {
  const triggers: Trigger[] = [
    {
      id: 'both',
      when: { all: [{ inArea: 'meadow' }, { hasItem: Item.STONE_SWORD }] },
      set: ['x'],
    },
  ];
  const config = sessionStoryOf({ ...KIT_ALL, triggers });
  const ctx = (p: StoryPlayer, flags: ReadonlySet<string> = new Set()) =>
    storyConditionContext(config, 'gathering', EMPTY_PROGRESS, p, flags, 0.25);

  it('Story rooms AC1.3 a condition holds when it holds for one player, each player whole', () => {
    const state = loadedState([], triggers);
    // The item is held by the player outside the area: no player fulfils both leaves.
    const split = stepStory(triggers, state, [
      ctx(MEADOW),
      ctx(at(0.5, 55, -20.5, withItem(Item.STONE_SWORD))),
    ]);
    expect(split.fired).toEqual([]);
    const whole = stepStory(triggers, state, [
      ctx(AWAY),
      ctx(at(0.5, 55, 8.5, withItem(Item.STONE_SWORD))),
    ]);
    expect(whole.fired).toEqual(['both']);
    // One context is today's call.
    expect(stepStory(triggers, state, ctx(MEADOW)).fired).toEqual([]);
    // No player: nothing holds.
    expect(stepStory(triggers, state, []).fired).toEqual([]);
  });

  it('Story rooms a: saidIds names the triggers of said, in order', () => {
    const says: Trigger[] = [
      { id: 'a', when: { always: true }, set: ['a'], say: enOnlyText('A') },
      { id: 'b', when: { flag: 'a' }, set: ['b'], say: enOnlyText('B') },
    ];
    const step = stepStory(says, loadedState([], says), ctx(MEADOW));
    expect(step.said.map(english)).toEqual(['A', 'B']);
    expect(step.saidIds).toEqual(['a', 'b']);
  });
});

describe('the story runner (Story rooms a 6.1)', () => {
  it('Story rooms AC1.3 settle fires on the combined edge, once while it holds', () => {
    const runner = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    const fired: string[] = [];
    const settle = (players: StoryPlayer[]) =>
      runner.settle(
        () => players,
        (s) => fired.push(...s.fired),
      );
    settle([AWAY, MEADOW]);
    expect(fired).toEqual(['enter-meadow']);
    // A second player entering while the first stays: no new edge.
    settle([MEADOW, MEADOW]);
    expect(fired).toEqual(['enter-meadow']);
  });

  it('Story rooms AC1.5 the read chooses the variant with the flags before it, then sets', () => {
    const runner = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    const m = layoutOf(KIT_ALL).markers.get('post.a');
    if (!m) throw new Error('post.a');
    const cell = { x: m.from[0], y: m.from[1], z: m.from[2] };
    const first = runner.read(cell, AWAY);
    expect(first.index).toBe(1);
    expect(first.view?.lines.en).toEqual(['Test text: visit the meadow first.']);
    expect(first.step?.changes).toEqual([{ flag: 'sign.read', set: true }]);
    // Again: no change, the same variant.
    expect(runner.read(cell, AWAY).step).toBeNull();
    runner.settle(
      () => [MEADOW],
      () => {},
    );
    expect(runner.read(cell, AWAY).index).toBe(0);
    // A sign block without an entry.
    expect(runner.read({ x: 0, y: 0, z: 0 }, AWAY)).toEqual({
      view: null,
      index: null,
      step: null,
    });
  });

  it('Story rooms a: signView shows the variant of an index, else nothing is written', () => {
    const sign = KIT_ALL.signs?.[0];
    if (!sign) throw new Error('sign');
    expect(signView(sign, 0).lines.en).toEqual(['Test text: the gate will open now.']);
    expect(signView(sign, -1).lines).toEqual(SIGN_NOTHING);
    expect(signView(sign, 7).lines).toEqual(SIGN_NOTHING);
  });

  it('Story rooms a decision 12: the state is handed across and restored whole', () => {
    const runner = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    runner.settle(
      () => [MEADOW],
      () => {},
    );
    const next = new StoryRunner(
      { ...sessionStoryOf(KIT_ALL), state: runner.state },
      ENV,
      NO_BLOCKS,
    );
    const fired: string[] = [];
    next.settle(
      () => [MEADOW],
      (s) => fired.push(...s.fired),
    );
    // The trigger still holds: no new edge in the next runner.
    expect(fired).toEqual([]);
    const fresh = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    fresh.restore(runner.state);
    expect(fresh.flags.has('meadow.entered')).toBe(true);
  });

  it('Camp 1a AC1.3: a cell inside a template placement is one the leaf decay keeps', () => {
    const runner = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    const placed = layoutOf(KIT_ALL).placed[0];
    expect(placed).toBeDefined();
    const [fx, fy, fz] = placed.box.from;
    expect(runner.inPlacement(fx, fy, fz)).toBe(true);
    expect(runner.inPlacement(fx + 5000, fy, fz)).toBe(false);
    // A world without a story has none.
    expect(new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS).inPlacement(0, 0, 0)).toBe(
      false,
    );
  });

  it('Story rooms a decision 5: protection for the acting player; camps of the world', () => {
    const runner = new StoryRunner(sessionStoryOf(KIT_ALL), ENV, NO_BLOCKS);
    const gate = layoutOf(KIT_ALL).markers.get('yard.gate');
    if (!gate) throw new Error('yard.gate');
    const [x, y, z] = gate.from;
    expect(runner.anyProtection).toBe(true);
    expect(runner.protectedAt(x, y, z, AWAY)).toBe(true);
    expect(runner.protection(AWAY)?.(x, y, z)).toBe(true);
    expect(runner.campsHolding(AWAY)?.length).toBe(1);
    runner.door(['gate.open'], []);
    expect(runner.protectedAt(x, y, z, AWAY)).toBe(false);
    expect(runner.campsHolding(AWAY)).toEqual([]);
    expect(runner.door(['gate.open'], [])).toBeNull();
    // Without a story nothing is protected.
    const ctx = storyConditionContext(null, 'gathering', EMPTY_PROGRESS, AWAY, new Set(), 0);
    expect(protectedFor(null, ctx, x, y, z)).toBe(false);
  });
});
