// Kit 1a AC1.3: edge-fired triggers: false → true only, chains, once, loads, no mutation.
import { describe, expect, it } from 'vitest';
import { STORY_TRIGGER_PASSES } from '../game/config';
import { mapContext } from '../testing/mapContext';
import { applyFlags, loadedState, stepStory, type StoryState, type Trigger } from './triggers';
import { english, enOnlyText } from '../text/text';

const ctx = mapContext({});

function deepFreeze(state: StoryState): StoryState {
  Object.freeze(state.last);
  return Object.freeze(state);
}

describe('stepStory', () => {
  it('Kit 1a AC1.3 fires on false → true only', () => {
    const triggers: Trigger[] = [{ id: 't', when: { inRoom: true }, set: ['a'] }];
    let state = loadedState([], triggers);
    let step = stepStory(triggers, state, ctx);
    expect(step.fired).toEqual([]);
    expect(step.state).toBe(state);
    step = stepStory(triggers, state, { ...ctx, inRoom: true });
    expect(step.fired).toEqual(['t']);
    expect(step.changes).toEqual([{ flag: 'a', set: true }]);
    state = step.state;
    // Still true: no new edge.
    step = stepStory(triggers, applyFlags(state, [], ['a']).state, { ...ctx, inRoom: true });
    expect(step.fired).toEqual([]);
    // False, then true again: fires again.
    state = stepStory(triggers, state, ctx).state;
    step = stepStory(triggers, state, { ...ctx, inRoom: true });
    expect(step.fired).toEqual(['t']);
  });

  it('Kit 1a AC1.3 clear runs before set; chains run in one step', () => {
    const triggers: Trigger[] = [
      { id: 'c', when: { flag: 'b' }, set: ['c'] },
      { id: 'a', when: { inRoom: true }, set: ['a', 'x'], clear: ['x'] },
      { id: 'b', when: { flag: 'a' }, set: ['b'] },
    ];
    const step = stepStory(triggers, loadedState([], triggers), { ...ctx, inRoom: true });
    expect(step.fired).toEqual(['a', 'b', 'c']);
    expect([...step.state.flags].sort()).toEqual(['a', 'b', 'c', 'x']);
    expect(step.overflow).toBe(false);
  });

  it('Kit 1a AC1.3 chains stop after the pass limit', () => {
    // Each pass the toggle pair flips a flag back and forth: never settles.
    const triggers: Trigger[] = [
      { id: 'on', when: { not: { flag: 'x' } }, set: ['x'] },
      { id: 'off', when: { flag: 'x' }, clear: ['x'] },
    ];
    const step = stepStory(triggers, loadedState([], triggers), ctx);
    expect(step.overflow).toBe(true);
    expect(step.fired.length).toBeLessThanOrEqual(2 * STORY_TRIGGER_PASSES);
  });

  it('Kit 1a AC1.3 once survives a save and load', () => {
    const triggers: Trigger[] = [{ id: 'one', when: { inRoom: true }, set: ['a'], once: true }];
    const first = stepStory(triggers, loadedState([], triggers), { ...ctx, inRoom: true });
    expect(first.fired).toEqual(['one']);
    expect([...first.state.flags].sort()).toEqual(['a', 'once.one']);
    // Saved and loaded: the flags come back, the previous values are false again.
    const saved = [...first.state.flags].sort();
    const loaded = applyFlags(loadedState(saved, triggers), [], ['a']).state;
    const again = stepStory(triggers, loaded, { ...ctx, inRoom: true });
    expect(again.fired).toEqual([]);
    expect(again.state.flags.has('a')).toBe(false);
  });

  it('Kit 1a AC1.3 after a load a holding condition fires once', () => {
    const triggers: Trigger[] = [{ id: 't', when: { inRoom: true }, set: ['a'] }];
    const loaded = loadedState(['a'], triggers);
    const step = stepStory(triggers, loaded, { ...ctx, inRoom: true });
    expect(step.fired).toEqual(['t']);
    expect(step.changes).toEqual([]);
    expect(stepStory(triggers, step.state, { ...ctx, inRoom: true }).fired).toEqual([]);
  });

  it('Kit 1a AC1.3 never mutates its inputs', () => {
    const one: Trigger = { id: 't', when: { inRoom: true }, set: ['a'], clear: ['z'] };
    const triggers: readonly Trigger[] = Object.freeze([Object.freeze(one)]);
    const flags = new Set(['z']);
    const state = deepFreeze({ flags, last: [false] });
    const c = Object.freeze({ ...ctx, inRoom: true });
    const step = stepStory(triggers, state, c);
    expect([...flags]).toEqual(['z']);
    expect(state.last).toEqual([false]);
    expect([...step.state.flags]).toEqual(['a']);
    const direct = applyFlags(state, ['q'], ['z']);
    expect([...flags]).toEqual(['z']);
    expect(direct.changes).toEqual([
      { flag: 'q', set: true },
      { flag: 'z', set: false },
    ]);
  });

  it('Story 1a AC1.2 reports say only when its trigger fires and changes a flag', () => {
    const triggers: Trigger[] = [
      { id: 't', when: { inRoom: true }, set: ['a'], say: enOnlyText('Something moved.') },
      { id: 'u', when: { inRoom: true }, set: ['a'], say: enOnlyText('Never shown.') },
    ];
    let step = stepStory(triggers, loadedState([], triggers), { ...ctx, inRoom: true });
    // u fires too but changes nothing: only t speaks.
    expect(step.fired).toEqual(['t', 'u']);
    expect(step.said.map(english)).toEqual(['Something moved.']);
    // A load with the flag set: both fire again, neither changes a flag, nothing is said.
    step = stepStory(triggers, loadedState(['a'], triggers), { ...ctx, inRoom: true });
    expect(step.fired).toEqual(['t', 'u']);
    expect(step.said).toEqual([]);
  });
});
