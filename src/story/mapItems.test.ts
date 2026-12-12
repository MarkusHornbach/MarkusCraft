// What a story world adds to the map (Kit 1b AC2.9): marks shown by their reveal rule,
// footprints of protected boxes, the two layers revealed only on story worlds, checkStory.
import { describe, expect, it } from 'vitest';
import { layerStates } from '../radar/layers/states';
import { mapContext } from '../testing/mapContext';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { type StoryMark, marksShown, protectedBoxes } from './mapItems';
import { KIT_FLAGS, KIT_ZONES } from './testStories';

describe('story marks and protected boxes (AC2.9)', () => {
  const layout = layoutOf(KIT_ZONES);
  const marks = KIT_ZONES.marks ?? [];

  it('shows a mark while its reveal holds, at a marker or a cell', () => {
    const gate = layout.markers.get('yard.gate');
    expect(marksShown(marks, layout, mapContext({}))).toEqual([
      { x: gate?.from[0], y: gate?.from[1], z: gate?.from[2] },
    ]);
    const entered = mapContext({ flags: new Set(['yard.entered']) });
    expect(marksShown(marks, layout, entered)).toHaveLength(2);
    expect(marksShown(marks, layout, entered)[1]).toEqual({ x: -60, y: 54, z: 40 });
  });

  it('lists the boxes of areas whose protection holds', () => {
    const zone = layout.areas.find((a) => a.id === 'yard-zone');
    expect(protectedBoxes(layout.areas, mapContext({}))).toEqual(zone?.boxes);
    // A protection that follows a flag (kit-flags' yard): off once the flag is set.
    const areas = layout.areas.map((a) =>
      a.id === 'yard-zone' ? { ...a, protect: { not: { flag: 'yard.entered' } } } : a,
    );
    expect(protectedBoxes(areas, mapContext({ flags: new Set(['yard.entered']) }))).toEqual([]);
  });

  it('reveals the layers zones and marks only on story worlds', () => {
    const state = (gen: number, key: string) =>
      layerStates(mapContext({ gen }), {}).find((l) => l.key === key)?.state;
    for (const key of ['zones', 'marks']) {
      expect(state(4, key)).toBe('hidden');
      expect(state(5, key)).toBe('revealed');
    }
  });
});

describe('checkStory and marks', () => {
  it('refuses bad marks', () => {
    const bad: StoryMark[] = [
      { id: 'm', at: 'yard.nowhere', symbol: 'flag', reveal: { always: true } },
      { id: 'm', at: [0, 54, 0], symbol: 'flag', reveal: { flag: 'no.such' } },
      { id: 'M', at: [0, 54, 0], symbol: 'star' as 'flag', reveal: { always: true } },
    ];
    expect(checkStory({ ...KIT_ZONES, marks: bad }).errors).toEqual([
      'mark "m": unknown marker "yard.nowhere"',
      'mark "m" is listed twice',
      'mark "m": unknown flag "no.such" (never set)',
      'bad mark id "M"',
      'mark "M": unknown symbol',
    ]);
    expect(checkStory(KIT_FLAGS).errors).toEqual([]);
  });
});
