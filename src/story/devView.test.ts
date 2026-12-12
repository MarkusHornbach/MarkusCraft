// The dev tools' "Story" rows (Kit 1a, AC1.12 unit part).
import { describe, expect, it } from 'vitest';
import { mapContext } from '../testing/mapContext';
import { layoutOf } from './baseLayout';
import { AreaIndex } from './areas';
import { storyDevView, storyFlagNames } from './devView';
import { KIT_FLAGS } from './testStories';

describe('Kit 1a the Story section of the dev tools', () => {
  it('names every flag the story sets or reads, sorted, with once flags', () => {
    expect(storyFlagNames(KIT_FLAGS)).toEqual([
      'a.entered',
      'b.done',
      'evening.seen',
      'has.log',
      'once.got-log',
    ]);
  });

  it('shows set flags and whether each trigger holds now and when it fired', () => {
    const areas = new AreaIndex(layoutOf(KIT_FLAGS).areas);
    const ctx = { ...mapContext({ flags: new Set(['a.entered']) }), areas };
    const inA = { ...ctx, feet: { x: 7.5, y: 54, z: 0.5 } };
    const view = storyDevView(KIT_FLAGS, ctx.flags, inA, new Map([['enter-a', 12]]));
    expect(view.flags.filter((f) => f.set).map((f) => f.name)).toEqual(['a.entered']);
    expect(view.triggers.map((t) => t.text)).toEqual([
      'enter-a: holds · fired at step 12',
      'got-log: does not hold · never fired',
      'evening: does not hold · never fired',
      'reach-b: does not hold · never fired',
    ]);
    expect(view.triggers[0].now).toBe(true);
  });
});
